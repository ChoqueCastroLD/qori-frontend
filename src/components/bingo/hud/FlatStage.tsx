import { useRef } from "react";
import { LETTER_COLORS, type Ball } from "../types";
import { useUi } from "./ctx";
import { INK } from "./kit";

/**
 * The show where there's no 3D (an old phone, WebGL lost): a stage drawn with
 * gradients, and the ball itself, in the same two beats: letter, then number.
 */
export default function FlatStage() {
  const { room, insets } = useUi(), { ball, phase } = room;
  // Once called it leaves the stage: keep it around just to animate that.
  const last = useRef<Ball | null>(null);
  if (ball && phase) last.current = ball;
  if (room.status !== "drawing") last.current = null;
  const b = ball ?? last.current, color = b ? LETTER_COLORS[b.letter] : "";
  return (
    <>
      <div aria-hidden="true" className="hall-flat absolute inset-0"><i /><i /><i /></div>
      <div aria-hidden="true" className="hall-free pointer-events-none absolute flex justify-center" style={{ top: insets.top, right: insets.right, bottom: insets.bottom, left: insets.left }}>
        {b && (
          <div key={b.number} className={`hall-orb ${phase ? "" : "is-out"} ${phase === "call" ? "is-called" : ""}`} style={{ background: `radial-gradient(circle at 32% 26%, #fff 0%, ${color} 42%, ${color} 62%, #0b0d1c 130%)`, boxShadow: `0 0 0 3px rgb(255 255 255 / .28), 0 18px 60px -8px ${color}` }}>
            <div style={{ color: INK }}>
              {phase === "flight" ? null : phase === "letter" ? <span key="l" className="hall-pop font-display text-[2.6em] font-extrabold leading-none" style={{ color }}>{b.letter}</span>
                : <><span className="font-display text-[1em] font-extrabold leading-none" style={{ color }}>{b.letter}</span><span key="n" className="hall-pop nums font-display text-[2.3em] font-extrabold leading-none">{b.number}</span></>}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
