{ // Front Office interface. All game rules live in engine.js.
const $=i=>document.getElementById(i), T=E.TEAMS, DATA=window.NHL_DATA||null;
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const m=(x,d=2)=>'$'+x.toFixed(d)+'M', plural=(n,w)=>n+' '+w+(n===1?'':'s');
const KEY='frontoffice.save';
let view='office', sub={team:'lines',roster:'lines',league:'standings'}, sel=null, sort={}, tr={t:null,a:[],b:[]}, fpos='', q='', tview=null, started=false, cont=null, toastT;
const G=()=>E.G;
// simple mode (the default): the assistant GM runs lines, call-ups and injured reserve, and screens show less
let easy=true;try{easy=localStorage.getItem('frontoffice.full')!=='1'}catch{}
function tidy(){const g=G();if(easy&&started&&!g.fired&&(g.phase==='reg'||playing()))E.autoRoster(g.me)}
const autoLines=()=>{const M=G().tm[G().me];M.manual=0;M.want=null};
const oc=v=>`<span class="o o${v>=90?9:v>=80?8:v>=70?7:6}">${v}</span>`;
const grade=v=>v>=90?'A+':v>=86?'A':v>=82?'B+':v>=78?'B':v>=73?'C+':v>=69?'C':'D';
const pot=p=>p.a>=27?'–':grade(p.pt);
const link=p=>`<button class="lnk" data-p="${p.id}">${esc(p.n)}</button>`;
const pct=x=>x.toFixed(3).replace(/^0/,'');
function jersey(t){const [c,d]=[t.c1,t.c2];return `<svg viewBox="0 0 100 92" aria-hidden="true"><path d="M33 6 8 18 1 60l17 5 5-24v47h54V41l5 24 17-5-7-42-25-12q-17 12-34 0z" fill="${c}" stroke="#8a939c" stroke-width="1.5"/><path d="M23 68h54v9H23zM3 47l17 5-1.6 8L1.800 55zM97 47l-17 5 1.600 8 16.600-5z" fill="${d}"/><path d="M33 6q17 12 34 0l-4 8q-13 7-26 0z" fill="${d}"/><text x="50" y="52" text-anchor="middle" font-family="Saira Condensed,Arial Narrow,sans-serif" font-weight="800" font-size="24" fill="#fff">${t.ab}</text></svg>`}
const ICE=`<svg class="ice" viewBox="0 0 1000 480" preserveAspectRatio="none" aria-hidden="true"><g fill="none" opacity=".22" vector-effect="non-scaling-stroke"><path d="M500 0v480" stroke="#c8102e" stroke-width="10"/><path d="M345 0v480M655 0v480" stroke="#1f5fbf" stroke-width="10"/><path d="M60 0v480M940 0v480" stroke="#c8102e" stroke-width="3"/><circle cx="500" cy="240" r="82" stroke="#1f5fbf" stroke-width="4"/><g stroke="#c8102e" stroke-width="3"><circle cx="170" cy="115" r="68"/><circle cx="170" cy="365" r="68"/><circle cx="830" cy="115" r="68"/><circle cx="830" cy="365" r="68"/></g></g></svg>`;
function toast(s){$('toast').textContent=s;clearTimeout(toastT);toastT=setTimeout(()=>$('toast').textContent='',4200)}

/* ---------- saving: this browser at once, the player's private cloud copy a little later ---------- */
let checking=false,armed=null,cloud=null,cloudT=0,busy=false,stamp=0,tried=false;
function save(now){if(!started)return;stamp=Date.now();try{localStorage.setItem(KEY,JSON.stringify({stamp,G:G()}))}catch{}
  clearTimeout(cloudT);if(cloud)cloudT=setTimeout(push,now?300:15000)}
async function push(){if(!cloud||busy)return void(busy&&(cloudT=setTimeout(push,4000)));busy=true;
  try{const s=JSON.stringify(G()),n=Math.ceil(s.length/60000),slot=cloud.slot==='a'?'b':'a',at=stamp;for(let i=0;i<n;i++)await cloud.db.doc(cloud.base+slot+i).set({at,s:s.slice(i*60000,i*60000+60000)});
    await cloud.db.doc(cloud.base+'head').set({at,n,slot,label:label(G())});cloud.slot=slot}catch(e){console.warn('Cloud save failed',e)}busy=false}
const label=g=>`${T[g.me].city} ${T[g.me].nick}, ${g.year}-${(g.year+1)%100}`;
async function connect(){if(!window.claude?.use)return;checking=true;setTimeout(()=>checking=false,8000);await restore();checking=false}
async function restore(){try{const c=window.claude;if(!c?.use)return;const [db,user]=await Promise.all([c.use('db'),c.use('user')]);if(!db||!user)return;const id=await user.id();if(!id)return;const base='data/users/'+id+'/';
    const h=await db.doc(base+'head').get();cloud={db,base,slot:h.exists?h.data().slot:'b'};
    if(h.exists&&!started&&h.data().at>(cont?.stamp||0)){const d=h.data(),parts=await Promise.all(Array.from({length:d.n},(_,i)=>db.doc(base+d.slot+i).get()));
      if(!started&&parts.every(x=>x.exists&&x.data().at===d.at)){cont={stamp:d.at,G:JSON.parse(parts.map(x=>x.data().s).join(''))};render()}}
    else if(started)save()}catch(e){console.warn('Cloud save unavailable',e)}}

/* ---------- sorted tables ---------- */
function table(id,cols,rows,o={}){const s=sort[id]||o.sort;if(s){const f=cols[s[0]].v;rows=rows.slice().sort((a,b)=>{const x=f(a),y=f(b);return (typeof x==='string'?x.localeCompare(y):x-y)*s[1]})}
  if(o.max)rows=rows.slice(0,o.max);
  return `<div class="scroll"><table><thead><tr>${cols.map((c,i)=>`<th class="${c.c||''}">${c.v?`<button data-sort="${id}:${i}">${c.h}${s&&s[0]===i?(s[1]>0?' ↑':' ↓'):''}</button>`:c.h}</th>`).join('')}</tr></thead><tbody>${rows.map((r,i)=>`<tr class="${o.cls?o.cls(r,i):''}">${cols.map(c=>`<td class="${c.c||''}">${c.r(r,i)}</td>`).join('')}</tr>`).join('')||`<tr><td class="l" colspan="${cols.length}">${o.empty||'Nobody here.'}</td></tr>`}</tbody></table></div>`}
const C={name:{h:'Player',c:'name',v:p=>p.n,r:link},pos:{h:'Pos',v:p=>p.p,r:p=>p.p},age:{h:'Age',v:p=>p.a,r:p=>p.a},ovr:{h:'Overall',v:E.ovr,r:p=>oc(E.ovr(p))},pot:{h:'Potential',v:p=>p.a>=27?0:p.pt,r:pot},
  off:{h:'Offense',v:p=>p.p==='G'?0:p.o,r:p=>p.p==='G'?'–':Math.round(p.o)},def:{h:'Defense',v:p=>p.p==='G'?0:p.d,r:p=>p.p==='G'?'–':Math.round(p.d)},
  hit:{h:'Cap hit',v:E.hit,r:p=>p.c?m(E.hit(p)):'–'},yrs:{h:'Years',v:p=>p.c?p.c.y:0,r:p=>p.c?p.c.y+(p.nx?'+'+p.nx.y:''):'–'},
  team:{h:'Team',v:p=>p.t<0?'':T[p.t].ab,r:p=>p.t<0?'FA':T[p.t].ab},stat:{h:'This season',v:p=>p.p==='G'?p.st[1]:p.st[1]+p.st[2],r:statLine}};
function statLine(p){const s=p.st;return !s[0]?'–':p.p==='G'?`${s[1]} W, ${pct(1-s[2]/(s[3]||1))}`:`${s[1]}+${s[2]}=${s[1]+s[2]} in ${s[0]}`}
const status=p=>p.inj?`<span class="bad">Out ${p.inj}d</span>`:p.s==='IR'?'On IR':'';
const clause=p=>p.c&&p.c.x?p.c.x===2?'No-move':'No-trade list':'';

/* ---------- start screen ---------- */
function start(){
  const side=c=>`<div><h3>${c==='W'?'Western':'Eastern'} Conference</h3><div class="tms">${T.filter(t=>t.conf===c).map(t=>`<button data-act="new:${t.i}">${jersey(t)}<span>${t.city==='New York'?t.nick:t.city}</span></button>`).join('')}</div></div>`;
  document.documentElement.style.setProperty('--c1','#14181d');document.documentElement.style.setProperty('--c2','#c8102e');
  $('app').innerHTML=`<div class="wrap" id="start"><div class="rink">${ICE}<div class="in"><h1>Front Office</h1><p class="lead">Pick a club. You run the roster, the cap and the draft until you win the Cup or the owner has had enough.</p>
  ${cont?`<div class="row" style="justify-content:center"><button class="go" data-act="continue">Continue: ${esc(label(cont.G))}</button></div>`:''}<div class="confs">${side('W')}${side('E')}</div></div></div>
  <p class="mut">${DATA?`Players, ages and stats are from NHL.com as of ${esc(DATA.asOf)}. Ratings, salaries, clauses, coaches, free agents and some farm players are made up or estimated.`:'All players are fictional.'} Unofficial fan game, not affiliated with the NHL.</p></div>`}

/* ---------- frame ---------- */
const NAV=()=>easy?[['office','Home'],['roster','My team'],['trade','Trade'],['fa','Sign players'],['draft','Draft'],['league','League']]:[['office','Office'],['roster','Roster'],['trade','Trade'],['fa','Free agents'],['draft','Draft'],['league','League']];
function phaseName(){const g=G();return g.phase==='reg'?E.dateOf():g.phase==='po'?['First round','Second round','Conference finals','Stanley Cup Final'][g.po.r]:{done:'Season over',draft:'NHL Draft',resign:'Re-signing window',fa:'Free agency, day '+(g.fad+1)}[g.phase]}
function simButtons(){const g=G(),b=(a,t)=>`<button data-act="${a}">${t}</button>`;
  if(easy){if(g.phase==='reg')return b('sim:7','Play a week')+(g.day<E.deadline()-1?b('sim:dl','Skip to trade deadline'):b('sim:end','Skip to playoffs'));
    if(g.phase==='po')return playing()?b('sim:1','Play next game')+b('sim:rd','Finish round'):b('sim:cup','Finish the playoffs');
    if(g.phase==='draft')return b('dr:me','Go to my next pick')+b('dr:all','Pick for me');
    if(g.phase==='fa')return b('fa:1','Next day')+b('endfa','Start the season')}
  if(g.phase==='reg')return b('sim:1','Play a day')+b('sim:7','Week')+(g.day<E.deadline()-1?b('sim:dl','To deadline'):'')+b('sim:end','To playoffs');
  if(g.phase==='po')return b('sim:1','Play a day')+b('sim:rd','Finish round')+b('sim:cup','To the Cup');
  if(g.phase==='done')return g.fired?b('go:office','Find a new job'):b('todraft','Go to the draft');
  if(g.phase==='draft')return b('dr:me','To my next pick')+b('dr:all','Finish the draft');
  if(g.phase==='resign')return b('endresign','Open free agency');
  return b('fa:1','Next day')+b('fa:5','5 days')+b('endfa','Start the season')}
function render(){
  if(!started)return start();const g=G(),t=T[g.me],M=g.tm[g.me];document.documentElement.style.setProperty('--c1',t.c1);document.documentElement.style.setProperty('--c2',t.c2);
  const sp=E.space(g.me),f=document.activeElement?.id;
  $('app').innerHTML=`<header id="band"><div class="wrap"><div class="id"><span style="width:62px;flex:none">${jersey(t)}</span><div><h1>${t.city} ${t.nick}</h1><span class="sub">${g.year}-${(g.year+1)%100} season · ${phaseName()}</span></div></div>
   <div class="st"><b>${M.w}-${M.l}-${M.x}</b>${E.pts(g.me)} points</div><div class="st"><b>${sp<0?'−':''}${m(Math.abs(sp))}</b>${sp<0?'over the cap':'cap space'}</div><div class="st"><b>${Math.round(g.own)}%</b>owner trust</div><div id="sim">${simButtons()}</div></div></header>
  <nav aria-label="Sections"><div class="wrap">${NAV().map(([k,n])=>`<button data-act="go:${k}" ${view===k?'aria-current="page"':''}>${n}${k==='office'&&g.offers.length?` (${g.offers.length})`:''}</button>`).join('')}</div></nav><main class="wrap">${warn()}${V[view]()}</main>`;
  if(f&&$(f))$(f).focus({preventScroll:true})}
function warn(){const g=G();if(!['reg','po','fa'].includes(g.phase)||g.phase==='po'&&!playing())return '';const e=E.problems();if(!e.length)return '';if(easy){const o=-E.space(g.me);return o>0?`<div class="note warn"><b>You are ${m(o)} over the salary cap.</b> Trade away a big contract${g.phase==='fa'?', or open a player and buy out the contract':''} before you play.</div>`:''}if(g.phase==='fa')return `<div class="note">Before the season starts: ${e.join(' ')} <button data-act="auto">Let the assistant GM fix it</button></div>`;
  return `<div class="note warn"><b>You can't play until this is fixed.</b> ${e.join(' ')} <button data-act="auto" style="color:#14181d;background:#fff">Let the assistant GM fix it</button></div>`}
const playing=()=>{const g=G();return g.phase==='reg'||g.phase==='po'&&g.po.rounds[g.po.r].some(s=>(s.a===g.me||s.b===g.me)&&Math.max(...s.w)<4)};
const tabs=(k,l)=>`<div class="row" style="margin-bottom:14px">${l.map(([a,n])=>`<button class="${sub[k]===a?'go':''}" data-act="sub:${k}:${a}">${n}</button>`).join('')}</div>`;

/* ---------- views ---------- */
function gameCard(){
  const g=G();if(g.fired)return `<h2>You've been fired</h2><p>The owner ran out of patience. These clubs would take your call:</p><div class="row">${E.order().slice(-6).filter(t=>t!==g.me).slice(0,5).map(t=>`<button data-act="job:${t}">${E.name(t)}</button>`).join('')}</div>`;
  if(g.phase==='done'){const h=g.hist[0];return `<h2>${h.champ===g.me?'You won the Stanley Cup!':E.name(h.champ)+' win the Cup'}</h2><p>You finished ${h.rec}, ${ord(h.rk)} overall. The owner wanted you to ${h.goal.toLowerCase()}: ${h.met?'<b class="good">done</b>':'<b class="bad">missed</b>'}.</p>${awards(g.awards)}`}
  if(g.phase==='draft')return `<h2>Draft day</h2><p>${E.name(g.dr.lot[0])} and ${E.name(g.dr.lot[1])} won the lottery draws. Your picks: ${g.dr.list.slice(g.dr.at).map(E.pk).filter(k=>k.t===g.me).map(k=>'no. '+((k.r-1)*32+k.slot)).join(', ')||'none left'}.</p><button class="go" data-act="go:draft">Open the draft board</button>`;
  if(g.phase==='resign'){const l=E.expiring(g.me);return `<h2>Re-sign your players</h2><p>These contracts end now. Anyone you don't extend becomes a free agent when the market opens. Next season's cap is ${m(E.capOf(g.year+1)[0],1)}, and you have ${m(committed())} committed.</p>${table('exp',[C.name,C.pos,C.age,C.ovr,C.hit,{h:'Asks for',v:p=>E.wants(p,g.me).a,r:p=>p.nx?`<span class="good">Signed ${m(p.nx.a)} × ${p.nx.y}</span>`:ask(p)}],l,{sort:[3,-1],empty:'No contracts are ending.'})}`}
  if(g.phase==='fa')return `<h2>Free agency</h2><p>Make offers, then go to the next day to see who signs. Prices drop the longer a player waits.</p><button class="go" data-act="go:fa">See free agents</button>`;
  const L=g.last,next=nextGame();let mid='',a=T[g.me],b=null,cap='';
  if(next){const [h,v]=next.g;a=T[v];b=T[h];mid=`<div class="n">${next.when}</div><div class="n big">at</div><div>${next.note||''}</div>`}else if(L){a=T[L.a];b=T[L.h];mid=`<div class="n big">${L.s[1]}–${L.s[0]}</div>`}
  if(L)cap=`<p style="margin-top:12px"><b>Last game:</b> ${T[L.a].nick} ${L.s[1]}, ${T[L.h].nick} ${L.s[0]}${L.ot?L.ot===1?' (overtime)':' (shootout)':''}. ${scorers(L)}</p>`;
  const side=t=>`<div>${jersey(t)}<div class="n">${t.nick}</div>${rec(t.i)}</div>`;return `<div class="rink">${ICE}<div class="game">${side(a)}<div>${mid}</div>${side(b||T[g.me])}</div></div>${cap}`}
const rec=t=>{const x=G().tm[t];return `${x.w}-${x.l}-${x.x}`}, ord=n=>n+(['th','st','nd','rd'][n%100>10&&n%100<14?0:n%10]||'th');
const ask=p=>{const w=E.wants(p,G().me);return `${m(w.a)} × ${w.y}`};
const committed=()=>{const g=G();return E.team(g.me).reduce((s,p)=>s+(p.nx?p.nx.a:p.c&&p.c.y>1&&p.s!=='A'?E.hit(p):0),0)+g.tm[g.me].dead.reduce((s,d)=>s+(d.y>1?d.a:0),0)};
function scorers(L){const i=L.h===G().me?0:1,c={};for(const x of L.goals[i])c[x[0]]=(c[x[0]]||0)+1;const l=Object.entries(c).filter(([k])=>E.P(+k)).map(([k,n])=>esc(E.P(+k).n)+(n>1?` (${n})`:''));return l.length?'Your scorers: '+l.join(', ')+'.':'You were shut out.'}
function nextGame(){const g=G();if(g.phase==='reg'){for(let d=g.day;d<g.sched.length;d++){const x=g.sched[d].find(x=>x.includes(g.me));if(x)return {g:x,when:E.dateOf(d)}}return null}
  if(g.phase==='po'){const s=g.po.rounds[g.po.r].find(s=>(s.a===g.me||s.b===g.me)&&Math.max(...s.w)<4);if(!s)return null;const n=s.w[0]+s.w[1],hb=[0,0,1,1,0,1,0][n];return {g:hb?[s.b,s.a]:[s.a,s.b],when:'Game '+(n+1),note:hb?`Series ${s.w[0]}–${s.w[1]}`:`Series ${s.w[1]}–${s.w[0]}`}}return null}
const awards=l=>`<div class="scroll"><table><tbody>${(l||[]).map(a=>`<tr><td class="name">${a.n}</td><td class="l">${E.P(a.p)?link(E.P(a.p)):esc(a.nm)}</td><td class="l">${T[a.t]?.ab||''}</td><td class="l">${a.s}</td></tr>`).join('')}</tbody></table></div>`;
const asset=x=>{if(x.k)return esc(E.pkName(E.pk(x.k)));const p=E.P(x.p);return `${link(p)} <span class="mut">${p.p}, ${p.a}, ${m(E.hit(p))} × ${p.c.y}</span> ${oc(E.ovr(p))}`};
function todo(){const g=G(),l=[];const c=E.team(g.me).filter(p=>p.c&&p.c.y===1&&!p.nx&&E.ovr(p)>=70);
  if(['reg','po'].includes(g.phase)&&c.length)l.push(`<button data-act="need">${plural(c.length,'good player')} on an expiring contract</button>`);
  if(g.phase==='reg'&&g.day<E.deadline())l.push('<button data-act="go:trade">Look for a trade</button>');
  if(g.phase==='reg'&&g.day>=E.deadline())l.push('<span>Trades are closed. Play on to the playoffs.</span>');
  return l.length?`<section><h2>What you can do now</h2><div class="row">${l.join('')}</div></section>`:''}
const V={
office(){const g=G(),M=g.tm[g.me];const div=E.order(t=>t.div===T[g.me].div);
  return `<div class="g2"><div><section>${gameCard()}</section>${easy?todo():''}
  ${g.offers.length?`<section><h2>Trade offers</h2>${g.offers.filter(o=>[...o.a,...o.b].every(x=>x.k?E.pk(x.k):E.P(x.p))).map(o=>`<div class="note"><h3>${E.name(o.t)}</h3><p><b>They want:</b> ${o.a.map(asset).join(', ')}<br><b>You get:</b> ${o.b.map(asset).join(', ')}</p><div class="row"><button class="go" data-act="ans:${o.id}:1">Accept</button><button data-act="ans:${o.id}:0">Decline</button><button data-act="ctr:${o.id}">Counter</button></div></div>`).join('')}</section>`:''}
  <section><h2>News</h2><ul class="news">${(easy?g.news.filter(n=>n.m||/Cup|first overall/.test(n.s)).slice(0,6):g.news.slice(0,16)).map(n=>`<li class="${n.m?'m':''}"><span>${n.d}</span><div>${esc(n.s)}</div></li>`).join('')}</ul></section></div>
  <div><section><h2>Owner</h2><p>This season's goal: <b>${g.goal[0].toLowerCase()}</b>.</p><div class="bar" role="img" aria-label="Owner trust ${Math.round(g.own)} percent"><i style="width:${g.own}%"></i></div><p class="mut" style="margin-top:6px">Trust is ${Math.round(g.own)}%. Below 18% at season's end, you're fired.</p></section>
  <section><h2>${T[g.me].div} Division</h2>${stand(div)}</section>
  ${easy?'':`<section><h2>Coach</h2><p><b>${esc(M.coach.n)}</b>: ${coachTxt(M.coach)}</p><button data-act="coach">Look at other coaches</button></section>`}<section><h2>${easy?'Simple mode':'Full mode'}</h2><p>${easy?'Your assistant sets the lines, calls players up and handles injuries.':'You control lines, waivers, injured reserve, scouting and coaches.'}</p><button data-act="mode">${easy?'Switch to full control':'Switch to simple mode'}</button></section></div></div>`},
roster(){const g=G(),l=E.team(g.me).filter(p=>p.c);if(easy){const f=sub.team==='farm',rows=sub.team==='need'?l.filter(p=>p.c.y===1&&E.ovr(p)>=70):l.filter(p=>f?p.s==='A':p.s!=='A');const h=tabs('team',[['lines','Lineup'],['main','All players'],['farm','Prospects'],['need','Expiring contracts']]);if(sub.team==='lines')return h+lines();return h+`<p>Tap a player to ${sub.team==='need'?'offer a new contract':'see more, extend or shop them'}. ${m(E.capUsed(g.me))} of the ${m(E.cap(),1)} salary cap is used.</p>`+table('easy'+sub.team,[C.name,C.pos,C.age,C.ovr,C.pot,C.stat,C.hit,C.yrs,{h:'Status',c:'l',r:p=>p.nx?'<span class="good">Extended</span>':status(p)}],rows,{sort:[3,-1],max:f?20:60})}
  let h=tabs('roster',[['lines','Lines'],['nhl','Active roster'],['farm','Farm and prospects'],['money','Cap sheet']]);
  if(sub.roster==='lines')return h+lines();
  if(sub.roster==='money'){const d=g.tm[g.me].dead.filter(d=>d.y>0),used=E.capUsed(g.me);return h+`<h2>${m(used)} of ${m(E.cap(),1)} used</h2><div class="bar" style="margin-bottom:10px"><i style="width:${Math.min(100,used/E.cap()*100)}%"></i></div><p>Salaries of players on injured reserve don't count. Farm players count only for the part above ${m(E.bury())}. You have ${E.contracts(g.me)} of 50 contracts.</p>
   ${table('money',[C.name,C.pos,C.age,C.ovr,C.hit,C.yrs,{h:'Clause',c:'l',r:clause},{h:'At expiry',c:'l',r:p=>p.a+p.c.y-1>=27?'Unrestricted':'Restricted'},{h:'Where',c:'l',v:p=>p.s,r:p=>({N:'Active',A:'Farm',IR:'IR'})[p.s]}],l,{sort:[4,-1]})}${d.length?`<h2 style="margin-top:24px">Dead cap</h2>${table('dead',[{h:'Charge',c:'name',r:d=>esc(d.n)},{h:'Cap hit',r:d=>m(d.a)},{h:'Years',r:d=>d.y}],d)}`:''}`}
  const farm=sub.roster==='farm',rows=l.filter(p=>farm?p.s==='A':p.s!=='A');
  return h+`<p>${farm?'Players 25 and older must clear waivers when you send them down, and another club can claim them.':`${rows.filter(p=>p.s==='N').length} of 23 active spots filled.`}</p>`+table(farm?'farm':'nhl',[C.name,C.pos,C.age,C.ovr,C.pot,C.off,C.def,C.stat,C.hit,C.yrs,{h:'Status',c:'l',r:status},{h:'',r:p=>farm?`<button data-act="up:${p.id}">Call up</button>`:p.s==='IR'?`<button data-act="up:${p.id}" ${p.inj?'disabled':''}>Activate</button>`:p.inj>=7?`<button data-act="ir:${p.id}">Put on IR</button>`:`<button data-act="down:${p.id}">Send down</button>`}],rows,{sort:[3,-1]})},
trade(){const g=G();if(!E.tradeOpen())return `<h2>Trades are closed</h2><p>They open again at the draft.</p>`;if(tr.t===null||tr.t===g.me)tr.t=g.me===0?1:0;tr.a=tr.a.filter(okA(g.me));tr.b=tr.b.filter(okA(tr.t));
  const e=tr.a.length||tr.b.length?E.legal(g.me,tr.t,tr.a,tr.b):'',j=tr.a.length&&tr.b.length&&!e?E.judge(tr.t,tr.a,tr.b):null;
  const md=g.tm[tr.t].mode,mood=md>0?'contending and wants help now':md<0?'rebuilding and wants picks and young players':'open to anything';
  return `<div class="row"><label for="tt"><b>Trade with</b></label><select id="tt">${T.filter(t=>t.i!==g.me).slice().sort((a,b)=>a.city.localeCompare(b.city)).map(t=>`<option value="${t.i}" ${t.i===tr.t?'selected':''}>${t.city} ${t.nick}</option>`).join('')}</select><span>${rec(tr.t)}, ${m(E.space(tr.t))} cap space, ${mood}.</span></div>
  <div class="g2 eq"><section><h2>You send</h2>${chips('a')}</section><section><h2>You get</h2>${chips('b')}</section></div>
  <div class="note"><p><b>${e?esc(e):j?j.ok?`${T[tr.t].nick} would say yes.`:j.r>.88?'Close. They want a little more.':j.r>.6?'They want a better offer.':'They are not interested.':easy?'1. Tick who you want from them. 2. Press “Ask what they want”. 3. Propose the trade.':'Tick players and picks below.'}</b></p>${j?`<div class="bar" style="margin-bottom:12px"><i style="width:${Math.min(100,j.r*100)}%"></i></div>`:''}<div class="row"><button class="go" data-act="prop" ${j?'':'disabled'}>Propose trade</button><button data-act="sweet" ${tr.b.length&&!(j&&j.ok)?'':'disabled'}>Ask what they want</button><button data-act="clr">Clear</button></div></div>
  <div class="g2 eq"><section><h3>Your assets</h3>${assets(g.me,'a')}</section><section><h3>${T[tr.t].nick} assets</h3>${assets(tr.t,'b')}</section></div>`},
fa(){const g=G(),op=g.phase==='fa',l=g.ps.filter(p=>p.t<0&&p.s==='F'&&(!fpos||(fpos==='F'?E.isF(p):p.p===fpos))&&(!q||p.n.toLowerCase().includes(q.toLowerCase())));
  return `<h2>Free agents</h2><p>${op?'Offers are answered overnight, and other clubs are bidding too. Go up to 10% over the cap now, but be under it on opening night.':g.phase==='reg'||g.phase==='po'?'Players still looking for work. They answer right away.':'The market opens after the draft and your re-signing window.'}</p>
  <div class="row"><label for="fpos">Position</label><select id="fpos">${[['','All'],['F','Forwards'],['C','Centres'],['L','Left wings'],['R','Right wings'],['D','Defense'],['G','Goalies']].map(([v,n])=>`<option value="${v}" ${v===fpos?'selected':''}>${n}</option>`).join('')}</select><input id="fq" type="search" placeholder="Search by name" aria-label="Search by name" value="${esc(q)}"></div>
  ${table('fa',[C.name,C.pos,C.age,C.ovr,C.pot,...(easy?[]:[C.off,C.def]),{h:'Asks for',v:p=>E.wants(p,g.me).a,r:ask},{h:'Your offer',c:'l',r:p=>g.bids&&g.bids[p.id]?`${m(g.bids[p.id].a)} × ${g.bids[p.id].y}`:''}],l,{sort:[3,-1],max:easy?30:80,empty:'No free agents match.'})}`},
draft(){const g=G(),on=g.phase==='draft',k=on?E.pk(g.dr.list[g.dr.at]):null,mine=k&&k.t===g.me;
  const mp=g.picks.filter(k=>k.t===g.me).sort((a,b)=>a.y-b.y||a.r-b.r);
  return `<div class="g2"><section><h2>${on?mine?`You're on the clock at no. ${g.dr.at+1}`:`No. ${g.dr.at+1}: ${E.name(k.t)} are picking`:`${g.cls.length?`${g.year+1} draft class`:'The draft is over'}`}</h2>
  ${g.cls.length?`<p>${easy?'Potential is your scouts’ best guess. Higher is better.':`Potential is your scouts' guess. A report narrows the range. You have ${plural(g.scout,'report')} left this season.`}</p>${table('cls',[C.name,C.pos,{h:'Now',v:E.ovr,r:p=>oc(E.ovr(p))},{h:'Potential',v:E.seen,r:p=>easy?`${grade(E.seen(p))} (${Math.round(Math.min(99,Math.max(E.ovr(p),E.seen(p))))})`:`${Math.max(E.ovr(p),Math.round(E.seen(p)-p.fw))} to ${Math.min(99,Math.round(E.seen(p)+p.fw))}`},{h:'',r:p=>`${mine?`<button class="go" data-act="pick:${p.id}">Draft</button> `:''}${easy?'':`<button data-act="sc:${p.id}" ${g.scout<1||p.fw<=1?'disabled':''}>Scout</button>`}`}],g.cls.map(E.P),{sort:[3,-1],max:easy?15:60})}`:'<p>The next class appears when the new season starts.</p>'}</section>
  <div>${g.dr&&g.dr.log.length&&(on||g.phase==='resign')?`<section><h2>Picks so far</h2><div class="assets">${g.dr.log.slice().reverse().slice(0,40).map(([n,t,id])=>{const p=E.P(id);return p?`<div style="padding:4px 10px;border-bottom:1px solid var(--line)">${n}. ${T[t].ab}: ${link(p)} (${p.p})</div>`:''}).join('')}</div></section>`:''}<section><h2>Your picks</h2>${[...new Set(mp.map(k=>k.y))].map(y=>`<p><b>${y}:</b> ${mp.filter(k=>k.y===y).map(k=>esc(E.pkName(k).slice(5))).join(', ')}</p>`).join('')}</section></div></div>`},
league(){const g=G();let h=tabs('league',[['standings','Standings'],['playoffs','Playoffs'],['leaders','Leaders'],['teams','Teams'],['history','History']]);const k=sub.league;
  if(k==='standings')return h+`<div class="g2 eq">${['Atlantic','Metropolitan','Central','Pacific'].map(d=>`<section><h2>${d}</h2>${stand(E.order(t=>t.div===d))}</section>`).join('')}</div>`;
  if(k==='playoffs'){const po=g.po,rs=po?po.rounds:[E.field16().map(([a,b])=>({a,b,w:[0,0]}))];return h+`<h2>${po?'Playoff bracket':'If the season ended today'}</h2><div class="scroll"><div class="brk">${[0,1,2,3].map(i=>`<div><h3>${['First round','Second round','Conference finals','Stanley Cup Final'][i]}</h3>${rs[i]?rs[i].map(s=>`<div class="ser">${[0,1].map(j=>`<div class="${s.w[j]>3?'w':''}"><span>${T[j?s.b:s.a].nick}</span><span>${po?s.w[j]:''}</span></div>`).join('')}</div>`).join(''):'<div class="ser mut">To be decided</div>'}</div>`).join('')}</div></div>`}
  if(k==='leaders'){const key=g.phase==='po'?'po':'st',sk=g.ps.filter(p=>p.p!=='G'&&p[key][0]),go=g.ps.filter(p=>p.p==='G'&&p[key][0]>=(key==='po'?2:Math.max(1,E.gp(p.t<0?0:p.t)*.3)));
   const n=(h,f)=>({h,v:f,r:f});return h+`<div class="g2"><section><h2>${key==='po'?'Playoff scoring':'Scoring'}</h2>${table('sk',[C.name,C.team,C.pos,n('GP',p=>p[key][0]),n('Goals',p=>p[key][1]),n('Assists',p=>p[key][2]),n('Points',p=>p[key][1]+p[key][2])],sk,{sort:[6,-1],max:40,empty:'No games yet.'})}</section><section><h2>Goalies</h2>${table('go',[C.name,C.team,n('Wins',p=>p[key][1]),{h:'Save %',v:p=>1-p[key][2]/(p[key][3]||1),r:p=>pct(1-p[key][2]/(p[key][3]||1))},n('Shutouts',p=>p[key][4])],go,{sort:[3,-1],max:25,empty:'No games yet.'})}</section></div>`}
  if(k==='teams'){if(tview===null)tview=g.me;return h+`<div class="row"><label for="tv"><b>Club</b></label><select id="tv">${T.slice().sort((a,b)=>a.city.localeCompare(b.city)).map(t=>`<option value="${t.i}" ${t.i===tview?'selected':''}>${t.city} ${t.nick}</option>`).join('')}</select>${tview!==g.me&&E.tradeOpen()?`<button data-act="tw:${tview}">Trade with them</button>`:''}</div>${table('tv',[C.name,C.pos,C.age,C.ovr,C.pot,C.stat,C.hit,C.yrs,{h:'Clause',c:'l',r:clause},{h:'Where',c:'l',r:p=>status(p)||({N:'Active',A:'Farm',IR:'IR'})[p.s]}],E.team(tview).filter(p=>p.c),{sort:[3,-1]})}`}
  return h+`<h2>${plural(g.won,'Stanley Cup')}</h2>${table('hist',[{h:'Season',c:'name',r:x=>`${x.y}-${(x.y+1)%100}`},{h:'Club',c:'l',r:x=>T[x.me].ab},{h:'Record',r:x=>x.rec},{h:'Points',r:x=>x.pts},{h:'Rank',r:x=>ord(x.rk)},{h:'Rounds won',r:x=>x.rw<0?'Missed':x.rw},{h:'Owner goal',c:'l',r:x=>x.met?'<span class="good">Met</span>':'<span class="bad">Missed</span>'},{h:'Champion',c:'l',r:x=>T[x.champ].nick}],g.hist,{empty:'Finish a season to start your history.'})}${g.hist[0]?`<h2 style="margin-top:24px">Latest awards</h2>${awards(g.hist[0].aw)}`:''}`}};
const okA=t=>x=>x.k?E.pk(x.k)&&E.pk(x.k).t===t:E.P(x.p)&&E.P(x.p).t===t;
const stand=l0=>{const l=easy?l0.slice().sort((a,b)=>E.pts(b)-E.pts(a)):l0;return table('st'+T[l[0]].div,[{h:'Club',c:'name',r:t=>`<button class="lnk" data-act="tm:${t}">${T[t].nick}</button>`},...(easy?[]:[{h:'GP',r:E.gp}]),{h:'W-L-OT',r:rec},{h:'Pts',r:E.pts},...(easy?[]:[{h:'Diff',r:t=>{const x=G().tm[t],d=x.gf-x.ga;return (d>0?'+':'')+d}},{h:'Last 10',r:t=>{const s=G().tm[t].l10,c=k=>s.split(k).length-1;return `${c('W')}-${c('L')}-${c('O')}`}}])],l,{cls:(t,i)=>(t===G().me?'me ':'')+(i===2?'cut':'')})};
const coachTxt=c=>{const w=x=>x>1?'excellent':x>.3?'good':x>-.4?'average':'weak';return `${w(c.o)} offense, ${w(c.d)} defense, ${c.dev>1.15?'great':c.dev>.9?'solid':'poor'} with young players.`};
const chips=k=>`<div class="chips">${tr[k].map((x,i)=>`<div><span>${asset(x)}</span><span class="row">${x.p&&!easy?`<select id="r${k}${i}" data-ret="${k}:${i}" aria-label="Salary retained">${[0,.25,.5].map(r=>`<option value="${r}" ${(x.r||0)===r?'selected':''}>${r?`Retain ${r*100}%`:'Full salary'}</option>`).join('')}</select>`:''}<button data-act="rm:${k}:${i}">Remove</button></span></div>`).join('')||'<span class="mut">Nothing yet</span>'}</div>`;
function assets(t,k){const has=x=>tr[k].some(y=>x.p?y.p===x.p:y.k===x.k),ps=E.team(t).filter(p=>p.c&&(!easy||E.ovr(p)>=69||p.pt>=78||has({p:p.id}))).sort((a,b)=>Math.max(E.ovr(b),b.pt-6)-Math.max(E.ovr(a),a.pt-6)),to=k==='a'?tr.t:G().me;
  return `<div class="assets">${ps.map(p=>`<label><input type="checkbox" id="x${k}${p.id}" data-as="${k}:p:${p.id}" ${has({p:p.id})?'checked':''}><span>${esc(p.n)}<small>${p.p}, ${p.a}, ${m(E.hit(p))} × ${p.c.y}${E.blocks(p,to)?', won’t accept a move here':''}</small></span><span title="Potential">${pot(p)}</span>${oc(E.ovr(p))}</label>`).join('')}${G().picks.filter(x=>x.t===t&&(!easy||x.r<4||has({k:x.id}))).sort((a,b)=>a.y-b.y||a.r-b.r).map(x=>`<label><input type="checkbox" id="x${k}k${x.id}" data-as="${k}:k:${x.id}" ${has({k:x.id})?'checked':''}><span>${esc(E.pkName(x))} pick</span></label>`).join('')}</div>`}
function lines(){const g=G(),L=E.setLines(g.me),s=(k,i,tag)=>{const p=E.P(L[k][i]);return `<button class="slot ${sel&&sel.k===k&&sel.i===i?'on':''}" data-act="slot:${k}:${i}"><span>${tag} ${p?esc(p.n.split(' ').slice(1).join(' ')||p.n):'Empty'}</span>${p?oc(E.ovr(p)):''}</button>`};
  const used=new Set([...L.f,...L.d,...L.g]),b=E.nhl(g.me).filter(p=>!used.has(p.id)),r=E.rate(g.me);
  return `<p>Tap a spot, then another spot or an extra player to swap them. Top lines play more.${easy?g.tm[g.me].manual?' These are your lines. The assistant only fills in for injuries, and new players start as extras.':' The assistant picks the best lineup until you change it.':' A winger at centre plays worse there.'}</p><div class="rink">${ICE}<div class="lines">${[0,1,2,3].map(i=>`<div class="ln">${s('f',i*3,'LW')}${s('f',i*3+1,'C')}${s('f',i*3+2,'RW')}</div>`).join('')}<div style="height:6px"></div>${[0,1,2].map(i=>`<div class="ln two">${s('d',i*2,'LD')}${s('d',i*2+1,'RD')}</div>`).join('')}<div style="height:6px"></div><div class="ln two">${s('g',0,'G1')}${s('g',1,'G2')}</div></div></div>
  <div class="row" style="margin-top:14px"><b>Extras:</b>${b.map(p=>`<button class="slot" data-act="slot:x:${p.id}" ${p.inj?'disabled':''}><span>${p.p} ${esc(p.n)}${p.inj?', hurt':''}</span>${oc(E.ovr(p))}</button>`).join('')||'none'}</div>
  <div class="row"><button class="go" data-act="best">Use the best lineup</button>${easy?'':'<button data-act="auto">Let the assistant GM set the whole roster</button>'}</div>
  <div class="kv"><div><b>${r.off.toFixed(1)}</b>Team offense</div><div><b>${r.def.toFixed(1)}</b>Team defense</div><div><b>${Math.round(r.g)}</b>Goaltending</div><div><b>${ord(E.TEAMS.map(t=>E.power(t.i)).filter(x=>x>E.power(g.me)).length+1)}</b>Strength in the league</div></div>`}
function slot(k,i){const g=G(),L=E.setLines(g.me);if(!sel){sel={k,i};return}const a=sel;sel=null;if(a.k===k&&a.i===i)return;if(a.k==='x'&&k==='x')return;
  const get=s=>s.k==='x'?s.i:L[s.k][s.i],set=(s,v)=>{if(s.k!=='x')L[s.k][s.i]=v},b={k,i},pa=E.P(get(a)),pb=E.P(get(b)),fit=(p,s,o)=>!p||(s==='x'?true:s==='g'?p.p==='G':s==='d'?p.p==='D':E.isF(p));
  if(!fit(pa,k)||!fit(pb,a.k))return toast('That player can’t play there.');const va=get(a),vb=get(b);set(a,vb);set(b,va);const M=g.tm[g.me];if(M.want)for(const [s,v] of [[a,vb],[b,va]]){if(s.k!=='x')M.want[s.k][s.i]=v}else M.want=JSON.parse(JSON.stringify(L));M.manual=1;g.tm[g.me].pw=0}

/* ---------- player card ---------- */
let cur=null,msg='';
function card(id){const p=E.P(id);if(!p)return $('dlg').close();if(cur!==id)msg='';cur=id;const g=G(),mine=p.t===g.me,cls=p.s==='D',fa=p.t<0&&p.s==='F',w=fa||mine?E.wants(p,g.me):null;
  const ext=mine&&!p.nx&&p.c.y===1&&['reg','po','done','draft','resign'].includes(g.phase)&&!g.fired,deal=ext||(fa&&['reg','po','fa'].includes(g.phase)),bo=mine&&['resign','fa'].includes(g.phase)?E.buyout(p):null,old=g.bids&&g.bids[p.id];
  $('dlg').innerHTML=`<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2 style="margin:0">${esc(p.n)}</h2><button data-act="close">Close</button></div><p>${{C:'Centre',L:'Left wing',R:'Right wing',D:'Defense',G:'Goalie'}[p.p]}, age ${p.a}. ${cls?'Draft prospect':fa?'Free agent':E.name(p.t)}${p.inj?`. <span class="bad">Out ${p.inj} days (${p.iw})</span>`:''}</p>
  <div class="kv"><div><b>${E.ovr(p)}</b>Overall</div>${p.p!=='G'&&!easy?`<div><b>${Math.round(p.o)}</b>Offense</div><div><b>${Math.round(p.d)}</b>Defense</div>`:''}${cls&&easy?`<div><b>${grade(E.seen(p))}</b>Potential</div>`:cls?`<div><b>${Math.round(E.seen(p)-p.fw)} to ${Math.round(E.seen(p)+p.fw)}</b>Potential</div>`:p.a<27?`<div><b>${pot(p)}</b>Potential</div>`:''}${p.c?`<div><b>${m(E.hit(p))}</b>Cap hit</div><div><b>${p.c.y}</b>Years left</div>`:''}</div>
  ${p.c&&p.c.x?`<p>${p.c.x===2?'Has a no-movement clause.':'Has a no-trade list.'}</p>`:''}${p.nx?`<p class="good">Extension signed: ${m(p.nx.a)} for ${plural(p.nx.y,'more year')}.</p>`:''}
  ${deal?`<div class="note"><h3>${ext?'Extend':'Sign'} ${esc(p.n)}</h3><p>Asking ${m(w.a)} a year for ${plural(w.y,'year')}${w.rfa?'. A restricted free agent, so the price is lower':''}. You have ${m(E.space(g.me))} of cap space${ext?`, and next season's cap is ${m(E.capOf(g.year+(1))[0],1)}`:''}.</p>${easy?`<button class="go" data-act="offer:${p.id}">${g.phase==='fa'&&fa?'Offer':'Sign for'} ${m(w.a)} × ${plural(w.y,'year')}</button><details style="margin-top:10px"><summary style="cursor:pointer;padding:8px 0">Offer something different</summary>`:''}<div class="row"><label for="oa">Salary, $M</label><input id="oa" type="number" inputmode="decimal" step="0.05" min="0.85" style="width:110px" value="${(old?old.a:w.a).toFixed(3).replace(/0$/,'')}"><label for="oy">Years</label><select id="oy">${Array.from({length:E.maxY(p,g.me)},(_,i)=>`<option ${i+1===(old?old.y:w.y)?'selected':''}>${i+1}</option>`).join('')}</select><button class="go" data-act="offer:${p.id}">${g.phase==='fa'&&fa?'Send offer':'Offer'}</button></div>${easy?'</details>':''}<p id="om" style="margin:0"><b>${esc(msg)}</b></p></div>`:''}
  ${mine?`<div class="row">${easy?'':p.s==='N'?`<button data-act="down:${p.id}">Send down</button>`:`<button data-act="up:${p.id}">Add to active roster</button>`}<button data-act="block:${p.id}">${g.block.includes(p.id)?'Take off':'Put on'} the trade block</button>${p.s==='A'&&!easy?`<button data-act="cut:${p.id}">Release</button>`:''}${bo&&bo.left>0?`<button data-act="buy:${p.id}">Buy out: ${m(bo.a)} for ${plural(bo.y,'year')}</button>`:''}</div>`:p.t>=0&&p.c&&E.tradeOpen()?`<button class="go" data-act="want:${p.id}">Trade for ${esc(p.n)}</button>`:''}
  ${p.st[0]||p.h.length?`<div class="scroll" style="margin-top:14px"><table><thead><tr><th class="name">Season</th><th>Team</th><th>GP</th>${p.p==='G'?'<th>Wins</th><th>Save %</th>':'<th>G</th><th>A</th><th>Pts</th>'}</tr></thead><tbody>${[...(p.st[0]&&!(p.h[0]&&p.h[0][0]===g.year)?[[g.year,p.t,...p.st]]:[]),...p.h].map(h=>`<tr><td class="name">${h[0]}-${(h[0]+1)%100}</td><td>${T[h[1]]?.ab||'FA'}</td><td>${h[2]}</td><td>${h[3]}</td>${p.p==='G'?`<td>${pct(1-h[4]/(h[5]||1))}</td>`:`<td>${h[4]}</td><td>${h[3]+h[4]}</td>`}</tr>`).join('')}</tbody></table></div>`:''}`;
  if(!$('dlg').open)$('dlg').showModal()}
function coaches(){cur=null;$('dlg').innerHTML=`<div class="row" style="justify-content:space-between"><h2 style="margin:0">Coaches</h2><button data-act="close">Close</button></div><p>Changing coaches costs a little owner trust.</p>${E.coachPool().map((c,i)=>`<div class="note"><p><b>${esc(c.n)}</b>: ${coachTxt(c)}</p><button data-act="hire:${i}">Hire</button></div>`).join('')}`;$('dlg').showModal()}

/* ---------- simulation ---------- */
function sim(n){const g=G(),ph=g.phase,r0=g.po&&g.po.r,off=g.offers.length;let k=0,stop='';
  const lim=n==='dl'?E.deadline()-1-g.day:n==='end'||n==='rd'||n==='cup'?400:+n;
  while(k<lim){if(easy&&(k%5===0||E.problems().length))tidy();if(playing()&&E.problems().length){stop=k?'Stopped: your roster needs attention.':'Fix your roster first.';break}E.day();k++;
    if(g.phase!==ph)break;if(n==='rd'&&g.po.r!==r0)break;if(n!=='1'&&g.phase==='reg'&&g.offers.length>off&&n!=='end'){stop='Stopped: a club made you a trade offer.';break}}
  if(g.phase!==ph||stop.includes('offer'))view='office';if(stop.includes('roster'))view='roster';if(stop)toast(stop);save(g.phase!==ph)}

const A={
 new(t){if(checking)return toast('Checking for your saved game. Try again in a moment.');if(cont&&armed!==t){armed=t;return toast(`Starting with ${T[t].nick} replaces your saved game. Tap again to confirm.`)}
  try{E.newGame(+t,DATA)}catch(e){console.error(e);return toast('The league could not be set up.')}started=true;view='office';sort={};save(true);scrollTo(0,0)},
 continue(){E.load(cont.G);stamp=cont.stamp;started=true;view='office'},
 go(v){view=v;sel=null;scrollTo(0,0)}, sub(k,v){sub[k]=v;sel=null}, sim,
 mode(){easy=!easy;try{localStorage.setItem('frontoffice.full',easy?'0':'1')}catch{}tidy();save();toast(easy?'Simple mode is on.':'Full control is on.');scrollTo(0,0)}, need(){sub.team='need';view='roster';scrollTo(0,0)},
 todraft(){E.startDraft();view='draft';save(true)}, dr(k){if(k==='me')E.draftTo();else while(G().phase==='draft')E.draftPick();if(G().phase==='resign')view='office';save(G().phase==='resign')},
 pick(id){E.draftPick(+id);toast(`You drafted ${E.P(+id).n}.`);if(G().phase==='resign')view='office';save()}, sc(id){E.scoutP(+id);save()},
 endresign(){E.endResign();view='fa';save(true)},
 fa(n){let o=[];for(let i=0;i<+n;i++)o.push(...E.faDay());const s=o.filter(x=>x[1]!==2).map(x=>x[1]===1?`${x[0]} signed with you.`:`${x[0]} chose ${T[x[2]].nick}.`);const u=o.filter(x=>x[1]===2);toast(s.join(' ')||(u.length?`${u[u.length-1][0]} is still thinking it over or wants more.`:'A quiet day.'));save()},
 endfa(){if(easy){autoLines();E.autoRoster(G().me)}const e=E.problems();if(e.length)return toast('Fix your roster first: '+e[0]);E.endFA();view='office';save(true)},
 auto(){autoLines();E.autoRoster(G().me);const e=E.problems();toast(e.length?'Still a problem: '+e[0]+' Try a trade.':'The assistant GM set your roster.');save()},
 best(){autoLines();E.dirty(G().me);save()}, slot(k,i){slot(k,+i);save()},
 up(id){out(E.callUp(E.P(+id)))}, down(id){out(E.sendDown(E.P(+id)))}, ir(id){out(E.toIR(E.P(+id)))}, cut(id){out(E.cut(E.P(+id)))},
 block(id){const g=G(),i=g.block.indexOf(+id);i<0?g.block.push(+id):g.block.splice(i,1);toast(i<0?'Other clubs know this player is available.':'Off the trade block.');save()},
 buy(id){const e=E.doBuyout(E.P(+id));toast(e||'Buyout complete.');if(!e)$('dlg').close();save()},
 offer(id){const p=E.P(+id),a=parseFloat($('oa').value),y=+$('oy').value;if(!(a>0))return msg='Enter a salary.';if(G().phase==='fa'&&p.t<0){const e=E.bid(p.id,a,y);msg=e||'Offer sent. The answer comes when you go to the next day.'}else msg=E.offerDeal(p,a,y)[1];save()},
 ans(id,y){out(E.answer(+id,y==='1'))}, ctr(id){const g=G(),o=g.offers.find(o=>o.id===+id);tr={t:o.t,a:o.a.map(x=>({...x})),b:o.b.map(x=>({...x}))};view='trade'},
 prop(){const r=E.propose(tr.t,tr.a,tr.b);if(r[0])tr.a=tr.b=[],tr.a=[],tr.b=[];out(r)}, sweet(){const r=E.sweeten(tr.t,tr.a,tr.b);if(r.add){tr.a.push(...r.add);toast('They would do it if you add '+r.add.map(x=>x.k?'a '+E.pkName(E.pk(x.k))+' pick':E.P(x.p).n).join(' and ')+'.')}else toast(r.ok?'They would already say yes.':r.why||'You don’t have enough to offer for this.')},
 clr(){tr.a=[];tr.b=[]}, rm(k,i){tr[k].splice(+i,1)}, tw(t){tr={t:+t,a:[],b:[]};view='trade'}, want(id){const p=E.P(+id);if(tr.t!==p.t)tr={t:p.t,a:[],b:[]};if(!tr.b.some(x=>x.p===p.id))tr.b.push({p:p.id});view='trade';$('dlg').close();scrollTo(0,0)},
 tm(t){tview=+t;view='league';sub.league='teams'}, coach(){coaches()}, hire(i){E.hire(+i);$('dlg').close();save()}, job(t){E.switchTeam(+t);toast('Welcome to '+T[+t].city+'.');save(true)}, close(){$('dlg').close()}};
function out(r){toast(r[1]);save()}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act],[data-p],[data-sort]');if(!b)return;
  if(b.dataset.p){return card(+b.dataset.p)}
  if(b.dataset.sort){const [k,i]=b.dataset.sort.split(':'),c=sort[k];sort[k]=c&&c[0]===+i?[+i,-c[1]]:[+i,b.closest('th').classList.contains('name')?1:-1];return render()}
  const [f,...a]=b.dataset.act.split(':');A[f](...a);if(/^(ans|prop|offer|new|continue)$/.test(f))tidy();render();if($('dlg').open&&cur!==null&&f!=='close')card(cur)});
document.addEventListener('change',e=>{const d=e.target.dataset,v=e.target.value,id=e.target.id;
  if(d.as){const [k,t,i]=d.as.split(':');if(e.target.checked)tr[k].push(t==='p'?{p:+i}:{k:+i});else tr[k]=tr[k].filter(x=>x[t]!==+i);keep()}
  else if(d.ret){const [k,i]=d.ret.split(':');tr[k][+i].r=+v;render()}
  else if(id==='tt'){tr={t:+v,a:tr.a,b:[]};render()}else if(id==='tv'){tview=+v;render()}else if(id==='fpos'){fpos=v;render()}});
document.addEventListener('input',e=>{if(e.target.id==='fq'){q=e.target.value;const at=e.target.selectionStart;render();$('fq').setSelectionRange(at,at)}});
function keep(){const s=[...document.querySelectorAll('.assets')].map(x=>x.scrollTop);render();document.querySelectorAll('.assets').forEach((x,i)=>x.scrollTop=s[i]||0)}
addEventListener('pagehide',()=>{if(started&&cloud)push()});

/* ---------- boot ---------- */
function boot(d){try{cont=JSON.parse(localStorage.getItem(KEY))}catch{}if(cont&&!cont.G?.ps)cont=null;
  if(d?.on&&cont){A.continue();if(V[d.view])view=d.view}render();connect()}
const hot=window.claude?.hot;hot?.snapshot?.(()=>({on:started,view}));if(hot?.ready)hot.ready(boot);else boot(hot?.data);
}
