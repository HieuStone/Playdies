import { $, $$, tw } from './ui.js';
import { speak } from './audio.js';

// Màn hình phụ huynh. ctx = { user, screen(html,bg,decor), onBack() }
async function call(method, url, data) {
  const r = await fetch(url, { method, credentials: 'same-origin', headers: data ? { 'Content-Type': 'application/json' } : undefined, body: data ? JSON.stringify(data) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'Có lỗi xảy ra'); e.status = r.status; e.code = j.code; throw e; }
  return j;
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtDate = t => t ? new Date(t).toLocaleDateString('vi-VN') : '—';
function ago(t) {
  if (!t) return 'Chưa chơi lần nào';
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return 'Vừa xong';
  if (m < 60) return `${m} phút trước`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} giờ trước`;
  const d = Math.floor(h / 24);
  return d < 30 ? `${d} ngày trước` : fmtDate(t);
}

// Phụ huynh: đăng ký/đăng nhập tài khoản phụ huynh -> danh sách các bé -> tạo tài khoản cho bé, xem tiến độ, tặng quà.
// ctx = { screen(html,bg,decor), onChildLogin() (quay về màn đăng nhập của bé), onLogout() }
const AVATARS = ['1f43b', '1f43c', '1f98a', '1f438', '1f42f', '1f428'];

export function parentAuth(ctx, mode = 'login') {
  const reg = mode === 'register';
  const el = ctx.screen(`
    <h1>${tw('1f43b')} Pippo Adventure</h1>
    <div class="panel">
      <div class="tabs"><button class="tab" id="tkid">Bé đăng nhập</button><button class="tab on">Phụ huynh</button></div>
      <div class="tabs sub"><button class="tab ${reg ? '' : 'on'}" data-m="login">Đăng nhập</button><button class="tab ${reg ? 'on' : ''}" data-m="register">Tạo tài khoản phụ huynh</button></div>
      <form id="f" autocomplete="off">
        <p class="par-note">${reg ? 'Tạo tài khoản phụ huynh để <b>tạo tài khoản cho bé</b>, theo dõi tiến độ học và tặng quà.' : 'Đăng nhập để theo dõi việc học của các bé và tặng quà.'}</p>
        ${reg ? '<label>Tên phụ huynh (tùy chọn)</label><input id="pn" maxlength="30" placeholder="Ví dụ: Mẹ Na">' : ''}
        <label>Tên đăng nhập</label><input id="pu" autocapitalize="none" maxlength="40" placeholder="chữ không dấu, số" autocomplete="username">
        <label>Mật khẩu</label><input id="pp" type="password" maxlength="64" placeholder="${reg ? 'ít nhất 6 ký tự' : ''}" autocomplete="${reg ? 'new-password' : 'current-password'}">
        ${reg ? '<label>Nhập lại mật khẩu</label><input id="pp2" type="password" maxlength="64" autocomplete="new-password">' : ''}
        <div class="err" id="err"></div>
        <div class="row"><button class="btn green" id="go">${reg ? 'Tạo tài khoản ▶' : 'Đăng nhập ▶'}</button></div>
      </form>
    </div>`);
  $('#tkid', el).onclick = ctx.onChildLogin;
  $$('.sub .tab', el).forEach(t => t.onclick = () => parentAuth(ctx, t.dataset.m));
  $('#f', el).onsubmit = async e => {
    e.preventDefault();
    const err = $('#err', el), btn = $('#go', el), username = $('#pu', el).value, password = $('#pp', el).value;
    if (reg && password !== $('#pp2', el).value) { err.textContent = 'Hai mật khẩu chưa giống nhau.'; return; }
    btn.disabled = true; err.textContent = '';
    try { parentHome(ctx, await call('POST', reg ? '/api/parent/register' : '/api/parent/login', reg ? { username, password, name: $('#pn', el).value } : { username, password })); }
    catch (x) { err.textContent = x.message; btn.disabled = false; }
  };
  $('#pu', el).focus();
}

// data = { parent:{name,username}, children:[...] }
export function parentHome(ctx, data) {
  const kids = data.children;
  const el = ctx.screen(`
    <div class="topbar"><div class="grp"><span class="pill">👪 ${esc(data.parent.name)}</span></div>
      <div class="grp"><button class="btn sm" id="out">Đăng xuất</button></div></div>
    <h1>👪 Các bé của bạn</h1>
    ${kids.length ? `<div class="par-kids">${kids.map(k => `<div class="par-kid" data-id="${k.id}">
        <div class="par-kav">${tw(k.avatar)}</div>
        <div class="par-kinfo"><b>${esc(k.name)}</b><small>Tên đăng nhập: ${esc(k.username)}</small>
          <span>${tw('2b50')} ${k.totalStars} · ${tw('1f4d2')} ${k.wordsLearned} từ · ${tw('1fa99')} ${k.coins}</span>
          <small>Chơi gần nhất: ${ago(k.lastPlayed)}</small></div>
        <button class="btn green sm" data-id="${k.id}">Tiến độ & quà ▶</button></div>`).join('')}</div>`
      : '<p class="par-note">Chưa có bé nào. Hãy tạo tài khoản cho bé bên dưới để bé bắt đầu chơi nhé!</p>'}
    <div class="row"><button class="btn green" id="showadd">➕ Thêm bé</button></div>
    <form class="panel" id="af" autocomplete="off" hidden>
      <p class="par-note">Tạo tài khoản cho bé. Bé dùng tên đăng nhập và mật khẩu này để vào chơi (bé không tự tạo tài khoản được).</p>
      <label>Tên của bé</label><input id="cn" maxlength="20" placeholder="Ví dụ: Na">
      <label>Chọn bạn đồng hành</label><div class="avatars">${AVATARS.map((a, i) => `<button type="button" class="av ${i ? '' : 'on'}" data-a="${a}">${tw(a)}</button>`).join('')}</div>
      <label>Tên đăng nhập của bé</label><input id="cu" autocapitalize="none" maxlength="20" placeholder="chữ không dấu, số" autocomplete="off">
      <label>Mật khẩu của bé</label><input id="cp" type="text" maxlength="64" placeholder="ít nhất 4 ký tự, dễ nhớ" autocomplete="off">
      <div class="err" id="aerr"></div>
      <div class="row"><button class="btn green" id="ago">Tạo tài khoản cho bé ▶</button></div>
    </form>
    <details class="panel par-link"><summary>Bé đã có tài khoản từ trước?</summary>
      <form id="lf" autocomplete="off"><p class="par-note">Nhập tên đăng nhập và mật khẩu hiện tại của bé để đưa bé vào danh sách của bạn.</p>
        <input id="lu" placeholder="Tên đăng nhập của bé" autocapitalize="none"><label>Mật khẩu của bé</label><input id="lp" type="password" autocomplete="off">
        <div class="err" id="lerr"></div><div class="row"><button class="btn blue">Thêm bé ▶</button></div></form></details>`);
  let avatar = AVATARS[0];
  $('#showadd', el).onclick = () => { const f = $('#af', el); f.hidden = !f.hidden; if (!f.hidden) { $('#cn', el).focus(); f.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } };
  $$('.av', el).forEach(b => b.onclick = () => { avatar = b.dataset.a; $$('.av', el).forEach(x => x.classList.toggle('on', x === b)); });
  $('#out', el).onclick = async () => { try { await call('POST', '/api/parent/logout'); } catch { /* bỏ qua */ } ctx.onLogout(); };
  $$('.par-kid .btn', el).forEach(b => b.onclick = () => childDashboard(ctx, data, +b.dataset.id));
  const submit = (formId, btnSel, errId, url, getBody) => $(formId, el).onsubmit = async e => {
    e.preventDefault();
    const err = $(errId, el), btn = $(btnSel, el); err.textContent = ''; btn.disabled = true;
    try { const r = await call('POST', url, getBody()); parentHome(ctx, { ...data, children: r.children }); }
    catch (x) { if (x.status === 401) return parentAuth(ctx); err.textContent = x.message; btn.disabled = false; }
  };
  submit('#af', '#ago', '#aerr', '/api/parent/children', () => ({ name: $('#cn', el).value, avatar, username: $('#cu', el).value, password: $('#cp', el).value }));
  submit('#lf', '#lf .btn', '#lerr', '/api/parent/children/link', () => ({ username: $('#lu', el).value, password: $('#lp', el).value }));
}

async function childDashboard(ctx, data, childId) {
  try { dashboard(ctx, data, await call('POST', '/api/parent/report', { child: childId }), childId); }
  catch (e) { if (e.status === 401) return parentAuth(ctx); parentHome(ctx, data); }
}

const fmtTime = t => new Date(t).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
const fmtDay = k => k ? k.split('-').reverse().join('/') : 'chưa có';

function dashboard(ctx, data, r, childId) {
  const worldHtml = w => {
    const pct = w.maxStars ? Math.round(w.stars / w.maxStars * 100) : 0;
    return `<div class="par-world ${w.theme || ''}">
      <div class="par-wh"><span class="par-wi">${w.icon ? tw(w.icon) : ''}</span>
        <div><b>${esc(w.name)}</b><small>${esc(w.vi)}</small></div>
        <span class="par-badge ${w.bossDone ? 'ok' : ''}">${w.bossDone ? tw('2705') + ' Đã qua trùm' : tw('1f512') + ' Chưa qua trùm'}</span></div>
      <div class="par-bar"><i style="width:${pct}%"></i></div>
      <div class="par-ws">${w.stars}/${w.maxStars} ${tw('2b50')}</div>
      ${w.todo.length ? `<div class="par-todo"><span>Chưa làm:</span> ${w.todo.map(q => `<span class="chip">${esc(q.vi)}</span>`).join('')}</div>`
        : `<div class="par-todo ok">Đã làm hết các nhiệm vụ!</div>`}
    </div>`;
  };
  const el = ctx.screen(`
    <div class="topbar"><div class="grp"><button class="btn blue sm" id="back">◀ Quay lại</button></div>
      <div class="grp"><span class="pill">${tw(r.avatar)} ${esc(r.name)}</span></div></div>
    <h1>👪 Tiến độ của bé ${esc(r.name)}</h1>
    <div class="par-cards">
      <div class="par-card">${tw('2b50')}<b>${r.totalStars}</b><span>Tổng số sao</span></div>
      <div class="par-card">${tw('1f4d2')}<b>${r.wordsLearned}</b><span>Từ đã học</span></div>
      <div class="par-card">${tw('1f3e0')}<b>${ago(r.lastPlayed)}</b><span>Lần chơi gần nhất</span></div>
    </div>
    <div class="par-cards two">
      <div class="par-card">${tw('1fa99')}<b id="coins">${r.coins}</b><span>Xu hiện có</span></div>
      <div class="par-card">${tw('1f31f')}<b>${r.streak} ngày</b><span>Chuỗi đăng nhập</span><small>Nhận gần nhất: ${fmtDay(r.lastClaim)}</small></div>
    </div>
    <h2>🎁 Thưởng cho bé</h2>
    <form class="panel par-gift" id="gf" autocomplete="off" novalidate>
      <label>Số xu</label>
      <div class="par-quick">${[10, 20, 50, 100].map(n => `<button type="button" class="btn sm" data-n="${n}">${n}</button>`).join('')}</div>
      <input id="gc" type="number" inputmode="numeric" min="1" max="500" step="1" placeholder="Nhập số xu">
      <label>Lời nhắn (tùy chọn)</label>
      <input id="gm" type="text" maxlength="120" placeholder="Giỏi lắm con!">
      <div class="err" id="gerr"></div><div class="par-ok" id="gok"></div>
      <div class="row"><button class="btn green" id="gsend">Gửi 🎁</button></div>
    </form>
    <h2>${tw('1fa99')} Hoạt động xu gần đây</h2>
    <div class="panel par-tx" id="txl"></div>
    <p class="par-note">Tài khoản tạo ngày ${fmtDate(r.created)}.</p>
    <h2>${tw('1f5fa')} Các thế giới</h2>
    <div class="par-worlds">${r.worlds.map(worldHtml).join('')}</div>
    <h2>${tw('1f50d')} Từ bé hay sai</h2>
    <div class="panel par-weak">${r.weakWords.length
      ? `<p class="par-note">Bấm vào từ để nghe phát âm và cùng bé luyện lại nhé.</p>
         <div class="par-wl">${r.weakWords.map(w => `<button class="par-w" data-en="${esc(w.en)}">${tw('1f50a')}<b>${esc(w.en)}</b><small>sai ${w.miss} · đúng ${w.ok}</small></button>`).join('')}</div>`
      : `<p class="par-note">Chưa có từ nào bé hay sai. Giỏi quá!</p>`}</div>
    <details class="panel par-link"><summary>Đổi mật khẩu cho bé</summary>
      <form id="pwf" autocomplete="off"><input id="np" type="text" maxlength="64" placeholder="Mật khẩu mới (ít nhất 4 ký tự)" autocomplete="off">
        <div class="err" id="perr"></div><div class="par-ok" id="pok"></div><div class="row"><button class="btn blue sm">Đổi mật khẩu</button></div></form></details>
    <div class="row"><button class="btn" id="back2">◀ Về danh sách các bé</button></div>`);
  const renderTx = list => {
    const box = $('#txl', el); box.textContent = '';
    if (!list.length) { box.innerHTML = '<p class="par-note">Chưa có hoạt động nào.</p>'; return; }
    for (const t of list) {
      const row = document.createElement('div'); row.className = 'par-tr';
      const a = document.createElement('span'); a.className = 'par-tt'; a.textContent = fmtTime(t.ts);
      const b = document.createElement('span'); b.className = 'par-tn'; b.textContent = t.reason;
      const c = document.createElement('b'); c.className = t.delta >= 0 ? 'pos' : 'neg';
      c.textContent = (t.delta >= 0 ? '+' : '−') + Math.abs(t.delta);
      row.append(a, b, c); box.append(row);
    }
  };
  renderTx(r.recentTx || []);
  $$('.par-quick button', el).forEach(b => b.onclick = () => { $('#gc', el).value = b.dataset.n; });
  $('#gf', el).onsubmit = async e => {
    e.preventDefault();
    const err = $('#gerr', el), ok = $('#gok', el), btn = $('#gsend', el);
    err.textContent = ''; ok.textContent = '';
    const coins = Number($('#gc', el).value);
    if (!Number.isInteger(coins) || coins < 1 || coins > 500) { err.textContent = 'Số xu phải là số nguyên từ 1 đến 500.'; return; }
    btn.disabled = true;
    try {
      const res = await fetch('/api/parent/gift', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ child: childId, coins, message: $('#gm', el).value }) });
      const j = await res.json().catch(() => ({}));
      if (res.status === 401) return parentAuth(ctx);
      if (!res.ok) throw new Error(j.error || 'Có lỗi xảy ra');
      ok.textContent = `Đã tặng ${coins} xu cho bé ${r.name}!`;
      $('#gc', el).value = ''; $('#gm', el).value = '';
      const r2 = await call('POST', '/api/parent/report', { child: childId });
      $('#coins', el).textContent = r2.coins; renderTx(r2.recentTx || []);
    } catch (x) { err.textContent = x.message; }
    btn.disabled = false;
  };
  $('#back', el).onclick = $('#back2', el).onclick = () => parentHome(ctx, data);
  
  $$('.par-w', el).forEach(b => b.onclick = () => speak(b.dataset.en));
  $('#pwf', el).onsubmit = async e => {
    e.preventDefault(); $('#perr', el).textContent = ''; $('#pok', el).textContent = '';
    try { await call('POST', '/api/parent/children/password', { child: childId, password: $('#np', el).value }); $('#pok', el).textContent = 'Đã đổi mật khẩu cho bé.'; $('#np', el).value = ''; }
    catch (x) { if (x.status === 401) return parentAuth(ctx); $('#perr', el).textContent = x.message; }
  };
}
