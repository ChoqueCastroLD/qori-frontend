// For the container's health check: this process is up. The API has its own.
export const GET = () => new Response("ok", { headers: { "cache-control": "no-store" } });
