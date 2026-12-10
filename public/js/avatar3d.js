// Nhân vật 3D của bé: dựng bằng hình khối cơ bản (không cần file mô hình), Three.js (MIT) nạp khi cần.
// mount3d(host, baseCode, equipped) -> Promise<{set(baseCode, equipped), dispose()}>; lỗi WebGL thì reject để nơi gọi dùng hình 2D.
import { makeKit } from './avatar3d-kit.js';
import { buildChar, HEAD, BODY } from './avatar3d-chars.js';
import { makeItems } from './avatar3d-items.js';

let T = null;
const load = async () => T || (T = await import('../vendor/three.module.min.js'));

export async function mount3d(host, baseCode, equipped = {}) {
  const THREE = await load();
  const W = () => host.clientWidth || 200, H = () => host.clientHeight || 200;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(W(), H());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'av3d';
  renderer.domElement.setAttribute('aria-label', 'Nhân vật 3D, kéo để xoay');
  host.replaceChildren(renderer.domElement);

  const K = makeKit(THREE), I = makeItems(K);
  const { grp, sph, cyl } = K;
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, W() / H(), 0.1, 60);
  const fit = () => { const a = W() / H(); cam.aspect = a; cam.position.set(0, 2.0, a < 0.9 ? 9.4 : 8.6); cam.lookAt(0, 1.55, 0); cam.updateProjectionMatrix(); };
  fit();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfd8ff, 1.45));
  const key = new THREE.DirectionalLight(0xfff4e0, 2.0); key.position.set(3.5, 6, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xbfd8ff, 1.2); rim.position.set(-4, 3, -5); scene.add(rim);

  // sân khấu tròn + bóng đổ mềm
  const stage = grp(K.cyl(1.55, 1.65, 0.22, 0xfff3d6, 0, -0.11, 0), K.cyl(1.2, 1.2, 0.02, 0xffe6a8, 0, 0.005, 0));
  K.outline(stage, 0.03); scene.add(stage);
  const sc = document.createElement('canvas'); sc.width = sc.height = 64;
  const cx = sc.getContext('2d'), gr = cx.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(90,60,30,.38)'); gr.addColorStop(1, 'rgba(90,60,30,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.025; scene.add(shadow);

  const root = grp(); scene.add(root);                   // xoay theo ngón tay
  const hero = grp(); root.add(hero);                    // nhún/nhảy
  const bgG = grp(); scene.add(bgG);                     // phông nền luôn quay mặt về phía bé
  let charG = null, parts = {}, hatG = null, petG = null, heldG = null, bgNode = null;
  const anim = { t: 0, blink: 0, nextBlink: 2, pop: 0, jump: 0, petT: 0, look: [0, 0], lookT: [0, 0] };

  const rm = o => { if (!o) return; o.parent?.remove(o); o.traverse(n => { if (n.isMesh) n.geometry.dispose(); }); };
  function dress(eq) {
    rm(hatG); rm(petG); rm(heldG); rm(bgNode); hatG = petG = heldG = bgNode = null;
    parts.faceG && rm(parts.faceG); parts.neckG && rm(parts.neckG); parts.faceG = parts.neckG = null;
    const head = parts.head;
    if (I.HATS[eq.hat]) { hatG = I.HATS[eq.hat](); const f = hatG.userData.free; hatG.position.set(...(f || [0, I.hatY[eq.hat] + (curBase === '1f438' ? 0.28 : 0), 0])); if (!f) hatG.rotation.x = -0.08; head.add(hatG); K.outline(hatG); }
    parts.ears.forEach(e => { if (e.userData.bend !== undefined) e.rotation.x = hatG && !hatG.userData.free ? -1.2 : -0.05; });  // tai dài gập ra sau khi đội mũ
    if (I.FACES[eq.face]) { const f = I.FACES[eq.face](); f.position.set(0, 0.04, 0.88 + (parts.faceZ || 0)); if (curBase === '1f989') f.scale.setScalar(1.12); head.add(f); parts.faceG = f; K.outline(f, 0.015); }
    if (I.NECKS[eq.neck]) { const n = I.NECKS[eq.neck](); n.position.set(0, BODY.y + 0.3, 0); charG.add(n); parts.neckG = n; K.outline(n, 0.02); }
    if (I.HELD[eq.held]) { heldG = I.HELD[eq.held](); { const hd = heldG.userData.hold || [-0.2, 0.2]; heldG.position.x += hd[0]; heldG.position.z += hd[1]; heldG.position.y += hd[2] || -0.1; } parts.handR.add(heldG); K.outline(heldG, 0.02); }
    if (I.PETS[eq.pet]) { petG = I.PETS[eq.pet](); petG.position.set(-1.1, 0.35, 0.65); hero.add(petG); K.outline(petG, 0.015); }
    if (I.BGS[eq.bg]) { bgNode = I.BGS[eq.bg](); bgG.add(bgNode); K.outline(bgNode, 0.02); }
  }
  let curBase = null;
  function set(base, eq = {}) {
    if (base !== curBase || !charG) {
      rm(charG); const c = buildChar(K, base); charG = c.g; parts = c.parts; hero.add(charG); K.outline(charG); curBase = base;
    }
    dress(eq); anim.pop = 1;
  }
  set(baseCode, equipped);

  // ----- chuyển động -----
  let ry = 0.3, vy = 0, drag = false, lx = 0, moved = 0, alive = true, raf = 0;
  const el = renderer.domElement; el.style.touchAction = 'pan-y';
  el.addEventListener('pointerdown', e => { drag = true; lx = e.clientX; moved = 0; try { el.setPointerCapture(e.pointerId); } catch { /* bỏ qua */ } });
  el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect(); anim.lookT = [((e.clientX - r.left) / r.width - 0.5) * 2, ((e.clientY - r.top) / r.height - 0.5) * 2];
    if (!drag) return; const d = e.clientX - lx; lx = e.clientX; moved += Math.abs(d); vy = d * 0.012; ry += vy;
  });
  el.addEventListener('pointerleave', () => { anim.lookT = [0, 0]; });
  el.addEventListener('pointerup', () => { if (drag && moved < 6) anim.jump = 1; drag = false; });
  el.addEventListener('pointercancel', () => { drag = false; });
  const clock = new THREE.Clock();

  function frame() {
    if (!alive) return;
    if (!host.isConnected) return dispose();
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05); anim.t += dt; const t = anim.t;
    if (!drag) { vy *= 0.94; ry += vy; if (Math.abs(vy) < 0.002) ry += (Math.sin(t * 0.5) * 0.4 - ry) * 0.012; }
    root.rotation.y = ry;
    anim.look[0] += (anim.lookT[0] - anim.look[0]) * 0.08; anim.look[1] += (anim.lookT[1] - anim.look[1]) * 0.08;
    anim.jump = Math.max(0, anim.jump - dt * 1.5); const j = anim.jump > 0 ? Math.sin((1 - anim.jump) * Math.PI) * 0.4 : 0;
    anim.pop = Math.max(0, anim.pop - dt * 3); const pop = 1 + Math.sin(anim.pop * Math.PI) * 0.1;
    const br = Math.sin(t * 2.4);
    hero.position.y = Math.abs(Math.sin(t * 1.2)) * 0.02 + j;
    hero.scale.set(pop * (1 + br * 0.012), pop * (1 - br * 0.012 + (j > 0 ? 0.06 : 0)), pop);
    shadow.scale.setScalar(1 - j * 0.35); shadow.material.opacity = 1 - j * 0.4;
    const hd = parts.head;
    if (hd) { hd.rotation.y = anim.look[0] * 0.5 + Math.sin(t * 0.8) * 0.06; hd.rotation.x = anim.look[1] * 0.25 + Math.sin(t * 1.1) * 0.02; hd.rotation.z = Math.sin(t * 1.3) * 0.04; }
    parts.armL.rotation.z = anim.jump > 0 ? 2.6 : 0.85 + Math.sin(t * 4.5) * 0.25 + Math.max(0, Math.sin(t * 0.6) - 0.5) * 0.9;
    const ha = heldG ? 1 : 0; parts.armR.rotation.z += ((-0.3 - ha * 0.35) - parts.armR.rotation.z) * 0.15 + Math.sin(t * 2) * 0.002; parts.armR.rotation.x += ((-ha * 0.6) - parts.armR.rotation.x) * 0.15;
    if (parts.tail) { parts.tail.rotation.y = Math.sin(t * 4) * 0.3; }
    parts.ears.forEach((e, i) => { e.userData.bz ??= e.rotation.z; e.rotation.z = e.userData.bz + Math.sin(t * 2.2 + i * 2) * 0.04 + (anim.jump > 0 ? Math.sin(t * 20 + i) * 0.1 * anim.jump : 0); });
    parts.wings?.forEach(w => { w.rotation.z = -w.userData.side * (0.15 + Math.sin(t * 3) * 0.12); });
    anim.nextBlink -= dt; if (anim.nextBlink < 0) { anim.blink = 0.13; anim.nextBlink = 2 + Math.random() * 2.5; }
    anim.blink = Math.max(0, anim.blink - dt); const bl = anim.blink > 0 ? 0.08 : 1;
    parts.eyes?.forEach(e => { e.scale.y += (bl - e.scale.y) * 0.6; });
    const wob = Math.sin(t * 16) * 0.1 * Math.max(anim.jump, anim.pop * 0.6);
    if (hatG) { hatG.userData.bz ??= hatG.rotation.z; hatG.userData.bx ??= hatG.rotation.x; hatG.rotation.z = hatG.userData.bz + wob; hatG.rotation.x = hatG.userData.bx + wob * 0.5 + Math.sin(t * 1.3) * 0.01; hatG.position.y = (hatG.userData.by ??= hatG.position.y) + Math.max(0, anim.jump) * 0.12 * Math.abs(Math.sin(t * 16)); }
    if (parts.neckG) { parts.neckG.userData.bx ??= parts.neckG.rotation.x; parts.neckG.rotation.x = parts.neckG.userData.bx + Math.sin(t * 2.4) * 0.015 + wob * 0.4; }
    if (parts.faceG) { parts.faceG.rotation.z = Math.sin(t * 1.3) * 0.0; }
    if (petG) { anim.petT += dt; const fl = petG.userData.float; petG.position.y = 0.38 + Math.abs(Math.sin(anim.petT * 3)) * (fl ? 0.1 : 0.2) + (fl ? 0.7 : 0); petG.position.x = -1.1 + (fl ? Math.sin(anim.petT * 1.3) * 0.2 : 0); petG.rotation.y = 0.5; petG.traverse(o => { if (o.userData.wing) o.rotation.z = o.userData.wing * Math.sin(t * 24) * 0.45; }); }
    if (heldG) { if (heldG.userData.sway) heldG.rotation.z = Math.sin(t * 1.5) * 0.08; heldG.traverse(o => { if (o.userData.spin) o.rotation.y = t * 2; if (o.userData.orb) { const k = o.userData.orb, a = k.a + t * k.sp; o.position.set(Math.cos(a) * k.r, k.y, Math.sin(a) * k.r); } }); }
    if (bgNode) bgNode.traverse(o => {
      const k = o.userData.orb; if (k) { const a = k.a + t * k.sp; o.position.set(Math.cos(a) * k.r, k.y + Math.sin(t * 1.6 + k.a) * 0.12, Math.sin(a) * k.r - 0.5); o.rotation.y = 0; }
      if (o.userData.bill) { if (o.userData.wob) o.rotation.z = Math.sin(t * 1.2) * 0.12; }
      if (o.userData.spin) o.rotation.y = t * 1.0;
      if (o.userData.drift !== undefined) o.position.x = o.userData.drift + Math.sin(t * 0.4 + o.userData.drift) * 0.2;
    });
    renderer.render(scene, cam);
  }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { renderer.setSize(W(), H()); fit(); }) : null;
  ro?.observe(host);
  frame();
  function dispose() {
    alive = false; cancelAnimationFrame(raf); ro?.disconnect();
    K.dispose(); shadow.geometry.dispose(); shadow.material.map.dispose(); shadow.material.dispose(); renderer.dispose();
  }
  // Kiểm tra xuyên: tỉ lệ đỉnh của từng món nằm sâu trong đầu/thân (dùng cho kiểm thử)
  function probe() {
    const out = {}, v = new THREE.Vector3(); hero.updateMatrixWorld(true);
    const inE = (p, c, R, k) => (p.x / (R[0] * k)) ** 2 + ((p.y - c) / (R[1] * k)) ** 2 + (p.z / (R[2] * k)) ** 2 < 1;
    for (const [name, node, kh, kb] of [['held', heldG, 0.9, 0.9], ['neck', parts.neckG, 0.9, 0.82], ['face', parts.faceG, 0.9, 0.9], ['pet', petG, 0.9, 0.9]]) {
      if (!node) continue; let n = 0, h = 0, b = 0;
      node.traverse(o => { if (!o.isMesh || o.userData.ol) return; const pos = o.geometry.attributes.position; for (let i = 0; i < pos.count; i += 3) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); hero.worldToLocal(v); n++; if (inE(v, HEAD.y, HEAD.R, kh)) h++; if (inE(v, BODY.y, BODY.R, kb)) b++; } });
      out[name] = { head: +(h / n).toFixed(2), body: +(b / n).toFixed(2) };
    }
    return out;
  }
  return { set, dispose, probe };
}
