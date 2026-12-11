// Server không phụ thuộc thư viện ngoài: node:http + node:sqlite + node:crypto
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { buildQuestions, publicQuestion } from '../public/js/qbank.js';
import { setupAdmin } from './admin.js';

const PORT = process.env.PORT || 3000;
const ROOT = path.resolve(import.meta.dirname, '../public');
const db = new DatabaseSync(process.env.DB_FILE || path.resolve(import.meta.dirname, '../data.db'));
db.exec(`
  CREATE TABLE IF NOT EXISTS users(
    id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
    avatar TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions(
    token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS progress(
    user_id INTEGER PRIMARY KEY, data TEXT NOT NULL, updated INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS wallet(
    user_id INTEGER PRIMARY KEY, coins INTEGER NOT NULL DEFAULT 0, streak INTEGER NOT NULL DEFAULT 0, last_claim TEXT,
    day_key TEXT, day_quests INTEGER NOT NULL DEFAULT 0, day_goal_claimed INTEGER NOT NULL DEFAULT 0, day_replay_coins INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS inventory(user_id INTEGER NOT NULL, item_id TEXT NOT NULL, PRIMARY KEY(user_id,item_id));
  CREATE TABLE IF NOT EXISTS equipped(user_id INTEGER NOT NULL, slot TEXT NOT NULL, item_id TEXT NOT NULL, PRIMARY KEY(user_id,slot));
  CREATE TABLE IF NOT EXISTS gifts(
    id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, coins INTEGER NOT NULL, message TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS tx(
    id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, ts INTEGER NOT NULL, delta INTEGER NOT NULL, reason TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS tx_user ON tx(user_id, id);
  CREATE INDEX IF NOT EXISTS gifts_user ON gifts(user_id, id);
  CREATE TABLE IF NOT EXISTS parent_accounts(
    id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, name TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS parent_sessions(token TEXT PRIMARY KEY, parent_id INTEGER NOT NULL, created INTEGER NOT NULL);
`);

// Tài khoản của bé thuộc về một phụ huynh (users.parent_id). Chuyển dữ liệu từ bản cũ (bảng parents gắn 1-1 với bé) nếu có.
if (!db.prepare("SELECT 1 FROM pragma_table_info('users') WHERE name='parent_id'").get()) db.exec('ALTER TABLE users ADD COLUMN parent_id INTEGER');
if (db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='parents'").get()) {
  for (const o of db.prepare('SELECT * FROM parents').all()) {
    db.prepare('INSERT OR IGNORE INTO parent_accounts(username,name,salt,hash,created) VALUES(?,?,?,?,?)').run(o.username, o.name, o.salt, o.hash, o.created);
    db.prepare('UPDATE users SET parent_id=? WHERE id=?').run(db.prepare('SELECT id FROM parent_accounts WHERE username=?').get(o.username).id, o.user_id);
  }
  db.exec('DROP TABLE parents; DELETE FROM parent_sessions;');
}

const AVATARS = ['1f43b', '1f43c', '1f98a', '1f438', '1f42f', '1f428'];
const SESSION_MS = 30 * 24 * 3600 * 1000;
// Triển khai thật: COOKIE_SECURE=1 (khi chạy sau HTTPS) và TRUST_PROXY=1 (khi đứng sau reverse proxy, để giới hạn tốc độ theo IP thật)
const COOKIE_SECURE = process.env.COOKIE_SECURE === '1' ? '; Secure' : '';
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon' };

const worlds = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/worlds.json'), 'utf8'));
const dialoguesData = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/dialogues.json'), 'utf8'));
const validQuest = new Set();
for (const w of worlds.worlds) for (const q of worlds.questTemplate) validQuest.add(`${w.id}:${q.id}`);

/* ---------- tiện ích ---------- */
const hash = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
const emptyProgress = () => ({ stars: {}, words: {} });
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(s => s.trim().split('=')).filter(a => a[0]));
function send(res, code, obj, headers = {}) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(obj));
}
function body(req) {
  return new Promise((ok, bad) => {
    let s = '';
    req.on('data', c => { s += c; if (s.length > 20000) { bad(new Error('too big')); req.destroy(); } });
    req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { bad(e); } });
  });
}
const hits = new Map(); // giới hạn tốc độ đăng nhập/đăng ký theo IP
function limited(req) {
  const ip = (TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress, now = Date.now();
  const a = (hits.get(ip) || []).filter(t => now - t < 60000);
  a.push(now); hits.set(ip, a);
  return a.length > (Number(process.env.RATE_MAX) || 15);
}
const clientIp = req => (TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress;
function getUser(req) {
  const t = cookies(req).sid;
  if (!t) return null;
  const s = db.prepare('SELECT user_id, created FROM sessions WHERE token=?').get(t);
  if (!s || Date.now() - s.created > SESSION_MS) return null;
  return db.prepare('SELECT id, username, name, avatar FROM users WHERE id=? AND disabled=0').get(s.user_id) || null;
}
function getProgress(uid) {
  const r = db.prepare('SELECT data FROM progress WHERE user_id=?').get(uid);
  return r ? JSON.parse(r.data) : emptyProgress();
}

/* ---------- xu / cửa hàng ---------- */
let shopCache = { mtime: 0, data: null, items: new Map() };
function shop() { // đọc lại shop.json khi tệp đổi
  const f = path.join(ROOT, 'data/shop.json');
  const m = fs.statSync(f).mtimeMs;
  if (!shopCache.data || m !== shopCache.mtime) {
    const data = JSON.parse(fs.readFileSync(f, 'utf8'));
    shopCache = { mtime: m, data, items: new Map(data.items.map(i => [i.id, i])) };
  }
  return shopCache;
}
const VN_MS = 7 * 3600 * 1000, DAY_MS = 86400000;
const dayKey = (t = Date.now()) => new Date(t + VN_MS).toISOString().slice(0, 10);
const dayStart = key => Date.parse(key + 'T00:00:00+07:00');
function tx(fn) { // transaction; node:sqlite đồng bộ nên không bị xen kẽ giữa các request
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
function getWallet(uid) { // tạo dòng ví khi cần + reset bộ đếm ngày
  const today = dayKey();
  db.prepare('INSERT OR IGNORE INTO wallet(user_id) VALUES(?)').run(uid);
  const w = db.prepare('SELECT * FROM wallet WHERE user_id=?').get(uid);
  if (w.day_key !== today) {
    db.prepare('UPDATE wallet SET day_key=?, day_quests=0, day_goal_claimed=0, day_replay_coins=0 WHERE user_id=?').run(today, uid);
    Object.assign(w, { day_key: today, day_quests: 0, day_goal_claimed: 0, day_replay_coins: 0 });
  }
  return w;
}
function addCoins(uid, delta, reason) {
  db.prepare('UPDATE wallet SET coins=coins+? WHERE user_id=?').run(delta, uid);
  db.prepare('INSERT INTO tx(user_id,ts,delta,reason) VALUES(?,?,?,?)').run(uid, Date.now(), delta, reason);
}
function loginPlan(w) { // streak dự kiến nếu nhận hôm nay
  const today = dayKey(), yesterday = dayKey(Date.now() - DAY_MS);
  const next = w.last_claim === yesterday || w.last_claim === today ? w.streak + 1 : 1;
  return { canClaim: w.last_claim !== today, next };
}
function walletOf(uid) {
  const w = getWallet(uid), E = shop().data.economy, plan = loginPlan(w);
  const days = E.loginStreak;
  return {
    coins: w.coins, streak: w.streak, canClaim: plan.canClaim, nextLoginCoins: days[(plan.next - 1) % days.length], nextDay: ((plan.next - 1) % days.length) + 1,
    daily: { done: w.day_quests, goal: E.dailyGoalQuests, claimed: !!w.day_goal_claimed },
    pendingGifts: db.prepare('SELECT id,coins,message,created FROM gifts WHERE user_id=? AND seen=0 ORDER BY id').all(uid)
      .map(g => ({ id: Number(g.id), coins: g.coins, message: g.message, created: g.created })),
  };
}
function inventoryOf(uid) {
  const eq = {};
  for (const r of db.prepare('SELECT slot,item_id FROM equipped WHERE user_id=?').all(uid)) eq[r.slot] = r.item_id;
  return { owned: db.prepare('SELECT item_id FROM inventory WHERE user_id=? ORDER BY rowid').all(uid).map(r => r.item_id), equipped: eq };
}
const avatarOf = uid => db.prepare('SELECT id, username, name, avatar FROM users WHERE id=?').get(uid);
// Phụ huynh có tài khoản riêng (parent_accounts), cookie psid tách khỏi cookie sid của bé. Bé chỉ do phụ huynh tạo.
const MAX_CHILDREN = 6;
const parentFails = new Map(); // "ip|username" -> {n, until}: khóa tạm khi sai mật khẩu nhiều lần
const cookieStr = (name, v, age) => `${name}=${v}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${COOKIE_SECURE}`;
function getParent(req) {
  const t = cookies(req).psid;
  if (!t) return null;
  const s = db.prepare('SELECT parent_id, created FROM parent_sessions WHERE token=?').get(t);
  if (!s || Date.now() - s.created > SESSION_MS) return null;
  return db.prepare('SELECT id, username, name FROM parent_accounts WHERE id=? AND disabled=0').get(s.parent_id) || null;
}
function startParentSession(res, p) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('DELETE FROM parent_sessions WHERE created<?').run(Date.now() - SESSION_MS);
  db.prepare('INSERT INTO parent_sessions(token,parent_id,created) VALUES(?,?,?)').run(token, p.id, Date.now());
  send(res, 200, { parent: { name: p.name, username: p.username }, children: childrenOf(p.id) },
    { 'Set-Cookie': [cookieStr('psid', token, SESSION_MS / 1000), cookieStr('sid', '', 0)] });
}
function childrenOf(pid) {
  return db.prepare('SELECT id, username, name, avatar FROM users WHERE parent_id=? ORDER BY id').all(pid).map(c => {
    const pr = db.prepare('SELECT data, updated FROM progress WHERE user_id=?').get(c.id), p = pr ? JSON.parse(pr.data) : emptyProgress();
    return { id: Number(c.id), username: c.username, name: c.name, avatar: c.avatar, lastPlayed: pr ? pr.updated : null, coins: getWallet(c.id).coins,
      totalStars: Object.values(p.stars || {}).reduce((s, n) => s + n, 0), wordsLearned: Object.values(p.words || {}).filter(v => v.ok > 0).length };
  });
}
const validPass = (pw, min) => pw.length >= min && pw.length <= 64;
function startSession(res, uid, user) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions(token,user_id,created) VALUES(?,?,?)').run(token, uid, Date.now());
  send(res, 200, { user, progress: getProgress(uid), wallet: walletOf(uid), inventory: inventoryOf(uid) },
    { 'Set-Cookie': [cookieStr('sid', token, SESSION_MS / 1000), cookieStr('psid', '', 0)] });
}


/* ---------- trò chơi: thưởng xu + phòng đua nhiều người ---------- */
// Xu từ trò chơi có trần mỗi ngày (economy.gameDailyCap) vì kết quả do máy bé gửi lên.
function awardGame(uid, want, label) {
  const E = shop().data.economy, t0 = dayStart(dayKey());
  getWallet(uid);
  const used = db.prepare("SELECT COALESCE(SUM(delta),0) s FROM tx WHERE user_id=? AND ts>=? AND delta>0 AND reason LIKE 'Game:%'").get(uid, t0).s;
  const give = Math.max(0, Math.min(want, (E.gameDailyCap ?? 60) - used));
  if (give > 0) addCoins(uid, give, 'Game: ' + label);
  return give;
}
const worldById = id => worlds.worlds.find(w => w.id === id);
const topicInfo = id => { const w = worldById(id); return w ? { id: w.id, name: w.name, vi: w.vi, img: w.guide.img, grade: w.grade || 0 } : null; };

const RACE = { MAX: 8, TOTAL: 10, LOCK_MS: Number(process.env.RACE_LOCK_MS) || 2500, COUNTDOWN_MS: 3500, GRACE_MS: 30000, MAX_MS: 5 * 60000 };
const rooms = new Map(), roomOf = new Map(); // code -> room, userId -> code
const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode() { for (;;) { const c = Array.from({ length: 4 }, () => CODE_CH[crypto.randomInt(CODE_CH.length)]).join(''); if (!rooms.has(c)) return c; } }

function racePublic(r) {
  const players = [...r.players.values()].map(p => ({ id: p.id, name: p.name, avatar: p.avatar, equipped: p.equipped, pos: p.pos, wrong: p.wrong,
    finished: p.finishMs !== null, ms: p.finishMs, rank: p.rank, connected: p.conn.size > 0, coins: p.coins }));
  return { code: r.code, host: r.host, state: r.state, topic: r.topicId === 'random' ? 'random' : topicInfo(r.topicId), total: r.questions.length || RACE.TOTAL,
    picked: r.state !== 'lobby' && r.pickedId ? topicInfo(r.pickedId) : null, startAt: r.startAt, now: Date.now(), players, lockMs: RACE.LOCK_MS };
}
function raceBroadcast(r) {
  const msg = `data: ${JSON.stringify({ room: racePublic(r), questions: r.state === 'lobby' ? null : r.questions.map(publicQuestion) })}\n\n`;
  for (const p of r.players.values()) for (const res of p.conn) res.write(msg);
}
function raceLeave(uid) {
  const code = roomOf.get(uid), r = rooms.get(code);
  roomOf.delete(uid);
  if (!r) return;
  const p = r.players.get(uid);
  if (p) for (const c of p.conn) { try { c.end(); } catch { /* đã đóng */ } }
  r.players.delete(uid);
  if (!r.players.size) { rooms.delete(code); return; }
  if (r.host === uid) r.host = [...r.players.keys()][0];
  raceBroadcast(r);
  if (r.state === 'racing') raceMaybeEnd(r);
}
function raceMaybeEnd(r, force = false) {
  if (r.state !== 'racing') return;
  const ps = [...r.players.values()], now = Date.now();
  const live = ps.filter(p => p.finishMs === null && p.conn.size > 0);
  const firstDone = ps.filter(p => p.finishMs !== null).map(p => p.finishMs).sort((a, b) => a - b)[0];
  const timeUp = now - r.startAt > RACE.MAX_MS || (firstDone !== undefined && now - r.startAt - firstDone > RACE.GRACE_MS);
  if (!force && live.length && !timeUp) return;
  r.state = 'done';
  const startedCount = ps.length;
  for (const p of ps) {
    if (p.finishMs === null || startedCount < 2) continue; // phòng 1 người không có thưởng đua
    const E = shop().data.economy, table = E.raceRankCoins || [14, 9, 6, 4];
    p.coins = tx(() => awardGame(p.id, (table[p.rank - 1] ?? (E.raceFinishCoins ?? 2)), 'Chạy đua'));
  }
  raceBroadcast(r);
}
setInterval(() => { // dọn phòng, kết thúc ván quá hạn
  const now = Date.now();
  for (const r of rooms.values()) {
    if (r.state === 'racing') raceMaybeEnd(r);
    for (const p of [...r.players.values()]) if (!p.conn.size && now - p.lastSeen > 15000 && r.state !== 'racing') raceLeave(p.id);
    if (rooms.has(r.code) && now - r.touched > 30 * 60000) { for (const p of [...r.players.keys()]) raceLeave(p); }
  }
}, 5000).unref();

async function raceApi(req, res, url, route, user) {
  const room = code => { const r = rooms.get(String(code || '').toUpperCase()); return r && r.players.has(user.id) ? r : null; };
  const join = (r) => {
    if (roomOf.get(user.id) && roomOf.get(user.id) !== r.code) raceLeave(user.id);
    const inv = inventoryOf(user.id);
    if (!r.players.has(user.id)) r.players.set(user.id, { id: user.id, name: user.name, avatar: user.avatar, equipped: inv.equipped, pos: 0, wrong: 0, lock: 0, finishMs: null, rank: null, coins: 0, conn: new Set(), lastSeen: Date.now() });
    roomOf.set(user.id, r.code);
  };
  if (route === 'POST /api/race/create') {
    const b = await body(req);
    const topic = b.topic === 'random' || !worldById(b.topic) ? 'random' : b.topic;
    if (roomOf.has(user.id)) raceLeave(user.id);
    const r = { code: newCode(), host: user.id, topicId: topic, state: 'lobby', players: new Map(), questions: [], startAt: 0, touched: Date.now() };
    rooms.set(r.code, r); join(r);
    return send(res, 200, { code: r.code });
  }
  if (route === 'POST /api/race/join') {
    const b = await body(req), r = rooms.get(String(b.code || '').trim().toUpperCase());
    if (!r) return send(res, 404, { error: 'Không tìm thấy phòng này. Kiểm tra lại mã nhé!' });
    if (!r.players.has(user.id)) {
      if (r.state !== 'lobby') return send(res, 409, { error: 'Phòng này đã bắt đầu chạy rồi. Đợi ván sau nhé!' });
      if (r.players.size >= RACE.MAX) return send(res, 409, { error: 'Phòng đã đầy.' });
    }
    join(r); r.touched = Date.now(); raceBroadcast(r);
    return send(res, 200, { code: r.code });
  }
  if (route === 'GET /api/race/events') {
    const r = room(url.searchParams.get('code'));
    if (!r) return send(res, 404, { error: 'Bạn không ở trong phòng này.' });
    const p = r.players.get(user.id);
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    p.conn.add(res); p.lastSeen = Date.now();
    const beat = setInterval(() => res.write(': hb\n\n'), 20000);
    req.on('close', () => { clearInterval(beat); p.conn.delete(res); p.lastSeen = Date.now(); if (rooms.has(r.code)) { raceBroadcast(r); if (r.state === 'racing') raceMaybeEnd(r); } });
    res.write(`data: ${JSON.stringify({ room: racePublic(r), questions: r.state === 'lobby' ? null : r.questions.map(publicQuestion) })}\n\n`);
    raceBroadcast(r);
    return;
  }
  const b = (route.startsWith('POST') ? await body(req) : {});
  const r = room(b.code);
  if (!r) return send(res, 404, { error: 'Bạn không ở trong phòng này.' });
  r.touched = Date.now();
  if (route === 'POST /api/race/leave') { raceLeave(user.id); return send(res, 200, { ok: true }); }
  if (route === 'POST /api/race/topic') {
    if (r.host !== user.id || r.state !== 'lobby') return send(res, 403, { error: 'Chỉ chủ phòng mới đổi được chủ đề.' });
    r.topicId = b.topic === 'random' || !worldById(b.topic) ? 'random' : b.topic;
    raceBroadcast(r); return send(res, 200, { ok: true });
  }
  if (route === 'POST /api/race/start' || route === 'POST /api/race/again') {
    if (r.host !== user.id) return send(res, 403, { error: 'Chỉ chủ phòng mới bắt đầu được.' });
    if (route.endsWith('again')) {
      if (r.state !== 'done') return send(res, 409, { error: 'Ván chưa kết thúc.' });
      for (const p of r.players.values()) Object.assign(p, { pos: 0, wrong: 0, lock: 0, finishMs: null, rank: null, coins: 0 });
      r.state = 'lobby'; r.questions = []; raceBroadcast(r); return send(res, 200, { ok: true });
    }
    if (r.state !== 'lobby') return send(res, 409, { error: 'Ván đang chạy.' });
    let wl; r.pickedId = null;
    if (r.topicId === 'random') { // chủ đề ngẫu nhiên: bốc 1 thế giới bất kỳ
      const all = worlds.worlds; wl = [all[crypto.randomInt(all.length)]]; r.pickedId = wl[0].id;
    } else wl = [worldById(r.topicId)];
    for (const [id, p] of r.players) if (!p.conn.size) { r.players.delete(id); roomOf.delete(id); } // bỏ người đã rời trước giờ chạy
    r.questions = buildQuestions(wl, dialoguesData, RACE.TOTAL);
    r.state = 'racing'; r.startAt = Date.now() + RACE.COUNTDOWN_MS;
    for (const p of r.players.values()) Object.assign(p, { pos: 0, wrong: 0, lock: 0, finishMs: null, rank: null, coins: 0 });
    raceBroadcast(r); return send(res, 200, { ok: true });
  }
  if (route === 'POST /api/race/answer') {
    const p = r.players.get(user.id), now = Date.now();
    if (r.state !== 'racing' || now < r.startAt || p.finishMs !== null) return send(res, 409, { error: 'Chưa thể trả lời.' });
    const q = r.questions[p.pos];
    if (!q || b.q !== p.pos || !Number.isInteger(b.choice) || b.choice < 0 || b.choice >= q.choices.length) return send(res, 409, { error: 'Câu hỏi không khớp.' });
    if (now < p.lock) return send(res, 429, { error: 'Chờ chút nhé!', wait: p.lock - now });
    if (b.choice !== q.a) {
      p.wrong++; p.lock = now + RACE.LOCK_MS; raceBroadcast(r);
      return send(res, 200, { ok: false, lock: RACE.LOCK_MS });
    }
    p.pos++;
    if (p.pos >= r.questions.length) {
      p.finishMs = now - r.startAt;
      p.rank = [...r.players.values()].filter(x => x.finishMs !== null).length;
    }
    raceBroadcast(r);
    send(res, 200, { ok: true, pos: p.pos });
    if (p.finishMs !== null) raceMaybeEnd(r);
    return;
  }
  return send(res, 404, { error: 'Không tìm thấy' });
}

/* ---------- API ---------- */
function reportOf(c) {
    const u = db.prepare('SELECT * FROM users WHERE id=?').get(c.id);
    const wd = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/worlds.json'), 'utf8')); // đọc lại để theo kịp thế giới mới
    const pr = db.prepare('SELECT data, updated FROM progress WHERE user_id=?').get(c.id);
    const p = pr ? JSON.parse(pr.data) : emptyProgress();
    const bossQ = wd.questTemplate.find(q => q.type === 'boss');
    const ws = wd.worlds.map(w => {
      const quests = wd.questTemplate.map(q => ({ id: q.id, title: q.title, vi: q.vi, type: q.type, stars: p.stars[`${w.id}:${q.id}`] || 0 }));
      return {
        id: w.id, name: w.name, vi: w.vi, theme: w.theme, icon: w.guide?.img,
        stars: quests.reduce((s, q) => s + q.stars, 0), maxStars: quests.length * 3,
        todo: quests.filter(q => q.stars === 0), quests,
        bossDone: bossQ ? (p.stars[`${w.id}:${bossQ.id}`] || 0) >= 2 : false,
      };
    });
    const wl = getWallet(c.id), inv = inventoryOf(c.id);
    const words = Object.entries(p.words || {});
    const weak = words.filter(([, v]) => v.miss > v.ok)
      .sort((x, y) => (y[1].miss - y[1].ok) - (x[1].miss - x[1].ok))
      .slice(0, 15).map(([en, v]) => ({ en, ok: v.ok, miss: v.miss }));
    return {
      name: c.name, avatar: c.avatar, created: u.created, lastPlayed: pr ? pr.updated : null,
      totalStars: Object.values(p.stars || {}).reduce((s, n) => s + n, 0),
      wordsLearned: words.filter(([, v]) => v.ok > 0).length, weakWords: weak, worlds: ws,
      coins: wl.coins, streak: wl.streak, lastClaim: wl.last_claim || null,
      recentTx: db.prepare('SELECT ts,delta,reason FROM tx WHERE user_id=? ORDER BY id DESC LIMIT 20').all(c.id),
      recentGifts: db.prepare('SELECT coins,message,created,seen FROM gifts WHERE user_id=? ORDER BY id DESC LIMIT 10').all(c.id),
      ownedCount: inv.owned.length, equipped: inv.equipped,
    };
}

const adminApi = setupAdmin(db, { hash, send, body, cookies, limited, ip: clientIp, tx, addCoins, getWallet, reportOf, childrenOf, inventoryOf, COOKIE_SECURE, AVATARS });

async function api(req, res, url) {
  const route = req.method + ' ' + url.pathname;
  if (url.pathname.startsWith('/api/admin/')) return adminApi(req, res, url, route);

  // Bé không tự tạo tài khoản được: tài khoản của bé do phụ huynh tạo trong màn Phụ huynh (POST /api/parent/children)
  if (route === 'POST /api/register') return send(res, 403, { error: 'Tài khoản của bé do ba mẹ tạo. Hãy nhờ ba mẹ vào mục Phụ huynh nhé!' });

  if (route === 'POST /api/login') {
    if (limited(req)) return send(res, 429, { error: 'Thử lại sau ít phút nhé.' });
    const b = await body(req);
    const u = db.prepare('SELECT * FROM users WHERE username=?').get(String(b.username || '').trim().toLowerCase());
    const bad = () => send(res, 401, { error: 'Sai tên đăng nhập hoặc mật khẩu.' });
    if (!u) return bad();
    if (u.disabled) return send(res, 403, { error: 'Tài khoản này đang bị khóa. Hãy nhờ ba mẹ nhé.' });
    const a = Buffer.from(hash(String(b.password || ''), u.salt), 'hex'), c = Buffer.from(u.hash, 'hex');
    if (!crypto.timingSafeEqual(a, c)) return bad();
    return startSession(res, u.id, { id: u.id, username: u.username, name: u.name, avatar: u.avatar });
  }

  if (route === 'POST /api/logout') {
    const t = cookies(req).sid;
    if (t) db.prepare('DELETE FROM sessions WHERE token=?').run(t);
    const pt = cookies(req).psid;
    if (pt) db.prepare('DELETE FROM parent_sessions WHERE token=?').run(pt);
    return send(res, 200, { ok: true }, { 'Set-Cookie': [cookieStr('sid', '', 0), cookieStr('psid', '', 0)] });
  }

  /* ----- phụ huynh: đăng ký/đăng nhập, tạo tài khoản cho các bé, theo dõi và tặng xu ----- */
  if (route === 'POST /api/parent/register') {
    if (limited(req)) return send(res, 429, { error: 'Thử lại sau ít phút nhé.' });
    const b = await body(req), username = String(b.username || '').trim().toLowerCase(), pw = String(b.password || '');
    const name = String(b.name || '').trim().slice(0, 30) || 'Phụ huynh';
    if (!/^[a-z0-9_.@-]{4,40}$/.test(username)) return send(res, 400, { error: 'Tên đăng nhập 4–40 ký tự: chữ không dấu, số, . _ - @' });
    if (!validPass(pw, 6)) return send(res, 400, { error: 'Mật khẩu cần từ 6 ký tự.' });
    if (db.prepare('SELECT 1 FROM parent_accounts WHERE username=?').get(username)) return send(res, 409, { error: 'Tên đăng nhập này đã có người dùng.' });
    const salt = crypto.randomBytes(16).toString('hex');
    const r = db.prepare('INSERT INTO parent_accounts(username,name,salt,hash,created) VALUES(?,?,?,?,?)').run(username, name, salt, hash(pw, salt), Date.now());
    return startParentSession(res, { id: Number(r.lastInsertRowid), username, name });
  }
  if (route === 'POST /api/parent/login') {
    if (limited(req)) return send(res, 429, { error: 'Thử lại sau ít phút nhé.' });
    const b = await body(req), username = String(b.username || '').trim().toLowerCase();
    const fk = ((TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress) + '|' + username;
    const f = parentFails.get(fk) || { n: 0, until: 0 };
    if (f.until > Date.now()) return send(res, 429, { error: 'Sai nhiều lần quá. Thử lại sau vài phút nhé.' });
    const row = db.prepare('SELECT * FROM parent_accounts WHERE username=?').get(username);
    const ok = row && crypto.timingSafeEqual(Buffer.from(hash(String(b.password || ''), row.salt), 'hex'), Buffer.from(row.hash, 'hex'));
    if (!ok) { f.n++; if (f.n >= 5) { f.until = Date.now() + 5 * 60000; f.n = 0; } parentFails.set(fk, f); return send(res, 401, { error: 'Sai tên đăng nhập hoặc mật khẩu phụ huynh.' }); }
    parentFails.delete(fk);
    if (row.disabled) return send(res, 403, { error: 'Tài khoản phụ huynh này đang bị khóa.' });
    return startParentSession(res, row);
  }
  if (route.startsWith('GET /api/parent/') || route.startsWith('POST /api/parent/')) {
    if (route === 'POST /api/parent/logout') {
      const pt = cookies(req).psid;
      if (pt) db.prepare('DELETE FROM parent_sessions WHERE token=?').run(pt);
      return send(res, 200, { ok: true }, { 'Set-Cookie': [cookieStr('psid', '', 0), cookieStr('sid', '', 0)] });
    }
    const par = getParent(req);
    if (!par) return send(res, 401, { error: 'Hãy đăng nhập tài khoản phụ huynh.' });
    if (route === 'GET /api/parent/me') return send(res, 200, { parent: { name: par.name, username: par.username }, children: childrenOf(par.id) });
    const b = route.startsWith('POST') ? await body(req) : {};
    const countKids = () => db.prepare('SELECT COUNT(*) n FROM users WHERE parent_id=?').get(par.id).n;
    if (route === 'POST /api/parent/children') { // tạo tài khoản cho bé
      if (limited(req)) return send(res, 429, { error: 'Thử lại sau ít phút nhé.' });
      const username = String(b.username || '').trim().toLowerCase(), name = String(b.name || '').trim().slice(0, 20), pw = String(b.password || '');
      if (countKids() >= MAX_CHILDREN) return send(res, 400, { error: `Mỗi tài khoản phụ huynh tạo tối đa ${MAX_CHILDREN} bé.` });
      if (!name) return send(res, 400, { error: 'Bé tên là gì nào?' });
      if (!/^[a-z0-9_]{3,20}$/.test(username)) return send(res, 400, { error: 'Tên đăng nhập của bé 3–20 ký tự: chữ không dấu, số, dấu _.' });
      if (!validPass(pw, 4)) return send(res, 400, { error: 'Mật khẩu của bé cần từ 4 ký tự.' });
      if (db.prepare('SELECT 1 FROM users WHERE username=?').get(username)) return send(res, 409, { error: 'Tên đăng nhập này đã có người dùng.' });
      const avatar = AVATARS.includes(b.avatar) ? b.avatar : AVATARS[0], salt = crypto.randomBytes(16).toString('hex');
      db.prepare('INSERT INTO users(username,name,avatar,salt,hash,created,parent_id) VALUES(?,?,?,?,?,?,?)').run(username, name, avatar, salt, hash(pw, salt), Date.now(), par.id);
      return send(res, 200, { children: childrenOf(par.id) });
    }
    if (route === 'POST /api/parent/children/link') { // nhận bé đã có tài khoản từ trước (chưa thuộc phụ huynh nào) bằng tên đăng nhập + mật khẩu của bé
      if (limited(req)) return send(res, 429, { error: 'Thử lại sau ít phút nhé.' });
      const u = db.prepare('SELECT * FROM users WHERE username=?').get(String(b.username || '').trim().toLowerCase());
      const ok = u && crypto.timingSafeEqual(Buffer.from(hash(String(b.password || ''), u.salt), 'hex'), Buffer.from(u.hash, 'hex'));
      if (!ok) return send(res, 401, { error: 'Sai tên đăng nhập hoặc mật khẩu của bé.' });
      if (u.parent_id) return send(res, 409, { error: u.parent_id === par.id ? 'Bé đã nằm trong danh sách của bạn rồi.' : 'Tài khoản này đã thuộc về phụ huynh khác.' });
      if (countKids() >= MAX_CHILDREN) return send(res, 400, { error: `Mỗi tài khoản phụ huynh tạo tối đa ${MAX_CHILDREN} bé.` });
      db.prepare('UPDATE users SET parent_id=? WHERE id=?').run(par.id, u.id);
      return send(res, 200, { children: childrenOf(par.id) });
    }
    // từ đây: thao tác với một bé, bé phải đúng là con của phụ huynh này
    const c = db.prepare('SELECT * FROM users WHERE id=? AND parent_id=?').get(Number(b.child), par.id);
    if (!c) return send(res, 404, { error: 'Không tìm thấy bé này.' });
    if (route === 'POST /api/parent/children/password') { // đặt lại mật khẩu cho bé, đăng xuất bé khỏi mọi máy
      const pw = String(b.password || '');
      if (!validPass(pw, 4)) return send(res, 400, { error: 'Mật khẩu của bé cần từ 4 ký tự.' });
      const salt = crypto.randomBytes(16).toString('hex');
      db.prepare('UPDATE users SET salt=?, hash=? WHERE id=?').run(salt, hash(pw, salt), c.id);
      db.prepare('DELETE FROM sessions WHERE user_id=?').run(c.id);
      return send(res, 200, { ok: true });
    }
    if (route === 'POST /api/parent/report') return send(res, 200, reportOf(c));
    if (route === 'POST /api/parent/gift') {
      const E = shop().data.economy, coins = typeof b.coins === 'number' ? b.coins : NaN;
      if (!Number.isInteger(coins) || coins < 1 || coins > E.parentGiftMax) return send(res, 400, { error: `Số xu phải từ 1 đến ${E.parentGiftMax}.` });
      const msg = String(b.message ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').trim().slice(0, 120);
      const r = tx(() => {
        getWallet(c.id);
        const t0 = dayStart(dayKey());
        const sum = db.prepare('SELECT COALESCE(SUM(coins),0) s FROM gifts WHERE user_id=? AND created>=? AND created<?').get(c.id, t0, t0 + DAY_MS).s;
        if (sum + coins > E.parentGiftDailyMax) return { left: Math.max(0, E.parentGiftDailyMax - sum) };
        db.prepare('INSERT INTO gifts(user_id,coins,message,created) VALUES(?,?,?,?)').run(c.id, coins, msg, Date.now());
        addCoins(c.id, coins, 'Quà từ phụ huynh');
        return {};
      });
      if (r.left !== undefined) return send(res, 400, { error: `Hôm nay chỉ còn thưởng thêm được ${r.left} xu cho bé (tối đa ${E.parentGiftDailyMax} xu/ngày).` });
      return send(res, 200, { ok: true });
    }
    return send(res, 404, { error: 'Không tìm thấy' });
  }

  const user = getUser(req);
  if (!user) return send(res, 401, { error: 'Chưa đăng nhập' });

  if (route === 'GET /api/me') return send(res, 200, { user, progress: getProgress(user.id), wallet: walletOf(user.id), inventory: inventoryOf(user.id) });


  if (route.startsWith('GET /api/race/') || route.startsWith('POST /api/race/')) return raceApi(req, res, url, route, user);

  // Trượt patin: máy bé gửi số câu đúng/sai; server tính sao + xu (có trần) và ghi thống kê từ
  if (route === 'POST /api/skate/finish') {
    const b = await body(req);
    const total = Math.max(1, Math.min(30, Math.floor(Number(b.total) || 0))), wrong = Math.max(0, Math.min(60, Math.floor(Number(b.wrong) || 0)));
    const stars = wrong <= 1 ? 3 : wrong <= 3 ? 2 : 1;
    const p = getProgress(user.id);
    for (const [list, f] of [[b.correct, 'ok'], [b.missed, 'miss']]) {
      if (!Array.isArray(list)) continue;
      for (const w of list.slice(0, 40)) { const k = String(w).slice(0, 30), e = p.words[k] || (p.words[k] = { ok: 0, miss: 0 }); e[f]++; }
    }
    const per = shop().data.economy.skateRunCoins || [4, 7, 10];
    let coins = 0;
    tx(() => {
      coins = awardGame(user.id, total >= 8 ? per[stars - 1] : 0, 'Trượt patin');
      db.prepare('INSERT INTO progress(user_id,data,updated) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data, updated=excluded.updated').run(user.id, JSON.stringify(p), Date.now());
    });
    return send(res, 200, { stars, coins, wallet: walletOf(user.id) });
  }

  // Nhận thưởng đăng nhập hằng ngày
  if (route === 'POST /api/daily/claim') {
    const out = tx(() => {
      const w = getWallet(user.id), plan = loginPlan(w);
      if (!plan.canClaim) return null;
      const days = shop().data.economy.loginStreak, coins = days[(plan.next - 1) % days.length];
      db.prepare('UPDATE wallet SET streak=?, last_claim=? WHERE user_id=?').run(plan.next, dayKey(), user.id);
      addCoins(user.id, coins, 'Thưởng đăng nhập');
      return { coins, streak: plan.next, day: (plan.next - 1) % days.length + 1 };
    });
    if (!out) return send(res, 409, { error: 'Hôm nay bé đã nhận thưởng rồi.' });
    return send(res, 200, { reward: out, wallet: walletOf(user.id) });
  }

  if (route === 'POST /api/shop/buy') {
    const b = await body(req);
    const item = typeof b.item === 'string' ? shop().items.get(b.item) : null;
    if (!item) return send(res, 400, { error: 'Vật phẩm không tồn tại' });
    const r = tx(() => {
      const w = getWallet(user.id);
      if (db.prepare('SELECT 1 FROM inventory WHERE user_id=? AND item_id=?').get(user.id, item.id)) return 409;
      if (w.coins < item.price) return 402;
      addCoins(user.id, -item.price, 'Mua ' + item.vi);
      db.prepare('INSERT INTO inventory(user_id,item_id) VALUES(?,?)').run(user.id, item.id);
      return 200;
    });
    if (r === 409) return send(res, 409, { error: 'Bé đã có vật phẩm này rồi' });
    if (r === 402) return send(res, 402, { error: 'Chưa đủ xu' });
    return send(res, 200, { wallet: walletOf(user.id), inventory: inventoryOf(user.id) });
  }

  if (route === 'POST /api/shop/equip') {
    const b = await body(req), S = shop();
    const slot = b.slot, itemId = b.item ?? null;
    if (typeof slot !== 'string' || !S.data.slots.some(s => s.id === slot)) return send(res, 400, { error: 'Vị trí không hợp lệ' });
    if (itemId !== null && typeof itemId !== 'string') return send(res, 400, { error: 'Vật phẩm không hợp lệ' });
    const owns = id => !!db.prepare('SELECT 1 FROM inventory WHERE user_id=? AND item_id=?').get(user.id, id);
    if (slot === 'base') {
      let img = null;
      if (itemId === null) return send(res, 400, { error: 'Không thể tháo bạn đồng hành' });
      if (S.data.freeBase.includes(itemId)) img = itemId;
      else {
        const it = S.items.get(itemId);
        if (!it || it.slot !== 'base') return send(res, 400, { error: 'Vật phẩm không hợp lệ' });
        if (!owns(itemId)) return send(res, 403, { error: 'Bé chưa sở hữu vật phẩm này' });
        img = it.img;
      }
      db.prepare('UPDATE users SET avatar=? WHERE id=?').run(img, user.id);
    } else if (itemId === null) {
      db.prepare('DELETE FROM equipped WHERE user_id=? AND slot=?').run(user.id, slot);
    } else {
      const it = S.items.get(itemId);
      if (!it || it.slot !== slot) return send(res, 400, { error: 'Vật phẩm không hợp lệ' });
      if (!owns(itemId)) return send(res, 403, { error: 'Bé chưa sở hữu vật phẩm này' });
      db.prepare('INSERT INTO equipped(user_id,slot,item_id) VALUES(?,?,?) ON CONFLICT(user_id,slot) DO UPDATE SET item_id=excluded.item_id').run(user.id, slot, itemId);
    }
    return send(res, 200, { user: avatarOf(user.id), inventory: inventoryOf(user.id) });
  }

  if (route === 'POST /api/gifts/ack') {
    db.prepare('UPDATE gifts SET seen=1 WHERE user_id=? AND seen=0').run(user.id);
    return send(res, 200, { wallet: walletOf(user.id) });
  }

  // Ghi kết quả một nhiệm vụ: lấy số sao cao nhất, cộng dồn thống kê từ
  if (route === 'POST /api/quest') {
    const b = await body(req);
    const key = `${b.world}:${b.quest}`;
    if (!validQuest.has(key)) return send(res, 400, { error: 'Nhiệm vụ không hợp lệ' });
    const stars = Math.max(0, Math.min(3, Math.floor(Number(b.stars) || 0)));
    const p = getProgress(user.id);
    const old = p.stars[key] || 0;
    p.stars[key] = Math.max(old, stars);
    const nw = p.stars[key], delta = nw - old;
    const add = (list, field) => {
      if (!Array.isArray(list)) return;
      for (const w of list.slice(0, 40)) {
        const k = String(w).slice(0, 30);
        const e = p.words[k] || (p.words[k] = { ok: 0, miss: 0 });
        e[field]++;
      }
    };
    add(b.correct, 'ok'); add(b.missed, 'miss');
    const E = shop().data.economy, breakdown = [];
    tx(() => {
      const w = getWallet(user.id);
      const give = (label, coins) => { if (coins > 0) { breakdown.push({ label, coins }); addCoins(user.id, coins, label); } };
      give('Sao mới', E.starCoins * delta);
      if (b.quest === 'boss' && old < 2 && nw >= 2) give('Vượt trùm lần đầu', E.bossFirstClear);
      if (delta === 0 && stars >= 1) {
        const c = Math.min(E.replayCoins, Math.max(0, E.replayDailyCap - w.day_replay_coins));
        if (c > 0) { give('Ôn tập', c); db.prepare('UPDATE wallet SET day_replay_coins=day_replay_coins+? WHERE user_id=?').run(c, user.id); }
      }
      if (stars >= 1) {
        const dq = w.day_quests + 1;
        db.prepare('UPDATE wallet SET day_quests=? WHERE user_id=?').run(dq, user.id);
        if (dq >= E.dailyGoalQuests && !w.day_goal_claimed) {
          db.prepare('UPDATE wallet SET day_goal_claimed=1 WHERE user_id=?').run(user.id);
          give('Nhiệm vụ hôm nay', E.dailyGoalCoins);
        }
      }
      db.prepare('INSERT INTO progress(user_id,data,updated) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data, updated=excluded.updated')
        .run(user.id, JSON.stringify(p), Date.now());
    });
    return send(res, 200, { progress: p, reward: { coins: breakdown.reduce((s, x) => s + x.coins, 0), breakdown }, wallet: walletOf(user.id) });
  }

  return send(res, 404, { error: 'Không tìm thấy' });
}

/* ---------- static + khởi động ---------- */
http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    let p = decodeURIComponent(url.pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.resolve(ROOT, '.' + p);
    if (!file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    });
  } catch (e) { send(res, 400, { error: 'Yêu cầu không hợp lệ' }); }
}).listen(PORT, () => console.log(`Pippo Adventure: http://localhost:${PORT}`));
