import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import Icon from "../Icon";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & { label: string; hint?: ReactNode; error?: string; aside?: ReactNode };

/** Labelled input. Passwords get a show/hide button. */
export default function Field({ label, hint, error, aside, type = "text", className = "", ...rest }: Props) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const secret = type === "password";
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3"><label htmlFor={id} className="text-sm font-semibold text-slate-800">{label}</label>{aside}</div>
      <div className="relative">
        <input id={id} type={secret && shown ? "text" : type} aria-invalid={!!error} aria-describedby={hint || error ? `${id}-d` : undefined} className={`field ${secret ? "pr-12" : ""} ${className}`} {...rest} />
        {secret && <button type="button" onClick={() => setShown((v) => !v)} aria-label={shown ? "Ocultar contraseña" : "Mostrar contraseña"} className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-slate-400 hover:text-slate-700"><Icon name={shown ? "eye-off" : "eye"} className="h-5 w-5" /></button>}
      </div>
      {(error || hint) && <p id={`${id}-d`} className={`mt-1.5 text-sm ${error ? "font-medium text-red-700" : "text-slate-500"}`}>{error || hint}</p>}
    </div>
  );
}
