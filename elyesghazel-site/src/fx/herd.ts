/*
 * The pets of one page: placement helpers, pixel-exact clicks, pointer
 * tracking and the animation subscription. Home and the article pages both
 * use it. Everything is registered on a Disposer, so a route change removes
 * every canvas, bubble, listener and observer.
 */
import { Pet, bubble, type Kind } from "./pets";
import { Disposer, reducedMotion, type Ticker } from "../lib/ticker";

export type Agent = {
  pet: Pet;
  /** Positioned element the canvas lives in; x/y are relative to it. */
  parent: HTMLElement;
  /** The pet only animates while this element is near the viewport. */
  host: Element | null;
  x: number;
  y: number;
  on: boolean;
  vis: boolean;
  /** Shown on phones too. */
  mob: boolean;
  bub?: HTMLElement;
  /** Extra x offset for the bubble tail, in css px. */
  bubX?: () => number;
  update?: (dt: number, now: number) => void;
  onPoke?: () => void;
};

export const petScale = () => (innerWidth <= 900 ? 2 : 3);

export class Herd {
  agents: Agent[] = [];
  /** Pointer in client coords, mouse only. */
  M: [number, number] | null = null;
  private io: IntersectionObserver;
  private rm = reducedMotion();
  private curOn = false;

  constructor(
    d: Disposer,
    private ticker: Ticker,
    private layer: HTMLElement,
  ) {
    this.io = d.observe(
      new IntersectionObserver(
        (es) => {
          for (const e of es) for (const a of this.agents) if (a.host === e.target) a.vis = e.isIntersecting;
          ticker.kick();
        },
        { rootMargin: "120px 0px" },
      ),
    );
    d.add(() => {
      for (const a of this.agents) {
        a.pet.destroy();
        a.bub?.remove();
      }
      this.agents = [];
      if (this.curOn) document.documentElement.style.cursor = "";
    });

    // clicks hit the sprite pixels, not the canvas box, so nothing under a pet's empty corners is blocked
    d.on(
      document,
      "click",
      (e) => {
        const a = this.hit(e.clientX, e.clientY);
        if (!a) return;
        e.preventDefault();
        e.stopPropagation();
        this.poke(a);
      },
      true,
    );
    d.on(
      window,
      "pointermove",
      (e) => {
        if (e.pointerType !== "mouse") return;
        this.M = [e.clientX, e.clientY];
        const h = !!this.hit(e.clientX, e.clientY);
        if (h !== this.curOn) {
          this.curOn = h;
          document.documentElement.style.cursor = h ? "pointer" : "";
        }
        ticker.kick();
      },
      { passive: true },
    );
    d.on(document.documentElement, "pointerleave", () => {
      this.M = null;
    });
    d.add(
      ticker.add((now, dt) => {
        let any = false;
        for (const a of this.agents) {
          if (!a.on || !a.vis) continue;
          any = true;
          if (a.update) {
            a.update(dt, now);
            this.pos(a);
          }
          const b = this.box(a), M = this.M;
          if (M && Math.abs(M[0] - b.ox) < 700 && Math.abs(M[1] - b.oy) < 500) a.pet.point(M[0] - b.ox, M[1] - b.oy);
          else a.pet.point(null);
          a.pet.step(dt);
          a.pet.draw();
        }
        return any;
      }),
    );
  }

  add(kind: Kind, lines: string[] | undefined, o: { parent?: HTMLElement | null; host?: Element | null; read?: boolean; mob?: boolean } = {}) {
    const pet = new Pet(kind, { lines: lines ?? [], scale: petScale(), read: o.read });
    const parent = o.parent ?? this.layer;
    parent.appendChild(pet.cv);
    const a: Agent = { pet, parent, host: o.host ?? null, x: 0, y: 0, on: true, vis: false, mob: !!o.mob };
    if (a.host) this.io.observe(a.host);
    this.agents.push(a);
    return a;
  }

  rescale() {
    const sc = petScale();
    for (const a of this.agents) if (a.pet.sc !== sc) a.pet.setScale(sc);
  }

  setOn(a: Agent, on: boolean) {
    a.on = on;
    a.pet.cv.style.display = on ? "" : "none";
  }

  pos(a: Agent) {
    const p = a.pet;
    p.cv.style.transform = `translate3d(${Math.round(a.x - p.ox)}px,${Math.round(a.y - p.oy)}px,0)`;
  }

  /** The sprite box of a pet in viewport coords, and its origin. */
  box(a: Agent) {
    const p = a.pet, o = p.cv.getBoundingClientRect(), [l, t, r, b] = p.box, ox = o.left + p.ox, oy = o.top + p.oy;
    return { l: ox + l * p.scale, t: oy + t * p.scale, r: ox + r * p.scale, b: oy + b * p.scale, ox, oy };
  }

  hit(cx: number, cy: number) {
    for (let i = this.agents.length - 1; i >= 0; i--) {
      const a = this.agents[i];
      if (!a.on || a.pet.cv.offsetParent === null) continue;
      const b = this.box(a);
      if (cx < b.l || cx > b.r || cy < b.t || cy > b.b) continue;
      if (a.pet.hit(cx - b.ox, cy - b.oy)) return a;
    }
    return null;
  }

  poke(a: Agent) {
    const p = a.pet, line = p.poke(), pr = a.parent.getBoundingClientRect(), W = document.documentElement.clientWidth;
    const local = a.parent !== this.layer;
    const minX = 8 - (local ? pr.left : 0), maxX = W - 8 - (local ? pr.left : 0);
    a.bub = bubble(a.bub, a.parent, a.x + (a.bubX?.() ?? 0), a.y + p.bubbleY(), p.k.ref, line, minX, maxX);
    a.onPoke?.();
    if (this.rm.matches) p.draw();
    else this.ticker.kick();
  }

  drawAll() {
    for (const a of this.agents) {
      this.pos(a);
      if (a.on) a.pet.draw();
    }
  }
}

/** Every rendered line of text on the page, to keep pets off the words. */
export function textRects(root: Element = document.body) {
  const out: DOMRect[] = [], r = document.createRange();
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => {
      if (!(n as Text).data.trim()) return NodeFilter.FILTER_REJECT;
      const p = n.parentElement;
      return !p || p.closest("svg,script,style,.pet-bub,.nav") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    },
  });
  let n: Node | null;
  while ((n = w.nextNode())) {
    r.selectNodeContents(n);
    for (const q of r.getClientRects()) if (q.width) out.push(q);
  }
  return out;
}

export { Disposer };
