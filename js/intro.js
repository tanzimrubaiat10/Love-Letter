/* Opening greeting, shown once before the envelope. */
(() => {
'use strict';
const box = document.getElementById('intro'), stage = document.getElementById('stage');
const end = () => {
  document.body.classList.remove('intro');
  stage.inert = false;
  box.remove();
};
stage.inert = true;
const [first, second, name] = box.children;
name.textContent = LETTER.recipient;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pause = ms => new Promise(r => setTimeout(r, ms));

/* words drift into focus one after another */
function split(line) {
  const words = line.textContent.split(' ');
  line.textContent = '';
  words.forEach((w, i) => {
    const s = document.createElement('span');
    s.textContent = w; s.style.transitionDelay = (i * .28) + 's';
    line.append(s, ' ');
  });
}
split(first); split(second);

async function show(line, hold) {
  line.classList.add('on');
  await pause(hold);
  line.classList.remove('on');
  await pause(900);
}

(async () => {
  await (document.fonts ? document.fonts.load('30px "Letter Hand"', name.textContent).catch(() => {}) : null);
  await pause(calm ? 100 : 900);
  await show(first, 2200);
  await show(second, 2800);
  name.classList.add('on');
  await pause(2800);
  box.classList.add('leave');
  await pause(1200);                          // let the name clear before the envelope rises
  end();
})().catch(end);
})();
