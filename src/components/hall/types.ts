// What the hall of the bingo and the arena of a raffle's show have in common:
// people who talk and throw things while something happens on a stage.
import type { Me } from "../../lib/api";
import type { ChatMessage } from "../../lib/useChat";

/** The place dresses for the date. */
export type Theme = "clasico" | "navidad" | "ano-nuevo" | "halloween";
/** What the panels cover, in px from each edge. */
export interface Insets { top: number; right: number; bottom: number; left: number; }

/** Something that just happened, in words. Shown between the chat's messages. */
export interface Moment {
  id: string; /** ISO, to place it among the messages. */ at: string;
  /** "ball" and "fall" happen all the time: they're told together, in one line. */
  kind: "start" | "ball" | "fall" | "near" | "lead" | "mine" | "note" | "join" | "win";
  text: string;
  /** Who it's about, if anybody. */
  userIds?: string[];
}

export interface HallChat {
  messages: ChatMessage[]; ready: boolean; closed: boolean;
  me: Pick<Me, "id" | "role"> | null | undefined;
  /** Resolves to an error text, or null when it went through. */
  send: (text: string) => Promise<string | null>;
  remove?: (id: string) => void;
  /** Throw an emoji into the hall, at somebody if `to` is given. Missing when it can't be done. */
  react?: (emoji: string, to?: string) => void;
}
export interface Reaction { id: number; emoji: string; from: string | null; to: string | null; }

/** What the people of the 3D scene do because of the chat. */
export interface Acting {
  /** They just wrote: their character does something. */
  say: (userId: string) => void;
  react: (emoji: string, from: string | null, to: string | null) => void;
  /** The stadium wave, starting at somebody. */
  wave: (from: string | null) => void;
  /** Keep an HTML element over somebody's head until the returned function is called. Its `--x` is
   * how far it is from the left edge, to keep what hangs from it inside the screen. */
  follow: (userId: string, el: HTMLElement) => () => void;
}
