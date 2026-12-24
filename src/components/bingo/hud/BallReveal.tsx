import { useRef } from "react";
import { LETTER_COLORS, type Ball, type Phase } from "../types";

const dark = (hex: string) => { const n = parseInt(hex.slice(1), 16), f = 0.55; return `rgb(${Math.round((n >> 16) * f)},${Math.round(((n >> 8) & 255) * f)},${Math.round((n & 255) * f)})`; };

/** The suspense of each ball: first the letter, then its number, then the call. */
export default function BallReveal({ ball, phase }: { ball: Ball | null; phase: Phase }) {
  // Once called it leaves the stage: keep it around just to animate that.
  const last = useRef<Ball | null>(null);
  if (phase && phase !== "flight") last.current = ball;
  const b = phase === "flight" ? null : (ball ?? last.current);
  return (
    <div className="pointer-events-none flex h-32 items-start justify-center" role="status">
      {phase === "flight" && <p className="mt-3 flex animate-rise items-center gap-2 rounded-full bg-slate-900/75 px-4 py-2 text-sm font-semibold text-white"><span className="live-dot text-gold-300" /> Sale la bola</p>}
      {b && (
        <div key={b.number} className={phase ? "bingo-in" : "bingo-out"} aria-hidden={!phase}>
          <div className={`mt-1 flex h-28 w-28 items-center justify-center rounded-full ${phase === "call" ? "bingo-call" : ""}`} style={{ background: `radial-gradient(circle at 32% 28%, #fff 0%, ${LETTER_COLORS[b.letter]} 55%, ${dark(LETTER_COLORS[b.letter])} 100%)`, boxShadow: `0 10px 34px -6px ${LETTER_COLORS[b.letter]}cc, 0 0 0 4px rgb(255 255 255 / .35), inset 0 -6px 14px rgb(0 0 0 / .18)` }}>
            <div className="flex h-[4.6rem] w-[4.6rem] flex-col items-center justify-center rounded-full bg-white">
              <span className={`font-display font-extrabold leading-none transition-[font-size] duration-300 ${phase === "letter" ? "text-5xl" : "text-2xl"}`} style={{ color: LETTER_COLORS[b.letter] }}>{b.letter}</span>
              {phase !== "letter" && <span className="bingo-in nums font-display text-4xl font-extrabold leading-none text-slate-900">{b.number}</span>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
