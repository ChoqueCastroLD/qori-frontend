import Icon from "../../Icon";
import { Switch } from "../../hall/kit";
import Sheet from "../../hall/Sheet";
import { useUi } from "./ctx";

const STEPS: [string, string, string][] = [
  ["ticket", "Cada ticket es un personaje", "Con la cara de su dueño y su número. Los tuyos van de verde."],
  ["bolt", "Las rondas los van sacando", "Quien cae vuela a la tribuna y mira desde ahí."],
  ["trophy", "Gana quien queda al final", "Sale de un número público que nadie controla. Después cualquiera puede comprobarlo."],
];
/** How a raffle's show goes, in three, and how its result is proven. */
export const Steps = ({ small }: { small?: boolean }) => (
  <ol className={small ? "space-y-2.5" : "space-y-5"}>
    {STEPS.map(([icon, title, text], i) => (
      <li key={title} className="flex gap-3 text-left">
        <span className={`flex shrink-0 items-center justify-center rounded-full bg-gold-400 font-display font-extrabold text-slate-900 ${small ? "h-7 w-7 text-sm" : "h-10 w-10 text-lg"}`} aria-hidden="true">{small ? i + 1 : <Icon name={icon} className="h-5 w-5" />}</span>
        <div><h3 className={`font-sans font-bold tracking-normal text-white ${small ? "text-sm" : ""}`}>{small ? title : `${i + 1}. ${title}`}</h3><p className={`leading-snug text-white/75 ${small ? "text-[0.8125rem]" : "mt-0.5"}`}>{text}</p></div>
      </li>
    ))}
  </ol>
);

/** How each one likes the show. Remembered on the device (hall/prefs.ts). */
export default function Options() {
  const { prefs, setPrefs, panel, open, shut, flat, soundOn, room } = useUi();
  return (
    <>
      <Sheet open={panel === "options"} onClose={() => shut("options")} title="Sonido y opciones">
        <label className="block font-semibold text-white">Volumen
          <span className="mt-2 flex items-center gap-3"><Icon name={prefs.volume ? "volume" : "volume-off"} className="h-5 w-5 shrink-0 text-white/75" /><input type="range" min={0} max={100} value={Math.round(prefs.volume * 100)} onChange={(e) => { soundOn(); setPrefs({ volume: Number(e.target.value) / 100 }); }} className="hall-range w-full" /></span>
        </label>
        <div className="mt-3 divide-y divide-white/10">
          <Switch label="Música" hint="Los sonidos del escenario siguen sonando." on={prefs.music} set={(music) => setPrefs({ music })} />
          {!flat && <Switch label="La cámara se mueve sola" hint="Si la apagas, se queda quieta mirando el escenario." on={prefs.drift} set={(drift) => setPrefs({ drift })} />}
          <Switch label="Mostrar reacciones" hint="Lo que la gente lanza en el escenario." on={prefs.emojis} set={(emojis) => setPrefs({ emojis })} />
        </div>
        <button type="button" onClick={() => open("help")} className="btn mt-4 w-full border border-white/25 text-white hover:bg-white/10"><Icon name="info" className="h-4.5 w-4.5" /> Cómo funciona</button>
      </Sheet>
      <Sheet open={panel === "help"} onClose={() => shut("help")} title="Cómo funciona">
        <Steps />
        {room.mode !== "demo" && <a href={`/verificar?slug=${room.slug}`} className="btn mt-6 w-full border border-white/25 text-white hover:bg-white/10"><Icon name="shield" className="h-4.5 w-4.5" /> Comprobar este sorteo</a>}
        <button type="button" onClick={() => open(null)} className="btn btn-gold mt-2.5 w-full">Entendido</button>
      </Sheet>
    </>
  );
}
