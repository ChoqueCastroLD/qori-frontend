import Icon from "../../Icon";

const STEPS: [string, string, string][] = [
  ["volume", "Cantamos las bolas", "Sale una cada pocos segundos: primero la letra, después el número."],
  ["ticket", "Sella tus números", "Si la bola está en tu tarjeta, tócala. Si no la tocas, se marca sola: nunca pierdes nada."],
  ["trophy", "Gana quien llena una tarjeta", "La primera tarjeta completa se lleva el premio. Si dos se llenan con la misma bola, se reparte."],
];
/** How the bingo is played, in three. */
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
