/* Small geometry helpers shared by the page spines. Coordinates are page px. */

export type Pt = [number, number];
export type Poly = { pts: Pt[]; cum: number[]; len: number };
export type Rect = { l: number; t: number; r: number; b: number; w: number; h: number };

export const NS = "http://www.w3.org/2000/svg";
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Half-pixel snap so 1px strokes stay crisp. */
export const snap = (v: number) => Math.round(v - 0.5) + 0.5;
export const f1 = (v: number) => Math.round(v * 10) / 10;
export const easeK = (k: number, dt: number) => 1 - Math.exp(-dt * k);

export function el<K extends keyof SVGElementTagNameMap>(
  tag: K,
  at: Record<string, string | number>,
  par?: Element | null,
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const k in at) e.setAttribute(k, String(at[k]));
  par?.appendChild(e);
  return e;
}

/** Document rect of an element (viewport rect + scroll). */
export function dr(e: Element): Rect {
  const r = e.getBoundingClientRect();
  return { l: r.left + scrollX, t: r.top + scrollY, r: r.right + scrollX, b: r.bottom + scrollY, w: r.width, h: r.height };
}

export const dpath = (pts: Pt[]) => "M" + pts.map((p) => f1(p[0]) + " " + f1(p[1])).join("L");

export function poly(pts: Pt[]): Poly {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, len: cum[cum.length - 1] };
}

export function at(P: Poly, s: number): Pt {
  s = clamp(s, 0, P.len);
  let i = 1;
  while (i < P.cum.length - 1 && P.cum[i] < s) i++;
  const a = P.pts[i - 1], b = P.pts[i], l = P.cum[i] - P.cum[i - 1] || 1, k = (s - P.cum[i - 1]) / l;
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
}

export function slice(P: Poly, s0: number, s1: number): Pt[] {
  const o = [at(P, s0)];
  for (let i = 1; i < P.pts.length - 1; i++) if (P.cum[i] > s0 && P.cum[i] < s1) o.push(P.pts[i]);
  o.push(at(P, s1));
  return o;
}

/** Parallel trace with mitred 45 degree corners, like a second track of the same bus. */
export function offset(pts: Pt[], d: number): Pt[] {
  return pts.map((p, i) => {
    let n1: Pt | null = null, n2: Pt | null = null;
    if (i > 0) { const a = pts[i - 1], dx = p[0] - a[0], dy = p[1] - a[1], l = Math.hypot(dx, dy) || 1; n1 = [-dy / l, dx / l]; }
    if (i < pts.length - 1) { const b = pts[i + 1], dx = b[0] - p[0], dy = b[1] - p[1], l = Math.hypot(dx, dy) || 1; n2 = [-dy / l, dx / l]; }
    let n: Pt = n1 && n2 ? [n1[0] + n2[0], n1[1] + n2[1]] : (n1 || n2 || [0, 0]);
    const nl = Math.hypot(n[0], n[1]) || 1;
    n = [n[0] / nl, n[1] / nl];
    const cs = n1 && n2 ? n[0] * n1[0] + n[1] * n1[1] : 1;
    return [p[0] + (n[0] * d) / cs, p[1] + (n[1] * d) / cs];
  });
}

/** Right edge of the rendered text inside an element, in page px. */
export function textRight(e: Element) {
  const r = document.createRange();
  r.selectNodeContents(e);
  return r.getBoundingClientRect().right + scrollX;
}

/** Middle of the first rendered line of an element, in page coords. */
export function lineMid(e: Element) {
  const r = document.createRange();
  r.selectNodeContents(e);
  const q = [...r.getClientRects()].find((q) => q.width > 0) || e.getBoundingClientRect();
  return q.top + scrollY + q.height / 2;
}

/** A pulse packet: five fading tail segments, a glow and a white head. */
export type PulseEls = { g: SVGGElement; segs: SVGPathElement[]; glow: SVGCircleElement; head: SVGCircleElement };
export function pulseEls(parent: Element, glowR: number, headR: number): PulseEls {
  const g = el("g", {}, parent), segs: SVGPathElement[] = [];
  for (let i = 0; i < 5; i++) segs.push(el("path", { fill: "none", "stroke-width": 1.7, "stroke-linecap": "round" }, g));
  return { g, segs, glow: el("circle", { r: glowR }, g), head: el("circle", { r: headR, fill: "#fff" }, g) };
}
export function drawPulse(P: Poly, s: number, E: PulseEls, tail: number, peak: number) {
  for (let i = 0; i < 5; i++) {
    const a = Math.max(0, s - (tail * (i + 1)) / 5), b = Math.min(P.len, Math.max(0, s - (tail * i) / 5)), seg = E.segs[i];
    if (b - a < 0.5) { seg.setAttribute("opacity", "0"); continue; }
    seg.setAttribute("stroke-dasharray", f1(b - a) + " " + f1(P.len + tail));
    seg.setAttribute("stroke-dashoffset", String(f1(-a)));
    seg.setAttribute("opacity", String(f1(((5 - i) / 5) ** 2 * peak)));
  }
  const h = at(P, s), fade = s > P.len ? Math.max(0, 1 - (s - P.len) / tail) : 1;
  for (const e of [E.head, E.glow]) { e.setAttribute("cx", String(f1(h[0]))); e.setAttribute("cy", String(f1(h[1]))); }
  E.head.setAttribute("opacity", String(f1(fade)));
  E.glow.setAttribute("opacity", String(f1(fade * 0.9)));
}
