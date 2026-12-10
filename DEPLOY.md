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

## Cách 2: Dịch vụ container (Railway, Render, Fly.io…)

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
