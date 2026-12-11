// Trang quản trị: đăng nhập admin, thống kê, quản lý phụ huynh / bé, nhật ký thao tác
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const emoji = a => { try { return String.fromCodePoint(parseInt(a, 16)); } catch { return '🙂'; } };
const AVATARS = ['1f43b', '1f43c', '1f98a', '1f438', '1f42f', '1f428'];
const fmtT = t => t ? new Date(t).toLocaleString('vi-VN', { hour12: false }) : '—';
const ago = t => {
  if (!t) return 'chưa chơi';
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return 'vừa xong'; if (m < 60) return m + ' phút trước';
  if (m < 1440) return Math.floor(m / 60) + ' giờ trước'; return Math.floor(m / 1440) + ' ngày trước';
};

async function call(method, path, data) {
  const r = await fetch('/api/admin/' + path, { method, headers: data ? { 'Content-Type': 'application/json' } : {}, body: data ? JSON.stringify(data) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== 'login') { showLogin(); throw new Error(j.error || 'Hết phiên đăng nhập'); }
  if (!r.ok) throw new Error(j.error || 'Lỗi ' + r.status);
  return j;
}
const get = p => call('GET', p), post = (p, d) => call('POST', p, d || {});

function toast(msg) {
  const t = Object.assign(document.createElement('div'), { className: 'toast', textContent: msg });
  document.body.append(t); setTimeout(() => t.remove(), 2800);
}
// Hộp thoại nhập liệu: trả về object giá trị, hoặc null nếu hủy
function ask({ title, desc = '', fields = [], ok = 'Lưu', danger = false }) {
  return new Promise(res => {
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = `<form><h3>${esc(title)}</h3>${desc ? `<p>${desc}</p>` : ''}${fields.map(f => `<label>${esc(f.label)}</label>${
      f.options ? `<select name="${f.name}">${f.options.map(o => `<option value="${esc(o[0])}" ${String(o[0]) === String(f.value) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`
        : `<input name="${f.name}" type="${f.type || 'text'}" value="${esc(f.value ?? '')}" ${f.ph ? `placeholder="${esc(f.ph)}"` : ''} autocomplete="off">`}`).join('')}
      <div class="err"></div><div class="acts"><button type="button" class="btn" data-x>Hủy</button><button class="btn ${danger ? 'bad' : 'pri'}">${esc(ok)}</button></div></form>`;
    document.body.append(m);
    const done = v => { m.remove(); res(v); };
    m.querySelector('[data-x]').onclick = () => done(null);
    m.onmousedown = e => { if (e.target === m) done(null); };
    const first = m.querySelector('input,select'); if (first) first.focus();
    m.querySelector('form').onsubmit = e => { e.preventDefault(); done(Object.fromEntries(new FormData(e.target))); };
  });
}
// chạy một thao tác, báo lỗi/thành công
async function act(fn, okMsg) {
  try { await fn(); if (okMsg) toast(okMsg); return true; } catch (e) { toast('⚠ ' + e.message); return false; }
}

const app = $('#app');
let tab = 'stats', me = null;

function showLogin(msg = '') {
  me = null;
  app.innerHTML = `<form class="login" id="lf"><h1>🔐 Quản trị</h1><p>Pippo Adventure</p>
    <label>Tên đăng nhập</label><input name="username" autocomplete="username" required autofocus>
    <label>Mật khẩu</label><input name="password" type="password" autocomplete="current-password" required>
    <div class="err">${esc(msg)}</div><button class="btn pri" style="width:100%;margin-top:6px">Đăng nhập</button></form>`;
  $('#lf').onsubmit = async e => {
    e.preventDefault();
    try { const j = await post('login', Object.fromEntries(new FormData(e.target))); me = j.admin; shell(); }
    catch (er) { $('#lf .err').textContent = er.message; }
  };
}

function shell() {
  app.innerHTML = `<div class="top"><b>🎮 Quản trị Pippo</b>
    <div class="tabs">${[['stats', 'Tổng quan'], ['parents', 'Phụ huynh'], ['children', 'Bé'], ['log', 'Nhật ký']]
      .map(([k, v]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${v}</button>`).join('')}</div>
    <span class="sp"></span><span class="who">${esc(me.username)}</span>
    <button class="btn sm" id="pw">Đổi mật khẩu</button><button class="btn sm" id="out">Đăng xuất</button></div><main id="main"></main>`;
  app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; shell(); });
  $('#out').onclick = async () => { await post('logout').catch(() => {}); showLogin(); };
  $('#pw').onclick = async () => {
    const v = await ask({ title: 'Đổi mật khẩu admin', fields: [{ name: 'old', label: 'Mật khẩu hiện tại', type: 'password' }, { name: 'password', label: 'Mật khẩu mới (từ 8 ký tự)', type: 'password' }] });
    if (v) act(() => post('password', v), 'Đã đổi mật khẩu');
  };
  ({ stats: viewStats, parents: viewParents, children: viewChildren, log: viewLog })[tab]();
}

/* ---------- tổng quan ---------- */
async function viewStats() {
  const s = await get('stats'), box = $('#main');
  const items = [['Phụ huynh', s.parents], ['Bé', s.children], ['Bé chưa gắn phụ huynh', s.unlinked], ['Tài khoản bị khóa', s.disabled],
    ['Bé chơi trong 24 giờ', s.active24h], ['Bé chơi trong 7 ngày', s.active7d], ['Bé mới 7 ngày qua', s.newWeek], ['Tổng xu của các bé', s.coins], ['Tổng số sao', s.stars]];
  box.innerHTML = `<div class="cards">${items.map(([k, v]) => `<div class="stat"><b>${Number(v).toLocaleString('vi-VN')}</b><span>${k}</span></div>`).join('')}</div>`;
}

/* ---------- danh sách ---------- */
function listView({ placeholder, filters, load, head, row, open }) {
  $('#main').innerHTML = `<div class="bar"><input id="q" placeholder="${placeholder}">${filters ? `<select id="flt">${filters.map(f => `<option value="${f[0]}">${f[1]}</option>`).join('')}</select>` : ''}</div>
    <div id="list"></div>`;
  let timer;
  const refresh = async () => {
    const rows = await load($('#q').value, $('#flt')?.value);
    $('#list').innerHTML = rows.length ? `<table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr data-i="${i}">${row(r)}</tr>`).join('')}</tbody></table>`
      : '<div class="empty">Không có kết quả</div>';
    $('#list').querySelectorAll('tr[data-i]').forEach(tr => tr.onclick = () => open(rows[tr.dataset.i], refresh));
  };
  $('#q').oninput = () => { clearTimeout(timer); timer = setTimeout(refresh, 250); };
  $('#flt') && ($('#flt').onchange = refresh);
  refresh();
}
const status = d => d ? '<span class="tag bad">Đã khóa</span>' : '<span class="tag ok">Hoạt động</span>';

function viewParents() {
  listView({
    placeholder: 'Tìm theo tên hoặc tên đăng nhập…', head: ['Tên', 'Đăng nhập', 'Số bé', 'Ngày tạo', 'Trạng thái'],
    load: async q => (await get('parents?q=' + encodeURIComponent(q))).parents,
    row: p => `<td><b>${esc(p.name)}</b></td><td>@${esc(p.username)}</td><td>${p.kids}</td><td>${fmtT(p.created).split(' ')[1] || fmtT(p.created)}</td><td>${status(p.disabled)}</td>`,
    open: (p, refresh) => parentDrawer(p.id, refresh),
  });
}
function viewChildren() {
  listView({
    placeholder: 'Tìm theo tên bé hoặc tên đăng nhập…', filters: [['', 'Tất cả'], ['unlinked', 'Chưa gắn phụ huynh']],
    head: ['Bé', 'Đăng nhập', 'Phụ huynh', 'Xu', 'Chơi lần cuối', 'Trạng thái'],
    load: async (q, f) => (await get('children?q=' + encodeURIComponent(q) + '&filter=' + (f || ''))).children,
    row: c => `<td><span class="av">${emoji(c.avatar)}</span><b>${esc(c.name)}</b></td><td>@${esc(c.username)}</td><td>${c.parent_name ? esc(c.parent_name) : '<span class="tag warn">chưa có</span>'}</td><td>${c.coins}</td><td>${ago(c.last_played)}</td><td>${status(c.disabled)}</td>`,
    open: (c, refresh) => childDrawer(c.id, refresh),
  });
}
async function viewLog() {
  const { log } = await get('log');
  $('#main').innerHTML = log.length ? `<table><thead><tr><th>Thời gian</th><th>Admin</th><th>Thao tác</th><th>Đối tượng</th><th>Chi tiết</th></tr></thead><tbody>${log.map(l =>
    `<tr style="cursor:default"><td>${fmtT(l.ts)}</td><td>${esc(l.admin)}</td><td>${esc(l.action)}</td><td>${esc(l.target)}</td><td>${esc(l.detail)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Chưa có thao tác nào</div>';
}

/* ---------- ngăn chi tiết ---------- */
function drawer(html) {
  const d = document.createElement('div'); d.className = 'scrim';
  d.innerHTML = `<div class="drawer"><div style="text-align:right"><button class="btn sm" data-close>✕ Đóng</button></div><div data-body></div></div>`;
  d.onmousedown = e => { if (e.target === d) d.remove(); };
  d.querySelector('[data-close]').onclick = () => d.remove();
  document.body.append(d);
  return { el: d, body: d.querySelector('[data-body]'), close: () => d.remove() };
}

async function childDrawer(id, onChange) {
  const dr = drawer(); let data;
  const render = async () => {
    data = await get('child?id=' + id);
    const { child: c, report: r, parents } = data;
    dr.body.innerHTML = `<h2><span class="av">${emoji(c.avatar)}</span>${esc(c.name)} ${c.disabled ? '<span class="tag bad">Đã khóa</span>' : ''}</h2>
      <div class="sub">@${esc(c.username)} · tạo ${fmtT(c.created)}</div>
      <div class="box"><h3>Thông tin</h3><dl class="kv">
        <dt>Phụ huynh</dt><dd>${c.parent_name ? `${esc(c.parent_name)} (@${esc(c.parent_username)})` : '<span class="tag warn">chưa gắn</span>'}</dd>
        <dt>Xu</dt><dd><b>${r.coins}</b></dd><dt>Sao / Từ đã học</dt><dd>${r.totalStars} ⭐ · ${r.wordsLearned} từ</dd>
        <dt>Chuỗi ngày</dt><dd>${r.streak} ngày</dd><dt>Chơi lần cuối</dt><dd>${fmtT(r.lastPlayed)} (${ago(r.lastPlayed)})</dd></dl></div>
      <div class="box"><h3>Thao tác</h3><div class="acts">
        <button class="btn sm" data-a="rename">Đổi tên / avatar</button><button class="btn sm" data-a="coins">Cộng / trừ xu</button>
        <button class="btn sm" data-a="pw">Đặt lại mật khẩu</button><button class="btn sm" data-a="parent">Đổi phụ huynh</button>
        <button class="btn sm" data-a="lock">${c.disabled ? 'Mở khóa' : 'Khóa tài khoản'}</button>
        <button class="btn sm bad" data-a="reset">Xóa tiến độ học</button><button class="btn sm bad" data-a="del">Xóa tài khoản</button></div></div>
      <div class="box"><h3>Tiến độ theo thế giới</h3>${r.worlds.map(w => `<div class="w"><div class="row"><span>${esc(w.vi || w.name)}</span><span>${w.stars}/${w.maxStars} ⭐${w.bossDone ? ' 👑' : ''}</span></div>
        <div class="meter"><i style="width:${w.maxStars ? w.stars / w.maxStars * 100 : 0}%"></i></div></div>`).join('')}</div>
      ${r.weakWords.length ? `<div class="box"><h3>Từ hay sai</h3>${r.weakWords.map(w => `<span class="tag" style="margin:2px">${esc(w.en)} ${w.ok}✓/${w.miss}✗</span>`).join('')}</div>` : ''}
      <div class="box"><h3>Giao dịch xu gần đây</h3><table class="tx">${r.recentTx.map(t => `<tr><td>${fmtT(t.ts)}</td><td class="${t.delta > 0 ? 'pos' : 'neg'}">${t.delta > 0 ? '+' : ''}${t.delta}</td><td>${esc(t.reason)}</td></tr>`).join('') || '<tr><td>Chưa có</td></tr>'}</table></div>`;
    const A = {
      rename: async () => {
        const v = await ask({ title: 'Đổi tên / avatar', fields: [{ name: 'name', label: 'Tên bé', value: c.name }, { name: 'avatar', label: 'Avatar', value: c.avatar, options: AVATARS.map(a => [a, emoji(a) + ' ' + a]) }] });
        return v && act(() => post('child/update', { id, ...v }), 'Đã lưu');
      },
      coins: async () => {
        const v = await ask({ title: 'Cộng / trừ xu', desc: `Hiện có ${r.coins} xu. Số âm để trừ.`, fields: [{ name: 'delta', label: 'Số xu (ví dụ 50 hoặc -20)', type: 'number' }, { name: 'reason', label: 'Lý do (tuỳ chọn)' }] });
        return v && act(() => post('child/coins', { id, delta: Number(v.delta), reason: v.reason }), 'Đã cập nhật xu');
      },
      pw: async () => {
        const v = await ask({ title: 'Đặt lại mật khẩu', desc: 'Bé sẽ bị đăng xuất khỏi mọi thiết bị.', fields: [{ name: 'password', label: 'Mật khẩu mới (từ 4 ký tự)', type: 'text' }] });
        return v && act(() => post('child/password', { id, password: v.password }), 'Đã đặt lại mật khẩu');
      },
      parent: async () => {
        const v = await ask({ title: 'Đổi phụ huynh', fields: [{ name: 'parent_id', label: 'Phụ huynh', value: c.parent_id ?? '', options: [['', '— Không gắn —'], ...parents.map(p => [p.id, `${p.name} (@${p.username})`])] }] });
        return v && act(() => post('child/update', { id, parent_id: v.parent_id === '' ? null : Number(v.parent_id) }), 'Đã lưu');
      },
      lock: () => act(() => post('child/update', { id, disabled: !c.disabled }), c.disabled ? 'Đã mở khóa' : 'Đã khóa'),
      reset: async () => {
        const v = await ask({ title: 'Xóa tiến độ học?', desc: `Xóa toàn bộ sao và từ vựng của ${esc(c.name)}. Xu và đồ đã mua được giữ nguyên.`, ok: 'Xóa tiến độ', danger: true });
        return v && act(() => post('child/reset-progress', { id }), 'Đã xóa tiến độ');
      },
      del: async () => {
        const v = await ask({ title: 'Xóa tài khoản bé?', desc: `Không thể khôi phục. Gõ <b>${esc(c.username)}</b> để xác nhận.`, fields: [{ name: 'confirm', label: 'Tên đăng nhập' }], ok: 'Xóa vĩnh viễn', danger: true });
        if (v && await act(() => post('child/delete', { id, confirm: v.confirm }), 'Đã xóa')) { dr.close(); onChange(); return 'gone'; }
      },
    };
    dr.body.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => { const res = await A[b.dataset.a](); if (res && res !== 'gone') { await render(); onChange(); } });
  };
  try { await render(); } catch (e) { dr.close(); toast('⚠ ' + e.message); }
}

async function parentDrawer(id, onChange) {
  const dr = drawer();
  const render = async () => {
    const { parent: p, children } = await get('parent?id=' + id);
    dr.body.innerHTML = `<h2>${esc(p.name)} ${p.disabled ? '<span class="tag bad">Đã khóa</span>' : ''}</h2><div class="sub">@${esc(p.username)} · tạo ${fmtT(p.created)}</div>
      <div class="box"><h3>Thao tác</h3><div class="acts"><button class="btn sm" data-a="rename">Đổi tên</button><button class="btn sm" data-a="pw">Đặt lại mật khẩu</button>
        <button class="btn sm" data-a="lock">${p.disabled ? 'Mở khóa' : 'Khóa tài khoản'}</button><button class="btn sm bad" data-a="del">Xóa tài khoản</button></div></div>
      <div class="box"><h3>Các bé (${children.length})</h3>${children.length ? `<table class="tx">${children.map(c =>
        `<tr style="cursor:pointer" data-c="${c.id}"><td><span class="av">${emoji(c.avatar)}</span><b>${esc(c.name)}</b></td><td>@${esc(c.username)}</td><td>${c.coins} xu</td><td>${c.totalStars} ⭐</td><td>${ago(c.lastPlayed)}</td></tr>`).join('')}</table>` : 'Chưa có bé nào'}</div>`;
    dr.body.querySelectorAll('[data-c]').forEach(tr => tr.onclick = () => childDrawer(Number(tr.dataset.c), async () => { await render(); onChange(); }));
    const A = {
      rename: async () => { const v = await ask({ title: 'Đổi tên phụ huynh', fields: [{ name: 'name', label: 'Tên', value: p.name }] }); return v && act(() => post('parent/update', { id, ...v }), 'Đã lưu'); },
      pw: async () => {
        const v = await ask({ title: 'Đặt lại mật khẩu', desc: 'Phụ huynh sẽ bị đăng xuất khỏi mọi thiết bị.', fields: [{ name: 'password', label: 'Mật khẩu mới (từ 6 ký tự)' }] });
        return v && act(() => post('parent/password', { id, password: v.password }), 'Đã đặt lại mật khẩu');
      },
      lock: () => act(() => post('parent/update', { id, disabled: !p.disabled }), p.disabled ? 'Đã mở khóa' : 'Đã khóa'),
      del: async () => {
        const v = await ask({
          title: 'Xóa phụ huynh?', desc: `Gõ <b>${esc(p.username)}</b> để xác nhận. ${children.length} bé của tài khoản này sẽ được xử lý theo lựa chọn bên dưới.`,
          fields: [{ name: 'confirm', label: 'Tên đăng nhập' }, { name: 'kids', label: 'Các bé', value: 'keep', options: [['keep', 'Giữ lại (chuyển thành chưa gắn phụ huynh)'], ['delete', 'Xóa luôn cả các bé']] }], ok: 'Xóa', danger: true });
        if (v && await act(() => post('parent/delete', { id, confirm: v.confirm, deleteChildren: v.kids === 'delete' }), 'Đã xóa')) { dr.close(); onChange(); return 'gone'; }
      },
    };
    dr.body.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => { const res = await A[b.dataset.a](); if (res && res !== 'gone') { await render(); onChange(); } });
  };
  try { await render(); } catch (e) { dr.close(); toast('⚠ ' + e.message); }
}

/* ---------- khởi động ---------- */
get('me').then(j => { me = j.admin; shell(); }).catch(() => showLogin());
