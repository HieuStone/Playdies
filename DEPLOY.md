# Triá»ƒn khai lÃªn web

Game cáº§n **má»™t tiáº¿n trÃ¬nh Node cháº¡y liÃªn tá»¥c** (SQLite + phÃ²ng cháº¡y Ä‘ua giá»¯ trong bá»™ nhá»› + SSE), nÃªn dÃ¹ng VPS/VM hoáº·c dá»‹ch vá»¥ cháº¡y container cÃ³ á»• Ä‘Ä©a bá»n. KhÃ´ng há»£p vá»›i hosting tÄ©nh hay serverless (Vercel/Netlify).

## CÃ¡ch 1: VPS + Docker (khuyáº¿n nghá»‹)

1. Trá» báº£n ghi DNS `A` cá»§a tÃªn miá»n vá» IP VPS; má»Ÿ cá»•ng 80/443.
2. CÃ i Docker, rá»“i:
   ```
   git clone https://github.com/HieuStone/Playdies.git && cd Playdies
   cp .env.example .env      # sá»­a DOMAIN=tÃªn-miá»n-cá»§a-báº¡n
   docker compose up -d --build
   ```
   Caddy tá»± láº¥y chá»©ng chá»‰ HTTPS. Cookie `Secure` vÃ  `TRUST_PROXY` Ä‘Ã£ báº­t sáºµn trong Dockerfile.
3. Cáº­p nháº­t: `git pull && docker compose up -d --build`.
4. Sao lÆ°u: táº¯t app (`docker compose stop app`) rá»“i chÃ©p file `data.db` trong volume `data`, vÃ­ dá»¥
   `docker run --rm -v playdies_data:/d -v $PWD:/b alpine cp /d/data.db /b/data.db.bak`; xong `docker compose start app`.

## CÃ¡ch 2a: Render (tá»± deploy tá»« GitHub, cÃ³ sáºµn `render.yaml`)

1. VÃ o https://dashboard.render.com â†’ **New â†’ Blueprint** â†’ káº¿t ná»‘i GitHub vÃ  chá»n repo `HieuStone/Playdies`.
2. Render Ä‘á»c `render.yaml`, táº¡o web service Docker + á»• Ä‘Ä©a 1GB gáº¯n vÃ o `/data`. Báº¥m **Apply**.
3. Xong cÃ³ Ä‘á»‹a chá»‰ `https://pippo-adventure.onrender.com`. Tá»« giá» má»—i láº§n `git push` lÃªn `main`, Render tá»± build vÃ  deploy láº¡i.
4. Hiá»‡n `render.yaml` dÃ¹ng gÃ³i **free**: khÃ´ng cÃ³ á»• Ä‘Ä©a bá»n nÃªn `data.db` (tÃ i khoáº£n, tiáº¿n Ä‘á»™) máº¥t má»—i láº§n deploy hoáº·c khá»Ÿi Ä‘á»™ng láº¡i; dá»‹ch vá»¥ ngá»§ sau 15 phÃºt khÃ´ng cÃ³ ngÆ°á»i vÃ o (láº§n má»Ÿ Ä‘áº§u tiÃªn cháº­m ~30 giÃ¢y, phÃ²ng cháº¡y Ä‘ua Ä‘ang má»Ÿ cÅ©ng máº¥t). Muá»‘n giá»¯ dá»¯ liá»‡u thÃ¬ Ä‘á»•i `plan: starter` (khoáº£ng 7 USD/thÃ¡ng), bá» chÃº thÃ­ch khá»‘i `disk` vÃ  `DB_FILE: /data/data.db` trong `render.yaml`.

## CÃ¡ch 2b: Dá»‹ch vá»¥ container khÃ¡c (Railway, Fly.ioâ€¦)

Trá» vÃ o repo (cÃ³ sáºµn `Dockerfile`), gáº¯n **volume bá»n** vÃ o `/data`, má»Ÿ cá»•ng 3000. Ná»n táº£ng tá»± cáº¥p HTTPS; giá»¯ nguyÃªn biáº¿n `COOKIE_SECURE=1`, `TRUST_PROXY=1`. Chá»‰ cháº¡y **1 instance** (phÃ²ng cháº¡y Ä‘ua náº±m trong bá»™ nhá»›).

## CÃ¡ch 3: Cháº¡y trá»±c tiáº¿p (khÃ´ng Docker)

Node â‰¥ 22.5: `COOKIE_SECURE=1 TRUST_PROXY=1 PORT=3000 DB_FILE=/var/lib/pippo/data.db node server/server.js` báº±ng systemd/pm2, Ä‘áº·t nginx hoáº·c Caddy phÃ­a trÆ°á»›c (nginx cáº§n `proxy_buffering off;` cho `/api/race/events`).

## Biáº¿n mÃ´i trÆ°á»ng

| Biáº¿n | Ã nghÄ©a |
|---|---|
| `PORT` | cá»•ng server (máº·c Ä‘á»‹nh 3000) |
| `DB_FILE` | Ä‘Æ°á»ng dáº«n SQLite, Ä‘áº·t trÃªn á»• bá»n |
| `COOKIE_SECURE=1` | cookie Ä‘Äƒng nháº­p cÃ³ cá» Secure (báº¯t buá»™c khi cháº¡y HTTPS) |
| `TRUST_PROXY=1` | tin `X-Forwarded-For` cá»§a proxy Ä‘á»ƒ giá»›i háº¡n tá»‘c Ä‘á»™ theo IP tháº­t |

## Chay tren may Windows + Cloudflare Tunnel

- Server: `deploy\run-local.ps1` (cong 3010, TRUST_PROXY=1, COOKIE_SECURE=1)
- Tunnel: `cloudflared tunnel run playdies` (config o `%USERPROFILE%\.cloudflared\config.yml`), dia chi https://playdies.eduzone.io.vn
- Tu chay luc bat may (SYSTEM, khong can dang nhap; cai bang ``deploy\install-service.ps1`` quyen admin): Task Scheduler `Playdies-Server`, `Playdies-Tunnel`; sao luu 3h sang: `Playdies-Backup` (`deploy\backup.mjs` -> `backups/`, giu 14 ban)
- Them ung dung khac: them 1 khoi `hostname/service` vao config.yml, roi `cloudflared tunnel route dns playdies app2.eduzone.io.vn`


## Trang quan tri

- Mo `/admin.html` (khong co link tu game). Tai khoan admin tao/dat lai mat khau bang: `node scripts/create-admin.mjs <ten>` (chay trong thu muc du an, nhap mat khau an).
- Quan ly phu huynh, be: khoa/mo khoa, dat lai mat khau, cong/tru xu, doi phu huynh, xoa; nhat ky thao tac o tab Nhat ky.
- Nen them Cloudflare Access cho duong dan `/admin*` va `/api/admin*` de co lop bao ve thu hai.
