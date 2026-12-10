# Pippo Adventure

Game phiêu lưu học tiếng Anh cho học sinh tiểu học/THCS. Bé đi qua các **thế giới** (Rừng Động Vật, Nhà Bếp Kỳ Diệu, Vườn Thực Vật…), hoàn thành nhiệm vụ tiếng Anh, đánh bại trùm để **mở cổng** sang thế giới kế tiếp.

## Chạy

Cần Node.js ≥ 22.5 (dùng `node:sqlite` có sẵn, **không cần `npm install`**).

```
npm start          # mở http://localhost:3000
```

Dữ liệu tài khoản/tiến độ nằm trong `data.db` (SQLite, tự tạo, đã nằm trong `.gitignore`).
Biến môi trường: `PORT`, `DB_FILE`.

## Cấu trúc

```
server/server.js          API tài khoản + tiến độ + phục vụ file tĩnh
public/index.html         vỏ trang
public/js/main.js         màn hình: đăng nhập, bản đồ, thế giới, kết quả, sổ từ
public/js/avatar.js       nhân vật trang trí (xếp lớp)
public/js/shop.js         cửa hàng / phòng thay đồ
public/js/quests.js       các loại nhiệm vụ (flashcard, nghe-tìm, nối, điền câu, xếp chữ, nói, hội thoại, trùm)
public/js/audio.js        giọng đọc, âm thanh, nhận diện giọng nói
public/data/worlds.json   NỘI DUNG: thế giới, từ vựng, mẫu câu, mẫu nhiệm vụ
public/data/dialogues.json NỘI DUNG: các đoạn hội thoại của từng thế giới (khóa theo id thế giới)
public/css/dialogue.css   giao diện nhiệm vụ hội thoại
public/img/tw/            hình SVG (Twemoji), tải bằng `npm run assets`
legacy/index.html         bản mẫu đầu tiên (trò chơi đơn giản), chỉ để tham khảo
```

## Nội dung hiện có

- **33 thế giới, 274 từ khác nhau**, chia theo lớp (tab trên bản đồ): Lớp 3 (8), Lớp 4 (5), Lớp 5 (5), Lớp 6 (3), Lớp 7 (3), Lớp 8 (3), Lớp 9 (3) và nhóm "Khám phá" (3 thế giới chưa đối chiếu sách: kitchen, plants, ocean).
- Mỗi lớp là một "đường đi" riêng: thế giới đầu của lớp luôn mở, các thế giới sau mở khi vượt trùm thế giới trước **cùng lớp** (trường `grade` trong worlds.json; thiếu `grade` = nhóm Khám phá).
- Nguồn từ vựng từng lớp: `docs/sources/`. **Từ vựng bám theo unit của Global Success nhưng nhiều từ là từ chủ đề bổ sung** (để có hình minh họa); trường `gs` của mỗi thế giới ghi rõ từ nào xác minh được, từ nào bổ sung. Nguồn tra cứu là các trang tổng hợp (vietjack, loigiaihay, prepedu…), chưa đối chiếu sách giấy.
- Thế giới có `"theme": "custom"` dùng `"colors": [màu trên, màu dưới]` cho nền; theme có tên (forest, kitchen…) dùng CSS trong style.css.

## Thêm một thế giới mới

1. Thêm một mục vào `worlds` trong `public/data/worlds.json` (copy mục có sẵn; `img` là mã Twemoji).
2. Thêm khóa cùng `id` vào `public/data/dialogues.json` với **ít nhất 3 đoạn hội thoại** (mỗi đoạn có `words` và 2–3 lượt `turns`; mỗi lượt: `npc`, `vi`, `choices` – câu đầu tiên là câu đúng, game tự xáo trộn). Thiếu là game báo lỗi khi khởi động.
3. `npm run assets` để tải hình còn thiếu. (Có thể soạn hàng loạt trong `staging/<tên>/{worlds,dialogues}.json` rồi `node scripts/merge-staging.mjs` để kiểm tra, thêm `--write` để gộp.)
4. Tải lại trang. Thế giới mới tự mở khi bé đánh bại trùm của thế giới đứng trước.

## Xu, thưởng và trang trí

- Bé kiếm **xu** khi chơi: sao mới (`starCoins`/sao), vượt trùm lần đầu (`bossFirstClear`), ôn lại nhiệm vụ cũ (`replayCoins`, tối đa `replayDailyCap`/ngày), làm đủ `dailyGoalQuests` nhiệm vụ trong ngày (`dailyGoalCoins`) và **thưởng đăng nhập 7 ngày** (`loginStreak`, ngày 7 là quà lớn; bỏ một ngày thì chuỗi quay về ngày 1). Mọi con số nằm trong mục `economy` của `public/data/shop.json`, sửa là áp dụng (khởi động lại server).
- Xu dùng ở **Cửa hàng / phòng thay đồ** (nút "Cửa hàng" trên bản đồ hoặc bấm pill xu ở thanh trên): đổi bạn đồng hành, mũ, kính, khăn, đồ cầm tay, thú cưng, hào quang. Chạm một món để thử, đủ xu thì mua và tự mặc. Mỗi món hiện tên tiếng Anh (có đọc to) + nghĩa tiếng Việt.
- Nhân vật có trang trí được vẽ bằng `public/js/avatar.js` (các lớp ảnh xếp chồng, vị trí theo % trong `public/css/shop.css`, class `.av-<slot>`).
- **Thêm vật phẩm mới**: thêm một mục vào `items` trong `public/data/shop.json` (`id` duy nhất dạng `<slot>_<tên>`, `slot` là một id trong `slots`, `name` tiếng Anh, `vi`, `img` = mã Twemoji, `price`), rồi chạy `npm run assets` để tải hình, tải lại trang. Muốn thêm nhân vật miễn phí: thêm mã vào `freeBase`.
- **Tài khoản phụ huynh** (`public/js/parent.js`): bé **không tự tạo tài khoản được**. Phụ huynh vào tab "Phụ huynh" ở màn đăng nhập → tạo tài khoản phụ huynh (mật khẩu ≥ 6 ký tự) → trong danh sách "Các bé của bạn" bấm **Thêm bé** để tạo tài khoản cho bé (tối đa 6 bé/phụ huynh; bé dùng tên đăng nhập + mật khẩu đó để vào chơi). Mỗi phụ huynh chỉ thấy và thao tác được với các bé của mình: xem tiến độ (sao, từ đã học, thế giới, từ hay sai, xu), **tặng xu kèm lời nhắn** (tối đa `parentGiftMax`/lần, `parentGiftDailyMax`/ngày/bé), đổi mật khẩu cho bé. Phụ huynh sai mật khẩu 5 lần bị khóa 5 phút. Bé đã có tài khoản từ bản cũ được đưa vào danh sách bằng "Bé đã có tài khoản từ trước?" (nhập tên đăng nhập + mật khẩu của bé). Lần sau bé vào bản đồ sẽ thấy hộp "Ba mẹ tặng bạn!" (lời nhắn hiển thị dạng chữ thuần), bấm "Cảm ơn ba mẹ" thì không hiện lại. Không có chức năng quên mật khẩu phụ huynh (bảng `parent_accounts` trong `data.db`).

## Luật chơi/mở khóa

- Mỗi thế giới có 8 nhiệm vụ: học từ → nghe & tìm → nối → điền câu → xếp chữ → nói → hội thoại (3 đoạn, chọn câu trả lời đúng cho nhân vật dẫn) → **trùm**.
- Phải xong "Meet the words" mới làm được các nhiệm vụ khác; phải xong 7 nhiệm vụ đầu mới thách đấu trùm.
- Sao: ≥90% đúng ngay lần đầu = 3 sao, ≥60% = 2 sao, còn lại 1 sao.
- Trùm cần **≥ 2 sao** mới mở cổng; thua thì chơi lại không giới hạn.

## Lưu ý

- Từ vựng và mẫu câu hiện là bản khởi đầu, **cần đối chiếu với sách Global Success** (đúng lớp/unit) trước khi dùng chính thức.
- Nhận diện giọng nói dùng Web Speech API (Chrome/Edge/Safari). Nơi không hỗ trợ hoặc bị chặn micro, game chuyển sang chế độ "tự xác nhận".
- Hình: Twemoji © Twitter, Inc. & contributors, giấy phép CC-BY 4.0 (đã ghi ở chân trang game). Nếu đổi sang nguồn hình khác, nhớ cập nhật ghi công.
- Khi đưa lên mạng thật: chạy sau HTTPS (cookie, micro yêu cầu), thêm cờ `Secure` cho cookie ở `server/server.js`.

## Triển khai thật (checklist)

- Chạy sau HTTPS (micro/nhận diện giọng nói và cookie yêu cầu). Đặt `COOKIE_SECURE=1` để cookie đăng nhập có cờ `Secure`.
- Đứng sau reverse proxy (nginx, Caddy…): đặt `TRUST_PROXY=1` để giới hạn tốc độ đăng nhập theo IP thật (đọc `X-Forwarded-For`); proxy phải ghi đè header này, không chuyển tiếp nguyên từ client.
- `PORT`, `DB_FILE` (đường dẫn file SQLite — đặt trên ổ lưu bền), sao lưu `data.db` định kỳ (có thể chép file khi server tắt, hoặc dùng `sqlite3 data.db ".backup file"`).
- Server đã gửi sẵn `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`. Chưa có CSP vì game dùng style nội tuyến và Google Fonts.
- Số sao do máy bé gửi lên nên có thể bị giả; xu thưởng giới hạn bằng luật trong `shop.json` nhưng chưa chống gian lận hoàn toàn.

## Chế độ chơi (trên bản đồ)

- **Trượt patin** (`public/js/games.js`): nhân vật trượt trên đường, gặp chướng ngại vật thì dừng lại trả lời 1 câu tiếng Anh (hình→từ, nghĩa→từ, nghe-tìm hình, điền câu, hội thoại) rồi nhảy qua. Chọn một thế giới làm chủ đề hoặc ngẫu nhiên; 10 chướng ngại vật; sao theo số lần sai (≤1 sai = 3 sao). Kết quả gửi `POST /api/skate/finish`, từ đúng/sai được ghi vào sổ ôn.
- **Chạy đua nhiều người** (`public/js/race.js`, `raceApi` trong `server/server.js`): tạo phòng (mã 4 ký tự, hoặc liên kết `/?room=MÃ`), chủ phòng chọn chủ đề/ngẫu nhiên rồi bắt đầu (tối đa 8 người). Mọi người nhận cùng 10 câu; **server giữ đáp án và tính giờ** (kênh SSE `GET /api/race/events`, trả lời `POST /api/race/answer`). Sai bị khóa 2,5 giây; về đích sớm hơn = hạng cao hơn. Phòng một người không có xu.
- Xu từ trò chơi: `skateRunCoins`, `raceRankCoins`, `raceFinishCoins` và trần `gameDailyCap`/ngày trong `shop.json`.
- Câu hỏi sinh bởi `public/js/qbank.js` (dùng chung trình duyệt + server) từ từ vựng, mẫu câu và hội thoại của thế giới, nên thế giới mới tự có câu hỏi cho cả hai chế độ.
- Phòng đua nằm trong bộ nhớ server (khởi động lại là mất phòng); chạy nhiều tiến trình thì cần sticky session hoặc đưa phòng ra Redis.

## Nhân vật 3D

Phòng thay đồ hiển thị nhân vật 3D (public/js/avatar3d*.js: engine, bộ dụng cụ, nhân vật, đồ) dựng từ hình khối cơ bản, vật liệu toon + viền bằng Three.js r170 (MIT, bản sao tại public/vendor/). Kéo để xoay, chạm để nhảy. Máy không có WebGL thì tự quay về hình 2D. Thêm đồ mới: thêm hàm tạo vào bảng HATS/FACES/NECKS/HELD/PETS/BGS (khóa = id trong shop.json); thêm loài mới: thêm dòng vào SP.
