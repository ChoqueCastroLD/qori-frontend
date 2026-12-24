// The player's bingo cards before the draw: see them, pick your own numbers or
// swap one for another at random. A card is edited as a whole and saved once.
import { useCallback, useEffect, useState } from "react";
import Icon from "../Icon";
import Dialog from "../ui/Dialog";
import { api } from "../../lib/api";
import { live } from "../../lib/live";
import { LETTERS, LETTER_COLORS, type BingoLetter } from "../bingo/types";
import { units } from "../../lib/format";
import { localDate } from "../../lib/time";

interface Card { id: string; seq: number; B: number[]; I: number[]; N: (number | null)[]; G: number[]; O: number[]; }
interface Data { editable: boolean; editableUntil: string | null; totalCards: number; cardsPerNumber: Record<number, number>; cards: Card[]; }
type Cols = Record<BingoLetter, number[]>;

const need = (l: BingoLetter) => (l === "N" ? 4 : 5);
const range = (l: BingoLetter) => { const from = LETTERS.indexOf(l) * 15 + 1; return Array.from({ length: 15 }, (_, i) => from + i); };
const colsOf = (c: Card): Cols => ({ B: c.B, I: c.I, N: c.N.filter((x): x is number => x != null), G: c.G, O: c.O });
const EDIT_ERROR: Record<string, string> = {
  edit_closed: "Ya no se puede cambiar: faltan menos de 5 minutos para el sorteo.",
  duplicate_card: "Otra persona ya tiene exactamente esos números. Cambia alguno.",
  invalid_card: "Revisa los números: cada columna debe estar completa.",
  too_fast: "Vas muy rápido. Espera unos segundos.",
  network: "No hay conexión. Intenta de nuevo.",
};

export default function MyCards({ slug, count, openByDefault = false }: { slug: string; count: number; openByDefault?: boolean }) {
  const [open, setOpen] = useState(openByDefault);
  const [data, setData] = useState<Data | null>(null);
  const load = useCallback(async () => { const r = await api<Data>(`/raffles/${slug}/bingo/cards`); if (r.ok) setData(r.data); }, [slug]);
  useEffect(() => { if (open) void load(); }, [open, count, load]);
  // How many people hold each number changes as cards are sold.
  useEffect(() => (open ? live().on((e) => { if ("sold" in e && e.slug === slug) void load(); }) : undefined), [open, slug, load]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn btn-dark w-full"><Icon name="grid" className="h-4.5 w-4.5" /> Ver {count === 1 ? "mi tarjeta" : `mis ${count} tarjetas`} y elegir números</button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Mis tarjetas" wide>
        {!data ? <div className="grid gap-4 sm:grid-cols-2">{Array.from({ length: Math.min(count, 4) || 1 }, (_, i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-100" />)}</div> : (
          <>
            <p className="mb-5 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
              {data.editable
                ? <>Puedes cambiar tus números{data.editableUntil ? <> hasta el <strong className="text-slate-900">{localDate(data.editableUntil, { weekday: "long", hour: "numeric", minute: "2-digit" })}</strong> </> : ". "}Todas las combinaciones tienen la misma probabilidad.</>
                : "La edición ya cerró. Tus tarjetas quedaron así para el sorteo."}
            </p>
            <div className="grid gap-5 sm:grid-cols-2">
              {data.cards.map((c) => <CardEditor key={c.id} card={c} data={data} onSaved={load} />)}
            </div>
          </>
        )}
      </Dialog>
    </>
  );
}

function CardEditor({ card, data, onSaved }: { card: Card; data: Data; onSaved: () => Promise<void> }) {
  const [draft, setDraft] = useState<Cols | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const complete = draft && LETTERS.every((l) => draft[l].length === need(l));

  const toggle = (l: BingoLetter, n: number) => setDraft((d) => {
    if (!d) return d;
    const has = d[l].includes(n);
    if (!has && d[l].length >= need(l)) return { ...d, [l]: [...d[l].slice(1), n] }; // swap out the oldest pick
    return { ...d, [l]: has ? d[l].filter((x) => x !== n) : [...d[l], n] };
  });
  async function act(fn: () => ReturnType<typeof api>) {
    setBusy(true); setErr("");
    const r = await fn();
    if (r.ok) { await onSaved(); setDraft(null); } else setErr(EDIT_ERROR[r.error!] ?? "No se pudo guardar. Intenta de nuevo.");
    setBusy(false);
  }
  const sorted = (c: Cols): Cols => Object.fromEntries(LETTERS.map((l) => [l, [...c[l]].sort((a, b) => a - b)])) as Cols;

  return (
    <section className={`card overflow-hidden ${draft ? "sm:col-span-2" : ""}`} aria-label={`Tarjeta ${card.seq}`}>
      <header className="flex items-center justify-between gap-2 px-4 pt-3.5">
        <h3 className="font-display font-bold text-slate-900">Tarjeta {card.seq}</h3>
        {data.editable && !draft && <button type="button" disabled={busy} onClick={() => act(() => api(`/bingo/cards/${card.id}/regenerate`, { method: "POST" }))} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 disabled:opacity-50"><Icon name="dice" className="h-4 w-4" /> Otra al azar</button>}
      </header>
      <div className="p-4 pt-3">
        {draft ? (
          <>
            <p className="mb-3 text-sm text-slate-600">Elige 5 números por columna (4 en la N).</p>
            <div className="grid grid-cols-5 gap-1.5">
              {LETTERS.map((l) => (
                <div key={l} className="flex flex-col gap-1">
                  <div className="rounded-lg py-1.5 text-center text-sm font-extrabold text-white" style={{ background: LETTER_COLORS[l] }}>{l}<span className="nums ml-1 font-sans text-xs font-semibold opacity-85">{draft[l].length}/{need(l)}</span></div>
                  {range(l).map((n) => {
                    const on = draft[l].includes(n);
                    return <button key={n} type="button" aria-pressed={on} onClick={() => toggle(l, n)} title={`${units(data.cardsPerNumber[n] ?? 0, "BINGO")} tienen el ${n}`} className={`nums h-9 rounded-lg text-sm font-bold transition ${on ? "bg-slate-900 text-white" : "bg-slate-50 text-slate-600 hover:bg-slate-200"}`}>{n}</button>;
                  })}
                </div>
              ))}
            </div>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => { setDraft(null); setErr(""); }} className="btn btn-line flex-1">Cancelar</button>
              <button type="button" disabled={!complete || busy} onClick={() => act(() => api(`/bingo/cards/${card.id}`, { method: "PATCH", body: { cols: sorted(draft) } }))} className="btn btn-primary flex-1">{busy ? "Guardando" : "Guardar"}</button>
            </div>
          </>
        ) : (
          <>
            <Grid card={card} />
            {data.editable && <button type="button" onClick={() => setDraft(colsOf(card))} className="btn btn-line mt-3 w-full"><Icon name="edit" className="h-4 w-4" /> Elegir mis números</button>}
          </>
        )}
        {err && <p role="alert" className="mt-3 text-sm font-medium text-red-700">{err}</p>}
      </div>
    </section>
  );
}

function Grid({ card }: { card: Card }) {
  return (
    <div className="grid grid-cols-5 gap-1.5">
      {LETTERS.map((l) => <div key={l} className="rounded-lg py-1.5 text-center text-sm font-extrabold text-white" style={{ background: LETTER_COLORS[l] }}>{l}</div>)}
      {[0, 1, 2, 3, 4].map((r) => LETTERS.map((l) => {
        const v = card[l][r];
        return v == null
          ? <div key={`${l}${r}`} className="flex aspect-square items-center justify-center rounded-lg bg-emerald-600 text-white" title="Centro libre"><Icon name="clover" className="h-6 w-6" /></div>
          : <div key={`${l}${r}`} className="nums flex aspect-square items-center justify-center rounded-lg bg-slate-50 font-display text-lg font-bold text-slate-800">{v}</div>;
      }))}
    </div>
  );
}
