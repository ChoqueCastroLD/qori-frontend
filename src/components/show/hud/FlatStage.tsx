import { memo, useMemo } from "react";
import { avatar } from "../../../lib/img";
import { initial } from "../../../lib/format";
import type { Participant } from "../shared";
import { useUi } from "./ctx";
import Dots from "./Dots";
import { hueOf, wallFit, type Wall } from "./wall";

const Face = memo(function Face({ p, i, face, state, mine, hot, onPick }: { p: Participant; i: number; face: boolean; state: "in" | "out" | "won"; mine: boolean; hot: boolean; onPick: (i: number) => void }) {
  return (
    <button type="button" tabIndex={-1} onClick={() => onPick(i)} className="show-face nums" style={{ "--hue": hueOf(p.ownerId, i) } as React.CSSProperties} data-s={state} data-mine={mine || undefined} data-hot={hot || undefined}>
      {face ? <>{initial(p.nickname)}{p.avatarUrl && <img src={avatar(p.avatarUrl, 64)} alt="" loading="lazy" decoding="async" />}<b>{p.number}</b></> : p.number}
    </button>
  );
});
const Faces = memo(function Faces({ ps, fit, out, won, mine, hot, onPick }: Wall & { onPick: (i: number) => void }) {
  return (
    <div className="show-wall" style={{ "--cell": `${fit.cell}px`, "--gap": `${fit.gap}px`, gridTemplateColumns: `repeat(${fit.cols}, ${fit.cell}px)` } as React.CSSProperties}>
      {ps.map((p, i) => <Face key={i} p={p} i={i} face={fit.cell >= 36} state={won.has(i) ? "won" : out.has(i) ? "out" : "in"} mine={mine.has(i)} hot={hot.has(i)} onPick={onPick} />)}
    </div>
  );
});

/** The show where there's no 3D (an old phone, WebGL lost): a wall with everybody's face and number. They go
 * dark as they fall, mine wear green, whoever the caption talks about lights up, and the winners stay in gold. */
export default function FlatStage() {
  const { room, insets, l, fit: f, caption, pointed, pick, point } = useUi(), ps = room.participants;
  // Phones: the last things said float over the foot of the show. The wall stays above them.
  const foot = f.lines * 28, w = l.w - insets.left - insets.right - 20, h = l.h - insets.top - insets.bottom - 20 - foot, fit = useMemo(() => wallFit(ps.length, Math.max(120, w), Math.max(100, h)), [ps.length, w, h]);
  const hot = useMemo(() => new Set([...(caption?.hot ? (caption.tickets ?? []) : []), ...(pointed === null ? [] : [pointed])]), [caption, pointed]), won = useMemo(() => new Set(room.winners), [room.winners.length]);
  const onPick = useMemo(() => (i: number) => (ps[i].ownerId ? pick(ps[i].ownerId!) : point(i)), [ps]), wall: Wall = { ps, fit, out: room.out, won, mine: room.mine, hot };
  return (
    <>
      <div aria-hidden="true" className="hall-flat absolute inset-0"><i /><i /></div>
      <div aria-hidden="true" className="absolute flex items-center justify-center" style={{ top: insets.top, right: insets.right, bottom: insets.bottom + foot, left: insets.left }}>
        {fit.cell < 20 ? <Dots {...wall} /> : <Faces {...wall} onPick={onPick} />}
      </div>
    </>
  );
}
