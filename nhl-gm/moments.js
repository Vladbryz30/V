// The moving picture for a big moment. Openings come and go during the ten seconds, and any full opening is playable while it lasts.
// lane  = no defender between the puck and the option
// aim   = the attacker turns his stick toward the option
// net   = the goalie leaves that spot uncovered
// Feints only open part of the way. Better skills (0 to 1) keep real openings open longer and make feints smaller.
{const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),ease=x=>{x=cl(x,0,1);return x*x*(3-2*x)};
const TEAM='#1f5fbf',OPP='#c8102e',INK='#14181d';
function segDist(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=cl(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)}
function plan(n,skill){ // 1 to 3 real openings and some feints, in any order
  const R=Math.random,ev=[];let t=.6+R()*1.3,last=-1;
  while(ev.length<6){const real=R()<.5,d=real?1.55+.8*skill+R()*.7:.9+R()*.4;if(t+d>9.6)break;let i;do i=R()*n|0;while(i===last);last=i;ev.push({i,s:t,d,real});t+=d+.2+R()*1.1}
  const l=ev.filter(e=>e.real);if(!l.length){const e=ev[R()*ev.length|0];e.real=true;const k=1.9+.8*skill-e.d;e.d+=k;ev.forEach(o=>{if(o.s>e.s)o.s+=k});for(let k=ev.length-1;k>=0;k--)if(ev[k].s+ev[k].d>9.9&&ev[k]!==e)ev.splice(k,1);if(e.s+e.d>9.8)e.s=9.8-e.d;for(let k=ev.length-1;k>=0;k--)if(ev[k]!==e&&ev[k].s<e.s+e.d&&ev[k].s+ev[k].d>e.s)ev.splice(k,1)}
  l.slice(3).forEach(e=>{e.real=false;e.d=1});return ev}
function create(s,skill,events){
  const ev=events||plan(4,skill),ph=[0,1,2,3].map(()=>Math.random()*6.28),peak=.5-.12*skill;
  const val=(e,t)=>t<e.s||t>e.s+e.d?0:ease((t-e.s)/.4)*ease((e.s+e.d-t)/.4)*(e.real?1:peak);
  // 0 = covered, 1 = wide open
  const open=(i,t)=>ev.reduce((v,e)=>e.i===i?Math.max(v,val(e,t)):v,.04+.04*Math.sin(t*2.1+ph[i]));
  // the option that is open right now (with a quarter second of mercy), or -1
  const hit=t=>{for(const d of [0,.12,.25])for(let i=0;i<4;i++)if(open(i,t-d)>.6)return i;return -1};
  const near=t=>{const l=ev.filter(e=>e.real);return l.find(e=>e.s+e.d>t+.3)||l[l.length-1]}; // the next real opening, else the last one
  const F=s.from,at=i=>[s.o[i][1],s.o[i][2]];
  const side=s.v==='ice'?s.o.map((o,i)=>{const [x,y]=at(i),L=Math.hypot(x-F[0],y-F[1]),n=[-(y-F[1])/L,(x-F[0])/L],m=[F[0]+(x-F[0])*.55,F[1]+(y-F[1])*.55];
    const score=k=>{const q=[m[0]+n[0]*46*k,m[1]+n[1]*46*k];return -(q[0]<15||q[0]>385||q[1]<12||q[1]>278?200:0)-(Math.abs(q[0]-200)<30&&q[1]<88?90:0)+Math.abs(q[1]-150)*-.1};const k=score(1)>score(-1)?1:-1;return {m,n:[n[0]*k,n[1]*k]}}):[];
  const defender=(i,t)=>{const g=open(i,t)*46,{m,n}=side[i];return [m[0]+n[0]*g+2.5*Math.sin(t*1.7+ph[i]*2),m[1]+n[1]*g+2.5*Math.cos(t*1.3+ph[i])]};
  const ang=i=>Math.atan2(at(i)[1]-F[1],at(i)[0]-F[0]),turn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
  const lead=t=>{let b=0,v=0;for(let i=0;i<4;i++)if(open(i,t)>v){v=open(i,t);b=i}return [b,cl((v-.08)/.92,0,1)]};
  const aim=t=>{const [i,v]=lead(t);return [turn(-1.57+.5*Math.sin(t*1.9+ph[0]),ang(i),Math.min(1,v*1.5)),15+18*v]};
  return {s,ev,open,hit,near,defender,aim,at}}
const txt=(x,y,s,a='middle')=>`<text x="${x}" y="${y}" text-anchor="${a}" font-size="13" font-weight="700" fill="${INK}" stroke="#eef4f9" stroke-width="4" paint-order="stroke">${s}</text>`;
const man=(x,y,c=TEAM)=>`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="12" fill="${c}" stroke="#fff" stroke-width="2.5"/>`;
const opp=(x,y)=>`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><rect x="-12" y="-12" width="24" height="24" rx="4" fill="${OPP}" stroke="#fff" stroke-width="2.5"/><path d="M-5-5 5 5M5-5-5 5" stroke="#fff" stroke-width="3"/></g>`;
const you=(x,y)=>`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="17" fill="none" stroke="#e09b00" stroke-width="4"/>${man(x,y)}`;
const puck=(x,y,r=6)=>`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="#000" stroke="#fff" stroke-width="2"/>`;
// end: {i: chosen option or -1, u: 0 to 1 through the result}
function moving(M,t,end){const {s,at}=M,u=end&&end.i>=0?ease(end.u):0,won=end&&end.won;let h='';
  if(s.v==='net'){ // goalie: one limb or pad per option, pulled in when that spot is open
    const limb=s.o.map((o,i)=>{const [x,y]=at(i),five=Math.abs(x-190)<30,left=x<190,arm=y<130,g=M.open(i,t),r=five?[182,150]:arm?[left?140:230,110]:[left?155:215,150],k=g*.78;return {five,arm,left,r,x:x+(r[0]-x)*k,y:y+(r[1]-y)*k}});
    const rest=[];if(!limb.some(l=>!l.five&&l.arm&&l.left))rest.push({arm:1,left:1,r:[140,110],x:104,y:128});if(!limb.some(l=>!l.five&&l.arm&&!l.left))rest.push({arm:1,r:[230,110],x:262,y:128});if(!limb.some(l=>!l.five&&!l.arm&&l.left))rest.push({left:1,r:[155,150],x:138,y:206});if(!limb.some(l=>!l.five&&!l.arm&&!l.left))rest.push({r:[215,150],x:236,y:206});
    if(!limb.some(l=>l.five))rest.push({five:1,r:[182,150],x:185,y:192});const all=[...limb,...rest],ln=(l,w,c)=>`<path d="M${l.r[0]} ${l.r[1]}L${l.x.toFixed(1)} ${l.y.toFixed(1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`,sway=4*Math.sin(t*1.6);
    h+=`<g transform="translate(${sway.toFixed(1)} 0)">`+all.filter(l=>!l.five&&!l.arm).map(l=>ln(l,42,OPP)+ln(l,34,'#f4f6f8')).join('')+all.filter(l=>l.five).map(l=>`<rect x="${(l.x-31).toFixed(1)}" y="${(l.y-24).toFixed(1)}" width="62" height="42" rx="8" fill="#f4f6f8" stroke="${OPP}" stroke-width="4"/>`).join('')+`<path d="M142 92q43-16 86 0l8 70H134z" fill="${OPP}"/><circle cx="185" cy="68" r="21" fill="#f4f6f8" stroke="${OPP}" stroke-width="4"/><path d="M170 66h30M173 75h24" stroke="${INK}" stroke-width="3"/>`+all.filter(l=>l.arm&&!l.five).map(l=>ln(l,24,OPP)+(l.left?`<rect x="${(l.x-19).toFixed(1)}" y="${(l.y-25).toFixed(1)}" width="38" height="50" rx="5" fill="#f4f6f8" stroke="${OPP}" stroke-width="4"/>`:`<circle cx="${l.x.toFixed(1)}" cy="${l.y.toFixed(1)}" r="25" fill="#f4f6f8" stroke="${OPP}" stroke-width="4"/>`)).join('')+'</g>';
    if(end&&end.i>=0){const [x,y]=at(end.i),k=won?u:u*.86,px=190+(x-190)*k,py=250+(y-250)*k;h+=puck(px,py,16-8*u)}return h}
  const o5=i=>s.o[i][5],F=s.from,bob=k=>3*Math.sin(t*1.5+k),target=end&&end.i>=0?at(end.i):null;
  const goalie=s.own?man(200,62,'#5d7fae'):s.empty?'':opp(200+6*Math.sin(t*1.1),62);
  if(s.aim){const [a,len]=M.aim(t),x=F[0]+bob(1),y=F[1]+bob(3),px=x+Math.cos(a)*len,py=y+Math.sin(a)*len,[wx,wy]=at(s.o.findIndex(o=>o[6]));
    h+=goalie+opp(wx+bob(2),wy+bob(4));s.pals.forEach(([q,z],i)=>h+=man(q+bob(i+5),z+bob(i)));
    h+=`<path d="M${x.toFixed(1)} ${y.toFixed(1)}L${px.toFixed(1)} ${py.toFixed(1)}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`+opp(x,y);
    const m=s.me,Y=target?[m[0]+(target[0]-m[0])*u,m[1]+(target[1]-m[1])*u]:m;h+=you(Y[0]+(target?0:bob(0)),Y[1])+(target?'':txt(m[0],m[1]+32,'You'));h+=won&&u>.7?puck(px+(end.i%2?-1:1)*(u-.7)*150,py+(u-.7)*120):puck(px,py);return h}
  h+=goalie;s.o.forEach((o,i)=>{if(o[5])h+=man(at(i)[0]+bob(i),at(i)[1])});
  s.o.forEach((o,i)=>{h+=opp(...M.defender(i,t))});
  const skate=target&&!o5(end.i)&&!/shoot|shot|glass|ice it|sweep/i.test(s.o[end.i][0]),d=target&&M.defender(end.i,t);let P=[F[0]+13,F[1]-4],Y=F.slice();
  if(target){const to=won?target:d;P=[F[0]+(to[0]-F[0])*Math.min(1,u*1.6),F[1]+(to[1]-F[1])*Math.min(1,u*1.6)];if(skate)Y=[P[0]-(to[0]-F[0])*.06,P[1]-(to[1]-F[1])*.06];if(won&&s.o[end.i][4]&&u>.6){const k=(u-.6)/.4,z=s.empty?[200,284]:[200,36];P=[to[0]+(z[0]-to[0])*k,to[1]+(z[1]-to[1])*k]}}
  h+=you(Y[0],Y[1])+(target?'':txt(F[0],F[1]+34,'You'))+puck(P[0],P[1]);return h}
function svg(M,t,res){const {s}=M,col=i=>!res?INK:i===res.ok?'#0f7a3d':i===res.i?'#c8102e':'#7b858f';
  const badge=(o,i)=>{const w=o[5]||s.aim&&o[6],x=o[1]+(w?(o[1]>350?-20:20):0),y=o[2]-(w?18:0);return `<g ${res?'':`data-act="c:go:${i}" style="cursor:pointer"`}><circle cx="${o[1]}" cy="${o[2]}" r="30" fill="transparent"/><circle cx="${x}" cy="${y}" r="13" fill="${col(i)}" stroke="#fff" stroke-width="2.5"/><text x="${x}" y="${y+5}" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">${i+1}</text>${o[5]&&!res?txt(o[1],o[2]+27,o[5]):''}</g>`};
  const bg=s.v==='net'?`<rect width="380" height="250" fill="#eef4f9"/><rect x="34" y="22" width="312" height="196" fill="#cfe0ef"/><g stroke="#8fa3b5" stroke-width="1">${Array.from({length:12},(_,i)=>`<path d="M${50+i*25} 24V214M36 ${38+i*15}H344"/>`).join('')}</g><path d="M34 218V22H346V218" fill="none" stroke="#c8102e" stroke-width="9"/><path d="M0 218H380" stroke="#c8102e" stroke-width="4"/>`
   :`<rect width="400" height="300" fill="#eef4f9"/><g fill="none" stroke="#c8102e" opacity=".35"><path d="M0 48H400" stroke-width="2"/><circle cx="95" cy="125" r="45" stroke-width="2"/><circle cx="305" cy="125" r="45" stroke-width="2"/></g><path d="M0 292H400" stroke="#1f5fbf" stroke-width="7" opacity=".4"/><path d="M165 48a35 34 0 0 0 70 0z" fill="#bcd6f7"/><path d="M180 48V30h40v18" fill="none" stroke="#c8102e" stroke-width="4"/><g stroke-width="3" stroke-dasharray="6 7">${s.o.map((o,i)=>`<path d="M${s.from[0]} ${s.from[1]}L${o[1]} ${o[2]}" stroke="${res?col(i):'#8b98a5'}"/>`).join('')}</g>`;
  return `<svg class="mo" viewBox="0 0 ${s.v==='net'?'380 250':'400 300'}" role="img" aria-label="Live view of the play">${bg}<g id="mv">${moving(M,t,res)}</g>${s.o.map(badge).join('')}</svg>`}
window.Moments={create,moving,svg,segDist}}
