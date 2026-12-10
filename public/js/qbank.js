// Ngân hàng câu hỏi cho các chế độ chơi (trượt patin, chạy đua).
// Module THUẦN (không đụng DOM) để dùng chung cho trình duyệt và server (server giữ đáp án khi chơi nhiều người).
//
// Câu hỏi: { kind, prompt, vi, img?, say?, choices: [{t?, img?}], a: chỉ số đáp án đúng, words: [từ liên quan] }
// Nguồn: từ vựng + mẫu câu của thế giới (worlds.json) và các đoạn hội thoại (dialogues.json) -> đúng chủ đề, đúng trình độ.

const shuffle = (a, rng = Math.random) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const art = w => w.art ?? (/^[aeiou]/i.test(w.en) ? 'an' : 'a');
const plain = (world, w, blank) => world.sentence.replace('{art}', art(w)).replace('{w}', blank ? '_____' : w.en).replace(/ {2,}/g, ' ');

// Trộn các lựa chọn, giữ lại vị trí đúng. correct = lựa chọn đúng, wrong = các lựa chọn sai
function pack(base, correct, wrong, rng) {
  const all = shuffle([{ c: true, v: correct }, ...wrong.map(v => ({ c: false, v }))], rng);
  return { ...base, choices: all.map(x => x.v), a: all.findIndex(x => x.c) };
}

// Các từ gây nhiễu: ưu tiên cùng thế giới, thiếu thì lấy thêm từ các thế giới khác cùng chủ đề đã chọn
function distractors(w, pool, n, rng) {
  const seen = new Set([w.en]);
  const out = [];
  for (const x of shuffle(pool, rng)) { if (!seen.has(x.en)) { seen.add(x.en); out.push(x); if (out.length === n) break; } }
  return out;
}

// Từ gây nhiễu cho câu điền từ: cùng mạo từ a/an để không lộ đáp án
function fillWrong(w, pool, rng) {
  const same = pool.filter(x => art(x) === art(w));
  const pick = distractors(w, same, 2, rng);
  return pick.length === 2 ? pick : distractors(w, pool, 2, rng);
}

function candidates(world, dialogues, extraPool, rng) {
  const own = world.words, pool = own.length >= 4 ? own : [...own, ...extraPool];
  const list = [];
  for (const w of own) {
    const d3 = () => distractors(w, pool, 3, rng);
    list.push(() => pack({ kind: 'pic', prompt: 'What is this?', vi: 'Đây là gì?', img: w.img, say: w.en, words: [w.en] },
      { t: w.en }, d3().map(x => ({ t: x.en })), rng));
    list.push(() => pack({ kind: 'vi', prompt: w.vi, vi: 'Chọn từ tiếng Anh đúng', say: w.en, words: [w.en] },
      { t: w.en }, d3().map(x => ({ t: x.en })), rng));
    list.push(() => pack({ kind: 'find', prompt: `Find the ${w.en}!`, vi: `Chọn hình: ${w.vi}`, say: `Find the ${w.en}!`, words: [w.en] },
      { img: w.img }, d3().slice(0, 2).map(x => ({ img: x.img })), rng));
    if (world.sentence) list.push(() => pack({ kind: 'fill', prompt: plain(world, w, true), vi: 'Điền từ vào chỗ trống', img: w.img, say: plain(world, w, false), words: [w.en] },
      { t: w.en }, fillWrong(w, pool, rng).map(x => ({ t: x.en })), rng));
  }
  for (const dlg of dialogues || []) {
    for (const t of dlg.turns || []) {
      if (!t.npc || !Array.isArray(t.choices) || t.choices.length < 2) continue;
      list.push(() => pack({ kind: 'talk', prompt: t.npc, vi: t.vi, say: t.npc, words: dlg.words || [] },
        { t: t.choices[0] }, t.choices.slice(1).map(t2 => ({ t: t2 })), rng)); // câu đầu tiên là câu đúng
    }
  }
  return list;
}

/**
 * Tạo `count` câu hỏi cho các thế giới `worlds` (mảng world), dùng dialogues[world.id] làm câu hội thoại.
 * Cố gắng không lặp cùng một loại hai lần liên tiếp và không lặp cùng một từ.
 */
export function buildQuestions(worlds, dialogues, count = 10, rng = Math.random) {
  const extra = worlds.flatMap(w => w.words);
  let bag = [];
  for (const w of worlds) bag.push(...candidates(w, dialogues?.[w.id], extra, rng).map(f => ({ f, id: w.id })));
  bag = shuffle(bag, rng);
  const out = [], usedWords = new Set();
  let guard = 0;
  while (out.length < count && guard++ < 2000) {
    if (!bag.length) { // hết kho: nạp lại để lặp
      for (const w of worlds) bag.push(...candidates(w, dialogues?.[w.id], extra, rng).map(f => ({ f, id: w.id })));
      bag = shuffle(bag, rng); usedWords.clear();
    }
    const i = bag.findIndex(b => { const q = b.f(); b.q = q; return q.kind !== out.at(-1)?.kind && !q.words.some(x => usedWords.has(x)); });
    const pick = i >= 0 ? bag.splice(i, 1)[0] : bag.shift();
    const q = pick.q || pick.f();
    q.words.forEach(x => usedWords.add(x));
    out.push(q);
  }
  return out;
}

// Bản gửi cho người chơi (không có đáp án)
export const publicQuestion = ({ a, ...q }) => q;
