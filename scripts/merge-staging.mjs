// Gộp staging/<khối>/{worlds,dialogues}.json vào public/data, kèm kiểm tra chặt.
// Dùng: node scripts/merge-staging.mjs [--write]   (không có --write thì chỉ kiểm tra và in báo cáo)
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const write = process.argv.includes('--write');
const wPath = path.join(root, 'public/data/worlds.json'), dPath = path.join(root, 'public/data/dialogues.json');
const W = JSON.parse(fs.readFileSync(wPath, 'utf8')), D = JSON.parse(fs.readFileSync(dPath, 'utf8'));
const stage = path.join(root, 'staging');
if (!fs.existsSync(stage)) { console.log('Không có thư mục staging/ để gộp.'); process.exit(0); }
const ids = new Set(W.worlds.map(w => w.id));
const problems = [], added = [];

const art = w => w.art ?? (/^[aeiou]/i.test(w.en) ? 'an' : 'a');
const sent = (world, w) => world.sentence.replace('{art}', art(w)).replace('{w}', w.en).replace(/ {2,}/g, ' ').trim();
const hex = /^#[0-9a-f]{6}$/i;

for (const dir of fs.readdirSync(stage).sort()) {
  const f = path.join(stage, dir, 'worlds.json'), g = path.join(stage, dir, 'dialogues.json');
  if (!fs.existsSync(f) || !fs.existsSync(g)) { problems.push(`${dir}: thiếu worlds.json hoặc dialogues.json`); continue; }
  let ws, ds;
  try { ws = JSON.parse(fs.readFileSync(f, 'utf8')); ds = JSON.parse(fs.readFileSync(g, 'utf8')); }
  catch (e) { problems.push(`${dir}: JSON hỏng (${e.message})`); continue; }
  for (const w of ws) {
    const P = m => problems.push(`${dir}/${w.id}: ${m}`);
    if (ids.has(w.id)) { P('id trùng'); continue; }
    for (const k of ['id', 'name', 'vi', 'gs', 'intro', 'introVi', 'sentence', 'sentenceVi']) if (!w[k]) P('thiếu ' + k);
    if (!w.guide?.name || !w.guide?.img) P('thiếu guide'); if (!w.boss?.name || !w.boss?.img) P('thiếu boss');
    if (!Array.isArray(w.decor) || w.decor.length < 3) P('decor < 3');
    if (!Number.isInteger(w.grade) || w.grade < 0 || w.grade > 9 || [1, 2].includes(w.grade)) P('grade không hợp lệ (0 = Khám phá, hoặc 3–9)');
    if (w.theme !== 'custom' || !Array.isArray(w.colors) || w.colors.length !== 2 || !w.colors.every(c => hex.test(c))) P('theme/colors không hợp lệ');
    if (!Array.isArray(w.words) || w.words.length < 10 || w.words.length > 14) P('số từ ngoài 10–14: ' + w.words?.length);
    const seen = new Set();
    for (const x of w.words || []) {
      if (!x.en || !x.vi || !x.img) P('từ thiếu trường: ' + JSON.stringify(x));
      if (x.en !== x.en.toLowerCase()) P('từ không viết thường: ' + x.en);
      if (x.en.replace(/ /g, '').length > 12) P('từ quá dài: ' + x.en);
      if (seen.has(x.en)) P('từ lặp trong thế giới: ' + x.en); seen.add(x.en);
    }
    const dl = ds[w.id];
    if (!Array.isArray(dl) || dl.length < 3) P('thiếu hội thoại (cần ≥3 đoạn)');
    else dl.forEach((e, i) => {
      if (!e.turns?.length) P(`hội thoại ${i} không có turns`);
      (e.words || []).forEach(x => { if (!seen.has(x)) P(`hội thoại ${i}: từ "${x}" không thuộc thế giới`); });
      (e.turns || []).forEach((t, j) => { if (!t.npc || !t.vi || t.choices?.length !== 3) P(`hội thoại ${i} lượt ${j}: cần npc, vi, đúng 3 choices`); });
    });
    ids.add(w.id); added.push({ w, d: dl });
  }
}

// báo cáo
const byGrade = {};
for (const { w } of added) (byGrade[w.grade] ||= []).push(w);
for (const g of Object.keys(byGrade).sort((a, b) => a - b)) {
  console.log(`\n=== LỚP ${g} ===`);
  for (const w of byGrade[g]) {
    console.log(`• ${w.id} – ${w.name} / ${w.vi}  [${w.words.length} từ]  ${w.gs}`);
    console.log('   câu mẫu:', w.words.slice(0, 4).map(x => sent(w, x)).join(' | '));
  }
}
const all = new Map();
for (const w of [...W.worlds, ...added.map(a => a.w)]) for (const x of w.words) (all.get(x.en) || all.set(x.en, []).get(x.en)).push(w.id);
const dups = [...all].filter(([, v]) => v.length > 1);
console.log(`\nThế giới mới: ${added.length} | tổng sau gộp: ${W.worlds.length + added.length} | từ duy nhất: ${all.size} | từ trùng giữa thế giới: ${dups.length}`);
if (dups.length) console.log('Trùng:', dups.map(([k, v]) => `${k}(${v.join('+')})`).join(', '));
if (problems.length) console.log('\nVẤN ĐỀ:\n - ' + problems.join('\n - '));

if (write) {
  if (problems.length) { console.log('\nKHÔNG ghi vì còn vấn đề.'); process.exit(1); }
  added.sort((a, b) => a.w.grade - b.w.grade);
  for (const { w, d } of added) { W.worlds.push(w); D[w.id] = d; }
  fs.writeFileSync(wPath, JSON.stringify(W, null, 2) + '\n');
  fs.writeFileSync(dPath, JSON.stringify(D, null, 2) + '\n');
  console.log('\nĐã ghi worlds.json và dialogues.json.');
}
