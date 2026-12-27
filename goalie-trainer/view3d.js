// WebGL renderer. Replaces drawWide and drawFocus from scene.js; if WebGL is missing, the 2D versions stay in use.
// scene.js puts z away from the goalie; three.js looks down -z, so V() flips it.
(() => {
  const T = window.THREE; if (!T) return;
  let R; try { R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { return; }
  R.autoClear = false; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.3; R.setClearColor('#05070a');
  const V = (x, y, z) => new T.Vector3(x, y, -z), scene = new T.Scene(), above = new T.Group(), floor = new T.Group(); scene.add(above, floor);
  const cam = new T.PerspectiveCamera(); cam.matrixAutoUpdate = true;

  /* ---- textures ---- */
  const tex = (w, h, draw, rx = 1, ry = 1, color = true) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (color) t.colorSpace = T.SRGBColorSpace; return t;
  };
  let seed = 7; const rand = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647; };
  const cloth = tex(256, 256, (g, w, h) => { // soft folds plus a weave
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) { const x = rand(0, w), y = rand(0, h), r = rand(18, 60), q = g.createRadialGradient(x, y, 0, x, y, r), v = rand() > .5 ? 255 : 0; q.addColorStop(0, `rgba(${v},${v},${v},.3)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.save(); g.translate(x, y); g.rotate(rand(-.5, .5)); g.scale(1, 2.4); g.translate(-x, -y); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
    g.fillStyle = 'rgba(0,0,0,.1)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
  }, 2, 1, false);
  const leather = tex(256, 256, (g, w, h) => { g.fillStyle = '#888'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const v = rand(90, 180) | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(rand(0, w), rand(0, h), 2, 2); } }, 2, 2, false);
  const scratch = tex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { const x = rand(0, w), y = rand(0, h), a = rand(0, 6.3), l = rand(40, 330), b = rand(-80, 80); g.strokeStyle = rand() > .5 ? `rgba(255,255,255,${rand(.1, .5)})` : `rgba(0,0,0,${rand(.1, .5)})`; g.lineWidth = rand(.5, 1.8); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l / 2 - Math.sin(a) * b, y + Math.sin(a) * l / 2 + Math.cos(a) * b, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  }, 8, 18, false);
  const snow = tex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#eef4f7'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = rand(0, w), y = rand(0, h), r = rand(60, 200), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rand() > .5 ? 'rgba(255,255,255,.35)' : 'rgba(196,216,228,.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let i = 0; i < 260; i++) { const x = rand(0, w), y = rand(0, h), a = rand(0, 6.3), l = rand(40, 260); g.strokeStyle = `rgba(255,255,255,${rand(.25, .8)})`; g.lineWidth = rand(.6, 2); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + rand(-60, 60), x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  }, 5, 11);

  /* ---- light ---- */
  const bakeLight = () => { // arena light banks, baked to an environment map for reflections
    const s = new T.Scene(), box = new T.Mesh(new T.BoxGeometry(40, 20, 40), new T.MeshBasicMaterial({ color: '#1b222b', side: T.BackSide })); s.add(box);
    const ice = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshBasicMaterial({ color: '#7f8b94' })); ice.rotation.x = -Math.PI / 2; ice.position.y = -6; s.add(ice);
    for (const x of [-9, -3, 3, 9]) for (const z of [-12, -4, 4, 12]) { const l = new T.Mesh(new T.BoxGeometry(3.4, .2, 1.4), new T.MeshBasicMaterial({ color: new T.Color(9, 9.2, 9.6) })); l.position.set(x, 9, z); s.add(l); }
    const p = new T.PMREMGenerator(R); scene.environment = p.fromScene(s, .03).texture; p.dispose();
  };
  bakeLight();
  scene.add(new T.HemisphereLight('#f4f8ff', '#b9c9d6', .75));
  const sun = new T.DirectionalLight('#fffaf2', 2.1); sun.position.set(-3.5, 15, 1); sun.target.position.set(0, 0, -4.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 8, bottom: -8, near: 2, far: 26 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .012; sun.shadow.radius = 5; scene.add(sun, sun.target);
  const rim = new T.DirectionalLight('#cfe0ff', .9); rim.position.set(6, 7, -22); scene.add(rim);

  const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .6, envMapIntensity: .7, ...o });
  const mesh = (geo, m, parent, shadow = true) => { const q = new T.Mesh(geo, m); q.castShadow = q.receiveShadow = shadow; parent?.add(q); return q; };

  /* ---- rink ---- */
  const flat = (geo, color, y, o = {}) => { const m = mesh(geo, mat(color, { roughness: .85, envMapIntensity: .2, transparent: true, opacity: .9, depthWrite: false, bumpMap: null, ...o }), floor); m.castShadow = false; m.rotation.x = -Math.PI / 2; m.position.y = y; return m; };
  const ice = flat(new T.PlaneGeometry(40, 90), '#ffffff', 0, { map: snow, bumpMap: scratch, bumpScale: .6, roughness: .24, opacity: .87, envMapIntensity: .4, depthWrite: true, emissive: '#dfeaf2', emissiveIntensity: .13 }); ice.position.z = -26; ice.renderOrder = 0;
  let order = 1;
  const line = (w, d, x, z, c) => { const m = flat(new T.PlaneGeometry(w, d), c, .002, { polygonOffset: true, polygonOffsetFactor: -order }); m.position.set(x, .002, -z); m.renderOrder = order++; };
  const ringF = (r0, r1, x, z, c, a0 = 0, a = Math.PI * 2, op = .85) => { const m = flat(new T.RingGeometry(r0, r1, 200, 1, a0, a), c, .002, { opacity: op, polygonOffset: true, polygonOffsetFactor: -order }); m.position.set(x, .002, -z); m.renderOrder = order++; };
  const RED = '#b5121f', BLU = '#0a3f9c';
  ringF(0, 1.83, 0, 0, '#5fb2e6', 0, Math.PI, .7); ringF(1.8, 1.85, 0, 0, RED, 0, Math.PI);
  line(26, .05, 0, 0, RED); line(26, .3, 0, 17.6, BLU); line(26, .3, 0, 26.5, RED); line(26, .3, 0, 35.4, BLU);
  for (const x of [-6.7, 6.7]) { ringF(4.52, 4.57, x, 6.1, RED); ringF(0, .3, x, 6.1, RED); ringF(0, .3, x, 19.2, RED); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { line(1.2, .05, x + sx * .95, 6.1 + sz * .23, RED); line(.05, .9, x + sx * .35, 6.1 + sz * .68, RED); } }
  ringF(4.52, 4.57, 0, 26.5, BLU);

  // a wall that follows the rounded rink outline, from (o1,y1) to (o2,y2) where o is distance outside the boards
  const strip = (o1, y1, o2, y2, m, per = 20) => {
    const pts = [], ring = o => { const w = 13 + o, r = 8.5 + o, z0 = -4 - o, z1 = 57 + o, p = []; [[w - r, z1 - r, 0], [-w + r, z1 - r, 90], [-w + r, z0 + r, 180], [w - r, z0 + r, 270]].forEach(([x, z, a]) => { for (let i = 0; i <= 14; i++) { const q = (a + i * 90 / 14) * Math.PI / 180; p.push([x + r * Math.cos(q), z + r * Math.sin(q)]); } }); p.push(p[0]); return p; };
    const a = ring(o1), b = ring(o2), pos = [], uv = [], idx = []; let len = 0;
    a.forEach((p, i) => { if (i) len += Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]); pos.push(p[0], y1, -p[1], b[i][0], y2, -b[i][1]); uv.push(len / per, 0, len / per, 1); if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k, k + 1, k - 1); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); m.side = T.DoubleSide; return mesh(g, m, above, false);
  };
  const boards = tex(2048, 128, (g, w, h) => {
    g.fillStyle = '#f3f5f6'; g.fillRect(0, 0, w, h); const ads = [['#12161c', '#fff', 'CREASE VISION'], ['#f3f5f6', '#b5121f', 'READ THE BLADE'], ['#0a3f9c', '#fff', 'SQUARE TO THE PUCK'], ['#f3f5f6', '#12161c', 'EYES FIRST'], ['#b5121f', '#fff', 'TRACK IT IN']];
    ads.forEach(([b, f, t], i) => { const x = i * w / 5; g.fillStyle = b; g.fillRect(x + 8, 10, w / 5 - 16, 88); g.fillStyle = f; g.font = '800 44px Archivo,Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + w / 10, 56, w / 5 - 50); });
    g.fillStyle = '#e3b71b'; g.fillRect(0, h - 24, w, 24); g.fillStyle = 'rgba(20,30,40,.35)'; for (let x = 0; x < w; x += w / 10) g.fillRect(x, 0, 2, h);
  }, -1);
  strip(0, 0, 0, 1.07, mat('#fff', { map: boards, roughness: .35 })); strip(0, 1.07, .12, 1.1, mat('#0a3f9c'));
  const pane = tex(512, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(210,232,240,.10)'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(220,235,240,.55)'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 2, h); g.fillRect(0, 0, w, 1.5); });
  const crowd = tex(2048, 1024, (g, w, h) => {
    g.fillStyle = '#0a0d12'; g.fillRect(0, 0, w, h); const rows = 13, col = ['#8d1420', '#a31a26', '#c9ced3', '#1d3e78', '#22262d', '#343a44', '#5c6068', '#7d1019', '#d8dbde'], skin = ['#c99a7c', '#a87457', '#74492f', '#dcb396'];
    for (let r = 0; r < rows; r++) { const y = (r + .55) * h / rows; g.fillStyle = '#141920'; g.fillRect(0, y + 30, w, 12); for (let x = rand(0, 30); x < w; x += rand(44, 60)) { if (rand() < .07) continue; const dy = rand(-7, 5); g.fillStyle = col[Math.floor(rand(0, col.length))]; g.beginPath(); g.ellipse(x, y + 30 + dy, 23, 27, 0, 0, 7); g.fill(); g.fillStyle = skin[Math.floor(rand(0, 4))]; g.beginPath(); g.ellipse(x, y - 6 + dy, 10, 13, 0, 0, 7); g.fill(); g.fillStyle = ['#1a1512', '#3b2a1c', '#8d1420', '#17191d'][Math.floor(rand(0, 4))]; g.beginPath(); g.ellipse(x, y - 12 + dy, 11, 9, 0, Math.PI, 0); g.fill(); } }
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(4,6,10,.75)'); s.addColorStop(1, 'rgba(4,6,10,.12)'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  });
  strip(1.4, .9, 15, 8, new T.MeshBasicMaterial({ map: crowd, color: '#a4abb4' }), 21); strip(15.5, 10, 28, 19, new T.MeshBasicMaterial({ map: crowd, color: '#5f656d' }), 21);
  const led = tex(2048, 64, (g, w, h) => { g.fillStyle = '#1a0508'; g.fillRect(0, 0, w, h); g.font = '800 42px Archivo,Arial,sans-serif'; g.textBaseline = 'middle'; g.fillStyle = '#ff5a63'; for (let i = 0; i < 4; i++) g.fillText(i % 2 ? 'FIND THE PUCK' : 'CREASE VISION', i * w / 4 + 60, h / 2 + 2); }, -1);
  strip(15, 8.4, 15.2, 9.6, new T.MeshBasicMaterial({ map: led, color: '#c9c9c9' }), 40);
  const glass = strip(0, 1.1, 0, 2.95, new T.MeshBasicMaterial({ map: pane, transparent: true, depthWrite: false }), 9.6); glass.renderOrder = 50;

  /* ---- goal frame ---- */
  const frame = new T.Group(); above.add(frame); { const m = mat('#c4111f', { roughness: .28, envMapIntensity: 1 }), r = .031, c = .07;
    for (const s of [-1, 1]) { const p = mesh(new T.CylinderGeometry(r, r, 1.22 - c, 24), m, frame); p.position.set(s * .945, (1.22 - c) / 2, 0); const k = mesh(new T.TorusGeometry(c, r, 16, 16, Math.PI / 2), m, frame); k.position.set(s * (.945 - c), 1.25 - c - .03, 0); if (s < 0) k.rotation.y = Math.PI; }
    const b = mesh(new T.CylinderGeometry(r, r, 1.89 - c * 2, 24), m, frame); b.rotation.z = Math.PI / 2; b.position.y = 1.22; }

  /* ---- body parts ---- */
  const UP = new T.Vector3(0, 1, 0), t1 = new T.Vector3();
  const place = (m, a, b) => { t1.subVectors(b, a); const l = t1.length(); m.position.copy(a); m.quaternion.setFromUnitVectors(UP, t1.normalize()); m.scale.y = l; };
  // smooth turned shape from [radius, height] pairs
  const lathe = (p, seg = 28) => { const c = new T.SplineCurve(p.map(q => new T.Vector2(q[0], q[1]))); return new T.LatheGeometry(c.getPoints(26).map(q => new T.Vector2(Math.max(.0001, q.x), q.y)), seg); };
  const GEO = {
    thigh: lathe([[.0, -.1], [.13, -.04], [.155, .3], [.145, .75], [.125, 1.0], [.0, 1.03]]), shin: lathe([[0, -.1], [.075, -.08], [.098, .12], [.092, .4], [.078, .75], [.062, 1], [0, 1.02]]),
    arm: lathe([[0, -.16], [.085, -.1], [.1, .2], [.088, .7], [.08, 1.05], [0, 1.12]]), fore: lathe([[0, -.12], [.08, -.06], [.083, .3], [.074, .75], [.07, 1], [0, 1.01]]),
    torso: lathe([[0, -.13], [.2, -.12], [.215, 0], [.205, .2], [.225, .55], [.232, .75], [.19, .93], [.09, 1.04], [0, 1.06]], 40), ball: new T.SphereGeometry(1, 28, 20), box: new T.BoxGeometry(1, 1, 1),
  };
  const round = (w, h, d, r = .03) => { const s = new T.Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2); const b = Math.min(r * .6, d * .4), g = new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 5, curveSegments: 8 }); g.translate(0, 0, -(d - 2 * b) / 2); return g; };
  const knee = (a, c, l1, l2, pole) => { // two-bone joint
    const d = new T.Vector3().subVectors(c, a), L = Math.min(d.length(), (l1 + l2) * .995); d.normalize(); const k = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)); const p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); return a.clone().addScaledVector(d, k).addScaledVector(p, h);
  };

  class Skater {
    constructor(base, trim, pants, num) {
      const g = this.g = new T.Group(); above.add(g);
      const jersey = tex(1024, 512, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); c.fillStyle = trim; c.fillRect(0, h * .77, w, 26); c.fillRect(0, h * .87, w, 26); c.fillStyle = pants; c.fillRect(0, h * .77 + 26, w, h * .1 - 26); c.fillStyle = trim; c.font = '900 190px Archivo,Arial,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const x of [0, w / 2, w]) { c.lineWidth = 12; c.strokeStyle = pants; c.strokeText(num, x, h * .48); c.fillText(num, x, h * .48); } });
      const sleeve = tex(64, 256, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); c.fillStyle = trim; c.fillRect(0, h * .3, w, 60); c.fillStyle = pants; c.fillRect(0, h * .3 + 18, w, 24); }), sock = tex(64, 256, (c, w, h) => { c.fillStyle = trim; c.fillRect(0, 0, w, h); c.fillStyle = base; c.fillRect(0, h * .38, w, 70); c.fillStyle = pants; c.fillRect(0, h * .38 + 22, w, 26); });
      const cl = (map, color = '#fff') => mat(color, { map, bumpMap: cloth, bumpScale: 2.2, roughness: .82, envMapIntensity: .45 });
      const mj = cl(jersey), ms = cl(sleeve), mp = cl(null, pants), mk = cl(sock), dark = mat('#0c0e11', { roughness: .4 }), steel = mat('#dfe6ea', { metalness: 1, roughness: .18, envMapIntensity: 1.2 }), wht = mat('#eceff1', { roughness: .4 }), lea = mat(pants, { bumpMap: leather, bumpScale: .6, roughness: .5 }), skin = mat('#c98f70', { roughness: .55 }), shell = mat(base, { roughness: .22, envMapIntensity: 1 });
      this.torso = new T.Group(); g.add(this.torso); const tm = mesh(GEO.torso, mj, this.torso); tm.scale.set(1.05, 1, .74); this.tm = tm;
      this.sh = [0, 1].map(() => { const m = mesh(GEO.ball, cl(null, base), g); m.scale.set(.118, .098, .112); return m; });
      this.hip = mesh(GEO.ball, mp, g); this.hip.scale.set(.215, .15, .17);
      this.thigh = [0, 1].map(() => mesh(GEO.thigh, mp, g)); this.shin = [0, 1].map(() => mesh(GEO.shin, mk, g)); this.arm = [0, 1].map(() => mesh(GEO.arm, cl(null, base), g)); this.fore = [0, 1].map(() => mesh(GEO.fore, ms, g));
      this.foot = [0, 1].map(() => { const f = new T.Group(); g.add(f); const b = mesh(GEO.ball, dark, f); b.scale.set(.052, .055, .145); b.position.set(0, .085, .035); const a = mesh(new T.CylinderGeometry(.058, .06, .13, 20), dark, f); a.position.set(0, .15, -.045); const toe = mesh(GEO.ball, dark, f); toe.scale.set(.053, .045, .06); toe.position.set(0, .08, .12); const h = mesh(round(.024, .045, .27, .01), wht, f); h.position.y = .042; const s = mesh(GEO.box, steel, f); s.scale.set(.005, .022, .29); s.position.y = .012; const l = mesh(GEO.box, wht, f); l.scale.set(.03, .06, .1); l.position.set(0, .13, .055); l.rotation.x = -.5; return f; });
      this.glove = [0, 1].map(() => { const f = new T.Group(); g.add(f); const p = mesh(GEO.ball, lea, f); p.scale.set(.062, .06, .058); for (let i = 0; i < 4; i++) { const r = mesh(new T.CapsuleGeometry(.0165, .055, 5, 10), lea, f); r.position.set(-.042 + i * .028, .045, .035); r.rotation.x = .9; } const c = mesh(new T.CylinderGeometry(.06, .083, .12, 22), lea, f); c.position.y = -.075; const t = mesh(new T.CylinderGeometry(.0845, .0855, .02, 22), wht, f); t.position.y = -.13; return f; });
      const h = this.head = new T.Group(); g.add(h); const face = mesh(GEO.ball, skin, h); face.scale.set(.082, .115, .095); face.position.y = -.015; const jaw = mesh(GEO.ball, skin, h); jaw.scale.set(.06, .05, .07); jaw.position.set(0, -.085, .025); const nose = mesh(GEO.ball, skin, h); nose.scale.set(.013, .02, .018); nose.position.set(0, -.025, .1);
      for (const s of [-1, 1]) { const e = mesh(GEO.ball, dark, h); e.scale.set(.012, .008, .006); e.position.set(s * .032, .008, .09); const ear = mesh(round(.02, .09, .075, .02), shell, h); ear.position.set(s * .097, -.035, -.01); }
      const top = mesh(new T.SphereGeometry(1, 32, 18, 0, Math.PI * 2, 0, Math.PI * .56), shell, h); top.scale.set(.112, .118, .14); top.position.set(0, .032, -.008); top.material.side = T.DoubleSide; const ridge = mesh(round(.05, .02, .2, .009), shell, h); ridge.position.set(0, .148, -.01);
      const vis = mesh(new T.SphereGeometry(1, 28, 12, Math.PI * .08, Math.PI * .84, Math.PI * .46, Math.PI * .2), new T.MeshPhysicalMaterial({ color: '#dff0f7', transparent: true, opacity: .28, roughness: .04, envMapIntensity: 1.6, side: T.DoubleSide }), h); vis.scale.set(.116, .125, .143); vis.position.y = .025; vis.castShadow = false;
      this.dark = dark;
    }
    // j: joints in three.js space; index 0 = skater's screen-left side
    pose(j) {
      const { hip, neck, yaw, sh, hands, feet, face } = j, side = new T.Vector3(Math.cos(face), 0, -Math.sin(face)), fwd = new T.Vector3(Math.sin(face), 0, Math.cos(face));
      place(this.torso, hip, neck); const q = new T.Quaternion().setFromAxisAngle(UP, yaw); this.torso.quaternion.multiply(q); this.hip.position.copy(hip); this.hip.rotation.y = face;
      this.head.position.copy(j.head); this.head.rotation.set(.12, face + (j.look || 0), 0, 'YXZ');
      for (const i of [0, 1]) {
        const s = i ? 1 : -1, h = hip.clone().addScaledVector(side, s * .105); h.y -= .02; const f = feet[i], an = f.clone(); an.y += .16;
        const k = knee(h, an, .43, .42, fwd.clone().addScaledVector(side, s * .35)); place(this.thigh[i], h, k); place(this.shin[i], k, an);
        this.foot[i].position.copy(f); this.foot[i].rotation.y = face + s * .32;
        this.sh[i].position.copy(sh[i]); const e = knee(sh[i], hands[i], .31, .3, new T.Vector3(0, -.75, 0).addScaledVector(side, s * .8).addScaledVector(fwd, -.35)); place(this.arm[i], sh[i], e); place(this.fore[i], e, hands[i]);
        const g = this.glove[i]; g.position.copy(hands[i]); g.quaternion.setFromUnitVectors(UP, new T.Vector3().subVectors(hands[i], e).normalize());
      }
    }
  }
  class Stick {
    constructor(tape) {
      const g = this.g = new T.Group(); above.add(g); this.shaft = mesh(GEO.box, mat('#15181c', { roughness: .25, envMapIntensity: 1 }), g); this.grip = mesh(GEO.box, mat('#e9ecee', { roughness: .9 }), g);
      const N = this.N = 26, ringN = this.ringN = 14, idx = [], uv = []; for (let i = 0; i <= N; i++) for (let k = 0; k < ringN; k++) { uv.push(i / N, k / (ringN - 1)); if (i < N) { const a = i * ringN + k, b = i * ringN + (k + 1) % ringN; idx.push(a, b, a + ringN, b, b + ringN, a + ringN); } }
      const geo = this.geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array((N + 1) * ringN * 3), 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
      const map = tex(1024, 128, (c, w, h) => { c.fillStyle = tape; c.fillRect(0, 0, w, h); for (let x = -60; x < w; x += 58) { c.strokeStyle = 'rgba(20,22,26,.55)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 40, h); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(x + 5, 0); c.lineTo(x + 45, h); c.stroke(); } for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(25,28,33,${rand(.03, .16)})`; c.beginPath(); c.ellipse(rand(w * .2, w * .85), rand(0, h), rand(10, 60), rand(4, 14), rand(0, 3), 0, 7); c.fill(); } c.fillStyle = '#121417'; c.fillRect(w * .95, 0, w, h); c.fillRect(0, 0, w * .04, h); });
      this.blade = mesh(geo, mat('#fff', { map, roughness: .85, bumpMap: cloth, bumpScale: .4, side: T.DoubleSide, envMapIntensity: .5 }), g); this.blade.frustumCulled = false;
    }
    pose(b, hi) {
      const p = this.geo.attributes.position, { N, ringN } = this, half = ringN / 2; let n = 0;
      for (let i = 0; i <= N; i++) { const u = i / N, r = u > .8 ? Math.sqrt(Math.max(.02, 1 - ((u - .8) / .205) ** 2)) : 1, grow = .86 + .14 * Math.min(1, u * 2); for (let k = 0; k < ringN; k++) { const back = k >= half, m = (back ? ringN - 1 - k : k) / (half - 1), v = .5 + (m - .5) * r * grow, q = bladePoint(b, u, v, back ? -.009 : 0); p.setXYZ(n++, q.x, q.y, -q.z); } }
      p.needsUpdate = true; this.geo.computeVertexNormals();
      const w = bladePoint(b, .03, .75, -.005), heel = V(w.x, w.y, w.z), end = hi.clone().addScaledVector(new T.Vector3().subVectors(hi, heel).normalize(), .09); place(this.shaft, heel, end); this.rect(this.shaft, .021, .03); place(this.grip, end.clone().lerp(heel, .13), end); this.rect(this.grip, .025, .034); return heel;
    }
    rect(m, x, z) { const l = m.scale.y, d = new T.Vector3(0, 1, 0).applyQuaternion(m.quaternion); m.position.addScaledVector(d, l / 2); m.scale.x = x; m.scale.z = z; }
  }
  const shooter = { R: new Skater('#b3131f', '#f1f3f5', '#11161f', '19'), L: new Skater('#b3131f', '#f1f3f5', '#11161f', '91') }, stick = new Stick('#e4e2dc');
  const screens = [new Skater('#e9ecef', '#b3131f', '#10295c', '44'), new Skater('#e9ecef', '#b3131f', '#10295c', '7')], tipStick = new Stick('#1a1c20');
  const puck = new T.Group(); above.add(puck); { const m = mat('#15161a', { roughness: .55, bumpMap: leather, bumpScale: .5 }); mesh(lathe([[0, 0], [.03, 0], [.0365, .0008], [.0381, .004], [.0381, .0214], [.0365, .0246], [.03, .0254], [0, .0254]], 40), m, puck); const logo = mesh(new T.CircleGeometry(.024, 32), mat('#c9ced2', { roughness: .7 }), puck, false); logo.rotation.x = -Math.PI / 2; logo.position.y = .0258; }

  function poseShooter(s, t) {
    const p = shooter[s.hand]; shooter.R.g.visible = shooter.L.g.visible = false; p.g.visible = stick.g.visible = true;
    const b = bladeAt(s, t), x = bodyX(s, t), z = s.z, L = s.load, hand = s.hand === 'R' ? -1 : 1, back = s.type === 'backhand';
    const load = ease((t + L * 1.1) / (L * .6)), fire = ease((t + L * .35) / (L * .5 + 90)), follow = ease(t / 260), stride = Math.sin(t / 420) * (1 - load);
    const cx = x + hand * .05 * load - hand * .1 * fire, lean = -.27 - .1 * fire, hip = V(x - hand * .05 * load, .77 - .05 * load + .05 * follow, z + .13 - .12 * fire), neck = V(cx, 1.36 - .05 * load + .05 * follow, z + lean + .02);
    const yaw = (back ? -1 : 1) * hand * (-.55 * load + 1.05 * fire) * -1, ax = [Math.cos(yaw), Math.sin(yaw)], sh = [-1, 1].map(k => V(cx + k * .205 * ax[0], 1.27 - .05 * load + .05 * follow, z + lean + .03 + k * .205 * ax[1]));
    const tilt = b.loft > 5 ? .1 : -.12, hi = V(x - hand * (back ? -.12 : .05), .95 + b.y * .16, z - .42 + tilt * load - .1 * follow), heel = stick.pose(b, hi), lo = hi.clone().lerp(heel, .31);
    // the bottom hand sits on the shooting side
    const hands = hand < 0 ? [lo, hi] : [hi, lo];
    const feet = [-1, 1].map(k => V(x + k * (.25 + .05 * stride * k + .04 * load), 0, z + .1 + k * stride * .16 + (k === hand ? .22 * load - .1 * fire : -.16 * load)));
    p.pose({ hip, neck, yaw, sh, hands, feet, face: 0, head: V(cx, 1.53 - .05 * load + .05 * follow, z + lean - .1), look: Math.atan2(-x, z) });
  }
  function poseScreen(p, m, t) { // facing the shooter, back to the goalie
    const x = m.x + Math.sin(t / 520 + m.p) * .28, z = m.z, sway = Math.sin(t / 520 + m.p + 1.2) * .04, hands = [1, -1].map(k => V(x + k * .2, .88, z + .4)); p.g.visible = true;
    p.pose({ hip: V(x, .82, z - .08), neck: V(x + sway, 1.42, z + .16), yaw: Math.PI, sh: [1, -1].map(k => V(x + sway + k * .205, 1.33, z + .13)), hands, feet: [1, -1].map(k => V(x + k * .3, 0, z)), face: Math.PI, head: V(x + sway, 1.59, z + .24) });
    return hands[0]; // turned around, so index 0 is on screen right
  }

  /* ---- goalie gear ---- */
  const gear = new T.Group(); above.add(gear); const white = mat('#f0f2f3', { bumpMap: leather, bumpScale: .4, roughness: .42 }), red = mat('#b3131f', { bumpMap: leather, bumpScale: .4, roughness: .42 }), navy = mat('#12203f', { bumpMap: leather, bumpScale: .4, roughness: .45 }), black = mat('#111317', { roughness: .5 });
  const pads = [-1, 1].map(s => { const g = new T.Group(); gear.add(g); mesh(round(.28, .86, .1, .07), white, g).position.y = .43; for (const [y, m, h] of [[.62, red, .055], [.7, navy, .03], [.2, red, .055], [.13, navy, .03]]) mesh(round(.284, h, .108, .012), m, g).position.y = y; const roll = mesh(new T.CapsuleGeometry(.03, .66, 8, 16), white, g); roll.position.set(s * .125, .43, .035); for (const y of [.36, .46, .3]) mesh(round(.25, .035, .06, .016), white, g).position.set(0, y, .05); for (const y of [.25, .42, .58]) { const st = mesh(round(.3, .022, .12, .008), black, g); st.position.set(0, y, .006); } mesh(round(.17, .5, .05, .05), navy, g).position.set(0, .36, .075); mesh(round(.2, .16, .07, .05), white, g).position.set(0, .7, .075); return g; });
  const glove = new T.Group(), blocker = new T.Group(); gear.add(glove, blocker);
  { const s = new T.Shape(); s.moveTo(.06, -.1); s.bezierCurveTo(-.05, -.15, -.15, -.09, -.15, .02); s.bezierCurveTo(-.15, .13, -.06, .19, .02, .155); s.bezierCurveTo(.04, .1, .05, .07, .065, .055); s.bezierCurveTo(.1, .1, .15, .08, .145, .03); s.bezierCurveTo(.14, -.04, .1, -.09, .06, -.1);
    const e = (shape, d, m, z, b = .016) => { const q = mesh(new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 6, curveSegments: 22 }), m, glove); q.position.z = z; return q; }; e(s, .055, red, -.03);
    const palm = mesh(GEO.ball, white, glove); palm.scale.set(.085, .095, .04); palm.position.set(-.035, .01, .035); const back = mesh(GEO.ball, navy, glove); back.scale.set(.055, .06, .03); back.position.set(-.035, -.0, .065);
    for (let i = 0; i < 4; i++) { const f = mesh(new T.CapsuleGeometry(.016, .06, 6, 12), white, glove); f.position.set(-.085 + i * .034, .105, .035); f.rotation.z = .25 - i * .13; } const web = mesh(new T.TorusGeometry(.038, .009, 10, 24), white, glove); web.position.set(.05, .1, 0); for (const r of [.6, -.6]) { const l = mesh(new T.CylinderGeometry(.004, .004, .075, 8), white, glove); l.position.copy(web.position); l.rotation.z = r; }
    const cuff = mesh(round(.21, .12, .11, .04), navy, glove); cuff.position.set(.0, -.165, .025); cuff.rotation.z = .12; mesh(round(.215, .025, .115, .01), white, glove).position.set(.004, -.13, .025); }
  { mesh(round(.2, .38, .035, .03), white, blocker); mesh(round(.204, .07, .04, .01), red, blocker).position.y = .09; mesh(round(.204, .03, .04, .01), navy, blocker).position.y = .03; const h = mesh(GEO.ball, navy, blocker); h.scale.set(.062, .07, .055); h.position.set(0, -.02, .065); for (let i = 0; i < 4; i++) { const f = mesh(new T.CapsuleGeometry(.016, .055, 6, 12), navy, blocker); f.position.set(0, .02 - i * .028, .105); f.rotation.z = Math.PI / 2; } const c = mesh(new T.CylinderGeometry(.06, .08, .14, 22), navy, blocker); c.position.set(0, -.14, .07); }
  const gs = new T.Group(); gear.add(gs); const gShaft = mesh(GEO.box, black, gs), paddle = mesh(GEO.box, white, gs), gBlade = mesh(round(.36, .09, .022, .03), white, gs);
  const REST3 = { L: [-.72, .52], R: [.72, .5] };
  function poseGoalie(zone, k, catches) {
    const Z = ZONES[zone], e = ease(k), low = Z && !Z.high ? e : 0;
    pads.forEach((g, i) => { const s = i ? 1 : -1, kn = V(s * mix(.23, .07, low), mix(.55, .13, low), mix(.3, .12, low)), an = V(s * mix(.42, .9, low), mix(-.02, .13, low), mix(.05, .1, low)); g.position.copy(an); g.scale.y = mix(.66, 1, low); g.quaternion.setFromUnitVectors(UP, new T.Vector3().subVectors(kn, an).normalize()); });
    for (const s of [-1, 1]) { const r = REST3[s < 0 ? 'L' : 'R'], on = Z && Z.side === s ? e : 0, x = mix(r[0], Z ? Z.x : 0, on), y = mix(r[1], Z ? Math.max(.2, Z.y) : 0, on), isG = (s < 0) === (catches === 'L'), g = isG ? glove : blocker; g.position.copy(V(x, y, .15)); g.scale.x = isG && s > 0 ? -1 : 1; g.rotation.z = isG ? -s * (.1 + .25 * on) : s * (.12 - on * .2);
      if (!isG) { const hold = V(x - s * .02, y, .04), tipP = V(s * mix(.22, .1, low), .05, .42), knob = hold.clone().addScaledVector(new T.Vector3().subVectors(hold, tipP).normalize(), .5); const lift = on && Z.high ? on * .5 : 0; tipP.y += lift; place(gShaft, hold, knob); stick.rect(gShaft, .022, .03); const mid = tipP.clone(); place(paddle, mid, hold); stick.rect(paddle, .024, .085); gBlade.position.copy(tipP).add(new T.Vector3(-s * .16, 0, 0)); gBlade.rotation.z = lift * -s; } }
  }

  /* ---- drawing ---- */
  // Lower the detail only when animation is really slow: average 40 back-to-back frames, ignoring pauses between
  // drawings. 30 fps (phones in low-power mode) counts as fine. The 2D view is a last resort for devices with no
  // working graphics chip: under 8 fps, three times in a row, with all detail already off.
  let step = 0, dead = false, lostAt = 0, lastT = 0, sum = 0, count = 0, hopeless = 0;
  const STEPS = [[1, true], [.8, true], [.8, false], [.6, false], [.45, false]];
  function tune(now) {
    const d = now - lastT; if (d <= 0) return; lastT = now; if (d > 400) { sum = count = 0; return; }
    sum += d; if (++count < 40) return; const avg = sum / count; sum = count = 0;
    if (avg > 42 && step < STEPS.length - 1) step++; else if (step === STEPS.length - 1 && avg > 125) { if (++hopeless > 2) dead = true; } else hopeless = 0;
  }
  // The browser can take the graphics context away, often after switching apps. Hold the last picture, then resume.
  R.domElement.addEventListener('webglcontextlost', () => { lostAt = performance.now(); });
  R.domElement.addEventListener('webglcontextrestored', () => { lostAt = 0; bakeLight(); });
  const flat2d = () => dead || (lostAt && performance.now() - lostAt > 4000);
  window.VIEW3D = { tune, get state() { return { step, dead, lost: !!lostAt }; } };
  function render(g, c) {
    const [q, reflect] = STEPS[step];
    const w = Math.round(g.canvas.width * q), h = Math.round(g.canvas.height * q), el = R.domElement; if (el.width !== w || el.height !== h) R.setSize(w, h, false);
    cam.position.set(c.x, c.y, -c.z); const n = .25, far = 110, k = n / c.f; cam.projectionMatrix.makePerspective(-c.cx * k, (W - c.cx) * k, c.cy * k, -(H - c.cy) * k, n, far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    R.shadowMap.needsUpdate = true; R.clear();
    if (reflect) { floor.visible = false; above.scale.y = -1; R.render(scene, cam); above.scale.y = 1; floor.visible = true; R.clearDepth(); R.shadowMap.needsUpdate = true; }
    R.render(scene, cam); g.imageSmoothingQuality = 'high'; g.drawImage(el, 0, 0, W, H);
  }
  function setPuck(s, t) { const p = puckAt(s, t); puck.visible = true; puck.position.copy(V(p.x, Math.max(0, p.y - .0125), p.z)); puck.rotation.set(t > 0 && p.y > .1 ? .16 * Math.sin(t / 40) : 0, t > 0 ? t / 45 : t / 400, 0); }
  function hideAll() { shooter.R.g.visible = shooter.L.g.visible = stick.g.visible = tipStick.g.visible = puck.visible = false; screens.forEach(p => { p.g.visible = false; }); }
  let vig;
  const vignette = g => { if (!vig) { vig = document.createElement('canvas'); vig.width = 500; vig.height = 300; const c = vig.getContext('2d'), r = c.createRadialGradient(250, 130, 120, 250, 150, 330); r.addColorStop(0, 'rgba(3,6,12,0)'); r.addColorStop(1, 'rgba(3,6,12,.42)'); c.fillStyle = r; c.fillRect(0, 0, 500, 300); } g.drawImage(vig, 0, 0, W, H); };
  const wide2d = drawWide, focus2d = drawFocus;
  drawWide = (g, s, t, o = {}) => {
    if (flat2d()) return wide2d(g, s, t, o); if (lostAt) return; tune(document.timeline.currentTime); hideAll(); frame.visible = gear.visible = true;
    if (s && !o.hide) { poseShooter(s, t); setPuck(s, t); (s.traffic || []).forEach((m, i) => { const hd = poseScreen(screens[i], m, t); if (m.stick) { tipStick.g.visible = true; tipStick.pose({ x: m.stick.x - .02, y: Math.max(0, m.stick.y - .04), z: m.stick.z + .05, yaw: 0, loft: 8, d: -1 }, hd); } }); }
    poseGoalie(o.zone, o.k || 0, o.catches || 'L'); render(g, WIDE); vignette(g);
  };
  drawFocus = (g, s, t) => {
    if (flat2d()) return focus2d(g, s, t); if (lostAt) return; tune(document.timeline.currentTime); hideAll(); frame.visible = gear.visible = false; poseShooter(s, t); setPuck(s, t);
    const p = bladeAt(s, Math.min(t, 0)); render(g, focusCam({ x: p.x, y: 0, z: p.z })); vignette(g);
  };
})();
