// Hold the page still when something above what you're looking at changes size:
// a new line of participants while you read the chat, right under your finger.
// Other browsers do it on their own (overflow-anchor); Safari doesn't.

const BLOCKS = "main section, #compra > *";

export function holdStill(): void {
  if (CSS.supports("overflow-anchor", "auto") || !("ResizeObserver" in window)) return;
  const heights = new WeakMap<Element, number>();
  let moved = 0;
  addEventListener("scroll", () => { moved = performance.now(); }, { passive: true });
  // Runs after layout and before painting, so the correction is never seen.
  const watch = new ResizeObserver((changes) => {
    let by = 0;
    for (const { target } of changes) {
      const box = target.getBoundingClientRect(), before = heights.get(target) ?? box.height;
      heights.set(target, box.height);
      if (box.top + before <= 0) by += box.height - before; // it was all above the screen
    }
    // In the middle of a swipe, correcting would stop it dead.
    if (by && performance.now() - moved > 120) scrollBy({ top: by, behavior: "instant" });
  });
  const look = () => {
    watch.disconnect();
    for (const e of document.querySelectorAll(BLOCKS)) if (!e.parentElement?.closest(BLOCKS)) watch.observe(e);
  };
  look();
  document.addEventListener("astro:page-load", look);
}
