import { api } from './api.js';
import { $, $$, tw, confetti } from './ui.js';
import { sfx, speak } from './audio.js';
import { avatarHtml } from './avatar.js';
import { mount3d } from './avatar3d.js';

// Tên (Anh/Việt) của 6 bạn đồng hành miễn phí (shop.json chỉ có mã hình)
const FREE_NAMES = {
  '1f43b': ['Bear', 'Gấu'], '1f43c': ['Panda', 'Gấu trúc'], '1f98a': ['Fox', 'Cáo'],
  '1f438': ['Frog', 'Ếch'], '1f42f': ['Tiger', 'Hổ'], '1f428': ['Koala', 'Koala'],
};

// Phòng thay đồ / cửa hàng. ctx = { S, screen, bar, onBack, onLogout }
export function openShop(ctx) {
  const { S } = ctx, shop = S.shop;
  const free = shop.freeBase.map(c => ({ id: c, slot: 'base', name: FREE_NAMES[c]?.[0] || 'Friend', vi: FREE_NAMES[c]?.[1] || 'Bạn đồng hành', img: c, price: 0, free: true }));
  const listOf = slot => slot === 'base' ? [...free, ...shop.items.filter(i => i.slot === 'base')] : shop.items.filter(i => i.slot === slot);
  const owned = it => it.free || S.inv.owned.includes(it.id);
  const worn = it => it.slot === 'base' ? S.user.avatar === it.img : S.inv.equipped[it.slot] === it.id;
  const coinIcon = tw(shop.currency.icon), cur = shop.currency.name;

  let tab = S.shopTab && shop.slots.some(s => s.id === S.shopTab) ? S.shopTab : (shop.slots.find(s => s.id !== 'base') || shop.slots[0]).id;
  let sel = null, busy = false, msg = '', good = false;
  let pvBase = S.user.avatar, pv = { ...S.inv.equipped };
  const resetPreview = () => { pvBase = S.user.avatar; pv = { ...S.inv.equipped }; };

  const el = ctx.screen(`
    ${ctx.bar('<button class="btn blue sm" id="back">◀ Bản đồ</button>', true)}
    <h2>${tw('1f6cd')} Phòng thay đồ</h2>
    <div class="sh-top"><div class="sh-prev" id="prev"></div><div class="sh-info" id="info"></div></div>
    <div class="sh-tabs" id="tabs">${shop.slots.map(s => `<button class="sh-tab" data-s="${s.id}">${tw(s.icon)}<span>${s.name}</span></button>`).join('')}</div>
    <div class="sh-grid" id="grid"></div>`, 'sky', ['2601', '2728']);

  const pills = () => $$('.coinpill b').forEach(b => b.textContent = S.wallet.coins);
  let v3 = null, v3state = 0; // 0 chưa thử, 1 đang nạp, 2 xong, -1 không dùng được 3D
  function drawPreview() {
    const host = $('#prev', el);
    if (v3) v3.set(pvBase, pv);
    else {
      if (v3state !== 2) host.innerHTML = avatarHtml(pvBase, pv);
      if (v3state === 0) {
        v3state = 1;
        mount3d(host, pvBase, pv).then(v => { v3 = v; v3state = 2; host.classList.add('is3d'); }).catch(() => { v3state = -1; });
      }
    }
    $$('.sh-tab', el).forEach(t => t.classList.toggle('on', t.dataset.s === tab));
  }
  function drawInfo() {
    const box = $('#info', el);
    if (!sel) { box.innerHTML = `<p class="sh-hint">Chạm vào một món đồ để thử nhé!</p>`; }
    else {
      let act = '', st = '';
      if (worn(sel)) { st = '<span class="sh-st on">Đang mặc ✓</span>'; act = sel.slot === 'base' ? '' : '<button class="btn sm" id="act" data-a="off">Tháo ra</button>'; }
      else if (owned(sel)) { st = '<span class="sh-st">Bé đã có món này</span>'; act = '<button class="btn green" id="act" data-a="wear">Mặc</button>'; }
      else {
        const need = sel.price - S.wallet.coins;
        st = `<span class="sh-st">${coinIcon} ${sel.price} ${cur}</span>`;
        act = need > 0 ? `<button class="btn" id="act" data-a="buy" disabled>Cần thêm ${need} ${cur}</button>`
          : `<button class="btn pink" id="act" data-a="buy">Mua (${sel.price} ${cur})</button>`;
      }
      box.innerHTML = `<div class="sh-name"><b>${sel.name}</b> <button class="sh-spk" id="spk" aria-label="Nghe">${tw('1f50a')}</button></div>
        <div class="sh-vi">${sel.vi}</div>${st}<div class="sh-act">${act}</div><div class="sh-msg" id="msg"></div>`;
      $('#msg', box).textContent = msg; $('#msg', box).classList.toggle('ok', good);
      $('#spk', box).onclick = () => speak(sel.name);
      const a = $('#act', box); if (a) a.onclick = () => act1(a.dataset.a);
    }
    if (!sel && msg) { box.insertAdjacentHTML('beforeend', '<div class="sh-msg" id="msg"></div>'); $('#msg', box).textContent = msg; }
  }
  function drawGrid() {
    $('#grid', el).innerHTML = listOf(tab).map(it => {
      const w = worn(it), o = owned(it);
      return `<button class="sh-it ${sel?.id === it.id ? 'sel' : ''} ${w ? 'worn' : ''} ${o ? 'own' : ''}" data-id="${it.id}">
        <span class="sh-img">${tw(it.img)}</span><b>${it.name}</b><small>${it.vi}</small>
        <span class="sh-tag">${w ? 'Đang mặc' : o ? 'Đã có' : `${coinIcon} ${it.price}`}</span></button>`;
    }).join('');
  }
  const draw = () => { drawPreview(); drawInfo(); drawGrid(); pills(); };

  async function fail(e) {
    if (e.status === 401) return ctx.onLogout();
    if (e.status === 402) msg = 'Ôi, bé chưa đủ xu rồi! Làm thêm nhiệm vụ để kiếm xu nhé.';
    else if (e.status === 409) { msg = 'Bé đã có món này rồi!'; try { const r = await api.me(); S.wallet = r.wallet; S.inv = r.inventory; S.user = r.user; } catch { /* bỏ qua */ } }
    else msg = 'Chưa được rồi, bé thử lại nhé!';
    good = false; sfx.bad(); resetPreview(); if (sel) { setPreview(sel); } draw();
  }
  function setPreview(it) { if (it.slot === 'base') pvBase = it.img; else pv[it.slot] = it.id; }
  async function equip(it) {
    const r = await api.equip(it.slot, it.slot === 'base' && it.free ? it.img : it.id);
    S.user = { ...S.user, ...r.user }; S.inv = r.inventory;
  }
  async function act1(a) {
    if (busy || !sel) return; busy = true; msg = ''; good = true; const it = sel;
    try {
      if (a === 'off') { const r = await api.equip(it.slot, null); S.user = { ...S.user, ...r.user }; S.inv = r.inventory; sfx.tap(); delete pv[it.slot]; }
      else if (a === 'wear') { await equip(it); sfx.good(); msg = 'Đẹp quá!'; }
      else if (a === 'buy') {
        const r = await api.buy(it.id); S.wallet = r.wallet; S.inv = r.inventory;
        await equip(it); sfx.win(); confetti(36); msg = 'Mua được rồi! Bé mặc đẹp quá!';
      }
      resetPreview(); draw();
    } catch (e) { await fail(e); }
    busy = false;
  }

  $('#back', el).onclick = ctx.onBack;
  $('#tabs', el).onclick = e => {
    const t = e.target.closest('.sh-tab'); if (!t || t.dataset.s === tab) return;
    tab = S.shopTab = t.dataset.s; sel = null; msg = ''; resetPreview(); sfx.tap(); draw();
  };
  $('#grid', el).onclick = e => {
    const b = e.target.closest('.sh-it'); if (!b) return;
    sel = listOf(tab).find(i => i.id === b.dataset.id); msg = ''; good = false;
    resetPreview(); setPreview(sel); speak(sel.name); sfx.tap(); draw();
  };
  draw();
}
