import { useLayoutEffect, useRef, type ReactNode } from "react";

/** A row of tabs whose mark slides to the current one. It scrolls sideways on a
 * phone and keeps the current tab in view. `panel` is the id of what they show. */
export default function Tabs<T extends string>({ tabs, value, onChange, label, panel }: { tabs: { id: T; label: ReactNode }[]; value: T; onChange: (id: T) => void; label: string; panel: string }) {
  const row = useRef<HTMLDivElement>(null), mark = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const place = () => {
      const on = row.current?.querySelector<HTMLElement>('[aria-selected="true"]');
      const pad = parseFloat(on ? getComputedStyle(on).paddingLeft : "0");
      if (on && mark.current) mark.current.style.transform = `translateX(${on.offsetLeft + pad}px) scaleX(${Math.max(8, on.offsetWidth - pad * 2)})`;
      more();
    };
    // Which side has tabs out of sight (the CSS fades that edge).
    const more = () => {
      const el = row.current!, left = el.scrollLeft > 4, right = el.scrollWidth - el.clientWidth - el.scrollLeft > 4;
      if (left || right) el.dataset.more = left && right ? "both" : left ? "left" : "right"; else delete el.dataset.more;
    };
    row.current?.addEventListener("scroll", more, { passive: true });
    row.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
    place();
    addEventListener("resize", place);
    void document.fonts?.ready.then(place);
    const el = row.current;
    return () => { removeEventListener("resize", place); el?.removeEventListener("scroll", more); };
  }, [value, tabs.length]);
  const key = (e: React.KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === value), to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : -1;
    if (to < 0 || to >= tabs.length) return;
    e.preventDefault(); onChange(tabs[to].id);
    requestAnimationFrame(() => row.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
  };
  return (
    <div ref={row} role="tablist" aria-label={label} className="tabs" onKeyDown={key}>
      {tabs.map((t) => <button key={t.id} type="button" role="tab" id={`t-${t.id}`} aria-selected={value === t.id} aria-controls={panel} tabIndex={value === t.id ? 0 : -1} onClick={() => onChange(t.id)}>{t.label}</button>)}
      <span ref={mark} className="tabs-mark" aria-hidden="true" />
    </div>
  );
}
