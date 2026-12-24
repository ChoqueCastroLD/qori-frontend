// The contract between the show of a raffle and the 3D arena that acts it out.
// Who falls, when and how is all in the published show and in timeline.ts: the
// arena only makes it worth watching.
import type { ShowStage } from "../../../lib/fair/show";
import type { Acting, Insets, Theme } from "../../hall/types";
import type { Participant } from "../shared";

export type { Insets, Theme };
/** Where the show is right now. Everything that moves is a function of this. */
export interface Instant {
  /** Which stage. The first one while people wait for it to start. */
  stage: number;
  /** Ms into that stage. Negative: it starts in that long. Past its length: the pause before the next one (GAP_MS). */
  at: number;
  /** Ms since the last stage ended: the party. Negative until then. Huge for whoever arrives later. */
  over: number;
  /** Show ms per real ms: 0 paused, 1 live, 2 or 4 when fast-forwarding. */
  speed: number;
}
export interface ArenaOptions {
  /** Asked on every frame. */
  read: () => Instant;
  /** Tickets are known by their index in this list. */
  participants: Participant[];
  stages: ShowStage[];
  /** Indices, in order of finish. Never hint at them before the end. */
  winners: number[];
  mine: ReadonlySet<number>;
  theme: Theme; year: number;
  /** The visitor asked their device for less movement. */
  calm: boolean;
  /** Somebody tapped a ticket (a tap, not a drag). */
  onPick?: (index: number) => void;
  /** WebGL is gone for good. */
  onLost?: () => void;
}
/** `Acting` goes by account: whoever writes or throws something shows it on their tickets, in play or in the stands. */
export interface Arena extends Acting {
  /** What the panels cover, in px from each edge: the action is framed in what's left. */
  setInsets: (i: Insets) => void;
  setMine: (mine: ReadonlySet<number>) => void;
  highlight: (index: number | null) => void;
  setDrift: (on: boolean) => void;
  /** A picture of the winner's moment for `w` x `h` px, panels not included. */
  photo: (w: number, h: number) => Promise<Blob | null>;
  dispose: () => void;
}
