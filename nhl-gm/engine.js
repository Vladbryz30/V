/* Front Office: hockey GM simulation engine. No DOM in here, so it also runs in Node for tests. */
(function(root){
'use strict';
const R=Math.random, ri=(a,b)=>a+Math.floor(R()*(b-a+1)), pick=a=>a[Math.floor(R()*a.length)], clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const gauss=(m=0,s=1)=>m+s*Math.sqrt(-2*Math.log(1-R()))*Math.cos(6.283185*R());
const lerp=(x,t)=>{if(x<=t[0][0])return t[0][1];for(let i=1;i<t.length;i++)if(x<=t[i][0]){const [a,b]=t[i-1],[c,d]=t[i];return b+(d-b)*(x-a)/(c-a)}return t[t.length-1][1]};
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=ri(0,i);[a[i],a[j]]=[a[j],a[i]]}return a};
function wpick(a,w){let s=0;for(const x of w)s+=x;let r=R()*s;for(let i=0;i<a.length;i++)if((r-=w[i])<0)return i;return a.length-1}

// abbr, city, nickname, conference, division, colour, second colour
const TEAMS=[
['BOS','Boston','Bruins','E','Atlantic','#1a1a1a','#ffb81c'],['BUF','Buffalo','Sabres','E','Atlantic','#003087','#ffb81c'],['DET','Detroit','Red Wings','E','Atlantic','#c8102e','#ffffff'],['FLA','Florida','Panthers','E','Atlantic','#041e42','#c8102e'],
['MTL','Montréal','Canadiens','E','Atlantic','#af1e2d','#192168'],['OTT','Ottawa','Senators','E','Atlantic','#b9142b','#c69214'],['TBL','Tampa Bay','Lightning','E','Atlantic','#00205b','#ffffff'],['TOR','Toronto','Maple Leafs','E','Atlantic','#00205b','#ffffff'],
['CAR','Carolina','Hurricanes','E','Metropolitan','#c8102e','#1a1a1a'],['CBJ','Columbus','Blue Jackets','E','Metropolitan','#041e42','#c8102e'],['NJD','New Jersey','Devils','E','Metropolitan','#c8102e','#1a1a1a'],['NYI','New York','Islanders','E','Metropolitan','#00468b','#f26924'],
['NYR','New York','Rangers','E','Metropolitan','#0033a0','#c8102e'],['PHI','Philadelphia','Flyers','E','Metropolitan','#d24303','#1a1a1a'],['PIT','Pittsburgh','Penguins','E','Metropolitan','#1a1a1a','#ffb81c'],['WSH','Washington','Capitals','E','Metropolitan','#c8102e','#041e42'],
['CHI','Chicago','Blackhawks','W','Central','#c8102e','#1a1a1a'],['COL','Colorado','Avalanche','W','Central','#6f263d','#236192'],['DAL','Dallas','Stars','W','Central','#00614a','#8f8f8c'],['MIN','Minnesota','Wild','W','Central','#154734','#a6192e'],
['NSH','Nashville','Predators','W','Central','#041e42','#ffb81c'],['STL','St. Louis','Blues','W','Central','#002f87','#fcb514'],['UTA','Utah','Mammoth','W','Central','#1a1a1a','#6cace4'],['WPG','Winnipeg','Jets','W','Central','#041e42','#ac162c'],
['ANA','Anaheim','Ducks','W','Pacific','#c84c02','#1a1a1a'],['CGY','Calgary','Flames','W','Pacific','#c8102e','#f1be48'],['EDM','Edmonton','Oilers','W','Pacific','#00205b','#d14520'],['LAK','Los Angeles','Kings','W','Pacific','#1a1a1a','#a2aaad'],
['SEA','Seattle','Kraken','W','Pacific','#001628','#68a2b9'],['SJS','San Jose','Sharks','W','Pacific','#006d75','#1a1a1a'],['VAN','Vancouver','Canucks','W','Pacific','#00205b','#00843d'],['VGK','Vegas','Golden Knights','W','Pacific','#333f42','#b4975a']
].map((a,i)=>({i,ab:a[0],city:a[1],nick:a[2],conf:a[3],div:a[4],c1:a[5],c2:a[6]}));
const NT=32, name=t=>TEAMS[t].city+' '+TEAMS[t].nick;
const CAPS={2026:[104,76.9],2027:[113.5,83.9]}, MINS={2026:.85,2027:.9,2028:.95,2029:1};
const capOf=y=>CAPS[y]||[Math.round(113.5*Math.pow(1.05,y-2027)*2)/2,Math.round(83.9*Math.pow(1.05,y-2027)*2)/2];
const minOf=y=>MINS[y]||Math.round((1+.05*(y-2029))*1000)/1000;
const FIRST='Liam Noah Lucas Owen Ethan Jack Mason Carter Logan Cole Ryan Tyler Connor Dylan Matt Nathan Adam Evan Luke Aiden Cam Brady Kyle Erik Oskar Elias Lars Viktor Filip Axel Hugo Anton Mikko Aleksi Eetu Juho Ville Roope Ivan Dmitri Alexei Nikita Kirill Maxim Artem Pavel Jakub Tomas Marek Petr Jan Martin Samuel Félix Mathis Antoine Zachary Gabriel Julien Will Trevor Shane Braden Riley Hayden Colby Declan Finn Nico Leon Moritz Emil Mathias'.split(' ');
const LAST='Anderson Bouchard Campbell Dawson Ellis Fraser Gauthier Hughes Ivanov Johansson Kovalenko Lindqvist MacLeod Nyman Olsen Petrov Quinn Rautio Sandstrom Tremblay Urban Virtanen Walsh Young Zeman Bergeron Carlsson Dufour Eklund Forsman Gagnon Holmberg Isaksson Jokinen Koskinen Larsson Marchuk Novak Orlov Pelletier Rask Sokolov Thompson Ulvsson Vesely Wickman Salo Hartley Brennan Cormier Delaney Everett Foster Grant Hollis Jarvinen Keller Leblanc Mercier Nilsson Osborne Poulin Reilly Stastny Toivonen Volkov Weber Zubov Hayes Kowalski Laine Morozov Rousseau Svensson Marchand-Roy Boivin Lapointe Haas Meier Dvorak Kral'.split(' ');

let G=null, byId=new Map();
const P=id=>byId.get(id);
const isF=p=>p.p!=='D'&&p.p!=='G';
const ovr=p=>p.p==='G'?Math.round(p.o):Math.round(p.p==='D'?p.o*.48+p.d*.52:p.o*.74+p.d*.26);
const yr=()=>G.year, cap=()=>capOf(G.year)[0], floor=()=>capOf(G.year)[1];
const r2=x=>Math.round(x*1000)/1000;
const team=t=>G.ps.filter(p=>p.t===t);
const nhl=t=>G.ps.filter(p=>p.t===t&&p.s==='N');
const hash=(a,b)=>{let h=(a*73856093)^(b*19349663);h=(h^(h>>>13))*1274126177;return ((h^(h>>>16))>>>0)/4294967296};

/* ---------- players ---------- */
function mk(o){const p=Object.assign({id:G.nid++,n:pick(FIRST)+' '+pick(LAST),p:'C',a:25,o:70,d:70,pt:70,t:-1,s:'A',c:null,st:[0,0,0,0,0,0],po:[0,0,0,0,0,0],h:[]},o);G.ps.push(p);byId.set(p.id,p);return p}
function genPlayer(pos,ov,age,o={}){const tilt=pos==='G'?0:gauss(0,4);const p={p:pos,a:age,f:1,o:clamp(ov+tilt,40,99),d:clamp(pos==='D'?ov-tilt:ov-tilt*2.6,40,97)};if(pos==='G')p.d=p.o;p.pt=age<27?Math.round(clamp(ov+Math.max(0,gauss((27-age)*1.6,3)),ov,97)):Math.round(ov);return mk(Object.assign(p,o))}
// share of the cap a player of this rating earns on the open market
const PAY=[[60,.0082],[66,.0105],[70,.02],[74,.038],[78,.059],[82,.082],[86,.104],[90,.13],[94,.158],[98,.19]];
function market(p){let o=ovr(p);if(p.a<=24)o+=Math.min(4,(p.pt-o)*.3);if(p.a>=33)o-=(p.a-32)*1.1;return Math.max(minOf(yr()),lerp(o,PAY)*cap()*(p.p==='G'?.82:1))}
const round5=x=>Math.max(minOf(yr()),Math.round(x*40)/40);
function contract(p,a,y,clause){p.c={a:r2(a),y,x:clause||0}}
function estContract(p){ // salaries are estimates: the league feed has none
  const o=ovr(p);if(p.a<=21||(p.a<=23&&R()<.35&&o<82))return contract(p,.95,clamp(24-p.a-ri(0,1),1,3));
  const late=p.a>=34, y=o<68?ri(1,2):late?ri(1,2):wpick([1,2,3,4,5,6,7],o>80?[1,2,3,4,4,3,3]:[4,4,3,2,1,.5,0])+1;
  const a=round5(clamp(market(p)*gauss(.88,.13),minOf(yr()),cap()*.2));contract(p,a,y,p.a>=27&&a>cap()*.045?(a>cap()*.075&&R()<.6?2:1):0)}
const isMe=p=>!!G.car&&p.id===G.car.id, focus=()=>G.car?(P(G.car.id)||{t:-1}).t:G.me;
const uf=p=>p.a>=27; // unrestricted at expiry

/* ---------- valuation ---------- */
function tv(p,t){ // trade value; a mid first-round pick is about 25
  const o=ovr(p);let e=o;if(p.p==='G')e-=2;if(p.a<=26)e=o+(p.pt-o)*lerp(p.a,[[18,.72],[21,.62],[24,.4],[26,.15]]);
  let v=Math.pow(Math.max(0,e-61),2.2)/9;if(p.a>=30)v*=clamp(1-(p.a-29)*.1,.12,1);
  if(p.c&&p.s!=='F'){const pct=(market(p)-hit(p))/cap()*100,y=Math.min(p.c.y,p.a>31?3:4);v+=pct*(pct>0?1.5:2.2)*(.6+y*.45);if(p.c.y===1&&uf(p)&&p.a>=26)v*=v>0?.72:1}
  if(p.inj>30)v*=.7;
  if(t!==undefined){const m=G.tm[t].mode;if(m<0)v*=p.a>=29?.72:p.a<=23?1.12:1;if(m>0)v*=p.a<=21&&o<72?.88:p.a>=27&&o>76?1.1:1}
  return v}
function pv(k,t){ // pick value
  const s=power(k.o),rk=G.rank?G.rank[k.o]:16;let slot=(33-rk);if(k.y>yr())slot=16+(slot-16)*Math.pow(.5,k.y-yr());if(k.slot)slot=k.slot;
  let v=k.r===1?lerp(slot,[[1,105],[2,82],[4,58],[8,40],[16,26],[32,16]]):[0,0,9,4.5,2.6,1.6,1,.6][k.r]*(1.2-slot/80);
  v*=Math.pow(.92,Math.max(0,k.y-yr()));if(t!==undefined){const m=G.tm[t].mode;v*=m<0?1.12:m>0?.88:1}return v}
const hit=p=>p.c?p.c.a*(1-(p.c.r||0)):0;
const bury=()=>minOf(yr())+.375;
function capUsed(t,s){let x=0;for(const p of G.ps)if(p.t===t&&p.c){if(p.s==='N')x+=hit(p);else if(p.s==='A')x+=Math.max(0,hit(p)-bury());}
  for(const d of G.tm[t].dead)if(d.y>0)x+=d.a;return r2(x)}
const space=t=>r2(cap()-capUsed(t));

/* ---------- lines and strength ---------- */
const FW=[.34,.28,.21,.17],DW=[.4,.34,.26];
function bestLines(t){
  const lv=p=>ovr(p)+(isMe(p)?(G.car.rel.team-50)*.08:0),a=nhl(t).filter(p=>!p.inj),by=k=>a.filter(k).sort((x,y)=>lv(y)-lv(x));
  let c=by(p=>p.p==='C'),w=by(p=>p.p==='L'||p.p==='R');const d=by(p=>p.p==='D'),g=by(p=>p.p==='G');
  let C=c.slice(0,4),W=[...w,...c.slice(4)].sort((x,y)=>lv(y)-lv(x));while(C.length<4&&W.length)C.push(W.pop());
  const star=a.find(isMe);if(star&&isF(star)&&!C.includes(star)&&W.indexOf(star)>7)W.splice(7,0,...W.splice(W.indexOf(star),1));if(star&&d.indexOf(star)>5)d.splice(5,0,...d.splice(d.indexOf(star),1));
  W=W.slice(0,8);const f=[];for(let i=0;i<4;i++){let A=W[i*2],B=W[i*2+1];if(A&&B&&(A.p==='R'||B.p==='L')&&A.p!==B.p)[A,B]=[B,A];f.push(A?A.id:0,C[i]?C[i].id:0,B?B.id:0)}
  return {f,d:[0,1,2,3,4,5].map(i=>d[i]?d[i].id:0),g:[g[0]?g[0].id:0,(g[1]||g[0]||{id:0}).id]}}
function setLines(t){ // fills holes in a hand-made lineup, or rebuilds
  const T=G.tm[t];if(t!==G.me||!T.manual||!T.ln)return T.ln=bestLines(t);
  if(T.want){const w=T.want,s=new Set();T.ln={};for(const k of ['f','d','g'])T.ln[k]=w[k].map(id=>s.has(id)?0:(s.add(id),id))} // injured regulars get their spot back
  const ok=id=>{const p=P(id);return p&&p.t===t&&p.s==='N'&&!p.inj},b=bestLines(t);
  for(const k of ['f','d','g']){const L=T.ln[k];for(let i=0;i<L.length;i++)if(!ok(L[i]))L[i]=0;
    const used=new Set([...T.ln.f,...T.ln.d]);let bench=nhl(t).filter(p=>!p.inj&&!used.has(p.id)&&(k==='f'?isF(p):k==='d'?p.p==='D':p.p==='G')).sort((x,y)=>ovr(y)-ovr(x));
    if(k==='g'){if(!L[0])L[0]=b.g.find(x=>x!==L[1])||b.g[0];if(!L[1])L[1]=b.g.find(x=>x!==L[0])||L[0]}
    else for(let i=0;i<L.length;i++)if(!L[i]&&bench.length)L[i]=bench.shift().id}
  return T.ln}
const slotO=(p,i)=>p?p.o-(i%3===1&&p.p!=='C'?4:0):52, slotD=(p,i)=>p?p.d-(i%3===1&&p.p!=='C'?4:0):52;
function rate(t){
  const T=G.tm[t],L=T.ln||setLines(t);let fo=0,fd=0,o=0,d=0;
  for(let i=0;i<12;i++){const p=P(L.f[i]),w=FW[i/3|0]/3;fo+=slotO(p,i)*w;fd+=slotD(p,i)*w}
  for(let i=0;i<6;i++){const p=P(L.d[i]),w=DW[i/2|0]/2;o+=(p?p.o:52)*w;d+=(p?p.d:52)*w}
  const g=P(L.g[0]);return {off:fo*.76+o*.24+T.coach.o,def:fd*.42+d*.58+T.coach.d,g:g?g.o:55}}
function power(t){if(!G.tm[t].pw)G.tm[t].pw=(r=>r.off*.42+r.def*.33+r.g*.25)(rate(t));return G.tm[t].pw}
function dirty(t){if(t<0)return;G.tm[t].ln=G.tm[t].manual&&t===G.me?G.tm[t].ln:null;G.tm[t].pw=0;setLines(t)}
function rankTeams(){const a=TEAMS.map(t=>t.i).sort((x,y)=>power(y)-power(x));G.rank=[];a.forEach((t,i)=>G.rank[t]=i+1);
  for(let t=0;t<NT;t++)if(t!==G.me){const pct=gp(t)>25?standingRank(t):G.rank[t];G.tm[t].mode=pct<=10?1:pct>=23?-1:0}}
const gp=t=>{const T=G.tm[t];return T.w+T.l+T.x};
const pts=t=>G.tm[t].w*2+G.tm[t].x;
const cmp=(a,b)=>pts(b)/(gp(b)||1)-pts(a)/(gp(a)||1)||G.tm[b].rw-G.tm[a].rw||(G.tm[b].gf-G.tm[b].ga)-(G.tm[a].gf-G.tm[a].ga)||a-b;
const order=f=>TEAMS.filter(f||(()=>1)).map(t=>t.i).sort(cmp);
const standingRank=t=>order().indexOf(t)+1;

/* ---------- roster upkeep ---------- */
const NEED={F:13,D:7,G:2}, grp=p=>p.p==='G'?'G':p.p==='D'?'D':'F';
function autoRoster(t){ // picks the best legal 23 under the cap; also the user's "assistant GM"
  const org=team(t),keepIR=p=>p.inj>24;
  for(const p of org)if(p.c)p.s=p.inj>24&&(p.s==='N'||p.s==='IR')?'IR':'A';
  for(const k of ['G','D','F']){let l=org.filter(p=>p.c&&p.s==='A'&&grp(p)===k&&!keepIR(p)).sort((a,b)=>(isMe(b)-isMe(a))*999+(ovr(b)+hit(b)*.12)-(ovr(a)+hit(a)*.12));
    const min=k==='F'?12:k==='D'?6:2;while(l.filter(p=>!p.inj).length<min){const q=cheap(k,t);l.push(q)}
    let n=0,h=0;for(const p of l){if(n<NEED[k]||(!p.inj&&h<min)){p.s='N';n++;if(!p.inj)h++}}}
  let over=nhl(t).length-23;if(over>0)for(const p of nhl(t).filter(p=>p.inj).slice(0,over))p.s='IR';
  // over the cap: swap costly depth for cheaper farm players, then dump contracts
  let guard=0;while(capUsed(t)>cap()&&guard++<12){
    let best=null;for(const p of nhl(t))if(!isMe(p))for(const q of org)if(q.s==='A'&&q.c&&!q.inj&&q.t===t&&grp(q)===grp(p)){const save=Math.min(hit(p),bury())-hit(q);if(save>.02){const s=(ovr(p)-ovr(q)+1)/save;if(!best||s<best[0])best=[s,p,q]}}
    if(best&&best[0]<14){best[1].s='A';best[2].s='N';continue}
    if(t===G.me)break;
    const ps=nhl(t).filter(p=>hit(p)>1.5&&p.c.x<2&&!isMe(p)).sort((a,b)=>(tv(a)/hit(a))-(tv(b)/hit(b)));const p=ps[0];if(!p)break;
    const to=shuffle(TEAMS.map(x=>x.i)).filter(x=>x!==t&&x!==G.me&&space(x)>hit(p)+1).sort((a,b)=>power(a)-power(b))[0];
    if(to===undefined){if(p.c.y)release(p);}else{move(p,to);p.s='A';news(`${name(to)} take on ${p.n} from ${TEAMS[t].nick} in a cap move.`,[t,to]);G.tm[to].fix=1}
    if(nhl(t).filter(q=>grp(q)===grp(p)).length<(grp(p)==='F'?12:6)){const q=cheap(grp(p),t);q.s='N'}}
  dirty(t);G.tm[t].fix=0}
function cheap(k,t){const min=minOf(yr());let q=G.ps.filter(p=>p.t<0&&p.s==='F'&&grp(p)===k&&!p.inj&&p.a>=20&&market(p)<1.6).sort((a,b)=>ovr(b)-ovr(a))[0];
  if(!q)q=genPlayer(k==='F'?pick(['C','L','R']):k,ri(61,66),ri(22,29));q.t=t;q.s='A';contract(q,min,1);return q}
function release(p){p.t=-1;p.s='F';p.c=null;p.ask=null}
function move(p,t){const o=p.t;p.t=t;if(o>=0)dirty(o);dirty(t)}
function problems(t=G.me){const a=nhl(t),h=a.filter(p=>!p.inj),n=k=>h.filter(p=>grp(p)===k).length,e=[];
  if(a.length>23)e.push(`${a.length} players on the active roster; the limit is 23.`);
  if(n('F')<12)e.push(`Only ${n('F')} healthy forwards; you need 12.`);if(n('D')<6)e.push(`Only ${n('D')} healthy defensemen; you need 6.`);if(n('G')<2)e.push(`Only ${n('G')} healthy goalies; you need 2.`);
  if(space(t)<0)e.push(`You are $${(-space(t)).toFixed(2)}M over the salary cap.`);return e}

/* ---------- schedule ---------- */
function schedule(){
  const g=[],T=TEAMS;const add=(a,b,n,k)=>{for(let i=0;i<n;i++)g.push((i+k)%2?[a,b]:[b,a])};
  for(let a=0;a<NT;a++)for(let b=a+1;b<NT;b++)add(a,b,T[a].conf!==T[b].conf?2:T[a].div===T[b].div?4:3,(a+b)%2);
  let left=shuffle(g),days=[];const rem=Array(NT).fill(84),last=Array(NT).fill(-9);
  for(let d=0;left.length&&d<260;d++){const used=new Set(),day=[],want=d%7===5?13:d%7===0||d%7===3?4:d%2?9:6,n=left.length>1344-1344*(d+1)/186?want+1:want-1;
    left.sort((x,y)=>(rem[y[0]]+rem[y[1]])-(rem[x[0]]+rem[x[1]])+(R()-.5)*6);const keep=[];
    for(const m of left){const [h,a]=m;if(day.length<Math.max(n,2)&&!used.has(h)&&!used.has(a)&&!(last[h]===d-1&&R()<.75)&&!(last[a]===d-1&&R()<.75)){used.add(h);used.add(a);last[h]=last[a]=d;rem[h]--;rem[a]--;day.push([h,a])}else keep.push(m)}
    left=keep;days.push(day)}
  return days}
const DAY0=y=>Date.UTC(y,9,6);
const dateOf=(d=G.day)=>new Date(DAY0(G.year)+d*864e5).toLocaleDateString('en-CA',{month:'short',day:'numeric',timeZone:'UTC'});
const deadline=()=>Math.round(G.sched.length*.81);

/* ---------- games ---------- */
function poisson(l){const e=Math.exp(-l);let k=0,p=1;do{k++;p*=R()}while(p>e);return k-1}
function play(h,a,po){
  const side=[h,a].map(t=>{const T=G.tm[t],L=T.ln||setLines(t);const b2b=T.lastDay===G.day-1;const gi=!po&&(b2b?R()<.6:R()<.17)?1:0;T.lastDay=G.day;return {t,L,r:rate(t),g:P(L.g[gi])||P(L.g[0])}});
  const xg=(A,B,home)=>3.15*Math.exp((A.r.off-76)*.024-(B.r.def-74)*.024)*clamp(1-((B.g?B.g.o:55)-79)*.0125,.7,1.4)*(home?1.04:.96);
  const X=[xg(side[0],side[1],1),xg(side[1],side[0],0)],s=X.map(poisson);let ot=0;{const m=G.car&&G.car.mo,i=m?side.findIndex(S=>S.t===focus()):-1;if(i>=0){s[i]=m.us;s[1-i]=m.them}}
  const goals=[[],[]];side.forEach((S,i)=>{for(let k=0;k<s[i];k++)goals[i].push(score(S,po))});
  const mo=G.car&&G.car.mo,mi=mo?side.findIndex(S=>S.t===focus()):-1;
  if(mi>=0){ // the key moment swings the game
    const o=1-mi,add=ids=>{const k=po?'po':'st';ids.forEach((id,i)=>{const p=P(id);if(p)p[k][i?2:1]++});goals[mi].push(ids);s[mi]++};
    if(mo.res==='g')add([G.car.id,mo.mate].filter(Boolean));else if(mo.res==='a')add([mo.mate,G.car.id]);else if(mo.res==='ga'){s[o]++;goals[o].push(score(side[o],po))}
    if(s[mi]<s[o]&&R()<.3){s[o]++;goals[o].push(score(side[o],po))}}
  if(s[0]===s[1]){ot=po?1:R()<.68?1:2;const w=R()<X[0]/(X[0]+X[1])?0:1;s[w]++;if(ot===1)goals[w].push(score(side[w],po))}
  const key=po?'po':'st';
  side.forEach((S,i)=>{const o=1-i,opp=side[o];for(const id of [...S.L.f,...S.L.d]){const p=P(id);if(p)p[key][0]++}
    if(S.g){const sa=Math.max(s[o]+12,Math.round(gauss(28.5+(X[o]-3)*3,5))),ga=s[o]-(ot===2&&s[o]>s[i]?1:0),q=S.g[key];q[0]++;if(s[i]>s[o])q[1]++;q[2]+=ga;q[3]+=sa;if(!ga)q[4]++}
    if(R()<.075)injure(S,po)});
  return {s,ot,goals}}
function score(S,po){
  const F=S.L.f,D=S.L.d,wl=[0,1,2,3].map(i=>{let x=0;for(let k=0;k<3;k++){const p=P(F[i*3+k]);x+=Math.exp(((p?p.o:55)-75)*.05)}return x*[.42,.29,.17,.12][i]});
  const l=wpick([0,1,2,3],wl),dp=wpick([0,1,2],[.42,.34,.24]),u=[F[l*3],F[l*3+1],F[l*3+2],D[dp*2],D[dp*2+1]].map(P).filter(Boolean);if(!u.length)return [0];
  const k=po?'po':'st',w=u.map(p=>Math.exp((p.o-75)*.043)*(p.p==='D'?.25:p.p==='C'?.92:1.05));const i=wpick(u,w),g=u.splice(i,1)[0];g[k][1]++;const out=[g.id];
  const n=R()<.06?0:R()<.2?1:2;for(let j=0;j<n&&u.length;j++){const q=u.splice(wpick(u,u.map(p=>Math.exp((p.o-75)*.047)*(p.p==='D'?.8:p.p==='C'?1.3:1))),1)[0];q[k][2]++;out.push(q.id)}return out}
const HURT=['upper-body injury','lower-body injury','knee injury','concussion','shoulder injury','broken foot','wrist injury','groin strain'];
function injure(S,po){const id=pick([...S.L.f,...S.L.d,...(S.g&&R()<.4?[S.g.id]:[])]),p=P(id);if(!p||p.inj)return;p.inj=Math.max(2,Math.round(Math.exp(gauss(2.3,.95))));p.inj=Math.min(p.inj,170);p.iw=pick(HURT);
  if(S.t===G.me||isMe(p))news(`${isMe(p)?'You are':p.n+' is'} out about ${p.inj} days with ${/^[aeiou]/.test(p.iw)?'an':'a'} ${p.iw}.`,[S.t],1);if(S.t!==G.me)G.tm[S.t].fix=1;dirty(S.t)}
function heal(){for(const p of G.ps)if(p.inj&&--p.inj<=0){p.inj=0;if(p.t===G.me||isMe(p))news(isMe(p)?'You are healthy again.':`${p.n} is healthy again${p.s==='IR'?' and can come off injured reserve':''}.`,[p.t],1);if(p.t>=0){if(p.t!==G.me)G.tm[p.t].fix=1;dirty(p.t)}}}

/* ---------- news ---------- */
function news(s,ts=[],mine=0){G.news.unshift({d:G.phase==='reg'||G.phase==='po'?dateOf():({draft:'Draft',resign:'June',fa:'July'})[G.phase]||'Camp',s,ts,m:mine||ts.includes(focus())?1:0});if(G.news.length>160)G.news.length=160}

/* ---------- new game ---------- */
function newGame(me,data){
  G={v:1,me,year:2026,nid:1,ps:[],tm:[],news:[],offers:[],picks:[],day:0,phase:'reg',hist:[],won:0,scout:25,real:!!data,block:[]};byId=new Map();
  for(let t=0;t<NT;t++)G.tm.push({w:0,l:0,x:0,rw:0,gf:0,ga:0,l10:'',dead:[],mode:0,ln:null,coach:mkCoach(),pw:0});
  for(let y=2027;y<2030;y++)for(let t=0;t<NT;t++)for(let r=1;r<8;r++)G.picks.push({id:G.nid++,y,r,o:t,t});
  if(data)loadReal(data);else for(let t=0;t<NT;t++){const q=gauss(0,1.7);
    ['C','L','R','C','R','L','C','L','R','C','L','R','L'].forEach((k,i)=>genPlayer(k,clamp(gauss(88-i*1.75+q,2.6),62,95),ri(20,35),{t}));
    [0,1,2,3,4,5,6].forEach(i=>genPlayer('D',clamp(gauss(85-i*2.4+q,2.4),62,94),ri(21,35),{t}));genPlayer('G',clamp(gauss(83+q,4),72,95),ri(23,35),{t});genPlayer('G',clamp(gauss(75,2.5),68,82),ri(23,36),{t})}
  for(let t=0;t<NT;t++){const farm=team(t).length;for(let i=farm;i<38;i++){const k=pick(['C','L','R','D','D','L','R','C','D','G']);genPlayer(k,clamp(gauss(62,3.5),52,71),ri(19,27),{t})}}
  for(const p of G.ps)if(p.t>=0&&!p.c){estContract(p);p.s='A'}
  for(let i=0;i<70;i++){const p=genPlayer(pick(['C','L','R','D','D','L','R','G']),clamp(gauss(67,3),58,75),ri(24,37));p.s='F'}
  // squeeze estimated salaries so that every club starts under the cap with some room
  for(let t=0;t<NT;t++){autoFit(t);autoRoster(t)}
  rankTeams();newDraftClass(data);startSeason();
  const T=TEAMS[me];if(T)news(`${T.city} names you general manager.`,[me],1);return G}
function mkCoach(){return {n:pick(FIRST)+' '+pick(LAST),o:Math.round(gauss(0,1.1)*10)/10,d:Math.round(gauss(0,1.1)*10)/10,dev:Math.round(clamp(gauss(1,.25),.5,1.6)*100)/100,y:0}}
function autoFit(t){const l=team(t).filter(p=>p.c).sort((a,b)=>ovr(b)-ovr(a));const top=[...l.filter(isF).slice(0,13),...l.filter(p=>p.p==='D').slice(0,7),...l.filter(p=>p.p==='G').slice(0,2)];
  const want=cap()*(.93+R()*.055),min=minOf(yr());let sum=top.reduce((s,p)=>s+p.c.a,0);if(sum<want&&sum>cap()*.8)return;const base=top.length*min,k=(want-base)/(sum-base);if(k<1||sum<cap()*.75)for(const p of l)p.c.a=r2(Math.min(cap()*.2,min+(p.c.a-min)*Math.min(k,1.25)))}

/* ---------- real players: turn stats into ratings ---------- */
const age=(b,y)=>{const [Y,M,D]=b.split('-').map(Number);return y-Y-(M>9||(M===9&&D>15)?1:0)};
function real(row,extra){ // [name,pos,birth,gp,g,a,pm,toiMin,draftOverall] or goalie [name,'G',birth,gp,sv,sa,0,0,draftOverall]
  const [n,pos,b,gpl,x1,x2,pm,toi,dr]=row,a=clamp(age(b,2026),18,44);let o,d;
  if(pos==='G'){const sv=((x1||0)*(x2||0)+.893*900)/((x2||0)+900);o=lerp(sv,[[.875,66],[.888,73],[.9,80],[.91,87],[.92,94]])+lerp(gpl||0,[[0,-9],[15,-4],[45,1],[90,3]]);d=o}
  else if(gpl>=8){const k=gpl/(gpl+14),D=pos==='D',ppg=((x1+x2)/gpl)*k+(D?.18:.28)*(1-k);
    o=D?lerp(ppg,[[.05,60],[.2,67],[.35,74],[.55,82],[.8,90],[1.1,97]]):lerp(ppg,[[.1,62],[.25,68],[.45,75],[.7,82],[.95,88],[1.2,93],[1.6,99]]);
    d=(D?lerp(toi,[[13,63],[17,71],[20,77],[23,84],[26,90]]):lerp(toi,[[8,62],[12,69],[15,74],[18,79],[21,84]]))+clamp((pm||0)/gpl*k*12,-4,4)}
  else{const q=lerp(dr||150,[[1,72],[5,69],[15,66],[40,63],[200,59]])+clamp((a-19)*1.1,-1,5);o=q+gauss(0,1.5);d=q+gauss(0,1.5)}
  const p=mk(Object.assign({n,p:pos,a,o:clamp(o,45,99),d:clamp(d,45,97),pt:0},extra));const v=ovr(p),bon=lerp(dr||230,[[1,9],[5,7],[15,5],[32,3.5],[100,1.5],[230,0]]);
  p.pt=Math.round(a>=27?v:clamp(v+lerp(a,[[18,11],[20,8],[23,4],[26,1]])*(.6+bon/9)+gauss(0,1.2),v,98));return p}
function loadReal(D){TEAMS.forEach(T=>{const x=D.teams[T.ab];if(!x)return;for(const r of x.roster)real(r,{t:T.i});for(const r of (x.prospects||[]).slice(0,20))real(r,{t:T.i})})}

/* ---------- season flow ---------- */
function startSeason(){
  G.phase='reg';G.day=0;G.sched=schedule();G.res=[];G.po=null;G.scout=25;G.offers=[];G.dl=0;G.awards=null;
  for(const T of G.tm)Object.assign(T,{w:0,l:0,x:0,rw:0,gf:0,ga:0,l10:'',lastDay:-9});
  for(const p of G.ps){p.st=[0,0,0,0,0,0];p.po=[0,0,0,0,0,0]}
  rankTeams();if(G.car||G.me<0)return;const k=G.rank[G.me];G.goal=k<=5?['Win two playoff rounds',2]:k<=12?['Win a playoff round',1]:k<=20?['Make the playoffs',0]:['Finish 24th or better',-1];if(G.own===undefined)G.own=60;
  news(`Owner's goal for ${G.year}-${(G.year+1)%100}: ${G.goal[0].toLowerCase()}.`,[G.me],1)}
function day(){ // one calendar day of the season or playoffs; returns the user's game if any
  let mine=null;heal();
  for(let t=0;t<NT;t++)if(t!==G.me&&(G.tm[t].fix||nhl(t).length>23))autoRoster(t);dirty(G.me);
  if(G.phase==='reg'){
    for(const [h,a] of G.sched[G.day]||[]){const r=play(h,a),[x,y]=r.s;const H=G.tm[h],A=G.tm[a];H.gf+=x;H.ga+=y;A.gf+=y;A.ga+=x;
      const w=x>y?H:A,l=x>y?A:H;w.w++;if(r.ot<2)w.rw++;if(r.ot)l.x++;else l.l++;w.l10=(w.l10+'W').slice(-10);l.l10=(l.l10+(r.ot?'O':'L')).slice(-10);
      G.res.push([G.day,h,a,x,y,r.ot]);if(h===focus()||a===focus())mine={h,a,...r,day:G.day}}
    G.day++;
    if(G.day%6===0){rankTeams();if(G.day<deadline()){aiTrade();if(G.day>8)offerUser()}}
    if(G.day===deadline()-1){for(let i=0;i<7;i++)aiTrade();offerUser();offerUser();news('The trade deadline is tomorrow.',[],1)}
    if(G.day===deadline())news('The trade deadline has passed. Trades are closed until the playoffs end.',[],1);
    G.offers=G.offers.filter(o=>o.till>G.day&&G.day<deadline());
    if(G.day%30===0&&!G.car)mood();
    if(G.day>=G.sched.length)startPlayoffs()}
  else if(G.phase==='po')mine=poDay();
  if(mine)G.last=mine;return mine}
function mood(){const r=standingRank(G.me),want=[0,16,10,6][G.goal[1]+1]||24;G.own=clamp(G.own+clamp((want-r)*.25,-4,4),0,100)}

/* playoffs */
function field16(){const out=[];for(const c of ['E','W']){const divs=[...new Set(TEAMS.filter(t=>t.conf===c).map(t=>t.div))].map(d=>order(t=>t.div===d));
  const top=divs.map(d=>d.slice(0,3)),wc=[...divs[0].slice(3),...divs[1].slice(3)].sort(cmp).slice(0,2);const f=cmp(top[0][0],top[1][0])<0?0:1;
  out.push([top[f][0],wc[1]],[top[f][1],top[f][2]],[top[1-f][0],wc[0]],[top[1-f][1],top[1-f][2]])}return out}
function startPlayoffs(){G.reg=order();G.phase='po';const f=field16();G.po={r:0,rounds:[f.map(([a,b])=>({a,b,w:[0,0],g:[]}))]};
  const inn=f.flat();G.poin=inn;award();news(inn.includes(focus())?'You are in the playoffs.':'Your season is over. You missed the playoffs.',[focus()],1)}
function poDay(){let mine=null;const rd=G.po.rounds[G.po.r];
  for(const s of rd){if(Math.max(...s.w)>=4)continue;const n=s.w[0]+s.w[1],home=[0,0,1,1,0,1,0][n],h=home?s.b:s.a,a=home?s.a:s.b,r=play(h,a,1),aw=(r.s[0]>r.s[1])===(h===s.a);s.w[aw?0:1]++;s.g.push([h,a,...r.s,r.ot]);
    if(h===focus()||a===focus())mine={h,a,...r,po:1};
    if(Math.max(...s.w)===4){const W=aw?s.a:s.b,L=aw?s.b:s.a;if(L===focus()||W===focus()||G.po.r>=2)news(`${name(W)} beat ${name(L)} in ${s.w[0]+s.w[1]} games.`,[W,L])}}
  G.day+=2;for(const p of G.ps)if(p.inj>1)p.inj--;
  if(rd.every(s=>Math.max(...s.w)>=4)){const w=rd.map(s=>s.w[0]>3?s.a:s.b);if(w.length===1)return champ(w[0],rd[0]),mine;
    const nx=[];for(let i=0;i<w.length;i+=2){const [a,b]=[w[i],w[i+1]].sort(cmp);nx.push({a,b,w:[0,0],g:[]})}G.po.rounds.push(nx);G.po.r++}
  return mine}
function roundsWon(t){if(!G.po)return -1;let n=G.poin.includes(t)?0:-1;for(const r of G.po.rounds)for(const s of r)if(Math.max(...s.w)===4&&(s.w[0]===4?s.a:s.b)===t)n++;return n}
function award(){const sk=G.ps.filter(p=>p.p!=='G'&&p.st[0]>40),go=G.ps.filter(p=>p.p==='G'&&p.st[0]>=30),top=(l,f)=>l.slice().sort((a,b)=>f(b)-f(a))[0],pt=p=>p.st[1]+p.st[2],w=(n,p,s)=>p&&{n,p:p.id,nm:p.n,t:p.t,s};
  const sv=p=>1-p.st[2]/(p.st[3]||1),ross=top(sk,pt),hart=top(sk,p=>pt(p)+(33-G.reg.indexOf(p.t))*.7+(isMe(p)?(G.car.rel.media-50)*.2:0)),roc=top(sk,p=>p.st[1]),nor=top(sk.filter(p=>p.p==='D'),p=>pt(p)+p.d*.6),vez=top(go,p=>sv(p)*1000+p.st[0]*.3),cal=top(sk.filter(p=>p.a<=22&&!p.h.length&&p.o<88),pt),s=p=>p&&`${p.st[1]} G, ${p.st[2]} A`;
  G.awards=[w('Hart (MVP)',hart,s(hart)),w('Art Ross (points)',ross,ross&&pt(ross)+' points'),w('Rocket Richard (goals)',roc,roc&&roc.st[1]+' goals'),w('Norris (defenseman)',nor,s(nor)),w('Vezina (goalie)',vez,vez&&sv(vez).toFixed(3).slice(1)+' save pct'),w('Calder (rookie)',cal,s(cal))].filter(Boolean)}
function champ(t,s){
  const c=G.ps.filter(p=>p.t===t&&p.po[0]).sort((a,b)=>(b.p==='G'?b.po[1]*1.35:b.po[1]+b.po[2])-(a.p==='G'?a.po[1]*1.35:a.po[1]+a.po[2]))[0];if(c)G.awards.push({n:'Conn Smythe (playoff MVP)',p:c.id,nm:c.n,t,s:c.p==='G'?c.po[1]+' wins':`${c.po[1]} G, ${c.po[2]} A`});
  news(`${name(t)} win the Stanley Cup!`,[t],1);if(t===G.me)G.won++;
  if(G.car){const f=focus(),M=G.tm[f],me=P(G.car.id);if(f===t)G.car.cups++;G.hist.unshift({y:G.year,champ:t,me:f,rec:`${M.w}-${M.l}-${M.x}`,pts:pts(f),rk:G.reg.indexOf(f)+1,rw:roundsWon(f),po:me.po.slice(),aw:G.awards});
    for(const p of G.ps)if(p.st[0]){p.h.unshift([G.year,p.t,p.st[0],p.st[1],p.st[2],p.st[3]]);if(p.h.length>12&&!isMe(p))p.h.length=12}G.phase='done';return}
  const rw=roundsWon(G.me),rk=G.reg.indexOf(G.me)+1,need=G.goal[1];let dl;if(need<0)dl=rk<=16?25:rk<=24?12:-14;else dl=rw>=need?12+(rw-need)*6:-(need-rw)*11-(rw<0?6:0);if(t===G.me)dl=45;
  G.own=clamp(G.own+dl,0,100);const M=G.tm[G.me];
  G.hist.unshift({y:G.year,rec:`${M.w}-${M.l}-${M.x}`,pts:pts(G.me),rk,rw,champ:t,me:G.me,goal:G.goal[0],met:dl>0,own:Math.round(G.own),aw:G.awards});
  for(const p of G.ps)if(p.st[0]){p.h.unshift([G.year,p.t,p.st[0],p.st[1],p.st[2],p.st[3]]);if(p.h.length>12)p.h.length=12}
  G.fired=G.own<18;G.phase='done'}

/* ---------- draft ---------- */
function newDraftClass(data){
  G.cls=[];const rk=data&&data.draft&&G.year===2026?data.draft:[];
  for(let i=0;i<230;i++){const tal=lerp(i,[[0,92],[2,88],[8,83.5],[20,79],[40,74.5],[80,70],[150,66],[230,62]]),r=rk[i];
    const pos=r?r[1]:pick(['C','L','R','D','D','C','L','R','D','G']),pt=clamp(gauss(tal,2.4+i*.022),55,98),ov=clamp(pt-gauss(20,2.6)+(i<3?6:i<10?3:0),45,76);
    const p=genPlayer(pos,ov,18);p.pt=Math.round(Math.max(pt,ov));p.s='D';if(r){p.n=r[0];p.f=0}p.fog=Math.round(gauss(0,4.2)*10)/10;p.fw=5;G.cls.push(p.id)}
  G.cls.sort((a,b)=>seen(P(b))-seen(P(a)))}
// What your scouts report. Your own players are well known; everyone else is a guess until you send a scout.
const known=p=>p.s!=='D'&&(p.t===G.me||p.sk===G.year);
const seen=p=>p.s==='D'?p.pt+(p.fog||0):p.a>=27?ovr(p):known(p)?p.pt:Math.max(ovr(p),p.pt+Math.round((hash(p.id,G.year)-.5)*9));
const spread=p=>p.s==='D'?p.fw:known(p)?1.5:4.5;
const scouted=p=>p.s==='D'?p.fw<=1:known(p);
function path(p,top){let o=ovr(p);const out=[[p.a,o]];for(let a=p.a+1;a<=28;a++){if(a<=27)o+=Math.max(0,top-o)*lerp(a,[[19,.2],[21,.3],[23,.34],[26,.4]]);out.push([a,o])}return out}
const ROLE={F:[[92,'Superstar'],[87,'First-line star'],[82,'First-line forward'],[77,'Second-line forward'],[72,'Third-line forward'],[68,'Fourth-line forward']],D:[[91,'Norris Trophy contender'],[86,'Number one defenseman'],[81,'Top-pair defenseman'],[76,'Second-pair defenseman'],[70,'Third-pair defenseman']],G:[[89,'Elite starter'],[83,'Number one goalie'],[78,'Shares the net'],[72,'Backup goalie']]};
const role=(p,v)=>(ROLE[grp(p)].find(r=>v>=r[0])||[0,'Minor leaguer'])[1];
function report(p){const s=seen(p),w=spread(p),o=ovr(p),lo=Math.max(o,Math.round(s-w)),hi=Math.max(o,Math.min(99,Math.round(s+w))),i=G.cls.indexOf(p.id);let slot=null;
  if(i>=0){const r=G.cls.map(P).sort((a,b)=>seen(b)-seen(a)).indexOf(p)+1,d=Math.max(1,Math.round(r*.3));slot=[Math.max(1,r-d),r+d]}
  return {lo,hi,best:role(p,hi),likely:role(p,Math.max(o,s-1)),low:path(p,lo),high:path(p,hi),slot,done:scouted(p)}}
function scoutP(id){const p=P(id);if(G.scout<1||!p||scouted(p))return false;G.scout--;if(p.s!=='D'){p.sk=G.year;return true}p.fog=Math.round(p.fog*.4*10)/10;p.fw=p.fw>3?2.5:1;return true}
function startDraft(){
  if(G.phase!=='done')return;const out=G.reg.slice().reverse().filter(t=>!G.poin.includes(t));
  const W=[18.5,13.5,11.5,9.5,8.5,7.5,6.5,6,5,3.5,3,2.5,2,1.5,.5,.5];let ord=out.slice(),won=[];
  for(let k=0;k<2;k++){let i;do i=wpick(out,W);while(won.includes(out[i]));won.push(out[i]);const from=ord.indexOf(out[i]),to=Math.max(k,from-10);ord.splice(from,1);ord.splice(to,0,out[i])}
  const cup=G.hist[0].champ,fin=G.po.rounds[3][0],lose=fin.a===cup?fin.b:fin.a,rest=G.reg.slice().reverse().filter(t=>G.poin.includes(t)&&t!==cup&&t!==lose).sort((a,b)=>roundsWon(a)-roundsWon(b)||cmp(b,a));
  const full=[...ord,...rest,lose,cup],Y=G.year+1,list=[];
  for(let r=1;r<8;r++)full.forEach((o,i)=>{const k=G.picks.find(k=>k.y===Y&&k.r===r&&k.o===o);if(k){k.slot=i+1;list.push(k.id)}});
  G.phase='draft';G.dr={list,at:0,log:[],lot:won};G.block=[];news(`${name(ord[0])} will pick first overall.`,[ord[0]])}
const pk=id=>G.picks.find(k=>k.id===id);
function draftPick(id){ // id given: user's choice
  const k=pk(G.dr.list[G.dr.at]);if(!k)return;const av=G.cls;
  if(!id){let best=-1e9;for(const x of av.slice(0,14)){const p=P(x),s=p.pt+(p.fog||0)*.7+gauss(0,1.6)-(p.p==='G'?3:0);if(s>best){best=s;id=x}}}
  const p=P(id);G.cls=av.filter(x=>x!==id);p.t=k.t;p.s='A';contract(p,r2(minOf(G.year+1)+(k.r<3?.175:.06)),3);p.el=1;p.dr=[G.year+1,G.dr.at+1,k.t];delete p.fog;delete p.fw;
  G.dr.log.push([G.dr.at+1,k.t,id]);if(k.t===G.me||G.dr.at===0)news(`${name(k.t)} draft ${p.n} (${p.p}) at number ${G.dr.at+1}.`,[k.t]);G.dr.at++;if(G.dr.at>=G.dr.list.length)endDraft()}
function draftTo(){while(G.phase==='draft'&&pk(G.dr.list[G.dr.at]).t!==G.me)draftPick()}
function endDraft(){
  for(const id of G.cls)kill(id);G.cls=[];const y=G.year+1;G.picks=G.picks.filter(k=>k.y!==y);for(let t=0;t<NT;t++)for(let r=1;r<8;r++)G.picks.push({id:G.nid++,y:y+3,r,o:t,t});
  G.phase='resign';for(const p of G.ps)p.pat=0}
function kill(id){byId.delete(id);G.ps=G.ps.filter(p=>p.id!==id)}

/* ---------- contracts ---------- */
const expiring=t=>team(t).filter(p=>p.c&&p.c.y===1);
function wants(p,t){ // the player's asking price from club t
  const own=p.t===t,rfa=own&&!uf(p);let m=market(p)*(.94+hash(p.id,G.year)*.2);if(rfa)m*=p.a<=23?.8:.9;
  const k=G.rank[t];m*=1+(k-16)*.0035;if(own)m*=.97;if(p.s==='F')m*=G.phase==='fa'?Math.max(.55,1.03-.035*(G.fad||0)):.72;
  if(G.phase==='reg'&&own)m*=1.03;const y=ovr(p)<69?ri2(p,1,2):p.a>=35?1:p.a>=32?ri2(p,2,3):rfa&&hash(p.id,3)<.4?ri2(p,2,3):ri2(p,4,7);return {a:round5(Math.min(m,cap()*.2)),y:Math.min(y,maxY(p,t)),rfa}}
const ri2=(p,a,b)=>a+Math.floor(hash(p.id,G.year+7)*(b-a+1));
const maxY=(p,t)=>p.t===t?7:6;
function likes(p,t,a,y){const w=wants(p,t);return a/w.a-Math.abs(y-w.y)*(ovr(p)<69?.02:.028)}
const feel=x=>x>=1?'Will sign':x>=.95?'Close':x>=.85?'Wants more':'Insulted';
const contracts=t=>team(t).filter(p=>p.c&&!(p.a<20&&p.s==='A')).length;
function canPay(t,a,same){const lim=cap()*(G.phase==='reg'||G.phase==='po'?1:1.1);return capUsed(t)-(same||0)+a<=lim}
function offerDeal(p,a,y){ // user's offer to own player or an in-season free agent
  const t=G.me,own=p.t===t;a=r2(a);if(!own&&p.s!=='F')return [0,'That player is under contract elsewhere.'];
  if(a<minOf(G.year+(own?1:0)))return [0,`The league minimum is $${minOf(G.year+(own?1:0))}M.`];if(a>cap()*.2)return [0,`The most a player can earn is $${(cap()*.2).toFixed(1)}M.`];
  if(y>maxY(p,t)||y<1)return [0,`The longest term allowed is ${maxY(p,t)} years.`];
  if(!own&&contracts(t)>=50)return [0,'You already have 50 contracts, the limit.'];if(!own&&!canPay(t,a))return [0,'You do not have the cap space.'];
  if((p.pat||0)>=4)return [0,`${p.n}'s agent has ended talks for now.`];
  const x=likes(p,t,a,y);if(x>=.995){sign(p,t,a,y,own);return [1,`${p.n} signs for ${y} year${y>1?'s':''} at $${a.toFixed(2)}M.`]}
  p.pat=(p.pat||0)+(x<.85?2:1);return [0,p.pat>=4?`${p.n}'s agent ends talks.`:feel(x)==='Insulted'?`${p.n} is insulted by that offer.`:`${p.n} says no, but keeps listening.`]}
function sign(p,t,a,y,ext){const x=p.a>=27&&a>cap()*.05?(a>cap()*.08?2:1):0;if(ext&&p.c){p.nx={a,y,x};p.el=0}else{p.t=t;p.s='A';p.el=0;contract(p,a,y,x);if(G.phase==='reg'&&t===G.me&&nhl(t).length<23&&space(t)>=a-bury())p.s='N';dirty(t)}
  p.pat=0;if(ovr(p)>=74||t===G.me)news(`${name(t)} ${ext?'extend':'sign'} ${p.n}: ${y} year${y>1?'s':''}, $${a.toFixed(2)}M a year.`,[t])}
function endResign(){ // AI clubs settle their own players, contracts roll over, the market opens
  for(let t=0;t<NT;t++)if(t!==G.me){let com=nextCommit(t);const nc=capOf(G.year+1)[0];
    for(const p of expiring(t).filter(p=>!p.nx&&!isMe(p)).sort((a,b)=>ovr(b)-ovr(a))){const w=wants(p,t),o=ovr(p),pr=uf(p)?(o>=84?.72:o>=72?.45:.2):(o>=66||p.pt>=74?.97:.25);if(R()<pr&&com+w.a<nc*.97){p.nx={a:w.a,y:w.y,x:p.a>=27&&w.a>cap()*.05?1:0};com+=w.a;if(o>=82)news(`${name(t)} extend ${p.n}: ${w.y} years, $${w.a.toFixed(2)}M a year.`,[t])}}}
  const lost=[];for(const p of G.ps)if(p.t>=0&&p.c){
    if(p.el&&p.a<=19&&p.s==='A'&&!p.st[0]&&p.c.y===3){continue} // entry-level slide
    if(--p.c.y<=0){if(p.nx){p.c=Object.assign({},p.nx);delete p.nx;p.el=0}else{if(p.t===G.me)lost.push(p.n);p.was=p.t;release(p)}}}
  for(const T of G.tm)T.dead=T.dead.filter(d=>--d.y>0);
  G.year++;progress();G.phase='fa';G.fad=0;G.bids={};if(lost.length)news(`Leaving as free agents: ${lost.join(', ')}.`,[G.me],1);
  for(let t=0;t<NT;t++)dirty(t);rankTeams();news(`The salary cap rises from $${capOf(G.year-1)[0]}M to $${cap()}M. Free agency opens.`,[],1)}
function nextCommit(t){let s=0;for(const p of team(t))if(p.c){if(p.nx)s+=p.nx.a;else if(p.c.y>1&&(ovr(p)>=67||p.c.a>1.3))s+=hit(p)}for(const d of G.tm[t].dead)if(d.y>1)s+=d.a;return s}
function progress(){
  const gone=[];for(const p of G.ps){if(isMe(p)){p.a++;p.inj=0;if(p.s==='IR')p.s='A';const A=G.car.at,k=lerp(p.a,[[29,0],[31,.8],[34,2],[37,3.4],[41,5]]);for(const x in A)A[x]=clamp(A[x]-k*(x==='ska'?1.4:x==='iq'?0:1),40,99);G.car.en=100;carSync();continue}p.a++;p.pat=0;p.inj=0;if(p.s==='IR')p.s='A';const dev=p.t>=0?G.tm[p.t].coach.dev:.9,o=ovr(p);let dl;
    if(p.a<=26){const room=Math.max(0,p.pt-o);dl=room*lerp(p.a,[[19,.2],[21,.3],[23,.34],[26,.4]])*dev*clamp(gauss(1,.45),-.2,2)+gauss(0,.7);p.pt=Math.round(clamp(p.pt+gauss(-.35,1.5),o,98))}
    else{const g=p.p==='G'?2:0;dl=lerp(p.a-g,[[27,.3],[29,0],[31,-.7],[33,-1.4],[35,-2.2],[38,-3.4],[42,-5]])+gauss(0,1.2);}
    p.o=clamp(p.o+dl+gauss(0,.5),40,99);p.d=clamp(p.p==='G'?p.o:p.d+dl*.9+gauss(0,.5),40,97);p.pt=Math.max(p.pt,ovr(p));if(p.a>=27)p.pt=ovr(p);
    if((p.a>=36&&(ovr(p)<71||R()<(p.a-35)*.09))||(p.s==='F'&&p.a>30&&ovr(p)<62)||(p.a>=25&&ovr(p)<58&&p.t!==G.me)){gone.push(p)}}
  for(let t=0;t<NT;t++)if(t!==G.me){const l=G.ps.filter(p=>p.t===t&&!gone.includes(p)).sort((a,b)=>ovr(b)+b.pt*.8-ovr(a)-a.pt*.8);gone.push(...l.slice(44).filter(p=>!isMe(p)&&p.c&&p.c.a<1.4&&p.c.x!==2))}
  gone.push(...G.ps.filter(p=>p.t<0&&p.s==='F'&&!isMe(p)&&!gone.includes(p)).sort((a,b)=>ovr(b)-ovr(a)).slice(110));
  for(const p of G.ps){p.o=Math.round(p.o*10)/10;p.d=Math.round(p.d*10)/10}
  for(const p of gone){if(p.h.length>3&&p.a>=35)news(`${p.n} retires at ${p.a}.`,p.t>=0?[p.t]:[]);kill(p.id)}
  // shallow pool upkeep
  for(let i=G.ps.filter(p=>p.t<0&&p.s==='F').length;i<70;i++){const p=genPlayer(pick(['C','L','R','D','D','L','R','G']),clamp(gauss(65.5,2.5),58,72),ri(23,32));p.s='F'}}
/* free agency: offers are weighed overnight */
function bid(id,a,y){const p=P(id);if(!canPay(G.me,a))return 'You do not have the cap space.';if(contracts(G.me)>=50)return 'You already have 50 contracts, the limit.';if(a<minOf(yr())||a>cap()*.2)return 'That salary is not allowed.';if(y<1||y>6)return 'The longest term allowed is 6 years.';G.bids[id]={a:r2(a),y};return ''}
function faDay(){
  G.fad++;const out=[],room=TEAMS.map(t=>t.i===G.me?0:cap()*.985-capUsed(t.i)),need=TEAMS.map(t=>{const l=team(t.i).filter(p=>p.c);return {F:13-l.filter(p=>isF(p)&&ovr(p)>=69).length,D:7-l.filter(p=>p.p==='D'&&ovr(p)>=69).length,G:2-l.filter(p=>p.p==='G'&&ovr(p)>=72).length}});
  const nh=TEAMS.map(t=>{const l=team(t.i).filter(p=>p.c&&p.s!=='IR').sort((a,b)=>ovr(b)-ovr(a));const top=[...l.filter(isF).slice(0,13),...l.filter(p=>p.p==='D').slice(0,7),...l.filter(p=>p.p==='G').slice(0,2)];return top.reduce((s,p)=>s+hit(p),0)+G.tm[t.i].dead.reduce((s,d)=>s+d.a,0)});
  for(let t=0;t<NT;t++)if(t!==G.me)room[t]=cap()*.985-nh[t];
  for(const p of G.ps.filter(p=>p.t<0&&p.s==='F').sort((a,b)=>ovr(b)-ovr(a))){
    const o=ovr(p),mine=G.bids[p.id];if(o<66&&!mine)continue;let best=null;
    if(R()<(o>=80?.75:o>=74?.5:.3)||mine)for(let t=0;t<NT;t++){if(t===G.me)continue;const k=grp(p),n=need[t][k];if(room[t]<minOf(yr())+.4||(n<=0&&!(o>=78&&k!=='G'&&n>-3))||(o<70&&n<=0))continue;if(R()<.55)continue;
      const w=wants(p,t),a=round5(w.a*gauss(1,.05)*(n>1?1.03:1));if(a>room[t])continue;const s=likes(p,t,a,w.y)+gauss(0,.03);if(!best||s>best.s)best={t,a,y:w.y,s}}
    if(mine){const s=likes(p,G.me,mine.a,mine.y);if(s>=.96&&(!best||s+gauss(0,.02)>=best.s)&&canPay(G.me,mine.a)){sign(p,G.me,mine.a,mine.y);out.push([p.n,1]);delete G.bids[p.id];continue}
      if(best&&best.s>=.97){out.push([p.n,0,best.t]);delete G.bids[p.id]}else{out.push([p.n,2]);if(s<.96)delete G.bids[p.id];continue}}
    if(best&&best.s>=.97){sign(p,best.t,best.a,best.y);room[best.t]-=best.a;need[best.t][grp(p)]--}}
  if(G.fad%2===0){aiTrade();aiTrade();if(G.fad<9)offerUser()}
  return out}
function endFA(){for(let t=0;t<NT;t++)if(t!==G.me){trim(t);autoRoster(t)}for(let i=0;i<3;i++)faLeft();rankTeams();G.offers=[];newDraftClass();startSeason();dirty(G.me)}
function faLeft(){for(let t=0;t<NT;t++)if(t!==G.me&&space(t)>2){const p=G.ps.filter(p=>p.t<0&&p.s==='F'&&ovr(p)>=71&&market(p)*.7<space(t)-1).sort((a,b)=>ovr(b)-ovr(a))[0];if(p&&R()<.6){sign(p,t,round5(market(p)*.68),1);autoRoster(t)}}}
function trim(t){const l=team(t).filter(p=>p.s==='A'&&!p.dr);const max=46;let n=team(t).length-max;for(const p of l.sort((a,b)=>(ovr(a)+a.pt)-(ovr(b)+b.pt))){if(n--<=0)break;if(p.c.a<1.3)release(p)}}
function cut(p){if(p.t!==G.me||p.s!=='A'||ovr(p)>=69||p.c.a>1.4||p.nx)return [0,'Only low-paid farm players can be released.'];const n=p.n;release(p);return [1,`${n} is released.`]}
function buyout(p){const y=G.year,yo=p.a<26,left=p.c.y-(G.phase==='resign'?1:0),a=r2(p.c.a*(yo?1/3:2/3)*.5);return {a,y:left*2,left}}
function doBuyout(p){const b=buyout(p);if(!(G.phase==='resign'||G.phase==='fa')||b.left<1)return 'Buyouts are only open after the draft and during free agency.';if(p.inj>0)return 'You cannot buy out an injured player.';
  G.tm[p.t].dead.push({n:p.n+' buyout',a:b.a,y:b.y+(G.phase==='resign'?1:0)});news(`${name(p.t)} buy out ${p.n}.`,[p.t]);const t=p.t;release(p);dirty(t);return ''}

/* ---------- waivers and farm ---------- */
const needsWaivers=p=>p.a>=25&&!p.el;
function sendDown(p){if(p.c.x===2)return [0,`${p.n} has a no-movement clause and cannot be sent down.`];
  if(needsWaivers(p)&&(G.phase==='reg')&&ovr(p)>=70){const c=order().reverse().filter(t=>t!==G.me&&space(t)>=hit(p)&&nhl(t).filter(q=>grp(q)===grp(p)).some(q=>ovr(q)<ovr(p)-1)&&tv(p,t)>2);
    if(c.length&&R()<.6){const t=c[0];p.t=t;p.s='A';autoRoster(t);dirty(G.me);news(`${name(t)} claim ${p.n} off waivers from you.`,[t,G.me],1);return [0,`${name(t)} claimed ${p.n} on waivers.`]}}
  p.s='A';dirty(G.me);return [1,`${p.n} goes to the farm club${needsWaivers(p)&&G.phase==='reg'?' after clearing waivers':''}.`]}
function callUp(p){if(p.inj&&p.s!=='IR')return [0,'Injured players cannot be called up.'];if(nhl(G.me).length>=23)return [0,'Your active roster is full at 23. Send someone down first.'];p.s='N';dirty(G.me);return [1,`${p.n} joins the active roster.`]}
function toIR(p){if(p.inj<7)return [0,'Injured reserve needs an injury of at least 7 days.'];p.s='IR';dirty(G.me);return [1,`${p.n} goes on injured reserve and frees $${hit(p).toFixed(2)}M.`]}

/* ---------- trades ---------- */
// deal: {me:t1, you:t2, a:[assets t1 gives], b:[assets t2 gives]}; asset {p:id,r:retained 0..0.5} or {k:pickId}
const av=(x,t)=>{if(x.k)return pv(pk(x.k),t);const p=P(x.p);if(!x.r)return tv(p,t);const c=p.c.r||0;p.c.r=1-(1-c)*(1-x.r);const v=tv(p,t);p.c.r=c;return v};
function bundle(l,t){const v=l.map(x=>av(x,t)).sort((a,b)=>b-a);let s=0;v.forEach((x,i)=>s+=x<0?x:x*Math.max(.4,1-i*.13));return s}
const tradeOpen=()=>G.phase==='fa'||G.phase==='draft'||G.phase==='resign'||G.phase==='reg'&&G.day<deadline();
function blocks(p,to){if(!p.c||!p.c.x)return '';if(p.c.x===2)return G.rank[to]<=G.rank[p.t]+4&&hash(p.id,to)<.45?'':`${p.n} will not waive a no-movement clause for ${TEAMS[to].city}.`;return hash(p.id,to*7+1)<.32?`${TEAMS[to].city} is on ${p.n}'s no-trade list.`:''}
function legal(t1,t2,a,b){
  if(!tradeOpen())return 'Trades are closed right now.';if(!a.length&&!b.length)return 'Add players or picks to both sides.';
  for(const [l,from,to] of [[a,t1,t2],[b,t2,t1]]){let ret=G.tm[from].dead.filter(d=>d.ret).length;for(const x of l){if(x.p){const p=P(x.p);if(!p||p.t!==from)return 'Someone in this deal has already moved.';const z=blocks(p,to);if(z)return z;if(p.nx)return `${p.n} has just signed an extension and cannot be moved until next season.`;if(x.r){ret++;if(p.c.r)return `Salary on ${p.n} is already being retained.`}}else if(pk(x.k).t!==from)return 'A pick in this deal has already moved.'}if(ret>3)return 'A club can retain salary on at most three players.'}
  const pay=(l,out)=>l.reduce((s,x)=>{if(!x.p)return s;const p=P(x.p);const h=p.s==='A'?Math.max(0,hit(p)-bury()):hit(p);return s+(out?h*(1-(x.r||0)):hit(p)*(1-(x.r||0)))},0);
  const lim=cap()*(G.phase==='reg'?1:1.1);for(const [t,inn,out] of [[t1,b,a],[t2,a,b]]){const d=pay(inn)-pay(out,1);if(d>0&&capUsed(t)+d>lim+.001)return `${name(t)} cannot fit this under the cap (over by $${(capUsed(t)+d-lim).toFixed(2)}M).`}
  return ''}
function judge(t,get,give){const g=bundle(get,t),v=give.map(x=>av(x,t)).reduce((s,x)=>s+x,0);const fr=G.tm[t].cool?1.15:1.05;return {ok:g>=v*fr-.4&&(g>0||v<=0),g,v:v*fr,r:v>0?g/(v*fr):g>=0?2:0}}
function exec(t1,t2,a,b){const nm=l=>l.map(x=>x.p?P(x.p).n+(x.r?` (${Math.round(x.r*100)}% retained)`:''):pkName(pk(x.k))).join(', ')||'nothing';
  news(`Trade: ${TEAMS[t1].nick} send ${nm(a)} to ${TEAMS[t2].nick} for ${nm(b)}.`,[t1,t2]);
  for(const [l,from,to] of [[a,t1,t2],[b,t2,t1]])for(const x of l){if(x.k)pk(x.k).t=to;else{const p=P(x.p);if(x.r){G.tm[from].dead.push({n:p.n+' retained',a:r2(p.c.a*x.r),y:p.c.y,ret:1});p.c.r=x.r}p.t=to;if(p.s==='N'&&to===G.me&&nhl(to).length>23)p.s='A';if(p.s==='A'&&ovr(p)>=70&&!p.inj&&nhl(to).length<23)p.s='N'}}
  for(const t of [t1,t2]){if(t!==G.me&&G.phase==='reg')autoRoster(t);dirty(t)}G.block=G.block.filter(i=>P(i)&&P(i).t===G.me)}
function propose(t,give,get){const e=legal(G.me,t,give,get);if(e)return [0,e];const j=judge(t,give,get);if(!j.ok){return [0,j.r>.88?`${TEAMS[t].nick} say it is close, but they need a little more.`:j.r>.6?`${TEAMS[t].nick} want a better offer.`:`${TEAMS[t].nick} are not interested in that.`]}exec(G.me,t,give,get);return [1,`${TEAMS[t].nick} accept the trade.`]}
function sweeten(t,give,get){ // the other club names the cheapest addition (up to three assets) that closes the gap
  if(judge(t,give,get).ok&&!legal(G.me,t,give,get))return {ok:1};const has=new Set(give.map(x=>x.p||'k'+x.k)),v0=give.map(x=>av(x,t));
  const need=get.map(x=>av(x,t)).reduce((a,b)=>a+b,0)*1.05-.4,sum=l=>{const v=[...v0,...l].sort((a,b)=>b-a);let s=0;v.forEach((x,i)=>s+=x<0?x:x*Math.max(.4,1-i*.13));return s};
  let opt=[...G.picks.filter(k=>k.t===G.me&&k.r<5).map(k=>({k:k.id})),...team(G.me).filter(p=>p.c&&!p.nx&&!blocks(p,t)).map(p=>({p:p.id}))].filter(x=>!has.has(x.p||'k'+x.k)).map(x=>[av(x,t),x,x.p&&P(x.p).s!=='A'?hit(P(x.p)):0]).filter(x=>x[0]>.5||x[2]>1.5&&x[0]>-10);
  const c=[],n=opt.length,add=(...l)=>{const s=sum(l.map(o=>o[0]));if(s>=need)c.push([s+l.length*1.5,l])};
  for(let i=0;i<n;i++){add(opt[i]);for(let j=i+1;j<n;j++){add(opt[i],opt[j]);if(opt[i][2]>1.5||opt[j][2]>1.5)for(let k=j+1;k<n;k++)add(opt[i],opt[j],opt[k])}}
  c.sort((a,b)=>a[0]-b[0]);const salary=Math.max(0,get.reduce((s,x)=>s+(x.p?hit(P(x.p)):0),0)-give.reduce((s,x)=>s+(x.p?hit(P(x.p)):0),0)-(cap()*(G.phase==='reg'?1:1.1)-capUsed(G.me)))-.001;let tries=0,why='';
  for(const [,l] of c){if(l.reduce((s,o)=>s+o[2],0)<salary)continue;if(tries++>400)break;const g=[...give,...l.map(o=>o[1])];why=legal(G.me,t,g,get);if(!why&&judge(t,g,get).ok)return {add:l.map(o=>o[1])}}
  return {why}}
const pkName=k=>`${k.y} ${['','1st','2nd','3rd','4th','5th','6th','7th'][k.r]}${k.t!==k.o||k.slot?` (${TEAMS[k.o].ab}${k.slot?', no. '+((k.r-1)*32+k.slot):''})`:''}`;
function pack(t,val,to){ // assets of club t worth about val to club `to`
  const l=[...G.picks.filter(k=>k.t===t&&k.r<5).map(k=>({k:k.id})),...team(t).filter(p=>p.c&&!p.nx&&!p.c.x&&!p.inj).map(p=>({p:p.id}))].map(x=>[av(x,to),x]).filter(x=>x[0]>1&&x[0]<=val*1.12);
  shuffle(l).sort((a,b)=>b[0]-a[0]);const out=[];let s=0;const i=ri(0,Math.min(5,l.length-1));if(!l[i])return null;out.push(l[i][1]);s=l[i][0];
  for(const [v,x] of l){if(out.length>=3||s>=val*.95)break;if(out.includes(x)||s+v>val*1.12)continue;out.push(x);s+=v}return s>=val*.86?out:null}
function offerUser(){if(!tradeOpen()||G.offers.length>=4)return;const t=ri(0,31);if(t===G.me)return;const mine=team(G.me).filter(p=>p.c&&!p.nx&&tv(p,t)>4);if(!mine.length)return;
  const p=G.block.length&&R()<.75?P(pick(G.block)):mine[wpick(mine,mine.map(p=>p.s==='N'?2:1))];if(!p||p.t!==G.me||blocks(p,t))return;const b=pack(t,tv(p,t)*(.86+R()*.2),t);if(!b)return;const a=[{p:p.id}];if(legal(G.me,t,a,b))return;
  G.offers.push({id:G.nid++,t,a,b,till:G.phase==='reg'?G.day+12:1e9});news(`${name(t)} call about ${p.n}. Their offer is in your office.`,[G.me],1)}
function answer(id,yes){const o=G.offers.find(o=>o.id===id);G.offers=G.offers.filter(x=>x!==o);if(!o||!yes)return [1,'Offer declined.'];const e=legal(G.me,o.t,o.a,o.b);if(e)return [0,e];exec(G.me,o.t,o.a,o.b);return [1,`Trade completed with ${name(o.t)}.`]}
function aiTrade(){for(let n=0;n<6;n++){const a=ri(0,31),b=ri(0,31);if(a===b||a===G.me||b===G.me)continue;const l=nhl(a).filter(p=>!p.nx&&tv(p,b)>6&&(G.tm[a].mode<0?p.a>=27:p.a>=24)&&tv(p,b)<75);if(!l.length)continue;const p=pick(l),g=[{p:p.id}],r=pack(b,tv(p,a)*1.05,a);if(!r||tv(p,b)*1.1<bundle(r,b))continue;if(legal(a,b,g,r))continue;exec(a,b,g,r);return true}return false}

/* ---------- cap outlook: the opening-night payroll with extra deals added ---------- */
// next=0 is the season being built or played, 1 the one after. extra: [{p:player, a:salary, y:years}]
function outlook(next,extra=[]){
  const t=G.me,add=extra.filter(e=>e.y>(e.p.t===t?0:next)),ids=new Set(add.map(e=>e.p.id)),lim=capOf(G.year+next)[0],min=minOf(G.year+next),b=min+.375;
  const l=team(t).filter(p=>p.c&&!ids.has(p.id)).map(p=>next?(p.nx?{p,h:p.nx.a}:p.c.y>1?{p,h:hit(p)}:null):{p,h:hit(p)}).filter(Boolean).concat(add.map(e=>({p:e.p,h:e.a})));
  let used=G.tm[t].dead.reduce((s,d)=>s+(d.y>next?d.a:0),0),n=0;
  for(const k of ['F','D','G']){const g=l.filter(x=>grp(x.p)===k).sort((x,y)=>(ovr(y.p)+y.h*.12)-(ovr(x.p)+x.h*.12));g.forEach((x,i)=>{if(i<NEED[k]){used+=x.h;n++}else used+=Math.max(0,x.h-b)});used+=Math.max(0,NEED[k]-g.length)*min}
  return {cap:lim,used:r2(used),left:r2(lim-used),n,of:22}}
// what is left after signing, for the seasons a deal touches
function afterDeal(p,a,y){const ext=p&&p.t===G.me,bids=G.phase==='fa'?Object.entries(G.bids||{}).filter(([id])=>!p||+id!==p.id).map(([id,b])=>({p:P(+id),a:b.a,y:b.y})).filter(e=>e.p&&e.p.t<0):[],all=p?[...bids,{p,a,y}]:bids,out=[];
  if(!ext){if(G.phase==='fa')out.push(Object.assign({y:G.year},outlook(0,all)));else out.push({y:G.year,cap:cap(),used:r2(capUsed(G.me)+(p?a:0)),left:r2(space(G.me)-(p?a:0))})}
  out.push(Object.assign({y:G.year+1},outlook(1,all)));return {rows:out,bids:bids.length}}
const spaceNow=()=>G.phase==='fa'?outlook(0).left:space(G.me);

/* ---------- shopping a player: one ready-to-accept offer per club ---------- */
// style: 'now' wants a roster player back, 'later' wants picks and prospects, 'best' takes whichever is worth more
function shop(id,style){
  const p=P(id),me=G.me,out=[];let blocked=0;if(!tradeOpen())return {err:G.phase==='reg'||G.phase==='po'?'Trades are closed until the playoffs end.':'Trades are closed right now.'};
  if(!p||p.t!==me||!p.c)return {err:'That player is not on your team.'};if(p.nx)return {err:`${p.n} has just signed an extension and cannot be moved until next season.`};
  for(let t=0;t<NT;t++){if(t===me)continue;if(blocks(p,t)){blocked++;continue}
    const val=av({p:id},t);let give=[{p:id}],best=null;
    if(val<=.5){const k=G.picks.filter(k=>k.t===me).map(k=>({k:k.id})).sort((a,b)=>av(a,t)-av(b,t)).find(k=>judge(t,[...give,k],[]).ok);if(k&&!legal(me,t,[...give,k],[]))out.push({t,give:[...give,k],get:[],v:-av(k,me),dump:1});continue}
    const lim=val*(.88+.12*hash(id+G.year,t)),A=[...G.picks.filter(k=>k.t===t&&k.r<6).map(k=>({k:k.id})),...team(t).filter(q=>q.c&&!q.nx&&!q.inj&&!blocks(q,me)).map(q=>({p:q.id}))].map(x=>({x,a:av(x,t),m:av(x,me),now:!!x.p&&P(x.p).s==='N'&&ovr(P(x.p))>=68})).filter(o=>o.a>.4&&o.m>0&&o.a<=lim).sort((a,b)=>b.a-a.a);
    const fits=l=>l.reduce((s,o)=>s+o.a,0)<=lim&&judge(t,give,l.map(o=>o.x)).ok,fill=(l,pool,n)=>{for(const o of pool){if(l.length>=n)break;if(!l.includes(o)&&fits([...l,o]))l.push(o)}return l};
    const late=A.filter(o=>!o.now&&(o.x.k||P(o.x.p).a<=23)),tryit=l=>{if(!l.length||legal(me,t,give,l.map(o=>o.x)))return false;const v=l.reduce((s,o)=>s+o.m,0);if(!best||v>best.v)best={t,give,get:l.map(o=>o.x),v};return true};
    if(style!=='later'){let n=0;for(const o of A.filter(o=>o.now&&o.a>lim*.3).slice(0,10))if(fits([o])&&tryit(fill([o],late,3))&&++n>=3)break}
    if(style!=='now')tryit(fill([],late,4));
    if(best&&best.v>=lim*.5)out.push(best)}
  return {list:out.sort((a,b)=>b.v-a.v).slice(0,10),blocked}}

/* ---------- cap fixer: works on the real state, hands back the result as a plan, then puts everything back ---------- */
function fixCap(){
  const before=JSON.stringify(G),me=G.me,start=space(me),steps=[];autoRoster(me);if(space(me)>start+.01)steps.push('Swap costly depth players with cheaper farm players.');
  for(let n=0;n<9&&space(me)<0;n++){
    const own=team(me).filter(p=>p.c&&!p.nx&&p.c.x!==2&&hit(p)>1.5&&!(p.inj&&p.s==='IR'));if(!own.length)break;
    let did=false; // cheapest set of one, two or three players whose salaries (less a minimum-wage replacement) clear the overage
    const min=minOf(yr()),need=-space(me)+.05,cost=p=>Math.pow(Math.max(0,ovr(p)-68),1.6)+Math.max(0,p.pt-ovr(p))*2+9,net=p=>(p.s==='A'?hit(p)-bury():hit(p)-min),can=p=>!tradeOpen()||TEAMS.some(t=>t.i!==me&&!blocks(p,t.i)&&space(t.i)>hit(p));
    const l=own.filter(p=>net(p)>.5&&can(p)),sets=[];for(let a=0;a<l.length;a++){sets.push([l[a]]);for(let b=a+1;b<l.length;b++){sets.push([l[a],l[b]]);for(let c=b+1;c<l.length;c++)sets.push([l[a],l[b],l[c]])}}
    const val=x=>x.reduce((s,p)=>s+cost(p),0),big=sets.filter(x=>x.reduce((s,p)=>s+net(p),0)>=need).sort((a,b)=>val(a)-val(b))[0];
    const order1=[...(big||[]).sort((a,b)=>net(b)-net(a)),...l.slice().sort((a,b)=>cost(a)/net(a)-cost(b)/net(b))];
    for(const p of order1){
      const to=shuffle(TEAMS.map(t=>t.i)).filter(t=>t!==me&&space(t)>hit(p)+.1).sort((a,b)=>tv(p,b)-tv(p,a));
      if(tradeOpen()){for(const t of to){const give=[{p:p.id}];let get=[];if(blocks(p,t))continue;
          if(tv(p,t)<=0){const k=G.picks.filter(k=>k.t===me&&k.r>1).map(k=>({k:k.id})).sort((a,b)=>av(a,t)-av(b,t)).find(k=>judge(t,[...give,k],[]).ok);if(!k)continue;give.push(k)}
          else{const ks=[...G.picks.filter(k=>k.t===t).map(k=>({k:k.id})),...team(t).filter(q=>q.s==='A'&&q.c&&!q.nx&&q.a<=23&&hit(q)<1.1).map(q=>({p:q.id}))].sort((a,b)=>av(b,t)-av(a,t)),most=tv(p,t)>70?4:tv(p,t)>35?3:2;for(const k of ks)if(get.length<most&&judge(t,give,[...get,k]).ok)get.push(k)}
          if(legal(me,t,give,get))continue;const nm=l=>l.map(x=>x.p?P(x.p).n:'a '+pkName(pk(x.k))+' pick').join(' and ');
          steps.push(`Trade ${nm(give)} ($${hit(p).toFixed(2)}M) to ${name(t)}${get.length?' for '+nm(get):' for cap relief'}.`);exec(me,t,give,get);did=true;break}}
      else if(to.length){const t=to[0];steps.push(`Put ${p.n} ($${hit(p).toFixed(2)}M) on waivers, where ${name(t)} claim the contract. You get nothing back.`);p.t=t;p.s='A';news(`${name(t)} claim ${p.n} off waivers from ${TEAMS[me].nick}.`,[t,me],1);autoRoster(t);did=true}
      if(did)break}
    if(!did&&(G.phase==='fa'||G.phase==='resign')){const p=own.filter(p=>!p.inj&&buyout(p).left>0).sort((a,b)=>cost(a)/hit(a)-cost(b)/hit(b))[0];if(p){const b=buyout(p);steps.push(`Buy out ${p.n}: $${b.a.toFixed(2)}M a year for ${b.y} years.`);did=!doBuyout(p)}}
    if(!did)break;autoRoster(me)}
  const ok=space(me)>=0,out={ok,steps,space:space(me),after:JSON.stringify(G)};load(JSON.parse(before));return out}

/* ---------- career mode: one player's life ---------- */
const carP=()=>P(G.car.id);
function carSync(){const p=carP(),A=G.car.at,tired=Math.max(0,45-G.car.en)*.12;p.o=Math.round((A.sho*.4+A.pas*.35+A.ska*.25-tired)*10)/10;p.d=Math.round((A.def*.75+A.ska*.25-tired)*10)/10;p.pt=Math.max(ovr(p),Math.min(95,ovr(p)+Math.max(0,27-p.a)*2));if(p.t>=0)dirty(p.t)}
function newCareer(o,data){newGame(-2,data);const A={sho:71,pas:71,ska:71,def:o.pos==='D'?74:67,iq:55};A[o.style]+=8;
  const p=genPlayer(o.pos,72,20);Object.assign(p,{n:o.name,s:'F',f:0,num:o.num});G.car={id:p.id,at:A,rel:{fans:50,team:50,media:50},en:100,tp:1,plan:'sho',cups:0,cash:0,cl:[0,0],log:[],offers:null};carSync();
  const rk=TEAMS.map(t=>t.i).sort((a,b)=>G.rank[a]-G.rank[b]),t=[pick(rk.slice(0,8)),pick(rk.slice(8,16)),pick(rk.slice(16,24)),pick(rk.slice(24))];while(t.length<6){const x=pick(rk);if(!t.includes(x))t.push(x)}
  G.car.offers=t.map(t=>({t,a:r2(minOf(yr())+pick([.1,.125,.15,.175])),y:3,el:1,line:lineFor(p,t)}));return G}
function lineFor(p,t){const v=ovr(p),n=team(t).filter(q=>q!==p&&q.c&&q.s!=='IR'&&(p.p==='D'?q.p==='D':p.p==='C'?q.p==='C':q.p==='L'||q.p==='R')&&ovr(q)>=v).length;return p.p==='D'?Math.min(3,(n/2|0)+1):Math.min(4,(p.p==='C'?n:n/2|0)+1)}
function payRoom(t){const l=team(t).filter(p=>p.c&&!isMe(p)).sort((a,b)=>ovr(b)-ovr(a)),top=[...l.filter(isF).slice(0,12),...l.filter(p=>p.p==='D').slice(0,6),...l.filter(p=>p.p==='G').slice(0,2)];return cap()-1-top.reduce((s,p)=>s+hit(p),0)-G.tm[t].dead.reduce((s,d)=>s+d.a,0)}
function worth(){const c=G.car.rel,p=carP();return market(p)*(1+(c.fans-50)*.002+(c.media-50)*.002)}
const term=p=>p.a>=36?1:p.a>=33?ri(1,2):p.a>=30?ri(2,4):ri(2,6);
function carMarket(){const p=carP(),w=worth(),out=[];for(const t of shuffle(TEAMS.map(t=>t.i))){const room=payRoom(t);if(room<w*.72)continue;out.push({t,a:round5(Math.min(w*(.86+R()*.26),room,cap()*.2)),y:term(p),line:lineFor(p,t)});if(out.length>=6)break}
  for(const t of shuffle(TEAMS.map(t=>t.i))){if(out.length>=3)break;if(!out.some(o=>o.t===t))out.push({t,a:round5(Math.max(minOf(yr()),Math.min(w*.6,Math.max(1,payRoom(t))))),y:1,line:lineFor(p,t)})}
  return G.car.offers=out.sort((a,b)=>b.a-a.a)}
function carExtend(){const p=carP(),w=worth()*(.9+(G.car.rel.team-50)*.003);return G.car.ext={t:p.t,a:round5(Math.min(w,cap()*.2)),y:Math.min(7,term(p)+1),line:lineFor(p,p.t)}}
function haggle(o){ // ask for 8% more, once: good relationships help
  if(o.hag)return 0;o.hag=1;if(R()<.35+(G.car.rel.media-50)*.004+(G.car.rel.fans-50)*.004){o.a=round5(Math.min(o.a*1.08,cap()*.2));return 1}if(R()<.3){o.gone=1;return -1}return 0}
function carSign(o){const p=carP(),same=p.t===o.t;if(G.phase==='resign'){p.nx={a:o.a,y:o.y,x:p.a>=27&&o.a>cap()*.05?1:0};p.el=0}else{const old=p.was;p.t=o.t;p.s='N';p.el=o.el||0;contract(p,o.a,o.y,p.a>=27&&o.a>cap()*.05?1:0);if(G.phase==='reg')autoRoster(o.t);if(old!==undefined&&old!==o.t)freshStart();dirty(o.t)}
  G.car.offers=null;G.car.ext=null;news(`You sign with ${name(o.t)}: ${o.y} year${o.y>1?'s':''}, $${o.a.toFixed(2)}M a year.`,[o.t],1)}
function freshStart(){const r=G.car.rel;r.team=50;r.fans=clamp(45+(r.fans-50)*.3,30,65)}
function rel(f,t,m){const r=G.car.rel;r.fans=clamp(r.fans+f,0,100);r.team=clamp(r.team+t,0,100);r.media=clamp(r.media+m,0,100)}
function train(k,eff=1){const c=G.car,A=c.at;if(c.tp<1)return null;c.tp--;if(k==='rest'){c.en=Math.min(100,c.en+25);carSync();return 0}
  const dev=carP().t>=0?G.tm[carP().t].coach.dev:1,g=.27*Math.pow(Math.max(0,99-A[k])/28,1.45)*(.6+R()*.8)*dev*eff*(c.en<35?.5:1);A[k]=Math.min(99,A[k]+g);c.en=Math.max(0,c.en-12);carSync();return g}
const gameToday=()=>{const f=focus();if(G.phase==='reg')return (G.sched[G.day]||[]).find(x=>x.includes(f))||null;if(G.phase==='po'){const s=G.po.rounds[G.po.r].find(s=>(s.a===f||s.b===f)&&Math.max(...s.w)<4);if(!s)return null;const hb=[0,0,1,1,0,1,0][s.w[0]+s.w[1]];return hb?[s.b,s.a]:[s.a,s.b]}return null};
const inLine=()=>{const p=carP();if(p.t<0||p.inj)return false;const L=G.tm[p.t].ln||setLines(p.t);return L.f.includes(p.id)||L.d.includes(p.id)};
function carDay(){ // one day; returns your game line, or null
  const p=carP(),c=G.car,t0=p.t,was=inLine(),g=day(),mo=c.mo;c.mo=null;c.en=Math.min(100,c.en+6);let out=null;
  if(g){const side=g.h===t0?0:1,win=g.s[side]>g.s[1-side];let G1=0,A1=0;for(const x of g.goals[side]){if(x[0]===p.id)G1++;else if(x.includes(p.id))A1++}
    out={t:t0,h:g.h,a:g.a,s:g.s,ot:g.ot,win,g:G1,as:A1,played:was,po:g.po};
    if(was){c.en=Math.max(0,c.en-13);c.tp=Math.min(3,c.tp+1);const n=G1+A1;rel(n*.5-(n?0:.2)+(win?.15:-.15),win?.25:-.1,n>=3?1.5:n?.15:-.1);c.log.unshift([n,win?1:0]);c.log.length=Math.min(c.log.length,10);
      if(p.c)c.cash+=p.c.a/84+Math.pow(c.rel.fans/100,2)*Math.max(0,ovr(p)-68)*.0022}
    c.last=out}
  if(p.t===t0&&c.rel.team<15&&G.phase==='reg'&&G.day%8===0&&R()<.35){const l=tradeAsk();if(l.length){const o=l[0];if(!legal(t0,o.t,[{p:p.id}],o.b)){exec(t0,o.t,[{p:p.id}],o.b);p.s='N';autoRoster(t0);autoRoster(o.t)}}}
  if(p.t!==t0&&p.t>=0){freshStart();c.traded=[t0,p.t];news(`You have been traded to ${name(p.t)}.`,[p.t],1)}
  carSync();return out}
function tradeAsk(){const p=carP(),out=[];if(!tradeOpen()||!p.c)return out;for(const t of shuffle(TEAMS.map(t=>t.i))){if(t===p.t||blocks(p,t))continue;for(let i=0;i<4;i++){const b=pack(t,Math.max(2,tv(p,t)),p.t);if(b&&!legal(p.t,t,[{p:p.id}],b)){out.push({t,b,line:lineFor(p,t)});break}}if(out.length>=4)break}return out}
function tradeGo(o){const p=carP(),f=p.t;if(legal(f,o.t,[{p:p.id}],o.b))return false;exec(f,o.t,[{p:p.id}],o.b);p.s='N';autoRoster(f);if(G.phase==='reg')autoRoster(o.t);freshStart();G.car.rel.media=clamp(G.car.rel.media-8,0,100);carSync();return true}
const rankOf=t=>G.rank[t];
function careerTotals(){const p=carP(),l=[...(p.st[0]&&!(p.h[0]&&p.h[0][0]===G.year)?[[0,0,...p.st]]:[]),...p.h];return [2,3,4].map(i=>l.reduce((s,h)=>s+h[i],0))}
function carOff(){startDraft();while(G.phase==='draft')draftPick();const p=carP();if(p.c.y===1&&!p.nx)carExtend()}
function carMarketOpen(){endResign();G.car.ext=null;if(carP().s==='F')carMarket()}
function carNext(){for(let i=0;i<10;i++)faDay();endFA();const p=carP();p.s='N';autoRoster(p.t);G.car.tp=3;carSync()}

/* ---------- staff and jobs ---------- */
function coachPool(){if(!G.cp||G.cpy!==G.year){G.cp=Array.from({length:6},mkCoach);G.cpy=G.year}return G.cp}
function hire(i){const c=coachPool().splice(i,1)[0];news(`${name(G.me)} fire ${G.tm[G.me].coach.n} and hire ${c.n}.`,[G.me],1);G.tm[G.me].coach=c;G.own=clamp(G.own-3,0,100);dirty(G.me)}
function switchTeam(t){G.tm[G.me].manual=0;G.tm[G.me].want=null;G.me=t;G.own=58;G.fired=false;G.offers=[];G.block=[];news(`${name(t)} hire you as general manager.`,[t],1);dirty(t)}
function load(s){G=s;byId=new Map(G.ps.map(p=>[p.id,p]));return G}

const E={rankOf,careerTotals,newCareer,carP,carSync,carSign,haggle,rel,train,gameToday,inLine,carDay,tradeAsk,tradeGo,carOff,carMarketOpen,carNext,focus,isMe,outlook,afterDeal,spaceNow,shop,fixCap,report,scouted,cut,pack,get G(){return G},TEAMS,P,ovr,isF,grp,market,tv,pv,hit,capUsed,space,cap,floor,team,nhl,bestLines,setLines,rate,power,dirty,order,standingRank,gp,pts,autoRoster,problems,dateOf,deadline,newGame,day,roundsWon,startDraft,draftPick,draftTo,pk,seen,scoutP,expiring,wants,likes,feel,maxY,offerDeal,endResign,bid,faDay,endFA,buyout,doBuyout,sendDown,callUp,toIR,needsWaivers,uf,legal,judge,propose,sweeten,pkName,av,answer,tradeOpen,blocks,coachPool,hire,switchTeam,load,name,minOf,capOf,contracts,news,rankTeams,bury,field16};
if(typeof module!=='undefined')module.exports=E;else root.E=E;
})(typeof window!=='undefined'?window:globalThis);
