import { memo, useMemo } from "react";
import { avatar } from "../../../lib/img";
import { initial } from "../../../lib/format";
import type { Participant } from "../shared";
import { useUi } from "./ctx";
import { wallFit } from "./wall";

const HUES = [158, 199, 38, 346, 262, 174, 24, 84, 322, 188];
const hueOf = (id: string | null | undefined, i: number) => HUES[[...(id ?? String(i))].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length];
const Face = memo(function Face({ p, i, cell, state, mine, hot, onPick }: { p: Participant; i: number; cell: number; state: "in" | "out" | "won"; mine: boolean; hot: boolean; onPick: (i: number) => void }) {
  const look = { "--hue": hueOf(p.ownerId, i) } as React.CSSProperties, face = cell >= 36, marks = { "data-s": state, "data-mine": mine || undefined, "data-hot": hot || undefined };
  // Thousands of them are dots: nothing to read or to tap.
  if (cell < 20) return <i className="show-face" style={look} {...marks} />;
  return (
    <button type="button" tabIndex={-1} onClick={() => onPick(i)} className="show-face nums" style={look} {...marks}>
      {face ? <>{initial(p.nickname)}{p.avatarUrl && <img src={avatar(p.avatarUrl, 64)} alt="" loading="lazy" decoding="async" />}<b>{p.number}</b></> : p.number}
    </button>
  );
});

/** The show where there's no 3D (an old phone, WebGL lost): a wall with everybody's face and number. They go
 * dark as they fall, mine wear green, whoever the caption talks about lights up, and the winners stay in gold. */
export default function FlatStage() {
  const { room, insets, l, fit: f, caption, pointed, pick, point } = useUi(), ps = room.participants, over = room.status === "finished";
  // Phones: the last things said float over the foot of the show. The wall stays above them.
  const foot = f.lines * 28, w = l.w - insets.left - insets.right - 20, h = l.h - insets.top - insets.bottom - 20 - foot, fit = useMemo(() => wallFit(ps.length, Math.max(120, w), Math.max(100, h)), [ps.length, w, h]);
  const hot = useMemo(() => new Set([...(caption?.hot ? (caption.tickets ?? []) : []), ...(pointed === null ? [] : [pointed])]), [caption, pointed]), won = useMemo(() => new Set(room.winners), [room.winners.length]);
  const onPick = useMemo(() => (i: number) => (ps[i].ownerId ? pick(ps[i].ownerId!) : point(i)), [ps]);
  return (
    <>
      <div aria-hidden="true" className="hall-flat absolute inset-0"><i /><i /></div>
      <div aria-hidden="true" className="absolute flex items-center justify-center" style={{ top: insets.top, right: insets.right, bottom: insets.bottom + foot, left: insets.left }}>
        <div className="show-wall" data-over={over || undefined} style={{ "--cell": `${fit.cell}px`, "--gap": `${fit.gap}px`, gridTemplateColumns: `repeat(${fit.cols}, ${fit.cell}px)` } as React.CSSProperties}>
          {ps.map((p, i) => <Face key={i} p={p} i={i} cell={fit.cell} state={won.has(i) ? "won" : room.out.has(i) ? "out" : "in"} mine={room.mine.has(i)} hot={hot.has(i)} onPick={onPick} />)}
        </div>
      </div>
    </>
  );
}
