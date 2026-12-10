import { api } from './api.js';
import { $, $$, tw, rnd, sleep, confetti, starsHtml } from './ui.js';
import { sfx, speak } from './audio.js';
import { playQuest } from './quests.js';
import { openParent } from './parent.js';
import { avatarHtml, setShopItems } from './avatar.js';
import { openShop } from './shop.js';
import { skateScreen } from './games.js';
import { raceHome } from './race.js';

const app = $('#app');
const S = { user: null, P: { stars: {}, words: {} }, data: null, wallet: null, inv: { owned: [], equipped: {} }, shop: null };
const setSession = r => { S.user = r.user; S.P = r.progress; S.wallet = r.wallet; S.inv = r.inventory; };
const myAv = size => avatarHtml(S.user.avatar, S.inv.equipped, { size });
const coins = () => S.wallet?.coins ?? 0;

/* ---------- tiến độ & mở khóa ---------- */
const stars = (w, q) => S.P.stars[`${w.id}:${q.id}`] || 0;
const quests = () => S.data.questTemplate;
const worldStars = w => quests().reduce((s, q) => s + stars(w, q), 0);
const worldMax = () => quests().length * 3;
const totalStars = () => Object.values(S.P.stars).reduce((a, b) => a + b, 0);
const boss = () => quests().find(q => q.type === 'boss');
const worldDone = w => stars(w, boss()) >= 2;
// Mỗi lớp (grade) là một "đường đi" riêng: thế giới đầu của lớp luôn mở, các thế giới sau mở khi vượt trùm thế giới trước CÙNG lớp.
// Thế giới không có grade thuộc nhóm "Khám phá" (grade 0).
const gradeOf = w => w.grade || 0;
const gradeName = g => g ? `Lớp ${g}` : 'Khám phá';
const prevInTrack = i => { const ws = S.data.worlds; for (let k = i - 1; k >= 0; k--) if (gradeOf(ws[k]) === gradeOf(ws[i])) return ws[k]; return null; };
const worldUnlocked = i => { const p = prevInTrack(i); return !p || worldDone(p); };
const gradeList = () => [...new Set(S.data.worlds.map(gradeOf))].sort((a, b) => (a || 99) - (b || 99));
const worldBg = w => w.theme === 'custom' && w.colors ? `background:linear-gradient(${w.colors[0]},${w.colors[1]})` : '';
const cardBg = w => w.theme === 'custom' && w.colors ? `background:linear-gradient(120deg,${w.colors[0]},${w.colors[1]})` : '';
function questUnlocked(w, q) {
  if (q.type === 'learn') return true;
  if (q.type === 'boss') return quests().filter(x => x.type !== 'boss').every(x => stars(w, x) >= 1);
  return stars(w, quests()[0]) >= 1; // phải học từ mới trước
}

/* ---------- khung màn hình ---------- */
function screen(html, bg = 'sky', decor = []) {
  // bg: tên theme (chuỗi) hoặc một đối tượng thế giới (hỗ trợ theme "custom" với 2 màu)
  const bgCls = typeof bg === 'object' ? bg.theme : bg, bgSty = typeof bg === 'object' ? worldBg(bg) : '';
  app.innerHTML = `<div class="bg ${bgCls}" style="${bgSty}"></div>${decor.map((c, i) =>
    `<span class="deco" style="left:${(i * 23 + 4) % 92}%;top:${[8, 70, 30, 82, 50][i % 5]}%;animation-delay:-${i}s">${tw(c)}</span>`).join('')}
    <div class="screen">${html}</div>`;
  window.scrollTo(0, 0);
  $$('.coinpill.tap', app).forEach(b => b.onclick = () => { sfx.tap(); shopScreen(); });
  return $('.screen', app);
}
const bar = (left = '', lock = false) => `<div class="topbar"><div class="grp">${left}</div><div class="grp">
  ${S.shop ? (lock ? '<span class="pill coinpill">' : '<button class="pill coinpill tap" aria-label="Phòng thay đồ">') + `${tw(S.shop.currency.icon)} <b>${coins()}</b>` + (lock ? '</span>' : '</button>') : ''}
  <span class="pill">${tw('2b50')} ${totalStars()}</span></div></div>`;
const updCoins = () => $$('.coinpill b').forEach(b => b.textContent = coins());
const guideHtml = (img, text, sm = false) =>
  `<div class="guide ${sm ? 'sm' : ''}"><div class="face">${img.startsWith('<') ? img : tw(img)}</div><div class="bubble" id="bub">${text}</div></div>`;
const credit = '<div class="credit">Hình ảnh: Twemoji © Twitter, Inc. &amp; contributors – CC-BY 4.0</div>';

/* ---------- đăng nhập / đăng ký ---------- */
function authScreen(mode = 'login') {
  const AVATARS = S.shop.freeBase;
  let avatar = AVATARS[0];
  const el = screen(`
    <h1>${tw('1f43b')} Pippo Adventure</h1>
    ${guideHtml('1f43b', 'Chào bạn! Đăng nhập để cùng Pippo phiêu lưu nhé!')}
    <div class="panel">
      <div class="tabs"><button class="tab ${mode === 'login' ? 'on' : ''}" data-m="login">Đăng nhập</button>
        <button class="tab ${mode === 'register' ? 'on' : ''}" data-m="register">Tạo tài khoản</button></div>
      <form id="f" autocomplete="off">
        ${mode === 'register' ? `<label>Bé tên là gì?</label><input id="name" maxlength="20" placeholder="Ví dụ: Na">
          <label>Chọn bạn đồng hành</label><div class="avatars">${AVATARS.map((a, i) => `<button type="button" class="av ${i ? '' : 'on'}" data-a="${a}">${tw(a)}</button>`).join('')}</div>` : ''}
        <label>Tên đăng nhập</label><input id="u" autocapitalize="none" maxlength="20" placeholder="chữ không dấu, số">
        <label>Mật khẩu</label><input id="p" type="password" maxlength="64" placeholder="ít nhất 4 ký tự">
        <div class="err" id="err"></div>
        <div class="row"><button class="btn green" id="go">${mode === 'login' ? 'Vào chơi ▶' : 'Bắt đầu ▶'}</button></div>
      </form>
    </div>${credit}`);
  $$('.tab', el).forEach(t => t.onclick = () => authScreen(t.dataset.m));
  $$('.av', el).forEach(b => b.onclick = () => { avatar = b.dataset.a; $$('.av', el).forEach(x => x.classList.toggle('on', x === b)); sfx.tap(); });
  $('#f', el).onsubmit = async e => {
    e.preventDefault();
    const btn = $('#go', el); btn.disabled = true;
    try {
      const u = $('#u', el).value, p = $('#p', el).value;
      const r = mode === 'login' ? await api.login(u, p)
        : await api.register({ username: u, password: p, name: $('#name', el).value, avatar });
      setSession(r); sfx.good(); home();
    } catch (err) { $('#err', el).textContent = err.message; btn.disabled = false; sfx.bad(); }
  };
}

/* ---------- trò chơi (trượt patin, chạy đua) ---------- */
const gameCtx = () => ({ S, screen, bar, onBack: mapScreen, onLogout: () => authScreen() });
// Mở từ liên kết mời ?room=MÃ: vào thẳng màn nhập phòng sau khi đăng nhập
function home() {
  if (S.joinCode) { const c = S.joinCode; S.joinCode = null; history.replaceState(null, '', location.pathname); return raceHome(gameCtx(), { join: c }); }
  mapScreen();
}

/* ---------- bản đồ các thế giới ---------- */
function mapScreen() {
  const ws = S.data.worlds, grades = gradeList();
  if (S.grade === undefined || !grades.includes(S.grade)) { // lần đầu: mở đúng lớp bé đang học dở
    const c = ws.findIndex((w, i) => worldUnlocked(i) && !worldDone(w) && worldStars(w) > 0);
    S.grade = c >= 0 ? gradeOf(ws[c]) : grades[0];
  }
  const idx = ws.map((w, i) => i).filter(i => gradeOf(ws[i]) === S.grade);
  const cur = idx.find(i => worldUnlocked(i) && !worldDone(ws[i]));
  const el = screen(`
    ${bar(`<span class="pill mepill">${myAv('1.5em')} ${S.user.name}</span>`)}
    <h1>${tw('1f5fa')} Bản đồ phiêu lưu</h1>
    ${guideHtml(myAv(), cur === undefined ? `Bạn đã vượt qua hết thế giới của ${gradeName(S.grade)}! Giỏi quá! Thử sang lớp khác nhé.` : `Chào ${S.user.name}! Hãy chọn một thế giới để bắt đầu nào.`)}
    ${dailyCard()}
    <div class="gm-modes"><button class="gm-mode skate" id="skate"><span class="big">${tw('1f6fc')}</span><div>Trượt patin<small>Né vật cản bằng tiếng Anh</small></div></button>
      <button class="gm-mode race" id="race"><span class="big">${tw('1f3c1')}</span><div>Chạy đua<small>Mời bạn, ai nhanh thắng</small></div></button></div>
    <div class="tabs gradetabs">${grades.map(g => `<button class="tab ${g === S.grade ? 'on' : ''}" data-g="${g}">${gradeName(g)}</button>`).join('')}</div>
    <div class="map">${idx.map(i => {
      const w = ws[i], open = worldUnlocked(i), done = worldDone(w);
      return `<button class="wcard ${w.theme} ${open ? '' : 'locked'}" data-i="${i}" style="${cardBg(w)}">
        <span class="big">${tw(w.guide.img)}</span>
        <div><h3>${w.name}</h3><p>${w.vi}</p>
          <div class="meta"><div class="bar"><i style="width:${worldStars(w) / worldMax() * 100}%"></i></div>${worldStars(w)}/${worldMax()} ${tw('2b50')} ${done ? tw('2705') : ''}</div></div>
        <span class="deco-in">${w.decor.slice(0, 3).map(c => tw(c)).join('')}</span>
        ${open ? (i === cur ? `<span class="you">${myAv()}</span>` : '') : `<span class="lock">${tw('1f512')}</span>`}
      </button>`;
    }).join('')}</div>
    <div class="row"><button class="btn blue" id="book">${tw('1f4d2')} Sổ từ vựng</button>
      <button class="btn pink" id="shopbtn">Cửa hàng ${tw('1f6cd')}</button></div>
    <div class="row"><button class="btn sm" id="parent">Phụ huynh 👪</button>
      <button class="btn sm" id="out">Đăng xuất</button></div>${credit}`, 'sky', ['2601', '2600', '2601']);
  $('#parent', el).onclick = () => openParent({ user: S.user, screen, onBack: backFromParent });
  $('#skate', el).onclick = () => { sfx.tap(); skateScreen(gameCtx()); };
  $('#race', el).onclick = () => { sfx.tap(); raceHome(gameCtx()); };
  $('#shopbtn', el).onclick = () => { sfx.tap(); shopScreen(); };
  $$('.wcard', el).forEach(b => b.onclick = () => {
    const i = +b.dataset.i;
    if (!worldUnlocked(i)) { sfx.bad(); $('#bub', el).textContent = `Thế giới này đang bị khóa. Hãy mở cổng của ${prevInTrack(i).name} trước nhé!`; return; }
    sfx.tap(); worldScreen(i);
  });
  $$('.gradetabs .tab', el).forEach(t => t.onclick = () => { S.grade = +t.dataset.g; sfx.tap(); mapScreen(); });
  $('#book', el).onclick = bookScreen;
  $('#out', el).onclick = async () => { await api.logout(); S.user = null; authScreen(); };
  mapPopups();
}

function dailyCard() {
  const d = S.wallet?.daily, E = S.shop?.economy;
  if (!d || !E) return '';
  const pct = Math.min(100, d.done / d.goal * 100);
  return d.claimed
    ? `<div class="daily done">${tw('2705')}<div><b>Nhiệm vụ hôm nay xong rồi!</b><small>Bé đã nhận +${E.dailyGoalCoins} ${S.shop.currency.name}. Mai quay lại nhé!</small></div></div>`
    : `<div class="daily">${tw('1f3af')}<div><b>Nhiệm vụ hôm nay: ${d.done}/${d.goal}</b><small>Làm xong ${d.goal} nhiệm vụ để nhận +${E.dailyGoalCoins} ${S.shop.currency.name}</small>
      <div class="dbar"><i style="width:${pct}%"></i></div></div></div>`;
}

async function backFromParent() { // phụ huynh có thể vừa tặng xu: đồng bộ lại ví
  try { setSession(await api.me()); } catch { /* giữ dữ liệu cũ */ }
  mapScreen();
}
function shopScreen() {
  openShop({ S, screen, bar, onBack: mapScreen, onLogout: () => { S.user = null; authScreen(); } });
}

/* ---------- hộp thoại: quà phụ huynh, thưởng đăng nhập ---------- */
const dlg = html => {
  const el = document.createElement('div');
  el.className = 'overlay dlg-ov';
  el.innerHTML = `<div class="dlg">${html}</div>`;
  document.body.appendChild(el);
  return el;
};
function countUp(node, to, from = 0, ms = 900, fmt = n => n) {
  const t0 = performance.now();
  const tick = t => { const k = Math.min(1, (t - t0) / ms); node.textContent = fmt(Math.round(from + (to - from) * k)); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
// xu bay từ một phần tử lên pill xu ở thanh trên
function flyCoins(from, n = 8) {
  const target = $('.coinpill'), a = from.getBoundingClientRect(), b = target ? target.getBoundingClientRect() : { left: innerWidth - 60, top: 20, width: 0, height: 0 };
  for (let i = 0; i < n; i++) {
    const c = document.createElement('span');
    c.className = 'flycoin'; c.innerHTML = tw(S.shop.currency.icon);
    c.style.left = a.left + a.width / 2 - 14 + (Math.random() - .5) * 60 + 'px'; c.style.top = a.top + a.height / 2 - 14 + 'px';
    document.body.appendChild(c);
    setTimeout(() => {
      c.style.transform = `translate(${b.left + b.width / 2 - parseFloat(c.style.left) - 14}px,${b.top + b.height / 2 - parseFloat(c.style.top) - 14}px) scale(.6)`;
      c.style.opacity = '.9';
    }, 30 + i * 70);
    setTimeout(() => c.remove(), 1300 + i * 70);
  }
}
let popupBusy = false;
async function mapPopups() {
  if (popupBusy || !S.wallet) return;
  popupBusy = true;
  try {
    if (S.wallet.pendingGifts?.length) await giftDialog();
    if (S.wallet.canClaim) await dailyDialog();
  } finally { popupBusy = false; }
}
function giftDialog() {
  return new Promise(done => {
    const gifts = S.wallet.pendingGifts, cn = S.shop.currency.name;
    const el = dlg(`<div class="dlg-ic">${tw('1f381')}</div><h2>Ba mẹ tặng bạn!</h2><div class="gifts"></div>
      <button class="btn pink" id="thx">Cảm ơn ba mẹ ❤️</button>`);
    const box = $('.gifts', el);
    for (const g of gifts) { // lời nhắn CHỈ đưa vào bằng textContent
      const row = document.createElement('div'); row.className = 'gift';
      const c = document.createElement('b'); c.textContent = `+${g.coins} ${cn}`;
      const m = document.createElement('span'); m.textContent = g.message || 'Ba mẹ thương bé!';
      row.append(c, m); box.appendChild(row);
    }
    confetti(30); sfx.win();
    $('#thx', el).onclick = async () => {
      const btn = $('#thx', el); btn.disabled = true;
      try { const r = await api.ackGifts(); S.wallet = r.wallet; }
      catch (e) { if (e.status === 401) { el.remove(); S.user = null; authScreen(); return done(); } S.wallet.pendingGifts = []; }
      sfx.good(); flyCoins(btn); updCoins();
      setTimeout(() => { el.remove(); done(); }, 600);
    };
  });
}
function dailyDialog() {
  return new Promise(done => {
    const days = S.shop.economy.loginStreak, cn = S.shop.currency.name, w = S.wallet;
    // Ngày hiện tại trong chuỗi lấy từ wallet.nextDay (server trả)
    let day = w.nextDay ? w.nextDay - 1 : w.streak % days.length;
    if (!w.nextDay && days[day] !== w.nextLoginCoins) day = 0;
    const cells = (cur, claimed) => days.map((c, i) => {
      const past = i < cur || (i === cur && claimed), now = i === cur && !claimed;
      return `<div class="day ${past ? 'past' : ''} ${now ? 'now' : ''} ${i === days.length - 1 ? 'big' : ''}">
        <small>Ngày ${i + 1}</small><span class="di">${tw(i === days.length - 1 ? '1f381' : S.shop.currency.icon)}</span><b>+${c}</b>${past ? '<i class="chk">✓</i>' : ''}</div>`;
    }).join('');
    const el = dlg(`<div class="dlg-ic">${tw('1f4c5')}</div><h2>Quà đăng nhập mỗi ngày</h2>
      <p class="dlg-p">Vào chơi mỗi ngày để nhận nhiều ${cn} hơn nhé!</p>
      <div class="cal">${cells(day, false)}</div>
      <button class="btn green" id="claim">Nhận quà ${tw(S.shop.currency.icon)}</button>`);
    $('#claim', el).onclick = async () => {
      const btn = $('#claim', el); btn.disabled = true;
      try {
        const r = await api.claimDaily();
        S.wallet = r.wallet; day = r.reward.day - 1;
        $('.cal', el).innerHTML = cells(day, true);
        $('h2', el).textContent = `Nhận được +${r.reward.coins} ${cn}!`;
        confetti(40); sfx.win(); flyCoins(btn, 10);
        setTimeout(() => { updCoins(); }, 900);
        btn.textContent = 'Tuyệt vời!'; btn.disabled = false; btn.onclick = () => { el.remove(); done(); };
      } catch (e) {
        if (e.status === 401) { el.remove(); S.user = null; authScreen(); return done(); }
        if (e.status === 409) { try { setSession(await api.me()); } catch { /* bỏ qua */ } el.remove(); updCoins(); return done(); }
        btn.disabled = false; sfx.bad();
      }
    };
  });
}

/* ---------- bên trong một thế giới ---------- */
function worldScreen(wi, msg) {
  const w = S.data.worlds[wi], qs = quests();
  const firstTime = worldStars(w) === 0;
  const nextIdx = qs.findIndex(q => questUnlocked(w, q) && stars(w, q) === 0);
  const el = screen(`
    ${bar(`<button class="btn blue sm" id="back">◀ Bản đồ</button>`)}
    <h2>${w.name} – ${w.vi}</h2>
    ${guideHtml(w.guide.img, msg || (firstTime ? `${w.intro}<small>${w.introVi}</small>` : (worldDone(w) ? 'Cổng đã mở rồi! Bạn muốn ôn lại nhiệm vụ nào không?' : 'Chào mừng trở lại! Làm tiếp nhiệm vụ đang sáng nhé!')))}
    <div class="path">${qs.map((q, i) => {
      const open = questUnlocked(w, q), st = stars(w, q), isBoss = q.type === 'boss';
      return `<button class="node ${isBoss ? 'boss' : ''} ${open ? '' : 'locked'} ${st ? 'done' : ''} ${i === nextIdx ? 'next' : ''}" data-i="${i}">
        <span class="ic">${isBoss ? tw(w.boss.img) : tw(q.icon)}</span>
        <div><b>${isBoss ? w.boss.name : q.title}</b><span class="vi">${isBoss ? 'Thử thách mở cổng sang thế giới mới' : q.vi}</span></div>
        <span class="st">${open ? starsHtml(st) : tw('1f512')}</span></button>`;
    }).join('')}</div>${credit}`, w, w.decor);
  $('#back', el).onclick = mapScreen;
  $('.guide .face', el).onclick = () => speak(w.intro.split('!')[0] + '!');
  $$('.node', el).forEach(n => n.onclick = () => {
    const q = qs[+n.dataset.i];
    if (!questUnlocked(w, q)) {
      sfx.bad();
      $('#bub', el).textContent = q.type === 'boss' ? 'Hoàn thành tất cả nhiệm vụ trước để thách đấu nhé!' : 'Hãy làm "Meet the words" trước nhé!';
      return;
    }
    sfx.tap(); questScreen(wi, q);
  });
}

/* ---------- màn chơi nhiệm vụ ---------- */
async function questScreen(wi, q) {
  const w = S.data.worlds[wi];
  const isBoss = q.type === 'boss';
  const el = screen(`
    ${bar(`<button class="btn blue sm" id="back">✖ Thoát</button>`, true)}
    <div class="prog"><i id="pr" style="width:0"></i></div>
    ${isBoss ? `<div class="boss-box"><div class="face" id="bface">${tw(w.boss.img)}</div><div class="hearts" id="hp">${'❤️'.repeat(q.count)}</div></div>`
      : `<h2>${q.title} – ${q.vi}</h2>`}
    ${guideHtml(w.guide.img, q.vi, !isBoss && false)}
    <div class="stage" id="stage"></div>`, w, w.decor.slice(0, 3));
  let alive = true, hp = q.count;
  $('#back', el).onclick = () => { if (confirm('Thoát nhiệm vụ này nhé? Kết quả sẽ không được lưu.')) { alive = false; speechSynthesis.cancel(); worldScreen(wi); } };
  const face = $('.guide .face', el);
  const hud = {
    say(t, anim) {
      if (!alive) return;
      $('#bub', el).textContent = t;
      if (anim) { face.classList.remove('cheer', 'oops'); void face.offsetWidth; face.classList.add(anim); }
    },
    progress(f) { alive && ($('#pr', el).style.width = f * 100 + '%'); },
    step(i, firstTry) {
      if (!isBoss || !alive) return;
      const bf = $('#bface', el);
      if (firstTry) { hp--; $('#hp', el).textContent = '❤️'.repeat(hp) + '🖤'.repeat(q.count - hp); bf.classList.remove('hit'); void bf.offsetWidth; bf.classList.add('hit'); }
    },
  };
  const res = await playQuest(w, q, $('#stage', el), hud);
  if (!alive) return;
  // lưu tiến độ lên server (lỗi mạng không làm mất màn ăn mừng)
  const wasOpen = S.data.worlds.map((_, i) => worldUnlocked(i));
  let saveErr = false, reward = null;
  try {
    const r = await api.quest({ world: w.id, quest: q.id, stars: res.stars, correct: res.correct, missed: res.missed });
    S.P = r.progress; S.wallet = r.wallet; reward = r.reward;
  } catch (e) {
    if (e.status === 401) { S.user = null; return authScreen(); }
    saveErr = true;
    const k = `${w.id}:${q.id}`; S.P.stars[k] = Math.max(S.P.stars[k] || 0, res.stars); // giữ tạm trên máy
  }
  const newWorld = S.data.worlds.findIndex((_, i) => worldUnlocked(i) && !wasOpen[i]);
  resultScreen(wi, q, res, newWorld, saveErr, reward);
}

function resultScreen(wi, q, res, newWorld, saveErr, reward) {
  const w = S.data.worlds[wi], isBoss = q.type === 'boss';
  const won = isBoss && res.passed;
  confetti(won ? 50 : 24); won ? sfx.win() : sfx.good();
  const title = isBoss ? (won ? `Bạn đã đánh bại ${w.boss.name}! 🎊` : `${w.boss.name} cười ha ha! Thử lại nào!`) : 'Hoàn thành! 🎊';
  const el = screen(`
    <div class="result">
      <h2>${title}</h2>
      <div class="stars">${starsHtml(res.stars)}</div>
      ${res.missed.length ? `<p><b>Cần ôn thêm:</b></p><div class="chips">${res.missed.map(m => `<button class="chip" data-w="${m}">${tw('1f50a')} ${m}</button>`).join('')}</div>` : '<p><b>Không sai từ nào! Siêu quá! 🌟</b></p>'}
      ${rewardBox(reward)}
      ${saveErr ? '<p class="err">Chưa lưu được lên máy chủ, bé kiểm tra mạng nhé.</p>' : ''}
      <div class="row">
        <button class="btn blue" id="again">Chơi lại 🔄</button>
        <button class="btn green" id="ok">${won && newWorld >= 0 ? 'Mở cổng! 🚪' : 'Tiếp tục ▶'}</button>
      </div></div>`, w, w.decor.slice(0, 3));
  $$('.chip', el).forEach(c => c.onclick = () => speak(c.dataset.w));
  const tot = $('#rw-total', el);
  if (tot) setTimeout(() => countUp(tot, +tot.dataset.to, 0, 800, n => `+${n}`), 300 + reward.breakdown.length * 350);
  $('#again', el).onclick = () => questScreen(wi, q);
  $('#ok', el).onclick = () => (won && newWorld >= 0) ? gateScreen(wi, newWorld) : worldScreen(wi);
  if (won && newWorld < 0) $('#ok', el).onclick = () => worldScreen(wi, 'Hay quá! Bạn đã vượt qua hết các thế giới của phần này!');
}

function rewardBox(r) {
  if (!r || !(r.coins > 0)) return '';
  return `<div class="rewardbox"><h3>${tw(S.shop.currency.icon)} Thưởng ${S.shop.currency.name}</h3>
    ${r.breakdown.map((b, i) => `<div class="rw" style="animation-delay:${.2 + i * .35}s"><span>${b.label}</span><b>+${b.coins}</b></div>`).join('')}
    <div class="rw tot" style="animation-delay:${.2 + r.breakdown.length * .35}s"><span>Tổng cộng</span><b id="rw-total" data-to="${r.coins}">+0</b></div></div>`;
}

function gateScreen(wi, nw) {
  const w = S.data.worlds[nw];
  const el = document.createElement('div');
  el.className = 'overlay';
  el.innerHTML = `<div class="door">${tw('1f6aa')}</div><h2>Cổng đã mở!</h2>
    <p style="font-size:24px;font-weight:700">Thế giới mới: ${w.name} – ${w.vi}</p>
    <button class="btn green" id="go">Đi thôi! ▶</button>`;
  document.body.appendChild(el);
  confetti(60); speak('The gate is open!');
  $('#go', el).onclick = () => { el.remove(); mapScreen(); };
}

/* ---------- sổ từ vựng ---------- */
function bookScreen() {
  const ws = S.data.worlds, ok = en => (S.P.words[en]?.ok || 0) > 0;
  const uniq = [...new Set(ws.flatMap(w => w.words.map(x => x.en)))];
  const got = uniq.filter(ok).length;
  const weak = Object.entries(S.P.words).filter(([, v]) => v.miss > v.ok).map(([k]) => k);
  const sections = gradeList().map(g => {
    const list = ws.filter(w => gradeOf(w) === g);
    return `<h2 class="bk-h">${gradeName(g)}</h2>` + list.map(w => `
      <h3 class="bk-w">${tw(w.guide.img)} ${w.name} <small>${w.words.filter(x => ok(x.en)).length}/${w.words.length}</small></h3>
      <div class="book">${w.words.map(x => `<button class="sticker ${ok(x.en) ? '' : 'lock'}" data-en="${x.en}" data-ok="${ok(x.en) ? 1 : 0}"><span class="big">${tw(x.img)}</span><span>${ok(x.en) ? x.en : '???'}</span><small>${ok(x.en) ? x.vi : ''}</small></button>`).join('')}</div>`).join('');
  }).join('');
  const el = screen(`
    ${bar(`<button class="btn blue sm" id="back">◀ Bản đồ</button>`)}
    <h1>${tw('1f4d2')} Sổ từ vựng</h1>
    <p style="text-align:center;font-weight:800;font-size:20px">Đã sưu tầm ${got} / ${uniq.length} từ</p>
    ${weak.length ? `<p style="text-align:center;font-weight:700">Cần ôn: ${weak.join(', ')}</p>` : ''}
    ${sections}${credit}`, 'sky', ['2601', '2600']);
  $('#back', el).onclick = mapScreen;
  $$('.sticker', el).forEach(s => s.onclick = () => s.dataset.ok === '1' && speak(s.dataset.en));
}

/* ---------- khởi động ---------- */
(async () => {
  try {
    S.data = await api.worlds();
    S.shop = await api.shop(); setShopItems(S.shop);
    const dialogues = await api.dialogues();
    for (const w of S.data.worlds) {
      w.dialogues = dialogues[w.id];
      if (!Array.isArray(w.dialogues) || w.dialogues.length < (S.data.questTemplate.find(q => q.type === 'dialogue')?.count || 0))
        throw new Error(`Thiếu dữ liệu hội thoại cho thế giới "${w.id}" trong data/dialogues.json`);
    }
    S.joinCode = (new URLSearchParams(location.search).get('room') || '').trim().toUpperCase().slice(0, 4) || null;
    try { setSession(await api.me()); home(); }
    catch { authScreen(); }
  } catch (e) {
    console.error(e);
    app.innerHTML = '<div class="screen"><h2>Không tải được game. Hãy chạy server (npm start) rồi mở lại nhé.</h2></div>';
  }
})();
