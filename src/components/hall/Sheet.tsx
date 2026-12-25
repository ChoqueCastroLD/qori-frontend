import { useEffect, useRef, type ReactNode } from "react";
import Icon from "../Icon";

/**
 * A dialog over a 3D scene, dark like the night outside: a sheet from the bottom on
 * phones, a window on bigger screens. Native <dialog>: the browser traps the
 * focus, closes it on Escape and gives the focus back.
 */
export default function Sheet({ open, onClose, title, children, wide, bare }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; /** No header: the content brings its own. */ bare?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={() => { if (open) onClose(); /* not when it was us: another window may be opening in its place */ }} onClick={(e) => { if (e.target === ref.current) onClose(); }} aria-label={title}
      className={`hall-sheet m-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-hidden rounded-t-3xl p-0 text-white backdrop:bg-black/60 sm:m-auto sm:rounded-3xl ${wide ? "sm:max-w-2xl" : "sm:max-w-md"}`}>
      {open && (
        <div className="flex max-h-[90dvh] flex-col">
          {bare ? <button type="button" onClick={onClose} aria-label="Cerrar" className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-[#1d302b] text-white ring-1 ring-white/15 hover:bg-[#2a3f39]"><Icon name="x" className="h-5 w-5" /></button> : (
            <header className="flex items-center justify-between gap-3 border-b border-white/10 py-2.5 pl-5 pr-3">
              <h2 className="text-lg font-bold">{title}</h2>
              <button type="button" onClick={onClose} aria-label="Cerrar" className="flex h-11 w-11 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10"><Icon name="x" className="h-5 w-5" /></button>
            </header>
          )}
          <div className="scrollbar-thin overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
        </div>
      )}
    </dialog>
  );
}
