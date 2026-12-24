// The balls and letters of the bingo, as the panels draw them.
import { ballOf, LETTER_COLORS, type BingoLetter } from "../types";

/** Text over the letters' colours: white doesn't reach AA on the orange, this ink does on all five. */
export const INK = "#06130f";

/** A ball as the machine makes them: its letter's colour around a white face. */
export function Ball({ n, size = 28, className = "" }: { n: number; size?: number; className?: string }) {
  return <span className={`hall-ball nums ${className}`} style={{ width: size, height: size, background: LETTER_COLORS[ballOf(n).letter], fontSize: size * 0.44 }}><span>{n}</span></span>;
}
/** A letter on its colour, like the sign of the hall. */
export function Tile({ letter, size = 28, dim, className = "" }: { letter: BingoLetter; size?: number; dim?: boolean; className?: string }) {
  return <span className={`flex shrink-0 items-center justify-center rounded-[26%] font-display font-extrabold leading-none ${className}`} style={{ width: size, height: size, fontSize: size * 0.62, background: dim ? "rgb(255 255 255 / .1)" : LETTER_COLORS[letter], color: dim ? "rgb(255 255 255 / .55)" : INK }}>{letter}</span>;
}
