/*
 * Pixel pets: the electric cast as 8-bit sprites. Ported from the v5 mockup.
 * Every pet lives in sprite pixels around its origin = the point between its
 * feet (y up is negative). Each pet draws into a tiny low-res buffer that is
 * scaled up by a whole number, so every pixel, spark and smoke ring sits on the
 * same grid. One 16 colour palette for the whole cast, no purple in it.
 * Rules: DPR capped at 2, image smoothing off, reduced motion = still frames.
 */

type State = "idle" | "walk" | "react" | "click";
type Frames = [number, number | number[]];
export type KindDef = {
  name: string;
  ref: string;
  part: string;
  box: [number, number, number, number];
  boxFree?: [number, number, number, number];
  head: [number, number];
  top: number;
  fr: Record<State, Frames>;
  click: number;
  r?: number;
};
export type Kind =
  | "relay" | "transistor" | "coin" | "servo" | "usbc" | "crystal" | "cap" | "plug"
  | "piston" | "nozzle" | "solder" | "inky" | "fan" | "seg" | "fuse";

const PAL: Record<string, string> = {K:'#120e0d',D:'#3a3432',G:'#7b726d',L:'#bcb3aa',W:'#f5efe4',R:'#c47070',r:'#7a383d',P:'#f0a49c',
 O:'#e3893f',Y:'#f1c95a',N:'#8b5a36',g:'#6cc28a',e:'#2d6a47',B:'#5aa5de',b:'#2b5888',T:'#5dcdc0'};
export const C={acc:"#c47070",ok:"#6cc28a",ink:PAL.W,pal:PAL};
const TAU=Math.PI*2,clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v)),ease=(k:number,dt:number)=>1-Math.exp(-dt*k),R0=Math.round;
const RM=window.matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- the cast: box = [left, top, right, bottom] in sprite px, head = where the eyes look from ---------- */
// fr = frames per state: [count, fps] or [count, [durations...]]
export const KINDS: Record<Kind, KindDef> = {
 relay:     {name:'Klack', ref:'K1', part:'relay',            box:[-11,-22,11,0], head:[0,-10],top:-15,fr:{idle:[2,1.6],walk:[4,8],react:[2,7],click:[4,9]},click:1},
 transistor:{name:'Trio',  ref:'Q1', part:'TO-92 transistor', box:[-8,-26,8,0],   head:[0,-12],top:-22,fr:{idle:[2,1.5],walk:[4,8],react:[2,4],click:[3,10]},click:.6},
 coin:      {name:'Penny', ref:'BT1',part:'CR2032 coin cell', box:[-11,-23,11,0], head:[0,-9], top:-17,fr:{idle:[2,1.2],walk:[8,10],react:[2,3],click:[8,16]},click:1,r:8.5},
 servo:     {name:'Sweep', ref:'M1', part:'micro servo',      box:[-16,-26,17,0], head:[1,-6], top:-20,fr:{idle:[2,1.4],walk:[2,8],react:[2,4],click:[4,5]},click:1.6},
 usbc:      {name:'Cee',   ref:'J3', part:'USB-C plug',       box:[-9,-32,9,11],  boxFree:[-24,-28,9,0],head:[0,-12],top:-24,fr:{idle:[2,1.4],walk:[2,6],react:[2,5],click:[3,6]},click:2.4},
 crystal:   {name:'Hertz', ref:'Y1', part:'HC-49 crystal',    box:[-18,-18,18,0], head:[0,-9], top:-13,fr:{idle:[3,4],walk:[4,8],react:[2,14],click:[3,16]},click:1.4},
 cap:       {name:'Volt',  ref:'C1', part:'electrolytic cap', box:[-9,-28,13,0],  head:[-1,-10],top:-17,fr:{idle:[2,.9],walk:[4,7],react:[2,4],click:[3,8]},click:1.2},
 plug:      {name:'Plug',  ref:'SP1',part:'spark plug',       box:[-11,-35,11,0], head:[0,-17],top:-27,fr:{idle:[2,1.3],walk:[4,8],react:[2,9],click:[4,14]},click:.9},
 piston:    {name:'Pistie',ref:'PS1',part:'two-stroke piston',box:[-10,-38,14,0], head:[0,-14],top:-24,fr:{idle:[4,3],walk:[4,10],react:[4,8],click:[4,12]},click:1},
 nozzle:    {name:'Nozzle',ref:'E1', part:'3D printer hotend',box:[-34,-30,9,0],  head:[0,-10],top:-24,fr:{idle:[2,1.6],walk:[2,6],react:[2,4],click:[3,8]},click:.9},
 solder:    {name:'Solder',ref:'T1', part:'soldering iron',   box:[-16,-27,19,0], head:[3,-6], top:-10,fr:{idle:[2,1.2],walk:[2,7],react:[2,6],click:[3,8]},click:1},
 inky:      {name:'Inky',  ref:'U8', part:'e-ink screen',     box:[-10,-20,10,0], head:[0,-9], top:-15,fr:{idle:[4,.5],walk:[4,7],react:[2,1.6],click:[3,[.5,.7,.8]]},click:2},
 fan:       {name:'Fan',   ref:'F1', part:'120 mm case fan',  box:[-14,-28,14,0], head:[0,-13],top:-23,fr:{idle:[3,8],walk:[4,8],react:[3,20],click:[3,30]},click:1.4},
 seg:       {name:'Seg',   ref:'DS1',part:'seven-segment display',box:[-11,-22,11,0],head:[0,-10],top:-18,fr:{idle:[4,.8],walk:[4,6],react:[2,2],click:[3,[.35,.35,.6]]},click:1.3},
 fuse:      {name:'Fuse',  ref:'F2', part:'glass fuse',       box:[-14,-20,14,0], head:[0,-7], top:-11,fr:{idle:[4,6],walk:[4,8],react:[4,14],click:[4,[.16,2.05,.5,.5]]},click:3.2},
};

/* ---------- sprites: string rows + palette ---------- */
const S: Record<string, string[]> = {
 relay:[
 '.KKKKKKKKKKKKKK.',
 'KBTTBBBBBBBBBBbK',
 'KTBBBBBBBBBBBBbK',
 'KBBBBBBBBBBBBBbK',
 'KBBBBBBBBBBBBBbK',
 'KBBBBBBBBBBBBBbK',
 'KBBBBBBBBBBBBBbK',
 'KBBBKKKKKKKKBBbK',
 'KBBBKDDDDDDKBBbK',
 'KBBBKDDDDDDKBBbK',
 'KBBBKKKKKKKKBBbK',
 'KbbbbbbbbbbbbbbK',
 '.KKKKKKKKKKKKKK.'],
 transistor:[
 '..KKKKKKK..',
 '.KDGGDDDDK.',
 'KDGDDDDDDDK',
 'KDDDDDDDDDK',
 'KDDDDDDDDDK',
 'KDDDDDDDDDK',
 'KDDDDDDDDDK',
 'KDDDDDDDDDK',
 'KGGGGGGGGGK',
 'KDDGDGDGDDK',
 'KDDDDDDDDDK',
 '.KKKKKKKKK.'],
 servo:[
 '...KKKKKKKKKKKKKK...',
 '...KTWTTTTTTTTTbK...',
 '...KWTTTTTTTTTTbK...',
 'KKKKTTTTTTTTTTTbKKKK',
 'KTDTTTTTTTTTTTTbbDbK',
 'KKKKTTTTTTTTTTTbKKKK',
 '...KTTTTTTTTTTTbK...',
 '...KTTTTTTTTTTTbK...',
 '...KbbbbbbbbbbbbK...',
 '...KKKKKKKKKKKKKK...'],
 boss:[
 '.KKK.',
 'KGLGK',
 'KLGGK'],
 usbc:[
 '..KKKKKK..',
 '..KLWLLK..',
 '..KLDDGK..',
 '..KGGGGK..',
 'KKKKKKKKKK',
 'KWYYYYYYOK',
 'KYYYYYYYOK',
 'KYYYYYYYOK',
 'KYYYYYYYOK',
 'KYYYYYYYOK',
 'KOOOOOOOOK',
 '.KKKKKKKK.',
 '..KYYYOK..'],
 crystal:[
 '..KKKKKKKKKKKK..',
 '.KLWWLLLLLLLLGK.',
 'KWLLLLLLLLLLLLGK',
 'KLLLLLLLLLLLLLGK',
 'KLLLLLLLLLLLLLGK',
 'KLLLLLLLLLLLLLGK',
 'KLLLLLLLLLLLLGGK',
 '.KGLLLLLLLLLGGK.',
 '..KKKKKKKKKKKK..',
 '.KDGDDDDDDDDDDK.',
 '.KKKKKKKKKKKKKK.'],
 cap:[
 '.KKKKKKKKK.',
 'KLWLLLLLLGK',
 'KLLLLLLLLGK',
 'KGLLLLLLGGK',
 'KKKKKKKKKKK',
 'KgWggggeeeK',
 'KggggggeLeK',
 'KggggggeeeK',
 'KggggggeLeK',
 'KggggggeeeK',
 'KggggggeLeK',
 'KggggggeeeK',
 'KggggggeLeK',
 'KeeeeeeeeeK',
 '.KKKKKKKKK.'],
 plug:[
 '....KK....',
 '...KLLK...',
 '...KWGK...',
 '..KKKKKK..',
 '..KWWWLK..',
 '..KLLLGK..',
 '..KWWWLK..',
 '.KKLLLGKK.',
 'KWWWWWWWLK',
 'KWWWWWWWLK',
 'KWWWWWWWLK',
 'KWWWWWWWLK',
 'KWWWWWWWLK',
 'KLLLLLLLGK',
 'KKKKKKKKKK',
 'KLWLLLLLGK',
 'KLLLLLLLGK',
 'KGGGGGGGGK',
 '.KKKKKKKK.',
 '..KGDGDK..',
 '..KDGDGK..',
 '..KGDGDK..',
 '..KKKKKK..'],
 plugTip:[
 '....LL.L..',
 '....LL.L..',
 '.......L..',
 '...LLLLL..'],
 piston:[
 '..KKKKKKKK..',
 '.KLWWWLLLLK.',
 'KLWLLLLLLLGK',
 'KDDDDDDDDDDK',
 'KLLLLLLLLLGK',
 'KDDDDDDDDDDK',
 'KLWLLLLLLLGK',
 'KLLLLLLLLLGK',
 'KLLLLLLLLLGK',
 'KLLLLLLLLLGK',
 'KLLLLLLLLLGK',
 'KGLLLLLLLGGK',
 '.KKKKKKKKKK.'],
 rod:[
 '....KLGK....',
 '....KLGK....',
 '....KLGK....',
 '...KKKKKK...',
 '..KLLLLLGK..',
 '..KLKDDKGK..',
 '..KLKDDKGK..',
 '..KGGGGGGK..',
 '...KKKKKK...'],
 nozzle:[
 '.KKKKKKKKKK.',
 '.KWLLLLLLGK.',
 '.KKKKKKKKKK.',
 '.KWLLLLLLGK.',
 '.KKKKKKKKKK.',
 '.KWLLLLLLGK.',
 '.KKKKKKKKKK.',
 '....KLGK....',
 'KKKKKKKKKKKK',
 'KRPPRRRRRRrK',
 'KPRRRRRRRRrK',
 'KRRRRRRRRRrK',
 'KRRRRRRRRRrK',
 'KRRRRRRRRRrK',
 'KrrrrrrrrrrK',
 '.KKKKKKKKKK.',
 '...KYYYOK...',
 '....KYOK....',
 '.....KK.....'],
 solder:[
 '............KKKKKKKKKKKKK.',
 '...........KOWOOOOOOOKDKDK',
 '.KKKKKKKKKKKOOOOOOOOOKDKDK',
 'KTTLWWWWWWLKOOOOOOOOOKDKDK',
 'KTTGGGGGGGGKOOOOOOOOOKDKDK',
 '.KKKKKKKKKKKOOOOOOOOOKDKDK',
 '...........KNNNNNNNNNKDKDK',
 '............KKKKKKKKKKKKK.',
 '..............KG.....GK...'],
 inky:[
 '.KKKKKKKKKKKKKK.',
 'KDYDDDDDDDDDDYDK',
 'KDKKKKKKKKKKKKDK',
 'KDKWWWWWWWWWWKDK',
 'KDKWWWWWWWWWWKDK',
 'KDKWWWWWWWWWWKDK',
 'KDKWWWWWWWWWWKDK',
 'KDKWWWWWWWWWWKDK',
 'KDKWWWWWWWWWWKDK',
 'KDKWWWWWWWWWWKDK',
 'KDKKKKKKKKKKKKDK',
 'KDYDDDRDDGGDDYDK',
 '.KKKKKKKKKKKKKK.'],
 seg:[
 '.KKKKKKKKKKKKKKKK.',
 'KDGGDDDDDDDDDDDDDK',
 'KDKKKKKKKKKKKKKKDK',
 'KDKKKKKKKKKKKKKKDK',
 'KDKKKKKKKKKKKKKKDK',
 'KDKKKKKKKKKKKKKKDK',
 'KDKKKKKKKKKKKKKKDK',
 'KDKKKKKKKKKKKKKKDK',
 'KDKKKKKKKKKKKKKKDK',
 'KDKKKKKKKKKKKKKKDK',
 'KDKKKKKKKKKKKKKKDK',
 'KDKKKKKKKKKKKKKKDK',
 'KDKKKKKKKKKKKKKKDK',
 'KDDDDDDDDDDDDDDDDK',
 '.KKKKKKKKKKKKKKKK.'],
 fuse:[
 '.KKK..............KKK.',
 'KLWLKKKKKKKKKKKKKKLWLK',
 'KWLGKTWWTTTTTTTTTKWLGK',
 'KLLGKWTTTTTTTTTTTKLLGK',
 'KLLGKTTTTTTTTTTTTKLLGK',
 'KLLGKTTTTTTTTTTTTKLLGK',
 'KLLGKTTTTTTTTTTTTKLLGK',
 'KLLGKTTTTTTTTTTTTKLLGK',
 'KGGGKKKKKKKKKKKKKKGGGK',
 '.KKK..............KKK.'],
};
// e-ink faces for Inky, 10 x 7 on the paper
const FACE: Record<string, string[]> = {
 smile:['..........','..KK..KK..','..KK..KK..','..........','.K......K.','..KKKKKK..','..........'],
 blink:['..........','..........','..KK..KK..','..........','.K......K.','..KKKKKK..','..........'],
 left: ['..........','.KK..KK...','.KK..KK...','..........','..........','..KKK.....','..........'],
 right:['..........','...KK..KK.','...KK..KK.','..........','..........','.....KKK..','..........'],
 hi:   ['..........','.K.K.K..K.','.K.K....K.','.KKK.K..K.','.K.K.K....','.K.K.K..K.','..........'],
 happy:['..........','..K....K..','.K.K..K.K.','..........','..K....K..','...KKKK...','..........'],
 oh:   ['..........','.KK....KK.','.KK....KK.','..........','....KK....','....KK....','..........'],
 love: ['..........','.R.R..R.R.','.RRR..RRR.','..R....R..','..........','...KKKK...','..........'],
 wink: ['..........','..KK......','..KK..KKK.','..........','.K......K.','..KKKKKK..','..........'],
 walk: ['..........','...KK..KK.','...KK..KK.','..........','..........','....KKK...','..........'],
 // reading: eyes down on the book, scanning a line left then right
 readL:['..........','..........','..........','.KK..KK...','.KK..KK...','..........','...KK.....'],
 readR:['..........','..........','..........','...KK..KK.','...KK..KK.','..........','.....KK...'],
};
// a small open book any pet can hold in front of its feet, 13 x 6
const BOOK=['.KKKKK.KKKKK.','KWWWWWKWWWWWK','KWLLLWKWLLLWK','KWWWWWKWWWWWK','KWLLWWKWLLWWK','.KKKKKKKKKKK.'];
// particles, small to big or big to small by age
const STAMP: Record<string, string[][]> = {
 spark:[['.Y.','YWY','.Y.'],['.O.','OYO','.O.'],['Y'],['O']],
 star:[['W'],['Y'],['O']],
 heart:[['.R.R.','RPRRR','RRRRR','.RRR.','..R..'],['R.R','RRR','.R.'],['R']],
 ring:[['.B.','B.B','.B.'],['.BBB.','B...B','B...B','.BBB.'],['.TTT.','T...T','T...T','.TTT.'],['..LLL..','.L...L.','L.....L','.L...L.','..LLL..']],
 smoke:[['LL','LL'],['L'],['G'],['G']],
 dust:[['L'],['G']],
 z:[['LLLL','..L.','.L..','LLLL'],['LLL','.L.','LLL']],
 bit:[['g']],
 wind:[['LLL'],['LL'],['G']],
};
const BLADES=['W','L','L','L','G','K','K'];

/* ---------- sprite cache + a tiny pixel painter ---------- */
type Sprite = { cv: HTMLCanvasElement; w: number; h: number };
const spriteCache = new WeakMap<string[], { c?: Sprite; f?: Sprite }>();
function sprite(rows: string[], flip?: boolean): Sprite {
  let entry = spriteCache.get(rows);
  if (!entry) spriteCache.set(rows, (entry = {}));
  const key = flip ? "f" : "c";
  const hit = entry[key];
  if (hit) return hit;
  const h = rows.length, w = Math.max(...rows.map((r) => r.length)), cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const c = cv.getContext("2d")!;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = rows[y][flip ? w - 1 - x : x];
    if (ch && PAL[ch]) { c.fillStyle = PAL[ch]; c.fillRect(x, y, 1, 1); }
  }
  return (entry[key] = { cv, w, h });
}
type Pt = [number, number];
class PX {
  c: CanvasRenderingContext2D; ox = 0; oy = 0;
  constructor(c: CanvasRenderingContext2D) { this.c = c; }
  px(x: number, y: number, k?: string) { if (!k || !PAL[k]) return; this.c.fillStyle = PAL[k]; this.c.fillRect(this.ox + R0(x), this.oy + R0(y), 1, 1); }
  rect(x: number, y: number, w: number, h: number, k: string) { if (!PAL[k]) return; this.c.fillStyle = PAL[k]; this.c.fillRect(this.ox + R0(x), this.oy + R0(y), w, h); }
  spr(rows: string[], x: number, y: number, flip?: boolean) { this.c.drawImage(sprite(rows, flip).cv, this.ox + R0(x), this.oy + R0(y)); }
  grid(rows: string[], x: number, y: number, map?: Record<string, string> | null, flip?: boolean) {
    x = R0(x); y = R0(y);
    for (let j = 0; j < rows.length; j++) { const r = rows[j], n = r.length;
      for (let i = 0; i < n; i++) { let ch = r[flip ? n - 1 - i : i]; if (ch === ".") continue; if (map && map[ch]) ch = map[ch]; this.px(x + i, y + j, ch); } }
  }
  line(x0: number, y0: number, x1: number, y1: number, k: string) {
    x0 = R0(x0); y0 = R0(y0); x1 = R0(x1); y1 = R0(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
    for (let i = 0; i < 64; i++) { this.px(x0, y0, k); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  // a fat line with a 1px dark outline: collect the core, then ring it
  bar(lines: Pt[][], fill: string, edge = "K") {
    const core = new Map<string, Pt>(), k = (x: number, y: number) => x + "," + y;
    for (const pts of lines) for (let i = 1; i < pts.length; i++) {
      let [x0, y0] = pts[i - 1].map(R0); const [x1, y1] = pts[i].map(R0);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
      for (let n = 0; n < 64; n++) { core.set(k(x0, y0), [x0, y0]); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
    }
    for (const [x, y] of core.values()) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!core.has(k(x + i, y + j))) this.px(x + i, y + j, edge);
    for (const [x, y] of core.values()) this.px(x, y, fill);
  }
}
type EyeMode = "open" | "shut" | "happy" | "x" | "wide";
// eyes: 2x2 dark with a highlight (light:true = white eye with a pupil, for dark bodies)
function eyes(g: PX, s: PetState, pts: Pt[], o: { fixed?: boolean; mode?: EyeMode | string; light?: boolean } = {}) {
  const lx = o.fixed ? 0 : Math.abs(s.look[0]) > 0.45 ? Math.sign(s.look[0]) : 0, ly = o.fixed ? 0 : s.look[1] < -0.55 ? -1 : 0;
  const shut = o.mode === "shut" || s.blink > 0.3 || (s.shut || 0) > 0.5, mode = shut ? "shut" : o.mode || "open";
  for (const [x0, y0] of pts) { const x = x0 + lx, y = y0 + ly;
    if (mode === "shut") { g.rect(x0, y0 + 1, 2, 1, "K"); continue; }
    if (mode === "happy") { g.rect(x0, y0, 2, 1, "K"); g.px(x0 - 1, y0 + 1, "K"); g.px(x0 + 2, y0 + 1, "K"); continue; }
    if (mode === "x") { g.px(x0 - 1, y0 - 1, "K"); g.px(x0 + 1, y0 - 1, "K"); g.px(x0, y0, "K"); g.px(x0 - 1, y0 + 1, "K"); g.px(x0 + 1, y0 + 1, "K"); continue; }
    const tall = mode === "wide" ? 1 : 0;
    if (o.light) { g.rect(x, y - tall, 2, 2 + tall, "W"); g.px(x + (lx < 0 ? 0 : 1), y + 1, "K"); if (tall) g.px(x + (lx < 0 ? 0 : 1), y, "K"); }
    else { g.rect(x, y - tall, 2, 2 + tall, "K"); g.px(x, y - tall, "W"); }
  }
}
const cheeks = (g: PX, a: number, b: number, y: number) => { g.px(a, y, "P"); g.px(b, y, "P"); };

type DrawFn = (g: PX, s: PetState, st: State, f: number, pet: Pet) => void;
type StepFn = (p: Pet, s: PetState, dt: number) => void;

/* ---------- drawing per kind: (painter, state, st = idle|walk|react|click, f = frame, pet) ---------- */
const DRAW: Record<Kind, DrawFn> = {
 // K1: a blue relay. The armature is its jaw, the contacts flash when it clacks shut.
 relay(g,s,st,f){
  const lift=st==='walk'?f%2:0,bob=st==='idle'&&f===1?1:0,top=-15-lift+bob;
  [-6,-3,1,4].forEach((x,i)=>{const short=st==='walk'&&((f===1&&i<2)||(f===3&&i>1));
   for(let y=top+13;y<=(short?-2:-1);y++){g.px(x,y,'K');g.px(x+1,y,'G')}});
  g.spr(S.relay,-8,top);
  let shut=s.cl>0;if(st==='react')shut=f===1;if(st==='click')shut=f%2===0;
  if(shut){g.rect(-3,top+9,5,1,'L');g.px(2,top+9,'Y');g.px(2,top+8,'W')}
  else{g.rect(-3,top+9,3,1,'L');g.rect(0,top+8,2,1,'L');g.px(2,top+9,'G')}
  g.px(4,top+2,s.led>.3||st==='react'||st==='click'?'R':'r');
  eyes(g,s,[[-4,top+4],[2,top+4]],{mode:st==='react'||st==='click'?'wide':'open'});
  if(st==='react')cheeks(g,-5,4,top+6);
 },
 // Q1: a TO-92 transistor on three legs, balancing a pulse on its head.
 transistor(g,s,st,f){
  const walking=st==='walk',bob=walking?-(f%2):st==='idle'&&f===1?1:0,face=s.face<0;
  const L=[[-3,0,0],[0,0,0],[3,0,0]];
  if(walking){const T=[[[1,1],[0,0],[-1,0]],[[0,0],[1,1],[0,0]],[[-1,0],[0,0],[1,1]],[[0,0],[-1,0],[0,0]]][f];T.forEach((o,i)=>{L[i][1]=o[0]*(face?-1:1);L[i][2]=o[1]})}
  for(const[hx,dx,lift]of L){const fx=hx+dx+(hx<0?-1:hx>0?1:0);g.line(hx,-5+bob,fx,-1-lift,'L');g.px(fx+(face?-1:1),-1-lift,'G')}
  const top=-17+bob;g.spr(S.transistor,-5,top,face);
  eyes(g,s,[[-3,top+4],[2,top+4]],{light:true,mode:st==='react'?'wide':'open'});
  // the pulse it carries
  const o=s.orb,col=s.orbCol===C.ok?'g':'R',dk=s.orbCol===C.ok?'e':'r',cy=top-4;
  if(st==='click'){const ring=[[0,-3],[2,-2],[3,0],[2,2],[0,3],[-2,2],[-3,0],[-2,-2]];for(let i=0;i<8;i++)if((i+f*3)%8<3)g.px(ring[i][0],cy+ring[i][1],'Y')}
  if(o>.85){g.grid(['.c.','cWc','.c.'],-1,cy-1,{c:col});for(const[x,y]of[[-1,-1],[1,-1],[-1,1],[1,1]])g.px(x,cy+y,dk);
   if(s.flash>.3||st==='react')for(const[x,y]of[[0,-2],[2,0],[0,2],[-2,0]])g.px(x,cy+y,col)}
  else if(o>.45)g.grid(['.c.','ccc','.c.'],-1,cy-1,{c:col});
  else if(o>.08)g.px(0,cy,col);
 },
 // BT1: a CR2032 coin cell. Rolls, so its + mark goes round; its face stays upright.
 coin(g,s,st,f,pet){
  const wob=R0(s.wob*1.4),cx=wob,cy=-9,a=pet.force&&st!=='idle'&&st!=='react'?f*TAU/8:s.rot;
  g.spr(DISC.coin,cx-8,cy-8);
  // two notches in the rim go round as it rolls
  const q=R0(a/(TAU/8))*(TAU/8);for(const o of[0,Math.PI]){const x=cx+R0(Math.sin(q+o)*6.9),y=cy-R0(Math.cos(q+o)*6.9);g.px(x,y,'K');g.px(x+(Math.abs(Math.cos(q))>.5?1:0),y+(Math.abs(Math.cos(q))>.5?0:1),'K')}
  const bob=st==='idle'&&f===1?1:0;
  eyes(g,s,[[cx-3,cy-3+bob],[cx+2,cy-3+bob]],{mode:st==='click'?'happy':st==='react'?'wide':'open'});
  g.px(cx,cy+1+bob,'K');if(st==='react'){g.px(cx-1,cy+1+bob,'K');g.px(cx+1,cy+1+bob,'K')}
  if(st!=='idle')cheeks(g,cx-5,cx+5,cy-0+bob);
 },
 // M1: a micro servo. Its horn points at whatever it finds interesting.
 servo(g,s,st,f){
  const bob=(st==='walk'&&f===1)||(st==='idle'&&f===1)?1:0,top=-10+bob;
  // the three wires: brown, red, orange, running off to the right
  ['N','R','O'].forEach((k,i)=>{const y=top+5+i,x0=7,x1=9+i+(st==='walk'?f:0);g.rect(x0,y,x1-x0+1,1,k);g.line(x1,y,x1+3-i,-1,k);g.px(x1+4-i,-1,k)});
  g.spr(S.servo,-10,top);
  let ang=clamp(s.arm,-1.3,1.3);if(st==='click')ang=[-1.25,-.4,.45,1.25][f];
  const q=R0(ang/(Math.PI/12))*(Math.PI/12),pv:Pt=[-4,top-2],end:Pt=[pv[0]+Math.sin(q)*8,pv[1]-Math.cos(q)*8];
  const side:Pt=Math.abs(Math.sin(q))>.7?[0,1]:[1,0];g.bar([[pv,end],[[pv[0]+side[0],pv[1]+side[1]],[end[0]+side[0],end[1]+side[1]]]],'W');g.px(end[0],end[1],'L');
  g.spr(S.boss,-6,top-3);g.px(-4,top-2,'D');
  eyes(g,s,[[-1,top+5],[3,top+5]],{mode:st==='react'?'wide':'open'});
  if(st==='react'||st==='click')cheeks(g,-2,5,top+7);
 },
 // J3: a USB-C plug on a long cable. Shy: peeks, ducks, flicks a tongue.
 usbc(g,s,st,f,pet){
  const free=pet.mode==='free';
  let rise=s.rise;if(st==='click')rise=1;if(pet.force){rise=st==='walk'?.5+(f?.15:0):st==='react'?.18:st==='idle'?.6:1}
  const hb=free?-1-R0(rise*10):-R0(rise*16),sw=R0(Math.sin(s.t*1.25+pet.seed)*1.4*(1-s.alert*.7)),top=hb-13;
  // cable: four px wide, leaning with the sway
  const cabTop=hb,cabBot=free?-1:11;
  for(let y=cabTop;y<cabBot;y++){const k=(cabBot-y)/(cabBot-cabTop+1),x=-2+R0(sw*k);g.px(x,y,'K');g.px(x+1,y,'W');g.px(x+2,y,'L');g.px(x+3,y,'K')}
  if(free){g.rect(-22,-4,20,1,'K');g.rect(-22,-3,20,1,'W');g.rect(-22,-2,20,1,'L');g.rect(-22,-1,20,1,'K')}
  const hx=-5+sw;g.spr(S.usbc,hx,top);
  const tg=st==='click'?(f===1?1:0):s.tongue;
  if(tg>.3){g.rect(hx+4,top-2,2,2,'R');g.px(hx+3,top-3,'R');g.px(hx+6,top-3,'R')}
  const shy=st==='react';
  eyes(g,s,[[hx+2,top+6],[hx+6,top+6]],{mode:st==='click'?'happy':shy?'happy':'open'});
  if(shy||st==='click')cheeks(g,hx+1,hx+8,top+8);
 },
 // Y1: an HC-49 crystal. Hums at its frequency and vibrates when excited.
 crystal(g,s,st,f){
  const hot=st==='react'||st==='click'||s.vib>.6,jx=hot&&f%2?1:0,top=-13;
  g.px(-4,-2,'L');g.px(-4,-1,'L');g.px(3,-2,'L');g.px(3,-1,'L');
  // waves: little arcs out of both sides
  const lit=(k:number)=>st==='idle'?(k+3-f)%3!==0:st==='walk'?k===f%3:true;
  for(let k=0;k<3;k++){if(!lit(k))continue;const d=10+k*2+(hot?(f%2):0),col=k===0?'Y':k===1?'O':'N';
   for(const sd of[-1,1]){const x=sd>0?d-1:-d;g.px(x,-9,col);g.px(x,-8,col);g.px(x-sd,-10,col);g.px(x-sd,-7,col)}}
  g.spr(S.crystal,-8+jx,top);
  eyes(g,s,[[-3+jx,top+3],[1+jx,top+3]],{mode:st==='click'?'happy':hot?'wide':'open'});
  if(hot){g.px(-1+jx,top+6,'K');g.px(0+jx,top+6,'K')}
  if(st!=='idle')cheeks(g,-5+jx,4+jx,top+5);
 },
 // C1: an electrolytic capacitor. Naps until someone comes close, then its vent lights up.
 cap(g,s,st,f){
  const asleep=st==='idle'&&s.sleep>.5,breath=asleep&&f===1?1:0,hop=st==='walk'?f%2:0,top=-17+breath-hop;
  const legL=st==='walk'&&f===1,legR=st==='walk'&&f===3;
  g.px(-2,-2-hop,'L');if(!legL)g.px(-2,-1,'L');g.px(2,-2-hop,'L');if(!legR)g.px(2,-1,'L');
  g.spr(S.cap,-5,top);
  const awake=!asleep,vc=awake?'Y':'G';g.px(0,top+1,vc);g.px(-1,top+2,vc);g.px(0,top+2,vc);g.px(1,top+2,vc);
  if(awake&&(st==='react'||st==='click')){g.px(-3,top-2,'Y');g.px(3,top-3,'Y');if(f%2)g.px(0,top-3,'W')}
  eyes(g,s,[[-4,top+7],[0,top+7]],{mode:asleep?'shut':st==='click'?'wide':st==='react'?'wide':'open',fixed:true});
  if(asleep){g.px(-2,top+10,'e')}else{g.px(-2,top+10,'K');g.px(-1,top+10,'K')}
 },
 // SP1: a spark plug. Sparks across its gap when poked, hops like a piston is behind it.
 plug(g,s,st,f){
  const up=st==='walk'?[0,2,3,1][f]:st==='click'?[0,1,0,1][f]:0,bob=st==='idle'&&f===1?1:0,top=-27-up+bob;
  g.spr(S.plugTip,-5,-4-up);
  g.spr(S.plug,-5,top);
  const sp=st==='click'||(st==='react'&&f===1)||s.zap>0;
  if(sp){g.px(-1,-3-up+1,'W');g.px(0,-3-up+1,'Y');if(st==='click'){g.px(-2,-2,'Y');g.px(1,-4,'B')}}
  eyes(g,s,[[-3,top+9],[1,top+9]],{mode:st==='click'?(f%2?'happy':'wide'):st==='react'?'wide':'open'});
  if(st==='react'||st==='click'){g.px(-1,top+12,'K');g.px(0,top+12,'K');cheeks(g,-4,3,top+11)}
 },
 // PS1: a two-stroke piston. Pumps on its con rod and puffs blue smoke rings.
 piston(g,s,st,f){
  const off=(st==='idle'?[0,1,2,1]:[0,1,3,1])[f%4],jump=st==='click'?[0,2,4,2][f]:0;
  g.spr(S.rod,-6,-9);
  const top=-22+off-jump;g.spr(S.piston,-6,top);
  eyes(g,s,[[-3,top+7],[1,top+7]],{mode:st==='click'?'happy':st==='react'?'wide':'open'});
  if(st==='react'||st==='click'){g.px(-1,top+10,'K');g.px(0,top+10,'K');cheeks(g,-4,3,top+9)}
  else g.px(-1,top+10,'K');
 },
 // E1: a 3D printer hotend. Prints a short filament line along its edge, then eats it.
 nozzle(g,s,st,f){
  const nx=R0(s.nx),bob=(st==='idle'&&f===1)||(st==='walk'&&f===1)?1:0,top=-21-bob-(st==='click'?[0,2,1][f]:0);
  for(let i=0;i<s.trail.length;i++)if(s.trail[i]){const x=-i;g.px(x,-1,'g');if(i%3===0)g.px(x,-1,'e')}
  // filament feeding in from the top
  const fl=top-6;for(let y=fl;y<top;y++){g.px(nx-1,y,(y+R0(s.feed))%3===0?'e':'g');g.px(nx,y,'e')}
  g.spr(S.nozzle,nx-6,top);
  if(s.mode==='print'&&st==='walk')g.px(nx-1,-2,'g');
  const eat=s.mode==='eat',mo=eat&&f===0;
  eyes(g,s,[[nx-3,top+11],[nx+1,top+11]],{mode:st==='click'?'happy':st==='react'?'wide':'open'});
  if(mo){g.rect(nx-1,top+13,2,2,'K');g.px(nx-1,top+14,'r')}else if(eat||st==='react'){g.rect(nx-1,top+13,2,1,'K')}
  if(st==='react'||st==='click')cheeks(g,nx-4,nx+3,top+13);
 },
 // T1: a soldering iron. Its tip heats up when you come close, smoke curls off it.
 solder(g,s,st,f){
  const bob=(st==='walk'&&f===1)?1:0,top=-9-bob;
  // the cord out of the back
  const cw=st==='idle'&&f===1?1:0;for(const[x,y]of[[13,-4],[14,-3],[14+cw,-2],[15+cw,-1],[16+cw,-1],[17+cw,-1],[18,-1]])g.px(x,y,'D');
  g.spr(S.solder,-13,top);
  const h=st==='click'?1:st==='react'?Math.max(.75,s.heat):s.heat,tip=h>.85?'Y':h>.6?'O':h>.4?'R':h>.22?'r':'G';
  g.rect(-12,top+3,2,2,tip);if(h>.6){g.px(-9,top+3,'O');g.px(-10,top+4,'R')}else if(h>.4)g.px(-10,top+3,'r');
  if(h>.85&&(f%2||st!=='click')){g.px(-14,top+3,'r');g.px(-14,top+4,'r')}
  eyes(g,s,[[1,top+2],[5,top+2]],{mode:st==='click'?'wide':st==='react'?'wide':'open'});
  if(st==='react'||st==='click'){g.rect(3,top+5,2,1,'K');cheeks(g,0,7,top+4)}
 },
 // U8: an e-ink badge like the one on Stealthy. Draws a new face on itself every few seconds.
 inky(g,s,st,f,pet){
  const step=st==='walk'?f%2:0,top=-15-step;
  const legs=[[-5,0],[3,0]];legs.forEach(([x],i)=>{const lift=st==='walk'&&((f===1&&i===0)||(f===3&&i===1));
   g.px(x,-2-step,'K');g.px(x+1,-2-step,'G');if(!lift){g.px(x,-1,'K');g.px(x+1,-1,'G')}});
  g.spr(S.inky,-8,top);
  let face=st==='walk'?'walk':st==='react'?['hi','happy'][f]:st==='click'?['oh','love','wink'][f]:['smile','left','smile','right'][f];
  if(pet&&pet.read&&st==='idle')face=s.look[0]<0?'readL':'readR';
  if(st==='idle'&&s.blink>.3)face='blink';
  if(s.ink>0){g.rect(-5,top+3,10,7,'K');g.grid(FACE[face],-5,top+3,{K:'W',R:'W'})}
  else g.grid(FACE[face],-5,top+3);
 },
 // F1: a case fan. Spins faster the closer you get, its RGB ring runs round.
 fan(g,s,st,f,pet){
  const step=st==='walk'?f%2:0,cy=-13-step,ph=pet.force?f%3:R0(s.spin*3)%3;
  g.px(-8,-2-step,'K');g.px(-7,-2-step,'G');g.px(6,-2-step,'K');g.px(7,-2-step,'G');
  if(!(st==='walk'&&f===1)){g.px(-8,-1,'K');g.px(-7,-1,'G')}if(!(st==='walk'&&f===3)){g.px(6,-1,'K');g.px(7,-1,'G')}
  g.spr(FANF[ph],-10,cy-10);
  // rgb ring, the colours run round it
  const cols=['R','O','Y','g','T','B'],sp=st==='idle'?1.5:4.5;
  for(const[x,y,a]of RING){const i=((Math.floor(a/TAU*12+s.t*sp))%6+6)%6;g.px(x,cy+y,cols[i])}
  g.spr(DISC.hub,-4,cy-4);
  eyes(g,s,[[-3,cy-1],[2,cy-1]],{light:true,fixed:true,mode:st==='click'?'happy':st==='react'?'wide':'open'});
  if(st==='react'||st==='click')g.px(0,cy+2,'W');
 },
 // DS1: a two digit seven-segment display. Its mood is whatever it is showing.
 seg(g,_s,st,f){
  const step=st==='walk'?f%2:0,top=-18-step;
  [-6,-3,2,5].forEach((x,i)=>{const lift=st==='walk'&&((f===1&&i%2===0)||(f===3&&i%2===1));for(let y=top+15;y<=(lift?-2:-1);y++)g.px(x,y,'L')});
  g.spr(S.seg,-9,top);
  let txt='';if(st==='react')txt=['Hi','Hi.'][f];else if(st==='click')txt=['°°','oo','°°'][f];else if(st==='idle')txt=['30','30.','UP','UP.'][f];
  if(st==='walk'){const chase=[['a','a'],['','bc'],['d','d'],['ef','']][f];digit(g,-6,top+3,'',chase[0]);digit(g,1,top+3,'',chase[1])}
  else{const cs=txt.replace('.','').split(''),dp=txt.endsWith('.');digit(g,-6,top+3,cs[0]);digit(g,1,top+3,cs[1]);if(dp)g.px(6,top+11,'R');else g.px(6,top+11,'D')}
 },
 // F2: a glass fuse. Pops on click, sulks, then mends its own wire.
 fuse(g,s,st,f){
  const step=st==='walk'?f%2:0,top=-11-step;
  for(const[x,i]of[[-10,0],[8,1]]){const lift=st==='walk'&&f===(i?3:1);for(let y=top+10;y<=(lift?-2:-1);y++){g.px(x,y,i?'G':'K');g.px(x+1,y,i?'K':'G')}}
  g.spr(S.fuse,-11,top);
  let broke=0,smudge=0,mode='open';
  if(st==='click'){broke=[4,4,2,0][f];smudge=[2,2,1,0][f];mode=['wide','x','shut','happy'][f]}
  // the wire, current running along it
  const wy=top+6;for(let x=-6;x<=5;x++){const gap=broke&&x>=-broke/2-1&&x<=broke/2;if(gap)continue;
   const run=st==='idle'||st==='react'?((x+6)-f*3+24)%12<2:false;g.px(x,wy,run?'W':'Y')}
  if(broke){g.px(R0(-broke/2-2),wy,'O');g.px(R0(broke/2+1),wy,'O');g.px(R0(-broke/2-2),wy-1,'O')}
  if(smudge){for(const[x,y]of[[-2,-1],[0,-1],[-1,0],[1,0],[-3,1],[2,1]].slice(0,smudge*3))g.px(x,wy+y,'D')}
  eyes(g,s,[[-3,top+3],[1,top+3]],{mode:st==='react'?'wide':mode,fixed:mode==='x'});
  if(st==='click'&&f===1){g.px(4,top+2,'B');g.px(4,top+3,'B')}
 },
};

// seven segments in a 5x9 cell: a b c d e f g
const SEGS: Record<string, string> = {0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg',
 H:'bcefg',i:'c',U:'bcdef',P:'abefg',o:'cdeg','°':'abfg','-':'g',' ':''};
const SEG_PX: Record<string, Pt[]> = {a:[[1,0],[2,0],[3,0]],b:[[4,1],[4,2],[4,3]],c:[[4,5],[4,6],[4,7]],d:[[1,8],[2,8],[3,8]],e:[[0,5],[0,6],[0,7]],f:[[0,1],[0,2],[0,3]],g:[[1,4],[2,4],[3,4]]};
function digit(g: PX, x: number, y: number, ch: string, lit?: string) {
  const on = lit != null ? lit : SEGS[ch] || "";
  for (const k in SEG_PX) { const c = on.includes(k) ? "R" : "D"; for (const [i, j] of SEG_PX[k]) g.px(x + i, y + j, c); }
  for (const k of on) if (SEG_PX[k]) { const [i, j] = SEG_PX[k][1]; g.px(x + i, y + j, "P"); }
}

/* ---------- procedural sprites: discs and fan frames ---------- */
function disc(d:number,paint:(dx:number,dy:number,r:number)=>string){const rows:string[]=[],c=(d-1)/2,rr=d/2+.05;
 for(let y=0;y<d;y++){let row='';for(let x=0;x<d;x++){const dx=x-c,dy=y-c,inside=(a:number,b:number)=>Math.hypot(a-c,b-c)<=rr;
  if(!inside(x,y)){row+='.';continue}
  if(!inside(x+1,y)||!inside(x-1,y)||!inside(x,y+1)||!inside(x,y-1)){row+='K';continue}
  row+=paint(dx,dy,Math.hypot(dx,dy))}rows.push(row)}return rows}
const DISC={
 coin:disc(17,(dx,dy,r)=>r>6.2?(dx+dy<-5?'W':dx+dy>4?'D':'G'):r>5.6?'K':dx+dy>6?'G':dx+dy<-6?'W':'L'),
 hub:disc(9,(dx,dy)=>dx+dy>3?'r':dx+dy<-3?'P':'R'),
};
const RING:[number,number,number][]=[];const FANF:string[][]=[];
(()=>{const N=21,c=10,base:string[]=[];
 for(let y=0;y<N;y++){let row='';for(let x=0;x<N;x++){const ex=Math.abs(x-c),ey=Math.abs(y-c),corner=ex===10&&ey===10;
  if(corner){row+='.';continue}
  if(ex===10||ey===10||(ex===9&&ey===9)){row+=ex===10&&ey===10?'.':'K';continue}
  if((ex===8&&ey===8))row+='K';else if(ex===8&&ey===7||ex===7&&ey===8)row+='G';else row+=x+y<12?'G':'D'}base.push(row)}
 base[0]='.'+base[0].slice(1,-1)+'.';base[N-1]='.'+base[N-1].slice(1,-1)+'.';
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const r=Math.hypot(x-c,y-c);if(r>8.3&&r<=9.25)RING.push([x-c,y-c,(Math.atan2(y-c,x-c)+TAU)%TAU])}
 for(let fr=0;fr<3;fr++){const rows:string[]=[];
  for(let y=0;y<N;y++){let row='';for(let x=0;x<N;x++){const dx=x-c,dy=y-c,r=Math.hypot(dx,dy);
   if(r<=8.3&&r>4.2){const a=(Math.atan2(dy,dx)+TAU)%TAU,u=((a/TAU*7+fr/3+(r-4.2)*.1)%1+1)%1;row+=BLADES[Math.min(6,Math.floor(u*7))]}
   else if(r<=8.3)row+='K';else row+=base[y][x]==='.'?'.':(r<=9.25?'K':base[y][x])}rows.push(row)}
  FANF.push(rows)}
})();

/* ---------- behaviour per kind ---------- */
const STEP: Record<Kind, StepFn> = {
 relay(p,s,dt){if(s.t>s.nextClack){s.cl=.12;s.led=1;s.nextClack=s.t+2.6+Math.random()*4.2;p.burst('star',4,-2,2,{spread:14,up:16})}s.cl-=dt;s.led*=Math.exp(-dt*2.6)},
 transistor(_p,s,dt){s.walk+=(s.walkT-s.walk)*ease(6,dt);s.orb+=(s.orbT-s.orb)*ease(s.orbT>s.orb?1.1:16,dt);s.flash*=Math.exp(-dt*4)},
 coin(_p,s,dt){s.wobA*=Math.exp(-dt*2.2);s.wob=Math.sin(s.t*13)*s.wobA;s.rot+=s.spin*dt;s.spin*=Math.exp(-dt*2);
  const v=Math.abs(s.rot-s.lastRot)/Math.max(dt,1e-3);s.lastRot=s.rot;s.roll+=((v>.8?1:0)-s.roll)*ease(8,dt);s.walk=s.roll},
 servo(p,s,dt){
  if(p.pointer&&s.aim!=null)s.armT=clamp(s.aim,-1.3,1.3);else s.armT=Math.sin(s.t*.8+p.seed)*.85;
  s.arm+=(s.armT-s.arm)*ease(7,dt);
 },
 usbc(p,s,dt){
  s.riseT=s.alert>.45?.12:.62+.18*Math.sin(s.t*.45+p.seed);
  s.rise+=(s.riseT-s.rise)*ease(s.riseT<s.rise?7:2.2,dt);
  if(s.tg>0)s.tg-=dt;else if(s.rise>.5&&Math.random()<dt*.3)s.tg=.45;s.tongue=s.tg>0?1:0;
 },
 crystal(_p,s,dt){s.burst*=Math.exp(-dt*1.5);const vt=.22+.8*s.alert+s.burst;s.vib+=(vt-s.vib)*ease(4,dt)},
 cap(p,s,dt){
  if(s.near)s.awakeT=Math.max(s.awakeT,2.4);s.awakeT-=dt;
  const tg=s.awakeT>0?0:1;s.sleep+=(tg-s.sleep)*ease(tg?.9:7,dt);
  if(s.sleep>.6&&s.t>s.nz){s.nz=s.t+1.3;p.emit({k:'z',x:4,y:-21,vx:2,vy:-6,life:2.4,g:0})}
 },
 plug(p,s,dt){s.zap-=dt;if(s.t>s.nzap){s.nzap=s.t+(s.alert>.5?.7:3+Math.random()*4);s.zap=.12;p.burst('star',0,-2,2,{spread:18,up:10})}},
 piston(p,s){if(s.t>s.nring){s.nring=s.t+(s.alert>.5?.7:s.st==='walk'?1.1:1.9);p.emit({k:'ring',x:1,y:-25,vx:7,vy:-11,life:2.2,g:0})}},
 nozzle(p,s,dt){
  s.mt-=dt;s.feed+=dt*(s.mode==='print'?6:0);
  if(s.mode==='rest'){if(s.mt<=0){s.mode='print';s.mt=0}}
  else if(s.mode==='print'){s.acc+=dt;if(s.acc>.2){s.acc=0;s.trail[-R0(s.nx)]=1;s.trail[-R0(s.nx)+1]=1;s.nx-=1;if(s.nx<=-24){s.mode='turn';s.mt=.8}}}
  else if(s.mode==='turn'){if(s.mt<=0)s.mode='eat'}
  else if(s.mode==='eat'){s.acc+=dt;if(s.acc>.14){s.acc=0;s.nx+=1;const i=-R0(s.nx);if(s.trail[i+1]){s.trail[i+1]=0;if(Math.random()<.5)p.emit({k:'bit',x:s.nx,y:-2,vx:(Math.random()-.5)*20,vy:-16,life:.5,g:90})}if(s.nx>=0){s.nx=0;s.trail.fill(0);s.mode='rest';s.mt=2.5}}}
  s.walk=s.mode==='print'||s.mode==='eat'?1:0;
 },
 solder(p,s,dt){const tg=s.clickT>0?1:.25+.75*s.prox;s.heat+=(tg-s.heat)*ease(tg>s.heat?3:1.2,dt);
  s.smk-=dt;if(s.smk<=0){s.smk=.55-.35*s.heat;p.emit({k:'smoke',x:-12,y:-9,vx:-2,vy:-9-6*s.heat,life:1.8,g:0,curl:1})}},
 inky(p,s,dt){s.ink-=dt;const st=s.st,fi=p.frameOf(st);if(fi!==s.lastFace||st!==s.lastSt){if(s.lastFace!=null)s.ink=.12;s.lastFace=fi;s.lastSt=st}},
 fan(p,s,dt){const tgt=s.clickT>0?14:2+10*s.prox+(s.alert>.5?2:0);s.spd+=(tgt-s.spd)*ease(2.4,dt);s.spin+=s.spd*dt;
  if(s.clickT>0&&Math.random()<dt*12)p.emit({k:'wind',x:Math.random()<.5?-12:10,y:-13+R0((Math.random()-.5)*14),vx:0,vy:0,life:.35,g:0})},
 seg(){},
 fuse(){},
};
// what each kind does on click, besides its click frames
const FX: Partial<Record<Kind, (p: Pet) => void>> = {
 relay:p=>p.burst('spark',2,-8,6,{spread:40,up:30}),
 transistor:p=>{p.s.flash=1;p.burst('star',0,-22,5,{spread:30,up:20})},
 coin:p=>{p.s.spin=9;p.s.wobA=1;p.burst('heart',0,-16,2,{spread:20,up:18})},
 servo:p=>p.burst('dust',8,-1,4,{spread:20,up:10}),
 usbc:p=>{p.s.tg=.5;p.burst('heart',0,-26,2,{spread:16,up:16})},
 crystal:p=>{p.s.burst=1.2;p.burst('star',0,-14,6,{spread:40,up:20})},
 cap:p=>{p.s.awakeT=4.5;p.burst('spark',0,-18,4,{spread:26,up:26})},
 plug:p=>{p.s.zap=.4;p.burst('spark',0,-2,9,{spread:60,up:40});p.burst('star',0,-3,5,{spread:50,up:30})},
 piston:p=>{for(let i=0;i<3;i++)p.emit({k:'ring',x:1+i,y:-27-i*3,vx:6+i*3,vy:-14-i*4,life:2,g:0})},
 nozzle:p=>p.burst('bit',p.s.nx,-3,6,{spread:40,up:30,g:120}),
 solder:p=>{for(let i=0;i<4;i++)p.emit({k:'smoke',x:-12,y:-12-i,vx:-4+i*2,vy:-14-i*3,life:1.6,g:0,curl:1});p.burst('spark',-12,-5,3,{spread:30,up:20})},
 inky:p=>p.burst('heart',0,-17,1,{spread:10,up:14}),
 fan:p=>p.burst('wind',0,-13,4,{spread:60,up:0,g:0}),
 seg:p=>p.burst('star',0,-19,3,{spread:30,up:20}),
 fuse:p=>{p.burst('spark',0,-6,8,{spread:60,up:45});for(let i=0;i<3;i++)p.emit({k:'smoke',x:-1+i,y:-11,vx:-3+i*3,vy:-10-i*2,life:1.6,g:0,curl:1})},
};

function initState() {
  return {t:Math.random()*10,ft:0,st:'idle' as State,look:[0,.1] as Pt,lookT:[0,.1] as Pt,blink:0,bt:0,nb:1+Math.random()*3,hop:0,vy:0,alert:0,near:0,prox:0,shut:0,clickT:0,
   cl:0,nextClack:1.5+Math.random()*3,led:0,
   walk:0,walkT:0,face:1,orb:1,orbT:1,orbCol:C.acc,flash:0,
   rot:0,lastRot:0,roll:0,wob:0,wobA:0,spin:0,
   arm:-.4,armT:0,aim:null as number|null,
   rise:.55,riseT:.6,tg:0,tongue:0,
   vib:.22,burst:0,
   sleep:1,awakeT:0,nz:0,
   zap:0,nzap:2+Math.random()*3,nring:1,
   nx:0,mode:'rest',mt:1+Math.random()*2,acc:0,feed:0,trail:new Array<number>(40).fill(0),
   heat:.25,smk:0,ink:0,lastFace:null as number|null,lastSt:null as State|null,spd:2,flipT:0,nflip:3+Math.random()*3,lastFi:-1};
}
export type PetState = ReturnType<typeof initState>;
type Particle = { k: string; x: number; y: number; vx: number; vy: number; life: number; g?: number; t?: number; curl?: number; map?: Record<string, string> };

export class Pet {
  kind: Kind; k: KindDef; mode: string; lines: string[]; li = 0; seed = Math.random() * 9; pointer = false;
  force: State | null = null; frameAt: number | null = null; parts: Particle[] = []; read: boolean;
  cv: HTMLCanvasElement; ctx: CanvasRenderingContext2D; lo: HTMLCanvasElement; lc: CanvasRenderingContext2D; g: PX;
  s: PetState;
  sc = 3; dpr = 1; ps = 3; scale = 3; W = 0; H = 0; w = 0; h = 0; ox = 0; oy = 0;
  constructor(kind: Kind, o: { lines?: string[]; scale?: number; read?: boolean; mode?: string; awake?: boolean } = {}) {
    this.kind = kind; this.k = KINDS[kind]; this.mode = o.mode || ""; this.lines = o.lines || []; this.read = !!o.read;
    this.cv = document.createElement("canvas"); this.cv.className = "pet pet-" + kind; this.cv.setAttribute("aria-hidden", "true");
    this.ctx = this.cv.getContext("2d")!;
    this.lo = document.createElement("canvas"); this.lc = this.lo.getContext("2d", { willReadFrequently: true })!; this.g = new PX(this.lc);
    this.s = initState();
    if (kind === "cap" && o.awake) this.s.sleep = 0;
    this.setScale(o.scale || 3);
  }
  get box(): [number, number, number, number] { return (this.mode === "free" && this.k.boxFree) || this.k.box; }
  // sc = css px per sprite pixel; rounded so one sprite pixel is a whole number of device pixels
  setScale(sc: number) {
    this.sc = sc; const [l, t, r, b] = this.box, d = Math.min(window.devicePixelRatio || 1, 2), ps = Math.max(1, R0(sc * d));
    this.dpr = d; this.ps = ps; this.scale = ps / d; this.W = r - l; this.H = b - t; this.lo.width = this.W; this.lo.height = this.H;
    this.w = (this.W * ps) / d; this.h = (this.H * ps) / d; this.ox = -l * this.scale; this.oy = -t * this.scale;
    this.cv.width = this.W * ps; this.cv.height = this.H * ps; this.cv.style.width = this.w + "px"; this.cv.style.height = this.h + "px";
  }
  // where a speech bubble should sit, in css px above the origin
  bubbleY() { return (this.k.top - 3) * this.scale; }
  // pointer relative to the origin in css px, or null when there is none
  point(dx: number | null, dy?: number) {
    const s = this.s; if (dx == null || dy == null) { this.pointer = false; s.near = 0; s.prox = 0; return; }
    this.pointer = true; const sc = this.scale, hx = this.k.head[0] + (this.kind === "nozzle" ? s.nx : 0), hy = this.k.head[1], vx = dx - hx * sc, vy = dy - hy * sc, d = Math.hypot(vx, vy);
    s.lookT[0] = clamp(vx / 150, -1, 1); s.lookT[1] = clamp(vy / 150, -1, 1); s.near = d < 120 ? 1 : 0; s.prox = clamp(1 - d / 300, 0, 1);
    if (this.kind === "servo") { const ax = dx / sc + 4, ay = dy / sc + 12; s.aim = Math.atan2(ax, -ay); }
  }
  // pixel-exact hit test, dx/dy in css px from the origin
  hit(dx: number, dy: number) {
    const [l, t] = this.box, x = Math.floor(dx / this.scale) - l, y = Math.floor(dy / this.scale) - t;
    if (this.kind === "usbc" && this.mode !== "free" && dy >= 0) return false;
    if (x < -1 || y < -1 || x > this.W || y > this.H) return false;
    const x0 = clamp(x - 1, 0, this.W - 1), y0 = clamp(y - 1, 0, this.H - 1);
    const d = this.lc.getImageData(x0, y0, Math.min(3, this.W - x0), Math.min(3, this.H - y0)).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true;
    return false;
  }
  poke() {
    const s = this.s;
    if (!RM.matches) { if (!["usbc", "solder", "fuse", "seg"].includes(this.kind)) { s.vy = 46; s.hop = Math.max(s.hop, 0.01); } s.clickT = this.k.click; FX[this.kind]?.(this); }
    else { if (this.kind === "usbc") s.rise = 1; if (this.kind === "cap") { s.sleep = 0; s.awakeT = 4; } }
    return this.lines.length ? this.lines[this.li++ % this.lines.length] : "";
  }
  // reading pets turn a page: the page lifts, stands up, lands on the other side; e-ink flashes like a page refresh
  turn() { if (!this.read || RM.matches) return; this.s.flipT = 0.5; this.s.nflip = 4 + Math.random() * 3; if (this.kind === "inky") this.s.ink = 0.14; }
  book(s: PetState) {
    const g = this.g, y = -7; g.grid(BOOK, -6, y);
    if (s.flipT <= 0) return; const k = 1 - s.flipT / 0.5;
    if (k < 0.34) { g.rect(-5, y - 2, 5, 1, "W"); g.rect(-5, y - 3, 5, 1, "K"); g.px(-6, y - 2, "K"); }
    else if (k < 0.67) { for (let j = y - 6; j < y; j++) { g.px(-1, j, "K"); g.px(0, j, "W"); g.px(1, j, "K"); } g.px(0, y - 7, "K"); }
    else { g.rect(1, y - 2, 5, 1, "W"); g.rect(1, y - 3, 5, 1, "K"); g.px(6, y - 2, "K"); }
  }
  /* particles live in sprite px too */
  emit(p: Particle) { if (RM.matches || this.parts.length > 48) return; p.t = 0; this.parts.push(p); }
  burst(k: string, x: number, y: number, n: number, o: { spread?: number; up?: number; g?: number } = {}) {
    for (let i = 0; i < n; i++) { const a = (Math.random() - 0.5) * Math.PI * 0.9 - Math.PI / 2;
      this.emit({ k, x, y, vx: Math.cos(a) * (o.spread || 20) * (0.5 + Math.random() * 0.6), vy: Math.sin(a) * (o.up || 20) * (0.6 + Math.random() * 0.6) - (o.up ? 6 : 0), life: 0.5 + Math.random() * 0.5, g: o.g ?? 70 }); }
  }
  state(): State { if (this.force) return this.force; const s = this.s; return s.clickT > 0 ? "click" : s.walk > 0.5 ? "walk" : s.alert > 0.5 ? "react" : "idle"; }
  frameOf(st: State) {
    if (this.frameAt != null) return this.frameAt; const [n, sp] = this.k.fr[st], t = this.s.ft;
    if (Array.isArray(sp)) { const tot = sp.reduce((a, b) => a + b, 0); let u = st === "click" && !this.force ? Math.min(t, tot - 1e-3) : t % tot; for (let i = 0; i < n; i++) { if (u < sp[i]) return i; u -= sp[i]; } return n - 1; }
    return Math.floor(t * sp) % n;
  }
  step(dt: number) {
    const s = this.s; s.t += dt; s.ft += dt;
    if (s.clickT > 0) s.clickT -= dt;
    if (s.bt > 0) { s.bt -= dt; s.blink = Math.sin(clamp(1 - s.bt / 0.16, 0, 1) * Math.PI); } else { s.blink = 0; s.nb -= dt; if (s.nb <= 0) { s.bt = 0.16; s.nb = 2.2 + Math.random() * 4.5; } }
    if (!this.pointer) { if (this.read) { s.lookT[0] = Math.sin(s.t * 1.5 + this.seed) * 0.8; s.lookT[1] = 0.35; } else { s.lookT[0] = Math.sin(s.t * 0.37 + this.seed) * 0.6; s.lookT[1] = 0.12 + Math.sin(s.t * 0.23 + this.seed) * 0.2; } }
    if (this.read) { if (s.flipT > 0) s.flipT -= dt; s.nflip -= dt; if (s.nflip <= 0 && s.st === "idle") this.turn(); }
    s.look[0] += (s.lookT[0] - s.look[0]) * ease(9, dt); s.look[1] += (s.lookT[1] - s.look[1]) * ease(9, dt);
    s.alert += (s.near - s.alert) * ease(5, dt);
    if (s.hop > 0 || s.vy > 0) { s.vy -= 260 * dt; s.hop = Math.max(0, s.hop + s.vy * dt); if (s.hop === 0) s.vy = 0; }
    STEP[this.kind](this, s, dt);
    const st = this.state(); if (st !== s.st) { s.st = st; s.ft = 0; }
    if (this.force === "click") { const fi = this.frameOf("click"); if (fi === 0 && s.lastFi !== 0) { s.clickT = Math.max(s.clickT, 0.01); FX[this.kind]?.(this); } s.lastFi = fi; }
    for (const p of this.parts) { p.t = (p.t || 0) + dt; p.vy += (p.g || 0) * dt; p.x += (p.vx + (p.curl ? Math.sin(p.t * 5 + p.y) * 6 : 0)) * dt; p.y += p.vy * dt; }
    this.parts = this.parts.filter((p) => (p.t || 0) < p.life);
  }
  draw() {
    const s = this.s, c = this.lc, [l, t] = this.box;
    c.clearRect(0, 0, this.W, this.H);
    const st = this.state(), fi = this.frameOf(st);
    this.g.ox = -l; this.g.oy = -t - R0(s.hop);
    DRAW[this.kind](this.g, s, st, fi, this);
    if (this.read && st !== "walk") this.book(s);
    this.g.oy = -t;
    for (const p of this.parts) { const fr = STAMP[p.k], i = Math.min(fr.length - 1, Math.floor(((p.t || 0) / p.life) * fr.length)), rows = fr[i];
      const map = p.k === "ring" && i === 0 ? null : p.map; this.g.grid(rows, p.x - (rows[0].length >> 1), p.y - (rows.length >> 1), map); }
    const d = this.ctx; d.setTransform(1, 0, 0, 1, 0, 0); d.clearRect(0, 0, this.cv.width, this.cv.height); d.imageSmoothingEnabled = false;
    d.drawImage(this.lo, 0, 0, this.cv.width, this.cv.height);
  }
  destroy() { this.cv.remove(); this.parts = []; }
}

const bubbleTimers = new WeakMap<HTMLElement, number>();
/** Pixel speech bubble, clamped inside [minX, maxX] of its positioned parent; its tail points at x. */
export function bubble(el: HTMLElement | null | undefined, parent: HTMLElement, x: number, y: number, ref: string, text: string, minX: number, maxX: number) {
  if (!el) { el = document.createElement("div"); el.className = "pet-bub px"; parent.appendChild(el); }
  el.textContent = ""; const b = document.createElement("b"); b.textContent = ref; el.append(b, " " + text);
  el.style.left = "0px"; el.style.top = Math.round(y - 9) + "px"; const w = el.offsetWidth;
  const left = Math.round(clamp(x - w / 2, minX + 3, Math.max(minX + 3, maxX - w - 3))); el.style.left = left + "px";
  el.style.setProperty("--tx", Math.round(clamp(x - left, 9, w - 12) / 3) * 3 + "px");
  el.classList.remove("on"); void el.offsetWidth; el.classList.add("on");
  clearTimeout(bubbleTimers.get(el));
  const node = el;
  bubbleTimers.set(el, window.setTimeout(() => node.classList.remove("on"), 2800));
  return el;
}

