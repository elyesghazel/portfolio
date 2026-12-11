/*
 * The hero: a routed PCB whose chips message each other ("talking boards").
 * Ported from the v5 mockup. A* routing on a grid with 45 degree turns, two
 * copper layers, vias, fan-out stubs; pulses travel the traces. Two traces
 * leave the board at the bottom and hand over to the page spine (see spine).
 *
 * startBoard() returns a cleanup that stops every loop, observer, listener and
 * timer it started, so the SPA can leave the page without leaks.
 */
import { Disposer, type Ticker } from "../lib/ticker";

type Pt = [number, number];
type Chip = {
  id: string; gx: number; gy: number; w: number; h: number; kind?: string; led: number; ledC: string; lit?: number;
  x: number; y: number; pw: number; ph: number; cx: number; cy: number; traces: Trace[]; used: Set<string>;
};
type Run = { L: number; pts: Pt[] };
type Trace = { pts: Pt[]; runs: Run[]; a: Chip; b: Chip | null; talk: boolean; net: any; exit: boolean; cum: number[]; len: number };
type Pulse = { tr: Trace; dir: number; s: number; c: string; v: number; after?: string };

export type BoardBus = {
  /** x positions (page coords) of the traces that leave the board, and the hero height. */
  exit: { xs: number[]; H: number } | null;
  onBuilt?: () => void;
  /** A pulse that left the board continues down the spine. */
  railFromBoard?: (color: string) => void;
};

export function startBoard(hero: HTMLElement, ticker: Ticker, bus: BoardBus): () => void {
const D = new Disposer();
const cv = hero.querySelector<HTMLCanvasElement>("canvas.board")!, tip = hero.querySelector<HTMLElement>(".board-tip")!, copy = hero.querySelector<HTMLElement>(".hero-copy")!;
const ctx = cv.getContext("2d")!, st = document.createElement("canvas"), sx = st.getContext("2d")!;
const RM=window.matchMedia('(prefers-reduced-motion: reduce)');
const MONO='"JetBrains Mono",ui-monospace,monospace';
const COL={tr:'#463c37',tr2:'#2a2522',pad:'#5e4f46',padOff:'#2c2724',via:'#4a3f39',body:'#080808',edge:'#262626',edgeHi:'#6a6a6a',silk:'#2c2c2c',label:'#b4b4b4',sub:'#565656',hi:'#9c7a68',red:'#c47070',green:'#6cc28a'};
const INFO: Record<string, { l: string; s: string; t: [string, string] }> = {
 esp:{l:'ESP32-S3',s:'stealthy',t:['Stealthy','ESP32-S3 badge, custom KiCad board, C++ firmware in a month']},
 zunder:{l:'zunder',s:'rust',t:['zunder','Rust launcher, 8 stars']},
 zweitakt:{l:'Zweitakt',s:'three.js',t:['Zweitakt','browser garage game, built by agents in a weekend']},
 slideplate:{l:'SlidePlate',s:'shop',t:['SlidePlate','plate holders, my business since Dec 2025']},
 perch:{l:'perch',s:'agents',t:['perch','agents on your own server']},
 mail:{l:'mail',s:'smtp',t:['mail','runs on my own server, one of about 70 containers']},
 git:{l:'git+ci',s:'forgejo',t:['git + ci','on my own server, one of about 70 containers']},
 backups:{l:'backups',s:'restic',t:['backups','restic, every night at 03:30, encrypted and offsite']},
 you:{l:'you',s:'',t:['you','say hi, this trace ends in my inbox']},
};
// [u,v,w,h,kind] u/v = centre in the board region, w/h in grid steps
const DESK: any={chips:{esp:[.25,.31,14,17,'module'],zunder:[.70,.13,11,6],perch:[.55,.50,12,7],zweitakt:[.90,.38,11,6],
  slideplate:[.20,.76,12,6],mail:[.46,.82,9,6],git:[.68,.80,9,6],backups:[.91,.70,10,6]},
 nets:[['esp','perch',4],['perch','zunder',3],['perch','zweitakt',2],['perch','git',2],['perch','mail',2],['git','backups',3],['slideplate','git',1],['zunder','backups',1],
  ['esp','slideplate',2],['slideplate','mail',1],['zunder','zweitakt',1],['zweitakt','backups',2],['mail','backups',1],['zunder','esp',1],
  ['you','mail',1],['you','perch',1]],
 // [chip, side, count, length (0 = to the edge), lateral jog, end]
 edges:[['zunder','N',3,0,4],['perch','N',2,0,-5],['zweitakt','E',3,0,3],['backups','E',2,0,-2],['backups','S',2,0,3],['git','S',2,0,-2],
  ['mail','S',2,0,2],['slideplate','S',2,0,-3,'exit'],['slideplate','W',2,13,4],['esp','W',3,15,-5],['esp','S',2,7,-4],['zweitakt','N',2,6,3],['git','N',1,5,2],['zunder','W',2,8,-3],['mail','W',2,7,3],['backups','N',2,5,-2],['zunder','E',2,0,-3]]};
const MOB: any={chips:{you:[.12,.12,6,4],esp:[.16,.66,11,13,'module'],perch:[.50,.34,10,6],mail:[.50,.84,8,5],
  zunder:[.86,.12,9,5],zweitakt:[.86,.50,10,5],slideplate:[.84,.88,11,5]},
 nets:[['esp','perch',2],['perch','zunder',2],['perch','zweitakt',2],['perch','mail',1],['you','perch',1],['esp','mail',1],['zweitakt','slideplate',1],['mail','slideplate',1],['you','esp',1]],
 edges:[['zunder','E',2,0,2],['zweitakt','E',2,0,-2],['slideplate','E',1,0,0],['mail','S',2,0,2,'exit'],['esp','W',2,0,3]]};
const DIRS: Pt[]=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]],OUT: Record<string, number>={E:0,S:2,W:4,N:6};

let W=0,H=0,dpr=1,P=8,GW=0,GH=0,owner=new Int16Array(0),NN=0,chips: Record<string, Chip>={},traces: Trace[]=[],vias: Pt[]=[],stubs: Pt[][]=[],fadeFn=(_x:number,_y:number)=>1,mobile=false,font=11;
let pulses: Pulse[]=[],hover: Chip|null=null,lastHoverSend=0,nextSpawn=0,visible=true,built=false;

/* ---------- layout + routing ---------- */
// offset based, so the entrance animation transform does not skew the measurements
function relRect(el: HTMLElement){let x=0,y=0,e: HTMLElement|null=el;while(e&&e!==hero){x+=e.offsetLeft;y+=e.offsetTop;e=e.offsetParent as HTMLElement|null}return{l:x,t:y,r:x+el.offsetWidth,b:y+el.offsetHeight}}
function build(){
 const hr=hero.getBoundingClientRect();W=Math.round(hr.width);H=Math.round(hr.height);if(!W||!H)return;
 dpr=Math.min(window.devicePixelRatio||1,2);
 for(const c of[cv,st]){c.width=Math.round(W*dpr);c.height=Math.round(H*dpr)}
 mobile=W<=900;
 const kids=[...copy.children] as HTMLElement[],btns=[...copy.querySelectorAll<HTMLElement>('.btn')];
 const boxes: {l:number,t:number,r:number,b:number}[]=[];kids.forEach(k=>{if(k.classList.contains('ctas'))btns.forEach(b=>boxes.push(relRect(b)));else boxes.push(relRect(k))});
 let textRight=0;const rng=document.createRange();
 kids.forEach(k=>{if(k.classList.contains('ctas'))return;rng.selectNodeContents(k);for(const r of rng.getClientRects())textRight=Math.max(textRight,r.right-hr.left)});
 btns.forEach(b=>textRight=Math.max(textRight,relRect(b).r));
 const copyB=relRect(copy).b;
 let rx0:number,rx1:number,ry0:number,ry1:number,L:any;
 if(!mobile){L=DESK;rx0=textRight+70;rx1=W-24;ry0=40;ry1=H-40;const rw=rx1-rx0;P=rw>=560?8:rw>=450?7:6}
 else{L=MOB;rx0=12;rx1=W-12;ry0=copyB+28;ry1=H-14;P=W>=600?7:6}
 font=Math.round(P*1.48*10)/10;
 GW=Math.floor(W/P)+1;GH=Math.floor(H/P)+1;NN=GW*GH;owner=new Int16Array(NN*2).fill(-1);
 const block=(x0:number,y0:number,x1:number,y1:number)=>{for(let y=Math.max(0,y0);y<=Math.min(GH-1,y1);y++)for(let x=Math.max(0,x0);x<=Math.min(GW-1,x1);x++){owner[y*GW+x]=-2;owner[NN+y*GW+x]=-2}};
 // keep traces out from under the words
 boxes.forEach(b=>block(Math.floor(b.l/P)-1,Math.floor(b.t/P)-1,Math.ceil(b.r/P)+1,Math.ceil(b.b/P)+1));
 chips={};
 for(const[id,[u,v,w,h,kind]]of Object.entries(L.chips) as [string,[number,number,number,number,string?]][]){
  const cx=rx0+u*(rx1-rx0),cy=ry0+v*(ry1-ry0);
  chips[id]={id,gx:Math.round(cx/P-w/2),gy:Math.round(cy/P-h/2),w,h,kind,led:0,ledC:COL.green,lit:0} as Chip;
 }
 if(!mobile){const b=relRect(btns[btns.length-1]);chips.you={id:'you',gx:Math.round(b.r/P)+6,gy:Math.round((b.t+b.b)/2/P-2.5),w:6,h:5,led:0,ledC:COL.green} as Chip}
 for(const c of Object.values(chips)){c.x=c.gx*P;c.y=c.gy*P;c.pw=c.w*P;c.ph=c.h*P;c.cx=c.x+c.pw/2;c.cy=c.y+c.ph/2;block(c.gx-1,c.gy-1,c.gx+c.w+1,c.gy+c.h+1);c.traces=[]}
 // pad requests
 const req: Record<string, any>={};traces=[];vias=[];stubs=[];
 const ask=(c:Chip,side:string,n:number,other:any,net:any)=>{const k=c.id+side;(req[k]||(req[k]={c,side,groups:[]})).groups.push({n,other,net,ids:[]})};
 const sideFor=(a:Chip,b:Chip)=>{const dx=b.cx-a.cx,dy=b.cy-a.cy;let s=Math.abs(dx)/(a.pw+b.pw)>Math.abs(dy)/(a.ph+b.ph)?(dx>0?'E':'W'):(dy>0?'S':'N');if(s==='N'&&a.kind==='module')s=dx>0?'E':'W';return s};
 const nets: any[]=[];
 for(const[a,b,n,sa,sb]of L.nets as [string,string,number,string?,string?][]){const A=chips[a],B=chips[b];if(!A||!B)continue;const net={a:A,b:B,n,ends:[]};nets.push(net);
  ask(A,sa||sideFor(A,B),n,B,net);ask(B,sb||sideFor(B,A),n,A,net)}
 const edges: any[]=[];
 for(const[c,side,n,len,jog,flag]of L.edges as [string,string,number,number,number,string?][]){const C=chips[c];if(!C)continue;const net={a:C,b:null,n,len,jog,side,ends:[],exit:flag==='exit'};edges.push(net);
  const o=OUT[side],[dx,dy]=DIRS[o];ask(C,side,n,{cx:C.cx+dx*999+(dy?jog*99:0),cy:C.cy+dy*999+(dx?jog*99:0)},net)}
 // allocate pads per chip side, ordered by where the other end sits
 for(const q of Object.values(req) as any[]){
  const{c,side}=q,horiz=side==='N'||side==='S';
  let slots: number[]=[];const n=horiz?c.w-1:c.h-1;for(let i=1;i<=n;i++)slots.push(i);
  if(c.kind==='module'&&!horiz)slots=slots.filter(i=>i>=5);
  q.groups.sort((g1:any,g2:any)=>horiz?g1.other.cx-g2.other.cx:g1.other.cy-g2.other.cy);
  let total=q.groups.reduce((s:number,g:any)=>s+g.n,0),gap=total+q.groups.length-1<=slots.length?1:0;total+=gap*(q.groups.length-1);
  let k=Math.max(0,Math.floor((slots.length-total)/2));
  for(const g of q.groups){const pins: any[]=[];for(let i=0;i<g.n&&k<slots.length;i++,k++){
    const s=slots[k],px=side==='N'?[c.gx+s,c.gy]:side==='S'?[c.gx+s,c.gy+c.h]:side==='W'?[c.gx,c.gy+s]:[c.gx+c.w,c.gy+s];pins.push({x:px[0],y:px[1],side,c})}
   k+=gap;g.net.ends.push({c,pins})}
 }
 c_pads(chips,req);
 // build trace jobs
 const jobs: any[]=[];
 for(const net of nets){const[ea,eb]=net.ends;if(!ea||!eb)continue;const m=Math.min(ea.pins.length,eb.pins.length);
  // pair pins so a bus does not cross itself
  const pa=ea.pins.slice(0,m),pb=eb.pins.slice(0,m);
  const so=(p:any): Pt=>{const[dx,dy]=DIRS[OUT[p.side]];return[p.x+dx*2,p.y+dy*2]};
  const flip=m>1&&cross(so(pa[0]),so(pb[0]),so(pa[m-1]),so(pb[m-1]));
  for(let i=0;i<m;i++)jobs.push({net,A:pa[i],B:flip?pb[m-1-i]:pb[i],talk:true})}
 for(const net of edges){const e=net.ends[0];if(!e)continue;const o=OUT[net.side],[dx,dy]=DIRS[o];
  for(const p of e.pins){let gx,gy;
   if(net.len){gx=p.x+dx*(net.len+2)+(dy?net.jog:0);gy=p.y+dy*(net.len+2)+(dx?net.jog:0)}
   else{gx=dx>0?GW-1:dx<0?0:p.x+net.jog;gy=dy>0?GH-1:dy<0?0:p.y+net.jog}
   gx=Math.max(0,Math.min(GW-1,gx));gy=Math.max(0,Math.min(GH-1,gy));
   jobs.push({net,A:p,B:{x:gx,y:gy,free:true,via:!!net.len},talk:false})}}
 const start=(p:any)=>{const[dx,dy]=DIRS[OUT[p.side]];return{x:p.x+dx*2,y:p.y+dy*2,d:OUT[p.side]}};
 jobs.forEach((j:any,i:number)=>{j.id=i;j.s=start(j.A);j.g=j.B.free?{x:j.B.x,y:j.B.y,d:-1}:(()=>{const s=start(j.B);return{x:s.x,y:s.y,d:(s.d+4)&7}})()});
 // reserve every start/goal node first
 for(const j of jobs)for(const n of[j.s,j.g]){const i=n.y*GW+n.x;if(n.x>=0&&n.y>=0&&n.x<GW&&n.y<GH&&owner[i]===-1)owner[i]=j.id}
 const isYou=(j:any): number=>+(j.A.c.id==='you'||j.B.c?.id==='you');
 jobs.sort((a:any,b:any)=>(isYou(b)-isYou(a))||(b.talk-a.talk)||(dist(a)-dist(b)));
 for(const j of jobs){
  if(!inb(j.s)||!inb(j.g))continue;
  const path=route(j.s,j.g,j.id,!j.B.free);if(!path)continue;
  // split into per-layer runs; a layer change is a via
  const runs: Run[]=[];let cur: Run|null=null;
  for(let i=0;i<path.length;i++){const[n,L]=path[i];owner[L*NN+n]=j.id;const pt: Pt=[(n%GW)*P,Math.floor(n/GW)*P];
   if(!cur||cur.L!==L){if(cur){owner[n]=j.id;owner[NN+n]=j.id;vias.push(pt)}cur={L,pts:cur?[cur.pts[cur.pts.length-1]]:[]};runs.push(cur)}
   cur.pts.push(pt)}
  runs[0].pts.unshift([j.A.x*P,j.A.y*P]);
  const last=runs[runs.length-1].pts;
  if(!j.B.free)last.push([j.B.x*P,j.B.y*P]);else if(!j.B.via){const[dx,dy]=DIRS[OUT[j.A.side]];const l=last[last.length-1];last.push([l[0]+dx*P*3,l[1]+dy*P*3])}
  runs.forEach(r=>r.pts=simplify(r.pts));
  const pts: Pt[]=[];runs.forEach(r=>r.pts.forEach(q=>{const l=pts[pts.length-1];if(!l||l[0]!==q[0]||l[1]!==q[1])pts.push(q)}));
  const tr={pts,runs,a:j.A.c,b:j.B.free?null:j.B.c,talk:j.talk,net:j.net,exit:!!j.net.exit} as Trace;
  measure(tr);
  if(j.B.via)vias.push(pts[pts.length-1]);
  traces.push(tr);tr.a.traces.push(tr);if(tr.b)tr.b.traces.push(tr);
 }
 // fan-out stubs on idle pads: a short trace into a via, like a real escape routing
 for(const c of Object.values(chips)){if(c.id==='you')continue;
  for(const side of['N','S','E','W']){const horiz=side==='N'||side==='S',n=horiz?c.w-1:c.h-1,[dx,dy]=DIRS[OUT[side]];
   for(let i=1;i<=n;i++){if(c.kind==='module'&&(side==='N'||(!horiz&&i<5)))continue;
    const px=side==='N'||side==='S'?c.gx+i:side==='W'?c.gx:c.gx+c.w,py=side==='E'||side==='W'?c.gy+i:side==='N'?c.gy:c.gy+c.h;
    if(c.used.has(side+(horiz?px:py))||hash(px,py)%100>34)continue;
    const len=2+hash(py,px)%2,ex=px+dx*len,ey=py+dy*len;if(ex<1||ey<1||ex>=GW-1||ey>=GH-1)continue;
    let ok=true;for(let k=2;k<=len+1&&ok;k++){const q=(py+dy*k)*GW+px+dx*k;if(owner[q]!==-1||owner[NN+q]!==-1)ok=false}
    for(const[ox,oy]of[[dy,dx],[-dy,-dx]]){const q=(ey+oy)*GW+ex+ox;if(owner[q]>=0)ok=false}
    if(!ok)continue;const q=ey*GW+ex;owner[q]=-3;owner[NN+q]=-3;
    c.used.add(side+(horiz?px:py));stubs.push([[px*P,py*P],[ex*P,ey*P]]);vias.push([ex*P,ey*P])}}}
 // fade: board lives on the right, near-black under the words
 if(!mobile){const xa=textRight-140,xb=textRight+150;fadeFn=(x,y)=>(.07+.93*ss(xa,xb,x))*ss(0,70,y)*(1-ss(H-170,H-6,y))}
 else{const ya=copyB-80,yb=copyB+30;fadeFn=(_x,y)=>(.06+.94*ss(ya,yb,y))*(1-ss(H-40,H,y))}
 drawStatic();built=true;cv.classList.add('on');
 // hand the two exit traces to the page spine (x in hero coords, which equal page coords)
 bus.exit={xs:traces.filter(t=>t.exit).map(t=>t.pts[t.pts.length-1][0]).sort((a,b)=>a-b),H};bus.onBuilt?.();
 if(!RM.matches)seed();
 render();
}
function c_pads(chips: Record<string, Chip>,req: Record<string, any>){for(const c of Object.values(chips))c.used=new Set();for(const q of Object.values(req))for(const g of q.groups)for(const e of g.net.ends)for(const p of e.pins as any[])p.c.used.add(p.side+(p.side==='N'||p.side==='S'?p.x:p.y))}
const cross=(a:Pt,b:Pt,c:Pt,d:Pt)=>{const o=(p:Pt,q:Pt,r:Pt)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0};
const hash=(a:number,b:number)=>((a*73856093)^(b*19349663))>>>0;
const inb=(n:any)=>n.x>=0&&n.y>=0&&n.x<GW&&n.y<GH;
const dist=(j:any)=>Math.abs(j.s.x-j.g.x)+Math.abs(j.s.y-j.g.y);
const ss=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
function simplify(p: Pt[]){const o: Pt[]=[p[0]];for(let i=1;i<p.length-1;i++){const a=o[o.length-1],b=p[i],c=p[i+1];const cr=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);if(Math.abs(cr)>1e-6)o.push(b)}o.push(p[p.length-1]);return o.filter((q,i)=>!i||q[0]!==o[i-1][0]||q[1]!==o[i-1][1])}
function measure(t: Trace){t.cum=[0];for(let i=1;i<t.pts.length;i++)t.cum.push(t.cum[i-1]+Math.hypot(t.pts[i][0]-t.pts[i-1][0],t.pts[i][1]-t.pts[i-1][1]));t.len=t.cum[t.cum.length-1]}
function at(t: Trace,s: number): Pt{s=Math.max(0,Math.min(t.len,s));let i=1;while(i<t.cum.length-1&&t.cum[i]<s)i++;const a=t.pts[i-1],b=t.pts[i],l=t.cum[i]-t.cum[i-1]||1,k=(s-t.cum[i-1])/l;return[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]}

// A* over grid nodes with heading, only 45 degree turns: KiCad-style orthogonal runs with chamfered corners
// two copper layers; a via costs a lot so the top layer is preferred
let G: Float32Array|null=null,FROM=new Int32Array(0),STAMP=new Uint32Array(0),stampN=0;
function route(s:{x:number,y:number,d:number},g:{x:number,y:number,d:number},id:number,goalTop:boolean): [number,number][]|null{
 const N=NN,S=N*16;if(!G||G.length!==S){G=new Float32Array(S);FROM=new Int32Array(S);STAMP=new Uint32Array(S);stampN=0}const GG=G;
 stampN++;const hf: number[]=[],hs: number[]=[];
 const push=(f:number,x:number)=>{let i=hf.length;hf.push(f);hs.push(x);while(i>0){const p=(i-1)>>1;if(hf[p]<=f)break;hf[i]=hf[p];hs[i]=hs[p];i=p}hf[i]=f;hs[i]=x};
 const pop=()=>{const r=hs[0],lf=hf.pop()!,ls=hs.pop()!;if(hf.length){let i=0;const n=hf.length;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&hf[c+1]<hf[c])c++;if(hf[c]>=lf)break;hf[i]=hf[c];hs[i]=hs[c];i=c}hf[i]=lf;hs[i]=ls}return r};
 const h=(x:number,y:number)=>{const dx=Math.abs(x-g.x),dy=Math.abs(y-g.y);return Math.max(dx,dy)+.5*Math.min(dx,dy)};
 const relax=(ns:number,ng:number,cur:number,nx:number,ny:number)=>{if(STAMP[ns]===stampN&&GG[ns]<=ng)return;STAMP[ns]=stampN;GG[ns]=ng;FROM[ns]=cur;push(ng+h(nx,ny),ns)};
 const s0=((s.y*GW+s.x)<<3)|s.d;GG[s0]=0;STAMP[s0]=stampN;FROM[s0]=-1;push(h(s.x,s.y),s0);
 let iter=0;
 while(hf.length&&iter++<420000){
  const cur=pop(),d=cur&7,ln=cur>>3,L=ln>=N?1:0,node=ln-L*N,x=node%GW,y=(node/GW)|0,gc=GG[cur],off=L*N;
  if(x===g.x&&y===g.y&&(g.d<0||d===g.d)&&(!goalTop||!L)){const out: [number,number][]=[];let c=cur;while(c>=0){const l2=c>>3,LL=l2>=N?1:0;out.push([l2-LL*N,LL]);c=FROM[c]}out.reverse();return out}
  for(let t=-1;t<=1;t++){
   const nd=(d+t+8)&7,dx=DIRS[nd][0],dy=DIRS[nd][1],nx=x+dx,ny=y+dy;
   if(nx<0||ny<0||nx>=GW||ny>=GH)continue;
   const ni=ny*GW+nx,o=owner[off+ni];if(o!==-1&&o!==id)continue;
   if(nd&1){const a=owner[off+y*GW+nx],b=owner[off+ny*GW+x];if(a>=0&&a===b&&a!==id)continue;if(a===-2&&b===-2)continue}
   relax(((off+ni)<<3)|nd,gc+(nd&1?1.5:1)+(t?.9:0)+(L?.35:0),cur,nx,ny);
  }
  const ol=(1-L)*N,o2=owner[ol+node];
  if(o2===-1||o2===id){let near=false;for(const[ax,ay]of DIRS){const q=(y+ay)*GW+x+ax;if(x+ax>=0&&x+ax<GW&&y+ay>=0&&y+ay<GH&&(owner[q]===-3||owner[N+q]===-3)){near=true;break}}
   if(!near)relax(((ol+node)<<3)|d,gc+12,cur,x,y)}
 }
 return null;
}

/* ---------- drawing ---------- */
function rr(c: CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function strokePts(c: CanvasRenderingContext2D,pts: Pt[],col:string,lw:number){c.strokeStyle=col;c.lineWidth=lw;c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);c.stroke()}
function drawVia(c: CanvasRenderingContext2D,p: Pt,a=1){c.globalAlpha=a;c.fillStyle=COL.via;c.beginPath();c.arc(p[0],p[1],P*.42,0,7);c.fill();c.fillStyle='#000';c.beginPath();c.arc(p[0],p[1],P*.17,0,7);c.fill();c.globalAlpha=1}
function drawChip(c: CanvasRenderingContext2D,ch: Chip,hi: boolean){
 const{x,y,pw,ph}=ch,pl=P*.36,pt=Math.max(1.6,P*.22);
 // pads straddle the outline like a QFN / castellated module
 for(const side of['N','S','E','W']){const horiz=side==='N'||side==='S',n=horiz?ch.w-1:ch.h-1;
  for(let i=1;i<=n;i++){if(ch.kind==='module'&&(side==='N'||(!horiz&&i<5)))continue;
   const on=ch.used.has(side+(horiz?ch.gx+i:ch.gy+i));c.fillStyle=on?(hi?COL.hi:COL.pad):COL.padOff;
   if(side==='N')c.fillRect(x+i*P-pt/2,y-pl*.5,pt,pl);else if(side==='S')c.fillRect(x+i*P-pt/2,y+ph-pl*.5,pt,pl);
   else if(side==='W')c.fillRect(x-pl*.5,y+i*P-pt/2,pl,pt);else c.fillRect(x+pw-pl*.5,y+i*P-pt/2,pl,pt)}}
 c.fillStyle=COL.body;rr(c,x+.5,y+.5,pw-1,ph-1,2);c.fill();c.strokeStyle=hi?COL.edgeHi:ch.id==='you'?'#444':COL.edge;c.lineWidth=1;c.stroke();
 let ly=y+ph/2;
 if(ch.kind==='module'){
  // antenna keep-out with a meander, then the shield can
  const ay=y+P*.9,ah=P*2.6;c.strokeStyle=hi?COL.hi:COL.tr;c.lineWidth=Math.max(1,P*.16);c.beginPath();
  const x0=x+P*1.2,x1=x+pw-P*1.2,stp=P*.9;c.moveTo(x0,ay+ah);let up=true;for(let xx=x0;xx<=x1+.1;xx+=stp){const yy=up?ay:ay+ah;c.lineTo(xx,yy);if(xx+stp<=x1+.1)c.lineTo(xx+stp,yy);up=!up}c.stroke();
  c.strokeStyle=hi?'#3a3a3a':'#1c1c1c';c.lineWidth=1;rr(c,x+P*.8,y+P*4.4,pw-P*1.6,ph-P*5.2,2);c.stroke();ly=y+P*4.4+(ph-P*5.2)/2;
 }
 c.fillStyle='#2e2e2e';c.beginPath();c.arc(x+P*.75,ch.kind==='module'?y+P*5.1:y+P*.75,Math.max(1.2,P*.15),0,7);c.fill();
 c.textAlign='center';c.textBaseline='middle';
 const isYou=ch.id==='you',sub=INFO[ch.id].s;
 c.fillStyle=hi||isYou?'#fff':COL.label;c.font=`${isYou?600:500} ${font}px ${MONO}`;c.fillText(INFO[ch.id].l,x+pw/2,sub?ly-font*.55:ly+.5);
 if(sub){c.fillStyle=hi?'#8a8a8a':COL.sub;c.font=`400 ${Math.round(font*.82*10)/10}px ${MONO}`;c.fillText(sub,x+pw/2,ly+font*.7)}
}
function ledPos(ch: Chip){return[ch.x+ch.pw+P*.95,ch.y-P*.95]}
function drawLed(c: CanvasRenderingContext2D,ch: Chip,a:number){const[lx,ly]=ledPos(ch),w=P*.9,h=P*.5;
 c.fillStyle=COL.padOff;c.fillRect(lx-w/2-1,ly-h/2,2,h);c.fillRect(lx+w/2-1,ly-h/2,2,h);
 c.fillStyle='#161616';c.fillRect(lx-w/2+1.5,ly-h/2,w-3,h);
 if(a>.01){c.globalAlpha=a;const g=c.createRadialGradient(lx,ly,0,lx,ly,P*1.8);g.addColorStop(0,ch.ledC+'88');g.addColorStop(1,ch.ledC+'00');c.fillStyle=g;c.fillRect(lx-P*2,ly-P*2,P*4,P*4);c.fillStyle=ch.ledC;c.fillRect(lx-w/2+1.5,ly-h/2,w-3,h);c.globalAlpha=1}}
function drawStatic(){
 const c=sx;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);c.lineCap='round';c.lineJoin='round';
 const lw=Math.max(1,P*.15);
 const board=traces.filter(t=>!t.exit&&t.a.id!=='you'&&t.b?.id!=='you');
 for(const L of[1,0])for(const t of board)for(const r of t.runs)if(r.L===L)strokePts(c,r.pts,L?COL.tr2:COL.tr,lw);
 for(const sb of stubs)strokePts(c,sb,COL.tr,lw);
 vias.forEach(v=>drawVia(c,v));
 // sparse ground stitching where nothing else lives
 c.fillStyle='#1d1a18';for(let y=3;y<GH-3;y+=5)for(let x=3;x<GW-3;x+=5){const i=y*GW+x;if(owner[i]!==-1||owner[NN+i]!==-1)continue;let ok=true;for(let dy=-2;dy<=2&&ok;dy++)for(let dx=-2;dx<=2;dx++)if(owner[i+dy*GW+dx]!==-1||owner[NN+i+dy*GW+dx]!==-1){ok=false;break}
  if(ok&&hash(x,y)%4===0&&fadeFn(x*P,y*P)>.5){c.beginPath();c.arc(x*P,y*P,P*.22,0,7);c.fill()}}
 for(const ch of Object.values(chips))if(ch.id!=='you'){drawChip(c,ch,false);drawLed(c,ch,0)}
 // mask: near-black under the copy, soft top/bottom
 c.globalCompositeOperation='destination-in';
 if(!mobile){const g=c.createLinearGradient(0,0,W,0);for(let i=0;i<=24;i++){const x=W*i/24;g.addColorStop(i/24,`rgba(0,0,0,${fadeFn(x,H/2)/(fadeFn(W,H/2)||1)})`)}c.fillStyle=g;c.fillRect(0,0,W,H)}
 const gv=c.createLinearGradient(0,0,0,H);for(let i=0;i<=30;i++){const y=H*i/30;gv.addColorStop(i/30,`rgba(0,0,0,${mobile?fadeFn(0,y):fadeFn(W,y)})`)}c.fillStyle=gv;c.fillRect(0,0,W,H);
 c.globalCompositeOperation='source-over';
 // "you" sits next to the buttons, always fully visible
 for(const t of traces)if(t.exit||t.a.id==='you'||t.b?.id==='you')for(const r of t.runs)strokePts(c,r.pts,r.L?COL.tr2:COL.tr,lw);
 if(chips.you){drawChip(c,chips.you,false);drawLed(c,chips.you,0)}
}
function render(){
 if(!built)return;const c=ctx;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);c.drawImage(st,0,0,W,H);c.lineCap='round';c.lineJoin='round';
 if(hover){
  c.fillStyle='rgba(0,0,0,.42)';c.fillRect(0,0,W,H);
  const hv=hover;const lw=Math.max(1.2,P*.19),near=new Set<Chip>([hv]);
  for(const t of hv.traces){if(t.b)near.add(t.a===hv?t.b:t.a);
   for(let i=1;i<t.pts.length;i++){const a=t.pts[i-1],b=t.pts[i],you=t.exit||t.a.id==='you'||t.b?.id==='you';c.globalAlpha=you?1:Math.max(.25,fadeFn((a[0]+b[0])/2,(a[1]+b[1])/2));c.strokeStyle=COL.hi;c.lineWidth=lw;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()}}
  c.globalAlpha=1;for(const ch of near){c.globalAlpha=ch.id==='you'?1:Math.max(.3,fadeFn(ch.cx,ch.cy));drawChip(c,ch,ch===hv);c.globalAlpha=1}
 }
 for(const p of pulses)drawPulse(c,p);
 for(const ch of Object.values(chips)){const a=ch.led*(ch.id==='you'?1:fadeFn(ch.cx,ch.cy));if(a>.01)drawLed(c,ch,a)}
}
function drawPulse(c: CanvasRenderingContext2D,p: Pulse){
 const t=p.tr,tail=P*11,n=18,lw=Math.max(1.5,P*.24);let prev: Pt|null=null;
 for(let i=n;i>=0;i--){const s=p.s-tail*i/n;if(s<0)continue;const q=at(t,p.dir>0?s:t.len-s);
  if(prev){const k=1-i/n;c.globalAlpha=k*k*fadeAt(t,q);c.strokeStyle=p.c;c.lineWidth=lw;c.beginPath();c.moveTo(...prev);c.lineTo(...q);c.stroke()}prev=q}
 const h=at(t,p.dir>0?p.s:t.len-p.s),a=fadeAt(t,h);
 c.globalAlpha=a*.7;const g=c.createRadialGradient(h[0],h[1],0,h[0],h[1],P*1.6);g.addColorStop(0,p.c);g.addColorStop(1,p.c+'00');c.fillStyle=g;c.beginPath();c.arc(h[0],h[1],P*1.6,0,7);c.fill();
 c.globalAlpha=a;c.fillStyle='#fff';c.beginPath();c.arc(h[0],h[1],Math.max(1.2,P*.17),0,7);c.fill();c.globalAlpha=1;
}
const fadeAt=(t: Trace,q: Pt)=>(t.exit||t.a.id==='you'||t.b?.id==='you')?1:fadeFn(q[0],q[1]);

/* ---------- the conversation ---------- */
const talkers=()=>traces.filter(t=>t.talk);
function send(tr: Trace,dir:number,color:string,after?:string){pulses.push({tr,dir,s:0,c:color,v:(mobile?150:230)*(.85+Math.random()*.3),after})}
function arrive(p: Pulse){
 if(p.tr.exit){if(p.dir>0)bus.railFromBoard?.(p.c);return}
 const to=p.dir>0?p.tr.b:p.tr.a,from=p.dir>0?p.tr.a:p.tr.b;if(!to)return;
 to.led=1;to.ledC=p.c;
 if(p.after==='reply')return;
 if(p.c===COL.red&&from&&Math.random()<.6){
  // reply on a sibling line of the same bus
  const sib=traces.filter(t=>t.net===p.tr.net);const r=sib[Math.floor(Math.random()*sib.length)];
  D.timeout(()=>{if(r)send(r,r.a===to?1:-1,COL.green,'reply')},180+Math.random()*420);
 }else if(to.id==='perch'&&Math.random()<.5){
  // perch passes messages on
  const outs=to.traces.filter(t=>t.talk&&t.net!==p.tr.net);if(outs.length){const o=outs[Math.floor(Math.random()*outs.length)];D.timeout(()=>send(o,o.a===to?1:-1,COL.red),140+Math.random()*260)}
 }
}
function spawn(){
 const ts=talkers();if(!ts.length)return;
 // now and then a message leaves the board down the main bus
 if(Math.random()<.16){const ex=traces.filter(t=>t.exit);if(ex.length){send(ex[ex.length-1],1,COL.red,'exit');return}}
 if(Math.random()<.18){const ins=traces.filter(t=>!t.talk);if(ins.length){const t=ins[Math.floor(Math.random()*ins.length)];send(t,-1,Math.random()<.5?COL.green:COL.red,'reply');return}}
 const t=ts[Math.floor(Math.random()*ts.length)];send(t,Math.random()<.5?1:-1,COL.red);
}
function seed(){pulses=[];const ts=talkers();for(let i=0;i<8&&ts.length;i++){const t=ts[Math.floor(Math.random()*ts.length)];send(t,Math.random()<.5?1:-1,i%3?COL.red:COL.green);pulses[pulses.length-1].s=Math.random()*t.len*.8}
 const cs=Object.values(chips);for(let i=0;i<2;i++){const ch=cs[Math.floor(Math.random()*cs.length)];ch.led=.8;ch.ledC=i?COL.red:COL.green}}
function step(now:number,dt:number){
 for(const p of pulses)p.s+=p.v*dt;
 const done=pulses.filter(p=>p.s>=p.tr.len);pulses=pulses.filter(p=>p.s<p.tr.len);done.forEach(arrive);
 for(const ch of Object.values(chips))ch.led*=Math.exp(-dt/.38);
 if(now>nextSpawn&&pulses.length<10){spawn();nextSpawn=now+280+Math.random()*620}
 if(hover&&now-lastHoverSend>420&&hover.traces.length){lastHoverSend=now;const t=hover.traces[Math.floor(Math.random()*hover.traces.length)];send(t,t.a===hover?1:-1,COL.red)}
}
D.add(ticker.add((now,dt)=>{if(!running())return false;step(now,dt);render();return true}));
const running=()=>built&&visible&&!document.hidden&&!RM.matches;
function kick(){ticker.kick()}

/* ---------- hover / tap ---------- */
function hit(x:number,y:number){for(const ch of Object.values(chips)){const m=6;if(x>ch.x-m&&x<ch.x+ch.pw+m&&y>ch.y-m&&y<ch.y+ch.ph+m&&(ch.id==='you'||fadeFn(ch.cx,ch.cy)>.4))return ch}return null}
let tipTimer=0;
function setHover(ch: Chip|null){
 if(ch===hover)return;hover=ch;lastHoverSend=0;
 if(ch){const[a,b]=INFO[ch.id].t;tip.innerHTML='';const bb=document.createElement('b');bb.textContent=a;tip.append(bb,b);
  const tw=tip.offsetWidth,th=tip.offsetHeight;let left=Math.max(10,Math.min(W-tw-10,ch.cx-tw/2)),top=ch.y-th-14;if(top<8)top=ch.y+ch.ph+14;
  tip.style.left=left+'px';tip.style.top=top+'px';tip.classList.add('show')}
 else tip.classList.remove('show');
 if(!running())render();
}
D.on(hero,'pointermove',e=>{if(e.pointerType!=='mouse')return;const r=hero.getBoundingClientRect();setHover(hit(e.clientX-r.left,e.clientY-r.top))});
D.on(hero,'pointerleave',()=>setHover(null));
D.on(hero,'pointerdown',e=>{if(e.pointerType==='mouse')return;const r=hero.getBoundingClientRect();const ch=hit(e.clientX-r.left,e.clientY-r.top);setHover(ch);D.clear(tipTimer);if(ch)tipTimer=D.timeout(()=>setHover(null),2600)});

/* ---------- lifecycle ---------- */
D.observe(new IntersectionObserver(es=>{visible=es[0].isIntersecting;kick()})).observe(hero);
D.on(document,'visibilitychange',kick);
const onRM=()=>{pulses=[];build();kick()};RM.addEventListener('change',onRM);D.add(()=>RM.removeEventListener('change',onRM));
let rt=0,lastW=0,lastH=0;
D.observe(new ResizeObserver(()=>{const r=hero.getBoundingClientRect();if(Math.abs(r.width-lastW)<2&&Math.abs(r.height-lastH)<2)return;lastW=r.width;lastH=r.height;D.clear(rt);rt=D.timeout(()=>{pulses=[];build();kick()},built?160:0)})).observe(hero);
Promise.race([Promise.all([document.fonts.load(`500 12px ${MONO}`),document.fonts.load('600 40px "Geist Variable"')]),new Promise(r=>D.timeout(()=>r(null),1200))]).then(()=>document.fonts.ready).then(()=>{if(D.disposed)return;pulses=[];build();kick()});

return () => {
  D.dispose();
  built = false;
  pulses = [];
  bus.exit = null;
  tip.classList.remove("show");
  cv.classList.remove("on");
};
}
