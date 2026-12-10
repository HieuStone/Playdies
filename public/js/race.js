// Chế độ chạy đua nhiều người: phòng chờ (mã phòng/liên kết mời), chạy đua theo câu hỏi, bảng xếp hạng.
// Server giữ câu hỏi + đáp án và tính thời gian, client chỉ hiển thị (xem server/server.js, raceApi).
import { api } from './api.js';
import { $, $$, tw, sleep, confetti, esc } from './ui.js';
import { sfx } from './audio.js';
import { avatarHtml } from './avatar.js';
import { mountTopicPicker, renderQuestion } from './games.js';
import { mountRace3d } from './race3d.js';

let es = null; // EventSource hiện tại

const fmt = ms => (ms / 1000).toFixed(1) + 's';
const medal = r => ['🥇', '🥈', '🥉'][r - 1] || `#${r}`;
const topicLabel = (t, picked) => t === 'random' ? (picked ? `${tw(picked.img)} ${esc(picked.name)} (ngẫu nhiên)` : `${tw('1f3b2')} Ngẫu nhiên`) : t ? `${tw(t.img)} ${esc(t.name)}` : '';

export function raceHome(ctx, { join, error } = {}) {
  const { S, screen, bar, onBack } = ctx;
  const el = screen(`
    ${bar(`<button class="btn blue sm" id="back">◀ Bản đồ</button>`)}
    <h1>${tw('1f3c1')} Chạy đua</h1>
    <div class="guide"><div class="face">${avatarHtml(S.user.avatar, S.inv.equipped)}</div>
      <div class="bubble">Mời bạn bè vào phòng rồi cùng chạy! Gặp câu hỏi tiếng Anh thì trả lời thật nhanh, ai trả lời nhanh sẽ về đích sớm hơn!</div></div>
    <div class="panel gm-setup">
      <button class="btn green" id="mk">Tạo phòng mới ${tw('1f3e0')}</button>
      <div class="gm-or">hoặc vào phòng của bạn</div>
      <form id="jf" class="gm-join"><input id="code" maxlength="4" autocapitalize="characters" autocomplete="off" placeholder="MÃ PHÒNG" value="${esc(join || '')}">
        <button class="btn blue" id="jb">Vào ▶</button></form>
      <div class="err" id="err">${esc(error || '')}</div></div>`, 'sky', ['2601', '2600']);
  $('#back', el).onclick = onBack;
  const go = async fn => {
    $$('button', el).forEach(b => b.disabled = true);
    try { const r = await fn(); sfx.good(); raceRoom(ctx, r.code); }
    catch (e) { if (e.status === 401) { S.user = null; return ctx.onLogout(); } $('#err', el).textContent = e.status === 404 && !join ? 'Máy chủ chưa có chế độ chạy đua: hãy tắt và chạy lại "npm start" rồi tải lại trang (Ctrl+F5).' : e.message; $$('button', el).forEach(b => b.disabled = false); sfx.bad(); }
  };
  $('#mk', el).onclick = () => go(() => api.raceCreate('random'));
  $('#jf', el).onsubmit = e => { e.preventDefault(); go(() => api.raceJoin($('#code', el).value.trim().toUpperCase())); };
  if (join) $('#jf', el).requestSubmit();
}

/* Vào phòng: mở kênh SSE, mọi thay đổi của phòng đều đến dạng ảnh chụp trạng thái */
function raceRoom(ctx, code) {
  const { S, screen, bar, onBack } = ctx;
  if (es) es.close();
  let R = null, Q = null, skew = 0, view = '', gone = false;
  let run = null; // trạng thái màn đua
  const me = () => R.players.find(p => p.id === S.user.id);
  const isHost = () => R.host === S.user.id;
  const serverNow = () => Date.now() + skew;
  const leave = async () => {
    gone = true; es?.close(); es = null; run?.stop();
    try { await api.raceLeave(code); } catch { /* đã rời */ }
    onBack();
  };

  es = new EventSource(`/api/race/events?code=${encodeURIComponent(code)}`);
  es.onmessage = ev => {
    const d = JSON.parse(ev.data);
    R = d.room; Q = d.questions; skew = R.now - Date.now();
    render();
  };
  es.onerror = () => {
    if (gone) return;
    if (es.readyState === EventSource.CLOSED) { gone = true; es = null; run?.stop(); raceHome(ctx, { error: 'Mất kết nối với phòng. Thử vào lại nhé!' }); }
  };

  function render() {
    if (gone || !R) return;
    if (R.state === 'lobby') { run?.stop(); run = null; view = 'lobby'; return lobby(); }
    if (R.state === 'racing') {
      const key = 'race' + R.startAt;
      if (view !== key) { view = key; run = startRace(); }
      return run.update();
    }
    if (R.state === 'done') {
      if (view !== 'done') { view = 'done'; run?.stop(); run = null; results(); api.me().then(r => { S.wallet = r.wallet; }).catch(() => {}); }
      else results(true);
    }
  }

  /* ----- phòng chờ ----- */
  function lobby() {
    const host = isHost(), link = `${location.origin}${location.pathname}?room=${R.code}`;
    const el = screen(`
      ${bar(`<button class="btn blue sm" id="back">◀ Rời phòng</button>`, true)}
      <h1>${tw('1f3e0')} Phòng chạy đua</h1>
      <div class="panel gm-room">
        <div class="gm-code" title="Mã phòng">${R.code}</div>
        <div class="row"><button class="btn pink sm" id="cp">${tw('1f517')} Chép liên kết mời bạn</button></div>
        <small class="gm-note">Bạn bè mở game, bấm "Chạy đua" rồi nhập mã <b>${R.code}</b> (tối đa 8 người).</small>
        <div class="gm-players">${R.players.map(p => `<div class="gm-pl ${p.connected ? '' : 'off'}">
          <div class="gm-pav">${avatarHtml(p.avatar, p.equipped, { size: '58px' })}</div><b>${esc(p.name)}</b>${p.id === R.host ? `<span class="gm-host">${tw('1f451')}</span>` : ''}</div>`).join('')}</div>
        <div class="gm-topiclbl">Chủ đề: <b>${topicLabel(R.topic)}</b></div>
        ${host ? '<div id="tp" class="gm-tp"></div>' : '<p class="gm-wait">Chờ chủ phòng chọn chủ đề và bắt đầu…</p>'}
        ${host ? `<div class="row"><button class="btn green" id="go">Bắt đầu chạy! ${tw('1f3c3')}</button></div>
          ${R.players.length < 2 ? '<small class="gm-note">Chạy một mình sẽ không nhận xu. Mời thêm bạn nhé!</small>' : ''}` : ''}
        <div class="err" id="err"></div></div>`, 'sky', ['2601', '2600']);
    $('#back', el).onclick = leave;
    $('#cp', el).onclick = async () => {
      try { await navigator.clipboard.writeText(link); $('#cp', el).innerHTML = '✓ Đã chép!'; }
      catch { prompt('Chép liên kết này gửi cho bạn bè:', link); }
      sfx.tap();
    };
    if (host) {
      mountTopicPicker($('#tp', el), ctx.S.data.worlds, { value: R.topic === 'random' ? 'random' : R.topic?.id, onChange: v => api.raceTopic(code, v).catch(() => {}) });
      $('#go', el).onclick = async () => {
        $('#go', el).disabled = true;
        try { await api.raceStart(code); } catch (e) { $('#err', el).textContent = e.message; $('#go', el).disabled = false; }
      };
    }
  }

  /* ----- đường đua ----- */
  function startRace() {
    const total = R.total, ownId = S.user.id;
    const topic = R.picked || R.topic;
    const lanesHtml = () => R.players.map(p => `<div class="gm-lane ${p.id === ownId ? 'me' : ''}" data-id="${p.id}">
        <span class="gm-nm">${esc(p.name)}</span>
        <div class="gm-lt">${Array.from({ length: total }, (_, i) => `<span class="gm-flag" style="left:${(i + .62) / total * 88}%">${tw('1f6a7')}</span>`).join('')}
          <span class="gm-end">${tw('1f3c1')}</span>
          <div class="gm-run" style="left:0">${avatarHtml(p.avatar, p.equipped, { size: '46px' })}<i class="gm-rk"></i></div></div></div>`).join('');
    const el = screen(`
      ${bar(`<button class="btn blue sm" id="back">✖ Rời đua</button>`, true)}
      <div class="gm-rhead"><span>${topicLabel(topic)}</span><b id="tm">0.0s</b></div>
      <div class="gm-r3d" id="r3d" style="height:${Math.round(Math.min(580, Math.max(300, innerWidth / 2.6) + Math.max(0, R.players.length - 4) * 48))}px"></div>
      <div class="gm-lanes">${lanesHtml()}</div>
      <div id="qw" class="gm-qwrap"></div><div class="gm-count" id="cd"></div>`, 'sky', ['2601']);
    $('#back', el).onclick = () => { if (confirm('Rời cuộc đua nhé?')) leave(); };
    const qw = $('#qw', el), cd = $('#cd', el), tm = $('#tm', el);
    let v3 = null; // đường đua 3D (nếu có WebGL); không được thì dùng các làn 2D bên dưới
    mountRace3d($('#r3d', el), R.players, total, ownId, R.lockMs).then(v => { if (stopped) return v.dispose(); v3 = v; el.classList.add('r3on'); v.update(R.players); }).catch(() => { $('#r3d', el).remove(); });
    let myPos = me()?.pos || 0, shown = -1, started = false, stopped = false, ctl = null;

    const showQ = () => {
      if (stopped) return;
      if (myPos >= total) { qw.innerHTML = `<div class="gm-q gm-fin"><b>🏁 Bạn về đích rồi!</b><small>Chờ các bạn khác…</small></div>`; return; }
      if (shown === myPos) return;
      shown = myPos;
      const idx = myPos;
      ctl = renderQuestion(qw, Q[idx], async i => {
        let r;
        try { r = await api.raceAnswer(code, idx, i); }
        catch (e) { return null; }
        if (r.ok) {
          sfx.good(); myPos = r.pos; setTimeout(showQ, 700); return true;
        }
        sfx.bad(); ctl.lock(r.lock); return false;
      });
    };
    const tick = setInterval(() => {
      const left = R.startAt - serverNow(), p = me();
      if (left > 0) { cd.textContent = Math.ceil(left / 1000); cd.className = 'gm-count on'; tm.textContent = '0.0s'; return; }
      if (!started) { started = true; cd.textContent = 'GO!'; cd.className = 'gm-count on go'; sfx.win(); setTimeout(() => cd.className = 'gm-count', 700); showQ(); }
      tm.textContent = p?.finished ? fmt(p.ms) : fmt(serverNow() - R.startAt);
    }, 100);

    return {
      update() {
        v3?.update(R.players);
        const have = new Set($$('.gm-lane', el).map(l => l.dataset.id));
        if (R.players.some(p => !have.has(String(p.id)))) $('.gm-lanes', el).innerHTML = lanesHtml(); // hiếm: danh sách đổi
        for (const p of R.players) {
          const lane = $(`.gm-lane[data-id="${p.id}"]`, el); if (!lane) continue;
          const run = $('.gm-run', lane);
          run.style.left = (p.finished ? 88 : p.pos / total * 88) + '%';
          lane.classList.toggle('fin', p.finished); lane.classList.toggle('off', !p.connected && !p.finished);
          $('.gm-rk', run).textContent = p.finished ? medal(p.rank) : '';
          if (p.id === ownId && p.wrong > 0) lane.dataset.wrong = p.wrong;
        }
      },
      stop() { stopped = true; clearInterval(tick); ctl?.done(); v3?.dispose(); },
    };
  }

  /* ----- kết quả ----- */
  function results(refresh) {
    const ps = [...R.players].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99)), mine = me(), host = isHost();
    const el = screen(`
      <div class="result gm-results"><h2>${mine?.rank === 1 ? 'Bạn về nhất! 🏆' : 'Kết quả cuộc đua'}</h2>
        <div class="gm-board">${ps.map(p => `<div class="gm-row ${p.id === S.user.id ? 'me' : ''}">
          <span class="gm-rank">${p.rank ? medal(p.rank) : '–'}</span><span class="gm-pav">${avatarHtml(p.avatar, p.equipped, { size: '48px' })}</span>
          <b>${esc(p.name)}</b><span class="gm-time">${p.finished ? fmt(p.ms) : 'chưa về đích'}</span>
          <small>sai ${p.wrong}</small>${p.coins ? `<span class="gm-coin">+${p.coins} ${tw(S.shop.currency.icon)}</span>` : ''}</div>`).join('')}</div>
        ${R.players.length < 2 ? '<p>Chạy một mình nên không có xu thưởng. Mời bạn cùng chơi nhé!</p>' : ''}
        <div class="row">${host ? '<button class="btn green" id="again">Chơi ván nữa 🔄</button>' : '<small class="gm-note">Chờ chủ phòng chơi ván mới…</small>'}
          <button class="btn blue" id="out">Rời phòng</button></div></div>`);
    if (!refresh) { confetti(mine?.rank === 1 ? 60 : 20); mine?.rank === 1 ? sfx.win() : sfx.good(); }
    $('#out', el).onclick = leave;
    if (host) $('#again', el).onclick = () => api.raceAgain(code).catch(() => {});
  }
}

export { raceRoom };
