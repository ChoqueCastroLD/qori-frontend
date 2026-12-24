import { avatar } from "../../lib/img";
import { initial } from "../../lib/format";

const TINTS = ["bg-emerald-100 text-emerald-800", "bg-sky-100 text-sky-800", "bg-amber-100 text-amber-800", "bg-rose-100 text-rose-800", "bg-violet-100 text-violet-800", "bg-teal-100 text-teal-800"];

/** A person's picture, or their initial on a colour that is always theirs. A
 * gold ring marks a Suertudo. */
export default function Avatar({ src, name, size = 36, gold, className = "" }: { src?: string | null; name?: string | null; size?: number; gold?: boolean; className?: string }) {
  const ring = gold ? "ring-2 ring-gold-400 ring-offset-1 ring-offset-white" : "";
  const box = `shrink-0 rounded-full ${ring} ${className}`;
  if (src) return <img src={avatar(src, size)} alt="" width={size} height={size} loading="lazy" decoding="async" referrerPolicy="no-referrer" className={`object-cover ${box}`} style={{ width: size, height: size }} />;
  const tint = TINTS[[...(name ?? "?")].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length];
  return <span className={`inline-flex items-center justify-center font-bold ${tint} ${box}`} style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">{initial(name)}</span>;
}
