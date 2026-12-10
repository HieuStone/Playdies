// Cảnh 3D cho "Trượt patin": nhân vật 3D của bé (đồ đang mặc, thú cưng) đi giày patin trong công viên.
// Chỉ lo phần HÌNH ẢNH + HIỆU ỨNG; luật chơi nằm ở games.js, gọi sync() mỗi khung để vẽ theo.
// mountSkate3d(host, baseCode, equipped) -> Promise<{sync, brake, jump, stumble, celebrate, dispose}>; lỗi WebGL thì reject (dùng cảnh 2D).
import { makeKit } from './avatar3d-kit.js';
import { buildChar } from './avatar3d-chars.js';
import { makeItems } from './avatar3d-items.js';

let T = null;
const load = async () => T || (T = await import('../vendor/three.module.min.js'));
const CONFETTI = [0xff7eb6, 0xffd23f, 0x4cc9f0, 0x5ddb8a, 0x9b7bff];
const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;

export async function mountSkate3d(host, baseCode, equipped = {}) {
  const THREE = await load();
  const W = () => host.clientWidth || 800, H = () => host.clientHeight || 340;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(W(), H());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const cv = renderer.domElement; cv.className = 'gm-cv';
  host.appendChild(cv);

  const K = makeKit(THREE), I = makeItems(K), { grp, sph, cyl, box, cone, M } = K;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .1, 120);
  let upx = .018, visW = 16;                  // đơn vị 3D trên mỗi pixel; bề rộng nhìn thấy
  const fit = () => {
    const a = W() / H(); cam.aspect = a; cam.position.set(0, 2.7, 12.6); cam.lookAt(0, 1.5, 0); cam.updateProjectionMatrix();
    const visH = 2 * Math.hypot(12.6, 1.2) * Math.tan(THREE.MathUtils.degToRad(14)); visW = visH * a; upx = visW / W();
  };
  fit();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfe8c8, 1.5));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.0); sun.position.set(3, 7, 7); scene.add(sun);
  const rimL = new THREE.DirectionalLight(0xbfd8ff, 1); rimL.position.set(-4, 3, -5); scene.add(rimL);

  /* ----- đất, lối đi, đồi ----- */
  const plane = (w, d, c, x, y, z) => { const m = K.mesh(new THREE.PlaneGeometry(w, d), c, x, y, z); m.rotation.x = -Math.PI / 2; return m; };
  scene.add(plane(120, 50, 0x7fd67a, 0, 0, -16), plane(120, 4.4, 0xe9d6ac, 0, .01, .5));
  scene.add(box(120, .14, .2, 0xc9b280, 0, .06, -1.75, 0), box(120, .14, .2, 0xc9b280, 0, .06, 2.75, 0));
  const far = [];
  for (let i = 0; i < 5; i++) { const h = sph(5 + (i % 3) * 1.2, i % 2 ? 0x93dc8a : 0x7ccf78, i * 9 - 14, -2.6, -22, 1.6, .7, 1); scene.add(h); far.push(h); }

  /* ----- đồ trang trí cuộn ngang ----- */
  const scroll = []; // {g, f: hệ số cuộn, w: chiều dài vòng}
  const addProp = (g, x, y, z, f = 1, w = 34) => { g.position.set(x, y, z); scene.add(g); scroll.push({ g, f, w }); return g; };
  const tree = () => { const g = grp(cyl(.14, .2, 1.1, 0x8a5a33, 0, .55, 0), sph(.85, 0x4fbf6a, 0, 1.7, 0), sph(.6, 0x63d27c, .25, 2.3, .05)); K.outline(g, .03); return g; };
  const pine = () => { const g = grp(cyl(.12, .16, .7, 0x8a5a33, 0, .35, 0), cone(.8, 1.2, 0x3f9d5a, 0, 1.2, 0), cone(.6, 1, 0x52b46c, 0, 1.9, 0), cone(.4, .8, 0x66c97f, 0, 2.5, 0)); K.outline(g, .03); return g; };
  const lamp = () => { const g = grp(cyl(.06, .08, 2.2, 0x4a4a5a, 0, 1.1, 0), sph(.22, 0xfff0a0, 0, 2.3, 0), box(.5, .06, .06, 0x4a4a5a, 0, 2.1, 0, 0)); K.outline(g, .02); return g; };
  const bush = () => { const g = grp(sph(.5, 0x45b562, 0, .35, 0, 1.3, .8, 1), sph(.35, 0x57c873, .5, .25, .1)); K.outline(g, .02); return g; };
  const flowers = () => { const g = grp(); for (let i = 0; i < 5; i++) { const c = [0xff7eb6, 0xffd23f, 0xffffff, 0xff9f43][i % 4]; g.add(cyl(.02, .02, .3, 0x4fbf6a, i * .22 - .4, .15, (i % 2) * .15), sph(.09, c, i * .22 - .4, .33, (i % 2) * .15)); } return g; };
  const fountain = () => { const g = grp(cyl(1.1, 1.2, .35, 0xcfd6e6, 0, .17, 0), cyl(1, 1, .05, 0x6bc8f0, 0, .36, 0), cyl(.18, .24, 1, 0xcfd6e6, 0, .8, 0), sph(.35, 0xcfd6e6, 0, 1.4, 0, 1, .5, 1)); K.outline(g, .03); return g; };
  const cloud = () => grp(sph(.7, 0xffffff, 0, 0, 0, 1.3, .8, 1), sph(.55, 0xffffff, .8, -.1, 0, 1.2, .8, 1), sph(.5, 0xffffff, -.8, -.15, 0, 1.2, .7, 1));
  const back = [tree, pine, tree, lamp, pine, tree, fountain, pine, tree, lamp, tree, pine];
  back.forEach((mk, i) => addProp(mk(), i * 3.1 - 8, 0, -3.4 - (i % 3) * 1.3, 1, back.length * 3.1));
  for (let i = 0; i < 7; i++) addProp(bush(), i * 5 - 8, 0, -2.3, 1, 35);
  for (let i = 0; i < 9; i++) addProp(flowers(), i * 3.9 - 9, 0, 3.4 + (i % 2) * .5, 1, 35);
  for (let i = 0; i < 4; i++) addProp(cloud(), i * 9 - 10, 6.4 + (i % 2) * 1.1, -12, .08, 36);
  const dashes = [];
  for (let i = 0; i < 14; i++) { const d = box(1.2, .02, .12, 0xffffff, i * 2.6 - 17, .02, 1.5, 0); d.material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .6 }); scene.add(d); dashes.push(d); }

  /* ----- nhân vật + giày patin ----- */
  const air = grp(), hero = grp(); air.add(hero); scene.add(air);
  hero.rotation.y = 1.15;                       // quay mặt sang phải (hướng chạy), hơi hướng về phía người xem
  let charG = null, parts = {}, hatG = null, petG = null, heldG = null, faceG = null, neckG = null;
  const rig = grp(); hero.add(rig); rig.position.y = .32;
  const c = buildChar(K, baseCode); charG = c.g; parts = c.parts; rig.add(charG); K.outline(charG);
  const eq = equipped || {};
  const head = parts.head;
  if (I.HATS[eq.hat]) { hatG = I.HATS[eq.hat](); const f = hatG.userData.free; hatG.position.set(...(f || [0, I.hatY[eq.hat] + (baseCode === '1f438' ? .28 : 0), 0])); if (!f) hatG.rotation.x = -.08; head.add(hatG); K.outline(hatG); }
  parts.ears?.forEach(e => { if (e.userData.bend !== undefined) e.rotation.x = hatG && !hatG.userData.free ? -1.2 : -.05; });
  if (I.FACES[eq.face]) { faceG = I.FACES[eq.face](); faceG.position.set(0, .04, .88 + (parts.faceZ || 0)); if (baseCode === '1f989') faceG.scale.setScalar(1.12); head.add(faceG); K.outline(faceG, .015); }
  if (I.NECKS[eq.neck]) { neckG = I.NECKS[eq.neck](); neckG.position.set(0, .84 + .3, 0); charG.add(neckG); K.outline(neckG, .02); }
  if (I.HELD[eq.held]) { heldG = I.HELD[eq.held](); const hd = heldG.userData.hold || [-.2, .2]; heldG.position.x += hd[0]; heldG.position.z += hd[1]; heldG.position.y += hd[2] || -.1; parts.handR.add(heldG); K.outline(heldG, .02); }
  if (I.PETS[eq.pet]) { petG = I.PETS[eq.pet](); petG.position.set(-1.7, .35, .3); petG.rotation.y = 1.15; hero.add(petG); K.outline(petG, .015); }
  // giày patin: ủng hồng + 4 bánh xe cam
  const wheels = [], boots = grp();
  for (const sx of [-.3, .3]) {
    const b = grp(box(.5, .32, .95, 0xff7eb6, sx, .12, .12, .06), box(.46, .1, .9, 0xffffff, sx, -.06, .12, .02));
    for (const z of [-.2, .45]) { const w = cyl(.14, .14, .12, 0xffa23f, sx, -.2, z); w.rotation.z = Math.PI / 2; b.add(w); wheels.push(w); }
    boots.add(b);
  }
  rig.add(boots); K.outline(boots, .02);
  const blob = document.createElement('canvas'); blob.width = blob.height = 64;
  { const x = blob.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(60,50,30,.4)'); g.addColorStop(1, 'rgba(60,50,30,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blob), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = .03; scene.add(shadow);
  const dizzy = grp(); for (let i = 0; i < 3; i++) dizzy.add(K.mesh(new THREE.OctahedronGeometry(.16), new THREE.MeshBasicMaterial({ color: 0xffd23f }), 0, 0, 0)); dizzy.visible = false; hero.add(dizzy);

  /* ----- vật cản 3D ----- */
  const OB = {
    bench: () => grp(box(1.5, .12, .5, 0x9a6a38, 0, .55, 0, .03), box(1.5, .5, .1, 0x9a6a38, 0, .92, -.2, .03), box(.1, .55, .45, 0x4a4a5a, -.6, .27, 0, 0), box(.1, .55, .45, 0x4a4a5a, .6, .27, 0, 0)),
    cone: () => grp(box(.9, .08, .9, 0x3a3a4a, 0, .04, 0, 0), cone(.4, 1.1, 0xff7a1a, 0, .65, 0), cyl(.21, .3, .2, 0xffffff, 0, .6, 0)),
    bin: () => grp(cyl(.42, .36, .95, 0x3fa56a, 0, .5, 0), cyl(.47, .47, .1, 0x2d7d4e, 0, 1.02, 0), cyl(.43, .43, .08, 0xffffff, 0, .55, 0)),
    rock: () => grp(sph(.62, 0x9aa0aa, 0, .38, 0, 1.25, .8, .95), sph(.3, 0xaab0ba, .5, .22, .2)),
    crate: () => grp(box(1, 1, 1, 0xc98b4a, 0, .5, 0, .04), box(1.04, .12, .12, 0x8e5d2a, 0, .5, .46, 0), box(.12, 1.04, .12, 0x8e5d2a, 0, .5, .46, 0)),
  };
  const qc = document.createElement('canvas'); qc.width = qc.height = 96;
  { const x = qc.getContext('2d'); x.fillStyle = '#ff5a5a'; x.beginPath(); x.arc(48, 48, 44, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 66px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 48, 52); }
  const qTex = new THREE.CanvasTexture(qc);
  const flag = () => { // cổng về đích
    const cc = document.createElement('canvas'); cc.width = 128; cc.height = 32; const x = cc.getContext('2d');
    for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#222' : '#fff'; x.fillRect(i * 8, j * 8, 8, 8); }
    const b = new THREE.Mesh(K.geo(new THREE.PlaneGeometry(4.2, 1)), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cc), side: THREE.DoubleSide }));
    b.position.y = 3.4; const g = grp(cyl(.1, .1, 3.8, 0xffffff, -2.1, 1.9, 0), cyl(.1, .1, 3.8, 0xffffff, 2.1, 1.9, 0), b); return g;
  };
  const obMeshes = new Map();
  const makeOb = o => {
    const g = o.finish ? flag() : OB[o.kind || 'rock'](); if (!o.finish) K.outline(g, .03);
    if (!o.finish) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: qTex, transparent: true })); sp.scale.set(.8, .8, 1); sp.position.y = 2; sp.visible = false; g.add(sp); g.userData.q = sp; }
    scene.add(g); return g;
  };

  /* ----- hạt (bụi, confetti, tia sáng) + vạch tốc độ ----- */
  const pGeo = new THREE.BoxGeometry(.13, .13, .13), pMats = new Map(), parts3 = [];
  const pMat = col => { let m = pMats.get(col); if (!m) { m = new THREE.MeshBasicMaterial({ color: col, transparent: true }); pMats.set(col, m); } return m; };
  const burst = (x, y, z, n, cols, sp, up = 1, life = .9, size = 1) => {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(pGeo, pMat(cols[i % cols.length]).clone()); m.position.set(x, y, z); m.scale.setScalar(size * (.6 + Math.random() * .8));
      const a = Math.random() * 6.28, e = Math.random();
      parts3.push({ m, vx: Math.cos(a) * sp * e, vy: (Math.random() * .7 + .5) * sp * up, vz: Math.sin(a) * sp * e * .5, life, t: 0, spin: Math.random() * 8 });
      scene.add(m);
    }
  };
  const streaks = [];
  for (let i = 0; i < 10; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(1.6 + Math.random() * 1.4, .035, .035), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); s.position.set(Math.random() * visW - visW / 2, .5 + Math.random() * 3, 1 + Math.random() * 2.5); scene.add(s); streaks.push(s); }

  /* ----- trạng thái + hoạt ảnh ----- */
  const st = { moving: false, spd: 0, mode: 'ride', mt: 0, dizzy: 0, shake: 0, t: 0, skx: -5, celeb: false, dustT: 0, lean: 0 };
  let ob = [], speedUnits = 6, alive = true, raf = 0;
  const api = {
    sync(s) { // s: {skaterPx, speedPx, moving, list:[{o, x, kind, finish, hit}]}
      st.moving = s.moving; speedUnits = s.speedPx * upx; st.skx = (s.skaterPx - W() / 2) * upx; ob = s.list; st.skW = s.W;
    },
    brake() { st.mode = 'ride'; burst(st.skx + .3, .15, .6, 14, [0xfff4d0, 0xe9d6ac], 2.6, .5, .5, .8); },
    jump() { st.mode = 'jump'; st.mt = 0; },
    stumble() { st.mode = 'stumble'; st.mt = 0; st.dizzy = 1.6; st.shake = .5; },
    celebrate() { st.celeb = true; st.mode = 'jump'; st.mt = 0; burst(st.skx, 2, 0, 50, CONFETTI, 7, 1.4, 1.8, 1.3); },
    dispose,
  };
  const clock = new THREE.Clock();
  const frame = () => {
    if (!alive) return;
    if (!host.isConnected) return dispose();
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), .05); st.t += dt; const t = st.t;
    st.spd += ((st.moving || st.celeb ? 1 : 0) - st.spd) * Math.min(1, dt * 5);
    const move = st.spd * speedUnits * dt;
    for (const p of scroll) { p.g.position.x -= move * p.f; if (p.g.position.x < -visW / 2 - 5) p.g.position.x += Math.max(p.w, visW + 12); }
    for (const d of dashes) { d.position.x -= move; if (d.position.x < -visW / 2 - 2) d.position.x += 14 * 2.6; }
    far.forEach(h => { h.position.x -= move * .12; if (h.position.x < -visW / 2 - 12) h.position.x += 45; });
    // vật cản: đặt theo toạ độ pixel của game
    const live = new Set();
    for (const o of ob) {
      live.add(o.o); let g = obMeshes.get(o.o); if (!g) { g = makeOb(o); obMeshes.set(o.o, g); }
      g.position.set((o.x + (o.finish ? 0 : 35) - W() / 2) * upx, 0, 0);
      const q = g.userData.q; if (q) { q.visible = !!o.hit; q.position.y = 2 + Math.sin(t * 6) * .12; }
    }
    for (const [k, g] of obMeshes) if (!live.has(k)) { scene.remove(g); g.traverse(n => { if (n.isMesh && n.material?.map) n.material.map.dispose?.(); }); obMeshes.delete(k); }
    // nhân vật
    let y = 0, flip = 0, lean = st.moving ? -.12 : .1, armUp = 0, sx = 0;
    if (st.mode === 'jump') {
      st.mt += dt; const k = Math.min(1, st.mt / (st.celeb ? 1 : .85));
      y = Math.sin(k * Math.PI) * (st.celeb ? 2.6 : 2.2); flip = -ease(Math.min(1, k * 1.1)) * Math.PI * 2; lean = 0; armUp = 1;
      if (k >= 1) { burst(st.skx, .1, .5, st.celeb ? 28 : 18, [0xffd23f, 0xffffff, 0xff7eb6], 4, 1, .8, .9); if (st.celeb) st.mt = 0; else st.mode = 'ride'; }
    } else if (st.mode === 'stumble') {
      st.mt += dt; const k = Math.min(1, st.mt / .7);
      flip = Math.sin(k * Math.PI * 3) * .4 * (1 - k); sx = Math.sin(k * 40) * .08 * (1 - k); y = Math.abs(Math.sin(k * Math.PI * 2)) * .25 * (1 - k); lean = 0;
      if (k >= 1) st.mode = 'ride';
    }
    st.lean += (lean - st.lean) * Math.min(1, dt * 9);
    air.position.set(st.skx + sx, y, 0); air.rotation.z = st.lean + flip;
    hero.position.y = st.mode === 'ride' ? Math.abs(Math.sin(t * 9)) * .05 * st.spd + Math.sin(t * 2) * .015 : 0;
    shadow.position.x = st.skx; shadow.scale.setScalar(Math.max(.4, 1 - y * .2)); shadow.material.opacity = Math.max(.25, 1 - y * .25);
    wheels.forEach(w => { w.rotation.x -= st.spd * 18 * dt; });
    if (parts.head) { parts.head.rotation.y = Math.sin(t * .8) * .06 - .25; parts.head.rotation.x = Math.sin(t * 1.1) * .02 - st.lean * .6; parts.head.rotation.z = st.mode === 'stumble' ? Math.sin(t * 25) * .15 : Math.sin(t * 1.3) * .04; }
    const sw = Math.sin(t * 6) * .2 * st.spd;
    if (parts.armL) parts.armL.rotation.z += ((armUp ? 2.7 : .95 + sw) - parts.armL.rotation.z) * Math.min(1, dt * 14);
    if (parts.armR) { const tz = armUp ? -2.2 : (heldG ? -.65 : -.3 - sw), tx = heldG && !armUp ? -.6 : 0; parts.armR.rotation.z += (tz - parts.armR.rotation.z) * Math.min(1, dt * 14); parts.armR.rotation.x += (tx - parts.armR.rotation.x) * Math.min(1, dt * 14); }
    if (parts.tail) parts.tail.rotation.y = Math.sin(t * 8) * .35 * (.3 + st.spd);
    parts.ears?.forEach((e, i) => { e.userData.bz ??= e.rotation.z; e.rotation.z = e.userData.bz + Math.sin(t * 10 + i * 2) * .06 * st.spd; });
    parts.wings?.forEach(w => { w.rotation.z = -w.userData.side * (.2 + Math.sin(t * 8) * .15 * st.spd); });
    if (hatG) { hatG.userData.bz ??= hatG.rotation.z; hatG.rotation.z = hatG.userData.bz + Math.sin(t * 9) * .03 * st.spd; }
    if (neckG) { neckG.userData.bx ??= neckG.rotation.x; neckG.rotation.x = neckG.userData.bx + Math.sin(t * 7) * .04 * st.spd + .25 * st.spd; } // khăn bay ra sau
    if (heldG) heldG.traverse(o => { if (o.userData.spin) o.rotation.y = t * 2; });
    if (petG) { petG.position.y = .38 + Math.abs(Math.sin(t * 9)) * .12 * st.spd + (petG.userData.float ? .7 : 0); petG.position.x = -1.7 + Math.sin(t * 2) * .1; petG.traverse(o => { if (o.userData.wing) o.rotation.z = o.userData.wing * Math.sin(t * 24) * .45; }); }
    dizzy.visible = st.dizzy > 0; if (st.dizzy > 0) { st.dizzy -= dt; dizzy.children.forEach((s, i) => { const a = t * 7 + i * 2.1; s.position.set(Math.cos(a) * .75, 3.15 + Math.sin(t * 5 + i) * .05, Math.sin(a) * .75); s.rotation.y = t * 6; }); }
    // hiệu ứng: bụi bánh xe, tia gió, hạt
    st.dustT -= dt;
    if (st.spd > .6 && st.dustT <= 0 && st.mode === 'ride') { st.dustT = .07; burst(st.skx - .6, .12, .5, 1, [0xfff4d0], 1.2, .35, .5, .55); }
    streaks.forEach(s => { s.position.x -= (speedUnits * 1.7) * st.spd * dt; if (s.position.x < -visW / 2 - 2) { s.position.x = visW / 2 + 2; s.position.y = .5 + Math.random() * 3.4; } s.material.opacity += (st.spd * .45 - s.material.opacity) * .2; });
    for (let i = parts3.length - 1; i >= 0; i--) {
      const p = parts3[i]; p.t += dt; const k = p.t / p.life;
      if (k >= 1) { scene.remove(p.m); p.m.material.dispose(); parts3.splice(i, 1); continue; }
      p.vy -= 9 * dt; p.m.position.x += (p.vx - move * .4) * dt; p.m.position.y = Math.max(.05, p.m.position.y + p.vy * dt); p.m.position.z += p.vz * dt;
      p.m.rotation.x += p.spin * dt; p.m.rotation.y += p.spin * dt; p.m.material.opacity = 1 - k * k;
    }
    if (st.shake > 0) { st.shake -= dt; cam.position.x = (Math.random() - .5) * .25 * st.shake * 2; cam.position.y = 2.7 + (Math.random() - .5) * .2 * st.shake * 2; } else { cam.position.x = 0; cam.position.y = 2.7; }
    cam.lookAt(0, 1.5, 0);
    renderer.render(scene, cam);
  };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { renderer.setSize(W(), H()); fit(); }) : null;
  ro?.observe(host);
  frame();
  function dispose() {
    if (!alive) return; alive = false; cancelAnimationFrame(raf); ro?.disconnect();
    parts3.forEach(p => p.m.material.dispose()); pGeo.dispose(); pMats.forEach(m => m.dispose()); qTex.dispose();
    K.dispose(); renderer.dispose(); cv.remove();
  }
  return api;
}
