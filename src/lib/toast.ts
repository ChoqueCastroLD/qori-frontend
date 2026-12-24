// Said once, where the thumb is: "copied", "saved", "it's yours". Plain DOM, so
// any island or script can call it and it survives going from page to page.
import { ICONS } from "./icons";
import { calmMotion } from "./motion";

const area = (): HTMLElement => {
  let el = document.getElementById("avisos");
  if (!el) { el = document.createElement("div"); el.id = "avisos"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite"); document.body.append(el); }
  return el;
};

export function toast(text: string, { bad = false, ms = bad ? 6000 : 2600 }: { bad?: boolean; ms?: number } = {}): void {
  const el = document.createElement("p");
  el.className = "toast";
  if (bad) el.dataset.bad = "";
  el.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[bad ? "info" : "check-circle"]}</svg>`;
  el.append(text);
  const box = area();
  while (box.children.length > 1) box.firstElementChild!.remove();
  box.append(el);
  window.setTimeout(() => { el.dataset.out = ""; window.setTimeout(() => el.remove(), 300); }, ms);
}

const COLORS = ["#f5b301", "#fccb4a", "#10b981", "#0a7f5a", "#ffffff", "#ef4444"];
/** A handful of pixel confetti from an element (or the middle of the screen). */
export function celebrate(from?: Element | null, pieces = 22): void {
  if (calmMotion() || !("animate" in Element.prototype)) return;
  const r = from?.getBoundingClientRect(), x = r ? r.left + r.width / 2 : innerWidth / 2, y = r ? r.top + r.height / 2 : innerHeight * 0.4;
  for (let i = 0; i < pieces; i++) {
    const bit = document.createElement("i"), a = (Math.PI * 2 * i) / pieces + Math.random() * 0.5, far = 70 + Math.random() * 90;
    bit.className = "confetti";
    bit.style.cssText = `left:${x - 4}px;top:${y - 4}px;background:${COLORS[i % COLORS.length]}`;
    document.body.append(bit);
    bit.animate([
      { transform: "translate(0,0) scale(.4)", opacity: 1 },
      { transform: `translate(${Math.cos(a) * far}px,${Math.sin(a) * far - 50}px) scale(1) rotate(${Math.random() * 180}deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${Math.cos(a) * far * 1.15}px,${Math.sin(a) * far + 90}px) scale(.8) rotate(${Math.random() * 360}deg)`, opacity: 0 },
    ], { duration: 900 + Math.random() * 400, easing: "cubic-bezier(.2,.7,.3,1)" }).onfinish = () => bit.remove();
  }
}
