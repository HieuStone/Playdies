export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const tw = (code, cls = '') => `<img class="tw ${cls}" src="img/tw/${code}.svg" alt="" draggable="false">`;
export const rnd = a => a[Math.floor(Math.random() * a.length)];
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export const CHEERS = ['Giỏi quá! 🎉', 'Tuyệt vời!', 'Yeah! Great job!', 'Siêu đỉnh!', 'Excellent!', 'Bé thật thông minh!', 'Well done!'];
export const OOPS = ['Ối, thử lại nhé!', 'Gần đúng rồi!', 'Cố lên nào! 💪', 'Try again!'];

export function art(w) { return w.art ?? (/^[aeiou]/i.test(w.en) ? 'an' : 'a'); }
// Câu mẫu của thế giới, ví dụ "I see a dog." — blank=true thì thay từ bằng chỗ trống
export function sentence(world, w, blank = false) {
  return world.sentence
    .replace('{art}', art(w))
    .replace('{w}', blank ? '<span class="blank">&nbsp;</span>' : w.en)
    .replace(/ {2,}/g, ' ');
}
export const sentencePlain = (world, w) => sentence(world, w).replace(/<[^>]+>/g, '');

export function confetti(n = 24) {
  const em = ['2b50', '1f389', '2728', '1f451', '1f3c5'];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('span');
    c.className = 'confetti';
    c.innerHTML = tw(rnd(em));
    c.style.left = Math.random() * 100 + 'vw';
    c.style.animationDelay = Math.random() * .7 + 's';
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 3500);
  }
}

export function starsHtml(n, total = 3) {
  return Array.from({ length: total }, (_, i) => tw('2b50', i < n ? '' : 'off')).join('');
}

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
