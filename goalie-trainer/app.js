{
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const KEY = 'crease-vision-1';
let store = { level: 1, catches: 'L', sound: false, runs: [], zones: {}, tags: [], adapt: 800 };
try { store = { ...store, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
const pct = (a, b) => b ? Math.round(100 * a / b) + '%' : '–';
const press = (box, on) => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', on(b)));
const zoneName = id => id === 'FIVE' ? 'five-hole' : `${(id[0] === 'L') === (store.catches === 'L') ? 'glove' : 'blocker'} ${id[1] === 'H' ? 'high' : 'low'}`;
const TYPE = { wrist: 'wrist shot', snap: 'snapshot', slap: 'slapshot', backhand: 'backhand', 'tip-in': 'tip-in', deflected: 'deflection' };

function fit(cv) {
  const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.round((r.width || W) * d), h = Math.round((r.width || W) * .6 * d);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = cv.getContext('2d'); g.setTransform(w / W, 0, 0, h / H, 0, 0); return g;
}
const toLogical = (el, e) => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };

let ac;
function beep(f, d = .08, v = .12) {
  if (!store.sound) return;
  try { ac ||= new AudioContext(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(v, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d); } catch {}
}

/* ---------- drills ---------- */
const LEVELS = [['Rookie', 900], ['Junior', 650], ['College', 480], ['Pro', 330], ['Adaptive', 0], ['NHL', 220]], ORDER = [0, 1, 2, 3, 5, 4];
const DRILLS = {
  shots: { name: 'Live shots', n: 10, unit: 'saves', about: 'A shooter comes in and lets it go. Read the blade, then tap where the puck will cross before it gets there.' },
  read: { name: 'Blade read', n: 10, unit: 'reads', about: 'Your view narrows to the stick. At release everything goes dark. Call the spot from the blade alone.' },
  traffic: { name: 'Traffic and tips', n: 10, unit: 'saves', about: 'Find the puck through bodies in front. Some shots get tipped, so stay patient and react to the new line.' },
  picture: { name: 'Picture, then save', n: 6, unit: 'saves', about: 'You are told the shot. Close your eyes and picture stopping it. Then it comes for real.' },
  lights: { name: 'Quick hands', n: 20, unit: 'correct', about: 'Pure reaction. A puck pops up: tap it. A red X pops up: hold still.' },
  track: { name: 'Track the pucks', n: 5, unit: 'pucks found', about: 'Follow the marked pucks as they all start to look the same. Trains tracking through a scramble.' },
  scan: { name: 'Shoulder check', n: 6, unit: 'players placed', about: 'You get one quick look at the rush. Then tap where each attacker was, puck carrier first.' },
};
let drill = 'shots', run = null;
const cv = $('cv'), over = $('over'), say = (t, c = '') => { $('say').textContent = t; $('say').className = c; };
const lvl = () => store.level;
const flight = () => LEVELS[lvl()][1] || store.adapt;
const wait = (ms, r) => new Promise(ok => { const t = setTimeout(() => ok(r === run), ms); r.timers.push(t); });

function menus() {
  $('drills').innerHTML = Object.entries(DRILLS).map(([k, d]) => `<button data-d="${k}" aria-pressed="${k === drill}">${d.name}</button>`).join('');
  $('levels').innerHTML = ORDER.map(i => `<button data-l="${i}" aria-pressed="${i === lvl()}">${LEVELS[i][0]}</button>`).join('');
  $('lvlNote').textContent = lvl() === 4 ? 'Speeds up when you save, slows down when you miss.' : `The puck reaches you in ${(LEVELS[lvl()][1] / 1000).toFixed(2)} seconds, about ${Math.round(7.4 / LEVELS[lvl()][1] * 1000 * 2.237)} mph.`;
  $('drills').querySelector('[aria-pressed=true]').scrollIntoView({ block: 'nearest', inline: 'center' }); press($('catches'), b => b.dataset.c === store.catches); $('sound').setAttribute('aria-pressed', store.sound); $('sound').textContent = store.sound ? 'Sound on' : 'Sound off';
}
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let idleRaf = 0;
const idle = makeShot({ zone: 'RH', type: 'wrist', hand: 'R', x: -.4, z: 6.4, noise: 0, spot: .5 }); idle.drift = 0;
function intro() {
  endRun(); $('rinkStage').hidden = true; cv.hidden = false; const t0 = performance.now() + 60000, live = now => { drawWide(fit(cv), idle, now - t0, { catches: store.catches }); if (!calm) idleRaf = requestAnimationFrame(live); }; live(performance.now());
  over.hidden = false; over.innerHTML = `<h3>${DRILLS[drill].name}</h3><p>${DRILLS[drill].about}</p><button class="go" id="start">Start</button>`;
  $('start').onclick = start; $('hud').innerHTML = `<span><b>${DRILLS[drill].n}</b>${['track', 'scan'].includes(drill) ? 'rounds' : 'shots'}</span>`; say('');
}
// Keep the screen on during drills and guided sessions.
let lock = null, wantLock = false;
async function awake(on) {
  wantLock = on; try { if (on && !lock) { const l = await navigator.wakeLock?.request('screen'); if (!l) return; if (!wantLock) return void l.release(); lock = l; l.onrelease = () => { if (lock === l) lock = null; }; } else if (!on && lock) { const l = lock; lock = null; await l.release(); } } catch {}
}
function endRun() { cancelAnimationFrame(idleRaf); if (run) { run.timers.forEach(clearTimeout); cancelAnimationFrame(run.raf); } run = null; $('stop').hidden = true; document.body.classList.remove('playing'); awake(false); }
function start() {
  endRun(); over.hidden = true; say(''); document.activeElement?.blur();
  const r = run = { d: drill, i: 0, hit: 0, of: 0, times: [], timers: [], level: lvl(), onTap: null, key: null }; $('stop').hidden = false; document.body.classList.add('playing'); awake(true);
  if (store.sound) beep(660);
  ({ lights: lightsRun, track: trackRun, scan: scanRun }[drill] || shotsRun)(r);
}
function hud(r) {
  const avg = r.times.length ? Math.round(r.times.reduce((a, b) => a + b) / r.times.length) : 0;
  $('hud').innerHTML = `<span><b>${Math.min(r.i + 1, DRILLS[r.d].n)}/${DRILLS[r.d].n}</b></span><span><b>${r.hit}</b>${DRILLS[r.d].unit}</span>` + (avg ? `<span><b>${avg}</b>ms average</span>` : '') + (r.level === 4 && ['shots', 'traffic', 'picture'].includes(r.d) ? `<span><b>${(store.adapt / 1000).toFixed(2)}</b>s flight</span>` : '');
}
function finish(r) {
  const ms = r.times.length ? Math.round(r.times.reduce((a, b) => a + b) / r.times.length) : null;
  const best = Math.max(-1, ...store.runs.filter(q => q.d === r.d && q.level === r.level).map(q => q.hit / q.of));
  store.runs.push({ d: r.d, t: Date.now(), hit: r.hit, of: r.of, ms, level: r.level }); store.runs = store.runs.slice(-300); save();
  endRun(); const isBest = best >= 0 && r.hit / r.of > best;
  over.hidden = false; over.innerHTML = `<h3>${r.hit} of ${r.of} ${DRILLS[r.d].unit}</h3><p>${isBest ? 'Your best at this level. ' : ''}${ms ? `Average response ${ms} ms. ` : ''}${r.hit / r.of >= .8 ? 'Move up a level.' : r.hit / r.of < .4 ? 'Slow it down a level and watch the blade longer.' : 'Good level for you. Run it again.'}</p><button class="go" id="start">Go again</button>`;
  $('start').onclick = start;
}

function cueText(s) {
  const face = s.loft > 14 ? 'The face was open' : s.loft < -4 ? 'The face was closed over the puck' : 'The face was nearly square';
  const aim = Math.abs(s.yaw) < 11 ? 'pointed at your middle' : `pointed to your ${zoneName(s.yaw < 0 ? 'LH' : 'RH').split(' ')[0]} side`;
  const honest = (s.loft > 14) === ZONES[s.zone].high && Math.sign(Math.abs(s.yaw) < 11 ? 0 : s.yaw) === ZONES[s.zone].side;
  return `${face} and ${aim}${honest || s.tip ? '' : ', a disguised release'}.`;
}
const NOISE = [.1, .3, .55, .85, .4, .9];

async function shotsRun(r) {
  const n = DRILLS[r.d].n;
  for (; r.i < n; r.i++) {
    hud(r);
    const o = { flight: flight(), noise: NOISE[lvl()] };
    if (r.d === 'traffic') { o.z = rnd(7.8, 9.5); o.x = rnd(-1.3, 1.3); o.type = pick(['wrist', 'snap', 'slap']); o.flight *= 1.2; }
    const s = makeShot(o);
    if (r.d === 'traffic') {
      s.traffic = [{ x: s.x * .5 - rnd(.45, .75), z: 3.6, p: rnd(0, 6), n: 44 }, { x: s.x * .42 + rnd(.5, .75), z: 2.7, p: rnd(0, 6), n: 7 }];
      if (Math.random() < .45) { s.tip = { x: rnd(-.35, .35), y: rnd(.08, .4), z: 2.3 }; s.traffic[1].stick = s.tip; s.yaw = rnd(-14, 14); s.loft = -8; }
      s.traffic.sort((a, b) => b.z - a.z);
    }
    if (r.d === 'picture') {
      over.hidden = false; over.innerHTML = `<h3>${s.hand === 'R' ? 'Right' : 'Left'} shot, ${TYPE[s.type]}, ${zoneName(s.zone)}</h3><p>Close your eyes. See the blade, see the puck leave it, feel yourself get there. Open them when you have made the save twice.</p><button class="go" id="ready">I’ve made the save</button>`;
      say(''); await new Promise(ok => { $('ready').onclick = ok; }); if (r !== run) return; over.hidden = true;
    }
    const res = await oneShot(r, s); if (r !== run) return;
    r.of++; const z = store.zones[s.zone] ||= [0, 0]; z[1]++;
    if (res.ok) { r.hit++; z[0]++; } if (res.ms != null) r.times.push(Math.max(0, Math.round(res.ms)));
    if (r.level === 4 && r.d !== 'read') store.adapt = Math.round(Math.min(1200, Math.max(260, store.adapt * (res.ok ? .94 : 1.09))));
    save(); hud(r); beep(res.ok ? 880 : 180, .15);
    say((res.ok ? 'Saved. ' : res.zone ? `${res.late ? 'Right spot, too late.' : `It went ${zoneName(s.zone)}. You called ${zoneName(res.zone)}.`} ` : `Goal, ${zoneName(s.zone)}. `) + (s.tip ? 'It was tipped in front. ' : cueText(s)), res.ok ? 'ok' : 'no');
    if (!await wait(r.d === 'read' ? 1500 : 1700, r)) return;
  }
  finish(r);
}
// Plays one shot and resolves with the goalie's answer.
function oneShot(r, s) {
  return new Promise(done => {
    const focus = r.d === 'read', t0 = performance.now() + s.load + rnd(900, 2300), dark = focus ? 40 : Infinity;
    let ans = null, darkAt = 0, replayAt = 0, over2 = false;
    r.onTap = (zone, at) => { if (ans || (focus ? !darkAt : at - t0 < -s.load)) return; ans = { zone, at, ms: focus ? at - darkAt : at - t0 }; if (focus) replayAt = performance.now(); beep(520, .04); };
    const res = () => { const right = ans?.zone === s.zone, late = right && !focus && ans.ms > s.flight; return { ok: right && !late, zone: ans?.zone, late, ms: ans?.ms }; };
    const frame = now => {
      if (r !== run) return; const t = now - t0, g = fit(cv);
      if (focus) {
        if (t < dark) drawFocus(g, s, t);
        else if (!replayAt) { // black out, then ask on an empty net
          if (!darkAt) darkAt = now;
          if (now - darkAt < 350) { g.fillStyle = '#081a40'; g.fillRect(0, 0, W, H); } else { drawWide(g, null, 0, { catches: store.catches }); ZIDS.forEach(z => drawZone(g, z, '#1450b8', 'rgba(255,255,255,.45)', true)); }
        } else { // answer: slow replay from the crease
          const q = Math.min(1, (now - replayAt) / 1500), rt = mix(-s.load * .5, s.flight, q);
          drawWide(g, s, rt, { zone: ans.zone, k: q * 3 - 2, catches: store.catches });
          drawZone(g, ans.zone, ans.zone === s.zone ? '#0b7a5e' : '#cf202e'); if (ans.zone !== s.zone && q > .9) drawZone(g, s.zone, '#f2b91d');
          if (q === 1 && !over2) { over2 = true; done(res()); return; }
        }
      } else {
        drawWide(g, s, t, { zone: ans?.zone, k: ans ? (now - ans.at) / 130 : 0, catches: store.catches });
        if (t >= s.flight && !over2) { over2 = now; }
        if (over2) { const a = res(); drawZone(g, s.zone, a.ok ? '#0b7a5e' : '#cf202e', a.ok ? 'rgba(11,122,94,.22)' : 'rgba(207,32,46,.24)'); if (now - over2 > 60) { r.onTap = null; done(a); return; } }
      }
      r.raf = requestAnimationFrame(frame);
    };
    r.raf = requestAnimationFrame(frame);
  });
}

async function lightsRun(r) {
  const limit = [1100, 850, 650, 500, 750, 430][lvl()], g0 = z => { const g = fit(cv); drawWide(g, null, 0, { catches: store.catches }); return g; };
  let last = '';
  for (; r.i < DRILLS.lights.n; r.i++) {
    hud(r); g0(); r.onTap = null; if (!await wait(rnd(600, 1900), r)) return;
    const zone = pick(ZIDS.filter(z => z !== last)), hold = Math.random() < .25; last = zone;
    const g = g0(), b = zoneBox(zone), x = b[0] + b[2] / 2, y = b[1] + b[3] / 2;
    g.fillStyle = hold ? '#fff' : '#f2b91d'; g.beginPath(); g.arc(x, y, 66, 0, 7); g.fill();
    if (hold) { g.strokeStyle = '#cf202e'; g.lineWidth = 20; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 32, y - 32); g.lineTo(x + 32, y + 32); g.moveTo(x + 32, y - 32); g.lineTo(x - 32, y + 32); g.stroke(); }
    else { g.fillStyle = '#14161a'; g.fillRect(x - 42, y - 13, 84, 26); for (const k of [13, -13]) { g.beginPath(); g.ellipse(x, y + k, 42, 17, 0, 0, 7); g.fill(); } g.fillStyle = '#3a3f49'; g.beginPath(); g.ellipse(x, y - 13, 36, 13, 0, 0, 7); g.fill(); }
    const at0 = performance.now();
    const tap = await new Promise(ok => { r.onTap = (z, at) => ok({ z, ms: at - at0 }); r.timers.push(setTimeout(() => ok(null), limit)); });
    if (r !== run) return; r.onTap = null; r.of++;
    const good = hold ? !tap : tap?.z === zone; if (good) { r.hit++; if (tap) r.times.push(Math.round(tap.ms)); }
    beep(good ? 880 : 180, .1); say(good ? (hold ? 'Good patience.' : `${Math.round(tap.ms)} ms, ${zoneName(zone)}.`) : hold ? 'That was a hold. Stay set.' : tap ? 'Wrong spot.' : 'Too slow.', good ? 'ok' : 'no');
  }
  g0(); finish(r);
}

async function trackRun(r) {
  const [k, n, v] = [[2, 7, 150], [3, 8, 190], [4, 10, 230], [5, 12, 280], [3, 9, 210], [5, 13, 330]][lvl()], R = 27;
  for (; r.i < DRILLS.track.n; r.i++) {
    hud(r); const ps = [];
    while (ps.length < n) { const p = { x: rnd(60, 940), y: rnd(60, 540) }; if (ps.every(q => Math.hypot(q.x - p.x, q.y - p.y) > 85)) { const a = rnd(0, 6.28); ps.push({ ...p, vx: Math.cos(a) * v, vy: Math.sin(a) * v, hit: ps.length < k }); } }
    say(`Remember the ${k} marked pucks.`);
    const draw = mode => {
      const g = fit(cv); g.fillStyle = '#f5fafc'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(207,32,46,.55)'; g.lineWidth = 6; g.beginPath(); g.arc(500, 300, 210, 0, 7); g.stroke(); g.fillStyle = 'rgba(20,80,184,.55)'; g.fillRect(492, 0, 16, H);
      for (const p of ps) { if ((mode === 'show' && p.hit) || p.sel) { g.fillStyle = mode === 'end' && !p.hit ? '#cf202e' : '#f2b91d'; g.beginPath(); g.arc(p.x, p.y, R + 13, 0, 7); g.fill(); } else if (mode === 'end' && p.hit) { g.strokeStyle = '#cf202e'; g.lineWidth = 6; g.beginPath(); g.arc(p.x, p.y, R + 10, 0, 7); g.stroke(); }
        g.fillStyle = '#14161a'; g.beginPath(); g.arc(p.x, p.y, R, 0, 7); g.fill(); g.strokeStyle = '#4a505c'; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, R - 7, 0, 7); g.stroke(); }
    };
    draw('show'); if (!await wait(2000, r)) return; say('Keep them in view.');
    await new Promise(ok => {
      const s0 = performance.now(); let last = s0;
      const f = now => {
        if (r !== run) return ok(); const dt = Math.min(.04, (now - last) / 1000); last = now;
        for (const p of ps) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.x < R || p.x > W - R) { p.vx = Math.abs(p.vx) * (p.x < R ? 1 : -1); } if (p.y < R || p.y > H - R) { p.vy = Math.abs(p.vy) * (p.y < R ? 1 : -1); } }
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { // equal-mass bounce
          const a = ps[i], b = ps[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; if (d > R * 2) continue;
          const q = ((a.vx - b.vx) * dx + (a.vy - b.vy) * dy) / d; if (q > 0) { a.vx -= q * dx / d; a.vy -= q * dy / d; b.vx += q * dx / d; b.vy += q * dy / d; }
        }
        draw(''); if (now - s0 > 6500) ok(); else r.raf = requestAnimationFrame(f);
      }; r.raf = requestAnimationFrame(f);
    });
    if (r !== run) return; say(`Tap the ${k} pucks you were tracking.`);
    await new Promise(ok => { r.onPoint = (x, y) => { const p = ps.map(q => [Math.hypot(q.x - x, q.y - y), q]).sort((a, b) => a[0] - b[0])[0]; if (p[0] > 60) return; p[1].sel = !p[1].sel; draw(''); if (ps.filter(q => q.sel).length === k) ok(); }; });
    r.onPoint = null; const got = ps.filter(p => p.sel && p.hit).length; r.hit += got; r.of += k; draw('end'); hud(r); beep(got === k ? 880 : 300, .15); say(`${got} of ${k} right.`, got === k ? 'ok' : 'no'); if (!await wait(1700, r)) return;
  }
  finish(r);
}

/* rink map: goal at the bottom, coordinates in feet (NHL x toward the net at 89, y across) */
const RX = y => 42.5 + y, RY = x => x - 25;
const rink = (inner, id = '') => `<svg ${id && `id="${id}"`} class="rink" viewBox="-.6 0 86.2 76.6" role="img" aria-label="Offensive zone seen from above"><rect width="85" height="120" y="-44" rx="26" fill="#f4f8fa" stroke="#2a323c" stroke-width=".7"/><path d="M0 .6H85" stroke="#1450b8" stroke-width="1.2"/><path d="M4 64H81" stroke="#cf202e" stroke-width=".4"/><path d="M34.5 64V60A8.4 8.4 0 0 0 50.5 60V64Z" transform="matrix(1 0 0 -1 0 124)" fill="none"/><path d="M36.5 64V60A6 6 0 0 1 48.5 60V64Z" fill="#bfe0f5" stroke="#cf202e" stroke-width=".35"/><rect x="39.5" y="64" width="6" height="3.4" rx="1" fill="#e8edf2" stroke="#cf202e" stroke-width=".5"/>${[-22, 22].map(y => `<circle cx="${RX(y)}" cy="44" r="15" fill="none" stroke="#cf202e" stroke-width=".35"/><circle cx="${RX(y)}" cy="44" r="1" fill="#cf202e"/>`).join('')}${inner}</svg>`;
const man = (p, fill, t = '') => `<circle cx="${RX(p.y)}" cy="${RY(p.x)}" r="2.3" fill="${fill}" stroke="#fff" stroke-width=".5"/><text x="${RX(p.y)}" y="${RY(p.x) + 1}" font-size="2.8" font-weight="700" fill="#fff" text-anchor="middle">${esc(t)}</text>`;

async function scanRun(r) {
  const n = [2, 3, 4, 5, 3, 5][lvl()], look = [2000, 1500, 1100, 800, 1200, 600][lvl()], box = $('rinkStage'); cv.hidden = true; box.hidden = false; box.style.height = '100%';
  const show = (h) => { box.innerHTML = rink(h); box.firstChild.style.maxHeight = '100%'; };
  for (; r.i < DRILLS.scan.n; r.i++) {
    hud(r); show(''); say('Eyes up.'); if (!await wait(1100, r)) return;
    const lanes = [[62, -24], [62, 24], [70, 0], [48, -14], [48, 14], [82, -9], [82, 9], [40, 0], [74, 28], [74, -28]].sort(() => Math.random() - .5);
    const at = lanes.slice(0, n).map(([x, y]) => ({ x: x + rnd(-4, 4), y: y + rnd(-5, 5) }));
    const def = at.slice(1).filter(() => Math.random() < .65).map(p => ({ x: mix(p.x, 89, .22), y: mix(p.y, 0, .22) + 2 }));
    const puck = p => `<circle cx="${RX(p.y) + 3.4}" cy="${RY(p.x) + 1.2}" r="1" fill="#14161a"/>`, men = def.map(p => man(p, '#8b98ab')).join('') + at.map(p => man(p, '#cf202e')).join('') + puck(at[0]);
    show(men); if (!await wait(look, r)) return; let marks = []; show(''); say(`Tap where the ${n} red attackers were. Puck carrier first.`);
    await new Promise(ok => { r.onRink = (x, y) => { marks.push({ x, y }); show(marks.map((m, i) => man(m, '#1450b8', i + 1)).join('')); if (marks.length === n) ok(); }; });
    r.onRink = null; const free = [...at]; let got = 0; const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), carrier = D(marks[0], at[0]) < 10;
    marks.forEach((m, i) => { const c = (i ? free : [at[0]]).map(p => [D(p, m), p]).sort((a, b) => a[0] - b[0])[0]; if (c && c[0] < 10) { got++; free.splice(free.indexOf(c[1]), 1); } });
    r.hit += got; r.of += n; show(men + marks.map((m, i) => man(m, '#1450b8', i + 1)).join('')); hud(r); beep(got === n ? 880 : 300, .15); say(`${got} of ${n} placed. ${carrier ? 'You had the puck carrier.' : 'You lost the puck carrier. Find the puck first, then the back door.'}`, got === n ? 'ok' : 'no'); if (!await wait(2300, r)) return;
  }
  finish(r);
}

$('stage').addEventListener('pointerdown', e => {
  if (!run || !over.hidden) return; const [x, y] = toLogical($('stage'), e);
  if (run.onPoint) run.onPoint(x, y); else if (run.onTap) run.onTap(zoneAt(x, y), performance.now());
  else if (run.onRink) { const v = $('rinkStage').firstChild, q = new DOMPoint(e.clientX, e.clientY).matrixTransform(v.getScreenCTM().inverse()); if (q.x > 0 && q.x < 85) run.onRink(q.y + 25, q.x - 42.5); }
});
const KEYS = { q: 'LH', a: 'LL', ' ': 'FIVE', p: 'RH', l: 'RL' };
addEventListener('keydown', e => { const z = KEYS[e.key.toLowerCase()]; if (z && run?.onTap && !e.repeat && over.hidden) { e.preventDefault(); run.onTap(z, performance.now()); } });
$('drills').onclick = e => { const d = e.target.dataset.d; if (d) { drill = d; menus(); intro(); } };
$('levels').onclick = e => { const l = e.target.dataset.l; if (l) { store.level = +l; save(); menus(); if (run) intro(); } };
$('catches').onclick = e => { const c = e.target.dataset.c; if (c) { store.catches = c; save(); menus(); if (!run) intro(); } };
$('sound').onclick = () => { store.sound = !store.sound; save(); menus(); beep(880); };
$('stop').onclick = intro;

/* ---------- blade lab ---------- */
let labRaf = 0, labT = -1;
function labShot() {
  const loft = +$('loft').value, yaw = +$('yaw').value, side = Math.abs(yaw) < 11 ? 0 : Math.sign(yaw), ty = Math.max(.04, .52 + loft / 68), high = ty > .6;
  const zone = side ? (side < 0 ? 'L' : 'R') + (high ? 'H' : 'L') : 'FIVE';
  const s = makeShot({ zone, loft, yaw, spot: +$('spot').value, hand: $('hand').value, type: $('stype').value, x: 0, z: 6.5, flight: 900 }); s.tx = yaw / 34 * .82; s.ty = ty; s.drift = 0; return s;
}
function lab() {
  if ($('v-blade').hidden) return; const s = labShot(), g = fit($('labNet'));
  $('loftT').textContent = s.loft > 14 ? `open ${s.loft}°, puck climbs` : s.loft < -4 ? `closed ${-s.loft}°, puck stays down` : 'near square, mid height';
  $('yawT').textContent = Math.abs(s.yaw) < 11 ? 'at your middle' : `to your ${s.yaw < 0 ? 'left' : 'right'}, ${zoneName(s.yaw < 0 ? 'LH' : 'RH').split(' ')[0]} side`;
  drawFocus(fit($('labBlade')), s, labT < -.5 ? 0 : Math.min(0, labT * 1));
  drawWide(g, s, labT === -1 ? 0 : labT, { catches: store.catches }); const p = proj(WIDE, { x: s.tx, y: s.ty, z: 0 });
  g.strokeStyle = '#cf202e'; g.lineWidth = 5; g.beginPath(); g.arc(p.x, p.y, 26, 0, 7); g.moveTo(p.x - 38, p.y); g.lineTo(p.x + 38, p.y); g.moveTo(p.x, p.y - 38); g.lineTo(p.x, p.y + 38); g.stroke();
  $('labSay').textContent = `${cueText({ ...s, tip: 1 })} The puck crosses ${s.ty > .45 && Math.abs(s.yaw) < 11 ? 'up the middle, into your chest' : zoneName(s.zone)}.`;
}
$('v-blade').addEventListener('input', () => { cancelAnimationFrame(labRaf); labT = -1; lab(); });
$('shoot').onclick = () => {
  cancelAnimationFrame(labRaf); const s = labShot(), t0 = performance.now() + (s.load + 300) * 1.6;
  const f = now => { labT = (now - t0) / 1.6; drawFocus(fit($('labBlade')), s, Math.min(labT, 260)); drawWide(fit($('labNet')), s, labT, { catches: store.catches }); if (labT < s.flight) labRaf = requestAnimationFrame(f); else { labT = -1; labRaf = setTimeout(lab, 700); } };
  labRaf = requestAnimationFrame(f);
};

/* ---------- film room ---------- */
const D = window.NHL, day = d => new Date(d + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
let pi = 0, list = D.plays;
const EV = { faceoff: 'a faceoff', giveaway: 'a giveaway', takeaway: 'a takeaway', 'shot-on-goal': 'a shot on goal', 'blocked-shot': 'a blocked shot', 'missed-shot': 'a missed shot', hit: 'a hit' };
const opts = (id, label, a) => `<label for="${id}">${label}<select id="${id}">${a.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`;
const zoneOpts = () => [['', 'Choose'], ...ZIDS.map(z => [z, zoneName(z)[0].toUpperCase() + zoneName(z).slice(1)])];
function play() {
  const p = list[pi], left = (p.shoots === 'R') !== (p.type === 'backhand'), dist = Math.hypot(89 - p.x, p.y), ang = Math.round(Math.atan2(Math.abs(p.y), 89 - p.x) / RAD);
  $('map').innerHTML = rink(`<path d="M${RX(p.y)} ${RY(p.x)}L39.5 64H45.5Z" fill="#cf202e" opacity=".16"/>${man(p, '#cf202e')}`);
  $('pTitle').textContent = `${p.shooter}, ${TYPE[p.type]}`; $('pSub').textContent = `${p.match}, ${day(p.date)}. Period ${p.period}, ${p.time}. On ${p.goalie}, who catches ${p.catches === 'L' ? 'left' : 'right'}.`;
  $('pQ').textContent = `${p.shooter} shoots ${p.shoots === 'R' ? 'right' : 'left'}. Facing the shooter square on, which side of your body is the blade on?`;
  $('pA').innerHTML = '<button data-a="1">My left</button><button data-a="0">My right</button>'; $('pFacts').hidden = true;
  $('pA').onclick = e => {
    const a = e.target.dataset.a; if (a == null) return; const ok = (a === '1') === left, mid = Math.abs(p.y) < 5;
    $('pA').innerHTML = `<b class="${ok ? 'ok' : 'no'}">${ok ? 'Right.' : 'Other side.'} The blade is on your ${left ? 'left' : 'right'}.</b>`;
    // blade on the side nearer the middle of the ice opens the shooting angle
    const inside = left === (p.y > 0), tip = ['tip-in', 'deflected'].includes(p.type);
    $('pFacts').innerHTML = `<dl><dt>Distance</dt><dd>${Math.round(dist)} ft</dd><dt>Angle</dt><dd>${ang}° off centre</dd>${p.passer ? `<dt>Last pass</dt><dd>${esc(p.passer)}</dd>` : ''}${p.before ? `<dt>Just before</dt><dd>${EV[p.before[0]]}, ${p.before[1]} s earlier</dd>` : ''}</dl>
      <p>${tip ? 'The first shot’s blade only gets you square. The second blade, at the net, decides this one. Find it early and close the space.' : mid ? 'Central release, so both sides are open. Depth matters more than angle here.' : inside ? 'The blade is on the inside, toward the slot. That gives a better angle than the body suggests, so set up on the puck.' : 'The blade is on the outside, toward the boards. The angle is tighter than the body suggests. Watch for a pull to the middle.'}</p>
      <p><a href="${esc(p.url)}" target="_blank" rel="noopener"><b>Watch it on NHL.com</b></a>. Pause just before release, make your call, then let it play and log what you saw.</p>
      <div class="fields">${opts('tFace', 'Blade face', [['', 'Couldn’t tell'], ['open', 'Open'], ['square', 'Square'], ['closed', 'Closed']])}${opts('tSpot', 'Puck on', [['', 'Couldn’t tell'], ['heel', 'Heel'], ['middle', 'Middle'], ['toe', 'Toe']])}${opts('tCall', 'My call', zoneOpts())}${opts('tReal', 'It went', zoneOpts())}</div><button class="go" id="tSave">Save my read</button><p id="tSay"></p>`;
    $('pFacts').hidden = false;
    $('tSave').onclick = () => { if (!$('tReal').value) { $('tSay').textContent = 'Pick where it went first.'; return; } addTag(`${p.shooter}, ${TYPE[p.type]}, ${day(p.date)}`, $('tFace').value, $('tSpot').value, $('tCall').value, $('tReal').value); $('tSay').textContent = 'Saved to your progress.'; $('tSave').disabled = true; };
  };
}
const addTag = (name, face, spot, call, real) => { store.tags.push({ name, face, spot, call, real, t: Date.now() }); save(); };
$('next').onclick = () => { pi = (pi + 1) % list.length; play(); }; $('prev').onclick = () => { pi = (pi + list.length - 1) % list.length; play(); };
$('ftype').innerHTML += [...new Set(D.plays.map(p => p.type))].map(t => `<option value="${esc(t)}">${esc(TYPE[t][0].toUpperCase() + TYPE[t].slice(1))}s</option>`).join('');
$('ftype').onchange = e => { list = D.plays.filter(p => !e.target.value || p.type === e.target.value); pi = 0; play(); };
$('filmIntro').textContent = `${D.plays.length} NHL goals from ${day(D.start)} to ${day(D.end)}. Place the blade from the shooter’s hand, check the angle, then open the clip and call the shot.`;
const bars = (id, rows) => { const m = Math.max(...rows.map(r => r[2] / r[1])); $(id).innerHTML = rows.map(([n, a, b]) => `<div><span>${esc(n)}</span><i class="${b / a === m ? 'top' : ''}" style="width:${100 * b / a / m}%"></i><b>${(100 * b / a).toFixed(1)}%</b></div>`).join(''); };
bars('byType', [['Wrist', 'wrist'], ['Snap', 'snap'], ['Slap', 'slap'], ['Backhand', 'backhand'], ['Tip-in', 'tip-in'], ['Deflection', 'deflected']].map(([n, k]) => [n, ...D.byType[k]]).sort((a, b) => b[2] / b[1] - a[2] / a[1]));
bars('byDist', ['0-10', '10-20', '20-30', '30-45', '45+'].map(k => [k.replace('-', ' to ').replace('45+', 'Over 45') + ' ft', ...D.byDist[k]]));
$('src').textContent = `Share of shots on goal that scored, ${Object.values(D.byDist).reduce((a, b) => a + b[0], 0).toLocaleString()} shots in ${D.games} NHL games, ${day(D.start)} to ${day(D.end)}. Excludes empty nets and shootouts. Source: NHL play-by-play.`;

const vid = $('vid'), vOver = $('vOver'); let rel = null, testing = false, vurl;
$('vfile').onchange = e => { const f = e.target.files[0]; if (!f) return; if (vurl) URL.revokeObjectURL(vurl); vid.src = vurl = URL.createObjectURL(f); rel = null; $('mark').disabled = false; $('test').disabled = true; $('vSay').textContent = 'Step to the frame where the puck leaves the blade, then mark it.'; };
vid.onerror = () => { if (vid.src) $('vSay').textContent = 'This browser can’t play that file. Try an MP4.'; };
const step = d => { vid.pause(); vid.currentTime = Math.max(0, vid.currentTime + d / 30); }; $('fb').onclick = () => step(-1); $('ff').onclick = () => step(1);
document.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { vid.playbackRate = +b.dataset.r; });
$('mark').onclick = () => { vid.pause(); rel = vid.currentTime; $('test').disabled = false; $('vSay').textContent = `Release marked at ${rel.toFixed(2)} s. Mark it for a teammate, or come back later and test yourself.`; };
$('test').onclick = async () => {
  if (testing) return; testing = true; vOver.hidden = true; vid.controls = false; vid.currentTime = Math.max(0, rel - 2.5); try { await vid.play(); } catch {}
  const f = () => {
    if (!vid.paused && vid.currentTime < rel) return requestAnimationFrame(f);
    vid.pause(); vOver.hidden = false; vOver.style.background = '#081a40'; vOver.innerHTML = `<h3>Where is it going?</h3><div class="row" style="justify-content:center">${ZIDS.map(z => `<button data-z="${z}">${zoneName(z)}</button>`).join('')}</div>`;
    vOver.onclick = e => {
      const c = e.target.dataset.z; if (!c) return; vOver.hidden = true; vid.controls = true; testing = false; vid.play().catch(() => {});
      $('vSay').innerHTML = `You called ${zoneName(c)}. <span class="fields">${opts('vFace', 'Blade face', [['', 'Couldn’t tell'], ['open', 'Open'], ['square', 'Square'], ['closed', 'Closed']])}${opts('vReal', 'It went', zoneOpts())}</span> <button id="vSave">Save my read</button>`;
      $('vSave').onclick = () => { if (!$('vReal').value) return; addTag('My video', $('vFace').value, '', c, $('vReal').value); $('vSay').textContent = c === $('vReal').value ? 'Good read. Saved.' : 'Saved. Go back a few frames and look at the face again.'; };
    };
  }; f();
};

/* ---------- visualization ---------- */
const breath = n => Array.from({ length: n }, () => [[4, 'Breathe in through your nose.', 'in'], [6, 'Let it go slowly. Drop your shoulders.', 'out']]).flat();
const SESS = [
  { name: 'Before the game', steps: [...breath(3), [12, 'Skate out to your crease. Hear your blades. Rough up the ice, post to post.'], [10, 'Tap both posts. You know exactly where the net is behind you.'], [14, 'A right shot comes down your glove side. See the blade first. The face opens.'], [12, 'The puck leaves the blade. Track it all the way into your glove.'], [14, 'A left shot in the slot. The top of the blade rolls over. Seal the ice.'], [12, 'Feel it hit your pad. Steer the rebound to the corner. Reset on your feet.'], [14, 'Pass across. Your eyes go first, then your head, then your push. You arrive set.'], [12, 'Traffic in front. Get low, find the blade through legs, find the puck.'], [10, 'See yourself calm at the next whistle. Water. Eyes up. Ready.']] },
  { name: 'After a goal against', steps: [[6, 'It’s in. Look at one spot on the glass.'], ...breath(2), [10, 'What did the blade show? Name one thing. Only one.'], [12, 'Rewind it. Same shot, same blade. This time you read it and make the save.'], [10, 'Put the goal away. Tap your posts.'], [8, 'Next shot. Eyes on the puck.']] },
  { name: 'See the release', steps: [...breath(2), [14, 'Shooter at the top of the circle. The puck is on the toe. Expect it to come quickly.'], [12, 'The blade pulls in, changing the angle. Shift half a step with the puck.'], [12, 'The hands push ahead and the face closes. Low. Your pad is already there.'], [14, 'Same shooter again. Puck in the middle of the blade, weight sliding forward.'], [12, 'The face tips open and points far side. High blocker. Punch it to the corner.'], [14, 'Now a slapshot from the point. Watch the puck, not the big swing. Be out and set at contact.'], [12, 'A backhand in tight. It can lift quickly. Stay big, hands forward.']] },
  { name: 'Game-speed movement', steps: [...breath(1), [12, 'Post to post, three times. Feel the push and the stop.'], [14, 'Two on one. You own the shooter. Check once for the back door.'], [12, 'The pass goes. Eyes, head, push. Seal the ice as you arrive.'], [14, 'Rebound off your pad. Find it, rotate, load the back leg, push to it.'], [12, 'Puck behind the net. Look over one shoulder, then the other. Who is in the slot?'], [12, 'It comes out front. You are already on your feet, square, in the blue paint.']] },
];
let si = 0, vrun = null; const sessLen = s => { const t = s.steps.reduce((a, b) => a + b[0], 0); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
function vizMenu() { $('sessions').innerHTML = SESS.map((s, i) => `<button data-s="${i}" aria-pressed="${i === si}"><b>${s.name}</b><span class="soft">${sessLen(s)}. ${s.steps.find(q => !q[2])[1]}</span></button>`).join(''); }
function vizStop() { if (vrun) { awake(false); clearTimeout(vrun.t); vrun = null; } try { speechSynthesis.cancel(); } catch {} $('vgo').textContent = 'Begin'; $('ring').style.transform = ''; $('ring').textContent = 'Ready'; $('cue').textContent = SESS[si].name; $('left').textContent = sessLen(SESS[si]); }
let aloud = false; if (!('speechSynthesis' in window)) $('voice').hidden = true;
$('voice').onclick = () => { aloud = !aloud; $('voice').setAttribute('aria-pressed', aloud); };
$('sessions').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { si = +b.dataset.s; vizMenu(); vizStop(); } };
$('vgo').onclick = () => {
  if (vrun) return vizStop(); const s = SESS[si], v = vrun = { t: 0 }; awake(true); $('vgo').textContent = 'Stop'; let i = 0;
  const go = () => {
    if (v !== vrun) return; if (i >= s.steps.length) { store.runs.push({ d: 'viz', name: s.name, t: Date.now() }); save(); vizStop(); $('ring').textContent = 'Done'; $('cue').textContent = 'Take that feeling to the ice.'; return; }
    const [sec, text, br] = s.steps[i++]; $('cue').textContent = text; $('left').textContent = `${i} of ${s.steps.length}`; $('ring').textContent = br === 'in' ? 'In' : br === 'out' ? 'Out' : 'See it';
    $('ring').style.transitionDuration = sec + 's'; $('ring').style.transform = `scale(${br === 'in' ? 1.35 : br === 'out' ? .8 : 1})`;
    if (aloud) { const u = new SpeechSynthesisUtterance(text); u.rate = .9; speechSynthesis.speak(u); } v.t = setTimeout(go, sec * 1000);
  }; go();
};

/* ---------- progress ---------- */
function progress() {
  const g = fit($('pgNet')); drawWide(g, null, 0, { catches: store.catches }); const rows = ZIDS.map(z => [z, ...(store.zones[z] || [0, 0])]), seen = rows.filter(r => r[2] >= 5).sort((a, b) => a[1] / a[2] - b[1] / b[2]);
  for (const [z, a, b] of rows) { const x = zoneBox(z), worst = seen[0]?.[0] === z && a < b; drawZone(g, z, worst ? '#ff5a66' : 'rgba(255,255,255,.35)', 'rgba(9,12,16,.84)'); g.fillStyle = worst ? '#ff8a92' : '#fff'; g.textAlign = 'center'; g.font = '800 58px Archivo,sans-serif'; g.fillText(pct(a, b), x[0] + x[2] / 2, x[1] + x[3] / 2 + 12); g.font = '600 24px Archivo,sans-serif'; g.fillText(`${a} of ${b}`, x[0] + x[2] / 2, x[1] + x[3] / 2 + 46); }
  $('pgSub').textContent = seen.length ? `Your weakest spot is ${zoneName(seen[0][0])}. Try it in the blade lab, then run Blade read.` : 'Face at least five shots to a spot and your weakest one shows here.';
  $('hist').innerHTML = store.runs.slice(-8).reverse().map(r => `<div><b>${r.d === 'viz' ? esc(r.name) : DRILLS[r.d]?.name}</b><span class="soft">${new Date(r.t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}${r.d === 'viz' ? '. Visualization' : `. ${r.hit} of ${r.of} ${DRILLS[r.d]?.unit}, ${LEVELS[r.level]?.[0]}${r.ms ? `, ${r.ms} ms` : ''}`}</span></div>`).join('') || '<p>No sessions yet. Run a drill and it will show here.</p>';
  const T = store.tags, called = T.filter(t => t.call), rate = (f, hi) => { const a = T.filter(t => t.face === f); return [a.filter(t => (ZONES[t.real]?.high || false) === hi).length, a.length]; }, o = rate('open', true), c = rate('closed', false);
  $('tagSum').textContent = T.length ? `You called ${called.filter(t => t.call === t.real).length} of ${called.length} shots right.` + (o[1] ? ` Open blades went high ${o[0]} of ${o[1]} times.` : '') + (c[1] ? ` Closed blades stayed low ${c[0]} of ${c[1]} times.` : '') : 'Log a read in the film room to see whether open blades really go high.';
  $('tags').innerHTML = T.slice(-8).reverse().map(t => `<div><b>${esc(t.name)}</b><span class="soft">${t.face ? `Blade ${esc(t.face)}. ` : ''}${t.call ? `Called ${zoneName(t.call)}. ` : ''}Went ${zoneName(t.real)}.</span></div>`).join('');
}
let sure = 0; $('wipe').onclick = () => { if (Date.now() - sure > 4000) { sure = Date.now(); $('wipe').textContent = 'Tap again to clear everything'; setTimeout(() => $('wipe').textContent = 'Clear my progress', 4000); return; } Object.assign(store, { runs: [], zones: {}, tags: [], adapt: 800 }); save(); $('wipe').textContent = 'Clear my progress'; progress(); };

const VIEWS = ['train', 'blade', 'film', 'visualize', 'progress'];
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'train';
  VIEWS.forEach(k => { $('v-' + k).hidden = k !== v; }); document.querySelectorAll('nav a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  endRun(); vizStop(); vid.pause(); cancelAnimationFrame(labRaf); clearTimeout(labRaf); labT = -1;
  document.querySelector('nav [aria-current]').scrollIntoView({ block: 'nearest', inline: 'center' }); if (v === 'train') intro(); if (v === 'blade') lab(); if (v === 'film') play(); if (v === 'progress') progress(); scrollTo(0, 0);
}
addEventListener('hashchange', route);
let lastW = innerWidth; addEventListener('resize', () => { if (innerWidth === lastW) return; lastW = innerWidth; if (!run && !$('v-train').hidden && !over.querySelector('#start')?.textContent.includes('again')) intro(); lab(); if (!$('v-progress').hidden) progress(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && run) intro(); if (!document.hidden && vrun) awake(true); });
menus(); vizMenu(); route(); document.fonts?.ready.then(() => { if (!run) route(); });
}
