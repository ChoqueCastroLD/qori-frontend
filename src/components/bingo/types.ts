// What the bingo hall shows, whoever provides it: the lobby, the live game, a
// replay or the demo.
import type { Me } from "../../lib/api";
import type { BingoCard } from "../../lib/fair/bingo";
import type { ChatMessage } from "../../lib/useChat";
import type { Phase, Pulse } from "./clock";

export type { BingoCard, Phase, Pulse };
export type BingoLetter = "B" | "I" | "N" | "G" | "O";
export const LETTERS: BingoLetter[] = ["B", "I", "N", "G", "O"];
export const LETTER_COLORS: Record<BingoLetter, string> = { B: "#3b82f6", I: "#ef4444", N: "#8b5cf6", G: "#0f9f6e", O: "#ea8a0a" };

export interface Ball { letter: BingoLetter; number: number; }
export const letterOf = (n: number): BingoLetter => LETTERS[Math.min(4, Math.floor((n - 1) / 15))];
export const ballOf = (n: number): Ball => ({ letter: letterOf(n), number: n });

/** The hall dresses for the date. */
export type Theme = "clasico" | "navidad" | "ano-nuevo" | "halloween";

export interface Participant {
  userId: string; nickname: string; username?: string | null; avatarUrl: string | null; suertudo: boolean;
  /** Columns full on their best card, marked cells on it (free centre included: 25 is a full card) and how many
   * cards they hold (null while a paid bingo is on sale: nobody is told). */
  bestLetters: BingoLetter[]; marks: number; cards: number | null;
  won?: boolean;
}
export interface MyCard extends BingoCard { seq: number; }
export interface BingoWinner { userId: string | null; nickname: string; avatarUrl: string | null; shareUsd: number; cards: number; message?: string | null; /** The card that won. */ card?: MyCard | null; }
export interface MyWin { shareUsd: number; claimCodes: string[]; prizeStatus: string; cards?: number; }

/** Something that just happened, in words. Shown between the chat's messages. */
export interface Moment {
  id: string; /** ISO, to place it among the messages. */ at: string;
  kind: "start" | "ball" | "near" | "lead" | "mine" | "note" | "join" | "bingo";
  text: string;
  /** For a ball: which one, and how many cards had it. */
  ball?: Ball; cards?: number;
  /** Who it's about, if anybody. */
  userIds?: string[];
}

/** "¿Qué letra sale?": a game of its own between two balls, for everybody in the
 * hall. Only for fun: it wins nothing and changes nothing. */
export interface Guess {
  /** There's still time to choose for the next ball. */
  open: boolean;
  mine: BingoLetter | null;
  /** How many people chose each letter for the next ball. */
  votes: Record<BingoLetter, number>;
  /** Balls of each letter still in the machine: the clue. */
  left: Record<BingoLetter, number>;
  /** How it went with the last ball, from the moment its letter shows. */
  last: { ball: number; letter: BingoLetter; mine: BingoLetter | null; right: number; total: number; /** Who got it. */ users: string[] } | null;
  /** Mine: how many right in this game, and in a row. */
  hits: number; streak: number;
  /** The best of the room. */
  top: { userId: string; nickname: string; hits: number }[];
  choose: (l: BingoLetter) => void;
}

/** Before the game: until when one can still get in. */
export interface Lobby { closesAt: string | null; /** False once the list is sealed and the public random value is on its way. */ open: boolean; free: boolean; sold: number; total: number; }

/** Controls of a replay. */
export interface Tape { playing: boolean; speed: number; ball: number; last: number; toggle: () => void; seek: (ball: number) => void; setSpeed: (x: number) => void; }

export interface Room {
  mode: "live" | "replay" | "demo";
  slug: string;
  status: "lobby" | "drawing" | "finished";
  title: string;
  prizeUsd: number;
  theme: Theme; /** The one a New Year's hall celebrates. */ year: number;
  /** The clock, for whatever moves on every frame. */
  pulse: () => Pulse;
  /** Balls already called, in order. The one being revealed isn't in yet. */
  balls: number[];
  ball: Ball | null;
  phase: Phase;
  intervalSec: number;
  /** Seconds until the next ball (in the lobby, until the draw), right now. */
  secondsLeft: () => number;
  lobby: Lobby | null;
  players: Participant[];
  lettersDone: Record<BingoLetter, number>;
  totalCards: number;
  cardsPerNumber: Record<number, number>;
  meId: string | null;
  cards: MyCard[];
  win: MyWin | null;
  winners: BingoWinner[];
  viewers: number;
  moments: Moment[];
  guess: Guess | null;
  tape?: Tape;
}

// ------------------------------------------------------------------- chat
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

// -------------------------------------------------------------- the 3D hall
export interface Insets { top: number; right: number; bottom: number; left: number; }
export interface HallOptions {
  /** Asked on every frame. Null while loading. */
  read: () => Pulse | null;
  theme: Theme; /** For the New Year's hall. */ year: number;
  /** The visitor asked their device for less movement. */
  calm: boolean;
  /** Somebody tapped an avatar (a tap, not a drag). */
  onPick?: (userId: string) => void;
  /** WebGL is gone for good: show the flat hall. */
  onLost?: () => void;
}
/** What the panels can ask of the 3D hall. */
export interface Hall {
  /** Who's playing. Call it with every new list: newcomers get a seat, the rest only what changed. */
  setPlayers: (players: Participant[], meId: string | null) => void;
  /** What the panels cover, in px from each edge: the action is framed in what's left. */
  setInsets: (i: Insets) => void;
  /** They just wrote in the chat: their avatar does something. */
  say: (userId: string) => void;
  react: (emoji: string, from: string | null, to: string | null) => void;
  /** The stadium wave, starting at somebody. */
  wave: (from: string | null) => void;
  /** These people have something to celebrate (they guessed the letter). */
  cheer: (userIds: string[]) => void;
  /** Point somebody out; null lets go. */
  highlight: (userId: string | null) => void;
  /** Keep an HTML element over somebody's head until the returned function is called. Its `--x` is
   * how far it is from the left edge, to keep what hangs from it inside the screen. */
  follow: (userId: string, el: HTMLElement) => () => void;
  /** The camera moves by itself. */
  setDrift: (on: boolean) => void;
  /** A picture of the hall right now, framed for `w` x `h` px (the winner once there is one), panels not included.
   * Null if it can't be taken. */
  photo: (w: number, h: number) => Promise<Blob | null>;
  dispose: () => void;
}

// ------------------------------------------------------------------- cards
export const columnsOf = (c: BingoCard): (number | null)[][] => [c.B, c.I, c.N, c.G, c.O];
/** Numbers still missing to fill the card. */
export const missingOf = (c: BingoCard, drawn: Set<number>): number[] => columnsOf(c).flat().filter((n): n is number => n !== null && !drawn.has(n));
export const perLetter = (v = 0): Record<BingoLetter, number> => ({ B: v, I: v, N: v, G: v, O: v });
