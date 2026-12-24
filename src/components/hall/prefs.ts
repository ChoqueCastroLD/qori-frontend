// How each one likes a show, remembered on their device.
import { useEffect, useState } from "react";
import { calmMotion } from "../../lib/motion";
import { setMusic, setVolume } from "./sound/desk";

export interface HallPrefs { /** 0 to 1. */ volume: number; music: boolean; /** The camera moves by itself. */ drift: boolean; /** Show what people throw. */ emojis: boolean; }
const KEY = "qori_bingo"; // from when only the bingo had them
/** `extra`: what only this show asks. */
export function usePrefs<T extends object>(extra: T): [HallPrefs & T, (change: Partial<HallPrefs & T>) => void] {
  const [prefs, set] = useState<HallPrefs & T>(() => {
    const base = { volume: 0.7, music: true, drift: !calmMotion(), emojis: true, ...extra };
    try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return base; }
  });
  useEffect(() => { setVolume(prefs.volume); setMusic(prefs.music); }, [prefs.volume, prefs.music]);
  return [prefs, (change) => set((p) => { const next = { ...p, ...change }; try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ } return next; })];
}
