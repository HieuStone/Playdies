// Trang quản trị: tài khoản admin riêng (không đăng ký được từ web, tạo bằng scripts/create-admin.mjs)
// Cookie asid (SameSite=Strict) tách khỏi sid của bé và psid của phụ huynh.
import crypto from 'node:crypto';

const ADMIN_SESSION_MS = 12 * 3600 * 1000;

export function setupAdmin(db, { hash, send, body, cookies, limited, ip, tx, addCoins, getWallet, reportOf, childrenOf, inventoryOf, COOKIE_SECURE, AVATARS }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admins(id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS admin_sessions(token TEXT PRIMARY KEY, admin_id INTEGER NOT NULL, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS admin_log(id INTEGER PRIMARY KEY, ts INTEGER NOT NULL, admin TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT '');
  `);
  for (const t of ['users', 'parent_accounts'])
    if (!db.prepare(`SELECT 1 FROM pragma_table_info('${t}') WHERE name='disabled'`).get()) db.exec(`ALTER TABLE ${t} ADD COLUMN disabled INTEGER NOT NULL DEFAULT 0`);

  const cookie = (v, age) => `asid=${v}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${COOKIE_SECURE}`;
  const fails = new Map();
  const same = (pw, row) => crypto.timingSafeEqual(Buffer.from(hash(pw, row.salt), 'hex'), Buffer.from(row.hash, 'hex'));
  const getAdmin = req => {
    const t = cookies(req).asid;
    if (!t) return null;
    const s = db.prepare('SELECT admin_id, created FROM admin_sessions WHERE token=?').get(t);
    if (!s || Date.now() - s.created > ADMIN_SESSION_MS) return null;
    return db.prepare('SELECT id, username FROM admins WHERE id=?').get(s.admin_id) || null;
  };
  const log = (a, action, target = '', detail = '') =>
    db.prepare('INSERT INTO admin_log(ts,admin,action,target,detail) VALUES(?,?,?,?,?)').run(Date.now(), a.username, action, String(target), String(detail).slice(0, 200));
  const num = v => (v == null || v === '' ? NaN : Number(v));
  const like = q => '%' + String(q || '').trim().toLowerCase().replace(/[\\%_]/g, m => '\\' + m) + '%';

  function deleteChild(id) {
    for (const t of ['sessions', 'progress', 'wallet', 'inventory', 'equipped', 'gifts', 'tx']) db.prepare(`DELETE FROM ${t} WHERE user_id=?`).run(id);
    db.prepare('DELETE FROM users WHERE id=?').run(id);
  }
  const childRow = id => db.prepare(`SELECT u.id, u.username, u.name, u.avatar, u.created, u.disabled, u.parent_id, p.name AS parent_name, p.username AS parent_username,
      COALESCE(w.coins,0) AS coins, pr.updated AS last_played FROM users u LEFT JOIN parent_accounts p ON p.id=u.parent_id
      LEFT JOIN wallet w ON w.user_id=u.id LEFT JOIN progress pr ON pr.user_id=u.id WHERE u.id=?`).get(id);

  return async function adminApi(req, res, url, route) {
    if (route === 'POST /api/admin/login') {
      if (limited(req)) return send(res, 429, { error: 'Thử lại sau ít phút.' });
      const b = await body(req), username = String(b.username || '').trim().toLowerCase();
      const fk = ip(req) + '|' + username, f = fails.get(fk) || { n: 0, until: 0 };
      if (f.until > Date.now()) return send(res, 429, { error: 'Sai nhiều lần. Thử lại sau vài phút.' });
      const row = db.prepare('SELECT * FROM admins WHERE username=?').get(username);
      if (!row || !same(String(b.password || ''), row)) {
        f.n++; if (f.n >= 5) { f.until = Date.now() + 10 * 60000; f.n = 0; } fails.set(fk, f);
        return send(res, 401, { error: 'Sai tên đăng nhập hoặc mật khẩu.' });
      }
      fails.delete(fk);
      const token = crypto.randomBytes(32).toString('hex');
      db.prepare('DELETE FROM admin_sessions WHERE created<?').run(Date.now() - ADMIN_SESSION_MS);
      db.prepare('INSERT INTO admin_sessions(token,admin_id,created) VALUES(?,?,?)').run(token, row.id, Date.now());
      log(row, 'login');
      return send(res, 200, { admin: { username: row.username } }, { 'Set-Cookie': cookie(token, ADMIN_SESSION_MS / 1000) });
    }
    if (route === 'POST /api/admin/logout') {
      const t = cookies(req).asid;
      if (t) db.prepare('DELETE FROM admin_sessions WHERE token=?').run(t);
      return send(res, 200, { ok: true }, { 'Set-Cookie': cookie('', 0) });
    }
    const A = getAdmin(req);
    if (!A) return send(res, 401, { error: 'Cần đăng nhập quản trị.' });
    const b = req.method === 'POST' ? await body(req) : {};
    const q = url.searchParams;

    if (route === 'GET /api/admin/me') return send(res, 200, { admin: { username: A.username } });

    if (route === 'GET /api/admin/stats') {
      const one = sql => db.prepare(sql).get().n, now = Date.now();
      return send(res, 200, {
        parents: one('SELECT COUNT(*) n FROM parent_accounts'), children: one('SELECT COUNT(*) n FROM users'),
        unlinked: one('SELECT COUNT(*) n FROM users WHERE parent_id IS NULL'),
        disabled: one('SELECT (SELECT COUNT(*) FROM users WHERE disabled=1)+(SELECT COUNT(*) FROM parent_accounts WHERE disabled=1) n'),
        active24h: one(`SELECT COUNT(*) n FROM progress WHERE updated>${now - 86400000}`), active7d: one(`SELECT COUNT(*) n FROM progress WHERE updated>${now - 7 * 86400000}`),
        newWeek: one(`SELECT COUNT(*) n FROM users WHERE created>${now - 7 * 86400000}`),
        coins: one('SELECT COALESCE(SUM(coins),0) n FROM wallet'),
        stars: db.prepare('SELECT data FROM progress').all().reduce((s, r) => s + Object.values(JSON.parse(r.data).stars || {}).reduce((a, n) => a + n, 0), 0),
      });
    }

    if (route === 'GET /api/admin/parents') {
      const rows = db.prepare(`SELECT p.id, p.username, p.name, p.created, p.disabled, (SELECT COUNT(*) FROM users u WHERE u.parent_id=p.id) AS kids
        FROM parent_accounts p WHERE lower(p.username) LIKE ? ESCAPE '\\' OR lower(p.name) LIKE ? ESCAPE '\\' ORDER BY p.id DESC LIMIT 300`).all(like(q.get('q')), like(q.get('q')));
      return send(res, 200, { parents: rows.map(r => ({ ...r, id: Number(r.id) })) });
    }
    if (route === 'GET /api/admin/children') {
      const filter = q.get('filter') === 'unlinked' ? 'AND u.parent_id IS NULL' : '';
      const rows = db.prepare(`SELECT u.id, u.username, u.name, u.avatar, u.created, u.disabled, u.parent_id, p.name AS parent_name,
          COALESCE(w.coins,0) AS coins, pr.updated AS last_played FROM users u LEFT JOIN parent_accounts p ON p.id=u.parent_id
          LEFT JOIN wallet w ON w.user_id=u.id LEFT JOIN progress pr ON pr.user_id=u.id
          WHERE (lower(u.username) LIKE ? ESCAPE '\\' OR lower(u.name) LIKE ? ESCAPE '\\') ${filter} ORDER BY u.id DESC LIMIT 300`).all(like(q.get('q')), like(q.get('q')));
      return send(res, 200, { children: rows.map(r => ({ ...r, id: Number(r.id), parent_id: r.parent_id == null ? null : Number(r.parent_id) })) });
    }
    if (route === 'GET /api/admin/child') {
      const c = childRow(num(q.get('id')));
      if (!c) return send(res, 404, { error: 'Không thấy bé.' });
      return send(res, 200, { child: { ...c, id: Number(c.id) }, report: reportOf(c), parents: db.prepare('SELECT id, username, name FROM parent_accounts ORDER BY name').all().map(p => ({ ...p, id: Number(p.id) })) });
    }
    if (route === 'GET /api/admin/parent') {
      const p = db.prepare('SELECT id, username, name, created, disabled FROM parent_accounts WHERE id=?').get(num(q.get('id')));
      if (!p) return send(res, 404, { error: 'Không thấy phụ huynh.' });
      return send(res, 200, { parent: { ...p, id: Number(p.id) }, children: childrenOf(p.id) });
    }
    if (route === 'GET /api/admin/log') {
      return send(res, 200, { log: db.prepare('SELECT ts, admin, action, target, detail FROM admin_log ORDER BY id DESC LIMIT 100').all() });
    }

    /* ---- thao tác ghi ---- */
    const pwOk = (pw, min) => typeof pw === 'string' && pw.length >= min && pw.length <= 64;
    const nameOf = v => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').trim();

    if (route === 'POST /api/admin/password') { // đổi mật khẩu admin
      const row = db.prepare('SELECT * FROM admins WHERE id=?').get(A.id);
      if (!same(String(b.old || ''), row)) return send(res, 400, { error: 'Mật khẩu hiện tại không đúng.' });
      if (!pwOk(b.password, 8)) return send(res, 400, { error: 'Mật khẩu mới cần từ 8 ký tự.' });
      const salt = crypto.randomBytes(16).toString('hex');
      db.prepare('UPDATE admins SET salt=?, hash=? WHERE id=?').run(salt, hash(b.password, salt), A.id);
      db.prepare('DELETE FROM admin_sessions WHERE admin_id=? AND token<>?').run(A.id, cookies(req).asid);
      log(A, 'đổi mật khẩu admin');
      return send(res, 200, { ok: true });
    }

    if (route.startsWith('POST /api/admin/child/')) {
      const c = childRow(num(b.id));
      if (!c) return send(res, 404, { error: 'Không thấy bé.' });
      const who = `${c.name} (@${c.username})`;
      switch (url.pathname.slice('/api/admin/child/'.length)) {
        case 'password': {
          if (!pwOk(b.password, 4)) return send(res, 400, { error: 'Mật khẩu cần từ 4 ký tự.' });
          const salt = crypto.randomBytes(16).toString('hex');
          db.prepare('UPDATE users SET salt=?, hash=? WHERE id=?').run(salt, hash(b.password, salt), c.id);
          db.prepare('DELETE FROM sessions WHERE user_id=?').run(c.id);
          log(A, 'đặt lại mật khẩu bé', who); return send(res, 200, { ok: true });
        }
        case 'update': {
          const name = b.name === undefined ? c.name : nameOf(b.name).slice(0, 20);
          if (!name) return send(res, 400, { error: 'Tên không được để trống.' });
          const avatar = b.avatar === undefined ? c.avatar : b.avatar;
          if (!AVATARS.includes(avatar)) return send(res, 400, { error: 'Avatar không hợp lệ.' });
          const dis = b.disabled === undefined ? c.disabled : (b.disabled ? 1 : 0);
          let pid = c.parent_id;
          if (b.parent_id !== undefined) {
            pid = b.parent_id === null ? null : num(b.parent_id);
            if (pid !== null && !db.prepare('SELECT 1 FROM parent_accounts WHERE id=?').get(pid)) return send(res, 400, { error: 'Phụ huynh không tồn tại.' });
          }
          db.prepare('UPDATE users SET name=?, avatar=?, disabled=?, parent_id=? WHERE id=?').run(name, avatar, dis, pid, c.id);
          if (dis) db.prepare('DELETE FROM sessions WHERE user_id=?').run(c.id);
          const ch = [];
          if (name !== c.name) ch.push(`tên→${name}`);
          if (dis !== c.disabled) ch.push(dis ? 'khóa' : 'mở khóa');
          if (pid !== c.parent_id) ch.push(`phụ huynh→${pid ?? 'không'}`);
          if (ch.length) log(A, 'sửa bé', who, ch.join(', '));
          return send(res, 200, { ok: true });
        }
        case 'coins': {
          const d = num(b.delta);
          if (!Number.isInteger(d) || d === 0 || Math.abs(d) > 10000) return send(res, 400, { error: 'Số xu phải là số nguyên khác 0, tối đa ±10000.' });
          const why = nameOf(b.reason).slice(0, 60);
          const r = tx(() => {
            const w = getWallet(c.id);
            if (w.coins + d < 0) return { err: `Bé chỉ có ${w.coins} xu, không trừ được ${-d}.` };
            addCoins(c.id, d, 'Admin: ' + (why || (d > 0 ? 'cộng xu' : 'trừ xu')));
            return { coins: w.coins + d };
          });
          if (r.err) return send(res, 400, { error: r.err });
          log(A, d > 0 ? 'cộng xu' : 'trừ xu', who, `${d > 0 ? '+' : ''}${d}${why ? ' – ' + why : ''}`);
          return send(res, 200, r);
        }
        case 'reset-progress': { // xóa tiến độ học (giữ tài khoản, xu, đồ)
          db.prepare('DELETE FROM progress WHERE user_id=?').run(c.id);
          log(A, 'xóa tiến độ học', who); return send(res, 200, { ok: true });
        }
        case 'delete': {
          if (b.confirm !== c.username) return send(res, 400, { error: 'Gõ đúng tên đăng nhập của bé để xác nhận xóa.' });
          tx(() => deleteChild(c.id));
          log(A, 'xóa bé', who); return send(res, 200, { ok: true });
        }
      }
    }

    if (route.startsWith('POST /api/admin/parent/')) {
      const p = db.prepare('SELECT * FROM parent_accounts WHERE id=?').get(num(b.id));
      if (!p) return send(res, 404, { error: 'Không thấy phụ huynh.' });
      const who = `${p.name} (@${p.username})`;
      switch (url.pathname.slice('/api/admin/parent/'.length)) {
        case 'password': {
          if (!pwOk(b.password, 6)) return send(res, 400, { error: 'Mật khẩu cần từ 6 ký tự.' });
          const salt = crypto.randomBytes(16).toString('hex');
          db.prepare('UPDATE parent_accounts SET salt=?, hash=? WHERE id=?').run(salt, hash(b.password, salt), p.id);
          db.prepare('DELETE FROM parent_sessions WHERE parent_id=?').run(p.id);
          log(A, 'đặt lại mật khẩu phụ huynh', who); return send(res, 200, { ok: true });
        }
        case 'update': {
          const name = b.name === undefined ? p.name : nameOf(b.name).slice(0, 30);
          if (!name) return send(res, 400, { error: 'Tên không được để trống.' });
          const dis = b.disabled === undefined ? p.disabled : (b.disabled ? 1 : 0);
          db.prepare('UPDATE parent_accounts SET name=?, disabled=? WHERE id=?').run(name, dis, p.id);
          if (dis) db.prepare('DELETE FROM parent_sessions WHERE parent_id=?').run(p.id);
          const ch = [];
          if (name !== p.name) ch.push(`tên→${name}`);
          if (dis !== p.disabled) ch.push(dis ? 'khóa' : 'mở khóa');
          if (ch.length) log(A, 'sửa phụ huynh', who, ch.join(', '));
          return send(res, 200, { ok: true });
        }
        case 'delete': {
          if (b.confirm !== p.username) return send(res, 400, { error: 'Gõ đúng tên đăng nhập của phụ huynh để xác nhận xóa.' });
          const kids = db.prepare('SELECT id FROM users WHERE parent_id=?').all(p.id);
          tx(() => {
            if (b.deleteChildren) for (const k of kids) deleteChild(k.id);
            else db.prepare('UPDATE users SET parent_id=NULL WHERE parent_id=?').run(p.id);
            db.prepare('DELETE FROM parent_sessions WHERE parent_id=?').run(p.id);
            db.prepare('DELETE FROM parent_accounts WHERE id=?').run(p.id);
          });
          log(A, 'xóa phụ huynh', who, b.deleteChildren ? `xóa cả ${kids.length} bé` : `${kids.length} bé thành chưa gắn phụ huynh`);
          return send(res, 200, { ok: true });
        }
      }
    }
    return send(res, 404, { error: 'Không tìm thấy' });
  };
}
