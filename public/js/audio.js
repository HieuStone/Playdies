let ac;
function tone(f, d = .15, type = 'sine', when = 0, vol = .18) {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d);
  } catch (e) { /* trình duyệt chặn âm thanh: bỏ qua */ }
}
export const sfx = {
  tap: () => tone(520, .06),
  good: () => { tone(660, .12); tone(880, .12, 'sine', .12); tone(1100, .2, 'sine', .24); },
  bad: () => tone(200, .25, 'sawtooth', 0, .1),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .25, 'triangle', i * .13)),
  letter: i => tone(500 + i * 70, .1),
};

let voice;
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter(v => /^en[-_]/i.test(v.lang));
  const pref = [/Google US English/i, /Aria|Jenny|Zira|Samantha|Female/i, /en[-_]US/i];
  for (const p of pref) { const v = vs.find(v => p.test(v.name) || p.test(v.lang)); if (v) return v; }
  return vs[0];
}
export function speak(text, rate = .8) {
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    voice = voice || pickVoice();
    if (voice) u.voice = voice;
    u.lang = 'en-US'; u.rate = rate; u.pitch = 1.15;
    speechSynthesis.speak(u);
  } catch (e) { /* không có giọng đọc */ }
}
if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = () => { voice = pickVoice(); };

/* Nhận diện giọng nói (Chrome/Edge/Safari). Không hỗ trợ -> canListen=false, game dùng chế độ tự xác nhận */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = !!SR;
export function listenFor(word) {
  return new Promise(resolve => {
    let done = false;
    const finish = r => { if (!done) { done = true; resolve(r); } };
    try {
      const r = new SR();
      r.lang = 'en-US'; r.maxAlternatives = 5; r.interimResults = false;
      r.onresult = e => {
        const alts = [...e.results[0]].map(a => a.transcript.toLowerCase().replace(/[^a-z0-9' ]/g, '').trim());
        const target = word.toLowerCase();
        finish({ ok: alts.some(a => a.split(/\s+/).includes(target) || a.replace(/\s/g, '') === target.replace(/\s/g, '')), heard: alts[0] });
      };
      r.onerror = e => finish({ error: e.error });
      r.onend = () => finish({ ok: false, heard: '' });
      r.start();
    } catch (e) { finish({ error: 'unsupported' }); }
  });
}
