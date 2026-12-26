// node test.js [seasons]: plays whole seasons with an auto-piloted GM and checks that the league stays sane
const E=require('./engine.js'),fs=require('fs'),assert=require('assert');
let data=null;try{data=JSON.parse(fs.readFileSync(__dirname+'/data.js','utf8').replace(/^[^=]*=/,'').replace(/;\s*$/,''))}catch{}
if(process.argv[3]==='fake')data=null;
const N=+process.argv[2]||3,T0=Date.now();E.newGame(7,data);let bad=0;
for(let s=0;s<N;s++){const G=E.G;
  while(E.G.phase==='reg'||E.G.phase==='po'){if(E.problems().length)E.autoRoster(G.me);E.day()}
  const gps=G.tm.map((t,i)=>E.gp(i));assert(gps.every(x=>x===84),'84 games');
  const p=G.reg.map(E.pts),sk=G.ps.filter(p=>p.p!=='G').sort((a,b)=>b.h[0]&&a.h[0]?(b.st[1]+b.st[2])-(a.st[1]+a.st[2]):0),go=G.ps.filter(p=>p.p==='G'&&p.st[0]>30);
  const top=G.ps.filter(p=>p.p!=='G').sort((a,b)=>b.st[1]+b.st[2]-a.st[1]-a.st[2]),gl=G.ps.filter(p=>p.p!=='G').sort((a,b)=>b.st[1]-a.st[1]);
  const D=G.ps.filter(p=>p.p==='D').sort((a,b)=>b.st[1]+b.st[2]-a.st[1]-a.st[2]);
  console.log(G.year,'days',G.sched.length,'pts',p[0],p[7],p[15],p[24],p[31],'| GF/g',(G.tm.reduce((a,t)=>a+t.gf,0)/84/32).toFixed(2),'| top',top.slice(0,3).map(p=>p.n+' '+p.st[1]+'+'+p.st[2]).join(', '),'20th',top[19].st[1]+top[19].st[2],'100th',top[99].st[1]+top[99].st[2],'goals',gl[0].st[1],gl[19].st[1],'D',D[0].st[1]+D[0].st[2],
   'sv',(()=>{const v=go.map(p=>1-p.st[2]/p.st[3]).sort();return v[0].toFixed(3)+'-'+v[v.length-1].toFixed(3)})(),'champ',E.TEAMS[G.hist[0].champ].ab,'(seed',G.reg.indexOf(G.hist[0].champ)+1+') own',G.own|0,G.fired?'FIRED':'','trades',G.news.filter(n=>/^Trade/.test(n.s)).length);
  const over=E.TEAMS.filter(t=>E.space(t.i)<-.01).map(t=>t.ab),capu=E.TEAMS.map(t=>E.capUsed(t.i)/E.cap()).sort();
  const rat=G.ps.map(E.ovr).sort((a,b)=>b-a);console.log('  over cap',over.join()||'none','use',capu[0].toFixed(2),capu[16].toFixed(2),'players',G.ps.length,'ovr#1,32,100,384,700',[0,31,99,383,699].map(i=>rat[i]).join(),'save KB',JSON.stringify(G).length/1024|0);if(over.length>0)bad++;
  E.startDraft();assert.equal(G.dr.list.length,224);let mine=0;while(G.phase==='draft'){E.draftTo();if(G.phase==='draft'){E.draftPick(G.cls[0]);mine++}}
  for(const q of E.expiring(G.me)){if(E.ovr(q)>=70){const w=E.wants(q,G.me);E.offerDeal(q,w.a,w.y)}}
  E.endResign();const fas=G.ps.filter(p=>p.s==='F').sort((a,b)=>E.ovr(b)-E.ovr(a));const big=fas.slice(0,3).map(p=>p.n+' '+E.ovr(p)+' $'+E.wants(p,3).a+'x'+E.wants(p,3).y);
  let won=0;for(let i=0;i<12;i++){for(const p of fas.slice(0,40))if(p.s==='F'&&E.space(G.me)>8){const w=E.wants(p,G.me);E.bid(p.id,w.a*1.05,w.y)}won+=E.faDay().filter(x=>x[1]===1).length}
  console.log('  my picks',mine,'top FAs',big.join('; '),'left unsigned >=78:',G.ps.filter(p=>p.s==='F'&&E.ovr(p)>=78).length,'I signed',won);
  E.autoRoster(G.me);if(E.problems().length)console.log('  me',E.problems());while(E.problems().length&&E.space(G.me)<0){const w=E.nhl(G.me).sort((a,b)=>E.hit(b)-E.hit(a))[3];if(!w)break;if(E.doBuyout(w))break;E.autoRoster(G.me)}
  E.endFA();for(const p of G.ps)assert(p.t<0||p.c,'contract '+p.n+p.s)}
console.log('ok',bad?'CAP BREACHES '+bad:'','ms/season',(Date.now()-T0)/N|0);
