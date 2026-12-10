// Đường đua 3D cho chế độ chạy đua: mọi nhân vật 3D (đồ đang mặc, thú cưng) chạy trên các làn song song trong CÙNG một cảnh WebGL.
// Chỉ vẽ + hiệu ứng; dữ liệu đua do server quyết định, race.js gọi update(players) mỗi khi phòng thay đổi.
// mountRace3d(host, players, total, ownId, lockMs) -> Promise<{update(players), dispose()}>; lỗi WebGL thì reject (dùng làn 2D).
import { makeKit } from './avatar3d-kit.js';
import { buildChar } from './avatar3d-chars.js';
import { makeItems } from './avatar3d-items.js';

let T = null;
const load = async () => T || (T = await import('../vendor/three.module.min.js'));
const CONFETTI = [0xff7eb6, 0xffd23f, 0x4cc9f0, 0x5ddb8a, 0x9b7bff];
const MEDAL = ['🥇', '🥈', '🥉'];
const X0 = -7, X1 = 7; // vạch xuất phát / về đích (đơn vị 3D)

export async function mountRace3d(host, players, total, ownId, lockMs = 2500) {
  const THREE = await load();
  const W = () => host.clientWidth || 800, H = () => host.clientHeight || 360;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(W(), H());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const cv = renderer.domElement; cv.className = 'gm-cv r3'; host.appendChild(cv);

  const K = makeKit(THREE), I = makeItems(K), { grp, sph, cyl, box, cone } = K;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 150);
  const nLane = Math.max(players.length, 2), LANE = 1.9;
  const fit = () => {
    const a = W() / H(), visW = 22, visH = Math.max(visW / a, (nLane * LANE + 2) * .55 + 3.4), d = visH / 2 / Math.tan(THREE.MathUtils.degToRad(16));
    cam.aspect = a; cam.position.set(0, d * .52, d * .85); cam.lookAt(0, 1.0, .3); cam.updateProjectionMatrix();
  };
  fit();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfe8c8, 1.5));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2); sun.position.set(4, 9, 8); scene.add(sun);

  /* ----- sân: cỏ, làn đường xen kẽ, vạch xuất phát, cổng về đích, rào ----- */
  const plane = (w, d, c, x, y, z) => { const m = K.mesh(new THREE.PlaneGeometry(w, d), c, x, y, z); m.rotation.x = -Math.PI / 2; return m; };
  scene.add(plane(90, 60, 0x7fd67a, 0, -.02, 0));
  const zOf = i => (i - (nLane - 1) / 2) * LANE;
  for (let i = 0; i < nLane; i++) scene.add(plane(X1 - X0 + 5, LANE * .96, i % 2 ? 0xe9d6ac : 0xf1e1bc, (X0 + X1) / 2, 0, zOf(i)));
  scene.add(plane(.25, nLane * LANE, 0xffffff, X0 - .6, .012, 0));
  const fin = (() => {
    const cc = document.createElement('canvas'); cc.width = 64; cc.height = 256; const x = cc.getContext('2d');
    for (let j = 0; j < 32; j++) for (let i = 0; i < 8; i++) { x.fillStyle = (i + j) % 2 ? '#222' : '#fff'; x.fillRect(i * 8, j * 8, 8, 8); }
    const m = new THREE.Mesh(K.geo(new THREE.PlaneGeometry(.7, nLane * LANE)), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cc) }));
    m.rotation.x = -Math.PI / 2; m.position.set(X1 + .5, .015, 0); return m;
  })();
  scene.add(fin);
  const arch = grp(cyl(.12, .12, 3.4, 0xffffff, X1 + .5, 1.7, -nLane * LANE / 2 - .3), cyl(.12, .12, 3.4, 0xffffff, X1 + .5, 1.7, nLane * LANE / 2 + .3), box(.3, .7, nLane * LANE + .9, 0xff7eb6, X1 + .5, 3.4, 0, .04));
  K.outline(arch, .03); scene.add(arch);
  const treeAt = (x, z) => { const g = grp(cyl(.14, .2, 1.1, 0x8a5a33, 0, .55, 0), sph(.9, 0x4fbf6a, 0, 1.8, 0), sph(.6, 0x63d27c, .25, 2.4, .05)); g.position.set(x, 0, z); K.outline(g, .03); scene.add(g); };
  const zb = -nLane * LANE / 2 - 2.2;
  for (let i = 0; i < 9; i++) treeAt(-11 + i * 2.9, zb - (i % 2) * 1.2);
  const flagCols = [0xff7a1a, 0x4cc9f0, 0xff7eb6, 0xffd23f];
  // rào cản: mỗi câu hỏi là một cái rào trên mọi làn
  const hurdleX = i => X0 + (i + .62) / total * (X1 - X0);
  const hurdles = [];
  for (let i = 0; i < total; i++) for (let l = 0; l < nLane; l++) {
    const c = flagCols[i % 4], h = grp(box(.1, .6, .1, 0xffffff, 0, .3, -.5, 0), box(.1, .6, .1, 0xffffff, 0, .3, .5, 0), box(.1, .14, 1.1, c, 0, .55, 0, 0));
    h.position.set(hurdleX(i), 0, zOf(l)); h.scale.setScalar(.8); scene.add(h); hurdles.push(h);
  }

  /* ----- hạt + nhãn ----- */
  const pGeo = new THREE.BoxGeometry(.13, .13, .13), pools = [];
  const burst = (x, y, z, n, cols, sp, up = 1, life = .8, size = 1) => {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: cols[i % cols.length], transparent: true })); m.position.set(x, y, z); m.scale.setScalar(size * (.6 + Math.random() * .8));
      const a = Math.random() * 6.28, e = Math.random();
      pools.push({ m, vx: Math.cos(a) * sp * e, vy: (Math.random() * .7 + .5) * sp * up, vz: Math.sin(a) * sp * e * .5, life, t: 0, spin: Math.random() * 8 }); scene.add(m);
    }
  };
  const textSprite = (txt, font, w, h, sw, sh, bg) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, h / 2 - 4); x.fill(); }
    x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#3b2a63'; x.fillText(txt, w / 2, h / 2 + 3);
    const t = new THREE.CanvasTexture(c), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false })); s.scale.set(sw, sh, 1); s.renderOrder = 9; return s;
  };

  /* ----- nhân vật ----- */
  const runners = new Map();
  const scaleOf = nLane <= 2 ? .9 : nLane <= 4 ? .72 : nLane <= 6 ? .58 : .5;
  function addRunner(p, lane) {
    const g = grp(), hero = grp(), rig = grp(); g.add(hero); hero.add(rig); hero.rotation.y = 1.15;
    const c = buildChar(K, p.avatar), parts = c.parts, ch = c.g; rig.add(ch); K.outline(ch);
    const eq = p.equipped || {}; let hat = null, neck = null, pet = null, held = null;
    if (I.HATS[eq.hat]) { hat = I.HATS[eq.hat](); const f = hat.userData.free; hat.position.set(...(f || [0, I.hatY[eq.hat] + (p.avatar === '1f438' ? .28 : 0), 0])); if (!f) hat.rotation.x = -.08; parts.head.add(hat); K.outline(hat); }
    parts.ears?.forEach(e => { if (e.userData.bend !== undefined) e.rotation.x = hat && !hat.userData.free ? -1.2 : -.05; });
    if (I.FACES[eq.face]) { const f = I.FACES[eq.face](); f.position.set(0, .04, .88 + (parts.faceZ || 0)); if (p.avatar === '1f989') f.scale.setScalar(1.12); parts.head.add(f); K.outline(f, .015); }
    if (I.NECKS[eq.neck]) { neck = I.NECKS[eq.neck](); neck.position.set(0, 1.14, 0); ch.add(neck); K.outline(neck, .02); }
    if (I.HELD[eq.held]) { held = I.HELD[eq.held](); const hd = held.userData.hold || [-.2, .2]; held.position.x += hd[0]; held.position.z += hd[1]; held.position.y += hd[2] || -.1; parts.handR.add(held); K.outline(held, .02); }
    if (I.PETS[eq.pet]) { pet = I.PETS[eq.pet](); pet.position.set(-1.6, .35, .2); pet.rotation.y = 1.15; hero.add(pet); K.outline(pet, .015); }
    const own = p.id === ownId;
    const ring = new THREE.Mesh(K.geo(new THREE.RingGeometry(.55 * 1.2, .8 * 1.2, 32)), new THREE.MeshBasicMaterial({ color: own ? 0xff7eb6 : 0xffffff, transparent: true, opacity: own ? .95 : .5 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .03; g.add(ring);
    const dizzy = grp(); for (let i = 0; i < 3; i++) dizzy.add(K.mesh(new THREE.OctahedronGeometry(.16), new THREE.MeshBasicMaterial({ color: 0xffd23f }), 0, 0, 0)); dizzy.visible = false; hero.add(dizzy);
    const label = textSprite(String(p.name).slice(0, 12), 'bold 40px "Baloo 2", sans-serif', 256, 64, 3.2, .8, own ? '#ffe0f0' : '#ffffffdd'); label.position.set(0, 4.2, 0); g.add(label);
    g.scale.setScalar(scaleOf); g.position.set(X0, 0, zOf(lane)); scene.add(g);
    const r = { g, hero, rig, parts, hat, neck, pet, held, dizzy, label, medal: null, x: X0, tx: X0, lane, wrong: p.wrong || 0, fin: false, ph: Math.random() * 6, mv: 0, shake: 0, stumble: 0, dz: 0, celeb: 0, id: p.id };
    runners.set(p.id, r); return r;
  }
  players.forEach((p, i) => addRunner(p, i));
  const xOf = pos => X0 + Math.min(pos, total) / total * (X1 - X0);

  const clock = new THREE.Clock(); let alive = true, raf = 0, t = 0;
  const api = {
    update(list) {
      for (const p of list) {
        let r = runners.get(p.id); if (!r) continue;
        r.tx = p.finished ? X1 + 1.1 : xOf(p.pos);
        if ((p.wrong || 0) > r.wrong) { r.stumble = .7; r.dz = lockMs / 1000; burst(r.x, .3, r.g.position.z, 8, [0xfff4d0], 2, .5, .5); }
        r.wrong = p.wrong || 0;
        r.p = p;
        r.g.visible = true; r.g.children.forEach(o => { if (o === r.label) o.material.opacity = p.connected ? 1 : .4; });
        if (p.finished && !r.fin) { r.fin = true; r.celeb = 4; burst(X1 + .5, 2, r.g.position.z, 30, CONFETTI, 6, 1.4, 1.5, 1.1); if (p.rank) { r.medal = textSprite(MEDAL[p.rank - 1] || '#' + p.rank, '64px sans-serif', 96, 96, 1.2, 1.2); r.medal.position.set(0, 5, 0); r.g.add(r.medal); } }
      }
    },
    dispose,
  };
  const bump = (x, z) => { // độ cao nhảy qua rào gần x
    let y = 0; for (let i = 0; i < total; i++) { const d = Math.abs(x - hurdleX(i)); if (d < .9) y = Math.max(y, 1.05 * Math.cos(d / .9 * Math.PI / 2) ** 1.5); } return y;
  };
  const frame = () => {
    if (!alive) return;
    if (!host.isConnected) return dispose();
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), .25); t += dt;
    for (const r of runners.values()) {
      const slow = r.dz > 0 ? .0 : 1, speed = 3.6 * slow;
      const dx = r.tx - r.x, step = Math.sign(dx) * Math.min(Math.abs(dx), speed * (1 + Math.min(1, Math.abs(dx) / 2)) * dt * 2);
      if (r.dz > 0) r.dz -= dt; else r.x += step;
      const moving = Math.abs(r.tx - r.x) > .04 && r.dz <= 0;
      r.mv += ((moving ? 1 : 0) - r.mv) * Math.min(1, dt * 8);
      const y = bump(r.x, 0) * (r.fin ? 0 : 1);
      let cy = 0, lean = -.15 * r.mv;
      if (r.celeb > 0) { r.celeb -= dt; cy = Math.abs(Math.sin(t * 8 + r.ph)) * .8; }
      if (r.stumble > 0) { r.stumble -= dt; r.shake = Math.sin(t * 40) * .1; lean = Math.sin(r.stumble * 20) * .3; } else r.shake = 0;
      const sc = r.g.scale.x;
      r.g.position.set(r.x + r.shake, (y + cy) * sc / scaleOf * scaleOf, zOf(r.lane));
      r.hero.rotation.z = lean + (y > .1 ? -.35 : 0);
      r.hero.position.y = Math.abs(Math.sin(t * 13 + r.ph)) * .12 * r.mv;
      const P = r.parts, sw = Math.sin(t * 13 + r.ph) * .8 * r.mv, up = r.celeb > 0 || y > .3;
      if (P.armL) P.armL.rotation.z += ((up ? 2.6 : .9 + sw) - P.armL.rotation.z) * Math.min(1, dt * 14);
      if (P.armR) P.armR.rotation.z += ((up ? -2.2 : (r.held ? -.65 : -.3 - sw)) - P.armR.rotation.z) * Math.min(1, dt * 14);
      if (P.tail) P.tail.rotation.y = Math.sin(t * 9) * .35 * (.3 + r.mv);
      P.ears?.forEach((e, i) => { e.userData.bz ??= e.rotation.z; e.rotation.z = e.userData.bz + Math.sin(t * 12 + i * 2) * .06 * r.mv; });
      if (r.neck) { r.neck.userData.bx ??= r.neck.rotation.x; r.neck.rotation.x = r.neck.userData.bx + .25 * r.mv + Math.sin(t * 9) * .04 * r.mv; }
      if (r.pet) r.pet.position.y = .38 + Math.abs(Math.sin(t * 13 + r.ph)) * .15 * r.mv + (r.pet.userData.float ? .7 : 0);
      r.dizzy.visible = r.dz > 0;
      if (r.dz > 0) r.dizzy.children.forEach((s, i) => { const a = t * 7 + i * 2.1; s.position.set(Math.cos(a) * .75, 3.15, Math.sin(a) * .75); s.rotation.y = t * 6; });
      if (r.mv > .6 && Math.random() < dt * 14) burst(r.x - .4, .08, r.g.position.z, 1, [0xfff4d0], 1.1, .35, .5, .5);
      if (r.medal) r.medal.position.y = 5 + Math.sin(t * 4) * .15;
    }
    for (let i = pools.length - 1; i >= 0; i--) {
      const p = pools[i]; p.t += dt; const k = p.t / p.life;
      if (k >= 1) { scene.remove(p.m); p.m.material.dispose(); pools.splice(i, 1); continue; }
      p.vy -= 9 * dt; p.m.position.x += p.vx * dt; p.m.position.y = Math.max(.05, p.m.position.y + p.vy * dt); p.m.position.z += p.vz * dt;
      p.m.rotation.x += p.spin * dt; p.m.rotation.y += p.spin * dt; p.m.material.opacity = 1 - k * k;
    }
    renderer.render(scene, cam);
  };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { renderer.setSize(W(), H()); fit(); }) : null;
  ro?.observe(host);
  api.update(players); frame();
  function dispose() {
    if (!alive) return; alive = false; cancelAnimationFrame(raf); ro?.disconnect();
    pools.forEach(p => p.m.material.dispose()); pGeo.dispose();
    runners.forEach(r => { r.label.material.map.dispose(); r.medal?.material.map.dispose(); });
    K.dispose(); renderer.dispose(); cv.remove();
  }
  return api;
}
