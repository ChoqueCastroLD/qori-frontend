// Hundreds or thousands of tickets in the show without 3D: nothing to read or to
// tap, so instead of an element each they are dots on a canvas. Two canvases,
// one over the other. The lower one has everybody, and is only touched where
// somebody falls; the upper one, the few who wear a ring over their neighbours.
import { memo, useLayoutEffect, useMemo, useRef } from "react";
import { hueOf, type Some, type Wall } from "./wall";

/** Room around the dots for the light of the ones at the edge, and the colours of the faces (.show-face in global.css). */
const EDGE = 14, GONE = "rgb(181 186 196 / .2)", MINE = "#00d492", GOLD = "#fccb4a", tone = (hue: number) => `hsl(${hue} 72% 68%)`;
const LAYER = { position: "absolute", inset: 0, width: "100%", height: "100%" } as const;

export default memo(function Dots({ ps, fit, out, won, mine, hot }: Wall) {
  const { cell, gap, cols } = fit, step = cell + gap, w = cols * step - gap + 2 * EDGE, h = Math.ceil(ps.length / cols) * step - gap + 2 * EDGE;
  const lower = useRef<HTMLCanvasElement>(null), upper = useRef<HTMLCanvasElement>(null), painted = useRef<Some | null>(null), hues = useMemo(() => ps.map((p, i) => hueOf(p.ownerId, i)), [ps]);
  const x = (i: number) => EDGE + cell / 2 + (i % cols) * step, y = (i: number) => EDGE + cell / 2 + Math.floor(i / cols) * step;
  const disc = (c: CanvasRenderingContext2D, i: number, fill: string, r: number) => { c.fillStyle = fill; c.beginPath(); c.arc(x(i), y(i), r, 0, Math.PI * 2); c.fill(); };

  useLayoutEffect(() => {
    // Sharper than this can't be told apart on a dot, and every pixel is painted by the processor.
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const el of [lower.current!, upper.current!]) { el.width = Math.round(w * dpr); el.height = Math.round(h * dpr); el.getContext("2d")?.scale(dpr, dpr); }
    painted.current = null;
  }, [ps, fit]);
  useLayoutEffect(() => {
    const c = lower.current!.getContext("2d"), was = painted.current;
    if (!c) return;
    ps.forEach((_, i) => {
      const off = out.has(i);
      if (was?.has(i) === off) return;
      c.clearRect(x(i) - step / 2, y(i) - step / 2, step, step);
      disc(c, i, off ? GONE : tone(hues[i]), (cell / 2) * (off ? 0.82 : 1));
    });
    painted.current = out;
  }, [ps, fit, out]);
  useLayoutEffect(() => {
    const c = upper.current!.getContext("2d");
    if (!c) return;
    c.clearRect(0, 0, w, h);
    // Mine, whoever the caption talks about and the winners.
    for (const i of new Set([...mine, ...hot, ...won])) {
      const me = mine.has(i), off = out.has(i), top = won.has(i), gold = top || hot.has(i), r = (cell / 2) * (top ? 1.3 : gold ? 1.18 : off ? 0.82 : 1);
      c.globalAlpha = off && !me ? 0.3 : 1;
      if (gold || !off) disc(c, i, gold ? "rgb(245 179 1 / .3)" : "rgb(52 211 153 / .3)", r + (gold ? 7 : 5));
      disc(c, i, gold ? GOLD : off ? MINE : "#fff", r + (gold ? 3 : off ? 1.5 : 2));
      disc(c, i, me ? (off ? "#0f3d31" : MINE) : off ? "#b5bac4" : tone(hues[i]), r);
    }
  }, [ps, fit, out, won, mine, hot]);
  return <div className="relative" style={{ width: w, height: h, margin: -EDGE }}><canvas ref={lower} style={LAYER} /><canvas ref={upper} style={LAYER} /></div>;
});
