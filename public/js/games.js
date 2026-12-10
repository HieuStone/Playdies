// Phần dùng chung của các chế độ chơi + chế độ "Trượt patin"
import { api } from './api.js';
import { $, $$, tw, shuffle, sleep, confetti, starsHtml, esc } from './ui.js';
import { sfx, speak } from './audio.js';
import { avatarHtml } from './avatar.js';
import { buildQuestions } from './qbank.js';
import { mountSkate3d } from './skate3d.js';

export const gradeName = g => g ? `Lớp ${g}` : 'Khám phá';
const worldGrade = w => w.grade || 0;

/* ---------- chọn chủ đề (dùng cho trượt patin và phòng đua) ---------- */
// value: id thế giới hoặc 'random'. Vẽ vào `el`, gọi onChange(value) khi chọn.
let pickGrade;
export function mountTopicPicker(el, worlds, { value, allowRandom = true, onChange }) {
  const grades = [...new Set(worlds.map(worldGrade))].sort((a, b) => (a || 99) - (b || 99));
  const cur = worlds.find(w => w.id === value);
  if (cur) pickGrade = worldGrade(cur);
  if (pickGrade === undefined || !grades.includes(pickGrade)) pickGrade = grades[0];
  const draw = () => {
    el.innerHTML = `
      ${allowRandom ? `<button class="gm-topic rnd ${value === 'random' ? 'on' : ''}" data-v="random">${tw('1f3b2')} <b>Ngẫu nhiên</b><small>Bất ngờ chủ đề nào!</small></button>` : ''}
      <div class="tabs gradetabs">${grades.map(g => `<button class="tab ${g === pickGrade ? 'on' : ''}" data-g="${g}">${gradeName(g)}</button>`).join('')}</div>
      <div class="gm-topics">${worlds.filter(w => worldGrade(w) === pickGrade).map(w =>
        `<button class="gm-topic ${w.id === value ? 'on' : ''}" data-v="${esc(w.id)}">${tw(w.guide.img)} <b>${esc(w.name)}</b><small>${esc(w.vi)}</small></button>`).join('')}</div>`;
    $$('.gm-topic', el).forEach(b => b.onclick = () => { sfx.tap(); value = b.dataset.v; onChange?.(value); draw(); });
    $$('.tab', el).forEach(b => b.onclick = () => { sfx.tap(); pickGrade = +b.dataset.g; draw(); });
  };
  draw();
}

/* ---------- vẽ một câu hỏi + các lựa chọn ----------
   onChoose(i) => Promise<boolean|null>: true = đúng, false = sai, null = bỏ qua (đang bị khóa...).
   Trả về { lock(ms) khóa các nút kèm đếm ngược, showHint() }. */
export function renderQuestion(el, q, onChoose) {
  const imgs = q.choices.some(c => c.img);
  el.innerHTML = `<div class="gm-q">
    <div class="gm-qhead">
      ${q.img && q.kind !== 'find' ? `<div class="gm-qimg">${tw(q.img)}</div>` : ''}
      <div class="gm-qtext ${q.kind}">${esc(q.prompt)}</div>
      ${q.say ? `<button class="say gm-say" aria-label="Nghe">${tw('1f50a')}</button>` : ''}
    </div>
    <div class="gm-qvi" hidden>${esc(q.vi || '')}</div>
    <div class="gm-opts ${imgs ? 'imgs' : ''}">${q.choices.map((c, i) =>
      `<button class="gm-opt" data-i="${i}">${c.img ? tw(c.img) : esc(c.t)}</button>`).join('')}</div>
    <div class="gm-lock" hidden></div></div>`;
  const opts = $$('.gm-opt', el), vi = $('.gm-qvi', el), lockEl = $('.gm-lock', el);
  let busy = false, timer = 0;
  const say = () => q.say && speak(q.say);
  if (q.say) { $('.gm-say', el).onclick = say; setTimeout(say, 250); }
  opts.forEach(b => b.onclick = async () => {
    if (busy || b.disabled) return;
    busy = true;
    const ok = await onChoose(+b.dataset.i);
    busy = false;
    if (ok === null) return;
    if (ok) { b.classList.add('good'); opts.forEach(x => x.disabled = true); }
    else { b.classList.remove('bad'); void b.offsetWidth; b.classList.add('bad'); b.disabled = true; vi.hidden = false; }
  });
  return {
    lock(ms) {
      clearInterval(timer);
      const end = Date.now() + ms;
      opts.forEach(b => { b.dataset.was = b.disabled ? 1 : ''; b.disabled = true; });
      lockEl.hidden = false;
      const tick = () => {
        const left = end - Date.now();
        if (left <= 0) { clearInterval(timer); lockEl.hidden = true; opts.forEach(b => { if (!b.classList.contains('bad') && !b.classList.contains('good')) b.disabled = false; }); return; }
        lockEl.textContent = `Vấp ngã rồi! Đứng dậy sau ${(left / 1000).toFixed(1)}s…`;
      };
      tick(); timer = setInterval(tick, 100);
    },
    done() { clearInterval(timer); },
  };
}

/* ---------- Trượt patin ---------- */
const OBSTACLES = [['bench', '1fa91'], ['cone', '1f6a7'], ['bin', '1f5d1'], ['rock', '1faa8'], ['crate', '1f4e6']]; // [kiểu 3D, hình 2D dự phòng];
const SK = { TOTAL: 10, SPEED: 330, STOP_GAP: 120, SKATER_X: .18 };

export function skateScreen(ctx) {
  const { S, screen, bar, onBack } = ctx;
  let topic = 'random';
  const el = screen(`
    ${bar(`<button class="btn blue sm" id="back">◀ Bản đồ</button>`)}
    <h1>${tw('1f6fc')} Trượt patin</h1>
    <div class="guide"><div class="face">${avatarHtml(S.user.avatar, S.inv.equipped)}</div>
      <div class="bubble">Bạn trượt patin trong công viên! Gặp chướng ngại vật thì trả lời đúng câu hỏi tiếng Anh để nhảy qua nhé. Chọn chủ đề nào!</div></div>
    <div class="panel gm-setup"><div id="tp"></div>
      <div class="row"><button class="btn green" id="go">Trượt thôi! ▶</button></div></div>`, 'sky', ['2601', '2600']);
  $('#back', el).onclick = onBack;
  mountTopicPicker($('#tp', el), S.data.worlds, { value: topic, onChange: v => topic = v });
  $('#go', el).onclick = () => { sfx.tap(); skatePlay(ctx, topic); };
}

function skatePlay(ctx, topic) {
  const { S, screen, bar } = ctx;
  const all = S.data.worlds;
  const worlds = topic === 'random' ? [all[Math.floor(Math.random() * all.length)]] : [all.find(w => w.id === topic)];
  const world = worlds[0];
  const questions = buildQuestions(worlds, world.dialogues ? { [world.id]: world.dialogues } : {}, SK.TOTAL);
  const el = screen(`
    ${bar(`<button class="btn blue sm" id="back">✖ Thoát</button>`, true)}
    <div class="gm-hud"><span class="gm-topicname">${tw(world.guide.img)} ${esc(world.name)}</span>
      <div class="gm-track"><i id="pr"></i><span>${tw('1f3c1')}</span></div><span class="gm-mist" id="mist">${tw('1f4a5')} 0</span></div>
    <div class="gm-scene" id="scene"><div class="gm-clouds">${tw('2601')}${tw('2601')}${tw('2601')}</div>
      <div class="gm-park">${['1f333', '1f332', '26f2', '1f333', '1f334', '1f3a0', '1f332', '1f333'].map(c => tw(c)).join('')}</div>
      <div class="gm-road" id="road"></div><div class="gm-obs" id="obs"></div>
      <div class="gm-skater" id="sk"><div class="gm-av">${avatarHtml(S.user.avatar, S.inv.equipped, { size: '96px' })}</div><div class="gm-skates">${tw('1f6fc')}</div></div></div>
    <div id="qw" class="gm-qwrap"></div>`, world, world.decor.slice(0, 3));
  const scene = $('#scene', el), road = $('#road', el), obs = $('#obs', el), sk = $('#sk', el), qw = $('#qw', el);
  let alive = true, raf = 0, last = 0, W = scene.clientWidth, idx = 0, mistakes = 0, waiting = false, answered = false, ob = null;
  const correct = [], missed = [];
  const spawn = kind => {
    const d = document.createElement('div');
    d.className = 'gm-ob' + (kind === 'finish' ? ' finish' : '');
    const [k3, icon] = OBSTACLES[Math.floor(Math.random() * OBSTACLES.length)];
    d.innerHTML = kind === 'finish' ? tw('1f3c1') : tw(icon);
    obs.appendChild(d);
    return { el: d, x: W + 40, kind, kind3: k3 };
  };
  const passed = []; // chướng ngại vật đã nhảy qua, còn đang trôi ra khỏi màn hình
  ob = spawn('q');
  let v3 = null; // cảnh 3D (nếu máy hỗ trợ WebGL); không được thì vẫn chơi bằng cảnh 2D
  mountSkate3d(scene, S.user.avatar, S.inv.equipped).then(v => { if (!alive) return v.dispose(); v3 = v; scene.classList.add('gm-3d'); }).catch(() => {});
  sk.classList.add('glide'); road.classList.add('moving');
  $('#back', el).onclick = () => { if (confirm('Thoát trò chơi này nhé? Kết quả sẽ không được lưu.')) { alive = false; v3?.dispose(); cancelAnimationFrame(raf); speechSynthesis.cancel(); skateScreen(ctx); } };

  const skaterRight = () => W * SK.SKATER_X + 60;
  const setProgress = () => { $('#pr', el).style.width = Math.min(100, idx / questions.length * 100) + '%'; };
  const mist = () => { $('#mist', el).innerHTML = `${tw('1f4a5')} ${mistakes}`; };

  function ask() {
    waiting = true; answered = false; road.classList.remove('moving'); sk.classList.remove('glide');
    ob.el.classList.add('hit'); sfx.bad(); v3?.brake();
    const q = questions[idx];
    let wrongHere = false;
    renderQuestion(qw, q, async i => {
      if (answered) return null;
      if (i === q.a) { if (!wrongHere) correct.push(...q.words); return await onRight(); }
      sk.classList.remove('stumble'); void sk.offsetWidth; sk.classList.add('stumble'); v3?.stumble();
      mistakes++; mist(); sfx.bad();
      if (!wrongHere) { wrongHere = true; missed.push(...q.words); }
      return false;
    });
    qw.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  async function onRight() {
    answered = true; sfx.good(); // vẫn giữ waiting=true tới khi đã đổi sang chướng ngại vật kế (tránh hỏi lại cùng vật cản)
    sk.classList.remove('jump'); void sk.offsetWidth; sk.classList.add('jump'); v3?.jump();
    await sleep(350);
    qw.innerHTML = '';
    passed.push(ob); ob.el.classList.remove('hit'); idx++; setProgress();
    ob = idx < questions.length ? spawn('q') : spawn('finish');
    waiting = false; sk.classList.add('glide'); road.classList.add('moving'); last = performance.now();
    setTimeout(() => sk.classList.remove('jump'), 500);
    return true;
  }

  function frame(t) {
    if (!alive) return;
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    W = scene.clientWidth;
    const dx = waiting ? 0 : SK.SPEED * dt * Math.max(.8, Math.min(1.4, W / 800));
    if (!waiting) {
      ob.x -= dx;
      for (const p of passed) p.x -= dx;
      if (ob.x <= skaterRight() + SK.STOP_GAP * (ob.kind === 'finish' ? -.5 : 1)) {
        if (ob.kind === 'finish') return finish();
        ask();
      }
    }
    ob.el.style.transform = `translateX(${ob.x}px)`;
    v3?.sync({ W, skaterPx: W * SK.SKATER_X + 48, speedPx: SK.SPEED * Math.max(.8, Math.min(1.4, W / 800)), moving: !waiting,
      list: [...passed, ob].map(o => ({ o, x: o.x, kind: o.kind3, finish: o.kind === 'finish', hit: o === ob && waiting })) });
    for (let i = passed.length - 1; i >= 0; i--) {
      const p = passed[i]; p.el.style.transform = `translateX(${p.x}px)`;
      if (p.x < -120) { p.el.remove(); passed.splice(i, 1); }
    }
    raf = requestAnimationFrame(frame);
  }
  last = performance.now(); raf = requestAnimationFrame(frame);

  async function finish() {
    alive = false; road.classList.remove('moving'); sk.classList.remove('glide');
    v3?.celebrate(); await sleep(1400); v3?.dispose();
    confetti(40); sfx.win();
    const stars = mistakes <= 1 ? 3 : mistakes <= 3 ? 2 : 1;
    let reward = null, err = false;
    try {
      const r = await api.skateFinish({ total: questions.length, wrong: mistakes, correct: [...new Set(correct)], missed: [...new Set(missed)] });
      S.wallet = r.wallet; reward = r;
    } catch (e) { err = true; if (e.status === 401) { S.user = null; ctx.onLogout?.(); return; } }
    const res = screen(`
      <div class="result"><h2>Về đích rồi! 🏁</h2><div class="stars">${starsHtml(stars)}</div>
        <p><b>Vượt ${questions.length} chướng ngại vật, sai ${mistakes} lần.</b></p>
        ${reward?.coins > 0 ? `<div class="rewardbox"><h3>${tw(S.shop.currency.icon)} Thưởng</h3><div class="rw"><span>Trượt patin</span><b>+${reward.coins}</b></div></div>` : (reward ? '<p>Hôm nay bé nhận đủ xu từ trò chơi rồi. Mai chơi tiếp nhé!</p>' : '')}
        ${err ? '<p class="err">Chưa lưu được kết quả, bé kiểm tra mạng nhé.</p>' : ''}
        ${missed.length ? `<p><b>Cần ôn thêm:</b></p><div class="chips">${[...new Set(missed)].map(m => `<button class="chip" data-w="${esc(m)}">${tw('1f50a')} ${esc(m)}</button>`).join('')}</div>` : ''}
        <div class="row"><button class="btn blue" id="again">Chơi lại 🔄</button><button class="btn green" id="ok">Về bản đồ ▶</button></div></div>`, world, world.decor.slice(0, 3));
    $$('.chip', res).forEach(c => c.onclick = () => speak(c.dataset.w));
    $('#again', res).onclick = () => skatePlay(ctx, topic);
    $('#ok', res).onclick = ctx.onBack;
  }
}
