import Icon from "../../Icon";
import { unlock } from "../../hall/sound/desk";
import { useUi } from "./ctx";
import { Steps } from "./Steps";
import { Switch } from "../../hall/kit";
import Sheet from "../../hall/Sheet";

/** How each one likes the hall. Remembered on the device (prefs.ts). */
export default function Options({ onSound }: { onSound: () => void }) {
  const { prefs, setPrefs, panel, open, room, flat, l, fit, scrub, setScrub } = useUi();
  return (
    <>
      <Sheet open={panel === "options"} onClose={() => open(null)} title="Sonido y opciones">
        <label className="block font-semibold text-white">Volumen
          <span className="mt-2 flex items-center gap-3"><Icon name={prefs.volume ? "volume" : "volume-off"} className="h-5 w-5 shrink-0 text-white/75" /><input type="range" min={0} max={100} value={Math.round(prefs.volume * 100)} onChange={(e) => { unlock(); onSound(); setPrefs({ volume: Number(e.target.value) / 100 }); }} className="hall-range w-full" /></span>
        </label>
        <div className="mt-3 divide-y divide-white/10">
          <Switch label="Música" hint="La voz que canta las bolas sigue sonando." on={prefs.music} set={(music) => setPrefs({ music })} />
          <Switch label="Marcar yo mismo" hint="Tocas tus números para sellarlos. Si no tocas, se marcan solos con la siguiente bola." on={prefs.stamp} set={(stamp) => setPrefs({ stamp })} />
          {room.guess && <Switch label="¿Qué letra sale?" hint="El juego de adivinar la letra entre bola y bola. Solo por diversión." on={prefs.guess} set={(guess) => setPrefs({ guess })} />}
          <Switch label="Mostrar reacciones" hint="Lo que la gente lanza en la sala." on={prefs.emojis} set={(emojis) => setPrefs({ emojis })} />
          {room.tape && l.kind === "stack" && !fit.second && <Switch label="Controles de la repetición" hint="Pausa, velocidad y salto a cualquier bola." on={scrub} set={setScrub} />}
          {!flat && <Switch label="La cámara se mueve sola" on={prefs.drift} set={(drift) => setPrefs({ drift })} />}
        </div>
        <button type="button" onClick={() => open("help")} className="btn mt-4 w-full border border-white/25 text-white hover:bg-white/10"><Icon name="info" className="h-4.5 w-4.5" /> Cómo se juega</button>
      </Sheet>
      <Sheet open={panel === "help"} onClose={() => open(null)} title="Cómo se juega">
        <Steps />
        <button type="button" onClick={() => open(null)} className="btn btn-gold mt-6 w-full">Entendido</button>
      </Sheet>
    </>
  );
}
