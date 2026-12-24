import { useEffect, useState, type ReactNode } from "react";
import Icon from "../Icon";
import { Kicker } from "./kit";

/** What the entrance says. Without it the game starts right away (they already tapped something). */
export interface Gate { title: string; text: string; go: string; alt?: { label: string; run: () => void }; }

const seen = (key: string) => { try { return !!localStorage.getItem(key); } catch { return true; } };
const AUTO = 8;

/**
 * The door: one tap turns the sound on (browsers don't let a page make noise
 * before that). The raffle's page promised "entras solo": if it's live and
 * nobody taps, they're let in anyway, in silence.
 */
export default function Door({ gate, tag, auto, help, helpKey, onEnter }: { gate: Gate; tag: string; /** Let them in by themselves after a while. */ auto: boolean; /** What this is about, for whoever comes in for the first time. */ help?: ReactNode; helpKey: string; onEnter: (sound: boolean, then?: () => void) => void }) {
  const [left, setLeft] = useState(AUTO), [first] = useState(() => !seen(helpKey));
  const enter = (sound: boolean, then?: () => void) => { try { localStorage.setItem(helpKey, "1"); } catch { /* private mode */ } onEnter(sound, then); };
  useEffect(() => {
    if (!auto) return;
    if (left <= 0) return enter(false);
    const id = window.setTimeout(() => setLeft(left - 1), 1000);
    return () => window.clearTimeout(id);
  }, [auto, left]);
  return (
    <div className="absolute inset-0 z-50 flex items-end justify-center overflow-y-auto bg-[#03060c]/80 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center">
      <div role="dialog" aria-modal="true" aria-labelledby="hall-door" className="hall-door hall-rise w-full max-w-sm p-6 text-center">
        <img src="/logo.png" alt="" width="56" height="56" className="pixel mx-auto h-14 w-14" />
        <Kicker className="mt-3 justify-center">{tag}</Kicker>
        <h2 id="hall-door" className="mt-1 text-[1.75rem] font-extrabold leading-tight text-white">{gate.title}</h2>
        <p className="mt-2 leading-relaxed text-white/80">{gate.text}</p>
        {first && help && <div className="mt-4 rounded-2xl bg-white/6 p-3.5">{help}</div>}
        <button type="button" autoFocus onClick={() => enter(true)} className="btn btn-lg btn-gold mt-5 w-full"><Icon name="volume" className="h-5 w-5" /> {gate.go}</button>
        {gate.alt && <button type="button" onClick={() => enter(true, gate.alt!.run)} className="btn mt-2.5 w-full border border-white/25 text-white hover:bg-white/10">{gate.alt.label}</button>}
        {auto && <p className="nums mt-3 text-sm text-white/75">Si no tocas nada, entras igual en {Math.max(0, left)} s, sin sonido.</p>}
        <p className="mt-3 text-xs text-white/65">Al entrar confirmas que eres mayor de edad.</p>
      </div>
    </div>
  );
}
