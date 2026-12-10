// Áp dụng các đề xuất sửa nội dung trong docs/review/part*.json lên public/data/{worlds,dialogues}.json.
// Dùng: node scripts/apply-review.mjs [--write] [--min=high|medium|low]
// Mỗi mục chỉ được áp dụng khi giá trị hiện tại tại `path` KHỚP CHÍNH XÁC `old`; mục "new": null chỉ được liệt kê.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const write = process.argv.includes('--write');
const minArg = (process.argv.find(a => a.startsWith('--min=')) || '--min=low').slice(6);
const rank = { high: 3, medium: 2, low: 1 };
const files = {
  worlds: path.join(root, 'public/data/worlds.json'),
  dialogues: path.join(root, 'public/data/dialogues.json'),
};
const data = { worlds: JSON.parse(fs.readFileSync(files.worlds, 'utf8')), dialogues: JSON.parse(fs.readFileSync(files.dialogues, 'utf8')) };
const dir = path.join(root, 'docs/review');
const patches = fs.readdirSync(dir).filter(f => /^part\d+\.json$/.test(f)).sort()
  .flatMap(f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).map(p => ({ ...p, _from: f })));

const root_of = p => p.file === 'worlds' ? data.worlds.worlds.find(w => w.id === p.world) : data.dialogues[p.world];
const stat = { applied: 0, skipped: 0, manual: 0, stale: 0 };
const manual = [], stale = [];

for (const p of patches) {
  if ((rank[p.severity] || 1) < rank[minArg]) { stat.skipped++; continue; }
  if (p.new === null || p.new === undefined) { stat.manual++; manual.push(p); continue; }
  let node = root_of(p);
  if (!node) { stat.stale++; stale.push({ ...p, why: 'không tìm thấy thế giới' }); continue; }
  const keys = p.path.map(String);
  for (const k of keys.slice(0, -1)) node = node?.[k];
  const last = keys[keys.length - 1];
  if (node == null || JSON.stringify(node[last]) !== JSON.stringify(p.old)) {
    stat.stale++; stale.push({ ...p, why: 'giá trị hiện tại không khớp old', now: node?.[last] }); continue;
  }
  node[last] = p.new; stat.applied++;
}

console.log(`đề xuất: ${patches.length} | áp dụng: ${stat.applied} | cần xử lý tay: ${stat.manual} | không khớp: ${stat.stale} | bỏ qua (dưới mức ${minArg}): ${stat.skipped}`);
if (stale.length) { console.log('\nKHÔNG KHỚP:'); stale.forEach(s => console.log(` - [${s._from}] ${s.world} ${JSON.stringify(s.path)}: ${s.why}`)); }
if (manual.length) {
  console.log('\nCẦN XỬ LÝ TAY (new = null):');
  manual.forEach(m => console.log(` - [${m.severity}] ${m.world} ${m.file} ${JSON.stringify(m.path)} (hiện: ${JSON.stringify(m.old)}): ${m.reason}`));
}
if (write) {
  fs.writeFileSync(files.worlds, JSON.stringify(data.worlds, null, 2) + '\n');
  fs.writeFileSync(files.dialogues, JSON.stringify(data.dialogues, null, 2) + '\n');
  console.log('\nĐã ghi worlds.json và dialogues.json.');
} else console.log('\n(chạy thử, chưa ghi — thêm --write để áp dụng)');
