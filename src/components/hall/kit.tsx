// Small things every panel over a 3D scene uses.
import type { CSSProperties, ReactNode } from "react";
import Icon from "../Icon";

const TINTS = ["text-emerald-300", "text-sky-300", "text-amber-300", "text-rose-300", "text-violet-300", "text-teal-200", "text-orange-300", "text-lime-300", "text-pink-300", "text-cyan-300"];
/** Everybody has their own colour in the chat, always the same. */
export const nameTint = (id: string | null): string => TINTS[[...(id ?? "?")].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length];
/** "(tú)" next to my name, unless that's already what I'm called. */
export const isYou = (nickname: string, me: boolean): boolean => me && nickname.trim().toLowerCase() !== "tú";
export const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
/** 1 -> "1.º" */
export const ordinal = (n: number): string => `${n}.º`;

export const ROUND = "flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 active:scale-95";
export const CHIP = "flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/15 bg-white/8 px-3.5 text-sm font-semibold text-white transition hover:bg-white/15 active:scale-95";

/** On or off, with what it does. */
export function Switch({ label, hint, on, set }: { label: string; hint?: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4 py-2">
      <span><span className="block font-semibold text-white">{label}</span>{hint && <span className="block text-sm leading-snug text-white/65">{hint}</span>}</span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} className="hall-switch" />
    </label>
  );
}
/** A slider drawn by us: each browser has its own, and Safari's track can't be seen on the dark. */
export function Range({ value, max, step, set, label, text }: { value: number; max: number; step?: number; set: (v: number) => void; /** Missing when a <label> is around it. */ label?: string; /** What the value means, to be read aloud. */ text?: string }) {
  return <input type="range" min={0} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} aria-label={label} aria-valuetext={text} style={{ "--k": max ? value / max : 0 } as CSSProperties} className="hall-range min-w-0 flex-1" />;
}
/** A line that says what kind of thing follows. */
export const Kicker = ({ icon, children, className = "" }: { icon?: string; children: ReactNode; className?: string }) => <p className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-[.14em] text-gold-300 ${className}`}>{icon && <Icon name={icon} className="h-3.5 w-3.5" />}{children}</p>;
