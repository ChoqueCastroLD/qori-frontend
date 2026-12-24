import { useEffect, useRef, type FormHTMLAttributes } from "react";

/** A form that can be sent before its JavaScript arrives: autofill plus a quick
 * tap on a slow phone. The script in Layout holds that submit instead of
 * letting it reload the page, and this sends it once React has what was typed. */
export default function Form(props: FormHTMLAttributes<HTMLFormElement>) {
  const ref = useRef<HTMLFormElement & { ready?: boolean }>(null);
  useEffect(() => {
    const f = ref.current!;
    f.ready = true;
    if (!f.hasAttribute("data-held")) return;
    f.removeAttribute("data-held");
    // Next task: the fields' own values are still on their way to the state.
    const id = window.setTimeout(() => f.requestSubmit());
    return () => window.clearTimeout(id);
  }, []);
  return <form ref={ref} data-hold="" {...props} />;
}
