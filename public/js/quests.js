// Các loại câu hỏi/nhiệm vụ dùng chung cho mọi thế giới (dữ liệu nằm trong worlds.json)
import { $, $$, tw, rnd, shuffle, sleep, sentence, sentencePlain, CHEERS, OOPS } from './ui.js';
import { sfx, speak, canListen, listenFor } from './audio.js';

/* Mỗi câu hỏi nhận (stage, ctx, ...) và trả Promise<số lỗi>. 0 lỗi = làm đúng ngay lần đầu.
   ctx = { world, hud, rec }  — rec.ok(word)/rec.bad(word) ghi lại từ đúng/sai để ôn tập. */

const react = (ctx, ok) => {
  ctx.hud.say(ok ? rnd(CHEERS) : rnd(OOPS), ok ? 'cheer' : 'oops');
  ok ? sfx.good() : sfx.bad();
};
const wobble = el => { el.classList.remove('bad'); void el.offsetWidth; el.classList.add('bad'); };

/* ---------- Làm quen từ mới (flashcards) ---------- */
export async function qLearn(stage, ctx) {
  const words = ctx.world.words;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    await new Promise(next => {
      stage.innerHTML = `
        <div class="hint">${i + 1} / ${words.length}</div>
        <div class="flash"><div class="big">${tw(w.img)}</div><div class="w">${w.en}</div><div class="v">${w.vi}</div>
          <div class="ex">${sentence(ctx.world, w)}</div></div>
        <div class="row">
          <button class="say" id="s1">${tw('1f50a')}</button>
          <button class="btn green" id="nx">${i < words.length - 1 ? 'Tiếp ▶' : 'Xong rồi! 🎉'}</button>
        </div>`;
      const say = () => speak(w.en);
      $('#s1', stage).onclick = say;
      $('.big', stage).onclick = say;
      $('#nx', stage).onclick = () => { sfx.tap(); next(); };
      ctx.hud.say(`${w.en}! — ${w.vi}`);
      setTimeout(say, 250);
    });
    ctx.rec.ok(w.en);
  }
  return 0;
}

/* ---------- Nghe & tìm ---------- */
export function qFind(stage, ctx, w) {
  return new Promise(resolve => {
    const pool = shuffle([w, ...shuffle(ctx.world.words.filter(x => x !== w)).slice(0, 5)]);
    let miss = 0, locked = false;
    stage.innerHTML = `
      <div class="row"><button class="say" id="s1">${tw('1f50a')}</button><div class="hint" id="ht">Nghe và chạm vào bạn đúng nhé!</div></div>
      <div class="scene">${pool.map((p, i) => `<button class="item" data-en="${p.en}" style="--d:${(Math.random() * 2).toFixed(1)}s;--r:${(Math.random() * 6 - 3).toFixed(1)}deg">${tw(p.img)}</button>`).join('')}</div>`;
    const say = () => speak(`Find the ${w.en}!`);
    $('#s1', stage).onclick = say;
    ctx.hud.say(`Find the ${w.en}!`);
    setTimeout(say, 300);
    $$('.item', stage).forEach(b => b.onclick = async () => {
      if (locked) return;
      if (b.dataset.en === w.en) {
        locked = true; b.classList.add('good'); react(ctx, true); speak(w.en);
        miss ? ctx.rec.bad(w.en) : ctx.rec.ok(w.en);
        await sleep(1200); resolve(miss);
      } else {
        miss++; wobble(b); react(ctx, false);
        if (miss >= 2) $('#ht', stage).textContent = `Tìm: ${w.en} (${w.vi})`;
      }
    });
  });
}

/* ---------- Điền vào câu ---------- */
export function qSentence(stage, ctx, w) {
  return new Promise(resolve => {
    const opts = shuffle([w, ...shuffle(ctx.world.words.filter(x => x !== w)).slice(0, 2)]);
    let miss = 0, locked = false;
    stage.innerHTML = `
      <div class="flash" style="padding:10px 28px"><div class="big" style="font-size:96px">${tw(w.img)}</div></div>
      <div class="sent" id="sent">${sentence(ctx.world, w, true)}</div>
      <div class="row"><button class="say" id="s1">${tw('1f50a')}</button></div>
      <div class="opts">${opts.map(o => `<button class="opt" data-en="${o.en}">${o.en}</button>`).join('')}</div>`;
    ctx.hud.say('Chọn từ đúng để điền vào chỗ trống nhé!');
    $('#s1', stage).onclick = () => speak(w.en);
    $$('.opt', stage).forEach(b => b.onclick = async () => {
      if (locked) return;
      if (b.dataset.en === w.en) {
        locked = true; b.classList.add('good'); react(ctx, true);
        $('#sent', stage).innerHTML = sentence(ctx.world, w);
        speak(sentencePlain(ctx.world, w), .85);
        miss ? ctx.rec.bad(w.en) : ctx.rec.ok(w.en);
        await sleep(2000); resolve(miss);
      } else { miss++; wobble(b); react(ctx, false); }
    });
  });
}

/* ---------- Xếp chữ ---------- */
export function qSpell(stage, ctx, w) {
  return new Promise(resolve => {
    const word = w.en.replace(/ /g, '');
    let L = shuffle(word.split(''));
    if (word.length > 2 && L.join('') === word) L = L.reverse();
    let typed = 0, miss = 0, locked = false;
    stage.innerHTML = `
      <div class="flash" style="padding:10px 28px"><div class="big" style="font-size:90px">${tw(w.img)}</div><div class="v">${w.vi}</div></div>
      <div class="row"><button class="say" id="s1">${tw('1f50a')}</button></div>
      <div class="slots">${word.split('').map(() => '<div class="slot"></div>').join('')}</div>
      <div class="letters">${L.map(c => `<button class="letter" data-c="${c}">${c}</button>`).join('')}</div>`;
    ctx.hud.say('Xếp các chữ cái thành từ đúng nhé!');
    $('#s1', stage).onclick = () => speak(w.en);
    setTimeout(() => speak(w.en), 250);
    const slots = $$('.slot', stage);
    $$('.letter', stage).forEach(b => b.onclick = async () => {
      if (locked || b.classList.contains('used')) return;
      $$('.hintme', stage).forEach(x => x.classList.remove('hintme'));
      if (b.dataset.c === word[typed]) {
        sfx.letter(typed); b.classList.add('used'); slots[typed].textContent = b.dataset.c; typed++;
        if (typed === word.length) {
          locked = true; react(ctx, true); speak(w.en);
          miss ? ctx.rec.bad(w.en) : ctx.rec.ok(w.en);
          await sleep(1400); resolve(miss);
        }
      } else {
        miss++; react(ctx, false); wobble(b);
        if (miss >= 2) { const h = $$('.letter', stage).find(x => !x.classList.contains('used') && x.dataset.c === word[typed]); h && h.classList.add('hintme'); }
      }
    });
  });
}

/* ---------- Luyện nói ---------- */
export function qSpeak(stage, ctx, w) {
  return new Promise(resolve => {
    let tries = 0, busy = false, fallback = !canListen;
    const draw = (msg = '') => {
      stage.innerHTML = `
        <div class="flash" style="padding:10px 28px"><div class="big" style="font-size:100px">${tw(w.img)}</div><div class="w">${w.en}</div><div class="v">${w.vi}</div></div>
        <div class="row"><button class="say" id="s1">${tw('1f50a')}</button>
          ${fallback ? `<button class="btn green" id="self">Mình đã đọc to rồi ✔</button>` : `<button class="mic" id="mic">${tw('1f3a4')}</button>`}</div>
        <div class="hint" id="msg">${msg || (fallback ? 'Nghe mẫu rồi đọc to theo nhé!' : 'Bấm micro rồi nói to từ này nhé!')}</div>`;
      $('#s1', stage).onclick = () => speak(w.en);
      if (fallback) $('#self', stage).onclick = () => finish(0);
      else $('#mic', stage).onclick = listen;
    };
    const finish = async miss => {
      react(ctx, true); speak(w.en);
      miss ? ctx.rec.bad(w.en) : ctx.rec.ok(w.en);
      await sleep(1300); resolve(miss);
    };
    const listen = async () => {
      if (busy) return; busy = true;
      const mic = $('#mic', stage); mic.classList.add('on'); $('#msg', stage).textContent = 'Mình đang nghe đây... 👂';
      const r = await listenFor(w.en);
      busy = false;
      if (r.error) { // micro bị chặn/không dùng được -> chuyển sang chế độ tự xác nhận để bé vẫn chơi tiếp được
        fallback = true; draw(r.error === 'not-allowed' ? 'Chưa cho dùng micro. Bé nghe mẫu rồi đọc to nhé!' : 'Không nghe được. Bé đọc to rồi bấm nút nhé!');
        return;
      }
      if (r.ok) return finish(tries);
      tries++;
      react(ctx, false);
      if (tries >= 3) { draw('Không sao, mình cùng đọc: ' + w.en); await sleep(1800); ctx.rec.bad(w.en); resolve(tries); return; }
      draw(r.heard ? `Mình nghe là "${r.heard}". Thử lại nhé!` : 'Chưa nghe rõ. Thử lại nhé!');
    };
    draw();
    ctx.hud.say(`Say: ${w.en}`);
    setTimeout(() => speak(w.en), 250);
  });
}

/* ---------- Nối từ với hình ---------- */
export function qMatch(stage, ctx, words) {
  return new Promise(resolve => {
    const pics = shuffle(words), txts = shuffle(words);
    let sel = null, miss = 0, left = words.length, busy = false;
    stage.innerHTML = `<div class="hint">Chạm một hình, rồi chạm từ giống nó!</div>
      <div class="pairs">${pics.map((p, i) => `<div style="display:contents"><button data-k="p${i}" data-en="${p.en}">${tw(p.img)}</button><button class="txt" data-k="t${i}" data-en="${txts[i].en}">${txts[i].en}</button></div>`).join('')}</div>`;
    ctx.hud.say('Nối hình với từ đúng nhé!');
    const all = $$('.pairs button', stage);
    all.forEach(b => b.onclick = async () => {
      if (busy || b.classList.contains('done')) return;
      sfx.tap();
      const isPic = b.dataset.k[0] === 'p';
      if (!isPic) speak(b.dataset.en);
      if (!sel || (sel.dataset.k[0] === b.dataset.k[0])) { sel && sel.classList.remove('sel'); sel = b; b.classList.add('sel'); return; }
      busy = true;
      if (sel.dataset.en === b.dataset.en) {
        sel.classList.replace('sel', 'done'); b.classList.add('done'); react(ctx, true); speak(b.dataset.en);
        ctx.rec.ok(b.dataset.en); left--; sel = null;
        if (!left) { await sleep(1000); return resolve(miss > 1 ? miss : 0); }
      } else {
        miss++; ctx.rec.bad(sel.dataset.en); ctx.rec.bad(b.dataset.en);
        const a = sel; wobble(a); wobble(b); react(ctx, false); await sleep(450);
        a.classList.remove('sel', 'bad'); b.classList.remove('bad'); sel = null;
      }
      busy = false;
    });
  });
}

/* ---------- Hội thoại ---------- */
export function qDialogue(stage, ctx, dlg) {
  return new Promise(async resolve => {
    let miss = 0;
    stage.innerHTML = `<div class="dlg" id="dlg"></div><div class="dchoices" id="dch"></div>`;
    const log = $('#dlg', stage), ch = $('#dch', stage);
    const face = tw(ctx.world.guide.img);
    for (let i = 0; i < dlg.turns.length; i++) {
      const t = dlg.turns[i];
      const row = document.createElement('div');
      row.className = 'dmsg npc';
      row.innerHTML = `<span class="dface">${face}</span><div class="dbub"><span class="dtext">${t.npc}</span>
        <button class="say sm" aria-label="Nghe">${tw('1f50a')}</button>
        <button class="dhint" aria-label="Gợi ý">${tw('1f4a1')}</button><small class="dvi" hidden>${t.vi}</small></div>`;
      log.appendChild(row); row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      const say = () => speak(t.npc, .85);
      $('.say', row).onclick = say;
      $('.dhint', row).onclick = () => { $('.dvi', row).hidden = false; };
      ctx.hud.say(i === 0 ? 'Trả lời bạn nhé! Chọn câu đúng.' : 'Chọn câu trả lời đúng nhé!');
      setTimeout(say, 250);
      let turnMiss = 0;
      const opts = shuffle(t.choices.map((c, k) => ({ c, ok: k === 0 })));
      ch.innerHTML = opts.map((o, k) => `<button class="dopt" data-k="${k}">${o.c}</button>`).join('');
      await new Promise(next => {
        let locked = false;
        $$('.dopt', ch).forEach(b => b.onclick = async () => {
          if (locked) return;
          const o = opts[+b.dataset.k];
          if (!o.ok) {
            miss++; turnMiss++; wobble(b); react(ctx, false);
            $('.dvi', row).hidden = false;
            if (turnMiss >= 2) { const h = $$('.dopt', ch).find(x => opts[+x.dataset.k].ok); h && h.classList.add('hintme'); }
            return;
          }
          locked = true; b.classList.add('good'); react(ctx, true); speak(o.c, .85);
          const me = document.createElement('div');
          me.className = 'dmsg me'; me.innerHTML = `<div class="dbub">${o.c}</div>`;
          log.appendChild(me); me.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          await sleep(1500); next();
        });
      });
    }
    ch.innerHTML = '';
    for (const w of dlg.words) miss ? ctx.rec.bad(w) : ctx.rec.ok(w);
    await sleep(300); resolve(miss);
  });
}

/* ---------- Bộ chạy nhiệm vụ ---------- */
const POOL = { find: qFind, sentence: qSentence, spell: qSpell, speak: qSpeak, dialogue: qDialogue };

function pickWords(world, n) {
  const out = [];
  while (out.length < n) out.push(...shuffle(world.words));
  return out.slice(0, n);
}

export function buildSequence(world, quest) {
  const n = quest.count || 6;
  if (quest.type === 'boss') {
    const kinds = ['find', 'sentence', 'spell', 'find', 'sentence', 'find', 'spell', 'sentence'];
    return pickWords(world, n).map((w, i) => ({ kind: kinds[i % kinds.length], w }));
  }
  if (quest.type === 'dialogue') {
    if (!world.dialogues || world.dialogues.length < n) throw new Error(`Thiếu hội thoại cho thế giới ${world.id}`);
    return shuffle(world.dialogues).slice(0, n).map(w => ({ kind: 'dialogue', w }));
  }
  if (quest.type === 'match') return [{ kind: 'match', words: shuffle(world.words).slice(0, n) }];
  return pickWords(world, n).map(w => ({ kind: quest.type, w }));
}

export const starsFor = ratio => ratio >= .9 ? 3 : ratio >= .6 ? 2 : 1;

// Trả về { stars, correct:[], missed:[], passed }
export async function playQuest(world, quest, stage, hud) {
  const ok = new Set(), bad = new Set();
  const rec = { ok: w => { if (!bad.has(w)) ok.add(w); }, bad: w => { ok.delete(w); bad.add(w); } };
  const ctx = { world, hud, rec };

  if (quest.type === 'learn') {
    await qLearn(stage, ctx);
    return { stars: 3, correct: [...ok], missed: [], passed: true };
  }
  const seq = buildSequence(world, quest);
  let first = 0;
  for (let i = 0; i < seq.length; i++) {
    hud.progress(i / seq.length);
    const s = seq[i];
    const miss = s.kind === 'match' ? await qMatch(stage, ctx, s.words) : await POOL[s.kind](stage, ctx, s.w);
    if (miss === 0) first++;
    hud.step && hud.step(i, miss === 0, seq.length);
  }
  hud.progress(1);
  const stars = starsFor(first / seq.length);
  return { stars, correct: [...ok], missed: [...bad], passed: quest.type === 'boss' ? stars >= 2 : true };
}
