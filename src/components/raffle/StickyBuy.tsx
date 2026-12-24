import { useEffect, useState } from "react";
import Lingotes from "../ui/Lingotes";
import { watchSelling } from "../../lib/rafflesStore";
import { unitName, units } from "../../lib/format";

/** Phone only: the way in stays at hand, above the tab bar, whenever the
 * purchase itself is off the screen. It also says what you already hold. */
export default function StickyBuy({ slug, closesAt, price, kind, label }: { slug: string; closesAt: string | null; price: number; kind: string; label: string }) {
  const [away, setAway] = useState(false), [selling, setSelling] = useState(true), [held, setHeld] = useState(0), show = away && selling;
  useEffect(() => watchSelling(slug, closesAt, (s) => setSelling(s === "open")), [slug, closesAt]);
  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent<{ slug: string; held: number }>).detail; if (d.slug === slug) setHeld(d.held); };
    addEventListener("qori:held", on);
    return () => removeEventListener("qori:held", on);
  }, [slug]);
  useEffect(() => {
    const target = document.getElementById("participar") ?? document.getElementById("compra");
    if (!target) return;
    const io = new IntersectionObserver(([e]) => setAway(!e.isIntersecting), { rootMargin: "-64px 0px -140px" });
    io.observe(target);
    return () => io.disconnect();
  }, []);
  return (
    <div className={`fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-4 bg-white px-4 py-2.5 shadow-[0_-1px_0_var(--line),0_-12px_24px_-16px_rgb(11_31_26/0.3)] transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] md:hidden ${show ? "" : "translate-y-[130%]"}`} inert={!show}>
      <span className="min-w-0 leading-tight">
        <strong className="block font-display text-xl font-extrabold text-slate-900">{price === 0 ? "Gratis" : <Lingotes n={price} />}</strong>
        <span className="block truncate text-xs font-semibold text-slate-600">{held > 0 ? `Tienes ${units(held, kind)}` : price === 0 ? `por ${unitName(kind, false)}` : `cada ${unitName(kind, false)}`}</span>
      </span>
      <button type="button" onClick={() => (document.getElementById("participar") ?? document.getElementById("compra"))?.scrollIntoView({ behavior: "smooth", block: "center" })} className="btn btn-primary min-w-0 flex-1">{held > 0 ? "Quiero más" : label}</button>
    </div>
  );
}
