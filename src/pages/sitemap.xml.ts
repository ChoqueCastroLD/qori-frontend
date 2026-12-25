import type { APIRoute } from "astro";
import { ssrGet, type Raffle } from "../lib/api";

const SITE = "https://qori.cc";

export const GET: APIRoute = async () => {
  const pages: [string, string | null][] = ["/", "/sorteos", "/ganadores", "/como-funciona", "/bingo-demo", "/sorteo-demo", "/referidos", "/verificar", "/legal/terminos", "/legal/bases", "/legal/privacidad"].map((p) => [p, null]);
  for (const r of await ssrGet<Raffle[]>("/raffles", [])) if (r.status !== "CANCELLED") pages.push([`/sorteos/${r.slug}`, r.drawnAt ?? r.opensAt]);
  const urls = pages.map(([p, mod]) => `<url><loc>${SITE}${p}</loc>${mod ? `<lastmod>${mod.slice(0, 10)}</lastmod>` : ""}</url>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=600" },
  });
};
