// First-person goalie view. World units are metres: x = screen right, y = up, z = out from the goal line.
// Everything draws into a 1000 x 600 logical canvas.
const W = 1000, H = 600, RAD = Math.PI / 180;
const ZONES = {
  LH: { x: -.62, y: .95, side: -1, high: true },
  LL: { x: -.66, y: .2, side: -1, high: false },
  FIVE: { x: 0, y: .16, side: 0, high: false },
  RL: { x: .66, y: .2, side: 1, high: false },
  RH: { x: .62, y: .95, side: 1, high: true },
};
const ZIDS = Object.keys(ZONES);
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const mix = (a, b, k) => a + (b - a) * k;
const ease = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

const WIDE = { x: 0, y: .9, z: -2.2, f: 1000, cx: 500, cy: 172 };
const proj = (c, p) => { const s = c.f / (p.z - c.z); return { x: c.cx + (p.x - c.x) * s, y: c.cy - (p.y - c.y) * s, s }; };
// Camera zoomed onto one point, as if the goalie's focus had narrowed to the blade.
const focusCam = (p, f = 5200) => ({ x: 0, y: 2.1, z: -2.2, f, cx: 500 - p.x * f / (p.z + 2.2), cy: 345 - (2.1 - p.y) * f / (p.z + 2.2) });
const zoneAt = (px, py) => {
  const x = (px - WIDE.cx) * 2.2 / WIDE.f, y = WIDE.y - (py - WIDE.cy) * 2.2 / WIDE.f;
  if (Math.abs(x) < .3 && y < .55) return 'FIVE';
  return (x < 0 ? 'L' : 'R') + (y > .6 ? 'H' : 'L');
};

const LOAD = { wrist: 650, snap: 340, slap: 900, backhand: 560 };

// noise: how far the blade may stray from an honest read, 0 to 1
function makeShot(o = {}) {
  const zone = o.zone || pick(ZIDS), z = ZONES[zone], noise = o.noise ?? .15;
  const type = o.type || pick(['wrist', 'wrist', 'snap', 'snap', 'slap', 'backhand']);
  const hand = o.hand || pick(['R', 'R', 'L', 'L', 'L']);
  // From the crease a right shot's blade is on your left; the backhand moves it across.
  const d = (hand === 'R' ? -1 : 1) * (type === 'backhand' ? -1 : 1);
  return {
    zone, type, hand, d, x: o.x ?? rnd(-2, 2), z: o.z ?? rnd(6.2, 8.5),
    tx: z.x + (o.zone && o.exact ? 0 : rnd(-.1, .1)), ty: z.y + (z.high ? rnd(-.12, .12) : rnd(-.1, .08)),
    yaw: o.yaw ?? z.side * 30 + rnd(-1, 1) * 22 * noise,
    loft: o.loft ?? (z.high ? 38 : -16) + rnd(-1, 1) * 20 * noise,
    spot: o.spot ?? pick([.3, .5, .5, .68]), load: LOAD[type], flight: o.flight || 650, drift: rnd(-.5, .5),
  };
}

function bladeAt(s, t) {
  const L = s.load, b = s.d;
  const keys = s.type === 'slap' ? [
    [-L, .8, 0, -.05, 0, 0], [-L * .45, .6, 1.25, .85, 40 * b, 30],
    [0, .8, 0, -.25, s.yaw, s.loft], [240, .3, .8 + s.ty * .5, -1, s.yaw, s.loft + 15]] : [
    [-L, .78, 0, .4, 0, 0], [-L * .35, .78, 0, .1, s.yaw * .45, s.loft * .4],
    [0, .74, 0, -.4, s.yaw, s.loft], [240, .4, .15 + s.ty * .8, -.95, s.yaw, s.loft + 12]];
  let v;
  if (t <= -L) {
    // stickhandling, fading into the load position
    const k = Math.min(1, (-L - t) / 260), w = Math.sin(t / 150);
    v = keys[0].slice(1); v[0] += k * (-.12 + .2 * w); v[2] += k * -.55; v[3] = k * 26 * Math.cos(t / 150); v[4] = -8 * k;
  } else if (t >= keys[3][0]) v = keys[3].slice(1);
  else {
    const i = keys.findIndex(q => t < q[0]), a = keys[i - 1], c = keys[i];
    const k = i === 2 ? ((t - a[0]) / (c[0] - a[0])) ** 1.6 : ease((t - a[0]) / (c[0] - a[0]));
    v = a.slice(1).map((n, j) => mix(n, c[j + 1], k));
  }
  const bx = bodyX(s, t);
  return { x: bx + b * v[0], y: v[1], z: s.z + v[2], yaw: v[3], loft: v[4], d: b };
}
const bodyX = (s, t) => s.x + s.drift * Math.min(0, t) / 1000;

function bladePoint(b, u, v, out = 0) {
  const y = b.yaw * RAD, l = b.loft * RAD, L = .33, h = .085;
  const n = [Math.sin(y) * Math.cos(l), Math.sin(l), -Math.cos(y) * Math.cos(l)];
  const up = [-Math.sin(y) * Math.sin(l), Math.cos(l), Math.cos(y) * Math.sin(l)];
  const al = [b.d * Math.cos(y), 0, b.d * Math.sin(y)], w = .035 * u * u + out;
  return { x: b.x + al[0] * (u - .5) * L + up[0] * v * h + n[0] * w, y: b.y + .005 + up[1] * v * h + n[1] * w, z: b.z + al[2] * (u - .5) * L + up[2] * v * h + n[2] * w };
}
const onBlade = (s, b) => { const p = bladePoint(b, s.spot, .12, .045); p.y = b.y + .012; return p; };

function puckAt(s, t) {
  if (t <= 0) {
    if (s.type === 'slap' && t > -s.load) return onBlade(s, bladeAt(s, 0));
    return onBlade(s, bladeAt(s, t));
  }
  const a = onBlade(s, bladeAt(s, 0)), k = Math.min(1, t / s.flight);
  let to = { x: s.tx, y: s.ty }, from = a, z0 = a.z, q = k;
  if (s.tip) {
    const c = s.tip, kc = (a.z - c.z) / a.z;
    if (k < kc) { to = c; q = k / kc; return { x: mix(a.x, c.x, q), y: mix(a.y, c.y, q), z: mix(a.z, c.z, q) }; }
    from = c; z0 = c.z; q = (k - kc) / (1 - kc);
  }
  return { x: mix(from.x, to.x, q), y: mix(from.y, to.y, q) + (s.ty > .5 ? .25 * q * (1 - q) : 0), z: z0 * (1 - q) };
}

function path(g, pts, fill, stroke, w = 1) {
  g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.lineJoin = 'round'; g.stroke(); }
}
function limb(g, c, pts, w, color) {
  const q = pts.map(p => proj(c, p)); g.beginPath(); q.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y));
  g.strokeStyle = color; g.lineWidth = Math.max(1, w * q[0].s); g.lineCap = g.lineJoin = 'round'; g.stroke();
}
function iceLine(g, c, pts, color, w) {
  const q = [], r = [];
  for (const [x, z] of pts) { q.push(proj(c, { x, y: 0, z: z - w / 2 })); r.unshift(proj(c, { x, y: 0, z: z + w / 2 })); }
  path(g, q.concat(r), color);
}
function disc(g, c, p, r = .038, color = '#14161a') {
  const q = proj(c, p), R = r * q.s, tilt = Math.min(.85, Math.max(.24, (c.y - p.y) / (p.z - c.z) + .1)), h = .025 * q.s;
  g.fillStyle = color; g.beginPath(); g.ellipse(q.x, q.y, R, R * tilt, 0, 0, 7); g.ellipse(q.x, q.y - h, R, R * tilt, 0, 0, 7); g.fill(); g.fillRect(q.x - R, q.y - h, R * 2, h);
  g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.ellipse(q.x, q.y - h, R * .86, R * tilt * .8, 0, 0, 7); g.fill();
}
function shadow(g, c, p, r) {
  const q = proj(c, { x: p.x, y: 0, z: p.z }); g.fillStyle = 'rgba(20,50,90,.18)'; g.beginPath(); g.ellipse(q.x, q.y, r * q.s, r * q.s * .25, 0, 0, 7); g.fill();
}

function drawIce(g, c) {
  const wall = proj(c, { x: 0, y: 0, z: 17 }), top = proj(c, { x: 0, y: 1.07, z: 17 }), glass = proj(c, { x: 0, y: 3, z: 17 });
  const sky = g.createLinearGradient(0, 0, 0, top.y); sky.addColorStop(0, '#0b2a63'); sky.addColorStop(1, '#17479b');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) { // crowd
    const x = (i * 397) % 1009, y = ((i * 211) % 97) / 97 * Math.max(0, top.y - 6);
    g.fillStyle = ['#23559f', '#0a2353', '#3c6cb3', '#7a2436'][i % 4]; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill();
  }
  g.fillStyle = 'rgba(214,236,250,.16)'; g.fillRect(0, glass.y, W, top.y - glass.y);
  g.fillStyle = '#fbfcfc'; g.fillRect(0, top.y, W, wall.y - top.y);
  g.fillStyle = '#f2b91d'; g.fillRect(0, wall.y - (wall.y - top.y) * .2, W, (wall.y - top.y) * .2);
  const y0 = Math.max(0, wall.y), ice = g.createLinearGradient(0, y0, 0, H); ice.addColorStop(0, '#dcebf3'); ice.addColorStop(1, '#fbfdfe');
  g.fillStyle = ice; g.fillRect(0, y0, W, H);
  iceLine(g, c, [[-14, 15.5], [14, 15.5]], '#1450b8', .3);
  for (const sx of [-6.7, 6.7]) {
    const pts = []; for (let a = 0; a <= 360; a += 10) pts.push([sx + 4.5 * Math.cos(a * RAD), 6.1 + 4.5 * Math.sin(a * RAD)]);
    iceLine(g, c, pts.filter(p => p[1] > -1), 'rgba(207,32,46,.75)', .06);
    const dot = proj(c, { x: sx, y: 0, z: 6.1 }); g.fillStyle = '#cf202e'; g.beginPath(); g.ellipse(dot.x, dot.y, .3 * dot.s, .3 * dot.s * .12, 0, 0, 7); g.fill();
  }
  const cr = []; for (let a = 0; a <= 180; a += 6) cr.push([1.83 * Math.cos(a * RAD), 1.83 * Math.sin(a * RAD)]);
  path(g, cr.map(([x, z]) => proj(c, { x, y: 0, z })), 'rgba(92,170,226,.42)'); iceLine(g, c, cr, '#cf202e', .05);
}

function drawBlade(g, c, b, shaftTo) {
  const heel = proj(c, bladePoint(b, .02, .8)), hands = proj(c, shaftTo);
  g.lineCap = 'round'; g.strokeStyle = '#20242b'; g.lineWidth = Math.max(2, .032 * heel.s); g.beginPath(); g.moveTo(heel.x, heel.y); g.lineTo(hands.x, hands.y); g.stroke();
  const top = [], bot = [], N = 12;
  for (let i = 0; i <= N; i++) { const u = i / N, r = u > .82 ? Math.sqrt(1 - ((u - .82) / .19) ** 2) : 1; top.push([u, .5 + .5 * r]); bot.unshift([u, .5 - .5 * r]); }
  const edge = top.concat(bot), front = edge.map(([u, v]) => proj(c, bladePoint(b, u, v))), back = edge.map(([u, v]) => proj(c, bladePoint(b, u, v, -.014)));
  path(g, back, '#0c0e12', '#0c0e12', .006 * heel.s);
  // light comes from the rafters: an open face catches it, a closed face goes dark
  const lit = Math.round(mix(74, 250, Math.min(1, Math.max(0, (b.loft + 22) / 60))));
  path(g, front, `rgb(${lit},${lit},${Math.min(255, lit + 6)})`, '#0c0e12', .003 * heel.s);
  g.save(); path(g, front); g.clip(); g.strokeStyle = 'rgba(12,14,18,.38)'; g.lineWidth = Math.max(.6, .0035 * heel.s);
  for (let u = .12; u < 1; u += .1) { const p = proj(c, bladePoint(b, u, 0)), q = proj(c, bladePoint(b, u + .03, 1)); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
  g.restore();
}

function drawShooter(g, c, s, t) {
  const x = bodyX(s, t), z = s.z, b = bladeAt(s, t), lean = t > -s.load ? ease((t + s.load) / s.load) : 0;
  const P = (dx, y, dz = 0) => ({ x: x + dx, y, z: z + dz }), side = s.hand === 'R' ? -1 : 1, br = s.type === 'backhand' ? -.25 : .3;
  shadow(g, c, P(0, 0), .55);
  const stride = Math.sin(t / 260) * .08 * (1 - lean);
  for (const k of [-1, 1]) {
    const f = P(k * (.27 + stride * k), .07, k === side ? .25 * lean : -.2 * lean);
    limb(g, c, [P(k * .13, .88), P(k * .24, .48, -.12), f], .19, '#142c5c');
    limb(g, c, [P(k * .235, .4, -.14), { ...f, y: .2 }], .16, '#f4f6f8'); limb(g, c, [P(k * .245, .3, -.14), P(k * .25, .29, -.14)], .165, '#cf202e');
    limb(g, c, [{ ...f, x: f.x - .06 }, { ...f, x: f.x + .07 }], .1, '#15181d');
    limb(g, c, [{ ...f, x: f.x - .11, y: .015 }, { ...f, x: f.x + .11, y: .015 }], .018, '#9fb0bd');
  }
  const off = side * .1 * lean;
  const lo = { x: mix(b.x, x, .42) + side * .05, y: Math.max(.62, .66 + b.y * .4), z: z - .28 + (b.z - z) * .35 };
  const tilt = b.loft > 5 ? .12 : -.2; // hands ahead of a closed blade, behind an open one
  const hi = { x: x + side * -br * .5, y: 1.02, z: z - .3 + tilt };
  const sh = k => P(k * .27 + off, 1.43, -.12);
  path(g, [P(-.21, .82), P(.21, .82), P(.33 + off, 1.45, -.1), P(.16 + off, 1.56, -.1), P(-.16 + off, 1.56, -.1), P(-.33 + off, 1.45, -.1)].map(p => proj(c, p)), '#cf202e', '#a9152a', 2);
  path(g, [P(-.225, .9), P(.225, .9), P(.245, 1.0), P(-.245, 1.0)].map(p => proj(c, p)), '#f4f6f8');
  const nq = proj(c, P(off * .6, 1.17, -.2)); g.fillStyle = '#f4f6f8'; g.font = `800 ${.26 * nq.s}px "Barlow Condensed",sans-serif`; g.textAlign = 'center'; g.fillText(s.hand === 'R' ? '19' : '91', nq.x, nq.y);
  limb(g, c, [sh(-side), P(-side * .36, 1.18, -.25), hi], .14, '#b81a2c'); limb(g, c, [sh(side), P(side * .43, 1.14, -.2), lo], .14, '#cf202e');
  const hd = proj(c, P(off * 1.3, 1.7, -.2)); g.fillStyle = '#e2ae8d'; g.beginPath(); g.ellipse(hd.x, hd.y + .03 * hd.s, .095 * hd.s, .125 * hd.s, 0, 0, 7); g.fill();
  g.fillStyle = '#cf202e'; g.beginPath(); g.ellipse(hd.x, hd.y - .02 * hd.s, .128 * hd.s, .135 * hd.s, 0, Math.PI, 0); g.fill();
  g.fillStyle = 'rgba(190,220,240,.75)'; g.fillRect(hd.x - .1 * hd.s, hd.y - .015 * hd.s, .2 * hd.s, .055 * hd.s);
  drawBlade(g, c, b, hi);
  limb(g, c, [lo, { ...lo, y: lo.y - .04 }], .13, '#142c5c'); limb(g, c, [hi, { ...hi, y: hi.y - .03 }], .13, '#142c5c');
}

function drawScreener(g, c, m, t) {
  const x = m.x + Math.sin(t / 520 + m.p) * .28, z = m.z, P = (dx, y) => ({ x: x + dx, y, z });
  shadow(g, c, P(0, 0), .5);
  for (const k of [-1, 1]) { limb(g, c, [P(k * .14, .85), P(k * .24, .45), P(k * .27, .08)], .22, '#e9edf0'); limb(g, c, [P(k * .27, .05), P(k * .33, .04)], .1, '#15181d'); }
  path(g, [P(-.25, .78), P(.25, .78), P(.36, 1.42), P(.14, 1.55), P(-.14, 1.55), P(-.36, 1.42)].map(p => proj(c, p)), '#1c63c9', '#1450b8', 3);
  limb(g, c, [P(-.32, 1.38), P(-.46, 1.05), P(-.3, .85)], .16, '#1657b4'); limb(g, c, [P(.32, 1.38), P(.46, 1.05), P(.3, .85)], .16, '#1657b4');
  const q = proj(c, P(0, 1.1)); g.fillStyle = '#fff'; g.font = `800 ${.34 * q.s}px "Barlow Condensed",sans-serif`; g.textAlign = 'center'; g.fillText(m.n, q.x, q.y + .1 * q.s);
  const h = proj(c, P(0, 1.7)); g.fillStyle = '#1657b4'; g.beginPath(); g.ellipse(h.x, h.y, .135 * h.s, .155 * h.s, 0, 0, 7); g.fill();
  if (m.stick) { limb(g, c, [P(.3, .85), m.stick], .035, '#20242b'); limb(g, c, [m.stick, { ...m.stick, x: m.stick.x - .28 }], .07, '#20242b'); }
}

const REST = { L: [-.74, .5], R: [.74, .46] };
function drawGoalie(g, zone, k, catches) {
  const at = (x, y) => proj(WIDE, { x, y, z: 0 }), Z = ZONES[zone], e = ease(k);
  const five = zone === 'FIVE' ? e : 0;
  for (const s of [-1, 1]) {
    const out = Z && !Z.high && Z.side === s ? e * .3 : 0, x = s * (.27 - five * .13 + out), a = at(x - .13, .5 - out * .6), b = at(x + .13, 0);
    g.fillStyle = '#f7f8f9'; g.strokeStyle = '#142c5c'; g.lineWidth = 3; g.beginPath(); g.roundRect(a.x, a.y, b.x - a.x, H - a.y + 20, 22); g.fill(); g.stroke();
    g.fillStyle = '#1450b8'; g.fillRect(a.x + 2, a.y + 60, b.x - a.x - 4, 20); g.fillStyle = '#cf202e'; g.fillRect(a.x + 2, a.y + 86, b.x - a.x - 4, 8);
  }
  for (const s of [-1, 1]) {
    const r = REST[s < 0 ? 'L' : 'R'], on = Z && Z.side === s ? e : 0, p = at(mix(r[0], Z ? Z.x : 0, on), mix(r[1], Z ? Z.y : 0, on));
    const isGlove = (s < 0) === (catches === 'L');
    g.save(); g.translate(p.x, p.y); g.scale(isGlove && s > 0 ? -1 : 1, 1); g.lineWidth = 3; g.strokeStyle = '#142c5c';
    if (isGlove) {
      g.fillStyle = '#1450b8'; g.beginPath(); g.moveTo(34, 44); g.bezierCurveTo(-30, 62, -62, 20, -50, -22); g.bezierCurveTo(-42, -58, 0, -62, 14, -34); g.bezierCurveTo(40, -50, 58, -16, 40, 6); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#0b2f73'; g.beginPath(); g.ellipse(-10, -6, 26, 30, .4, 0, 7); g.fill();
      g.strokeStyle = '#dfe8f2'; g.lineWidth = 2; for (let i = -2; i < 3; i++) { g.beginPath(); g.moveTo(-10 + i * 9, -30); g.lineTo(-10 + i * 9, 18); g.stroke(); }
    } else {
      g.fillStyle = '#f7f8f9'; g.beginPath(); g.roundRect(-36, -58, 72, 112, 12); g.fill(); g.stroke();
      g.fillStyle = '#1450b8'; g.fillRect(-34, -20, 68, 16); g.fillStyle = '#cf202e'; g.fillRect(-34, 4, 68, 8);
    }
    g.restore();
  }
}

function drawNet(g) {
  const a = proj(WIDE, { x: -.915, y: 1.22, z: 0 }), b = proj(WIDE, { x: .915, y: 0, z: 0 });
  g.strokeStyle = '#8f1020'; g.lineWidth = 21; g.lineJoin = 'round'; g.lineCap = 'butt';
  const go = () => { g.beginPath(); g.moveTo(a.x, H + 20); g.lineTo(a.x, a.y); g.lineTo(b.x, a.y); g.lineTo(b.x, H + 20); g.stroke(); };
  go(); g.strokeStyle = '#dd2b3b'; g.lineWidth = 15; go(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(a.x - 3, H); g.lineTo(a.x - 3, a.y - 3); g.lineTo(b.x, a.y - 3); g.stroke();
}
function zoneBox(id) {
  const z = ZONES[id], [x0, x1, y0, y1] = id === 'FIVE' ? [-.28, .28, .02, .5] : [z.side < 0 ? -.88 : .33, z.side < 0 ? -.33 : .88, z.high ? .63 : .02, z.high ? 1.17 : .57];
  const a = proj(WIDE, { x: x0, y: y1, z: 0 }), b = proj(WIDE, { x: x1, y: y0, z: 0 }); return [a.x, a.y, b.x - a.x, b.y - a.y];
}
function drawZone(g, id, stroke, fill, dash) {
  g.save(); g.beginPath(); g.roundRect(...zoneBox(id), 14); if (fill) { g.fillStyle = fill; g.fill(); }
  if (dash) g.setLineDash([10, 9]); g.strokeStyle = stroke; g.lineWidth = 4; g.stroke(); g.restore();
}

let iceCache;
function drawWide(g, s, t, o = {}) {
  if (!iceCache) { iceCache = document.createElement('canvas'); iceCache.width = W * 2; iceCache.height = H * 2; const q = iceCache.getContext('2d'); q.scale(2, 2); drawIce(q, WIDE); }
  g.drawImage(iceCache, 0, 0, W, H);
  if (s && !o.hide) {
    const p = puckAt(s, t), far = p.z > 3;
    drawShooter(g, WIDE, s, t); if (far) { shadow(g, WIDE, p, .05); disc(g, WIDE, p); }
    for (const m of s.traffic || []) drawScreener(g, WIDE, m, t);
    drawNet(g); drawGoalie(g, o.zone, o.k || 0, o.catches || 'L');
    if (!far) { if (p.y > .1) shadow(g, WIDE, p, .05); disc(g, WIDE, p); }
  } else { drawNet(g); drawGoalie(g, o.zone, o.k || 0, o.catches || 'L'); }
}
function drawFocus(g, s, t) {
  const p = bladeAt(s, Math.min(t, 0)), c = focusCam({ x: p.x, y: 0, z: p.z });
  drawIce(g, c); drawShooter(g, c, s, t); const q = puckAt(s, t); shadow(g, c, q, .045); disc(g, c, q);
}
