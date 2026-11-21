<script lang="ts">
	import { PUBLIC_CURSORS_WS } from '$app/env/public';
	import { page } from '$app/state';
	import { onMount } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';

	class Remote {
		id: string;
		name: string;
		color: string;
		tx = $state(-1);
		ty = $state(-1);
		cx = $state(-100);
		cy = $state(-100);
		opacity = $state(0);
		last = $state(0);

		constructor(id: string, name: string, color: string) {
			this.id = id;
			this.name = name;
			this.color = color;
		}
	}

	const WS_URL = PUBLIC_CURSORS_WS;
	const IDLE_MS = 5000;
	const SEND_MS = 100;
	const ARROW =
		'M2.2 1.6 15.4 7.4c.6.3.6 1.1-.1 1.3l-5.4 1.6-2.3 5.1c-.3.6-1.1.6-1.3-.1L1.3 2.5c-.2-.6.4-1.1.9-.9Z';

	const remotes = new SvelteMap<string, Remote>();
	let enabled = $state(false);
	let connectTo: ((path: string) => void) | null = null;

	$effect(() => {
		const path = page.url.pathname;
		connectTo?.(path);
	});

	onMount(() => {
		enabled =
			matchMedia('(pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (!enabled) {
			return;
		}

		let ws: WebSocket | null = null;
		let myId = '';
		let room = '';
		let retry = 0;
		let reconnectTimer = 0;
		let closed = false;

		const connect = (path: string) => {
			if (path === room && ws) {
				return;
			}
			room = path;
			const prev = ws;
			let sock: WebSocket;
			try {
				sock = new WebSocket(`${WS_URL}/room?page=${encodeURIComponent(path)}`);
			} catch {
				return;
			}
			ws = sock;
			remotes.clear();
			prev?.close();
			sock.addEventListener('message', (ev) => {
				let d: {
					t?: string;
					id?: string;
					name?: string;
					color?: string;
					x?: number;
					y?: number;
					members?: { id: string; name: string; color: string; x: number; y: number }[];
				};
				try {
					d = JSON.parse(String(ev.data));
				} catch {
					return;
				}
				if (d.t === 'init' && d.id) {
					myId = d.id;
					retry = 0;
					for (const m of d.members ?? []) {
						if (m.id !== myId) {
							const r = new Remote(m.id, m.name, m.color);
							r.tx = m.x;
							r.ty = m.y;
							r.last = performance.now();
							remotes.set(m.id, r);
						}
					}
				} else if (d.t === 'join' && d.id && d.id !== myId && d.name && d.color) {
					remotes.set(d.id, new Remote(d.id, d.name, d.color));
				} else if (d.t === 'm' && typeof d.id === 'string' && typeof d.x === 'number' && typeof d.y === 'number') {
					const r = remotes.get(d.id);
					if (r) {
						if (r.tx < 0) {
							r.cx = d.x * innerWidth;
							r.cy = d.y * Math.max(document.documentElement.scrollHeight, innerHeight) - scrollY;
						}
						r.tx = d.x;
						r.ty = d.y;
						r.last = performance.now();
					}
				} else if (d.t === 'l' && typeof d.id === 'string') {
					remotes.delete(d.id);
				}
			});
			sock.addEventListener('close', () => {
				if (ws !== sock) {
					return;
				}
				ws = null;
				remotes.clear();
				if (closed) {
					return;
				}
				retry = Math.min(retry + 1, 6);
				clearTimeout(reconnectTimer);
				reconnectTimer = setTimeout(() => connect(room), 500 * 2 ** retry);
			});
		};

		connectTo = connect;

		const pos = { x: -100, y: -100 };
		let lastSent = 0;
		let trailing: ReturnType<typeof setTimeout> | undefined;
		const sendMove = () => {
			trailing = undefined;
			if (!ws || ws.readyState !== WebSocket.OPEN || pos.x < 0) {
				return;
			}
			const dh = Math.max(document.documentElement.scrollHeight, innerHeight);
			ws.send(JSON.stringify({ t: 'm', x: pos.x / innerWidth, y: (pos.y + scrollY) / dh }));
			lastSent = performance.now();
		};
		const onMove = (e: PointerEvent) => {
			pos.x = e.clientX;
			pos.y = e.clientY;
			const since = performance.now() - lastSent;
			if (since >= SEND_MS) {
				sendMove();
			} else if (!trailing) {
				trailing = setTimeout(sendMove, SEND_MS - since);
			}
		};

		let raf = 0;
		const loop = () => {
			raf = requestAnimationFrame(loop);
			const now = performance.now();
			const dh = Math.max(document.documentElement.scrollHeight, innerHeight);
			for (const r of remotes.values()) {
				if (r.tx < 0) {
					continue;
				}
				const px = r.tx * innerWidth;
				const py = r.ty * dh - scrollY;
				r.cx += (px - r.cx) * 0.22;
				r.cy += (py - r.cy) * 0.22;
				const offscreen = py < -60 || py > innerHeight + 60;
				r.opacity = now - r.last > IDLE_MS || offscreen ? 0 : 1;
			}
		};

		// full-page navigations can freeze this page into the back-forward cache
		// with the socket still open; leave the room explicitly and rejoin on restore.
		const onPageHide = () => {
			clearTimeout(reconnectTimer);
			closed = true;
			ws?.close();
		};
		const onPageShow = (e: PageTransitionEvent) => {
			if (e.persisted && closed) {
				closed = false;
				retry = 0;
				remotes.clear();
				connect(page.url.pathname);
			}
		};

		connect(page.url.pathname);
		addEventListener('pointermove', onMove, { passive: true });
		addEventListener('pagehide', onPageHide);
		addEventListener('pageshow', onPageShow);
		raf = requestAnimationFrame(loop);

		return () => {
			closed = true;
			connectTo = null;
			clearTimeout(reconnectTimer);
			clearTimeout(trailing);
			cancelAnimationFrame(raf);
			removeEventListener('pointermove', onMove);
			removeEventListener('pagehide', onPageHide);
			removeEventListener('pageshow', onPageShow);
			ws?.close();
			remotes.clear();
		};
	});
</script>

{#if enabled}
	{#each [...remotes.values()] as r (r.id)}
		<div
			class="pointer-events-none fixed top-0 left-0 z-[2147482990] transition-opacity duration-300 will-change-transform"
			style:transform="translate3d({r.cx}px, {r.cy}px, 0)"
			style:opacity={r.opacity}
			aria-hidden="true"
		>
			<svg
				width="18"
				height="18"
				viewBox="0 0 18 18"
				class="-mt-0.5 -ml-0.5 block stroke-white stroke-[1.2] [filter:drop-shadow(0_1px_2px_rgba(0,0,0,0.18))]"
				style:fill={r.color}
			>
				<path d={ARROW} />
			</svg>
			<span
				class="absolute top-4 left-[14px] rounded-full px-2 py-[3px] text-[11.5px] font-medium whitespace-nowrap text-white"
				style:background-color={r.color}
				style:box-shadow="0 2px 8px {r.color}40">{r.name}</span
			>
		</div>
	{/each}
{/if}
