/* The gift: the letter burns away, lights gather, a rose blooms.
   Rose artwork is a 3D render stored in js/rose-data.js. */
(() => {
'use strict';
const button = document.getElementById('gift');
const replay = document.getElementById('replay');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const BURN = 6.2, GATHER = 6.0, MORPH = 2.2, BLOOM = 4.2, SILENCE = 2.2;   // seconds
const LINE = 'A little something beautiful, for someone who makes life more beautiful.';
const STEM_END = .93;     // where the stem ends inside the rose artwork

let scene = null, raf = 0, token = 0, frames = null;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const smooth = t => { t = clamp(t); return t*t*(3 - 2*t); };
const rand = (a, b) => a + Math.random()*(b - a);
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const loadRose = () => frames || (frames = Promise.all(ROSE_FRAMES.map(load)).catch(e => { frames = null; throw e; }));

/* ───────── picture of the finished letter, so that it can burn ───────── */
async function snapshot(S, dpr) {
  const { w, h } = S.P, c = canvas(Math.round(w*dpr), Math.round(h*dpr)), g = c.getContext('2d');
  g.scale(dpr, dpr);
  const outline = (S.fill.style.clipPath.match(/polygon\((.*)\)/) || [])[1];
  const trace = () => {
    g.beginPath();
    if (outline) outline.split(',').forEach((p, i) => { const [x, y] = p.trim().split(' ').map(parseFloat); g[i ? 'lineTo' : 'moveTo'](x, y); });
    else g.rect(0, 0, w, h);
    g.closePath();
  };
  g.save(); trace(); g.clip();
  let f = g.createLinearGradient(0, 0, w*.5, h);
  f.addColorStop(0, '#fbf4e8'); f.addColorStop(1, '#eee2ca');
  g.fillStyle = f; g.fillRect(0, 0, w, h);
  const grain = getComputedStyle(document.documentElement).getPropertyValue('--grain').match(/url\(["']?(data:[^"')]+)/);
  if (grain) { g.fillStyle = g.createPattern(await load(grain[1]), 'repeat'); g.fillRect(0, 0, w, h); }
  g.shadowColor = 'rgba(217,137,165,.5)'; g.shadowBlur = 34*dpr;
  g.lineWidth = 2; g.strokeStyle = 'rgba(217,137,165,.3)';
  trace(); g.stroke(); g.shadowColor = 'transparent';
  for (let i = 1; i < 3; i++) {
    g.fillStyle = 'rgba(90,55,35,.10)'; g.fillRect(0, h*i/3 - 2, w, 2);
    g.fillStyle = 'rgba(255,255,255,.65)'; g.fillRect(0, h*i/3, w, 1.5);
  }
  const sheet = S.sheet.getBoundingClientRect();
  S.text.querySelectorAll('.w').forEach(word => {
    const s = getComputedStyle(word), r = word.getBoundingClientRect();
    g.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    g.fillStyle = s.color;
    const m = g.measureText(word.textContent);
    const asc = m.fontBoundingBoxAscent || parseFloat(s.fontSize)*.8, desc = m.fontBoundingBoxDescent || parseFloat(s.fontSize)*.2;
    g.fillText(word.textContent, r.left - sheet.left, r.top - sheet.top + (r.height - asc - desc)/2 + asc);
  });
  g.restore();
  return c;
}

/* ───────── when each bit of paper catches ───────── */
function burnField(w, h) {
  const cell = 2.4, cols = Math.ceil(w/cell), rows = Math.ceil(h/cell);
  const lattice = Array.from({ length: 4096 }, Math.random);
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi);
    const at = (a, b) => lattice[((b & 63) << 6) | (a & 63)];
    const top = at(xi, yi) + (at(xi+1, yi) - at(xi, yi))*fx, bot = at(xi, yi+1) + (at(xi+1, yi+1) - at(xi, yi+1))*fx;
    return top + (bot - top)*fy;
  };
  const time = new Float32Array(cols*rows), half = Math.min(w, h)/2;
  let lo = 1e9, hi = -1e9;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = i*cell, y = j*cell;
    const edge = Math.min(x, y, w - x, h - y) / half;
    const corner = Math.min(Math.hypot(x - w, y - h), Math.hypot(x, y - h*.9)) / Math.hypot(w, h);   // catches low down first
    const n = noise(x/46, y/46)*.62 + noise(x/15, y/15)*.26 + noise(x/5, y/5)*.09;
    const t = edge*.55 + corner*.6 + n*.75;
    time[j*cols + i] = t; if (t < lo) lo = t; if (t > hi) hi = t;
  }
  for (let k = 0; k < time.length; k++) time[k] = (time[k] - lo)/(hi - lo);
  return { cell, cols, rows, time };
}

/* ───────── sprites ───────── */
function glowSprite(rgb) {
  const c = canvas(32, 32), g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, `rgba(${rgb},1)`); r.addColorStop(.22, `rgba(${rgb},.75)`); r.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = r; g.fillRect(0, 0, 32, 32);
  return c;
}
//                   rose pink     deep red     soft gold     violet
const COLOURS = ['244,150,184', '205,34,78', '240,204,132', '176,132,255'];

/* ───────── where the lights must land ───────── */
function particles(img, box, from, count) {
  const sw = 200, sh = 300, c = canvas(sw, sh), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, sw, sh);
  const d = g.getImageData(0, 0, sw, sh).data;
  const lum = (x, y) => { const k = (y*sw + x)*4; return d[k+3] < 60 ? 0 : 30 + d[k]*.5 + d[k+1]*.4 + d[k+2]*.1; };
  const spots = [], weights = []; let total = 0;
  for (let y = 1; y < sh-1; y++) for (let x = 1; x < sw-1; x++) {
    if (d[(y*sw + x)*4 + 3] < 90) continue;
    const edge = Math.abs(lum(x+1, y) - lum(x-1, y)) + Math.abs(lum(x, y+1) - lum(x, y-1));
    const k = (y*sw + x)*4, red = d[k] > d[k+1]*1.25;
    total += (red ? 1 : .75) + edge*(red ? .085 : .06);          // petal and leaf edges draw the shape
    spots.push({ x, y, red, edge, light: d[k] }); weights.push(total);
  }
  c.width = 0;
  const list = [];
  for (let n = 0; n < count; n++) {
    const pickAt = (n + Math.random())/count*total;
    let lo = 0, hi = weights.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; weights[m] < pickAt ? lo = m + 1 : hi = m; }
    const s = spots[lo], q = Math.random();
    let col;
    if (s.red) col = s.edge > 38 ? 0 : q < .68 ? 1 : q < .86 ? 0 : q < .94 ? 2 : 3;
    else col = q < .74 ? 2 : q < .92 ? 3 : 0;                      // stem and leaves in gold
    const ty = s.y/sh;
    list.push({
      sx: from.x + Math.random()*from.w, sy: from.y + Math.random()*from.h,
      tx: box.x + (s.x + Math.random() - .5)/sw*box.w, ty: box.y + (s.y + Math.random() - .5)/sh*box.h,
      delay: (1 - ty)*.34 + Math.random()*.16,                      // grows from the stem upward
      swirl: rand(30, 120)*(Math.random() < .5 ? -1 : 1), phase: Math.random()*6.28,
      size: rand(1.7, 3.2), col
    });
  }
  return list.sort((a, b) => a.col - b.col);
}

/* ───────── the scene ───────── */
async function reveal(S) {
  const id = ++token;
  const images = await loadRose();
  const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.5 : 2);
  const rect = S.sheet.getBoundingClientRect();
  const paper = await snapshot(S, dpr);
  if (id !== token) return;

  const layer = canvas(Math.round(W*dpr), Math.round(H*dpr));
  layer.id = 'giftcanvas';
  layer.setAttribute('role', 'img');
  layer.setAttribute('aria-label', 'A single red rose');
  document.body.appendChild(layer);
  const g = layer.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  // leave room under the stem for the closing line and the replay button
  const roseH = Math.min((H - 225)/STEM_END, W*1.5*1.04), roseW = roseH/1.5;
  const box = { x: (W - roseW)/2, y: Math.max(16, (H - 205 - roseH*STEM_END)/2 + 16), w: roseW, h: roseH };
  const fit = Math.min(1, (H - 90)/S.P.h, (W - 20)/S.P.w);
  const to = { w: S.P.w*fit, h: S.P.h*fit };
  to.x = (W - to.w)/2; to.y = (H - to.h)/2;

  scene = { t: 0, last: 0, layer };
  const finalArt = () => images[images.length - 1];

  let glow = null;
  function paintGlow() {                           // painted once at low resolution, then reused
    glow = canvas(Math.ceil(W/3), Math.ceil(H/3));
    const g = glow.getContext('2d'), cx = W/2, cy = box.y + box.h*.28;
    g.scale(1/3, 1/3);
    g.fillStyle = 'rgba(12,3,20,.42)'; g.fillRect(0, 0, W, H);
    for (const [r, rgb, a] of [[box.w*1.05, '190,80,140', .26], [box.w*.6, '236,190,130', .16]]) {
      const f = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      f.addColorStop(0, `rgba(${rgb},${a})`); f.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = f; g.fillRect(cx - r, cy - r, r*2, r*2);
    }
  }
  function ambience(k) {
    if (k <= 0) return;
    if (!glow) paintGlow();
    g.globalAlpha = k; g.drawImage(glow, 0, 0, W, H); g.globalAlpha = 1;
  }
  function offerReplay() { replay.hidden = false; }

  /* the closing line, written word by word beneath the stem */
  const line = document.createElement('p');
  line.id = 'giftline';
  line.setAttribute('aria-label', LINE);
  line.style.top = Math.min(box.y + box.h*STEM_END + 8, H - 170) + 'px';
  let clock = 0;
  const words = LINE.split(' ').map(text => {
    const span = document.createElement('span');
    span.textContent = text; span.setAttribute('aria-hidden', 'true');
    line.append(span, ' ');
    const word = { span, start: clock, dur: clamp(text.length*.085, .22, .8) };
    clock += word.dur + (/[,.]$/.test(text) ? .5 : .1);
    return word;
  });
  const writingTime = clock;
  function writeLine(t) {
    for (const w of words) {
      const k = clamp((t - w.start)/w.dur);
      w.span.style.visibility = k > 0 ? 'visible' : 'hidden';     // no stray swashes before the pen arrives
      w.span.style.clipPath = k >= 1 ? 'none' : `inset(-30% ${(1 - smooth(k))*100}% -30% -15%)`;
    }
  }

  /* reduced motion: a gentle cross-fade straight to the rose */
  if (calm.matches) {
    S.sheet.style.visibility = 'hidden';
    resetPage(S);
    ambience(1);
    g.drawImage(finalArt(), box.x, box.y, box.w, box.h);
    layer.classList.add('fadein');
    line.classList.add('fadein');
    document.body.appendChild(line);
    offerReplay();
    return;
  }

  const field = burnField(S.P.w, S.P.h);
  const work = canvas(paper.width, paper.height), wg = work.getContext('2d');
  const maps = [0, 1, 2].map(() => canvas(field.cols, field.rows));
  const [holeG, charG, fireG] = maps.map(m => m.getContext('2d'));
  const holeD = holeG.createImageData(field.cols, field.rows), charD = charG.createImageData(field.cols, field.rows), fireD = fireG.createImageData(field.cols, field.rows);
  const ember = glowSprite('255,168,78'), smoke = glowSprite('178,158,176');
  const lights = COLOURS.map(glowSprite);
  const sparks = [], ashes = [], puffs = [], front = [];
  let dots = null, motes = null;

  function drawPaper(at, p) {
    const { cols, rows, time } = field;
    front.length = 0;
    const flicker = performance.now()/90;
    for (let k = 0; k < time.length; k++) {
      const d = time[k] - p, o = k*4;
      holeD.data[o+3] = d < 0 ? 255 : 0;
      // browned, then charred, paper ahead of the flame
      if (d >= 0 && d < .11) {
        const c = 1 - d/.11;
        charD.data[o] = 120 - c*105; charD.data[o+1] = 66 - c*60; charD.data[o+2] = 24 - c*20;
        charD.data[o+3] = Math.min(255, c*c*330);
      } else charD.data[o+3] = 0;
      if (d >= -.005 && d < .014 && p > 0) {
        const hot = 1 - Math.abs(d - .003)/.011, f = .65 + .35*Math.sin(flicker + k*.37);
        fireD.data[o] = 250; fireD.data[o+1] = 52 + 105*Math.max(0, hot)*f; fireD.data[o+2] = 12 + 40*Math.max(0, hot - .6);
        fireD.data[o+3] = clamp(hot*f*1.2)*235;
        front.push(k);
      } else fireD.data[o+3] = 0;
    }
    holeG.putImageData(holeD, 0, 0); charG.putImageData(charD, 0, 0); fireG.putImageData(fireD, 0, 0);
    wg.globalCompositeOperation = 'source-over';
    wg.clearRect(0, 0, work.width, work.height);
    wg.drawImage(paper, 0, 0);
    wg.globalCompositeOperation = 'source-atop';
    wg.drawImage(maps[1], 0, 0, cols, rows, 0, 0, work.width, work.height);
    wg.globalCompositeOperation = 'destination-out';
    wg.drawImage(maps[0], 0, 0, cols, rows, 0, 0, work.width, work.height);
    g.drawImage(work, at.x, at.y, at.w, at.h);
    g.globalCompositeOperation = 'lighter';
    g.drawImage(maps[2], at.x, at.y, at.w, at.h);
    g.globalAlpha = .25; g.drawImage(maps[2], at.x - 3, at.y - 4, at.w + 6, at.h + 6);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  function emit(at, dt) {
    if (!front.length) return;
    const spot = () => { const k = front[(Math.random()*front.length) | 0];
      return { x: at.x + (k % field.cols)/field.cols*at.w, y: at.y + Math.floor(k/field.cols)/field.rows*at.h }; };
    const often = rate => Math.floor(rate*dt + Math.random());
    for (let n = often(38); n-- > 0 && sparks.length < 110;) sparks.push({ ...spot(), vx: rand(-18, 18), vy: rand(-75, -18), age: 0, life: rand(.5, 1.4), r: rand(1.2, 2.8) });
    for (let n = often(34); n-- > 0 && ashes.length < 150;) ashes.push({ ...spot(), vx: rand(-14, 14), vy: rand(-8, 20), a: rand(0, 6), spin: rand(-3, 3), age: 0, life: rand(1.8, 3.6), r: rand(1.6, 5), p: rand(0, 6) });
    for (let n = often(8); n-- > 0 && puffs.length < 34;) puffs.push({ ...spot(), vx: rand(-6, 10), vy: rand(-34, -18), age: 0, life: rand(1.8, 3), r: rand(9, 18) });
  }

  function debris(dt) {
    const alive = (list, draw) => { for (let i = list.length - 1; i >= 0; i--) { const p = list[i]; p.age += dt; if (p.age >= p.life) list.splice(i, 1); else draw(p, p.age/p.life); } };
    alive(puffs, (p, k) => {
      p.x += p.vx*dt; p.y += p.vy*dt; const r = p.r*(1 + k*2.6);
      g.globalAlpha = Math.sin(Math.PI*k)*.17; g.drawImage(smoke, p.x - r, p.y - r, r*2, r*2);
    });
    alive(ashes, (p, k) => {
      p.vy += 46*dt; p.vy *= 1 - .6*dt; p.x += (p.vx + Math.sin(p.age*3 + p.p)*22)*dt; p.y += p.vy*dt; p.a += p.spin*dt;
      g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, .35 + .65*Math.abs(Math.cos(p.age*4 + p.p)));
      g.globalAlpha = Math.min(1, (1 - k)*1.8);
      g.fillStyle = p.r > 3.6 ? '#3b2c2c' : '#1d1316';
      g.beginPath(); g.moveTo(-p.r, -p.r*.3); g.lineTo(-p.r*.1, -p.r*.8); g.lineTo(p.r, -p.r*.1); g.lineTo(p.r*.4, p.r*.7); g.lineTo(-p.r*.6, p.r*.5); g.fill();
      g.restore();
    });
    g.globalCompositeOperation = 'lighter';
    alive(sparks, (p, k) => {
      p.x += (p.vx + Math.sin(p.age*8 + p.life*9)*12)*dt; p.y += p.vy*dt;
      g.globalAlpha = 1 - k; g.drawImage(ember, p.x - p.r*2, p.y - p.r*2, p.r*4, p.r*4);
    });
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  const tBurn = .8, tGather = tBurn + BURN - .6, tMorph = tGather + GATHER + .4, tBloom = tMorph + MORPH, tDone = tBloom + BLOOM;
  S.sheet.style.visibility = 'hidden';
  resetPage(S);

  function frame(now) {
    if (id !== token) return;
    const dt = Math.min(.1, (now - (scene.last || now))/1000); scene.last = now;
    const t = scene.t += dt;
    g.clearRect(0, 0, W, H);
    ambience(smooth((t - tBurn - 2)/4));

    /* 1 ─ lift the letter into view, then burn it */
    if (t < tBurn + BURN + .1) {
      const m = smooth(t/tBurn);
      const at = { x: rect.left + (to.x - rect.left)*m, y: rect.top + (to.y - rect.top)*m,
                   w: rect.width + (to.w - rect.width)*m, h: rect.height + (to.h - rect.height)*m };
      const u = clamp((t - tBurn)/BURN);
      drawPaper(at, u > 0 ? Math.pow(u, 1.12)*1.03 : -1);
      if (u > 0) emit(at, dt);
    } else if (work.width) { work.width = work.height = paper.width = paper.height = 0; maps.forEach(m => m.width = 0); }
    debris(dt);

    /* 2 ─ lights gather into a rose */
    if (t > tGather && t < tBloom) {
      if (!dots) dots = particles(images[0], box, to, W < 600 ? 3200 : 5500);
      const u = (t - tGather)/GATHER, leave = smooth((t - tMorph)/MORPH);
      g.globalCompositeOperation = 'lighter';
      for (const p of dots) {
        const k = clamp((u - p.delay)/.5);
        const born = clamp((u - p.delay*.6)*9);
        if (!born) continue;
        const e = k*k*k*(k*(k*6 - 15) + 10), free = 1 - e;
        const x = p.sx + (p.tx - p.sx)*e + Math.sin(p.phase + t*1.3 + k*4)*p.swirl*free*(.35 + k) + Math.sin(t*2.2 + p.phase*3)*.8;
        const y = p.sy + (p.ty - p.sy)*e + Math.cos(p.phase + t*1.1 + k*3)*p.swirl*free*.7 + Math.cos(t*1.9 + p.phase*5)*.8;
        const r = p.size*(1.5 - .35*e)*(1 - leave*.5);
        g.globalAlpha = born*(.5 + .22*Math.sin(t*5 + p.phase*7))*(1 - leave);
        g.drawImage(lights[p.col], x - r, y - r, r*2, r*2);
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    } else if (t >= tBloom) dots = null;

    /* 3 ─ light becomes flower, then it opens */
    if (t > tMorph) {
      const appear = smooth((t - tMorph)/MORPH);
      const b = smooth((t - tBloom)/BLOOM)*(images.length - 1);
      const i = Math.min(images.length - 2, Math.floor(b)), mix = b - i;
      const swell = .975 + .025*smooth((t - tMorph)/(MORPH + BLOOM));
      const dw = box.w*swell, dh = box.h*swell, dx = box.x - (dw - box.w)/2, dy = box.y - (dh - box.h)*.35;
      g.globalAlpha = appear; g.drawImage(images[i], dx, dy, dw, dh);
      g.globalAlpha = appear*mix; g.drawImage(images[i+1], dx, dy, dw, dh);
      g.globalAlpha = 1;
      if (!motes) motes = Array.from({ length: 34 }, () => ({ a: rand(0, 6.28), d: rand(.28, .66), y: rand(.02, .72), v: rand(.05, .16)*(Math.random() < .5 ? -1 : 1), r: rand(1.2, 3.4), c: [0, 2, 2, 3][(Math.random()*4) | 0] }));
      g.globalCompositeOperation = 'lighter';
      for (const m of motes) {
        const x = W/2 + Math.cos(m.a + t*m.v)*box.w*m.d, y = box.y + box.h*m.y + Math.sin(t*.5 + m.a*3)*9;
        g.globalAlpha = appear*(.25 + .35*(.5 + .5*Math.sin(t*1.4 + m.a*5)));
        g.drawImage(lights[m.c], x - m.r*2, y - m.r*2, m.r*4, m.r*4);
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
    // only once the bloom has finished: a breath, then the words
    const tLine = tDone + SILENCE;
    if (t > tLine) {
      if (!line.isConnected) { writeLine(0); document.body.appendChild(line); }
      if (t < tLine + writingTime + .1) writeLine(t - tLine);
    }
    if (t > tLine + writingTime + 1.5 && replay.hidden) offerReplay();
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
}

/* the burn happens in a fixed, unscrolled view even if the letter was long */
function resetPage(S) {
  document.getElementById('stage').style.height = '';
  scrollTo(0, 0);
}

window.Gift = {
  active: false,
  offer(S) {                       // called when the letter has been written
    if (this.active) return;
    this.S = S;
    button.hidden = false; button.disabled = false;
    loadRose().catch(() => {});    // decode early so the click is instant
    // long letters: bring the button into view
    setTimeout(() => { if (!button.hidden) scrollTo({ top: document.documentElement.scrollHeight, behavior: calm.matches ? 'auto' : 'smooth' }); }, 900);
  },
  reset() {
    token++;
    cancelAnimationFrame(raf);
    if (scene) { scene.layer.width = 0; scene.layer.remove(); scene = null; }
    document.getElementById('giftline')?.remove();
    this.active = false; this.S = null;
    button.hidden = true;
  }
};

button.addEventListener('click', () => {
  if (window.Gift.active || !window.Gift.S) return;     // one reveal only
  const S = window.Gift.S;
  window.Gift.active = true;
  button.disabled = true; button.hidden = true;
  document.dispatchEvent(new CustomEvent('letter:phase', { detail: 'gift' }));
  document.body.classList.add('gifting');
  reveal(S).catch(e => {                                 // never leave her stuck
    console.error(e);
    window.Gift.reset(); S.sheet.style.visibility = 'visible';
    replay.hidden = false;
  });
});
})();
