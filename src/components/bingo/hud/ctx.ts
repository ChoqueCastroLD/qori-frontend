// What every panel of the hall can reach without it being handed down by hand.
import { createContext, useContext, type RefObject } from "react";
import type { Prefs } from "../prefs";
import type { Hall, HallChat, Insets, Reaction, Room } from "../types";
import type { Stamps } from "../useStamps";
import type { MyGame } from "./useGame";
import type { Fit, Layout } from "./useLayout";

/** Windows that open over the hall, one at a time. */
export type Panel = "board" | "options" | "help" | "players" | "result" | "cards";
/** What's being written, shared by every place one can write from. */
export interface Draft { text: string; set: (t: string) => void; input: RefObject<HTMLInputElement | null>; }

export interface HallUi {
  room: Room; chat: HallChat; reactions: Reaction[];
  hall: Hall | null; /** No 3D here. */ flat: boolean;
  l: Layout; fit: Fit; /** What the panels cover. */ insets: Insets;
  prefs: Prefs; setPrefs: (change: Partial<Prefs>) => void;
  game: MyGame; stamps: Stamps;
  /** How the others call me, when they can. */
  myName: string | null;
  panel: Panel | null; open: (p: Panel | null) => void;
  /** Phones: the whole chat is open. */
  talking: boolean; talk: (on: boolean) => void;
  draft: Draft;
  /** Show somebody's card. */
  pick: (userId: string | null) => void;
  /** Start a message for them. */
  mention: (nickname: string) => void;
  /** Throw an emoji, at somebody if given. False when it can't be done (yet). */
  react: (emoji: string, to?: string) => boolean;
  say: (text: string) => void;
  /** The title card is up: the game just started. */
  intro: boolean;
  /** Phones: a replay's controls are out (they hide behind the badge). */
  scrub: boolean; setScrub: (on: boolean) => void;
  backHref: string; onReplay?: () => void;
}
export const Ui = createContext<HallUi>(null!);
export const useUi = (): HallUi => useContext(Ui);
