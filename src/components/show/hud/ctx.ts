// What every panel of the show can reach without it being handed down by hand.
import { createContext, useContext } from "react";
import type { HallPrefs } from "../../hall/prefs";
import type { HallChat, Insets } from "../../hall/types";
import type { Layout } from "../../hall/useLayout";
import type { Arena } from "../arena/types";
import type { ShowRoom } from "../useShow";

/** Windows that open over the show, one at a time. */
export type Panel = "options" | "help" | "tickets" | "people" | "result";
export interface ShowUi {
  room: ShowRoom; chat: HallChat; meId: string | null;
  arena: Arena | null; /** No 3D here. */ flat: boolean;
  l: Layout; /** What the panels cover. */ insets: Insets;
  prefs: HallPrefs; setPrefs: (change: Partial<HallPrefs>) => void;
  /** It can be heard. Browsers only allow it after a tap. */
  sound: boolean; soundOn: () => void;
  panel: Panel | null; open: (p: Panel | null) => void;
  /** Phones: the whole chat is open. */
  talking: boolean; talk: (on: boolean) => void;
  /** Show the card of an account, by any of its tickets. */
  person: string | null; pick: (ownerId: string | null) => void;
  mention: (nickname: string) => void;
  /** A short notice over the show. */
  say: (text: string) => void;
  backHref: string; /** The demo: another raffle, instead of the same one again. */ onReplay?: () => void;
}
export const Ui = createContext<ShowUi>(null!);
export const useUi = (): ShowUi => useContext(Ui);
