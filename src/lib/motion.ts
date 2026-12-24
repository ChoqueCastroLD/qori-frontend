/** The visitor asked their device for less movement. */
export const calmMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;
