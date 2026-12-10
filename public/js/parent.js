import { $, $$, tw } from './ui.js';
import { speak } from './audio.js';

// Màn hình phụ huynh. ctx = { user, screen(html,bg,decor), onBack() }
async function call(method, url, data) {
  const r = await fetch(url, { method, credentials: 'same-origin', headers: data ? { 'Content-Type': 'application/json' } : undefined, body: data ? JSON.stringify(data) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'Có lỗi xảy ra'); e.status = r.status; e.code = j.code; throw e; }
  return j;
}
const fetchReport = () => call('POST', '/api/parent/report', {});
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

// Tài khoản phụ huynh riêng: chưa có -> tạo; có rồi -> đăng nhập; đăng nhập xong mới xem được tiến độ và tặng xu.
export async function openParent(ctx) {
  let st;
  try { st = await call('GET', '/api/parent/status'); } catch (e) { return ctx.onBack(); }
  if (st.loggedIn) { try { return dashboard(ctx, await fetchReport()); } catch (e) { if (e.code !== 'parent_auth') return ctx.onBack(); } }
  authForm(ctx, st.registered ? 'login' : 'register');
}

function authForm(ctx, mode) {
  const reg = mode === 'register';
  const el = ctx.screen(`
    <div class="topbar"><div class="grp"><button class="btn blue sm" id="back">◀ Quay lại</button></div></div>
    <h1>👪 Dành cho phụ huynh</h1>
    <div class="panel">
      <form id="f" autocomplete="off">
        <p class="par-note">${reg
          ? `Tạo <b>tài khoản phụ huynh</b> riêng cho bé ${esc(ctx.user.name)}. Có tài khoản này mới xem được tiến độ học và tặng xu cho bé.`
          : `Đăng nhập <b>tài khoản phụ huynh</b> để xem tiến độ học của bé ${esc(ctx.user.name)} và tặng xu.`}</p>
        ${reg ? '<label>Tên phụ huynh (tùy chọn)</label><input id="pn" maxlength="30" placeholder="Ví dụ: Mẹ Na">' : ''}
        <label>Tên đăng nhập phụ huynh</label><input id="pu" autocapitalize="none" maxlength="40" placeholder="chữ không dấu, số" autocomplete="off">
        <label>Mật khẩu phụ huynh</label><input id="pp" type="password" maxlength="64" placeholder="${reg ? 'ít nhất 6 ký tự, khác mật khẩu của bé' : ''}" autocomplete="${reg ? 'new-password' : 'current-password'}">
        ${reg ? '<label>Nhập lại mật khẩu</label><input id="pp2" type="password" maxlength="64" autocomplete="new-password">' : ''}
        <div class="err" id="err"></div>
        <div class="row"><button class="btn green" id="go">${reg ? 'Tạo tài khoản ▶' : 'Đăng nhập ▶'}</button></div>
        ${reg ? '<p class="par-note"><small>Hãy để phụ huynh tự đặt mật khẩu và đừng cho bé biết nhé.</small></p>' : ''}
      </form>
    </div>`);
  $('#back', el).onclick = ctx.onBack;
  $('#f', el).onsubmit = async e => {
    e.preventDefault();
    const err = $('#err', el), btn = $('#go', el);
    const username = $('#pu', el).value, password = $('#pp', el).value;
    if (reg && password !== $('#pp2', el).value) { err.textContent = 'Hai mật khẩu chưa giống nhau.'; return; }
    btn.disabled = true; err.textContent = '';
    try {
      await call('POST', reg ? '/api/parent/register' : '/api/parent/login', reg ? { username, password, name: $('#pn', el).value } : { username, password });
      dashboard(ctx, await fetchReport());
    } catch (x) { err.textContent = x.message; btn.disabled = false; }
  };
  $('#pu', el).focus();
}

const fmtTime = t => new Date(t).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
const fmtDay = k => k ? k.split('-').reverse().join('/') : 'chưa có';

function dashboard(ctx, r) {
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
      <div class="grp"><span class="pill">${tw(r.avatar)} ${esc(r.name)}</span><button class="btn sm" id="plogout">Đăng xuất PH</button></div></div>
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
    <div class="row"><button class="btn" id="back2">◀ Quay lại bản đồ</button></div>`);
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
        body: JSON.stringify({ coins, message: $('#gm', el).value }) });
      const j = await res.json().catch(() => ({}));
      if (res.status === 401 && j.code === 'parent_auth') return authForm(ctx, 'login');
      if (!res.ok) throw new Error(j.error || 'Có lỗi xảy ra');
      ok.textContent = `Đã tặng ${coins} xu cho bé ${r.name}!`;
      $('#gc', el).value = ''; $('#gm', el).value = '';
      const r2 = await fetchReport();
      $('#coins', el).textContent = r2.coins; renderTx(r2.recentTx || []);
    } catch (x) { err.textContent = x.message; }
    btn.disabled = false;
  };
  $('#back', el).onclick = $('#back2', el).onclick = ctx.onBack;
  $('#plogout', el).onclick = async () => { try { await call('POST', '/api/parent/logout'); } catch { /* bỏ qua */ } ctx.onBack(); };
  $$('.par-w', el).forEach(b => b.onclick = () => speak(b.dataset.en));
}
