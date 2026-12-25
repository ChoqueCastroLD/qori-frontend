// What moves when it comes into sight (see "motion" in styles/global.css).
// Everything here is an extra: the page reads the same without it.
import { calmMotion } from "../lib/motion";

const scrollDriven = CSS.supports("animation-timeline: view()");
let seen: IntersectionObserver | null = null, near: IntersectionObserver | null = null;

/** 0 to the number the server wrote, keeping whatever is around the digits ("$", "%"). */
function countUp(el: HTMLElement) {
  const text = el.textContent ?? "", m = text.match(/\d[\d,]*(\.\d+)?/);
  if (!m || m[1] || calmMotion()) return;
  const to = Number(m[0].replace(/,/g, "")), fmt = new Intl.NumberFormat("es-PE");
  if (!(to > 0)) return;
  // Its final width from the start: nothing around it moves while it counts.
  el.style.display = "inline-block"; el.style.minWidth = `${el.getBoundingClientRect().width}px`;
  const t0 = performance.now(), ms = 900 + Math.min(600, to * 4);
  let done = false;
  // Whatever happens to the frames (a hidden tab, a busy phone), it ends on the
  // number the server wrote.
  const finish = () => { done = true; el.textContent = text; };
  const step = (now: number) => {
    if (done) return;
    const k = Math.max(0, Math.min(1, (now - t0) / ms)); // a frame may carry a time from before t0
    if (k === 1 || !el.isConnected) return finish();
    el.textContent = text.replace(m[0], fmt.format(Math.round(to * (1 - Math.pow(1 - k, 4)))));
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  window.setTimeout(finish, ms + 250);
  addEventListener("pagehide", finish, { once: true });
  document.addEventListener("astro:before-swap", finish, { once: true });
}

/** Call after every page arrives. */
export function watchMotion(): void {
  const root = document.documentElement;
  root.classList.add("js");
  seen?.disconnect(); near?.disconnect();
  seen = new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting) {
      const el = e.target as HTMLElement;
      el.classList.add("is-seen");
      if (el.hasAttribute("data-count")) countUp(el);
      for (const c of el.querySelectorAll<HTMLElement>("[data-count]")) countUp(c);
      seen!.unobserve(el);
    }
  }, { threshold: 0.25 });
  for (const el of document.querySelectorAll("[data-seen]")) seen.observe(el);

  if (scrollDriven) return;
  // What is already on screen stays as it is: only what comes later arrives.
  const all = [...document.querySelectorAll<HTMLElement>(".reveal")], h = innerHeight;
  for (const el of all) if (el.getBoundingClientRect().top < h) el.classList.add("is-in");
  root.classList.add("io");
  near = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) { e.target.classList.add("is-in"); near!.unobserve(e.target); } }, { rootMargin: "0px 0px -8% 0px" });
  for (const el of all) if (!el.classList.contains("is-in")) near.observe(el);
}
