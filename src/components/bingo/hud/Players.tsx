import { useState } from "react";
import Avatar from "../../ui/Avatar";
import { num } from "../../../lib/format";
import { LETTER_COLORS, LETTERS, type Participant } from "../types";

/** The race: who is closest to filling a card. */
export default function Players({ players, meId, finished, onHover, height = "h-72" }: { players: Participant[]; meId: string | null; finished: boolean; onHover?: (id: string | null) => void; height?: string }) {
  const [more, setMore] = useState(60);
  const mine = players.findIndex((p) => p.userId === meId);
  const row = (p: Participant, i: number) => {
    const left = 25 - p.marks, me = p.userId === meId;
    return (
      <li key={p.userId} onMouseEnter={() => onHover?.(p.userId)} onMouseLeave={() => onHover?.(null)} className={`flex items-center gap-2.5 px-4 py-2 ${p.won ? "bg-gold-100" : me ? "bg-emerald-50" : ""}`}>
        <span className="nums w-6 text-sm font-bold text-slate-500">{i + 1}</span><Avatar src={p.avatarUrl} name={p.nickname} size={32} gold={p.suertudo} />
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold text-slate-900">{p.nickname}{me && " (tú)"}</span><span className="flex gap-0.5" aria-hidden="true">{LETTERS.map((L) => <span key={L} className="h-1.5 w-4 rounded-full bg-slate-200" style={p.bestLetters.includes(L) ? { background: LETTER_COLORS[L] } : undefined} />)}</span></span>
        <span className={`nums shrink-0 text-sm font-bold ${left <= 2 ? "text-gold-700" : "text-slate-500"}`}>{!left ? "Llena" : finished ? `le faltaron ${left}` : `le faltan ${left}`}</span>
      </li>
    );
  };
  return (
    <section aria-label="Jugadores" className={`card flex flex-col overflow-hidden ${height}`}>
      <header className="flex items-baseline justify-between border-b border-slate-100 px-4 py-3"><h3 className="font-bold text-slate-900">Quién va ganando</h3><span className="nums text-sm text-slate-500">{num(players.length)} jugadores</span></header>
      <ol className="scrollbar-thin flex-1 divide-y divide-slate-100 overflow-y-auto">
        {mine > 4 && row(players[mine], mine)}
        {players.slice(0, more).map(row)}
        {players.length > more && <li className="p-3 text-center"><button type="button" onClick={() => setMore(more + 100)} className="text-sm font-bold text-emerald-800 hover:underline">Ver más</button></li>}
      </ol>
    </section>
  );
}
