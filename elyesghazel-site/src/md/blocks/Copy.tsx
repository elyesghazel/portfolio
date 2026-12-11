import { useEffect, useRef, useState } from "react";

/** Copies `text`; the button itself says whether it worked. */
export default function Copy({ text, label = "copy" }: { text: string; label?: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("ok");
    } catch {
      setState("fail");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 1400);
  }
  return (
    <button type="button" onClick={copy} className="md-copy" aria-live="polite">
      {state === "ok" ? "copied" : state === "fail" ? "select it instead" : label}
    </button>
  );
}
