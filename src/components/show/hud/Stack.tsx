import type { Ref } from "react";
import { FloatChat } from "../../hall/chat/Float";
import LowerThird, { TitleCard } from "./Caption";
import { ChatSheet } from "./ChatPanel";
import { useUi } from "./ctx";
import Dock from "./Dock";
import Finale from "./Finale";
import Lobby from "./Lobby";
import { MineStrip } from "./Mine";
import TapeBar from "./TapeBar";

/** A phone held upright: the show on top, then what's happening in words, my tickets, and the bar to talk. */
export default function Stack({ solid, unread }: { /** What really covers the arena, to be measured. */ solid: Ref<HTMLDivElement>; unread: number }) {
  const { room, l, fit, insets, talking, intro, caption, banner, scrub } = useUi(), typing = l.kb > 0, over = room.status === "finished", waiting = room.status === "waiting";
  // The whole chat leaves 150 px of show above it, keyboard or not.
  if (talking) return <div ref={solid} className="absolute inset-x-0 z-30" style={{ bottom: l.kb }}><ChatSheet height={Math.max(190, Math.min(Math.round(l.h * 0.6), l.h - l.kb - insets.top - (l.kb ? 110 : 150)))} /></div>;
  const big = waiting ? <Lobby /> : over && banner ? <Finale /> : null;
  return (
    <div className="pointer-events-none absolute inset-x-0 z-20 flex flex-col" style={{ bottom: l.kb }}>
      {/* Nothing floats over the stage while it mustn't be covered: a round being announced, a hit about to land, the winner's moment. */}
      <FloatChat max={fit.lines} aside={(intro || !!caption?.hot || (over && !banner)) && !typing} />
      <div ref={solid} className="pointer-events-auto">
        {!typing && big && <div className="mx-auto max-w-xl px-2.5 pb-1.5">{big}</div>}
        {/* Its place is kept while the show is on: the arena frames the action above it, and nothing jumps when the words change. */}
        {!typing && !big && !over && <div className="mx-auto flex max-w-xl flex-col justify-end px-2.5 pb-1.5" style={{ height: fit.slot }}>{intro ? <TitleCard stage={room.stage + 1} /> : <LowerThird />}</div>}
        <div className="hall-shade-bottom pb-[env(safe-area-inset-bottom)]">
          {!typing && !waiting && <div className="mx-auto max-w-xl"><MineStrip /></div>}
          {!typing && room.tape && scrub && <div className="mx-auto max-w-xl px-2.5 pb-1"><TapeBar /></div>}
          <Dock unread={unread} typing={typing} />
        </div>
      </div>
    </div>
  );
}
