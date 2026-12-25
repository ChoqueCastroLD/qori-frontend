// What the chat needs to know about the place it's in. The bingo and the
// raffle's show each provide theirs.
import { createContext, useContext, type ReactNode, type RefObject } from "react";
import type { Acting, HallChat, Moment } from "../types";

/** What's being written, shared by every place one can write from. */
export interface Draft { text: string; set: (t: string) => void; input: RefObject<HTMLInputElement | null>; }
export interface TalkUi {
  chat: HallChat;
  /** What happened in the game, told among the messages, and how to tell several small things at once. */
  moments: Moment[]; run: (list: Moment[]) => ReactNode;
  /** The panels already tell what happens in the game: over the show only what people say floats. */
  hushed?: boolean;
  /** Things to say with one tap, by how it's going. */
  phrases: string[];
  /** Everybody's names, to recognise who's being called. */
  names: string[];
  meId: string | null; /** How the others call me, when they can. */ myName: string | null;
  /** It's happening now: messages carry their time. */
  live: boolean;
  /** Whether somebody has a body in the scene to hang a bubble from. No scene: null. */
  scene: Pick<Acting, "follow"> | null; seated: (userId: string) => boolean;
  /** How many bubbles at once. */
  bubbles: number;
  draft: Draft;
  /** Phones: open the whole chat. */
  talk: (on: boolean) => void;
  /** Show somebody's card. */
  pick: (userId: string | null) => void;
  /** Start a message for them. */
  mention: (nickname: string) => void;
  /** Throw an emoji, at somebody if given. False when it can't be done (yet). */
  react: (emoji: string, to?: string) => boolean;
  /** A short notice over the show. */
  say: (text: string) => void;
}
export const Talk = createContext<TalkUi>(null!);
export const useTalk = (): TalkUi => useContext(Talk);
