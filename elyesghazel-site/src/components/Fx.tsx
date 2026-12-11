import { useEffect, useRef } from "react";
import { createTicker, type Ticker } from "../lib/ticker";

export type FxStart = (svg: SVGSVGElement, layer: HTMLDivElement, ticker: Ticker) => () => void;

/**
 * The spine svg and the pet layer of one page, plus one ticker. `start` runs
 * after the page rendered; its cleanup and the ticker go away with the page,
 * so a route change never leaves a loop, observer or listener behind.
 */
export function useFx(start: FxStart, key: string) {
  const svg = useRef<SVGSVGElement | null>(null);
  const layer = useRef<HTMLDivElement | null>(null);
  const startRef = useRef(start);
  startRef.current = start;

  useEffect(() => {
    if (!svg.current || !layer.current) return;
    const ticker = createTicker();
    const stop = startRef.current(svg.current, layer.current, ticker);
    return () => {
      stop();
      ticker.destroy();
    };
  }, [key]);

  return (
    <>
      <svg id="rail" ref={svg} aria-hidden="true" />
      <div id="petlayer" ref={layer} aria-hidden="true" />
    </>
  );
}
