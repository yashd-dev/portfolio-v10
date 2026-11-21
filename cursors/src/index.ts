import { DurableObject } from "cloudflare:workers";

interface Env {
  CURSOR_ROOM: DurableObjectNamespace;
}

const MAX_MEMBERS = 50;
const MAX_MSG_BYTES = 512;
const MAX_MSGS_PER_WINDOW = 40;
const RATE_WINDOW_MS = 1000;

const ALLOWED_ORIGINS =
  /^https:\/\/(?:www\.)?yashd\.in$|^https:\/\/[a-z0-9-]+\.vercel\.app$|^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/u;

const ADJECTIVES = [
  "Sleepy",
  "Cosmic",
  "Playful",
  "Sneaky",
  "Tiny",
  "Happy",
  "Curious",
  "Gentle",
  "Brave",
  "Witty",
  "Jolly",
  "Rapid",
  "Quiet",
  "Lucky",
  "Sunny",
  "Misty",
  "Clever",
  "Bubbly",
  "Dizzy",
  "Peppy",
];
const ANIMALS = [
  "Capybara",
  "Otter",
  "Pangolin",
  "Fox",
  "Whale",
  "Panda",
  "Koala",
  "Puffin",
  "Axolotl",
  "Quokka",
  "Wombat",
  "Hedgehog",
  "Dolphin",
  "Penguin",
  "Rabbit",
  "Raccoon",
  "Lemur",
  "Gecko",
  "Owl",
  "Turtle",
  "Squid",
  "Llama",
  "Moose",
  "Bee",
];
const COLORS = [
  "#2f5bea",
  "#e5484d",
  "#f76b15",
  "#c98a0e",
  "#30a46c",
  "#12a594",
  "#0091ff",
  "#5b5bd6",
  "#8e4ec6",
  "#d6409f",
  "#ad7f58",
  "#6d7a86",
];

interface Member {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  spectator: boolean;
}

// Room names are bounded to pages that actually exist: the static core plus
// whatever the site's own sitemap lists (covers work/blog/services slugs).
const CORE_PAGES = new Set([
  "/",
  "/blog",
  "/how-i-work",
  "/play",
  "/process",
  "/services",
  "/tools",
  "/work",
]);
const PAGE_PATTERN = /^\/[a-z0-9][a-z0-9/-]{0,118}$/u;
const ROUTES_TTL_MS = 3_600_000;

let routesCache: { paths: Set<string>; at: number } | null = null;

const knownPage = async (page: string): Promise<boolean> => {
  if (CORE_PAGES.has(page)) {
    return true;
  }
  if (!PAGE_PATTERN.test(page)) {
    return false;
  }
  const now = Date.now();
  if (!routesCache || now - routesCache.at > ROUTES_TTL_MS) {
    try {
      const res = await fetch("https://yashd.in/sitemap.xml");
      const xml = await res.text();
      const paths = new Set(CORE_PAGES);
      for (const m of xml.matchAll(
        /<loc>https:\/\/(?:www\.)?yashd\.in(?<path>[^<]*)<\/loc>/gu
      )) {
        const p = m.groups?.path ?? "";
        paths.add(p === "" ? "/" : p.replace(/\/+$/u, ""));
      }
      routesCache = { at: now, paths };
    } catch {
      // keep the previous cache; if there is none, only core pages work
    }
  }
  return routesCache?.paths.has(page) ?? false;
};

const sanitizePage = (raw: string | null): string | null => {
  if (!raw) {
    return "/";
  }
  let p = raw.trim().toLowerCase();
  if (!p.startsWith("/")) {
    p = `/${p}`;
  }
  p = p.replaceAll(/[^a-z0-9/_-]/gu, "").replaceAll(/\/+/gu, "/");
  if (p.length > 1) {
    p = p.replace(/\/+$/u, "");
  }
  p = p.slice(0, 120) || "/";
  return p === "/" || PAGE_PATTERN.test(p) ? p : null;
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/health") {
      return new Response("ok", { headers: { "cache-control": "no-store" } });
    }
    if (url.pathname !== "/room") {
      return new Response("not found", { status: 404 });
    }
    const origin = request.headers.get("Origin") ?? "";
    if (!ALLOWED_ORIGINS.test(origin)) {
      return new Response("forbidden", { status: 403 });
    }
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("expected websocket", { status: 426 });
    }
    const page = sanitizePage(url.searchParams.get("page"));
    if (page === null || !(await knownPage(page))) {
      // rejected before any Durable Object id is resolved, so no room is created
      return new Response("unknown page", { status: 404 });
    }
    const id = env.CURSOR_ROOM.idFromName(page);
    return env.CURSOR_ROOM.get(id).fetch(request);
  },
} satisfies ExportedHandler<Env>;

const pickName = (used: Set<string>): string => {
  for (let i = 0; i < 30; i += 1) {
    const n = `${ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)]} ${ANIMALS[Math.floor(Math.random() * ANIMALS.length)]}`;
    if (!used.has(n)) {
      return n;
    }
  }
  return `Guest ${Math.floor(Math.random() * 9000 + 1000)}`;
};

const pickColor = (used: Set<string>): string => {
  const free = COLORS.filter((c) => !used.has(c));
  const pool = free.length > 0 ? free : COLORS;
  return pool[Math.floor(Math.random() * pool.length)];
};

export class CursorRoom extends DurableObject<Env> {
  private rates = new Map<string, { count: number; start: number }>();

  private members(): Map<string, Member> {
    const out = new Map<string, Member>();
    for (const ws of this.ctx.getWebSockets()) {
      const m = ws.deserializeAttachment() as Member | null;
      if (m) {
        out.set(m.id, m);
      }
    }
    return out;
  }

  private broadcast(payload: unknown, exceptId?: string): void {
    const msg = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      const m = ws.deserializeAttachment() as Member | null;
      if (!m || m.id === exceptId) {
        continue;
      }
      try {
        ws.send(msg);
      } catch {
        // socket already closing
      }
    }
  }

  fetch(): Response {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    const members = this.members();
    const spectator = members.size >= MAX_MEMBERS;
    const member: Member = {
      color: pickColor(new Set([...members.values()].map((m) => m.color))),
      id: crypto.randomUUID(),
      name: pickName(new Set([...members.values()].map((m) => m.name))),
      spectator,
      x: -1,
      y: -1,
    };

    this.ctx.acceptWebSocket(server);
    server.serializeAttachment(member);

    server.send(
      JSON.stringify({
        color: member.color,
        id: member.id,
        members: [...members.values()].filter((m) => !m.spectator),
        name: member.name,
        spectator,
        t: "init",
      })
    );
    if (!spectator) {
      this.broadcast(
        { color: member.color, id: member.id, name: member.name, t: "join" },
        member.id
      );
    }

    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(
    ws: WebSocket,
    message: string | ArrayBuffer
  ): Promise<void> {
    const m = ws.deserializeAttachment() as Member | null;
    if (!m || m.spectator) {
      return;
    }
    if (typeof message !== "string" || message.length > MAX_MSG_BYTES) {
      return;
    }

    const now = Date.now();
    let r = this.rates.get(m.id);
    if (!r || now - r.start > RATE_WINDOW_MS) {
      r = { count: 0, start: now };
      this.rates.set(m.id, r);
    }
    r.count += 1;
    if (r.count > MAX_MSGS_PER_WINDOW) {
      return;
    }

    let data: { t?: string; x?: number; y?: number };
    try {
      data = JSON.parse(message);
    } catch {
      return;
    }
    if (
      data.t !== "m" ||
      typeof data.x !== "number" ||
      typeof data.y !== "number"
    ) {
      return;
    }
    const x = Math.min(1.2, Math.max(-0.2, data.x));
    const y = Math.min(1.2, Math.max(-0.2, data.y));
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return;
    }

    m.x = x;
    m.y = y;
    ws.serializeAttachment(m);
    this.broadcast({ id: m.id, t: "m", x, y }, m.id);
  }

  webSocketClose(ws: WebSocket): void {
    const m = ws.deserializeAttachment() as Member | null;
    if (m) {
      this.rates.delete(m.id);
      if (!m.spectator) {
        this.broadcast({ id: m.id, t: "l" });
      }
    }
    try {
      ws.close();
    } catch {
      // already closed
    }
  }

  webSocketError(ws: WebSocket): void {
    this.webSocketClose(ws);
  }
}
