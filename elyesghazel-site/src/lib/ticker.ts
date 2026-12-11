/**
 * One requestAnimationFrame loop per page. The hero board, the spine pulses
 * and the pets all subscribe here. A subscriber returns true while it still
 * has something to animate; when none does, the loop stops until kick().
 *
 * Each page creates its own ticker in an effect and destroys it in the
 * cleanup, so a route change can never leave a loop running.
 */

export type Tick = (now: number, dt: number) => boolean;

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)");

export type Ticker = {
  add(fn: Tick): () => void;
  kick(): void;
  destroy(): void;
};

export function createTicker(): Ticker {
  const subs = new Set<Tick>();
  const rm = reducedMotion();
  let raf = 0;
  let last = 0;
  let dead = false;

  const frame = (now: number) => {
    raf = 0;
    if (dead || document.hidden || rm.matches) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    let any = false;
    for (const fn of [...subs]) if (fn(now, dt)) any = true;
    if (any) raf = requestAnimationFrame(frame);
  };

  const kick = () => {
    if (dead || raf || document.hidden || rm.matches) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  };

  const onVisibility = () => kick();
  document.addEventListener("visibilitychange", onVisibility);

  return {
    add(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    kick,
    destroy() {
      dead = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      subs.clear();
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}

/** Collects cleanup functions so a page can tear everything down in one call. */
export class Disposer {
  private fns: (() => void)[] = [];
  add(fn: () => void) {
    this.fns.push(fn);
  }
  on<K extends keyof WindowEventMap>(
    target: Window,
    type: K,
    fn: (e: WindowEventMap[K]) => void,
    opts?: AddEventListenerOptions | boolean,
  ): void;
  on<K extends keyof DocumentEventMap>(
    target: Document,
    type: K,
    fn: (e: DocumentEventMap[K]) => void,
    opts?: AddEventListenerOptions | boolean,
  ): void;
  on<K extends keyof HTMLElementEventMap>(
    target: HTMLElement | SVGElement,
    type: K,
    fn: (e: HTMLElementEventMap[K]) => void,
    opts?: AddEventListenerOptions | boolean,
  ): void;
  on(target: EventTarget, type: string, fn: (e: never) => void, opts?: AddEventListenerOptions | boolean) {
    const listener = fn as unknown as EventListener;
    target.addEventListener(type, listener, opts);
    this.fns.push(() => target.removeEventListener(type, listener, opts));
  }
  observe<T extends IntersectionObserver | ResizeObserver>(obs: T): T {
    this.fns.push(() => obs.disconnect());
    return obs;
  }
  private timers = new Set<number>();
  private dead = false;
  /** setTimeout that is cancelled on dispose and never fires after it. */
  timeout(fn: () => void, ms: number) {
    if (this.dead) return 0;
    const id = window.setTimeout(() => {
      this.timers.delete(id);
      if (!this.dead) fn();
    }, ms);
    this.timers.add(id);
    return id;
  }
  clear(id: number) {
    clearTimeout(id);
    this.timers.delete(id);
  }
  get disposed() {
    return this.dead;
  }
  dispose() {
    this.dead = true;
    for (const id of this.timers) clearTimeout(id);
    this.timers.clear();
    const fns = this.fns.splice(0);
    for (let i = fns.length - 1; i >= 0; i--) {
      try {
        fns[i]();
      } catch {
        /* keep tearing down */
      }
    }
  }
}
