// 18 nhân vật: thân chung (đầu to, thân tròn, tay chân ngắn) + chi tiết riêng từng loài.
export const HEAD = { y: 1.9, R: [0.9, 0.8, 0.84] };
export const BODY = { y: 0.84, R: [0.68, 0.72, 0.6] };

const SP = {
  '1f43b': { body: 0xa8703f, belly: 0xf0d2a6, muzzle: 0xf0d2a6, nose: 0x3b2a20, ear: 'round', inner: 0xf0d2a6, tail: 'puff' },
  '1f43c': { body: 0xffffff, belly: 0xffffff, muzzle: 0xffffff, nose: 0x222222, ear: 'round', earC: 0x252525, limb: 0x252525, patch: 0x252525, tail: 'puff' },
  '1f98a': { body: 0xf28a2e, belly: 0xfff3e3, muzzle: 0xfff3e3, nose: 0x222222, ear: 'cone', earTip: 0x2b211c, inner: 0x3a2a24, cheekTuft: 0xfff3e3, tail: 'fox', pointy: true, socks: 0x3a2a24 },
  '1f438': { body: 0x66c84e, belly: 0xe6f7b4, ear: 'none', frog: true, mouth: 0x9e2f45, spots: 0x4aa83a },
  '1f42f': { body: 0xf6a623, belly: 0xfff3e3, muzzle: 0xfff3e3, nose: 0xe0607a, ear: 'round', inner: 0xfff3e3, stripe: 0x2a1d17, tail: 'ring' },
  '1f428': { body: 0xa1a9b3, belly: 0xeef1f4, muzzle: 0xa1a9b3, nose: 0x2b2b2b, bigNose: true, ear: 'big', inner: 0xffffff, tail: 'none' },
  '1f427': { body: 0x24323f, belly: 0xffffff, ear: 'none', penguin: true, feet: 0xffa31a },
  '1f981': { body: 0xe8ab50, belly: 0xf8e2b0, muzzle: 0xf8e2b0, nose: 0x5a3320, ear: 'round', inner: 0xf8e2b0, mane: 0x93511f, tail: 'lion' },
  '1f435': { body: 0x8f5d33, belly: 0xedd0a6, muzzle: 0xedd0a6, nose: 0x3b2a20, ear: 'side', inner: 0xedd0a6, monkeyFace: 0xedd0a6, tail: 'monkey' },
  '1f430': { body: 0xffffff, belly: 0xfff0f4, muzzle: 0xfff0f4, nose: 0xff8fa8, ear: 'long', inner: 0xffb3c4, teeth: true, tail: 'cotton', pale: true },
  '1f431': { body: 0xb7bcc4, belly: 0xffffff, muzzle: 0xffffff, nose: 0xff8fa8, ear: 'cone', inner: 0xffb3c4, whiskers: true, stripe: 0x808791, tail: 'cat', cat: true },
  '1f436': { body: 0xdba867, belly: 0xfff3e3, muzzle: 0xfff3e3, nose: 0x222222, ear: 'floppy', earC: 0x8e5a2e, eyePatch: 0x8e5a2e, tongue: true, tail: 'dog' },
  '1f437': { body: 0xffa9c2, belly: 0xffc4d6, muzzle: 0xff8fb0, nose: 0xd05880, ear: 'fold', inner: 0xff8fb0, pig: true, tail: 'curl' },
  '1f42d': { body: 0xbfc3cb, belly: 0xffffff, muzzle: 0xffffff, nose: 0xff8fa8, ear: 'big', inner: 0xffb3c4, whiskers: true, teeth: true, tail: 'mouse', pointy: true },
  '1f439': { body: 0xe9b36b, belly: 0xffffff, muzzle: 0xffffff, nose: 0xff8fa8, ear: 'tiny', inner: 0xffb3c4, bigCheeks: true, tail: 'none', facePatch: 0xffffff, teeth: true },
  '1f989': { body: 0x946d47, belly: 0xf1dcb8, ear: 'tuft', earC: 0x6e4c2d, owl: true, wings: 0x6e4c2d, feet: 0xf5a623 },
  '1f984': { body: 0xffffff, belly: 0xf6eeff, muzzle: 0xf6eeff, nose: 0xff8fa8, ear: 'cone', inner: 0xffc2e0, horn: true, rainbow: true, tail: 'rainbow', socks: 0xffd54a },
  '1f432': { body: 0x4fc26e, belly: 0xf6e7a2, muzzle: 0x7fd896, nose: 0x2b6b3d, ear: 'none', dragon: true, tail: 'dragon', snout: true },
};
export const SPECIES = Object.keys(SP);

export function buildChar(K, code) {
  const { sph, cyl, cone, tor, cap, grp, box, V, place, chain, noOl, GLOW } = K;
  const s = SP[code] || SP['1f43b'], parts = { ears: [], eyes: [] };
  const g = grp(), HR = HEAD.R, BR = BODY.R;

  // ----- thân -----
  const bodyColor = s.penguin ? s.body : s.body;
  g.add(sph(1, bodyColor, 0, BODY.y, 0, ...BR));
  if (s.belly && !s.dragon) { const b = sph(1, s.belly, 0, BODY.y - 0.03, 0.2, 0.52, 0.58, 0.36); b.position.z = BR[2] * 0.5; b.scale.z = 0.36; g.add(b); }
  if (s.dragon) for (let i = 0; i < 5; i++) { const y = BODY.y + 0.38 - i * 0.2; g.add(place(sph(1, s.belly, 0, 0, 0, 0.36 - i * 0.015, 0.075, 0.05), BR, [0, (y - BODY.y) / BR[1], 1], -0.005)); g.children.at(-1).position.y += BODY.y; }
  if (s.stripe && !s.cat) { [[0.32, 0.5, 0.3], [-0.32, 0.5, -0.3], [0.38, 0.1, 0.1], [-0.38, 0.1, -0.1], [0.34, -0.3, 0.1], [-0.34, -0.3, -0.1]].forEach(([x, y, a], i) => { const m = place(sph(1, s.stripe, 0, 0, 0, 0.055, 0.2, 0.03), BR, [x * 1.6, y, 0.78 - Math.abs(x)], -0.01); m.position.y += BODY.y; m.rotateZ(a * (x > 0 ? 1 : -1)); g.add(m); }); }
    if (s.owl) { // lông ngực dạng vảy
    for (let r = 0; r < 4; r++) for (let c = -1; c <= 1; c++) { const x = c * 0.2 + (r % 2 ? 0.1 : 0), y = 0.3 - r * 0.2; if (Math.abs(x) > 0.27) continue; const m = sph(1, 0xd2a96f, x, BODY.y + y, 0.6 - Math.abs(x) * 0.5, 0.1, 0.07, 0.03); m.rotation.x = -0.2; g.add(m); }
  }
  if (s.spots) [[-0.4, 0.5], [0.45, 0.2], [-0.2, -0.1]].forEach(([x, y]) => { const m = place(sph(1, s.spots, 0, 0, 0, 0.1, 0.08, 0.03), BR, [x, y, -0.7], -0.01); m.position.y += BODY.y; g.add(m); });

  // ----- chân -----
  [-1, 1].forEach(x => {
    const f = s.penguin ? grp(sph(1, s.feet, 0, 0, 0.08, 0.3, 0.1, 0.4)) : s.owl ? grp(sph(1, s.feet, 0, 0, 0.05, 0.22, 0.12, 0.28)) : grp(sph(1, s.socks || s.limb || s.body, 0, 0, 0.05, 0.27, 0.17, 0.36));
    if (!s.penguin && !s.owl) { const toeC = s.limb || s.body; [-0.1, 0, 0.1].forEach(t => f.add(sph(0.075, s.socks || toeC, t, -0.01, 0.37, 1, 0.8, 1))); }
    if (s.penguin) [-0.14, 0, 0.14].forEach(t => f.add(sph(0.07, s.feet, t, 0, 0.42, 1, 0.5, 1)));
    f.position.set(x * 0.34, 0.17, 0.1); g.add(f);
  });

  // ----- tay -----
  const armC = s.limb || s.body, hand = s.penguin ? null : s.limb || s.body;
  const mkArm = side => {
    const a = grp(); a.position.set(side * 0.64, BODY.y + 0.34, 0.02);
    if (s.penguin) { const fl = sph(1, s.body, side * 0.1, -0.3, 0, 0.12, 0.42, 0.28); fl.rotation.z = -side * 0.12; a.add(fl); }
    else { a.add(cap(0.15, 0.22, armC, side * 0.06, -0.2, 0)); a.add(sph(0.17, hand, side * 0.1, -0.46, 0.04)); if (s.wings) { const w = sph(1, s.wings, side * 0.08, -0.3, -0.02, 0.15, 0.55, 0.36); w.rotation.z = -side * 0.12; a.children[0].visible = false; a.children[1].visible = false; a.add(w); } }
    const h = grp(); h.position.set(side * 0.1, -0.46, 0.14); a.add(h); a.userData.hand = h;
    a.rotation.z = -side * 0.3; return a;
  };
  parts.armL = mkArm(-1); parts.armR = mkArm(1); g.add(parts.armL, parts.armR);
  parts.handR = parts.armR.userData.hand;

  // ----- đuôi -----
  const tl = grp(); tl.position.set(0, 0.55, -BR[2] * 0.85);
  const t = s.tail;
  if (t === 'puff') tl.add(sph(0.2, s.body, 0, 0, -0.06, 1, 1, 0.9));
  else if (t === 'fox') { tl.add(sph(1, s.body, 0, 0.12, -0.3, 0.26, 0.3, 0.6)); tl.add(sph(1, 0xffffff, 0, 0.14, -0.72, 0.22, 0.25, 0.28)); tl.rotation.x = -0.5; }
  else if (t === 'ring') { tl.add(chain([[0, 0, 0], [0, 0.15, -0.35], [0, 0.45, -0.55], [0, 0.8, -0.5]], 0.14, 0.12, s.body, 12)); [0.35, 0.6, 0.85].forEach(k => { const m = tor(0.13, 0.035, s.stripe, 0, 0.1 + k * 0.6, -0.5 - (k < 0.7 ? 0 : 0.05)); m.rotation.x = Math.PI / 2; m.visible = false; }); }
  else if (t === 'lion') { tl.add(chain([[0, 0, 0], [0, -0.1, -0.35], [0, 0.0, -0.65]], 0.075, 0.07, s.body, 8)); tl.add(sph(0.17, s.mane, 0, 0.0, -0.72, 1, 1, 1.3)); }
  else if (t === 'monkey') tl.add(chain([[0, 0, 0], [0, 0.0, -0.4], [0, 0.35, -0.7], [0, 0.75, -0.55], [0, 0.85, -0.25]], 0.09, 0.075, s.body, 18));
  else if (t === 'cotton') tl.add(sph(0.22, 0xffffff, 0, -0.05, -0.1));
  else if (t === 'cat') tl.add(chain([[0, 0, 0], [0, 0.02, -0.4], [0, 0.35, -0.7], [0, 0.8, -0.65]], 0.12, 0.09, s.body, 16));
  else if (t === 'dog') { tl.add(chain([[0, 0, 0], [0, 0.15, -0.25], [0, 0.4, -0.3]], 0.11, 0.08, s.body, 8)); }
  else if (t === 'curl') { const c = tor(0.12, 0.04, s.body, 0, 0.1, -0.08, Math.PI * 1.6); tl.add(c); }
  else if (t === 'mouse') tl.add(chain([[0, 0, 0], [0, -0.08, -0.4], [0.25, 0, -0.7], [0.55, 0.15, -0.65], [0.7, 0.4, -0.45]], 0.055, 0.035, 0xffb3c4, 18));
  else if (t === 'rainbow') [0xff5d7a, 0xffb347, 0xffe14d, 0x6bd66b, 0x58b4ff, 0xb18cff].forEach((c, i) => tl.add(sph(1, c, 0, 0.1 + i * 0.02, -0.12 - i * 0.12, 0.13, 0.13 + i * 0.045, 0.2)));
  else if (t === 'dragon') { tl.add(chain([[0, 0, 0], [0, -0.05, -0.4], [0, 0.2, -0.8], [0, 0.55, -0.85]], 0.13, 0.05, s.body, 14)); const sp = cone(0.13, 0.3, 0xffc94d, 0, 0.6, -0.86); sp.rotation.x = -0.3; tl.add(sp); }
  if (t && t !== 'none') { g.add(tl); parts.tail = tl; }
  if (s.dragon) { // gai lưng + cánh
    [0.72, 0.4, 0.08].forEach((y, i) => { const sp = cone(0.1 - i * 0.015, 0.26, 0xffc94d, 0, BODY.y + y, -BR[2] * (0.92 - i * 0.04)); sp.rotation.x = -0.5; g.add(sp); });
    [-1, 1].forEach(x => { const w = grp(); w.position.set(x * 0.5, BODY.y + 0.5, -0.4); const mem = sph(1, 0x2f9a55, x * 0.35, 0.28, 0, 0.5, 0.5, 0.05); mem.rotation.z = -x * 0.3; w.add(mem); const bone = cap(0.035, 0.6, 0xffc94d, x * 0.18, 0.28, 0); bone.rotation.z = -x * 1.0; w.add(bone); w.rotation.y = x * 0.5; w.rotation.z = -x * 0.15; w.userData.side = x; g.add(w); (parts.wings ||= []).push(w); });
  }

  // ----- đầu -----
  const head = grp(); head.position.set(0, HEAD.y, 0); g.add(head); parts.head = head;
  head.add(sph(1, s.body, 0, 0, 0, ...HR));
  if (s.mane) { // bờm: vòng cầu lông xù sau mặt
    const ring = grp(); const N = 14;
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; ring.add(sph(0.3, s.mane, Math.cos(a) * 0.82, Math.sin(a) * 0.74, -0.2, 1, 1, 1.15)); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.2; ring.add(sph(0.3, 0xc07a2f, Math.cos(a) * 0.6, Math.sin(a) * 0.55, -0.42, 1, 1, 1)); }
    head.add(ring);
  }
  if (s.rainbow) {
    const cols = [0xff5d7a, 0xffb347, 0xffe14d, 0x6bd66b, 0x58b4ff, 0xb18cff];
    for (let i = 0; i < 7; i++) { const a = 0.35 + i * 0.28; head.add(sph(0.2, cols[i % 6], -0.08 - Math.sin(i) * 0.05, 0.62 * Math.cos(a - 0.3) + 0.1, -0.2 - i * 0.08, 1.1, 1.25, 1)); }
    for (let i = 0; i < 5; i++) g.add(sph(0.17, cols[i + 1 % 6], 0, BODY.y + 0.55 - i * 0.2, -BR[2] * 0.95, 0.9, 1.2, 0.9));
  }
  if (s.monkeyFace) { head.add(place(sph(1, s.monkeyFace, 0, 0, 0, 0.34, 0.32, 0.1), HR, [-0.28, 0.02, 1], 0.02)); head.add(place(sph(1, s.monkeyFace, 0, 0, 0, 0.34, 0.32, 0.1), HR, [0.28, 0.02, 1], 0.02)); head.add(place(sph(1, s.monkeyFace, 0, 0, 0, 0.5, 0.36, 0.1), HR, [0, -0.35, 1], 0.015)); }
  if (s.facePatch) head.add(place(sph(1, s.facePatch, 0, 0, 0, 0.4, 0.32, 0.1), HR, [0, -0.2, 1], 0.015));
  if (s.penguin) { head.add(sph(1, 0xffffff, 0, -0.14, 0.28, 0.8, 0.66, 0.75)); }
  if (s.owl) [-1, 1].forEach(x => { head.add(place(sph(1, 0x70492b, 0, 0, 0, 0.46, 0.46, 0.14), HR, [x * 0.4, 0.05, 1], 0.0)); head.add(place(sph(1, 0xfff0d0, 0, 0, 0, 0.4, 0.4, 0.17), HR, [x * 0.4, 0.05, 1], 0.0)); const br = sph(1, 0x70492b, x * 0.4, 0.5, 0.62, 0.3, 0.08, 0.1); br.rotation.z = -x * 0.35; head.add(br); });
  if (s.patch) [-1, 1].forEach(x => { const p = place(sph(1, s.patch, 0, 0, 0, 0.22, 0.3, 0.07), HR, [x * 0.5, 0.02, 0.95], 0.015); p.rotateZ(x * 0.5); head.add(p); });
  if (s.eyePatch) { const p = place(sph(1, s.eyePatch, 0, 0, 0, 0.3, 0.32, 0.08), HR, [0.42, 0.08, 1], 0.015); head.add(p); }
  if (s.cheekTuft) [-1, 1].forEach(x => { const c = cone(0.2, 0.42, s.cheekTuft, x * 0.78, -0.2, 0.2); c.rotation.z = x * -1.4; c.rotation.y = x * 0.4; head.add(c); });
  if (s.stripe && !s.cat) { // vằn trán + má
    [-0.14, 0, 0.14].forEach((x, i) => { const m = place(sph(1, s.stripe, 0, 0, 0, 0.035, i === 1 ? 0.15 : 0.1, 0.03), HR, [x * 1.2, 0.72, 0.62], -0.006); m.rotateZ(x * 3); head.add(m); });
    [-1, 1].forEach(x => [0.12, -0.05].forEach((dy, k) => { const m = place(sph(1, s.stripe, 0, 0, 0, 0.16, 0.03, 0.03), HR, [x * 1, -0.05 + dy * 1.3, 0.35], -0.006); m.rotateZ(x * (0.25 - k * 0.5)); head.add(m); }));
  }
  if (s.cat && s.stripe) [-0.12, 0, 0.12].forEach((x, i) => { const m = place(sph(1, s.stripe, 0, 0, 0, 0.03, i === 1 ? 0.15 : 0.1, 0.03), HR, [x * 1.2, 0.72, 0.62], -0.006); m.rotateZ(x * 3); head.add(m); });

  // ----- tai / sừng -----
  const addEar = (x, kind) => {
    const e = grp(); const C = s.earC || s.body, I = s.inner || s.belly;
    if (kind === 'round') { e.add(sph(0.27, C, 0, 0, 0, 1, 1, 0.65)); e.add(sph(0.15, I, 0, -0.01, 0.1, 1, 1, 0.5)); e.position.set(x * 0.62, 0.7, 0.05); e.rotation.z = -x * 0.35; }
    else if (kind === 'side') { e.add(sph(0.3, C, 0, 0, 0, 1, 1, 0.55)); e.add(sph(0.19, I, 0, 0, 0.09, 1, 1, 0.5)); e.position.set(x * 0.9, 0.05, 0); e.rotation.y = x * 0.4; }
    else if (kind === 'cone') { const c = cone(0.3, 0.7, C, 0, 0.3, 0); c.scale.z = 0.5; e.add(c); const i = cone(0.17, 0.46, I, 0, 0.24, 0.07); i.scale.z = 0.4; e.add(i); if (s.earTip) { const tp = cone(0.12, 0.22, s.earTip, 0, 0.55, 0); tp.scale.z = 0.5; e.add(tp); } e.position.set(x * 0.52, 0.66, 0.02); e.rotation.z = -x * 0.35; }
    else if (kind === 'long') { e.add(sph(0.2, C, 0, 0.55, 0, 1, 3.1, 0.55)); e.add(sph(0.12, I, 0, 0.55, 0.07, 1, 2.7, 0.4)); e.position.set(x * 0.3, 0.7, -0.05); e.rotation.z = -x * 0.14; e.rotation.x = -0.05; e.userData.bend = x; }
    else if (kind === 'floppy') { e.add(sph(0.3, C, 0, -0.3, 0, 0.85, 1.7, 0.55)); e.position.set(x * 0.78, 0.5, 0); e.rotation.z = -x * 0.3; }
    else if (kind === 'big') { e.add(sph(0.44, C, 0, 0.05, 0, 1, 1, 0.45)); e.add(sph(0.3, I, 0, 0.05, 0.08, 1, 1, 0.4)); e.position.set(x * 0.74, 0.58, -0.02); e.rotation.z = -x * 0.25; if (code === '1f428') { for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; e.add(sph(0.1, 0xffffff, Math.cos(a) * 0.4, 0.05 + Math.sin(a) * 0.4, 0.04, 1, 1, 0.8)); } } }
    else if (kind === 'tiny') { e.add(sph(0.18, C, 0, 0, 0, 1, 1, 0.6)); e.add(sph(0.1, I, 0, 0, 0.06, 1, 1, 0.5)); e.position.set(x * 0.55, 0.66, 0.05); e.rotation.z = -x * 0.4; }
    else if (kind === 'tuft') { const c = cone(0.24, 0.55, C, 0, 0.22, 0); c.scale.z = 0.6; e.add(c); e.position.set(x * 0.58, 0.68, 0.05); e.rotation.z = -x * 0.5; }
    else if (kind === 'fold') { const c = cone(0.28, 0.4, C, 0, 0.18, 0); c.scale.z = 0.5; e.add(c); const i = cone(0.16, 0.26, I, 0, 0.14, 0.06); i.scale.z = 0.4; e.add(i); e.position.set(x * 0.56, 0.62, 0.1); e.rotation.z = -x * 0.8; e.rotation.x = 0.4; }
    head.add(e); parts.ears.push(e);
  };
  if (s.ear && s.ear !== 'none') [-1, 1].forEach(x => addEar(x, s.ear));
  if (s.horn) { const h = cone(0.16, 0.95, 0xffd54a, 0, 1.12, 0.5); h.rotation.x = 0.45; head.add(h); }
  if (s.dragon) [-1, 1].forEach(x => { const h = cone(0.1, 0.4, 0xfff0c2, x * 0.4, 0.78, -0.02); h.rotation.z = -x * 0.35; h.rotation.x = -0.2; head.add(h); });
  if (s.frog) [-1, 1].forEach(x => { const b = sph(0.3, s.body, x * 0.46, 0.7, 0.18); head.add(b); const w = sph(0.23, 0xffffff, x * 0.46, 0.76, 0.34, 1, 1, 0.8); head.add(w); parts.frogEye = parts.frogEye || []; parts.frogEye.push(w); });
  if (s.pointy && !s.pig) { /* mõm nhọn */ }

  // ----- mặt -----
  const eyeX = s.owl ? 0.38 : s.frog ? 0.46 : 0.34, eyeY = s.owl ? 0.05 : s.frog ? 0.8 : 0.04;
  const mkEye = x => {
    const e = grp();
    if (s.owl) e.add(noOl(sph(1, 0xffa31a, 0, 0, 0, 0.21, 0.21, 0.07)));
    const big = s.owl ? 0.125 : s.frog ? 0.12 : 0.115;
    const p = noOl(sph(1, 0x15121a, 0, 0, s.owl ? 0.06 : 0.02, big, big * 1.25, 0.08)); e.add(p); e.userData.ball = p;
    e.add(noOl(sph(1, 0xffffff, big * 0.38, big * 0.55, 0.085, 0.045, 0.05, 0.03)));
    e.add(noOl(sph(1, 0xffffff, -big * 0.3, -big * 0.4, 0.085, 0.022, 0.025, 0.03)));
    return e;
  };
  [-1, 1].forEach(x => {
    const e = mkEye(x);
    if (s.frog) { e.position.set(x * eyeX, 0.8, 0.5); head.add(e); }
    else head.add(place(e, HR, [x * eyeX * 1.1, eyeY, 1], s.owl ? 0.17 : s.penguin ? 0.17 : s.monkeyFace ? 0.12 : s.patch || s.eyePatch || s.facePatch ? 0.08 : 0.02));
    parts.eyes.push(e);
  });
  // má hồng
  if (!s.dragon) [-1, 1].forEach(x => { const b = place(sph(1, s.pale || s.owl || s.penguin || s.body === 0xffffff ? 0xff9fb4 : 0xff8aa0, 0, 0, 0, s.bigCheeks ? 0.2 : 0.14, s.bigCheeks ? 0.14 : 0.09, 0.04), HR, [x * 0.62, -0.22, 0.82], 0.0); b.material = K.ML(0xff6f94, { transparent: true, opacity: 0.7, roughness: 1, metalness: 0 }); b.userData.no = true; head.add(b); });
  if (s.bigCheeks) [-1, 1].forEach(x => head.add(place(sph(1, s.facePatch || s.belly, 0, 0, 0, 0.24, 0.2, 0.14), HR, [x * 0.74, -0.28, 0.6], -0.02)));
  // mõm + mũi + miệng
  const muzzleY = -0.28;
  if (s.muzzle && !s.pig && !s.dragon) head.add(place(sph(1, s.muzzle, 0, 0, 0, s.pointy ? 0.22 : 0.3, 0.22, s.pointy ? 0.3 : 0.18), HR, [0, muzzleY, 1], s.pointy ? 0.0 : 0.04));
  if (s.pig) { const sn = cyl(0.26, 0.26, 0.2, s.muzzle, 0, -0.2, 0.84); sn.rotation.x = Math.PI / 2; sn.scale.x = 1.2; head.add(sn); [-1, 1].forEach(x => head.add(noOl(sph(1, 0x9a3a5e, x * 0.11, -0.2, 0.95, 0.05, 0.085, 0.04)))); }
  if (s.dragon) { head.add(sph(1, s.muzzle, 0, -0.24, 0.72, 0.4, 0.3, 0.3)); [-1, 1].forEach(x => head.add(noOl(sph(1, s.nose, x * 0.1, -0.2, 0.98, 0.04, 0.03, 0.03)))); }
  if (s.nose && !s.pig && !s.dragon) { const n = place(sph(1, s.nose, 0, 0, 0, s.bigNose ? 0.19 : 0.1, s.bigNose ? 0.14 : 0.07, 0.07), HR, [0, s.bigNose ? -0.02 : muzzleY + 0.1, 1], s.bigNose ? 0.1 : s.pointy ? 0.27 : 0.2); n.position.y += s.pointy ? 0 : 0; head.add(n); }
  if (s.penguin || s.owl) { const bk = grp(); const up = cone(0.17, 0.3, s.penguin ? 0xffa31a : 0xf5a623, 0, 0.02, 0); up.rotation.x = Math.PI / 2; up.scale.set(1, 1, 0.55); bk.add(up); if (s.penguin) { const lo = cone(0.14, 0.22, 0xff8c00, 0, -0.07, -0.02); lo.rotation.x = Math.PI / 2; lo.scale.set(1, 1, 0.5); bk.add(lo); } if (s.owl) { up.scale.set(1.2, 1, 0.8); up.geometry = K.geo(new K.T.ConeGeometry(0.14, 0.34, 28)); bk.rotation.x = 0.35; } bk.position.set(0, s.owl ? -0.12 : -0.22, s.owl ? 0.97 : 1.1); head.add(bk); }
  const mouthC = s.frog ? s.mouth : 0x3b2a20;
  if (s.frog) { const m = tor(0.38, 0.03, mouthC, 0, -0.18, 0.66, Math.PI); m.rotation.z = Math.PI; m.scale.set(1, 0.6, 1); head.add(noOl(m)); }
  else if (!s.penguin && !s.owl && !s.pig && !s.dragon) {
    const my = muzzleY - 0.02;
    if (s.cat || s.teeth) { [-1, 1].forEach(x => { const m = tor(0.06, 0.016, mouthC, x * 0.06, my - 0.06, 0.93, Math.PI); m.rotation.z = Math.PI; head.add(noOl(m)); }); }
    else { const m = tor(0.1, 0.02, mouthC, 0, my - 0.06, 0.92, Math.PI); m.rotation.z = Math.PI; head.add(noOl(m)); }
    if (s.teeth) [-1, 1].forEach(x => head.add(noOl(box(0.065, 0.09, 0.03, 0xffffff, x * 0.035, my - 0.14, 0.93, 0.01))));
    if (s.tongue) head.add(sph(1, 0xff6f8f, 0.02, my - 0.17, 0.92, 0.07, 0.1, 0.04));
  }
  if (s.pig || s.dragon) { const m = tor(0.12, 0.02, 0x3b2a20, 0, -0.4, 0.8, Math.PI); m.rotation.z = Math.PI; head.add(noOl(m)); }
  if (s.whiskers) [-1, 1].forEach(x => [0.07, 0, -0.07].forEach(dy => { const w = cyl(0.007, 0.004, 0.42, 0xeeeeee, x * 0.68, muzzleY + dy, 0.74); w.rotation.z = Math.PI / 2 + x * dy * 3 - x * 0.08; w.rotation.y = x * 0.2; head.add(noOl(w)); }));
  // sợi tóc/lông trên đầu
  if (!s.mane && !s.rainbow && ['1f43b', '1f43c', '1f42f', '1f431', '1f436', '1f435'].includes(code)) { const tuft = cone(0.06, 0.2, s.body, 0.02, 0.85, 0.1); tuft.rotation.z = -0.4; head.add(tuft); }
  parts.faceZ = s.owl ? 0.24 : s.penguin ? 0.2 : s.monkeyFace ? 0.1 : s.patch || s.eyePatch || s.facePatch ? 0.07 : 0;
  return { g, parts };
}
