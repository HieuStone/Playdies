// Bộ dụng cụ dựng hình 3D: vật liệu hoạt hình (toon) + viền, các khối cơ bản, đặt hình lên bề mặt ellipsoid.
export function makeKit(T) {
  // dải sáng 4 bậc, mềm: bóng nhẹ chứ không gắt
  const grad = new T.DataTexture(new Uint8Array([120, 175, 225, 255]), 4, 1, T.RedFormat);
  grad.minFilter = grad.magFilter = T.NearestFilter; grad.needsUpdate = true;

  const mats = new Map(), olMats = new Map(), geos = [];
  const M = c => { let m = mats.get(c); if (!m) { m = new T.MeshToonMaterial({ color: c, gradientMap: grad }); mats.set(c, m); } return m; };
  const ML = (c, o = {}) => { const m = new T.MeshStandardMaterial({ color: c, roughness: 0.25, metalness: 0.15, ...o }); mats.set(Symbol(), m); return m; }; // bóng, trong suốt...
  const GLOW = (c, k = 0.5) => ML(c, { emissive: c, emissiveIntensity: k, roughness: 0.4, metalness: 0 });
  const dark = c => { const o = new T.Color(c), h = {}; o.getHSL(h); if (h.l > 0.8) return o.setHex(0x9a93a6); return o.setHSL(h.h, h.s * 0.6, Math.max(0.08, h.l * 0.4)); };
  const olMat = c => { let m = olMats.get(c); if (!m) { m = new T.MeshBasicMaterial({ color: dark(c), side: T.BackSide }); olMats.set(c, m); } return m; };

  const geo = g => { geos.push(g); return g; };
  const mesh = (g, c, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo(g), typeof c === 'number' ? M(c) : c); m.position.set(x, y, z); if (typeof c === 'number') m.userData.col = c; return m; };
  const sph = (r, c, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const m = mesh(new T.SphereGeometry(r, 32, 24), c, x, y, z); m.scale.set(sx, sy, sz); return m; };
  const cyl = (rt, rb, h, c, x = 0, y = 0, z = 0, seg = 32) => mesh(new T.CylinderGeometry(rt, rb, h, seg), c, x, y, z);
  const box = (w, h, d, c, x = 0, y = 0, z = 0, r = 0.02) => mesh(r ? roundedBox(T, w, h, d, r) : new T.BoxGeometry(w, h, d), c, x, y, z);
  const cone = (r, h, c, x = 0, y = 0, z = 0) => mesh(new T.ConeGeometry(r, h, 28), c, x, y, z);
  const tor = (r, t, c, x = 0, y = 0, z = 0, arc = Math.PI * 2) => mesh(new T.TorusGeometry(r, t, 14, 48, arc), c, x, y, z);
  const cap = (r, len, c, x = 0, y = 0, z = 0) => mesh(new T.CapsuleGeometry(r, len, 8, 20), c, x, y, z);
  const grp = (...k) => { const g = new T.Group(); k.forEach(o => o && g.add(o)); return g; };
  const noOl = m => { m.userData.no = true; return m; };
  const V = (x, y, z) => new T.Vector3(x, y, z);

  // đặt m lên mặt ellipsoid bán kính R theo hướng d, trục z của m trùng pháp tuyến
  const place = (m, R, d, off = 0) => {
    const v = V(...d).normalize(), n = V(v.x / R[0], v.y / R[1], v.z / R[2]).normalize();
    m.position.set(v.x * R[0], v.y * R[1], v.z * R[2]).addScaledVector(n, off);
    m.quaternion.setFromUnitVectors(V(0, 0, 1), n); return m;
  };
  // chuỗi cầu nhỏ dần theo đường cong (đuôi dài)
  const chain = (pts, r0, r1, c, n = 14) => {
    const curve = new T.CatmullRomCurve3(pts.map(p => V(...p))), g = grp();
    for (let i = 0; i < n; i++) { const t = i / (n - 1), p = curve.getPoint(t); g.add(sph(r0 + (r1 - r0) * t, c, p.x, p.y, p.z)); }
    return g;
  };
  // thêm viền đen mảnh quanh mọi khối (vỏ lộn ngược)
  const outline = (root, t = 0.026) => {
    const list = [];
    root.traverse(o => { if (o.isMesh && !o.userData.no && !o.userData.ol && o.material.side !== T.BackSide && !o.material.transparent && o.geometry.type !== 'CircleGeometry') list.push(o); });
    for (const o of list) {
      o.geometry.computeBoundingSphere();
      const r = o.geometry.boundingSphere.radius, sc = o.getWorldScale(V(0, 0, 0)), s = (sc.x + sc.y + sc.z) / 3;
      const rw = r * s; if (rw < 0.045) continue;
      const k = 1 + Math.min(t, rw * 0.35) / (r * Math.max(0.0001, s));
      const ol = new T.Mesh(o.geometry, olMat(o.userData.col ?? o.material.color.getHex()));
      ol.scale.setScalar(k); ol.userData.ol = true; ol.raycast = () => {}; o.add(ol);
    }
  };
  const dispose = () => { geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); olMats.forEach(m => m.dispose()); grad.dispose(); };
  return { T, M, ML, GLOW, mesh, sph, cyl, box, cone, tor, cap, grp, noOl, V, place, chain, outline, geo, dispose };
}

function roundedBox(T, w, h, d, r) {
  // hộp bo góc: dùng ExtrudeGeometry của hình chữ nhật bo + bevel
  const s = new T.Shape(), x = -w / 2, y = -h / 2, rr = Math.min(r, w / 2, h / 2);
  s.moveTo(x + rr, y); s.lineTo(x + w - rr, y); s.quadraticCurveTo(x + w, y, x + w, y + rr); s.lineTo(x + w, y + h - rr);
  s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h); s.lineTo(x + rr, y + h); s.quadraticCurveTo(x, y + h, x, y + h - rr);
  s.lineTo(x, y + rr); s.quadraticCurveTo(x, y, x + rr, y);
  const bev = Math.min(rr * 0.8, d / 3);
  const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, d - 2 * bev), bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.6, bevelSegments: 3, curveSegments: 6 });
  g.translate(0, 0, -(d - 2 * bev) / 2); return g;
}
