// TEMPORARY: an empty arena behind the final interface (types.ts).
import type { Arena, ArenaOptions } from "./types";

export { webglAvailable } from "../../hall/scene/govern";
export function createArena(canvas: HTMLCanvasElement, _o: ArenaOptions): Arena {
  const c = canvas.getContext("2d"); if (c) { c.fillStyle = "#070b1c"; c.fillRect(0, 0, canvas.width, canvas.height); }
  return { setInsets() {}, setMine() {}, say() {}, react() {}, wave() {}, highlight() {}, follow: () => () => {}, setDrift() {}, photo: async () => null, dispose() {} };
}
