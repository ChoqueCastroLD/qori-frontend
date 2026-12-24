import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "../Icon";

/**
 * Modal built on the native <dialog>: the browser traps focus, closes on Escape
 * and keeps the rest of the page inert. A sheet from the bottom on phones. It
 * leaves the way it came: what it holds stays until it is out of sight.
 */
export default function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [kept, setKept] = useState(open);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { d.showModal(); document.documentElement.style.overflow = "hidden"; }
    if (!open && d.open) d.close();
    return () => { document.documentElement.style.overflow = ""; };
  }, [open]);
  useEffect(() => {
    if (open) { setKept(true); return; }
    const id = window.setTimeout(() => setKept(false), 320);
    return () => window.clearTimeout(id);
  }, [open]);
  return (
    <dialog
      ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-label={title}
      className={`sheet m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-3xl bg-white p-0 text-slate-900 shadow-pop sm:m-auto sm:rounded-3xl ${wide ? "sm:max-w-2xl" : "sm:max-w-md"}`}
    >
      {(open || kept) && (
        <div className="flex max-h-[92dvh] flex-col">
          <span className="mx-auto mt-2.5 h-1 w-9 rounded-full bg-slate-300 sm:hidden" aria-hidden="true" />
          <header className="flex items-center justify-between gap-3 px-5 pb-3 pt-3 sm:pt-5">
            <h2 className="t-heading">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Cerrar" className="btn btn-icon -mr-2 text-slate-600"><Icon name="x" className="h-5 w-5" /></button>
          </header>
          <div className="overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-1">{children}</div>
        </div>
      )}
    </dialog>
  );
}
