import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { getMe, type Me } from "../../lib/api";
import { serverNow } from "../../lib/time";

/** Re-render every `ms` with the server's time. Zero until mounted, so the
 * server and the first client render agree and React never re-hydrates. */
export function useServerNow(ms = 1000, on = true): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!on) return;
    setNow(serverNow());
    const id = window.setInterval(() => setNow(serverNow()), ms);
    return () => window.clearInterval(id);
  }, [ms, on]);
  return now;
}

/** The signed-in user: undefined while loading, null when signed out. `guest`
 * is the server's word that there's no session, so there is nothing to wait for. */
export function useMe(guest = false): Me | null | undefined {
  const [me, setMe] = useState<Me | null | undefined>(guest ? null : undefined);
  useEffect(() => {
    let on = true;
    const load = () => void getMe().then((m) => { if (on) setMe(m); });
    load();
    window.addEventListener("qori:refresh", load);
    return () => { on = false; window.removeEventListener("qori:refresh", load); };
  }, []);
  return me;
}

/** True after hydration: for anything that depends on the browser. */
export function useMounted(): boolean {
  const [m, set] = useState(false);
  useEffect(() => set(true), []);
  return m;
}

/** The browser brought the page back frozen as it was (the back button, after
 * going off to pay): whatever was "in progress" no longer is. */
export function useRestored(fn: () => void): void {
  const last = useRef(fn);
  last.current = fn;
  useEffect(() => {
    const on = (e: PageTransitionEvent) => { if (e.persisted) last.current(); };
    window.addEventListener("pageshow", on);
    return () => window.removeEventListener("pageshow", on);
  }, []);
}

/** Keep the phone's screen on while something is being watched. */
export function useWakeLock(on: boolean): void {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null, gone = false;
    const ask = () => { if (!document.hidden) navigator.wakeLock.request("screen").then((l) => { if (gone) void l.release(); else lock = l; }).catch(() => {}); };
    ask();
    document.addEventListener("visibilitychange", ask); // the lock is lost when hidden
    return () => { gone = true; document.removeEventListener("visibilitychange", ask); void lock?.release(); };
  }, [on]);
}

/** For fields rendered by the server. What somebody typed (or the browser
 * filled in) before the JavaScript arrived is on the screen, but React doesn't
 * know about it and would submit an empty form. This hands it over, in a layout
 * effect: no tap can land between the page waking up and React knowing. */
export function useEarlyInput(set: (v: string) => void): RefObject<HTMLInputElement | null> {
  const ref = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => { const el = ref.current; if (el && el.value !== el.defaultValue) set(el.value); }, []);
  return ref;
}
