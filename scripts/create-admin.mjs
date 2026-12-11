// Tạo hoặc đặt lại mật khẩu tài khoản quản trị.
//   node scripts/create-admin.mjs <tên-đăng-nhập>            (hỏi mật khẩu, không hiện khi gõ)
//   DB_FILE=... node scripts/create-admin.mjs <tên>           (chỉ định file database)
import crypto from 'node:crypto';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const username = String(process.argv[2] || '').trim().toLowerCase();
if (!/^[a-z0-9_.@-]{3,40}$/.test(username)) { console.error('Dùng: node scripts/create-admin.mjs <tên-đăng-nhập>  (3–40 ký tự: chữ không dấu, số, . _ - @)'); process.exit(1); }

function ask(prompt) {
  return new Promise(ok => {
    process.stdout.write(prompt);
    const stdin = process.stdin; let s = '';
    if (!stdin.isTTY) { stdin.setEncoding('utf8'); stdin.once('data', d => ok(String(d).replace(/^\ufeff/, '').split(/\r?\n/)[0])); return; }
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    const on = ch => {
      for (const c of ch) {
        if (c === '\r' || c === '\n') { stdin.setRawMode(false); stdin.pause(); stdin.off('data', on); process.stdout.write('\n'); return ok(s); }
        if (c === '\u0003') process.exit(1);
        if (c === '\u007f' || c === '\b') s = s.slice(0, -1); else s += c;
      }
    };
    stdin.on('data', on);
  });
}

const pw = await ask('Mật khẩu (từ 8 ký tự): ');
if (pw.length < 8 || pw.length > 64) { console.error('Mật khẩu cần 8–64 ký tự.'); process.exit(1); }
if (process.stdin.isTTY && (await ask('Nhập lại mật khẩu: ')) !== pw) { console.error('Hai lần nhập không khớp.'); process.exit(1); }

const db = new DatabaseSync(process.env.DB_FILE || path.resolve(import.meta.dirname, '../data.db'));
db.exec(`CREATE TABLE IF NOT EXISTS admins(id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS admin_sessions(token TEXT PRIMARY KEY, admin_id INTEGER NOT NULL, created INTEGER NOT NULL);`);
const salt = crypto.randomBytes(16).toString('hex'), hash = crypto.scryptSync(pw, salt, 32).toString('hex');
const row = db.prepare('SELECT id FROM admins WHERE username=?').get(username);
if (row) {
  db.prepare('UPDATE admins SET salt=?, hash=? WHERE id=?').run(salt, hash, row.id);
  db.prepare('DELETE FROM admin_sessions WHERE admin_id=?').run(row.id);
  console.log(`Đã đặt lại mật khẩu cho admin "${username}".`);
} else {
  db.prepare('INSERT INTO admins(username,salt,hash,created) VALUES(?,?,?,?)').run(username, salt, hash, Date.now());
  console.log(`Đã tạo admin "${username}". Đăng nhập tại /admin.html`);
}
