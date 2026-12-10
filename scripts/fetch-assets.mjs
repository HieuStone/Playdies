// Tải hình SVG từ Twemoji (CC-BY 4.0) về public/img/tw, dựa trên mã trong worlds.json + danh sách UI.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'public/img/tw');
const BASE = 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/';
fs.mkdirSync(out, { recursive: true });

const data = JSON.parse(fs.readFileSync(path.join(root, 'public/data/worlds.json'), 'utf8'));
const codes = new Set([
  // avatar nhân vật bé chọn
  '1f43b', '1f43c', '1f98a', '1f438', '1f42f', '1f428',
  // UI chung
  '2b50', '1f512', '1f511', '1f50a', '2705', '274c', '1f6aa', '1f5fa', '1f4d2', '1f451',
  '2601', '2600', '1f3a4', '1f389', '1f3c5', '2728', '1f4a5', '1f3e0', '1f44b', '1f381', '1f4a1',
]);
for (const q of data.questTemplate) codes.add(q.icon);
// cửa hàng/đồ trang trí
const shop = JSON.parse(fs.readFileSync(path.join(root, 'public/data/shop.json'), 'utf8'));
codes.add(shop.currency.icon);
shop.slots.forEach(x => codes.add(x.icon));
shop.items.forEach(x => codes.add(x.img));
for (const w of data.worlds) {
  codes.add(w.guide.img); codes.add(w.boss.img);
  w.decor.forEach(c => codes.add(c));
  w.words.forEach(x => codes.add(x.img));
}

let ok = 0, fail = [];
for (const c of codes) {
  const f = path.join(out, c + '.svg');
  if (fs.existsSync(f)) { ok++; continue; }
  const r = await fetch(BASE + c + '.svg');
  if (!r.ok) { fail.push(c); continue; }
  fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  ok++;
}
console.log(`OK ${ok}/${codes.size}`, fail.length ? 'THIẾU: ' + fail.join(', ') : '');
