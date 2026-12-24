// How each one likes the hall, remembered on their device.
import { useEffect, useState } from "react";
import { calmMotion } from "../../lib/motion";
import { setMusic, setVolume } from "./audio";

export interface Prefs { /** 0 to 1. */ volume: number; music: boolean; /** The camera moves by itself. */ drift: boolean; /** Show what people throw. */ emojis: boolean; /** Stamp my numbers myself. */ stamp: boolean; /** Show the guessing game. */ guess: boolean; }
const KEY = "qori_bingo";
const initial = (): Prefs => {
  const base: Prefs = { volume: 0.7, music: true, drift: !calmMotion(), emojis: true, stamp: true, guess: true };
  try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return base; }
};
export function usePrefs(): [Prefs, (change: Partial<Prefs>) => void] {
  const [prefs, set] = useState(initial);
  useEffect(() => { setVolume(prefs.volume); setMusic(prefs.music); }, [prefs.volume, prefs.music]);
  return [prefs, (change) => set((p) => { const next = { ...p, ...change }; try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ } return next; })];
}
