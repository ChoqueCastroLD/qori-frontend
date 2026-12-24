// Small things every panel of the hall uses.
import type { ReactNode } from "react";
import Icon from "../../Icon";
import { ballOf, LETTER_COLORS, type BingoLetter } from "../types";

/** Text over the letters' colours: white doesn't reach AA on the orange, this ink does on all five. */
export const INK = "#06130f";
const TINTS = ["text-emerald-300", "text-sky-300", "text-amber-300", "text-rose-300", "text-violet-300", "text-teal-200", "text-orange-300", "text-lime-300", "text-pink-300", "text-cyan-300"];
/** Everybody has their own colour in the chat, always the same. */
export const nameTint = (id: string | null): string => TINTS[[...(id ?? "?")].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length];
/** "(tú)" next to my name, unless that's already what I'm called. */
export const isYou = (nickname: string, me: boolean): boolean => me && nickname.trim().toLowerCase() !== "tú";
export const firstName = (s: string): string => s.trim().split(/\s+/)[0];
export const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
/** "el 3", "el 3 y el 45", "el 3, el 45 y el 60". */
export const theNumbers = (ns: number[], or = false): string => { const t = ns.map((n) => `el ${n}`); return t.length < 2 ? (t[0] ?? "") : `${t.slice(0, -1).join(", ")} ${or ? "o" : "y"} ${t.at(-1)}`; };
/** 1 -> "1.º" */
export const ordinal = (n: number): string => `${n}.º`;

export const ROUND = "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 active:scale-95";
export const CHIP = "flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-white/8 px-3.5 text-sm font-semibold text-white transition hover:bg-white/15 active:scale-95";

/** A ball as the machine makes them: its letter's colour around a white face. */
export function Ball({ n, size = 28, className = "" }: { n: number; size?: number; className?: string }) {
  return <span className={`hall-ball nums ${className}`} style={{ width: size, height: size, background: LETTER_COLORS[ballOf(n).letter], fontSize: size * 0.44 }}><span>{n}</span></span>;
}
/** A letter on its colour, like the sign of the hall. */
export function Tile({ letter, size = 28, dim, className = "" }: { letter: BingoLetter; size?: number; dim?: boolean; className?: string }) {
  return <span className={`flex shrink-0 items-center justify-center rounded-[26%] font-display font-extrabold leading-none ${className}`} style={{ width: size, height: size, fontSize: size * 0.62, background: dim ? "rgb(255 255 255 / .1)" : LETTER_COLORS[letter], color: dim ? "rgb(255 255 255 / .55)" : INK }}>{letter}</span>;
}
/** On or off, with what it does. */
export function Switch({ label, hint, on, set }: { label: string; hint?: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4 py-2">
      <span><span className="block font-semibold text-white">{label}</span>{hint && <span className="block text-sm leading-snug text-white/65">{hint}</span>}</span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} className="hall-switch" />
    </label>
  );
}
/** A line that says what kind of thing follows. */
export const Kicker = ({ icon, children, className = "" }: { icon?: string; children: ReactNode; className?: string }) => <p className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-[.14em] text-gold-300 ${className}`}>{icon && <Icon name={icon} className="h-3.5 w-3.5" />}{children}</p>;
