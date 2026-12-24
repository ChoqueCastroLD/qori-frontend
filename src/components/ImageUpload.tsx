import { useId, useState, type ChangeEvent, type ReactNode } from "react";
import Icon from "./Icon";
import { api } from "../lib/api";
import { img } from "../lib/img";
import { shrinkImage } from "../lib/shrink";

const ERROR: Record<string, string> = {
  too_large: "La imagen pesa más de 6 MB.",
  unsupported_type: "Usa una imagen JPG, PNG, WebP o GIF.",
  storage_not_configured: "La subida de imágenes no está disponible ahora.",
  too_many_requests: "Subiste muchas imágenes seguidas. Espera unos minutos.",
  network: "No hay conexión. Intenta de nuevo.",
};

/** Pick a picture and upload it. Reports the stored address, or "" to remove. */
export default function ImageUpload({ value, onChange, endpoint = "/admin/upload", label, circle = false, hint }: { value?: string | null; onChange: (url: string) => void; endpoint?: string; label?: string; circle?: boolean; hint?: ReactNode }) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErr(""); setBusy(true);
    const form = new FormData();
    form.append("file", await shrinkImage(file, circle ? 512 : 1600));
    const r = await api(endpoint, { form });
    setBusy(false);
    if (r.ok) onChange(r.data.url); else setErr(ERROR[r.error!] ?? "No se pudo subir la imagen. Intenta de nuevo.");
  }

  return (
    <div>
      {label && <p className="mb-1.5 text-sm font-semibold text-slate-800">{label}</p>}
      <div className={circle ? "flex items-center gap-5" : "space-y-3"}>
        <label htmlFor={id} className={`group relative flex shrink-0 items-center justify-center overflow-hidden border-2 border-dashed border-slate-300 bg-slate-50 text-slate-500 transition focus-within:border-emerald-600 hover:border-emerald-600 ${circle ? "h-24 w-24 rounded-full" : "aspect-3/2 w-full rounded-2xl"}`}>
          {value ? <img src={img(value, circle ? 160 : 640)} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : <span className="flex flex-col items-center gap-1 text-sm font-semibold"><Icon name="plus" className="h-6 w-6" />{circle ? "Foto" : "Subir imagen"}</span>}
          {busy && <span className="absolute inset-0 flex items-center justify-center bg-white/80 text-sm font-bold text-slate-800">Subiendo</span>}
          <input id={id} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" onChange={pick} disabled={busy} className="sr-only" aria-label={value ? "Cambiar imagen" : "Subir imagen"} />
        </label>
        <div className="space-y-1.5 text-sm">
          <div className="flex gap-4"><label htmlFor={id} className="font-bold text-emerald-800 hover:underline">{value ? "Cambiar" : "Elegir archivo"}</label>{value && <button type="button" onClick={() => onChange("")} className="font-semibold text-slate-500 hover:text-red-700">Quitar</button>}</div>
          <p className="text-slate-500">{hint ?? "JPG, PNG, WebP o GIF."}</p>
        </div>
      </div>
      {err && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{err}</p>}
    </div>
  );
}
