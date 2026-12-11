/*
 * The blog index: no spine, two pets. Cee peeks over the top hairline of the
 * post list, Volt naps on the footer line.
 */
import { Herd } from "./herd";
import { Disposer, reducedMotion, type Ticker } from "../lib/ticker";

export function startIndex(layer: HTMLElement, lines: { cee: string[]; volt: string[] }, ticker: Ticker): () => void {
  const d = new Disposer();
  const list = document.getElementById("postlist"), foot = document.getElementById("foot");
  const herd = new Herd(d, ticker, layer);
  const cee = list ? herd.add("usbc", lines.cee, { parent: list, host: list }) : null;
  const volt = foot ? herd.add("cap", lines.volt, { host: foot, mob: true }) : null;

  function place() {
    const mob = innerWidth <= 900;
    herd.rescale();
    const u = herd.agents[0]?.pet.scale ?? 3;
    if (cee && list) { cee.x = Math.round(list.clientWidth * 0.72); cee.y = 0; herd.setOn(cee, !mob); }
    if (volt && foot) {
      const r = foot.getBoundingClientRect();
      volt.x = r.left + scrollX + (mob ? r.width - 13 * u : r.width * 0.52); volt.y = r.top + scrollY;
      herd.setOn(volt, true);
    }
    herd.drawAll();
  }
  let bt = 0;
  const go = (ms = 140) => { d.clear(bt); bt = d.timeout(() => { place(); ticker.kick(); }, ms); };
  d.on(window, "load", () => go(0));
  document.fonts?.ready.then(() => { if (!d.disposed) go(0); });
  d.observe(new ResizeObserver(() => go())).observe(document.body);
  const RM = reducedMotion(), onRM = () => go(0);
  RM.addEventListener("change", onRM);
  d.add(() => RM.removeEventListener("change", onRM));
  go(0);
  return () => d.dispose();
}
