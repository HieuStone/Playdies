# Triển khai lên web

Game cần **một tiến trình Node chạy liên tục** (SQLite + phòng chạy đua giữ trong bộ nhớ + SSE), nên dùng VPS/VM hoặc dịch vụ chạy container có ổ đĩa bền. Không hợp với hosting tĩnh hay serverless (Vercel/Netlify).

## Cách 1: VPS + Docker (khuyến nghị)

1. Trỏ bản ghi DNS `A` của tên miền về IP VPS; mở cổng 80/443.
2. Cài Docker, rồi:
   ```
   git clone https://github.com/HieuStone/Playdies.git && cd Playdies
   cp .env.example .env      # sửa DOMAIN=tên-miền-của-bạn
   docker compose up -d --build
   ```
   Caddy tự lấy chứng chỉ HTTPS. Cookie `Secure` và `TRUST_PROXY` đã bật sẵn trong Dockerfile.
3. Cập nhật: `git pull && docker compose up -d --build`.
4. Sao lưu: tắt app (`docker compose stop app`) rồi chép file `data.db` trong volume `data`, ví dụ
   `docker run --rm -v playdies_data:/d -v $PWD:/b alpine cp /d/data.db /b/data.db.bak`; xong `docker compose start app`.

## Cách 2a: Render (tự deploy từ GitHub, có sẵn `render.yaml`)

1. Vào https://dashboard.render.com → **New → Blueprint** → kết nối GitHub và chọn repo `HieuStone/Playdies`.
2. Render đọc `render.yaml`, tạo web service Docker + ổ đĩa 1GB gắn vào `/data`. Bấm **Apply**.
3. Xong có địa chỉ `https://pippo-adventure.onrender.com`. Từ giờ mỗi lần `git push` lên `main`, Render tự build và deploy lại.
4. Hiện `render.yaml` dùng gói **free**: không có ổ đĩa bền nên `data.db` (tài khoản, tiến độ) mất mỗi lần deploy hoặc khởi động lại; dịch vụ ngủ sau 15 phút không có người vào (lần mở đầu tiên chậm ~30 giây, phòng chạy đua đang mở cũng mất). Muốn giữ dữ liệu thì đổi `plan: starter` (khoảng 7 USD/tháng), bỏ chú thích khối `disk` và `DB_FILE: /data/data.db` trong `render.yaml`.

## Cách 2b: Dịch vụ container khác (Railway, Fly.io…)

Trỏ vào repo (có sẵn `Dockerfile`), gắn **volume bền** vào `/data`, mở cổng 3000. Nền tảng tự cấp HTTPS; giữ nguyên biến `COOKIE_SECURE=1`, `TRUST_PROXY=1`. Chỉ chạy **1 instance** (phòng chạy đua nằm trong bộ nhớ).

## Cách 3: Chạy trực tiếp (không Docker)

Node ≥ 22.5: `COOKIE_SECURE=1 TRUST_PROXY=1 PORT=3000 DB_FILE=/var/lib/pippo/data.db node server/server.js` bằng systemd/pm2, đặt nginx hoặc Caddy phía trước (nginx cần `proxy_buffering off;` cho `/api/race/events`).

## Biến môi trường

| Biến | Ý nghĩa |
|---|---|
| `PORT` | cổng server (mặc định 3000) |
| `DB_FILE` | đường dẫn SQLite, đặt trên ổ bền |
| `COOKIE_SECURE=1` | cookie đăng nhập có cờ Secure (bắt buộc khi chạy HTTPS) |
| `TRUST_PROXY=1` | tin `X-Forwarded-For` của proxy để giới hạn tốc độ theo IP thật |

## Chay tren may Windows + Cloudflare Tunnel

- Server: `deploy\run-local.ps1` (cong 3010, TRUST_PROXY=1, COOKIE_SECURE=1)
- Tunnel: `cloudflared tunnel run playdies` (config o `%USERPROFILE%\.cloudflared\config.yml`), dia chi https://playdies.eduzone.io.vn
- Tu chay khi dang nhap Windows: Task Scheduler `Playdies-Server`, `Playdies-Tunnel`; sao luu 3h sang: `Playdies-Backup` (`deploy\backup.mjs` -> `backups/`, giu 14 ban)
- Them ung dung khac: them 1 khoi `hostname/service` vao config.yml, roi `cloudflared tunnel route dns playdies app2.eduzone.io.vn`
