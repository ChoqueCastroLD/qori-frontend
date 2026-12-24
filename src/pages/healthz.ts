// For the container's health check: this process is up. The API has its own.
// It's asked before anybody is let in, so it also gets what the pages need.
import { warmShapes } from "../lib/shape";
export const GET = () => { warmShapes(); return new Response("ok", { headers: { "cache-control": "no-store" } }); };
