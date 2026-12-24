import { useEffect, useRef } from "react";
import { fitCanvas } from "./arenaFx";
import { arenaMaxH, useViewportH, useWidth } from "./shared";

/** Draws one frame. `k` = 60 fps frames since the last one, `tk` = running count
 * of them, for idle wobbles. */
export type Frame = (k: number, tk: number) => void;

/** The box every canvas game plays in: sizes it and runs the drawing loop. */
export default function CanvasStage({ make, deps, maxW = 760, maxH = 540, title }: { make: (ctx: CanvasRenderingContext2D, W: number, H: number) => Frame; deps: unknown[]; maxW?: number; maxH?: number; title: string }) {
  const [box, width] = useWidth<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const H = Math.min(arenaMaxH(useViewportH()), maxH), W = Math.min(width, maxW);
  useEffect(() => {
    const cvs = canvas.current, ctx = cvs && W >= 200 ? fitCanvas(cvs, W, H) : null;
    if (!ctx) return;
    const frame = make(ctx, W, H);
    let raf = 0, last = performance.now();
    const loop = (t: number) => { frame(Math.min(4, (t - last) / 16.667), t / 16.667); last = t; raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [W, H, ...deps]);
  return <div ref={box} className="overflow-hidden rounded-2xl bg-slate-950" style={{ height: H }}><canvas ref={canvas} style={{ height: "100%" }} role="img" aria-label={title} className="mx-auto block" /></div>;
}

export const calmMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;
