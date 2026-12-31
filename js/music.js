/* Background music. The file path is MUSIC_FILE in index.html.
   If the file is missing, no button appears and nothing else is affected. */
(() => {
'use strict';
const button = document.getElementById('sound');
if (typeof MUSIC_FILE !== 'string' || !MUSIC_FILE) return;
const VOLUME = .35;            // 0 to 1
const audio = new Audio();
audio.loop = true; audio.preload = 'auto'; audio.volume = 0;
let muted = false, started = false, broken = false, fading;

function fade(to, ms, then) {
  clearInterval(fading);
  const from = audio.volume, t0 = performance.now();
  fading = setInterval(() => {
    const t = Math.min(1, (performance.now() - t0) / ms);
    audio.volume = from + (to - from) * t;
    if (t === 1) { clearInterval(fading); if (then) then(); }
  }, 40);
}
function label() {
  button.classList.toggle('off', muted || !started);
  button.setAttribute('aria-label', muted || !started ? 'Play music' : 'Mute music');
}
function start() {
  if (broken || muted || !audio.paused) return;
  audio.play().then(() => { started = true; fade(VOLUME, 3500); label(); }).catch(() => {});
}
audio.addEventListener('error', () => { broken = true; button.hidden = true; });
audio.addEventListener('loadedmetadata', () => { button.hidden = false; label(); });
audio.src = MUSIC_FILE;

// browsers only allow sound after the person has touched the page
['pointerup', 'keydown'].forEach(type => document.addEventListener(type, e => {
  if (!button.contains(e.target)) start();
}));
button.addEventListener('click', () => {
  if (!started || audio.paused) { muted = false; start(); return; }
  muted = true; label(); fade(0, 700, () => audio.pause());
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) audio.pause(); else if (started && !muted) start();
});
})();
