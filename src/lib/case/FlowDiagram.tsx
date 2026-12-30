import { useMemo, useState } from "react";

import DiagramZoom, { useDiagramZoom } from "./DiagramZoom";

// Ported from the toobajatoi.com/livedin interactive user-flow figure; nodes/edges come in as props.
export interface FlowNode {
  id: string;
  label: string;
  kind:
    | "terminal"
    | "decision"
    | "action"
    | "screen"
    | "system"
    | "data"
    | "success";
  x: number;
  y: number;
  w: number;
  h: number;
  note: string;
}
export interface FlowEdge {
  from: string;
  to: string;
  label?: string;
  tone?: "yes" | "no" | "data" | "neutral";
  route?: "straight" | "drop" | "loop";
  lane?: number;
  offset?: number;
}

const KINDS: Record<string, { fill: string; stroke: string; text: string }> = {
  action: { fill: "#D7E9FA", stroke: "#3D7FBF", text: "#153352" },
  data: { fill: "#FBEFC9", stroke: "#D9AE3F", text: "#4E3B08" },
  decision: { fill: "#D6F0DC", stroke: "#4CA766", text: "#14432A" },
  screen: { fill: "#DCEBFB", stroke: "#4A8FD1", text: "#173A5A" },
  success: { fill: "#E7DDFB", stroke: "#8A6BD1", text: "#332056" },
  system: { fill: "#FBE6D3", stroke: "#E08B4A", text: "#5A3211" },
  terminal: { fill: "#FFFFFF", stroke: "#111111", text: "#111111" },
};

const TONES: Record<string, string> = {
  data: "#D9AE3F",
  neutral: "#8A8A8A",
  no: "#E0736A",
  yes: "#2E9E57",
};

const wrapLabel = (label: string, max: number) => {
  const words = label.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (cur) {
      if (`${cur} ${w}`.length <= max) {
        cur = `${cur} ${w}`;
      } else {
        lines.push(cur);
        cur = w;
      }
    } else {
      cur = w;
    }
  }
  if (cur) {
    lines.push(cur);
  }
  return lines;
};

const diamondPoints = (n: FlowNode) => {
  const cx = n.x + n.w / 2;
  const cy = n.y + n.h / 2;
  return `${cx},${n.y} ${n.x + n.w},${cy} ${cx},${n.y + n.h} ${n.x},${cy}`;
};

const edgePath = (a: FlowNode, b: FlowNode, e: FlowEdge) => {
  const ax = a.x + a.w / 2;
  const ay = a.y + a.h / 2;
  const bx = b.x + b.w / 2 + (e.offset ?? 0);
  const by = b.y + b.h / 2;
  const route = e.route ?? "straight";
  if (route === "drop") {
    const lane = e.lane ?? (a.y + a.h + b.y) / 2;
    return {
      d: `M ${ax} ${a.y + a.h} V ${lane} H ${bx} V ${b.y}`,
      label: { x: (ax + bx) / 2, y: lane },
    };
  }
  if (route === "loop") {
    const lane = e.lane ?? Math.max(a.y + a.h, b.y + b.h) + 46;
    return {
      d: `M ${ax} ${a.y + a.h} V ${lane} H ${bx} V ${b.y + b.h}`,
      label: { x: (ax + bx) / 2, y: lane },
    };
  }
  if (Math.abs(ay - by) < 4) {
    const fwd = bx > ax;
    const sx = fwd ? a.x + a.w : a.x;
    const ex = fwd ? b.x : b.x + b.w;
    return { d: `M ${sx} ${ay} H ${ex}`, label: { x: (sx + ex) / 2, y: ay } };
  }
  const midX = (a.x + a.w + b.x) / 2;
  return {
    d: `M ${a.x + a.w} ${ay} H ${midX} V ${by} H ${b.x}`,
    label: { x: midX, y: (ay + by) / 2 },
  };
};

const NodeShape = ({
  n,
  selected,
  style,
}: {
  n: FlowNode;
  selected: boolean;
  style: { fill: string; stroke: string; text: string };
}) => {
  if (n.kind === "decision") {
    return (
      <polygon
        className="[.case-flow__node:focus-visible_&]:[stroke-width:3px]"
        points={diamondPoints(n)}
        fill={style.fill}
        stroke={style.stroke}
        strokeWidth={selected ? 2.5 : 1.4}
      />
    );
  }
  if (n.kind === "data") {
    return (
      <g>
        <path
          className="[.case-flow__node:focus-visible_&]:[stroke-width:3px]"
          d={`M ${n.x} ${n.y + 10} v ${n.h - 20} a ${n.w / 2} 10 0 0 0 ${n.w} 0 v ${-(n.h - 20)} a ${n.w / 2} 10 0 0 0 ${-n.w} 0 z`}
          fill={style.fill}
          stroke={style.stroke}
          strokeWidth={selected ? 2.5 : 1.4}
        />
        <path
          className="[.case-flow__node:focus-visible_&]:[stroke-width:3px]"
          d={`M ${n.x} ${n.y + 10} a ${n.w / 2} 10 0 0 0 ${n.w} 0`}
          fill="none"
          stroke={style.stroke}
          strokeWidth="1.4"
        />
      </g>
    );
  }
  return (
    <rect
      className="[.case-flow__node:focus-visible_&]:[stroke-width:3px]"
      x={n.x}
      y={n.y}
      width={n.w}
      height={n.h}
      rx={n.kind === "terminal" || n.kind === "success" ? n.h / 2 : 8}
      fill={style.fill}
      stroke={style.stroke}
      strokeWidth={selected ? 2.5 : 1.4}
    />
  );
};

export default function FlowDiagram({
  title,
  nodes,
  edges,
  view = { height: 470, width: 1620 },
  caption,
}: {
  title: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  view?: { width: number; height: number };
  caption?: string;
}) {
  const zoom = useDiagramZoom();
  const [selected, setSelected] = useState<string | null>(null);
  const byId = useMemo(
    () => Object.fromEntries(nodes.map((n) => [n.id, n])),
    [nodes]
  );
  const activeNode = selected ? byId[selected] : null;
  const dimNode = (id: string) =>
    !selected || id === selected
      ? false
      : !edges.some(
          (e) =>
            (e.from === selected && e.to === id) ||
            (e.to === selected && e.from === id)
        );

  return (
    <figure className="case-interactive case-flow border-rule relative my-3 w-full rounded-xl border bg-white text-left lg:-ml-24 lg:w-[calc(100%+12rem)] lg:max-w-none xl:-ml-36 xl:w-[calc(100%+18rem)]">
      <div className="border-rule flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
        <p className="case-flow__title m-0 text-[15px] font-medium">{title}</p>
        <div className="hidden lg:block">
          <DiagramZoom zoom={zoom} />
        </div>
      </div>
      <div
        tabIndex={0}
        role="region"
        aria-label="User flow diagram; scroll horizontally when enlarged"
        className="case-interactive__scroll case-flow__scroll hidden overflow-x-auto overscroll-x-contain px-3 py-3 lg:block"
        data-lenis-prevent=""
      >
        <svg
          className="case-flow__canvas block shrink-0"
          viewBox={`0 0 ${view.width} ${view.height}`}
          role="group"
          aria-label={title}
          style={{
            height: "auto",
            maxWidth: "none",
            width: `${zoom.percent}%`,
          }}
        >
          <defs>
            {Object.entries(TONES).map(([k, color]) => (
              <marker
                key={k}
                id={`arrow-${k}`}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
              </marker>
            ))}
          </defs>
          {edges.map((e, i) => {
            const a = byId[e.from];
            const b = byId[e.to];
            if (!a || !b) {
              return null;
            }
            const tone = e.tone ?? "neutral";
            const path = edgePath(a, b, e);
            const dim = selected
              ? e.from !== selected && e.to !== selected
              : false;
            return (
              <g key={i} opacity={dim ? 0.18 : 1}>
                <path
                  d={path.d}
                  fill="none"
                  stroke={TONES[tone]}
                  strokeWidth="1.8"
                  strokeDasharray={tone === "data" ? "7 6" : undefined}
                  markerEnd={`url(#arrow-${tone})`}
                />
                {e.label ? (
                  <g>
                    <rect
                      x={path.label.x - (e.label.length * 6.4 + 14) / 2}
                      y={path.label.y - 10}
                      width={e.label.length * 6.4 + 14}
                      height="20"
                      rx="5"
                      fill={tone === "yes" ? "#DFF3E6" : "#FBE1DE"}
                      stroke={TONES[tone]}
                      strokeWidth="1"
                    />
                    <text
                      x={path.label.x}
                      y={path.label.y + 4}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fill={TONES[tone]}
                    >
                      {e.label}
                    </text>
                  </g>
                ) : null}
              </g>
            );
          })}
          {nodes.map((n) => {
            const style = KINDS[n.kind];
            const lines = wrapLabel(n.label, n.kind === "decision" ? 12 : 16);
            const cx = n.x + n.w / 2;
            const ty = n.y + n.h / 2 - ((lines.length - 1) * 16) / 2 + 5;
            return (
              <g
                key={n.id}
                className={`case-flow__node cursor-pointer outline-none transition-[opacity_0.2s]${selected === n.id ? " is-selected" : ""}`}
                opacity={dimNode(n.id) ? 0.28 : 1}
                onClick={() => setSelected(selected === n.id ? null : n.id)}
                tabIndex={0}
                role="button"
                aria-pressed={selected === n.id}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelected(selected === n.id ? null : n.id);
                  }
                }}
              >
                <NodeShape n={n} selected={selected === n.id} style={style} />
                <text
                  textAnchor="middle"
                  fontSize="15"
                  fontWeight="600"
                  fill={style.text}
                >
                  {lines.map((line, li) => (
                    <tspan key={li} x={cx} y={ty + li * 16}>
                      {line}
                    </tspan>
                  ))}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <ol className="m-0 grid list-none! gap-3 px-3 py-3 pl-3! lg:hidden">
        {nodes.map((node) => (
          <li
            key={node.id}
            className="border-rule rounded-xl border px-4 py-3 pl-4!"
          >
            <h3 className="text-[15px] font-medium">{node.label}</h3>
            <p className="text-soft mt-1 text-[14px] leading-relaxed">
              {node.note}
            </p>
            {edges.some((edge) => edge.from === node.id) ? (
              <p className="text-soft mt-2 text-[12px] leading-relaxed">
                Next:{" "}
                {edges
                  .filter((edge) => edge.from === node.id)
                  .map(
                    (edge) =>
                      `${edge.label ? `${edge.label}: ` : ""}${byId[edge.to]?.label ?? edge.to}`
                  )
                  .join(" · ")}
              </p>
            ) : null}
          </li>
        ))}
      </ol>
      <p className="case-flow__note border-rule text-muted m-0 hidden border-t px-4 py-3 text-[13px] leading-relaxed sm:px-5 lg:block">
        {activeNode ? (
          <>
            <strong className="font-medium">{activeNode.label}.</strong>{" "}
            {activeNode.note}
          </>
        ) : (
          "Select a step to read its details. Enlarge to inspect the diagram, or choose Fit to see the entire flow."
        )}
      </p>
      {caption ? (
        <figcaption className="case-media__caption border-rule m-0 border-t px-4 py-3 text-center text-[12.5px]/[1.55]">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}
