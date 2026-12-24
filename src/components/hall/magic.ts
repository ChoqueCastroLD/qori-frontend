// Words that do something in the hall when said in the chat. Everybody sees it,
// because everybody gets the same message.
export type Magic = "wave" | "luck" | "party" | null;
const has = (text: string, words: string) => new RegExp(`(^|[^\\p{L}])(${words})($|[^\\p{L}])`, "iu").test(text);
export function magicOf(text: string): Magic {
  if (has(text, "ola+|la ola")) return "wave";
  if (has(text, "suerte+|suertes")) return "luck";
  if (has(text, "bingo+|vamos+|gan[eé]|gan[oó]")) return "party";
  return null;
}
