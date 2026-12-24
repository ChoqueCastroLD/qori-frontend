import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import Icon from "./Icon";
import Avatar from "./ui/Avatar";
import RaffleChat from "./RaffleChat";
import RocketsGame from "./show/RocketsGame";
import BombsGame from "./show/BombsGame";
import RouletteGame from "./show/RouletteGame";
import FinalScreen from "./show/FinalScreen";
import { Playhead } from "./show/playhead";
import { showAudio } from "./show/audio";
import { resetTickets } from "./show/canvasTicket";
import { positionAt, timelineOf, type Cue } from "./show/timeline";
import type { GameProps, Participant } from "./show/shared";
import type { Show, ShowStage } from "../lib/fair/show";
import { api, refreshMe } from "../lib/api";
import { arrived } from "../lib/enter";
import { live } from "../lib/live";
import { syncClock } from "../lib/time";
import { GAME_DESC, GAME_ICON, GAME_LABEL, num } from "../lib/format";
import { useMe, useWakeLock } from "./ui/hooks";

const GAMES: Record<string, ComponentType<GameProps>> = { ROCKETS: RocketsGame, BOMBS: BombsGame, ROULETTE: RouletteGame };
// Games of past raffles: loaded only when one of their replays is opened, all
// of them before showing anything. One that arrives later changes the height of
// the stage, and the play button moves away from the finger.
const OLD: Record<string, () => Promise<{ default: ComponentType<GameProps> }>> = {
  ELIMINATION: () => import("./show/EliminationGame"), SQUID: () => import("./show/SquidGame"), HORSE_RACE: () => import("./show/HorseRaceGame"),
  DIGIT_REVEAL: () => import("./show/DigitRevealGame"), ICE_FLOOR: () => import("./show/IceFloorGame"), MUSICAL_CHAIRS: () => import("./show/MusicalChairsGame"),
};
const prepare = (stages: ShowStage[]) => Promise.all([...new Set(stages.map((s) => s.game as string))].filter((g) => !GAMES[g]).map(async (g) => { GAMES[g] = (await (OLD[g] ?? OLD.ELIMINATION)()).default; }));

interface Data { raffle: { slug: string; title: string; winnersCount: number; ticketPrice: number }; show: Show; participants: Participant[]; startsAt: string; serverNow: number; }
const SHORT: Record<string, string> = { ROCKETS: "Meteoritos", BOMBS: "Minas" };
const mmss = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

export default function ShowPlayer({ slug }: { slug: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [problem, setProblem] = useState("");
  const load = useCallback(async () => {
    setProblem("");
    const sent = Date.now(), r = await api<Data>(`/raffles/${slug}/show`);
    if (r.ok) syncClock(r.data.serverNow, sent);
    if (r.ok && (await prepare(r.data.show.stages as ShowStage[]).then(() => true, () => false))) setData(r.data);
    else setProblem(r.status === 404 ? "Este sorteo todavía no tiene show." : "No se pudo cargar el show. Revisa tu conexión.");
  }, [slug]);
  useEffect(() => { arrived(); void load(); }, [load]);

  if (problem) return <div className="mx-auto max-w-lg px-4 py-24 text-center"><p className="text-lg text-slate-600">{problem}</p><div className="mt-6 flex justify-center gap-3"><button type="button" onClick={load} className="btn btn-primary">Reintentar</button><a href={`/sorteos/${slug}`} className="btn btn-line">Volver al sorteo</a></div></div>;
  if (!data) return <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6" aria-busy="true"><div className="h-12 w-72 animate-pulse rounded-xl bg-slate-100" /><div className="mt-5 h-[66vh] animate-pulse rounded-2xl bg-slate-900/90" /></div>;
  return <Player data={data} />;
}

function Player({ data }: { data: Data }) {
  const { raffle, participants } = data, { slug, title } = raffle;
  const stages = data.show.stages as ShowStage[], winners = data.show.winners;
  const me = useMe();
  useMemo(resetTickets, [data]); // painted tickets are kept by number, and these are other people
  const tl = useMemo(() => timelineOf(stages), [stages]);
  const head = useMemo(() => { const h = new Playhead(new Date(data.startsAt).getTime(), tl.ms); h.goLive(); if (h.now() > tl.ms + 1500) h.seek(0); return h; }, [data, tl]);
  const [at, setAt] = useState(() => ({ ms: head.now(), ...positionAt(tl, head.now()) }));
  const [, redraw] = useState(0);
  const [started, setStarted] = useState(head.live); // replays wait for a tap
  const [sound, setSound] = useState(true);
  const [heard, setHeard] = useState(false);
  const [viewers, setViewers] = useState(0);
  const [toast, setToast] = useState("");
  const audio = useMemo(showAudio, []);
  const isLive = head.live, waiting = at.ms < 0, over = at.ms >= tl.ms;
  useWakeLock(isLive || (started && head.playing));

  // Every sound of the show, on one clock.
  const cues = useMemo(() => {
    const all: Cue[] = stages.flatMap((s, i) => [...(i ? [{ t: tl.stages[i].start - 900, s: s.isFinale ? "riser" : "whoosh" } as Cue] : []), ...tl.stages[i].cues.map((c) => ({ ...c, t: c.t + tl.stages[i].start }))]);
    return all.sort((a, b) => a.t - b.t);
  }, [stages, tl]);
  const cued = useRef(at.ms);

  // The canvas games animate themselves; this only moves the counters and plays
  // the sounds, slightly ahead so they land exactly on time.
  useEffect(() => {
    const tick = () => {
      const ms = head.now(), p = positionAt(tl, ms), ahead = ms + 130 * head.speed;
      setAt((o) => (o.stage === p.stage && o.step === p.step && Math.floor(o.ms / 250) === Math.floor(ms / 250) && o.ms < tl.ms === ms < tl.ms ? o : { ms, ...p }));
      if (head.live || head.playing) {
        if (ahead > cued.current && ahead - cued.current < 1500 && head.speed <= 2) for (const c of cues) if (c.t > cued.current && c.t <= ahead) audio.play(c.s, (c.t - ms) / 1000 / head.speed);
        cued.current = ahead;
      }
      if (ms >= tl.ms) {
        // The server counts the prize once the result screen is up, a bit later.
        if (head.live) { head.seek(tl.ms); window.setTimeout(refreshMe, 2500 + Math.random() * 1500); }
        else if (head.playing) head.pause();
      }
    };
    tick();
    const id = window.setInterval(tick, 80);
    return () => window.clearInterval(id);
  }, [head, tl, cues, audio]);

  useEffect(() => {
    const unlock = () => { audio.ensure(); window.setTimeout(() => setHeard(audio.running), 120); };
    addEventListener("pointerdown", unlock); addEventListener("keydown", unlock);
    return () => { removeEventListener("pointerdown", unlock); removeEventListener("keydown", unlock); audio.setMuted(true); };
  }, [audio]);
  useEffect(() => audio.setMuted(!sound), [audio, sound]);
  useEffect(() => { const hub = live(); hub.join(slug); return hub.on((e) => { if ("t" in e && e.t === "viewers" && e.slug === slug) setViewers(e.count); }); }, [slug]);
  useEffect(() => { document.title = `${isLive && !over ? "En vivo" : "Repetición"}: ${title} | qori`; }, [isLive, over, title]);

  // --- who is still in
  const stage = stages[at.stage];
  const fallen = useMemo(() => { const seq: number[] = []; stages.forEach((s, i) => { if (i < at.stage) seq.push(...s.eliminated); else if (i === at.stage) seq.push(...s.eliminated.slice(0, at.step)); }); return seq; }, [stages, at.stage, at.step]);
  const out = useMemo(() => new Set(fallen), [fallen]);
  const outNumbers = useMemo(() => new Set(fallen.map((i) => participants[i]?.number)), [fallen, participants]);
  const winnerSet = useMemo(() => new Set(winners), [winners]);
  const mine = useMemo(() => new Set(participants.flatMap((p, i) => (me && p.ownerId === me.id ? [i] : []))), [participants, me?.id]);
  const myAlive = [...mine].filter((i) => !out.has(i));

  // Tell people when one of their tickets falls.
  const known = useRef(0);
  const myFallen = fallen.filter((i) => mine.has(i));
  useEffect(() => {
    const grew = myFallen.length - known.current;
    known.current = myFallen.length;
    if (grew <= 0 || !started || grew > 12) return;
    const nums = myFallen.slice(-grew).map((i) => `#${participants[i].number}`);
    const left = mine.size - myFallen.length;
    setToast(`${nums.length > 3 ? `Cayeron ${nums.length} de tus tickets` : `${nums.length > 1 ? "Cayeron tus tickets" : "Cayó tu ticket"} ${nums.join(", ")}`}. ${left ? `Te ${left === 1 ? "queda 1" : `quedan ${left}`}.` : "Era el último. Quédate a ver quién gana."}`);
    const id = window.setTimeout(() => setToast(""), 5000);
    return () => window.clearTimeout(id);
  }, [myFallen.length]);

  // --- controls
  const jump = (ms: number, play = true) => { head.seek(ms); cued.current = ms; known.current = Infinity; if (play) head.play(); setStarted(true); setToast(""); redraw((n) => n + 1); };
  const toggle = () => { audio.ensure(); if (head.playing) head.pause(); else { head.play(); cued.current = head.now(); } setStarted(true); redraw((n) => n + 1); };
  const speed = (x: number) => { head.setSpeed(x); redraw((n) => n + 1); };
  const Game = GAMES[stage.game], here = tl.stages[at.stage];
  const clock = useCallback(() => head.now() - (tl.stages[at.stage]?.start ?? 0), [head, tl, at.stage]);
  const upNext = !over && at.at >= here.ms ? stages[at.stage + 1] : null;
  const showFinal = over && (started || !isLive);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-6 pt-4 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <a href={`/sorteos/${slug}`} aria-label="Volver al sorteo" className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200"><Icon name="chevron-left" className="h-5 w-5" /></a>
        <h1 className="line-clamp-2 min-w-0 flex-1 text-lg font-extrabold leading-tight text-slate-900 sm:text-2xl">{title}</h1>
        {isLive && !over ? <span className="flex items-center gap-2 rounded-full bg-red-600 px-3.5 py-1.5 text-sm font-bold text-white"><span className="live-dot" /> En vivo{viewers > 1 && <span className="font-semibold text-white/85">{num(viewers)} viendo</span>}</span> : <span className="rounded-full bg-slate-100 px-3.5 py-1.5 text-sm font-bold text-slate-700">Repetición</span>}
        <button type="button" onClick={() => { audio.ensure(); setSound(!sound); }} aria-pressed={sound} aria-label={sound ? "Silenciar" : "Activar sonido"} className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-700 hover:bg-slate-200"><Icon name={sound ? "volume" : "volume-off"} className="h-5 w-5" /></button>
      </div>
      <ol className="mt-3 grid gap-2" style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` }}>
        {stages.map((s, i) => {
          const t = tl.stages[i], done = Math.max(0, Math.min(1, (at.ms - t.start) / t.ms)), on = i === at.stage && !over;
          const inner = <><span className={`flex items-center gap-1.5 truncate text-sm font-semibold ${on ? "text-slate-900" : "text-slate-500"}`}><Icon name={GAME_ICON[s.game] ?? "star"} className="h-4 w-4 shrink-0" /><span className="truncate">{s.isFinale ? "La final" : SHORT[s.game] ?? GAME_LABEL[s.game] ?? s.game}</span></span><span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-200"><span className={`block h-full rounded-full ${s.isFinale ? "bg-gold-400" : "bg-emerald-600"}`} style={{ width: `${done * 100}%` }} /></span></>;
          return <li key={i} className="min-w-0" aria-current={on ? "step" : undefined}>{isLive ? inner : <button type="button" onClick={() => jump(t.start)} className="w-full text-left">{inner}</button>}</li>;
        })}
      </ol>

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0">
          {showFinal ? <FinalScreen winners={winners} participants={participants} slug={slug} title={title} me={me} onReplay={() => jump(0)} onReplayFinal={() => jump(tl.stages.at(-1)!.start)} /> : (
            <div className={`relative ${started ? "" : "min-h-[25rem] rounded-2xl bg-slate-950"}`}>
              <Game participants={participants} stage={stage} stageIdx={at.stage} step={at.step} elimSeq={fallen} myIndices={mine} winnerSet={winnerSet} isFinaleDone={over} clock={clock} />
              {waiting && <Cover><p className="text-lg font-semibold text-white/80">{num(participants.length)} tickets en juego</p><p key={Math.ceil(-at.ms / 1000)} className="nums qori-pop font-display text-8xl font-extrabold">{Math.ceil(-at.ms / 1000)}</p><p className="mt-2 max-w-xs text-white/70">Primera ronda: {GAME_LABEL[stage.game]}</p></Cover>}
              {!started && !waiting && <Cover solid><p className="max-w-md font-display text-3xl font-extrabold">Así se sorteó</p><p className="mt-1 text-white/75">{num(participants.length)} tickets, {mmss(tl.ms)} minutos</p><button type="button" onClick={toggle} className="btn btn-lg btn-gold mt-6"><Icon name="play" className="h-5 w-5" /> Ver la repetición</button><button type="button" onClick={() => jump(tl.ms, false)} className="mt-4 font-semibold text-white/80 underline hover:text-white">Ir directo al resultado</button></Cover>}
              {upNext && <Cover><p className="font-semibold text-gold-300">{upNext.isFinale ? "Llegó la final" : `Ronda ${at.stage + 2} de ${stages.length}`}</p><p className="mt-1 font-display text-4xl font-extrabold">{GAME_LABEL[upNext.game] ?? upNext.game}</p><p className="mt-2 max-w-sm text-white/75">{GAME_DESC[upNext.game]}</p><p className="nums mt-4 text-lg font-bold">Quedan {num(participants.length - fallen.length)}</p></Cover>}
              <div className="pointer-events-none absolute inset-x-3 bottom-3 z-50 flex flex-col items-center gap-2">
                {toast && <p role="status" className="animate-rise rounded-2xl bg-white px-4 py-2.5 text-center text-sm font-bold text-slate-900 shadow-lift">{toast}</p>}
                {isLive && sound && !heard && <button type="button" className="pointer-events-auto rounded-full bg-white/95 px-4 py-2 text-sm font-bold text-slate-900 shadow-lift"><Icon name="volume" className="mr-1.5 inline h-4 w-4 align-[-3px]" /> Toca para activar el sonido</button>}
              </div>
            </div>
          )}

          {!isLive && started && !showFinal && (
            <div className="card mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <button type="button" onClick={toggle} aria-label={head.playing ? "Pausar" : "Reproducir"} className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-900 text-white hover:bg-slate-700"><Icon name={head.playing ? "pause" : "play"} className="h-5 w-5" /></button>
              <input type="range" min={0} max={tl.ms} step={100} value={Math.max(0, Math.min(tl.ms, at.ms))} onChange={(e) => jump(Number(e.target.value), head.playing)} aria-label="Momento del show" aria-valuetext={mmss(at.ms)} className="h-2 min-w-32 flex-1 accent-emerald-700" />
              <span className="nums text-sm font-semibold text-slate-600">{mmss(at.ms)} / {mmss(tl.ms)}</span>
              <div role="group" aria-label="Velocidad" className="flex rounded-full bg-slate-100 p-1">{[1, 2, 4].map((x) => <button key={x} type="button" aria-pressed={head.speed === x} onClick={() => speed(x)} className="nums rounded-full px-3 py-1 text-sm font-bold text-slate-600 aria-pressed:bg-white aria-pressed:text-slate-900 aria-pressed:shadow-sm">{x}x</button>)}</div>
              <button type="button" onClick={() => jump(tl.ms, false)} className="btn btn-sm btn-line">Resultado</button>
            </div>
          )}
          {mine.size > 0 && <MyTickets mine={[...mine]} alive={myAlive} out={out} winnerSet={over ? winnerSet : new Set()} participants={participants} />}
          <Fallen stages={stages} at={at.stage} step={at.step} participants={participants} mine={mine} />
        </div>
        <div className="lg:sticky lg:top-20 lg:self-start"><RaffleChat slug={slug} elimNumbers={outNumbers as Set<number>} paid={raffle.ticketPrice > 0} height="h-[26rem] lg:h-[calc(100dvh-8rem)] lg:max-h-[44rem]" /></div>
      </div>
    </div>
  );
}

/** `solid` is the entrance to a replay, with buttons on it: hung from the top
 * instead of centred, so they stay put while an old game finds its height. */
function Cover({ children, solid }: { children: React.ReactNode; solid?: boolean }) {
  return <div className={`absolute inset-0 z-40 flex flex-col items-center rounded-2xl px-6 text-center text-white ${solid ? "bg-slate-950/95 pt-28 sm:pt-36" : "justify-center bg-slate-950/65"}`}>{children}</div>;
}

function MyTickets({ mine, alive, out, winnerSet, participants }: { mine: number[]; alive: number[]; out: Set<number>; winnerSet: Set<number>; participants: Participant[] }) {
  return (
    <section aria-label="Tus tickets" className="mt-4 rounded-2xl bg-slate-50 px-5 py-4">
      <p className="font-bold text-slate-900">{mine.some((i) => winnerSet.has(i)) ? "Tu ticket ganó" : alive.length === 0 ? "Tus tickets ya cayeron" : alive.length === mine.length ? (mine.length === 1 ? "Tu ticket sigue en juego" : `Tus ${mine.length} tickets siguen en juego`) : `Te quedan ${alive.length} de ${mine.length} tickets`}</p>
      <ul className="mt-2.5 flex flex-wrap gap-1.5">{mine.slice().sort((a, b) => +out.has(a) - +out.has(b)).slice(0, 60).map((i) => <li key={i} className={`nums rounded-lg px-2.5 py-1 text-sm font-bold ${winnerSet.has(i) ? "bg-gold-400 text-slate-900" : out.has(i) ? "bg-slate-200 text-slate-500 line-through" : "bg-emerald-700 text-white"}`}>#{participants[i].number}</li>)}</ul>
    </section>
  );
}

/** Everybody who is out, by round, the latest first. */
function Fallen({ stages, at, step, participants, mine }: { stages: ShowStage[]; at: number; step: number; participants: Participant[]; mine: Set<number> }) {
  const [open, setOpen] = useState(false);
  const groups = stages.map((s, i) => ({ s, i, ids: i < at ? s.eliminated : i === at ? s.eliminated.slice(0, step) : [] })).filter((g) => g.ids.length).reverse();
  if (!groups.length) return null;
  const total = groups.reduce((n, g) => n + g.ids.length, 0), LIMIT = open ? 2000 : 24;
  return (
    <section className="mt-6"><div className="flex items-baseline justify-between"><h2 className="font-sans text-lg font-bold tracking-normal text-slate-900">Ya cayeron {num(total)}</h2>{groups.some((g) => g.ids.length > 24) && <button type="button" onClick={() => setOpen(!open)} className="text-sm font-bold text-emerald-800 hover:underline">{open ? "Ver menos" : "Ver todos"}</button>}</div>
      <div className="mt-3 space-y-4">{groups.map(({ s, i, ids }) => (
        <div key={i}><h3 className="mb-2 font-sans text-sm font-semibold tracking-normal text-slate-500">{GAME_LABEL[s.game] ?? s.game}</h3>
          <ul className="flex flex-wrap gap-1.5">{ids.slice(-LIMIT).reverse().map((id) => { const p = participants[id], cls = `flex items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2.5 text-sm ${mine.has(id) ? "bg-gold-100 font-bold text-gold-800" : "bg-slate-100 text-slate-600"}`, tip = `${p?.nickname ?? "Anónimo"}${p?.comment ? `: ${p.comment}` : ""}`, inner = <><Avatar src={p?.avatarUrl} name={p?.nickname} size={24} /><span className="nums">#{p?.number}</span></>; return <li key={id} title={tip}>{p?.username ? <a href={`/u/${p.username}`} className={`${cls} hover:bg-slate-200`}>{inner}</a> : <span className={cls}>{inner}</span>}</li>; })}{ids.length > LIMIT && <li className="self-center px-1 text-sm text-slate-500">y {num(ids.length - LIMIT)} más</li>}</ul>
        </div>
      ))}</div>
    </section>
  );
}
