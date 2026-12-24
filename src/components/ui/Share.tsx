import { useEffect, useState } from "react";
import Icon from "../Icon";
import { copyText, shareUrl, telegramHref, whatsappHref } from "../../lib/links";
import { useMe } from "./hooks";
import { toast } from "../../lib/toast";

/**
 * Share a page. When signed in the link carries the user's code, so inviting
 * people and sharing a raffle are the same gesture.
 */
export default function Share({ path, text, tone = "light", hint = true }: { path: string; text: string; tone?: "light" | "dark"; hint?: boolean }) {
  const me = useMe();
  const [copied, setCopied] = useState(false);
  const [native, setNative] = useState(false);
  useEffect(() => setNative(!!navigator.share && matchMedia("(pointer: coarse)").matches), []);
  const url = shareUrl(path, me?.referralCode);
  const round = `btn btn-icon ${tone === "dark" ? "btn-dim" : "bg-slate-100 text-slate-800 hover:bg-slate-200"}`;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <a href={whatsappHref(text, url)} target="_blank" rel="noopener" className="btn bg-[#0e7a41] text-white hover:bg-[#0b6535]"><Icon name="whatsapp" className="h-4.5 w-4.5" /> WhatsApp</a>
        <a href={telegramHref(text, url)} target="_blank" rel="noopener" aria-label="Compartir por Telegram" className={round}><Icon name="telegram" className="h-5 w-5" /></a>
        <button type="button" aria-label="Copiar enlace" className={round} onClick={async () => { if (await copyText(url)) { setCopied(true); toast("Enlace copiado"); setTimeout(() => setCopied(false), 1800); } }}>
          <span key={String(copied)} className="pop-in flex"><Icon name={copied ? "check" : "copy"} className="h-5 w-5" /></span>
        </button>
        {native && <button type="button" aria-label="Más opciones para compartir" className={round} onClick={() => navigator.share({ text, url }).catch(() => {})}><Icon name="share" className="h-5 w-5" /></button>}
      </div>
      {hint && me && <p className={`mt-2.5 text-xs ${tone === "dark" ? "text-white/70" : "text-slate-500"}`}>Tu código va incluido: ganas 10 lingotes cuando alguien que invitas recarga y compra por primera vez.</p>}
    </div>
  );
}
