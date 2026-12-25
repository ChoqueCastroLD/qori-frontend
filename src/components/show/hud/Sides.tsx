import type { Ref } from "react";
import Icon from "../../Icon";
import { num } from "../../../lib/format";
import LowerThird, { TitleCard } from "./Caption";
import { ChatColumn } from "./ChatPanel";
import { useUi } from "./ctx";
import Finale from "./Finale";
import Lobby from "./Lobby";
import { MineList } from "./Mine";
import { Roster } from "./People";
import TapeBar from "./TapeBar";

/** Wide screens: my tickets and everybody on the left, the chat on the right, and the show between them, big. */
export default function Sides({ left, right, solid }: { left: Ref<HTMLElement>; right: Ref<HTMLElement>; solid: Ref<HTMLDivElement> }) {
  const { room, l, fit, insets, intro, banner, open } = useUi(), over = room.status === "finished", z = fit.zoom;
  const big = room.status === "waiting" ? <Lobby /> : over && banner ? <Finale /> : null;
  return (
    <>
      <aside ref={left} aria-label="Mis tickets y participantes" className={`absolute bottom-0 left-0 z-20 flex flex-col pl-[env(safe-area-inset-left)] ${l.low ? "hall-shade-left" : ""}`} style={{ top: insets.top + (l.low ? 0 : 8), width: fit.left * z }}>
        <div className={`flex min-h-0 flex-1 flex-col ${l.low ? "" : "hall-panel rounded-tr-3xl pt-2"}`} style={{ zoom: z }}>
          <MineList low={l.low} />
          {l.low ? <button type="button" onClick={() => open("people")} className="mx-2 mb-2 mt-1 flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-white/10 px-3 text-sm font-bold text-white hover:bg-white/20"><Icon name="users" className="h-4 w-4" />{room.status === "playing" ? `Quedan ${num(room.left)}` : "Ver a todos"}</button>
            : <><h2 className="flex h-9 shrink-0 items-center gap-2 px-4 font-sans text-sm font-bold tracking-normal text-white"><Icon name="users" className="h-4 w-4 text-gold-300" />Participantes<span className="nums ml-auto font-semibold text-white/75">{room.status === "playing" ? `Quedan ${num(room.left)}` : num(room.participants.length)}</span></h2><Roster /></>}
        </div>
      </aside>
      <aside ref={right} aria-label="Chat" className="absolute bottom-0 right-0 z-20 flex flex-col pr-[env(safe-area-inset-right)]" style={{ top: insets.top + (l.low ? 0 : 8), width: fit.right * z }}><div className="flex min-h-0 flex-1 flex-col" style={{ zoom: z }}><ChatColumn /></div></aside>
      <div className="pointer-events-none absolute bottom-0 z-20 flex flex-col items-center px-3" style={{ left: fit.left * z, right: fit.right * z }}>
        <div ref={solid} style={{ zoom: z }} className="pointer-events-auto flex w-full max-w-[30rem] flex-col gap-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {big}
          {/* Always the same place while the show is on, so the camera stays put. */}
          {!big && !over && <div className="flex flex-col justify-end" style={{ height: fit.slot }}>{intro ? <TitleCard stage={room.stage + 1} /> : <LowerThird />}</div>}
          {room.tape && <TapeBar />}
        </div>
      </div>
    </>
  );
}
