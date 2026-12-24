import { num } from "../../lib/format";
/** An amount of lingotes with its ingot. */
export default function Lingotes({ n, className = "" }: { n: number; className?: string }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap ${className}`}><span className="nums">{num(n)}</span><img src="/lingote.png" alt="lingotes" width={20} height={20} className="pixel h-[1em] w-[1em]" /></span>;
}
