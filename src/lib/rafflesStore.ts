// What's open and what's live, shared by the bar, the rail and the widgets. One
// small request, refreshed by server events and, as a safety net, by a timer.
import { live } from "./live";
import { serverNow, syncClock } from "./time";

export interface RaffleLite {
  slug: string; title: string; kind: "SHOW" | "BINGO"; status: string; blocked: boolean; paidOnly: boolean;
  closesAt: string | null; opensAt: string | null; live: { startsAt: string; endsAt: string | null } | null;
  image: string | null; ticketPrice: number; totalTickets: number; ticketsSold: number; prizeValue: number;
}
type Listener = (raffles: RaffleLite[]) => void;

class RafflesStore {
  raffles: RaffleLite[] = [];
  loaded = false;
  private listeners = new Set<Listener>();
  private started = false;
  private queued: number | undefined;

  private emit() { for (const l of [...this.listeners]) l(this.raffles); }

  async refresh() {
    const sentAt = Date.now();
    try {
      const res = await fetch("/api/raffles/active");
      if (!res.ok) return;
      const d = await res.json();
      syncClock(d.serverNow, sentAt);
      this.raffles = d.raffles ?? [];
      this.loaded = true;
      this.emit();
    } catch { /* offline: keep what we have */ }
  }
  /** Coalesce bursts of events into one request. */
  private soon(ms = 400) { window.clearTimeout(this.queued); this.queued = window.setTimeout(() => this.refresh(), ms); }

  private start() {
    if (this.started) return;
    this.started = true;
    void this.refresh();
    window.setInterval(() => { if (!document.hidden) void this.refresh(); }, 45_000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) this.soon(50); });
    live().on((e) => {
      if ("sold" in e) {
        const r = this.raffles.find((x) => x.slug === e.slug);
        if (r) { this.raffles = this.raffles.map((x) => (x === r ? { ...x, ticketsSold: e.sold } : x)); this.emit(); }
      } else if ("draw" in e || ("t" in e && e.t === "raffles")) this.soon();
    });
  }

  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    if (this.loaded) l(this.raffles);
    this.start();
    return () => { this.listeners.delete(l); };
  }
}

export const rafflesStore = (): RafflesStore => ((window as any).__qoriRaffles ??= new RafflesStore());

export function subscribeRaffles(l: Listener): () => void {
  return typeof window === "undefined" ? () => {} : rafflesStore().subscribe(l);
}

/** Follow whether a raffle still takes entries: by the clock, and by what the
 * server says when it's paused, drawn early or cancelled. */
export function watchSelling(slug: string, closesAt: string | null, tell: (s: "open" | "paused" | "closed") => void): () => void {
  let r: RaffleLite | undefined, listed = false;
  const look = () => {
    const end = r?.closesAt ?? closesAt;
    // Not in the list only means something if it was there before.
    tell(r?.blocked ? "paused" : (listed && !r) || (r && r.status !== "OPEN") || (end && serverNow() >= Date.parse(end)) ? "closed" : "open");
  };
  const off = subscribeRaffles((rs) => { r = rs.find((x) => x.slug === slug); listed ||= !!r; look(); });
  const id = window.setInterval(look, 1000);
  return () => { off(); window.clearInterval(id); };
}

export const isLiveNow = (r: RaffleLite): boolean => r.status === "DRAWING" || r.status === "CLOSED";
/** Whatever is on right now. */
export const liveRaffles = (rs: RaffleLite[]): RaffleLite[] => rs.filter((r) => isLiveNow(r) && !r.blocked);
/** Open for entries, soonest draw first. */
export const openByClosing = (rs: RaffleLite[]): RaffleLite[] => rs
  .filter((r) => r.status === "OPEN" && !r.blocked && r.closesAt && new Date(r.closesAt).getTime() > serverNow() - 60_000)
  .sort((a, b) => new Date(a.closesAt!).getTime() - new Date(b.closesAt!).getTime());

export const raffleHref = (r: { slug: string; kind: string; status: string }): string =>
  r.kind === "BINGO" && r.status === "DRAWING" ? `/bingo/${r.slug}` : `/sorteos/${r.slug}`;
