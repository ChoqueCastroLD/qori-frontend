// The recorded voice that calls the balls.
import { prime, say } from "../hall/sound/desk";
import type { BingoLetter } from "./types";

const clip = (name: string) => `/audio/bingo/${name}.mp3`;
const callName = (letter: BingoLetter, n: number) => `${letter.toLowerCase()}${n}`;
/** The five letters are said again and again: have them from the start. */
export function primeLetters(): void { for (const l of ["b", "i", "n", "g", "o"]) prime(clip(l)); }
/** Load a call ahead of time, so the voice lands on the beat. */
export function primeCall(letter: BingoLetter, n: number): void { prime(clip(callName(letter, n))); }
/** The call has two beats, like the ball: "Be...", and when the number shows,
 * "Be, doce". `squeeze` is how long those beats are (1 = as designed). Too fast
 * for two, it's said at once. */
const TWO_BEATS = 0.5;
export function sayLetter(letter: BingoLetter, n: number, squeeze: number): void { say(clip(squeeze < TWO_BEATS ? callName(letter, n) : letter.toLowerCase())); }
export function sayNumber(letter: BingoLetter, n: number, squeeze: number): void { if (squeeze >= TWO_BEATS) say(clip(callName(letter, n))); }
export function sayWin(kind: "you" | "single" | "tie"): void { say(clip(`win-${kind}`)); }
