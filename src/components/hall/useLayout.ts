// How the panels are laid out on this screen, right now: a phone held upright
// stacks them under the show, anything wider puts them at its sides.
import { useEffect, useRef, useState, type RefObject } from "react";
import type { Insets } from "./types";

export interface Layout {
  kind: "stack" | "sides"; w: number; h: number;
  /** What the on-screen keyboard takes at the bottom, in px. */
  kb: number;
  /** A phone on its side: very little height. */
  low: boolean;
}
const read = (): Layout => {
  const w = window.innerWidth, h = window.innerHeight, v = window.visualViewport, kb = v ? Math.max(0, Math.round(h - v.height - v.offsetTop)) : 0;
  const sides = w >= 700 && w > h * 1.12;
  return { kind: sides ? "sides" : "stack", w, h, kb: kb > 80 ? kb : 0, low: sides && h < 560 };
};
export function useLayout(): Layout {
  const [l, set] = useState(read);
  useEffect(() => {
    const on = () => set((was) => { const now = read(); return now.kind === was.kind && now.w === was.w && now.h === was.h && now.kb === was.kb ? was : now; });
    window.addEventListener("resize", on); window.visualViewport?.addEventListener("resize", on); window.visualViewport?.addEventListener("scroll", on);
    return () => { window.removeEventListener("resize", on); window.visualViewport?.removeEventListener("resize", on); window.visualViewport?.removeEventListener("scroll", on); };
  }, []);
  return l;
}

type Spot = RefObject<HTMLElement | null>;
/**
 * What the panels really cover, measured: the 3D scene frames the action in
 * what's left. Looked at after every render and whenever one of them changes size.
 */
export function useCover(at: { top: Spot; bottom: Spot; left: Spot; right: Spot }): Insets {
  const [insets, set] = useState<Insets>({ top: 96, right: 0, bottom: 0, left: 0 }), watched = useRef<(HTMLElement | null)[]>([]), ro = useRef<ResizeObserver | null>(null);
  const measure = () => {
    const r = (s: Spot) => s.current?.getBoundingClientRect(), t = r(at.top), b = r(at.bottom), l = r(at.left), rr = r(at.right);
    const next = { top: Math.round(t?.bottom ?? 0), bottom: Math.round(b ? window.innerHeight - b.top : 0), left: Math.round(l?.right ?? 0), right: Math.round(rr ? window.innerWidth - rr.left : 0) };
    set((was) => (was.top === next.top && was.right === next.right && was.bottom === next.bottom && was.left === next.left ? was : next));
  };
  const latest = useRef(measure);
  latest.current = measure;
  useEffect(() => {
    const now = [at.top.current, at.bottom.current, at.left.current, at.right.current];
    if (now.some((el, i) => el !== watched.current[i])) {
      ro.current?.disconnect();
      ro.current = new ResizeObserver(() => latest.current());
      for (const el of now) if (el) ro.current.observe(el);
      watched.current = now;
    }
    measure();
  });
  useEffect(() => { const on = () => latest.current(); window.addEventListener("resize", on); return () => { window.removeEventListener("resize", on); ro.current?.disconnect(); }; }, []);
  return insets;
}
