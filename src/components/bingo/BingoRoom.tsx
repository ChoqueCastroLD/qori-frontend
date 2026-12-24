import { calmMotion } from "../../lib/motion";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Icon from "../Icon";
import Dialog from "../ui/Dialog";
import { useWakeLock } from "../ui/hooks";
import { num, usd } from "../../lib/format";
import { hush, playSfx, setVolume, unlock } from "./audio";
import BallReveal from "./hud/BallReveal";
import { BallBoard, CalledStrip, CountdownRing } from "./hud/Board";
import { CardPicker, FloatingCard, markKey, PlayCard } from "./hud/PlayCard";
import Players from "./hud/Players";
import Result from "./hud/Result";
import type { BingoScene3D } from "./scene3d";
import { missingOf, type FloatingReaction, type Room } from "./types";

type Panel = "cards" | "chat" | "players";
interface Spot { seq: number; slot: number; small: boolean; }
/** Where each open card starts on a desktop: next to the panels first, so the
 * machine stays in view. */
const SLOTS: CSSProperties[] = [{ left: 320 }, { right: 336 }, { left: "calc(50% - 128px)" }];
const ROUND = "flex h-11 w-11 items-center justify-center rounded-full bg-slate-900/75 text-white transition hover:bg-slate-900/90";
const useWide = () => { const [w, set] = useState(() => matchMedia("(min-width: 1024px)").matches); useEffect(() => { const m = matchMedia("(min-width: 1024px)"), on = () => set(m.matches); m.addEventListener("change", on); return () => m.removeEventListener("change", on); }, []); return w; };

/**
 * The bingo hall. It doesn't know whether the game is live, a replay or the
 * demo: it just shows a Room.
 */
export default function BingoRoom({ room, chat, reactions = [], gate, onReplay, backHref }: { room: Room; chat: (height: string) => ReactNode; reactions?: FloatingReaction[]; /** What the entrance says. Without it the game starts right away (they already tapped something). */ gate?: { title: string; text: string; go: string; alt?: { label: string; run: () => void } }; onReplay?: () => void; backHref: string }) {
  const wide = useWide(), over = room.status === "finished", demo = room.mode === "demo";
  const [entered, setEntered] = useState(!gate);
  const [panel, setPanel] = useState<Panel | null>(room.cards.length ? "cards" : "players");
  const [side, setSide] = useState<"chat" | "players">("chat");
  const [board, setBoard] = useState(false), [help, setHelp] = useState(false), [prefs, setPrefs] = useState(false), [result, setResult] = useState(false);
  const [vol, setVol] = useState(0.7), [drift, setDrift] = useState(() => !calmMotion()), [emojis, setEmojis] = useState(true);
  useWakeLock(entered && !over);
  useEffect(() => { setVolume(vol); }, [vol]);
  useEffect(() => { if (!gate) { unlock(); room.tape?.toggle(); } return hush; }, []);

  // The result opens by itself, once per game.
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!over) { setShown(false); setResult(false); return; }
    if (shown || !entered) return;
    setShown(true);
    const id = window.setTimeout(() => setResult(true), 1600);
    return () => window.clearTimeout(id);
  }, [over, entered]);

  // --- my cards, the closest to winning first
  const drawn = useMemo(() => new Set(room.balls), [room.balls.length, room.balls.at(-1)]);
  const last = room.balls.at(-1) ?? null;
  const ranked = useMemo(() => room.cards.map((c) => ({ c, left: missingOf(c, drawn) })).sort((a, b) => a.left.length - b.left.length || a.c.seq - b.c.seq), [room.cards, drawn]);
  const bySeq = useMemo(() => new Map(room.cards.map((c) => [c.seq, c])), [room.cards]);
  const lucky = [...new Set(ranked.filter((x) => x.left.length === 1).map((x) => x.left[0]))].sort((a, b) => a - b);
  const [picked, setPicked] = useState<number | null>(null); // phone: null = follow the best one
  const current = (picked && bySeq.get(picked)) || ranked[0]?.c;
  const [open, setOpen] = useState<Spot[]>([]);
  const greeted = useRef(false);
  useEffect(() => { if (!greeted.current && ranked.length) { greeted.current = true; setOpen(ranked.slice(0, 2).map((x, slot) => ({ seq: x.c.seq, slot, small: false }))); setPanel("cards"); } }, [ranked]);
  const openCard = (seq: number) => setOpen((o) => {
    if (o.some((x) => x.seq === seq)) return o.filter((x) => x.seq !== seq);
    const slot = [0, 1, 2].find((s) => !o.some((x) => x.slot === s)) ?? o[0].slot;
    return [...(o.length === 3 ? o.slice(1) : o), { seq, slot, small: false }];
  });

  const [daubs, setDaubs] = useState(new Set<string>()), [circles, setCircles] = useState(new Set<string>());
  const onCell = (seq: number) => (n: number) => {
    const key = markKey(seq, n), on = drawn.has(n), flip = (s: Set<string>) => { const next = new Set(s); if (!next.delete(key)) next.add(key); return next; };
    if (on) { playSfx(daubs.has(key) ? "undaub" : "daub"); setDaubs(flip); } else { playSfx("circle"); setCircles(flip); }
  };

  const [hit, setHit] = useState<{ n: number; cards: number } | null>(null);
  const seen = useRef(room.balls.length);
  useEffect(() => {
    const grew = room.balls.length === seen.current + 1;
    seen.current = room.balls.length;
    if (!grew || last === null) return;
    const cards = room.cards.filter((c) => [c.B, c.I, c.N, c.G, c.O].flat().includes(last)).length;
    if (!cards) return;
    setHit({ n: last, cards }); playSfx("hit");
    const id = window.setTimeout(() => setHit(null), 2600);
    return () => window.clearTimeout(id);
  }, [room.balls.length]);

  // --- 3D hall (three.js comes in its own chunk)
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<BingoScene3D | null>(null);
  const [flat, setFlat] = useState(false);
  const latest = useRef(room);
  latest.current = room;
  useEffect(() => {
    let s: BingoScene3D | null = null, gone = false;
    void import("./scene3d").then((m) => {
      if (gone || !canvas.current) return;
      if (!m.webglAvailable()) return setFlat(true);
      s = scene.current = new m.BingoScene3D(canvas.current);
      s.setParticipants(latest.current.players, latest.current.meId ?? "");
    }).catch(() => setFlat(true));
    return () => { gone = true; scene.current = null; s?.dispose(); };
  }, []);
  useEffect(() => room.subscribe((e) => {
    if (e.type === "draw") scene.current?.drawBall(e.ball.letter, e.ball.number, e.scale);
    if (e.type === "bingo") scene.current?.celebrate();
    if (e.type === "jump") crowd.current = "";
  }), [room.mode, room.slug]);
  const crowd = useRef("");
  useEffect(() => {
    if (!scene.current) return;
    const ids = `${room.players.length}:${room.players.reduce((h, p) => (h + p.userId.length * 31 + p.userId.charCodeAt(p.userId.length - 1)) | 0, 7)}`;
    if (ids !== crowd.current) { crowd.current = ids; scene.current.setParticipants(room.players, room.meId ?? ""); } else scene.current.updateProgress(room.players);
  }, [room.players, room.meId]);
  useEffect(() => { scene.current?.setAutoCamera(drift); }, [drift]);

  // --- reactions rise from whoever sent them
  const [flying, setFlying] = useState<(FloatingReaction & { px: number; py: number })[]>([]);
  const done = useRef(0);
  useEffect(() => {
    const fresh = reactions.filter((r) => r.id > done.current);
    if (!fresh.length) return;
    done.current = fresh.at(-1)!.id;
    if (!emojis) return;
    const add = fresh.map((r) => { const p = r.userId ? scene.current?.worldToScreen(r.userId) : null; return { ...r, px: p?.x ?? (innerWidth * r.x) / 100, py: p?.y ?? innerHeight * 0.7 }; });
    setFlying((f) => [...f, ...add].slice(-30));
    window.setTimeout(() => setFlying((f) => f.filter((x) => !add.some((a) => a.id === x.id))), 2300);
  }, [reactions]);

  const enter = (then?: () => void) => { unlock(); playSfx("click"); setEntered(true); if (room.tape && !room.tape.playing && !over) room.tape.toggle(); then?.(); try { if (!demo && !localStorage.getItem("qori_bingo_help")) { localStorage.setItem("qori_bingo_help", "1"); if (!over) setHelp(true); } } catch { /* ignore */ } };
  const tape = room.tape;
  const props = (seq: number) => ({ card: bySeq.get(seq)!, drawn, last, finished: over, daubs, circles, onCell: onCell(seq) });
  const tabs: [Panel, string, string][] = [...(room.cards.length ? [["cards", "ticket", "Tarjetas"] as [Panel, string, string]] : []), ["players", "users", "Jugadores"], ["chat", "chat", "Chat"]];

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#f3efe2] text-slate-700">
      {flat ? <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_100%,#cfe6d8_0%,#ecf3e6_55%,#f3efe2_100%)]" /> : <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 block h-full w-full" />}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 overflow-hidden">{flying.map((r) => <span key={r.id} className="bingo-float absolute text-3xl" style={{ left: r.px, top: r.py }}>{r.emoji}</span>)}</div>

      {/* ---- top: what is at stake, the balls, the clock */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 grid grid-cols-[1fr_auto] items-start gap-x-3 gap-y-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] lg:grid-cols-[1fr_auto_1fr] lg:p-4">
        <div className="pointer-events-auto flex min-w-0 max-w-[min(20rem,100%)] items-center gap-2.5 justify-self-start rounded-2xl bg-slate-900/75 p-2 pr-4 text-white">
          <a href={backHref} aria-label={demo ? "Volver al inicio" : "Volver al sorteo"} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20"><Icon name="chevron-left" className="h-5 w-5" /></a>
          <div className="min-w-0"><h1 className="truncate font-sans text-sm font-bold tracking-normal">{room.title}</h1><p className="truncate text-sm text-white/75">{room.prizeUsd > 0 && <strong className="text-gold-300">{usd(Math.round(room.prizeUsd * 100))}</strong>}{room.prizeUsd > 0 && ", "}{num(room.players.length)} jugadores</p></div>
        </div>
        <div className="col-span-2 row-start-2 flex flex-col items-center gap-2 lg:col-span-1 lg:col-start-2 lg:row-start-1"><CalledStrip balls={room.balls} onOpen={() => setBoard(true)} /><BallReveal ball={room.ball} phase={room.phase} /></div>
        <div className="flex items-center gap-2 justify-self-end lg:col-start-3">
          {room.mode === "live" && <p className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold text-white ${over ? "bg-slate-900/75" : "bg-red-600"}`} title={over ? "Personas que lo vieron" : "Personas viendo"}>{over ? <Icon name="eye" className="h-4 w-4" /> : <span className="live-dot" />}<span className="nums">{num(room.viewers)}</span><span className="sr-only sm:not-sr-only">{over ? "lo vieron" : "viendo"}</span></p>}
          {room.mode !== "live" && <p className="hidden rounded-full bg-slate-900/75 px-3.5 py-2 text-sm font-bold text-white sm:block">{demo ? "Demostración" : "Repetición"}</p>}
          {!over && <CountdownRing left={room.secondsLeft} total={room.intervalSec} active={room.phase === null} />}
          <button type="button" onClick={() => setPrefs(true)} aria-label="Sonido y opciones" className={`pointer-events-auto ${ROUND}`}><Icon name={vol ? "volume" : "volume-off"} className="h-5 w-5" /></button>
        </div>
      </header>

      {/* ---- what everybody is waiting for */}
      <div className="pointer-events-none absolute inset-x-0 top-[17.5rem] z-30 flex flex-col items-center gap-2 px-4 lg:top-52">
        {hit ? <p key={hit.n} role="status" className="animate-rise rounded-full bg-emerald-700 px-5 py-2 font-bold text-white shadow-lift">Tienes el {hit.n}{hit.cards > 1 && ` en ${hit.cards} tarjetas`}</p>
          : !over && lucky.length > 0 && <p key={lucky.join()} role="status" className="qori-glow rounded-full bg-gold-400 px-5 py-2.5 text-lg font-extrabold text-slate-900">Ganas si sale {lucky.length > 1 ? `${lucky.slice(0, -1).map((n) => `el ${n}`).join(", ")} o el ${lucky.at(-1)}` : `el ${lucky[0]}`}</p>}
        {over && entered && !result && <button type="button" onClick={() => setResult(true)} className="btn btn-gold pointer-events-auto shadow-lift"><Icon name="trophy" className="h-5 w-5" /> Ver el resultado</button>}
      </div>

      {wide ? (
        <>
          {ranked.length > 0 && (
            <div className="pointer-events-none absolute bottom-4 left-4 z-20 w-72">
              <div className="mb-2 flex items-center justify-between rounded-full bg-slate-900/75 py-1.5 pl-4 pr-1.5 text-sm font-bold text-white"><span>{ranked.length === 1 ? "Tu tarjeta" : `Tus ${ranked.length} tarjetas`}</span><button type="button" onClick={() => setOpen(ranked.slice(0, 2).map((x, slot) => ({ seq: x.c.seq, slot, small: false })))} className="pointer-events-auto rounded-full bg-white/15 px-3 py-1 hover:bg-white/25">Abrir las mejores</button></div>
              <CardPicker cards={ranked.map((x) => x.c)} drawn={drawn} open={open.map((o) => o.seq)} onPick={openCard} />
            </div>
          )}
          <FloatingArea bottom={tape ? 84 : 24} spots={open.filter((o) => bySeq.has(o.seq))} render={(o) => <FloatingCard small={o.small} onSmall={() => setOpen((x) => x.map((y) => (y.seq === o.seq ? { ...y, small: !y.small } : y)))} onClose={() => openCard(o.seq)} {...props(o.seq)} />} />
          <div className="absolute bottom-4 right-4 z-20 w-76">
            <div role="group" className="mb-2 flex rounded-full bg-slate-900/75 p-1">{(["chat", "players"] as const).map((k) => <button key={k} type="button" aria-pressed={side === k} onClick={() => setSide(k)} className="flex-1 rounded-full py-1.5 text-sm font-bold text-white/80 aria-pressed:bg-white aria-pressed:text-slate-900">{k === "chat" ? "Chat" : "Jugadores"}</button>)}</div>
            {side === "chat" ? chat("h-[min(24rem,46vh)]") : <Players players={room.players} meId={room.meId} finished={over} onHover={(id) => scene.current?.setHighlight(id)} height="h-[min(24rem,46vh)]" />}
          </div>
        </>
      ) : (
        <div className={`absolute inset-x-0 z-20 ${tape ? "bottom-16" : "bottom-0"}`}>
          {panel === "cards" && current && (
            <div className="pb-2">
              {ranked.length > 1 && <CardPicker row cards={ranked.map((x) => x.c)} drawn={drawn} open={[current.seq]} onPick={(seq) => setPicked(seq === picked ? null : seq)} />}
              <div className="mt-1.5 flex justify-center"><PlayCard {...props(current.seq)} header={<div className="mb-1.5 flex items-center justify-between px-0.5 text-sm"><span className="font-bold text-slate-900">Tarjeta {current.seq}</span>{ranked.length > 1 && (picked && picked !== ranked[0].c.seq ? <button type="button" onClick={() => setPicked(null)} className="font-bold text-emerald-800">Ver la mejor</button> : <span className="text-slate-500">Tu mejor tarjeta</span>)}</div>} /></div>
            </div>
          )}
          {panel === "players" && <div className="px-3 pb-2"><Players players={room.players} meId={room.meId} finished={over} height="h-[38vh]" /></div>}
          {panel === "chat" && <div className="px-3 pb-2">{chat("h-[42vh]")}</div>}
          <nav aria-label="Paneles" className={`flex justify-center gap-2 px-3 pt-1 ${tape ? "pb-2" : "pb-[max(0.75rem,env(safe-area-inset-bottom))]"}`}>
            {tabs.map(([k, icon, label]) => <button key={k} type="button" aria-pressed={panel === k} onClick={() => setPanel(panel === k ? null : k)} className="flex items-center gap-1.5 rounded-full bg-slate-900/75 px-4 py-2.5 text-sm font-bold text-white aria-pressed:bg-white aria-pressed:text-slate-900"><Icon name={icon} className="h-4 w-4" /> {label}</button>)}
          </nav>
        </div>
      )}

      {tape && (
        <div className="absolute inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
          <div className="flex w-full max-w-xl items-center gap-3 rounded-2xl bg-slate-900/90 px-3 py-2 text-white">
            <button type="button" onClick={tape.toggle} aria-label={tape.playing ? "Pausar" : "Reproducir"} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-slate-900"><Icon name={tape.playing ? "pause" : "play"} className="h-5 w-5" /></button>
            <input type="range" min={0} max={tape.last} value={tape.ball} onChange={(e) => tape.seek(Number(e.target.value))} aria-label="Bola" className="min-w-0 flex-1 accent-gold-400" /><span className="nums text-sm font-semibold text-white/80">{tape.ball}/{tape.last}</span>
            <div role="group" aria-label="Velocidad" className="flex rounded-full bg-white/10 p-0.5">{[1, 2, 4].map((x) => <button key={x} type="button" aria-pressed={tape.speed === x} onClick={() => tape.setSpeed(x)} className="nums rounded-full px-2.5 py-1 text-sm font-bold text-white/75 aria-pressed:bg-white aria-pressed:text-slate-900">{x}x</button>)}</div>
          </div>
        </div>
      )}

      <BallBoard open={board} balls={room.balls} onClose={() => setBoard(false)} />
      <Result room={room} open={result} onClose={() => setResult(false)} onReplay={onReplay} />
      <Dialog open={prefs} onClose={() => setPrefs(false)} title="Sonido y opciones">
        <label className="block font-semibold text-slate-900">Volumen<input type="range" min={0} max={100} value={Math.round(vol * 100)} onChange={(e) => { unlock(); setVol(Number(e.target.value) / 100); }} className="mt-2 w-full accent-emerald-700" /></label>
        {([["La cámara se mueve sola", drift, setDrift], ["Mostrar reacciones", emojis, setEmojis]] as [string, boolean, (v: boolean) => void][]).map(([l, v, set]) => <label key={l} className="mt-5 flex items-center justify-between font-semibold text-slate-900">{l}<input type="checkbox" role="switch" checked={v} onChange={(e) => set(e.target.checked)} className="h-6 w-6 accent-emerald-700" /></label>)}
        <button type="button" onClick={() => { setPrefs(false); setHelp(true); }} className="btn btn-line mt-6 w-full"><Icon name="info" className="h-4.5 w-4.5" /> Cómo se juega</button>
      </Dialog>
      <Dialog open={help} onClose={() => setHelp(false)} title="Cómo se juega">
        <ol className="space-y-5">{[["ticket", "Tus tarjetas", "Cada una tiene 24 números y un centro libre, que ya cuenta."], ["volume", "Se cantan las bolas", `Sale una cada ${Math.round(room.intervalSec)} segundos y tus tarjetas se marcan solas. No puedes perderte ninguna.`], ["trophy", "Gana quien llena una", "La primera tarjeta completa se lleva el premio. Si dos se llenan con la misma bola, se reparte."]].map(([i, t, d]) => <li key={t} className="flex gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800"><Icon name={i} className="h-5.5 w-5.5" /></span><div><h3 className="font-bold text-slate-900">{t}</h3><p className="mt-0.5 leading-relaxed text-slate-600">{d}</p></div></li>)}</ol>
        <button type="button" onClick={() => setHelp(false)} className="btn btn-primary mt-7 w-full">Entendido</button>
      </Dialog>

      {!entered && gate && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-5">
          <div className="w-full max-w-sm animate-rise rounded-3xl bg-white p-7 text-center"><img src="/logo.png" alt="" width="64" height="64" className="mx-auto h-16 w-16" /><h2 className="mt-4 text-2xl font-extrabold text-slate-900">{gate.title}</h2><p className="mt-2 leading-relaxed text-slate-600">{gate.text}</p>
            <button type="button" autoFocus onClick={() => enter()} className="btn btn-lg btn-primary mt-6 w-full"><Icon name="volume" className="h-5 w-5" /> {gate.go}</button>
            {gate.alt && <button type="button" onClick={() => enter(gate.alt!.run)} className="btn btn-line mt-2.5 w-full">{gate.alt.label}</button>}
            <p className="mt-4 text-xs text-slate-500">Al entrar confirmas que eres mayor de edad.</p></div>
        </div>
      )}
    </div>
  );
}

function FloatingArea({ spots, bottom, render }: { spots: Spot[]; bottom: number; render: (s: Spot) => ReactNode }) {
  const [top, setTop] = useState<number | null>(null);
  return <div className="pointer-events-none absolute inset-0 z-20">{spots.map((s) => <div key={s.seq} onPointerDown={() => setTop(s.seq)} className="absolute animate-rise" style={{ ...SLOTS[s.slot], bottom, zIndex: top === s.seq ? 2 : 1 }}>{render(s)}</div>)}</div>;
}
