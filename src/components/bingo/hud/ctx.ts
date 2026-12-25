// What every panel of the hall can reach without it being handed down by hand.
import { createContext, useContext } from "react";
import type { HallPrefs } from "../../hall/prefs";
import type { Layout } from "../../hall/useLayout";
import type { Hall, HallChat, Insets, Room } from "../types";
import type { Stamps } from "../useStamps";
import type { MyGame } from "./useGame";
import type { Fit } from "./fit";

/** Windows that open over the hall, one at a time. */
export type Panel = "board" | "options" | "help" | "players" | "result" | "cards";
/** What the bingo asks each one, besides what every show does. */
export interface Prefs extends HallPrefs { /** Stamp my numbers myself. */ stamp: boolean; /** Show the guessing game. */ guess: boolean; }

export interface HallUi {
  room: Room; chat: HallChat;
  hall: Hall | null; /** No 3D here. */ flat: boolean;
  l: Layout; fit: Fit; /** What the panels cover. */ insets: Insets;
  prefs: Prefs; setPrefs: (change: Partial<Prefs>) => void;
  game: MyGame; stamps: Stamps;
  panel: Panel | null; open: (p: Panel | null) => void;
  /** Phones: the whole chat is open. */
  talking: boolean; talk: (on: boolean) => void;
  /** Show somebody's card. */
  pick: (userId: string | null) => void;
  /** Start a message for them. */
  mention: (nickname: string) => void;
  say: (text: string) => void;
  /** The title card is up: the game just started. */
  intro: boolean;
  /** Phones: a replay's controls are out (they hide behind the badge). */
  scrub: boolean; setScrub: (on: boolean) => void;
  backHref: string; onReplay?: () => void;
}
export const Ui = createContext<HallUi>(null!);
export const useUi = (): HallUi => useContext(Ui);
