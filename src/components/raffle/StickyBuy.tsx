import { useEffect, useState } from "react";
import Lingotes from "../ui/Lingotes";

/** Phone-only bar that keeps the way in at hand while reading further down. */
export default function StickyBuy({ price, label }: { price: number; label: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const target = document.getElementById("compra");
    if (!target) return;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: "-80px 0px 0px" });
    io.observe(target);
    return () => io.disconnect();
  }, []);
  return (
    <div className={`fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 flex items-center justify-between gap-4 border-t border-slate-200 bg-white px-4 py-3 shadow-[0_-8px_24px_-12px_rgb(11_31_26/0.25)] transition-transform duration-300 md:hidden ${show ? "" : "translate-y-[140%]"}`} inert={!show}>
      <span className="font-display text-xl font-extrabold text-slate-900">{price === 0 ? "Gratis" : <Lingotes n={price} />}</span>
      <button type="button" onClick={() => document.getElementById("compra")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="btn btn-primary flex-1">{label}</button>
    </div>
  );
}
