import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import Icon from "./Icon";
import Field from "./ui/Field";
import Form from "./ui/Form";
import { api, refreshMe } from "../lib/api";
import { copyText, storedRef } from "../lib/links";

const ERROR: Record<string, string> = {
  email_domain_not_allowed: "Usa un correo de Gmail, Outlook, Hotmail, Yahoo o iCloud.",
  email_taken: "Ese correo ya tiene una cuenta.",
  too_soon: "Ya te enviamos un código. Espera 30 segundos para pedir otro.",
  invalid_code: "Ese código no es correcto. Revísalo e intenta de nuevo.",
  code_expired: "El código venció. Pide uno nuevo.",
  too_many_attempts: "Demasiados intentos. Espera unos minutos antes de seguir.",
  invalid_credentials: "El correo o la contraseña no coinciden.",
  use_google: "Esta cuenta se creó con Google. Entra con el botón de arriba.",
  email_not_sent: "No pudimos enviar el correo. Intenta de nuevo en un minuto.",
  invalid_request: "Revisa los datos e intenta de nuevo.",
  network: "No hay conexión. Revisa tu internet.",
};
const OAUTH: Record<string, string> = {
  unavailable: "El acceso con Google no está disponible ahora. Usa tu correo.",
  cancelled: "Cancelaste el acceso con Google. Puedes intentarlo otra vez o usar tu correo.",
  failed: "No se pudo entrar con Google. Intenta de nuevo.",
  unverified: "Tu cuenta de Google no tiene el correo verificado. Usa otra o entra con tu correo.",
};
const say = (e: string | null) => ERROR[e ?? ""] ?? "Algo salió mal. Intenta de nuevo.";

/** Sign in and sign up. Google first: it's how three out of four people join.
 * `next`, `invite` and `oauth` come from the address, read by the server so the
 * first paint (and a tap before the JavaScript) already goes to the right place. */
export default function AuthForm({ mode, next, invite, oauth, embedded }: { mode: "login" | "register"; next: string | null; invite: string; oauth: string | null; embedded: boolean }) {
  const reg = mode === "register";
  const [step, setStep] = useState<"start" | "code">("start");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState(oauth ? OAUTH[oauth] ?? OAUTH.failed : "");
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const [copied, setCopied] = useState(false);
  const [ref, setRef] = useState(invite);
  const codeInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!invite) setRef(storedRef());
    void api("/auth/me").then((r) => { if (r.data?.user) location.replace(next ?? "/cuenta"); });
  }, []);
  useEffect(() => { if (!wait) return; const id = window.setTimeout(() => setWait(wait - 1), 1000); return () => window.clearTimeout(id); }, [wait]);

  const google = `/api/auth/google?${new URLSearchParams({ ...(next ? { next } : {}), ...(ref ? { ref } : {}) })}`;
  const other = `${reg ? "/entrar" : "/registro"}${next ? `?next=${encodeURIComponent(next)}` : ""}`;
  const enter = () => { refreshMe(); location.href = next ?? (reg ? "/sorteos?bienvenida=1" : "/cuenta"); };

  async function run(fn: () => Promise<void>) { setBusy(true); setErr(null); setNote(""); await fn(); setBusy(false); }
  const login = (e: SyntheticEvent) => { e.preventDefault(); void run(async () => { const r = await api("/auth/login", { body: { email, password } }); if (r.ok) enter(); else setErr(r.error); }); };
  const sendCode = (e?: SyntheticEvent) => { e?.preventDefault(); void run(async () => {
    const r = await api("/auth/request-code", { body: { email } });
    if (!r.ok) { setErr(r.error); return; }
    setStep("code"); setWait(30);
    setTimeout(() => codeInput.current?.focus(), 50);
  }); };
  const register = (e: SyntheticEvent) => { e.preventDefault(); void run(async () => {
    const r = await api("/auth/register", { body: { email, code, password, name, ref: ref || undefined } });
    if (r.ok) enter(); else { setErr(r.error); if (r.error === "code_expired") setCode(""); }
  }); };

  const problem = err && (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
      {say(err)}{err === "email_taken" && <> <a href={`/entrar${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-bold underline">Entrar</a></>}
    </p>
  );

  if (reg && step === "code") return (
    <Form onSubmit={register} className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900">Revisa tu correo</h1>
        <p className="mt-2 text-slate-600">Enviamos un código de 6 dígitos a <strong className="text-slate-900">{email}</strong>. <button type="button" onClick={() => { setStep("start"); setErr(null); setCode(""); }} className="font-bold text-emerald-800 hover:underline">Cambiar</button></p>
      </div>
      <div>
        <label htmlFor="code" className="mb-1.5 block text-sm font-semibold text-slate-800">Código</label>
        <input ref={codeInput} id="code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} required pattern="[0-9]{6}" placeholder="000000" className="field nums text-center font-display text-3xl! font-extrabold tracking-[0.35em]" />
        <p className="mt-2 text-sm text-slate-500">{wait ? `Puedes pedir otro en ${wait} s. Mira también en spam.` : <>¿No llegó? <button type="button" onClick={() => sendCode()} disabled={busy} className="font-bold text-emerald-800 hover:underline">Enviar otro</button></>}</p>
      </div>
      <Field label="Tu nombre o apodo" value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} autoComplete="nickname" hint="Así te verán los demás en los sorteos." />
      <Field label="Crea una contraseña" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" hint="Mínimo 8 caracteres." />
      {problem}
      <button disabled={busy || code.length < 6} className="btn btn-lg btn-primary w-full">{busy ? "Creando tu cuenta" : "Crear mi cuenta"}</button>
    </Form>
  );

  return (
    <div>
      <h1 className="text-3xl font-extrabold text-slate-900">{reg ? "Crea tu cuenta" : "Entra a tu cuenta"}</h1>
      <p className="mt-2 text-slate-600">{next?.startsWith("/sorteos/") || next?.startsWith("/bingo/") ? "Al terminar vuelves directo a tu sorteo." : reg ? "Es gratis y toma menos de un minuto." : "Qué bueno verte otra vez."}</p>
      {note && <p role="status" className="mt-5 rounded-xl bg-gold-50 px-4 py-3 text-sm font-medium text-gold-800">{note}</p>}
      {reg && ref && <p className="mt-5 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"><Icon name="gift" className="h-4.5 w-4.5 shrink-0" /> Te invitaron con el código <strong>{ref}</strong></p>}

      <a href={google} data-astro-prefetch="false" className="btn btn-lg btn-line mt-6 w-full">
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1Z" /><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" /><path fill="#FBBC05" d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84Z" /><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z" /></svg>
        Continuar con Google
      </a>
      {embedded && <p className="mt-3 text-center text-sm text-slate-600">Si Google no te deja entrar desde esta app, usa tu correo o <button type="button" onClick={() => void copyText(location.href).then(setCopied)} className="font-bold text-emerald-800 hover:underline">copia el enlace</button> y ábrelo en tu navegador.{copied && <span role="status" className="font-semibold text-emerald-800"> Copiado.</span>}</p>}
      <div className="my-6 flex items-center gap-4 text-sm text-slate-500 before:h-px before:flex-1 before:bg-slate-200 after:h-px after:flex-1 after:bg-slate-200">o con tu correo</div>

      <Form onSubmit={reg ? sendCode : login} className="space-y-5">
        <Field label="Correo" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setErr(null); }} required autoComplete="email" inputMode="email" placeholder="tucorreo@gmail.com" />
        {!reg && <Field label="Contraseña" type="password" value={password} onChange={(e) => { setPassword(e.target.value); setErr(null); }} required autoComplete="current-password" aside={<a href="/recuperar" className="text-sm font-semibold text-emerald-800 hover:underline">La olvidé</a>} />}
        {problem}
        <button disabled={busy} className="btn btn-lg btn-primary w-full">{busy ? "Un momento" : reg ? "Enviarme un código" : "Entrar"}</button>
      </Form>
      <p className="mt-7 text-center text-slate-600">{reg ? "¿Ya tienes cuenta?" : "¿Primera vez aquí?"} <a href={other} className="font-bold text-emerald-800 hover:underline">{reg ? "Entrar" : "Crear cuenta"}</a></p>
      {reg && <p className="mt-5 text-center text-xs leading-relaxed text-slate-500">Al crear tu cuenta confirmas que eres mayor de edad y aceptas los <a href="/legal/terminos" className="underline">términos</a> y la <a href="/legal/privacidad" className="underline">política de privacidad</a>.</p>}
    </div>
  );
}
