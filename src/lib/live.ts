// One WebSocket per tab for everything that happens in real time: tickets sold,
// draws starting, chat, reactions and how many people are watching. It lives on
// `window`, so it survives view transitions and is shared by every island.

export type LiveEvent =
  | { slug: string; sold: number; total: number }
  | { slug: string; draw: true }
  | { t: "raffles" }
  | { t: "chat"; slug: string; message: any }
  | { t: "chat-del"; slug: string; id: string }
  | { t: "reacts"; slug: string; list: { emoji: string; userId: string | null; to: string | null }[] }
  | { t: "guesses"; slug: string; ball: number; votes: Record<"B" | "I" | "N" | "G" | "O", number> }
  | { t: "guessed"; slug: string; ball: number; right: number; total: number; users: string[]; top: { userId: string; nickname: string; hits: number }[] }
  | { t: "viewers"; slug: string; count: number }
  | { t: "status"; up: boolean };

type Listener = (e: LiveEvent) => void;

class Live {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private room: string | null = null;
  private tries = 0;
  private timer: number | undefined;
  up = false;

  start(): void {
    if (this.ws && this.ws.readyState <= 1) return;
    const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/live`);
    this.ws = ws;
    ws.onopen = () => {
      this.tries = 0;
      this.setUp(true);
      if (this.room) this.send({ t: "join", slug: this.room });
      // Proxies cut idle connections: keep a slow heartbeat.
      window.clearInterval(this.timer);
      this.timer = window.setInterval(() => this.send({ t: "ping" }), 45_000);
    };
    ws.onmessage = (e) => { try { this.emit(JSON.parse(e.data)); } catch { /* not ours */ } };
    ws.onclose = () => {
      window.clearInterval(this.timer);
      this.setUp(false);
      // Back off with some jitter: after a deploy everyone reconnects at once.
      const wait = Math.min(30_000, 1000 * 2 ** this.tries++) * (0.7 + Math.random() * 0.6);
      window.setTimeout(() => this.start(), wait);
    };
  }

  private setUp(up: boolean) { if (this.up !== up) { this.up = up; this.emit({ t: "status", up }); } }
  private emit(e: LiveEvent) { for (const l of [...this.listeners]) l(e); }
  private send(o: unknown) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(o)); }

  on(fn: Listener): () => void { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  /** Watch one raffle: its chat, reactions and viewer count. */
  join(slug: string): void { this.start(); if (this.room !== slug) { this.room = slug; this.send({ t: "join", slug }); } }
  react(emoji: string, to?: string): void { this.send({ t: "react", emoji, to }); }
  /** Bingo: the letter of the next ball. */
  guess(letter: string): void { this.send({ t: "guess", letter }); }
}

export function live(): Live {
  const w = window as any;
  return (w.__qoriLive ??= new Live());
}
