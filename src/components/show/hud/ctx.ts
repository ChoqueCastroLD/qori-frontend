// What every panel of the show can reach without it being handed down by hand.
import { createContext, useContext } from "react";
import type { HallPrefs } from "../../hall/prefs";
import type { HallChat, Insets } from "../../hall/types";
import type { Layout } from "../../hall/useLayout";
import type { Arena } from "../arena/types";
import type { Caption } from "../captions";
import type { Fate } from "../fates";
import type { ShowRoom } from "../useShow";
import type { Fit } from "./fit";
import type { Luck } from "./useLuck";

/** Windows that open over the show, one at a time. */
export type Panel = "options" | "help" | "tickets" | "people" | "result";
export interface ShowUi {
  room: ShowRoom; chat: HallChat; meId: string | null;
  arena: Arena | null; /** No 3D here. */ flat: boolean;
  l: Layout; fit: Fit; /** What the panels cover. */ insets: Insets;
  prefs: HallPrefs; setPrefs: (change: Partial<HallPrefs>) => void;
  /** It can be heard. Browsers only allow it after a tap. */
  sound: boolean; soundOn: () => void;
  panel: Panel | null; open: (p: Panel | null) => void;
  /** A window was closed: only that one goes, not the one that may have just taken its place. */
  shut: (p: Panel) => void;
  /** Phones: the whole chat is open. */
  talking: boolean; talk: (on: boolean) => void;
  /** Show the card of an account, by any of its tickets. */
  pick: (ownerId: string | null) => void;
  mention: (nickname: string) => void;
  /** A short notice over the show. */
  say: (text: string) => void;
  /** My tickets and what became of each, the best first. */
  fates: Fate[];
  /** What's happening on stage right now, in words, and which of my tickets the stage shows in danger. */
  caption: Caption | null; danger: ReadonlySet<number>;
  /** What just happened to my tickets. */
  luck: Luck | null;
  /** A ticket being pointed out in the arena, for a moment. */
  pointed: number | null; point: (index: number) => void;
  /** Between two rounds: the next one is being announced. */
  intro: boolean;
  /** The winner is known and the arena has had its moment: the big line is up. */
  banner: boolean;
  /** Phones: a replay's controls are out (they hide behind the badge). */
  scrub: boolean; setScrub: (on: boolean) => void;
  backHref: string; /** The demo: another raffle, instead of the same one again. */ onReplay?: () => void;
}
export const Ui = createContext<ShowUi>(null!);
export const useUi = (): ShowUi => useContext(Ui);
