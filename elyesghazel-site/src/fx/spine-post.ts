/*
 * The spine on article pages (posts and projects): a pad per section, the
 * one you are reading is lit, and the reading position is a signal travelling
 * down the trace. Nothing moves the page. A few pets sit on edges around the
 * text, never on it.
 *
 * Expects in the document: #prose with [data-sec] children (the tl;dr as
 * 00, every h2 numbered by this module, #end as EOF), [data-kind=back],
 * #older (the next-post card), #foot, and optionally #cover, #toc/#tocin/
 * #tochd/#toclist, #meter/#pct/#left.
 */
import { Herd, textRects, type Agent } from "./herd";
import { Disposer, reducedMotion, type Ticker } from "../lib/ticker";
import { clamp, dpath, dr, drawPulse, easeK, el, f1, lineMid, poly, pulseEls, snap, type Poly, type Pt, type PulseEls } from "./geom";

const RC = { main: "#433b37", ghost: "#26211f", br: "#37312e", pad: "#2a2523", padE: "#4e4541", seen: "#4a3a33", seenE: "#8a6a5c", hi: "#9c7a68", lab: "#646464", red: "#c47070", green: "#6cc28a" };
const TAIL = 60;

export type PostPets = {
  /** Klack on the cover's top edge. */
  cover?: string[];
  /** Seg on the first terminal or code block. */
  term?: string[];
  /** Volt naps on the end-of-post hairline. */
  end?: string[];
  /** Fuse guards the next-post card. */
  next?: string[];
};

type T = { el: HTMLElement; ref: string; ay: number; ax: number; kind: string; pts: Pt[]; glow?: SVGCircleElement; pad?: SVGRectElement };
type Geo = { mobile: boolean; Sm: number; c: number; y0: number; y1: number; secs: T[]; lit: SVGPathElement; tl: SVGPathElement; tail: SVGLinearGradientElement; glow: SVGCircleElement; head: SVGCircleElement; gP: SVGGElement };
type Pulse = { P: Poly; s: number; v: number; E: PulseEls };

const byId = (id: string) => document.getElementById(id);

export function startPost(svg: SVGSVGElement, layer: HTMLElement, pets: PostPets, minutes: number, ticker: Ticker): () => void {
  const d = new Disposer();
  const RM = reducedMotion();
  const prose = byId("prose");
  if (!prose) return () => {};
  // number the h2s the same way the CSS counter does
  let n = 0;
  for (const h of prose.querySelectorAll<HTMLElement>("h2.md-h2")) h.dataset.sec = String(++n).padStart(2, "0");
  const SECS = [...prose.querySelectorAll<HTMLElement>("[data-sec]")];
  const TOC = [...document.querySelectorAll<HTMLElement>("#toclist li")];
  let G: Geo | null = null, cur = -2, hy: number | null = null, ty = 0, pulses: Pulse[] = [], pool: PulseEls[] = [], nextSig = 0;

  function build() {
    const back = document.querySelector<HTMLElement>("[data-kind=back]"), card = byId("older"), foot = byId("foot");
    if (!prose || !back || !SECS.length) return;
    const W = document.documentElement.clientWidth, mobile = W <= 900, c = mobile ? 8 : 12;
    const pr = dr(prose), Sm = snap(pr.l - (mobile ? 22 : 36)), ax = snap(pr.l - 9);
    const all: T[] = [];
    const add = (e: HTMLElement, ref: string, ay: number, kind: string) => {
      ay = snap(ay);
      all.push({ el: e, ref, ay, ax, kind, pts: [[Sm, ay - c], [Sm + c, ay], [ax, ay]] });
    };
    add(back, "J0", lineMid(back), "back");
    for (const e of SECS) {
      const label = e.querySelector(".label");
      const ay = e.id === "tldr" && label ? lineMid(label) : e.id === "end" ? dr(e).t : lineMid(e);
      add(e, e.dataset.sec || "", ay, "sec");
    }
    if (card) {
      const cl = dr(card), cay = snap(cl.t + cl.h / 2), cax = snap(cl.l - 9);
      all.push({ el: card, ref: "J1", kind: "card", ay: cay, ax: cax, pts: [[Sm, cay - c], [Sm + c, cay], [cax, cay]] });
    }
    const y0 = snap(all[0].ay - 56), y1 = all[all.length - 1].ay - c;
    svg.textContent = ""; pulses = []; pool = [];
    const H = Math.ceil((foot ? dr(foot).b : document.documentElement.scrollHeight) + 40);
    svg.setAttribute("width", String(W)); svg.setAttribute("height", String(H));
    svg.style.width = W + "px"; svg.style.height = H + "px";
    const defs = el("defs", {}, svg);
    for (const [id, col] of [["gR", RC.red], ["gG", RC.green]]) {
      const g = el("radialGradient", { id }, defs);
      el("stop", { offset: 0, "stop-color": col, "stop-opacity": 0.7 }, g);
      el("stop", { offset: 1, "stop-color": col, "stop-opacity": 0 }, g);
    }
    const tail = el("linearGradient", { id: "tail", gradientUnits: "userSpaceOnUse", x1: 0, x2: 0, y1: 0, y2: 1 }, defs);
    el("stop", { offset: 0, "stop-color": RC.red, "stop-opacity": 0 }, tail);
    el("stop", { offset: 1, "stop-color": RC.red, "stop-opacity": 0.95 }, tail);
    const gT = el("g", { fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" }, svg);
    // a second track of the bus runs alongside to the first heading, like on the home page
    const gap = mobile ? 6 : 8, firstH = all.find((t) => t.ref === "01");
    if (firstH && firstH.ay - 60 > y0 + 20) el("path", { d: dpath([[Sm - gap, y0 + 8], [Sm - gap, firstH.ay - 60]]), stroke: RC.ghost, "stroke-width": 1 }, gT);
    for (const t of all) el("path", { d: dpath(t.pts), stroke: RC.br, "stroke-width": 1 }, gT);
    el("path", { d: dpath([[Sm, y0], [Sm, y1]]), stroke: RC.main, "stroke-width": 1.2 }, gT);
    const lit = el("path", { d: "M0 0", stroke: RC.hi, "stroke-width": 1.5, opacity: 0.6, fill: "none", "stroke-linecap": "round" }, svg);
    const gD = el("g", {}, svg);
    const via = (p: Pt) => {
      el("circle", { cx: f1(p[0]), cy: f1(p[1]), r: 2.7, fill: RC.pad, stroke: RC.padE, "stroke-width": 1 }, gD);
      el("circle", { cx: f1(p[0]), cy: f1(p[1]), r: 1, fill: "#000" }, gD);
    };
    via([Sm, y0]);
    if (firstH && firstH.ay - 60 > y0 + 20) via([Sm - gap, firstH.ay - 60]);
    for (const t of all) el("circle", { cx: Sm, cy: t.ay - c, r: 1.9, fill: RC.main }, gD);
    const gL = el("g", {}, svg);
    for (const t of all) {
      t.glow = el("circle", { cx: t.ax, cy: t.ay, r: 12, fill: "url(#gR)", opacity: 0 }, gL);
      t.pad = el("rect", { x: t.ax - 3.5, y: t.ay - 3.5, width: 7, height: 7, rx: 1.6, fill: RC.pad, stroke: RC.padE, "stroke-width": 1 }, gL);
      el("circle", { cx: t.ax, cy: t.ay, r: 1.25, fill: "#000" }, gL);
      if (!mobile && Sm - 14 - t.ref.length * 6.1 > 6) {
        const tx = el("text", { x: f1(Sm - 14), y: f1(t.ay + 3.5), "text-anchor": "end", fill: RC.lab }, gL);
        tx.textContent = t.ref;
      }
    }
    // the reading signal: lit trace behind it, a fading tail and a breathing head
    const gS = el("g", {}, svg);
    const tl = el("path", { d: "M0 0", stroke: "url(#tail)", "stroke-width": 2, fill: "none", "stroke-linecap": "round" }, gS);
    const glow = el("circle", { r: 11, fill: "url(#gR)", class: "breathe" }, gS), head = el("circle", { r: 2, fill: "#fff" }, gS);
    const gP = el("g", {}, svg);
    G = { mobile, Sm, c, y0, y1, secs: all.filter((t) => t.kind === "sec"), lit, tl, tail, glow, head, gP };
    cur = -2;
    update(true);
  }

  /* reading position: the line a third of the way down the screen */
  function update(force?: boolean) {
    if (!G) return;
    const yR = scrollY + innerHeight * 0.36;
    ty = clamp(yR, G.y0, G.y1);
    if (hy == null || force || RM.matches) hy = ty;
    let k = -1;
    G.secs.forEach((t, i) => { if (t.ay <= yR) k = i; });
    if (k !== cur) {
      const prev = cur;
      cur = k;
      G.secs.forEach((t, i) => {
        const on = i === k, seen = i < k;
        t.pad?.setAttribute("fill", on ? RC.red : seen ? RC.seen : RC.pad);
        t.pad?.setAttribute("stroke", on ? RC.red : seen ? RC.seenE : RC.padE);
        t.glow?.setAttribute("opacity", on ? "0.9" : "0");
      });
      TOC.forEach((li, i) => { li.classList.toggle("cur", i === k); li.classList.toggle("seen", i < k); });
      if (prev !== -2 && k >= 0) { send(G.secs[k].pts, RC.red); onSection(k >= 0 ? G.secs[k] : null, false); }
      else if (prev === -2) onSection(k >= 0 ? G.secs[k] : null, true);
    }
    const cover = byId("cover"), top = dr(cover || prose!).t, endY = G.secs[G.secs.length - 1].ay;
    const p = clamp((yR - top) / Math.max(1, endY - top), 0, 1);
    const meter = byId("meter"), pct = byId("pct"), left = byId("left");
    if (meter) meter.style.width = (p * 100).toFixed(1) + "%";
    if (pct) pct.textContent = Math.round(p * 100) + "%";
    if (left) left.textContent = p >= 1 ? "all read" : Math.max(1, Math.ceil(minutes * (1 - p))) + " min left";
    drawHead();
    ticker.kick();
  }
  function drawHead() {
    if (!G || hy == null) return;
    const { Sm } = G, y = hy;
    G.lit.setAttribute("d", dpath([[Sm, G.y0], [Sm, y]]));
    const ta = Math.max(G.y0, y - 84);
    G.tl.setAttribute("d", dpath([[Sm, ta], [Sm, y]]));
    G.tail.setAttribute("y1", String(f1(ta)));
    G.tail.setAttribute("y2", String(f1(y)));
    for (const e of [G.glow, G.head]) { e.setAttribute("cx", String(Sm)); e.setAttribute("cy", String(f1(y))); }
  }

  /* small packets, the same pulse as on the home page */
  function send(pts: Pt[], color: string) {
    if (!G || RM.matches) return;
    const P = poly(pts);
    if (P.len < 4) return;
    const E = pool.pop() || pulseEls(G.gP, 8, 1.5);
    E.g.style.display = "";
    const dd = dpath(pts);
    for (const s of E.segs) { s.setAttribute("d", dd); s.setAttribute("stroke", color); s.setAttribute("opacity", "0"); }
    E.glow.setAttribute("fill", color === RC.red ? "url(#gR)" : "url(#gG)");
    pulses.push({ P, s: 0, v: G.mobile ? 320 : 480, E });
    ticker.kick();
  }
  d.add(
    ticker.add((now, dt) => {
      if (!G || hy == null) return false;
      if (Math.abs(ty - hy) > 0.3) { hy += (ty - hy) * easeK(9, dt); drawHead(); }
      // every few seconds a signal runs down the lit part of the trace to where you are reading
      if (now > nextSig) {
        nextSig = now + 2400 + Math.random() * 1400;
        const s = Math.max(G.y0, scrollY + 70);
        if (hy - s > 80) send([[G.Sm, s], [G.Sm, hy]], RC.red);
      }
      for (const p of pulses) p.s += p.v * dt;
      for (const p of pulses) if (p.s >= p.P.len + TAIL) { p.E.g.style.display = "none"; pool.push(p.E); }
      pulses = pulses.filter((p) => p.s < p.P.len + TAIL);
      for (const p of pulses) drawPulse(p.P, p.s, p.E, TAIL, 0.9);
      return true;
    }),
  );
  d.on(window, "scroll", () => update(), { passive: true });

  /* ---------- pets ---------- */
  const herd = new Herd(d, ticker, layer);
  const cover = byId("cover"), tocin = byId("tocin"), toc = byId("toc"), end = byId("end"), older = byId("older");
  const term = prose.querySelector<HTMLElement>(".md-term, .md-code");
  const klack = cover && pets.cover ? herd.add("relay", pets.cover, { host: cover, mob: true }) : null;
  const inky = tocin && toc ? herd.add("inky", ["reading along", `${minutes} min read`], { parent: tocin, host: toc, read: true }) : null;
  const seg = term && pets.term ? herd.add("seg", pets.term, { host: term }) : null;
  const volt = end && pets.end ? herd.add("cap", pets.end, { host: end, mob: true }) : null;
  const fuse = older && pets.next ? herd.add("fuse", pets.next, { host: older }) : null;
  const setOn = (a: Agent | null, on: boolean) => a && herd.setOn(a, on);

  function place() {
    const mob = innerWidth <= 900;
    herd.rescale();
    const u = herd.agents[0]?.pet.scale ?? 3;
    // Klack perches on the top edge of the cover
    if (klack && cover) { const c = dr(cover); klack.x = c.r - (mob ? 14 : 16) * u; klack.y = c.t; setOn(klack, true); }
    // Inky reads along in the outline rail, standing on its top hairline
    if (inky && tocin && toc) {
      const h = byId("tochd");
      inky.x = tocin.clientWidth - 13 * u; inky.y = h ? h.offsetTop + h.offsetHeight : 0;
      setOn(inky, getComputedStyle(toc).display !== "none");
    }
    // Seg sits on the first terminal or code block
    if (seg && term) { const c = dr(term); seg.x = c.r - 14 * u; seg.y = c.t; setOn(seg, !mob); }
    // Volt naps on the end-of-post hairline
    if (volt && end) { const c = dr(end); volt.x = c.l + c.w * (mob ? 0.84 : 0.72); volt.y = c.t; setOn(volt, true); }
    // Fuse guards the next post
    if (fuse && older) { const c = dr(older); fuse.x = c.r - 22 * u; fuse.y = c.t; setOn(fuse, !mob); }
    for (const a of herd.agents) { if (!a.mob && mob && a !== inky) setOn(a, false); herd.pos(a); }
    // never on the words: a pet whose sprite box meets a line of text stays away
    const rs = textRects();
    for (const a of herd.agents) {
      if (!a.on) continue;
      a.pet.draw();
      const b = herd.box(a);
      if (rs.some((q) => q.right > b.l - 2 && q.left < b.r + 2 && q.bottom > b.t - 2 && q.top < b.b + 2)) setOn(a, false);
    }
    // phones: two at most, both on edges
    if (mob) { let k = 0; for (const a of herd.agents) if (a.on && ++k > 2) setOn(a, false); }
    for (const a of herd.agents) if (a.on) a.pet.draw();
  }
  // the reader turns a page whenever you reach a new section
  function onSection(t: T | null, first: boolean) {
    if (!inky) return;
    const name = t ? t.el.dataset.title || (t.el.textContent || "").trim() : "the intro";
    inky.pet.lines = [t ? `reading ${t.ref}: ${name}` : "about to start reading", `${minutes} min read in total`];
    inky.pet.li = 0;
    if (!first) inky.pet.turn();
    ticker.kick();
  }

  /* ---------- lifecycle ---------- */
  let bt = 0;
  const go = (ms = 140) => {
    d.clear(bt);
    bt = d.timeout(() => { build(); place(); ticker.kick(); }, ms);
  };
  d.add(() => { svg.textContent = ""; G = null; });
  d.on(window, "load", () => go(0));
  document.fonts?.ready.then(() => { if (!d.disposed) go(0); });
  d.observe(new ResizeObserver(() => go())).observe(document.body);
  const onRM = () => go(0);
  RM.addEventListener("change", onRM);
  d.add(() => RM.removeEventListener("change", onRM));
  go(0);

  return () => d.dispose();
}
