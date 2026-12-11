/*
 * The home page spine: one trace leaves the hero board, runs down the page
 * and branches into every [data-ref] element (projects, also-built rows,
 * posts, the about pad, the inbox). Red pulses go down, green replies come
 * back. The pets each live somewhere on purpose.
 *
 * startHome() wires everything to a Disposer and returns its dispose.
 */
import { C as PC } from "./pets";
import { Herd, type Agent } from "./herd";
import type { BoardBus } from "./board";
import { Disposer, reducedMotion, type Ticker } from "../lib/ticker";
import { clamp, dpath, dr, drawPulse, el, f1, offset, poly, pulseEls, slice, snap, textRight, type Poly, type Pt, type PulseEls } from "./geom";

const RC = { main: "#433b37", ghost: "#26211f", br: "#37312e", pad: "#2a2523", padE: "#4e4541", hi: "#9c7a68", lab: "#646464", tag: "#3e3e3e", red: "#c47070", green: "#6cc28a" };
const TAIL = 72;

export type HomePet =
  | "trio" | "solder" | "inky" | "nozzle" | "klack" | "plug" | "sweep" | "seg"
  | "penny" | "fan" | "pistie" | "cee" | "hertz" | "fuse" | "volt" | "nap";

type Target = {
  el: HTMLElement; ref: string; tag: string; mode: string; lit: number; end: boolean; k: number;
  ax: number; ay: number; laneY: number; jY: number; pts: Pt[]; sJ: number;
  trunk?: HTMLElement; glow?: SVGCircleElement; pad?: SVGRectElement;
};
type Geo = { mobile: boolean; Sm: number; x2: number; c: number; busY: number; gap: number; vTop: number; sV: number; sB: number; spine: Poly; targets: Target[]; hi: SVGPathElement };
type Pulse = { P: Poly; s: number; v: number; E: PulseEls; arrive: (() => void) | null; done: boolean };

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);

export function startHome(svg: SVGSVGElement, layer: HTMLElement, lines: Partial<Record<HomePet, string[]>>, ticker: Ticker, bus: BoardBus): () => void {
  const d = new Disposer();
  const RM = reducedMotion();
  const hero = $(".hero");
  const secs = ["work", "writing", "about", "contact"].map((id) => document.getElementById(id));
  const vis = new Map<Element, boolean>();

  /* ---------- visibility: nothing animates in a section you cannot see ---------- */
  const io = d.observe(
    new IntersectionObserver(
      (es) => {
        for (const e of es) vis.set(e.target, e.isIntersecting);
        ticker.kick();
      },
      { rootMargin: "120px 0px" },
    ),
  );
  for (const s of secs) if (s) { vis.set(s, false); io.observe(s); }

  const vid = $<HTMLVideoElement>("[data-tag=zunder] video");
  if (vid) {
    if (RM.matches) { vid.removeAttribute("autoplay"); vid.pause(); }
    d.observe(new IntersectionObserver((es) => {
      if (RM.matches) return;
      if (es[0].isIntersecting) vid.play().catch(() => {});
      else vid.pause();
    })).observe(vid);
  }

  /* ---------- geometry ---------- */
  let G: Geo | null = null, pulses: Pulse[] = [], pool: PulseEls[] = [], gP: SVGGElement | null = null;
  let hov: Target | null = null, lastHov = 0, nextSpawn = 0;
  const PET_SC = (m: boolean) => (m ? 2 : 3);

  function build() {
    const rc = $("#work .rail-c"), contact = document.getElementById("contact");
    if (!hero || !rc || !contact) return;
    const W = document.documentElement.clientWidth, mobile = W <= 900;
    const hr = dr(hero), rcr = dr(rc);
    const contentL = rcr.l + (parseFloat(getComputedStyle(rc).paddingLeft) || 0), Sm = snap(contentL - (mobile ? 22 : 36));
    const ex = bus.exit;
    let x2: number, gap: number;
    if (ex && ex.xs.length > 1) { x2 = ex.xs[ex.xs.length - 1]; gap = x2 - ex.xs[ex.xs.length - 2]; }
    else { x2 = Math.round(W * (mobile ? 0.5 : 0.66)); gap = mobile ? 6 : 8; }
    const top = hr.b, c = mobile ? 8 : 12, busY = snap(top + (mobile ? 28 : 40)), vTop = busY + c;
    // every [data-ref] gets a branch: top = pad in the gap above it, side = pad left of its row, floor = pad under it
    const targets: Target[] = [];
    for (const e of document.querySelectorAll<HTMLElement>("main [data-ref]")) {
      if (!e.getClientRects().length) continue;
      const r = dr(e), mode = e.dataset.anchor || "top";
      let ax: number, ay: number, laneY: number, dropX: number | null = null, trunkEl: HTMLElement | undefined;
      if (mode === "top") {
        const par = e.parentElement!, row = par.classList.contains("row2") ? dr(par) : r, lane = mobile ? 0 : +(e.dataset.lane || 0);
        ax = r.l + 6; ay = r.t - 14; laneY = row.t - 14 - lane * 12;
      } else if (mode === "floor") {
        ax = r.l + (mobile ? 8 : 14); ay = r.b; laneY = ay;
      } else {
        const img = e.querySelector("img"), q = img ? img.getBoundingClientRect() : e.getClientRects()[0];
        ax = r.l - 9; ay = q.top + scrollY + q.height / 2; laneY = ay;
      }
      const trunk = !mobile ? e.closest<HTMLElement>("[data-trunk]") : null;
      if (trunk) { const g = dr(trunk); laneY = g.t - 28; dropX = snap(g.l - 30); trunkEl = trunk; }
      else if (ay - laneY > 24) dropX = snap(r.l - 26);
      ax = snap(ax); ay = snap(ay); laneY = snap(laneY);
      const pts: Pt[] = [[Sm, laneY - c], [Sm + c, laneY]];
      if (dropX != null) { const c2 = Math.min(10, (ax - dropX) * 0.6); pts.push([dropX - c, laneY], [dropX, laneY + c], [dropX, ay - c2], [dropX + c2, ay], [ax, ay]); }
      else if (ay > laneY + 0.5) { const dd = ay - laneY; pts.push([ax - dd, laneY], [ax, ay]); }
      else pts.push([ax, ay]);
      const t: Target = { el: e, ref: e.dataset.ref || "", tag: e.dataset.tag || "", mode, lit: 0, end: !!e.dataset.end, k: -1, ax, ay, laneY, jY: laneY - c, pts, sJ: 0, trunk: trunkEl };
      if (t.jY > vTop + 4) targets.push(t);
    }
    targets.sort((a, b) => a.jY - b.jY);
    if (!targets.length) return;
    const endT = targets.find((t) => t.end) || targets[targets.length - 1];
    const main: Pt[] = [[x2, top], [x2, busY - c], [x2 - c, busY], [Sm + c, busY], [Sm, vTop], [Sm, endT.jY]];
    const spine = poly(main), sV = spine.cum[4], sB = spine.cum[2];
    for (const t of targets) t.sJ = sV + (t.jY - vTop);
    const ghost = offset(main.slice(0, 5).concat([[Sm, endT.jY - 64]]), gap);

    /* static drawing */
    svg.textContent = ""; pulses = []; pool = [];
    const H = Math.ceil(dr(contact).b);
    svg.setAttribute("width", String(W)); svg.setAttribute("height", String(H));
    svg.style.width = W + "px"; svg.style.height = H + "px";
    const defs = el("defs", {}, svg);
    for (const [id, col] of [["gR", RC.red], ["gG", RC.green]]) {
      const g = el("radialGradient", { id }, defs);
      el("stop", { offset: 0, "stop-color": col, "stop-opacity": 0.7 }, g);
      el("stop", { offset: 1, "stop-color": col, "stop-opacity": 0 }, g);
    }
    const gT = el("g", { fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" }, svg);
    el("path", { d: dpath(ghost), stroke: RC.ghost, "stroke-width": 1 }, gT);
    for (const t of targets) el("path", { d: dpath(t.pts), stroke: RC.br, "stroke-width": 1 }, gT);
    el("path", { d: dpath(main), stroke: RC.main, "stroke-width": 1.2 }, gT);
    const hi = el("path", { class: "hi", d: "M0 0", stroke: RC.hi, "stroke-width": 1.5, fill: "none", opacity: 0, "stroke-linecap": "round", "stroke-linejoin": "round" }, svg);
    const gD = el("g", {}, svg);
    const via = (p: Pt) => {
      el("circle", { cx: f1(p[0]), cy: f1(p[1]), r: 2.7, fill: RC.pad, stroke: RC.padE, "stroke-width": 1 }, gD);
      el("circle", { cx: f1(p[0]), cy: f1(p[1]), r: 1, fill: "#000" }, gD);
    };
    via(ghost[ghost.length - 1]);
    for (const id of ["writing", "about", "contact"]) {
      const s = document.getElementById(id);
      if (!s) continue;
      const y = dr(s).t + 28;
      if (y > vTop + 30 && y < endT.jY - 90) via([Sm - gap, y]);
    }
    const seen = new Set<number>();
    for (const t of targets) {
      const k = Math.round(t.jY);
      if (seen.has(k)) continue;
      seen.add(k);
      el("circle", { cx: Sm, cy: t.jY, r: 1.9, fill: RC.main }, gD);
    }
    const tr = targets.filter((t) => t.trunk);
    tr.slice(0, -1).forEach((t) => el("circle", { cx: t.pts[4][0], cy: t.pts[4][1], r: 1.6, fill: RC.br }, gD));
    const gL = el("g", {}, svg);
    const lab = (x: number, y: number, ref: string, tag: string, anchor?: string) => {
      const tx = el("text", { x: f1(x), y: f1(y), "text-anchor": anchor || "start", fill: RC.lab }, gL);
      tx.textContent = ref;
      if (tag) { const s = el("tspan", { fill: RC.tag }, tx); s.textContent = " " + tag; }
    };
    const pad = (x: number, y: number) => {
      const r = el("rect", { x: x - 3.5, y: y - 3.5, width: 7, height: 7, rx: 1.6, fill: RC.pad, stroke: RC.padE, "stroke-width": 1 }, gL);
      el("circle", { cx: x, cy: y, r: 1.25, fill: "#000" }, gL);
      return r;
    };
    const trunkDone = new Set<HTMLElement>();
    for (const t of targets) {
      t.glow = el("circle", { cx: t.ax, cy: t.ay, r: 12, fill: "url(#gR)", opacity: 0 }, gL);
      t.pad = pad(t.ax, t.ay);
      if (t.mode === "floor" && !mobile) pad(t.ax + snap(7 * PET_SC(false)), t.ay);
      if (t.mode === "top") lab(t.ax + 9, t.ay + 3.5, t.ref, t.tag);
      else if (t.trunk) {
        if (!trunkDone.has(t.trunk)) { trunkDone.add(t.trunk); lab(Sm - 14, t.laneY + 3.5, t.trunk.dataset.trunk || "", "", "end"); }
      } else if (!mobile) {
        const full = (t.ref + " " + t.tag).length * 6.1;
        lab(Sm - 14, t.ay + 3.5, t.ref, t.tag && Sm - 14 - full > 6 ? t.tag : "", "end");
      }
    }
    gP = el("g", {}, svg);
    G = { mobile, Sm, x2, c, busY, gap, vTop, sV, sB, spine, targets, hi };
    if (hov) { const h = hov; hov = targets.find((t) => t.el === h.el) || null; }
    paintPads(true);
  }

  /* ---------- pulses: red messages go down, green replies come back ---------- */
  function send(pts: Pt[], color: string, arrive: (() => void) | null) {
    if (!G || !gP || RM.matches) return;
    const P = poly(pts);
    if (P.len < 4) return;
    const E = pool.pop() || pulseEls(gP, 9, 1.6);
    E.g.style.display = "";
    const dd = dpath(pts);
    for (const s of E.segs) { s.setAttribute("d", dd); s.setAttribute("stroke", color); s.setAttribute("opacity", "0"); }
    E.glow.setAttribute("fill", color === RC.red ? "url(#gR)" : "url(#gG)");
    pulses.push({ P, s: 0, v: G.mobile ? 300 : 470, E, arrive, done: false });
    ticker.kick();
  }
  const sTop = (g: Geo) => { const y = scrollY + 40; return y <= g.vTop ? 0 : g.sV + (y - g.vTop); };
  function pick() {
    if (!G) return null;
    const y0 = scrollY + 70, y1 = scrollY + innerHeight - 20, v = G.targets.filter((t) => t.ay > y0 && t.ay < y1);
    return v.length ? v[(Math.random() * v.length) | 0] : null;
  }
  function toTarget(t: Target, s0: number, color: string) {
    if (!G) return;
    s0 = clamp(s0, 0, Math.max(0, t.sJ - 40));
    const pts = slice(G.spine, s0, t.sJ).concat(t.pts.slice(1));
    send(pts, color, () => {
      t.lit = 1;
      if (color === RC.red && Math.random() < 0.5) d.timeout(() => replyFrom(t), 160 + Math.random() * 380);
    });
  }
  function replyFrom(t: Target) {
    if (!G || !G.targets.includes(t)) return;
    const s1 = Math.max(0, t.sJ - (G.mobile ? 240 : 380));
    send(t.pts.slice().reverse().concat(slice(G.spine, s1, t.sJ).reverse().slice(1)), RC.green, null);
  }
  // a message that left the hero board keeps going into whatever is on screen
  bus.railFromBoard = (color) => {
    if (!G) return;
    toTarget(pick() || G.targets[0], 0, color === RC.green ? RC.green : RC.red);
  };
  d.add(() => { bus.railFromBoard = undefined; });
  const fromBus = (x: number, color: string) => {
    if (!G) return;
    toTarget(pick() || G.targets[0], G.sB + (G.x2 - G.c - x), color);
  };
  function paintPads(force?: boolean) {
    if (!G) return;
    for (const t of G.targets) {
      const k = Math.round(t.lit * 20);
      if (k === t.k && !force) continue;
      t.k = k;
      const a = k / 20, on = a > 0.15;
      t.glow?.setAttribute("opacity", String(f1(a * 0.9)));
      t.pad?.setAttribute("fill", on ? RC.red : RC.pad);
      t.pad?.setAttribute("stroke", on ? RC.red : RC.padE);
    }
  }
  function setHov(t: Target | null) {
    hov = t;
    if (!G) return;
    if (t) { G.hi.setAttribute("d", dpath(t.pts)); G.hi.setAttribute("opacity", "0.85"); t.lit = Math.max(t.lit, 0.8); lastHov = 0; }
    else G.hi.setAttribute("opacity", "0");
    paintPads();
    ticker.kick();
  }
  for (const e of document.querySelectorAll<HTMLElement>("main [data-ref]")) {
    d.on(e, "pointerenter", (ev) => { if (ev.pointerType === "mouse") setHov(G?.targets.find((t) => t.el === e) || null); });
    d.on(e, "pointerleave", () => { if (hov && hov.el === e) setHov(null); });
  }
  d.add(
    ticker.add((now, dt) => {
      if (!G) return false;
      const act = secs.some((s) => s && vis.get(s));
      if (act && now > nextSpawn && pulses.length < 6) {
        const t = pick();
        if (t) toTarget(t, sTop(G), RC.red);
        nextSpawn = now + 900 + Math.random() * 1600;
      }
      if (hov && now - lastHov > 620) { lastHov = now; toTarget(hov, sTop(G), RC.red); }
      for (const p of pulses) { p.s += p.v * dt; if (!p.done && p.s >= p.P.len) { p.done = true; p.arrive?.(); } }
      for (const p of pulses) if (p.s >= p.P.len + TAIL) { p.E.g.style.display = "none"; pool.push(p.E); }
      pulses = pulses.filter((p) => p.s < p.P.len + TAIL);
      for (const t of G.targets) t.lit *= Math.exp(-dt / 0.5);
      if (hov) hov.lit = Math.max(hov.lit, 0.8);
      for (const p of pulses) drawPulse(p.P, p.s, p.E, TAIL, 0.95);
      paintPads();
      return act || pulses.length > 0;
    }),
  );

  /* ---------- the pets: each one lives somewhere on purpose ---------- */
  const herd = new Herd(d, ticker, layer);
  const [work, writing, about, contact] = secs;
  const posts = document.getElementById("posts");
  type Walker = Agent & { dir: number; wait: number; xa: number; xb: number };
  type Roller = Agent & { xa: number; xb: number; tx: number; v: number; next: number };
  const trio = Object.assign(herd.add("transistor", lines.trio, { host: work }), { dir: -1, wait: 0, xa: 0, xb: 0 }) as Walker;
  const solder = herd.add("solder", lines.solder, { host: work });
  const inky = herd.add("inky", lines.inky, { host: work });
  const nozzle = herd.add("nozzle", lines.nozzle, { host: work });
  const klack = herd.add("relay", lines.klack, { host: work });
  const plug = herd.add("plug", lines.plug, { host: work });
  const sweep = herd.add("servo", lines.sweep, { host: work });
  const seg = herd.add("seg", lines.seg, { host: work });
  const penny = Object.assign(herd.add("coin", lines.penny, { host: work }), { xa: 0, xb: 0, tx: 0, v: 0, next: 0 }) as Roller;
  const fan = herd.add("fan", lines.fan, { host: work });
  const pistie = herd.add("piston", lines.pistie, { host: work });
  const cee = herd.add("usbc", lines.cee, { host: writing, parent: posts });
  const hertz = herd.add("crystal", lines.hertz, { host: about });
  const fuse = herd.add("fuse", lines.fuse, { host: about });
  const volt = herd.add("cap", lines.volt, { host: contact });
  const nap = herd.add("cap", lines.nap, { host: hero });
  nozzle.bubX = () => nozzle.pet.s.nx * nozzle.pet.scale;
  const setOn = (a: Agent, on: boolean) => herd.setOn(a, on);

  // the empty stretch of an also-built row, between its description and its language
  function rowGap(name: string) {
    const row = [...document.querySelectorAll<HTMLElement>("#also a")].find((a) => a.querySelector("b")?.textContent === name);
    const span = row?.querySelector("span"), i = row?.querySelector("i");
    if (!row || !span || !i) return null;
    const r = dr(row);
    return { l: textRight(span), r: dr(i).l, y: r.b - 1 };
  }
  /** Puts a pet on an element's box; hides it when the element is missing. */
  function on(a: Agent, sel: string, f: (r: ReturnType<typeof dr>) => void, show = true) {
    const e = $(sel);
    if (!e) { setOn(a, false); return; }
    f(dr(e));
    setOn(a, show);
  }
  function place() {
    if (!G) return;
    const g = G, mob = g.mobile;
    herd.rescale();
    const u = trio.pet.scale;
    // Trio walks the upper bus trace under the hero and drops its pulse in at the spine
    trio.xa = g.Sm + g.c + (mob ? 30 : 48); trio.xb = g.x2 - g.c - (mob ? 22 : 44); trio.y = g.busY - g.gap - 0.5;
    setOn(trio, trio.xb - trio.xa > 50);
    if (!(trio.x >= trio.xa && trio.x <= trio.xb)) trio.x = trio.xa + (trio.xb - trio.xa) * 0.62;
    // Solder lies on the top edge of the Stealthy photo, Inky stands under the Stealthy text
    on(solder, "[data-tag=stealthy] .ph", (ph) => { solder.x = ph.r - 16 * u; solder.y = ph.t; });
    {
      const tx = $("[data-tag=stealthy] .tx"), phE = $("[data-tag=stealthy] .ph"), last = tx?.lastElementChild;
      if (tx && phE && last) {
        const ph = dr(phE), tg = dr(last);
        inky.x = dr(tx).l + 10 * u; inky.y = ph.b;
        setOn(inky, !mob && ph.b - tg.b > 18 * u + 20);
      } else setOn(inky, false);
    }
    // Nozzle prints along the top edge of the SlidePlate screenshot
    on(nozzle, "[data-tag=slideplate] .ph", (ph) => { nozzle.x = ph.r - 12 * u; nozzle.y = ph.t; }, !mob);
    // Klack perches on the top edge of the zunder video
    on(klack, "[data-tag=zunder] .ph", (ph) => { klack.x = ph.r - (mob ? 14 : 13) * u; klack.y = ph.t; });
    // Plug and Sweep share the Zweitakt screenshot
    on(plug, "[data-tag=zweitakt] .ph", (ph) => { plug.x = ph.l + 16 * u; plug.y = ph.t; }, !mob);
    on(sweep, "[data-tag=zweitakt] .ph", (ph) => { sweep.x = ph.r - 74; sweep.y = ph.t; }, !mob);
    // Seg sits on the server terminal
    on(seg, "[data-tag=server] .ph", (ph) => { seg.x = ph.r - 13 * u; seg.y = ph.t; }, !mob);
    // Penny rolls on the hairline between the also-built label and the GitHub link
    {
      const hd = document.getElementById("alsohead"), lb = hd?.querySelector(".label"), k = hd?.querySelector("a"), also = document.getElementById("also");
      if (lb && k && also) {
        penny.xa = dr(lb).r + 44; penny.xb = dr(k).l - 44; penny.y = dr(also).t;
        setOn(penny, !mob && penny.xb - penny.xa > 80);
        if (!(penny.x >= penny.xa && penny.x <= penny.xb)) penny.x = penny.tx = penny.xa + (penny.xb - penny.xa) * 0.35;
      } else setOn(penny, false);
    }
    // Fan sits in the empty stretch of the halo row, Pistie in the porttiming row
    {
      const gh = rowGap("halo");
      setOn(fan, !mob && !!gh && gh.r - gh.l > 200);
      if (gh) { fan.x = gh.l + (gh.r - gh.l) * 0.62; fan.y = gh.y; }
      const gp = rowGap("porttiming");
      setOn(pistie, !mob && !!gp && gp.r - gp.l > 200);
      if (gp) { pistie.x = gp.l + (gp.r - gp.l) * 0.36; pistie.y = gp.y; }
    }
    // Cee lives behind the posts list and peeks over its top hairline
    if (posts) { cee.x = Math.round(posts.clientWidth * 0.72); cee.y = 0; setOn(cee, !mob); }
    else setOn(cee, false);
    // Hertz is soldered onto the about branch, its legs on the Y1 pads
    {
      const t = g.targets.find((t) => t.ref === "Y1");
      setOn(hertz, !mob && !!t);
      if (t) { hertz.x = t.ax + 3.5 * u; hertz.y = t.ay - 0.5; }
    }
    // Fuse stands at the end of the infra line in the about stack
    {
      const row = $("[data-stack=infra]"), val = row?.children[1];
      if (row && val) {
        const r = dr(row);
        fuse.x = r.r - 14 * u; fuse.y = r.b;
        setOn(fuse, !mob && fuse.x - 14 * u > textRight(val) + 16);
      } else setOn(fuse, false);
    }
    // a second Volt naps on top of the new-post pill in the hero
    on(nap, ".hero .pill", (pl) => { nap.x = pl.l + pl.w * (mob ? 0.8 : 0.84); nap.y = pl.t; });
    // Volt naps on the footer hairline
    on(volt, "#foot", (f) => { volt.x = mob ? f.r - 13 * u : f.l + f.w * 0.52; volt.y = f.t; });
    herd.drawAll();
  }
  function drop() {
    const s = trio.pet.s;
    if (s.orb < 0.9) return;
    fromBus(trio.x, s.orbCol);
    s.orbT = 0; s.flash = 1;
    d.timeout(() => { s.orbCol = s.orbCol === PC.acc ? PC.ok : PC.acc; s.orbT = 1; }, 1100);
  }
  trio.onPoke = () => { if (!RM.matches) drop(); };
  trio.update = (dt) => {
    const s = trio.pet.s;
    if (!G || s.near || s.hop > 0) { s.walkT = 0; return; }
    if (trio.wait > 0) { trio.wait -= dt; s.walkT = 0; return; }
    s.walkT = 1; s.face = trio.dir; trio.x += trio.dir * (G.mobile ? 16 : 24) * dt;
    if (trio.x <= trio.xa) { trio.x = trio.xa; trio.dir = 1; trio.wait = 1.2; drop(); }
    else if (trio.x >= trio.xb) { trio.x = trio.xb; trio.dir = -1; trio.wait = 1.6; }
    else if (Math.random() < dt * 0.05) trio.wait = 1 + Math.random() * 1.6;
  };
  penny.update = (dt, now) => {
    const s = penny.pet.s, R = (penny.pet.k.r ?? 8) * penny.pet.scale, M = herd.M;
    const mx = M ? M[0] + scrollX : 0, my = M ? M[1] + scrollY : 0;
    if (M && Math.abs(my - (penny.y - R)) < 240 && mx > penny.xa - 200 && mx < penny.xb + 200) penny.tx = clamp(mx, penny.xa, penny.xb);
    else if (now > penny.next) { penny.tx = penny.xa + Math.random() * (penny.xb - penny.xa); penny.next = now + 3500 + Math.random() * 4500; }
    const v = clamp((penny.tx - penny.x) * 2.4, -85, 85);
    if (Math.abs(penny.v) > 14 && Math.abs(v) < 4) s.wobA = 0.9;
    penny.v = v; penny.x += v * dt; s.rot += v * dt / R;
  };

  /* ---------- lifecycle ---------- */
  let bt = 0;
  const schedule = (ms = 140) => {
    d.clear(bt);
    bt = d.timeout(() => { build(); place(); ticker.kick(); }, ms);
  };
  bus.onBuilt = () => schedule(0);
  d.add(() => { bus.onBuilt = undefined; svg.textContent = ""; G = null; });
  d.on(window, "load", () => schedule(0));
  document.fonts?.ready.then(() => { if (!d.disposed) schedule(0); });
  d.observe(new ResizeObserver(() => schedule())).observe(document.body);
  const onRM = () => schedule(0);
  RM.addEventListener("change", onRM);
  d.add(() => RM.removeEventListener("change", onRM));
  schedule(0);

  return () => d.dispose();
}
