// What the hall wears for each date: the same room and the same green machine,
// another palette, other things in the air.
import type { Theme } from "../types";

export interface Look {
  /** Night over the hall, from the top down to the horizon. */
  sky: [string, string, string];
  /** The velvet behind the stands, the glow at its foot and the trim on top. */
  curtain: string; curtainGlow: string; trim: string;
  /** The two tones of the stage floor's sunburst, and its ring. */
  floor: [string, string]; ring: string;
  /** Steps of the stands and the strip of light on their edge. */
  step: string; riser: string; strip: string;
  /** The beams from the rig. */
  beams: string[];
  /** The colour of the hall's own light. */
  hall: string;
  /** What floats in the air. */
  air: { kind: "dust" | "snow" | "gold" | "ember"; color: string; count: number };
  /** Fireworks over the hall while nothing happens, 0 to 1. */
  sparks: number; sparkColors: string[];
  confetti: string[];
}

export const GOLD = "#f5b301", GREEN = "#10b981", DEEP = "#06130f";
const PARTY = ["#f5b301", "#10b981", "#3b82f6", "#ef4444", "#8b5cf6", "#ffffff", "#ff7ab8"];

export const LOOKS: Record<Theme, Look> = {
  clasico: {
    sky: ["#02040f", "#081a3a", "#14406a"], curtain: "#1a2a86", curtainGlow: "#2fd3c8", trim: GOLD,
    floor: ["#082a30", "#0c3a40"], ring: GOLD, step: "#163a5c", riser: "#0b1c33", strip: "#ffc93c",
    beams: ["#2ff0a8", "#ffc93c", "#38c6f4", "#ff7ab8"], hall: "#fff1d6",
    air: { kind: "dust", color: "#ffe9a8", count: 90 }, sparks: 0, sparkColors: ["#ffd166", "#34e3a2", "#7cc4ff", "#ff8fc7"], confetti: PARTY,
  },
  navidad: {
    sky: ["#030a14", "#0a2233", "#1b4a5c"], curtain: "#8c1426", curtainGlow: "#ff5a4d", trim: GOLD,
    floor: ["#0c3226", "#124434"], ring: GOLD, step: "#14503c", riser: "#5e1020", strip: "#ffd76a",
    beams: ["#ff5a5a", "#3fe08f", "#ffd76a", "#ffffff"], hall: "#fff0dc",
    air: { kind: "snow", color: "#ffffff", count: 260 }, sparks: 0, sparkColors: ["#ff6b6b", "#3fe08f", "#ffd76a", "#ffffff"], confetti: ["#e11d2f", "#10b981", "#f5b301", "#ffffff", "#0a7f5a"],
  },
  "ano-nuevo": {
    sky: ["#04020c", "#120a36", "#34186a"], curtain: "#1c0e52", curtainGlow: "#f7c948", trim: "#ffd76a",
    floor: ["#0d0a2c", "#181242"], ring: "#ffd76a", step: "#231660", riser: "#0e0930", strip: "#ffd76a",
    beams: ["#ffd76a", "#fff2c2", "#8f7bff", "#2ff0a8"], hall: "#fff2d0",
    air: { kind: "gold", color: "#ffdc7a", count: 200 }, sparks: 0.6, sparkColors: ["#ffd76a", "#fff2c2", "#ff8fc7", "#8fb6ff", "#5cf0b8"], confetti: ["#f5b301", "#ffe08a", "#ffffff", "#10b981", "#c9a227", "#fff2c2"],
  },
  halloween: {
    sky: ["#070312", "#1b0a36", "#4a1a66"], curtain: "#3d1470", curtainGlow: "#ff7a1a", trim: "#ff9a2e",
    floor: ["#1a0d2e", "#27123f"], ring: "#ff9a2e", step: "#2d1650", riser: "#170a2b", strip: "#ff8a1f",
    beams: ["#ff8a1f", "#a855f7", "#9bff3c", "#ffc93c"], hall: "#ffe9d0",
    air: { kind: "ember", color: "#ff9a3c", count: 110 }, sparks: 0, sparkColors: ["#ff8a1f", "#a855f7", "#9bff3c", "#ffc93c"], confetti: ["#ff8a1f", "#a855f7", "#9bff3c", "#111111", "#ffffff"],
  },
};
