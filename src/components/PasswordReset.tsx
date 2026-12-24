import { useEffect, useState, type SyntheticEvent } from "react";
import Field from "./ui/Field";
import { api } from "../lib/api";

/** /recuperar: asks for the email, or, with ?token, for the new password. */
export default function PasswordReset() {
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setToken(new URLSearchParams(location.search).get("token")); }, []);

  async function submit(e: SyntheticEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await api(token ? "/auth/reset-password" : "/auth/forgot-password", { body: token ? { token, password } : { email } });
    setBusy(false);
    if (r.ok) { setDone(true); return; }
    setErr(({
      too_soon: "Ya te enviamos un enlace. Espera un minuto antes de pedir otro.", too_many_attempts: "Demasiados intentos. Espera unos minutos.",
      invalid_token: "Este enlace ya se usó o venció. Pide uno nuevo.", network: "No hay conexión. Revisa tu internet.",
    } as Record<string, string>)[r.error!] ?? "No se pudo completar. Intenta de nuevo.");
  }

  if (done) return (
    <div>
      <h1 className="text-3xl font-extrabold text-slate-900">{token ? "Contraseña cambiada" : "Revisa tu correo"}</h1>
      <p className="mt-3 leading-relaxed text-slate-600">{token ? "Ya puedes entrar con la nueva. Por seguridad cerramos tu sesión en todos los dispositivos." : <>Si <strong className="text-slate-900">{email}</strong> tiene una cuenta, le llegará un enlace que vence en 30 minutos. Mira también en spam.</>}</p>
      <a href="/entrar" className="btn btn-lg btn-primary mt-7 w-full">Entrar</a>
    </div>
  );
  return (
    <form onSubmit={submit} className="space-y-5">
      <div><h1 className="text-3xl font-extrabold text-slate-900">{token ? "Elige una nueva contraseña" : "Recupera tu acceso"}</h1>{!token && <p className="mt-2 leading-relaxed text-slate-600">Te enviamos un enlace para elegir otra contraseña. Si creaste tu cuenta con Google, también puedes entrar con ese botón sin contraseña.</p>}</div>
      {token ? <Field label="Nueva contraseña" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" hint="Mínimo 8 caracteres." />
        : <Field label="Correo" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="tucorreo@gmail.com" />}
      {err && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{err}{token && <> <a href="/recuperar" className="font-bold underline">Pedir otro</a></>}</p>}
      <button disabled={busy} className="btn btn-lg btn-primary w-full">{busy ? "Un momento" : token ? "Guardar contraseña" : "Enviarme el enlace"}</button>
      <p className="text-center"><a href="/entrar" className="font-bold text-emerald-800 hover:underline">Volver a entrar</a></p>
    </form>
  );
}
