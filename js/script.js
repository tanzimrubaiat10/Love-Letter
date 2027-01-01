/* Cinematic love letter. Edit your words in index.html, not here. */
(() => {
'use strict';

const stage = document.getElementById('stage');
const hint = document.getElementById('hint');
const replayBtn = document.getElementById('replay');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;

/* ───────── helpers ───────── */
const el = (cls, parent, tag = 'div') => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (parent) parent.appendChild(n);
  return n;
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2;
// seeded random so the torn edges and wax look the same on every replay
const seeded = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

/* Every replay bumps `run`; older animations notice and stop for good. */
let run = 0;
const CANCEL = Symbol('cancel');
function tween(ms, fn, id) {
  return new Promise((res, rej) => {
    const t0 = performance.now();
    (function frame(now) {
      if (id !== run) return rej(CANCEL);
      const t = clamp((now - t0) / ms, 0, 1);
      fn(t);
      t < 1 ? requestAnimationFrame(frame) : res();
    })(t0);
  });
}
const wait = (ms, id) => tween(ms, () => {}, id);

/* ───────── procedural paper textures ───────── */
function makeTextures() {
  const rnd = seeded(91);
  const make = (size, paint) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    paint(c.getContext('2d'), size);
    return `url(${c.toDataURL()})`;
  };
  root.style.setProperty('--grain', make(180, (g, s) => {
    const d = g.createImageData(s, s);
    for (let i = 0; i < d.data.length; i += 4) {
      const light = rnd() > .5;
      d.data[i] = light ? 255 : 70; d.data[i+1] = light ? 250 : 50; d.data[i+2] = light ? 235 : 45;
      d.data[i+3] = rnd() * 30;
    }
    g.putImageData(d, 0, 0);
  }));
  root.style.setProperty('--fibre', make(320, (g, s) => {
    for (let i = 0; i < 520; i++) {
      const x = rnd()*s, y = rnd()*s, a = rnd()*6.28, l = 3 + rnd()*11;
      g.strokeStyle = rnd() > .45 ? `rgba(120,90,60,${.05 + rnd()*.11})` : `rgba(255,255,255,${.12 + rnd()*.25})`;
      g.lineWidth = .4 + rnd()*.5;
      g.beginPath(); g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a+.8)*l*.6, y + Math.sin(a+.8)*l*.6, x + Math.cos(a)*l, y + Math.sin(a)*l);
      g.stroke();
    }
  }));
}

/* ───────── wax seal: a real height map lit per pixel ───────── */
function renderWax(size, initial) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const mid = size / 2, R = size * .44;

  // monogram + pressed ring, softened, used as relief
  const m = document.createElement('canvas');
  m.width = m.height = size;
  const mg = m.getContext('2d');
  mg.filter = `blur(${size/170}px)`;
  mg.fillStyle = mg.strokeStyle = '#fff';
  mg.textAlign = 'center'; mg.textBaseline = 'middle';
  mg.font = `${size*.42}px "Letter Hand", cursive`;
  mg.fillText(initial, mid, mid + size*.015);
  mg.lineWidth = size*.012;
  mg.beginPath(); mg.arc(mid, mid, R*.6, 0, 7); mg.stroke();
  const relief = mg.getImageData(0, 0, size, size).data;

  const height = new Float32Array(size*size), alpha = new Float32Array(size*size);
  const smooth = (a, b, x) => { const t = clamp((x-a)/(b-a), 0, 1); return t*t*(3-2*t); };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = x-mid, dy = y-mid, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    const edge = R * (1 + .045*Math.sin(a*3+1.3) + .03*Math.sin(a*5+.4) + .018*Math.sin(a*11+2) + .05*Math.exp(-Math.pow((a-.9)*3, 2)));
    const i = y*size + x;
    alpha[i] = clamp(edge - r + .5, 0, 1);
    const q = r / edge;
    const dome = Math.sqrt(clamp((1 - q) / .2, 0, 1)) * size*.06;          // rounded outer lip
    const rim = Math.exp(-Math.pow((r - R*.74) / (R*.09), 2)) * size*.028;  // squeezed-up ridge
    const press = smooth(R*.68, R*.62, r) * size*.022;                      // stamped centre
    const ripple = (Math.sin(x*.11 + Math.sin(y*.07)*2) + Math.sin(y*.13 + x*.03)) * size*.0018;
    height[i] = dome + rim - press + ripple + relief[i*4+3]/255 * size*.03;
  }
  const img = g.createImageData(size, size);
  const L = [-.5, -.62, .6], ll = Math.hypot(...L); L.forEach((v, k) => L[k] = v/ll);
  let hx = L[0], hy = L[1], hz = L[2] + 1; const hl = Math.hypot(hx, hy, hz); hx/=hl; hy/=hl; hz/=hl;
  const rnd = seeded(7);
  for (let y = 1; y < size-1; y++) for (let x = 1; x < size-1; x++) {
    const i = y*size + x;
    if (!alpha[i]) continue;
    let nx = (height[i-1] - height[i+1]) * .8, ny = (height[i-size] - height[i+size]) * .8, nz = 1;
    const n = Math.hypot(nx, ny, nz); nx/=n; ny/=n; nz/=n;
    const diff = Math.max(0, nx*L[0] + ny*L[1] + nz*L[2]);
    const nh = Math.max(0, nx*hx + ny*hy + nz*hz);
    const gilt = relief[i*4+3] / 255;
    const spec = Math.pow(nh, 38)*lerp(.5, .75, gilt) + Math.pow(nh, 7)*lerp(.09, .18, gilt);
    const env = .5 + .5*Math.sin((ny*2.6 + nx*1.4) * 2);                    // metallic room reflection
    const k = .24 + diff*.8 + env*lerp(.04, .14, gilt) + (rnd()-.5)*.035;
    const base = [lerp(128, 218, gilt), lerp(30, 176, gilt), lerp(58, 108, gilt)];
    img.data[i*4]   = base[0]*k + spec*255;
    img.data[i*4+1] = base[1]*k + spec*lerp(196, 232, gilt);
    img.data[i*4+2] = base[2]*k + spec*lerp(204, 178, gilt);
    img.data[i*4+3] = alpha[i]*255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/* cut a piece (polygon in 0..1 units) out of the rendered seal */
function waxPiece(src, poly, parent, x, y, size) {
  const c = el('wax', parent, 'canvas');
  c.width = c.height = src.width;
  const g = c.getContext('2d');
  g.beginPath();
  poly.forEach(([px, py], i) => g[i ? 'lineTo' : 'moveTo'](px*src.width, py*src.width));
  g.closePath(); g.save(); g.clip();
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-atop';   // freshly broken edge catches light
  g.strokeStyle = 'rgba(240,160,180,.42)'; g.lineWidth = src.width*.018; g.stroke();
  g.restore();
  Object.assign(c.style, { left: x+'px', top: y+'px', width: size+'px', height: size+'px' });
  return c;
}

/* ───────── scene ───────── */
let S; // everything belonging to the current run

function build() {
  stage.textContent = '';
  stage.style.height = '';
  window.scrollTo(0, 0);
  const vw = stage.clientWidth, vh = stage.clientHeight;
  const W = Math.round(Math.min(vw * .88, 440, vh * 1.05));
  const H = Math.round(W * .66);
  const ex = (vw - W) / 2, ey = (vh - H) / 2;
  const tip = H * .59;
  S = { vw, vh, W, H, ex, ey, tip };

  const layer = z => {
    const n = el('layer', stage);
    n.style.cssText = `width:${W}px;height:${H}px;z-index:${z};--w:${W}px;--h:${H}px`;
    return n;
  };
  S.backL = layer(1); S.letterL = el('layer', stage); S.letterL.style.zIndex = 2;
  S.frontL = layer(3); S.flapL = layer(4);

  const sh = el('shadow', S.backL);
  sh.style.cssText = `left:6%;right:6%;top:${H+14}px;height:26px`;
  el('paper-tex', el('back', S.backL));

  const front = el('front', S.frontL);
  const pocket = el('pocket', front);
  const fold = (name, poly) => {
    const f = el('fold ' + name, pocket);
    const a = el('', f, 'i'); a.style.clipPath = `polygon(${poly})`;
    el('paper-tex', a);
  };
  fold('left', '0 0, 52% 56%, 52% 60%, 0 100%');
  fold('right', '100% 0, 48% 56%, 48% 60%, 100% 100%');
  fold('bottom', '0 100%, 44% 51%, 47% 49%, 50% 48.5%, 53% 49%, 56% 51%, 100% 100%');
  const name = el('name', front);
  name.textContent = LETTER.recipient;

  /* flap: a slightly rounded point, two faces, gold foil line */
  const flapShadow = el('flap flap-shadow', S.flapL);
  const flap = el('flap', flapShadow);
  const pts = [[0,0],[W,0],[W*.56,tip*.93],[W*.53,tip*.985],[W*.5,tip],[W*.47,tip*.985],[W*.44,tip*.93]];
  const clip = `polygon(${pts.map(p => p[0]+'px '+p[1]+'px').join(',')})`;
  const outer = el('face outer', flap); outer.style.clipPath = clip; el('paper-tex', outer);
  const inner = el('face inner', flap); inner.style.clipPath = clip; el('', inner, 'b'); el('paper-tex', inner);
  inner.style.visibility = 'hidden';
  outer.insertAdjacentHTML('beforeend',
    `<svg class="edge"><path d="M14 5 L${W*.445} ${tip*.9} Q${W*.5} ${tip*.975} ${W*.555} ${tip*.9} L${W-14} 5" stroke="#d9bd86" stroke-width="1.1" opacity=".75"/></svg>`);
  S.flap = flap; S.outer = outer; S.inner = inner; S.name = name;

  /* seal */
  const ss = Math.round(W * .23), sx = W/2 - ss/2, sy = tip - ss/2 - 3;
  const initial = (Array.from(LETTER.recipient.trim())[0] || '♥').toUpperCase();
  S.wax = renderWax(Math.round(ss * Math.min(devicePixelRatio || 1, 2.5)), initial);
  S.seal = { ss, sx, sy };
  const line = [[0,.56],[.17,.50],[.29,.57],[.41,.47],[.5,.53],[.61,.45],[.72,.52],[.84,.46],[1,.51]];
  S.line = line;
  S.whole = waxPiece(S.wax, [[0,0],[1,0],[1,1],[0,1]], S.flapL, sx, sy, ss);
  S.whole.style.zIndex = 5;
  S.top = waxPiece(S.wax, [[0,0],[1,0], ...[...line].reverse()], S.flapL, sx, sy, ss);
  S.bottom = waxPiece(S.wax, [...line, [1,1],[0,1]], S.frontL, sx, sy, ss);
  S.top.style.visibility = S.bottom.style.visibility = 'hidden';

  const open = el('', stage, 'button');
  open.id = 'open'; open.type = 'button';
  open.setAttribute('aria-label', `Open the letter for ${LETTER.recipient}`);
  open.style.cssText = `left:${ex}px;top:${ey}px;width:${W}px;height:${H}px`;
  open.onclick = () => play(run);
  S.open = open;

  place(0, 0, 1);
  buildLetter();
  // shrink a long name until it fits
  let fs = W * .082;
  while (name.scrollWidth > name.clientWidth + 1 && fs > 12) name.style.fontSize = (--fs) + 'px';
}

/* move the whole envelope */
function place(dx, dy, scale, rot = 0) {
  S.pos = { dx, dy };
  for (const l of [S.backL, S.frontL, S.flapL])
    l.style.transform = `translate3d(${S.ex+dx}px,${S.ey+dy}px,0) rotate(${rot}deg) scale(${scale})`;
}

/* gentle idle float */
function float(id) {
  const t0 = performance.now();
  (function frame(t) {
    if (id !== run || S.opening) return;
    if (!calm.matches) {
      const k = (t - t0) / 1000;
      place(0, Math.sin(k*1.1)*4, 1, Math.sin(k*.7)*.5);
    }
    requestAnimationFrame(frame);
  })(t0);
}

/* ───────── letter text + intelligent sizing ───────── */
function buildText(box) {
  const add = (cls, text) => {
    const p = el(cls, box, 'p');
    text.split(/(\s+)/).forEach(tok => {
      if (!tok) return;
      if (/^\s+$/.test(tok)) p.append(tok);
      else el('w', p, 'span').textContent = tok;
    });
  };
  add('greet', `Dear ${LETTER.recipient},`);
  LETTER.message.replace(/\r/g, '').trim().split(/\n\s*\n/).forEach(t => add('body', t.trim()));
  add('close', LETTER.closing);
  add('sign', LETTER.sender);
}

function buildLetter() {
  const sheet = el('sheet', S.letterL);
  el('gilt', sheet);
  S.fill = el('fill', sheet);
  const creases = el('creases', sheet);
  el('', creases, 'i'); el('', creases, 'i');
  S.text = el('text', sheet);
  buildText(S.text);
  S.nib = el('nib', sheet);
  S.sheet = sheet; S.creases = creases;
  size();
}

function size() {
  const { vw, vh } = S;
  const maxW = Math.min(vw - 20, 540), maxH = vh - 96;
  const measure = (w, fs) => {
    const pad = `${Math.round(clamp(w*.085, 24, 48))}px ${Math.round(clamp(w*.085, 22, 50))}px`;
    S.sheet.style.width = w + 'px';
    S.text.style.setProperty('--fs', fs + 'px');
    S.text.style.setProperty('--pad', pad);
    const h = S.text.offsetHeight;
    const lines = [...S.text.children].reduce((n, p) => n + Math.round(p.offsetHeight / parseFloat(getComputedStyle(p).lineHeight)), 0);
    return { h, lines };
  };
  const base = vw < 600 ? 21 : 23;
  let w = Math.min(maxW, 370), fs = base;
  let m = measure(w, fs);                        // real rendered line count
  if (m.lines <= 6) w = Math.min(maxW, 330);
  else if (m.lines <= 10) w = Math.min(maxW, 390);
  else w = Math.min(maxW, m.lines <= 16 ? 380 : 540);
  m = measure(w, fs);
  while ((m.lines > 16 || m.h > maxH) && fs > 17) m = measure(w, fs -= .5);
  const h = Math.ceil(Math.max(m.h, w * .62));
  S.P = { w, h, x: (vw - w)/2, y: Math.max(60, (maxH - h)/2 + 12) };

  S.sheet.style.height = h + 'px';
  S.text.style.paddingTop = '';
  if (h > m.h) S.text.style.marginTop = (h - m.h)/2 + 'px'; else S.text.style.marginTop = '0';
  S.letterL.style.width = w + 'px'; S.letterL.style.height = h + 'px';
  const shape = torn(w, h, 0, h, true, true);
  S.sheet.firstChild.style.clipPath = shape.outer;
  S.fill.style.clipPath = shape.inner;
  [...S.creases.children].forEach((c, i) => c.style.top = h*(i+1)/3 + 'px');
  stage.style.height = Math.max(vh, S.P.y + h + 86) + 'px';  // long letters scroll, never clip
}

/* deckled outline for a slice of the sheet, plus an inset copy that leaves a gilt edge */
function torn(w, total, y0, y1, capTop, capBottom) {
  const jit = k => { const v = Math.sin(k*12.9898)*43758.5453; return (v - Math.floor(v)) * 1.6; };
  const h = y1 - y0, step = 9;
  const poly = inset => {
    const p = [], add = (x, y) => p.push(`${x.toFixed(1)}px ${y.toFixed(1)}px`);
    const t = capTop ? inset : 0, b = capBottom ? inset : 0;
    for (let x = 0; x < w; x += step) add(clamp(x, inset, w-inset), t + (capTop ? jit(x+1) : 0));
    for (let y = 0; y < h; y += step) add(w - inset - jit(y0+y+500), clamp(y, t, h-b));
    for (let x = w; x > 0; x -= step) add(clamp(x, inset, w-inset), h - b - (capBottom ? jit(x+900) : 0));
    for (let y = h; y > 0; y -= step) add(inset + jit(y0+y+1300), clamp(y, t, h-b));
    return `polygon(${p.join(',')})`;
  };
  return { outer: poly(0), inner: poly(1.3) };
}

function buildPanels() {
  const { w, h } = S.P, ph = h / 3;
  S.panels = [0, 1, 2].map(i => {
    const p = el('panel', S.letterL);
    p.style.cssText = `top:${i*ph}px;height:${ph + (i < 2 ? .6 : 0)}px;z-index:${[3,1,2][i]}`;
    const shape = torn(w, h, i*ph, i*ph + ph + (i < 2 ? .6 : 0), i === 0, i === 2);
    const faces = ['front-face', 'back-face'].map(cls => {
      const f = el('face ' + cls, p);
      f.style.clipPath = shape.outer;
      el('sheetfill', f).style.clipPath = shape.inner;
      el('shade', f);
      return f;
    });
    p.front = faces[0]; p.backF = faces[1];
    return p;
  });
  S.panels[0].style.transformOrigin = '50% 100%';
  fold(0, -180); fold(1, 0); fold(2, 180);
}

/* set a panel's fold angle and light it accordingly */
function fold(i, angle) {
  const p = S.panels[i], rad = angle * Math.PI/180;
  const back = Math.abs(angle) > 90;
  p.style.transform = `perspective(1300px) rotateX(${angle}deg)`;
  p.front.style.display = back ? 'none' : '';
  p.backF.style.display = back ? '' : 'none';
  // the back face is mirrored by the rotation; flip it so its outline lines up
  p.backF.style.transform = 'scaleY(-1)';
  const bend = Math.abs(Math.sin(rad)), dir = i === 0 ? '0deg' : '180deg';
  const face = back ? p.backF : p.front;
  face.lastChild.style.background =
    `linear-gradient(${dir}, rgba(60,35,20,${.08 + bend*.34}), rgba(60,35,20,${bend*.08}) 45%, rgba(255,250,235,${bend*.3}) 75%, rgba(60,35,20,${bend*.16}))`;
}

/* tells the sky and the heading which part of the story we're in */
function phase(name) {
  document.body.classList.toggle('opened', name !== 'envelope');
  document.body.classList.toggle('gifting', name === 'gift');
  document.dispatchEvent(new CustomEvent('letter:phase', { detail: name }));
}

/* ───────── stages ───────── */
async function breakSeal(id) {
  const { ss, sx, sy } = S.seal;
  // crack races across the wax
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'crack');
  svg.setAttribute('viewBox', '0 0 1 1');
  svg.style.cssText = `z-index:6;left:${sx}px;top:${sy}px;width:${ss}px;height:${ss}px`;
  const d = 'M' + S.line.map(([x, y]) => `${.06 + x*.88} ${y}`).join(' L');
  svg.innerHTML = `<path d="${d}" stroke="#e79ab0" stroke-width=".009" transform="translate(0 .016)"/><path d="${d}" stroke="#25040f" stroke-width=".02" stroke-linejoin="miter"/>`;
  S.flapL.appendChild(svg);
  const paths = [...svg.children];
  paths.forEach(p => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
  await tween(520, t => {
    const step = Math.min(1, Math.floor(t*6)/6 + t*.12);      // wax snaps in jerks
    paths.forEach(p => p.style.strokeDashoffset = p.getTotalLength() * (1 - step));
    place(0, 0, 1 - Math.sin(Math.PI*t)*.012);
  }, id);
  await wait(130, id);
  svg.remove();
  S.whole.remove();              // swap the intact seal for its two halves
  S.top.style.visibility = S.bottom.style.visibility = '';

  // chips fall under gravity
  const rnd = seeded(33), bits = [];
  for (let k = 0; k < 11; k++) {
    const cx = .14 + rnd()*.72, cy = .47 + rnd()*.1, r = .025 + rnd()*.05;
    const poly = [0,1,2,3].map(j => [cx + Math.cos(j*1.57 + rnd())*r*(.5+rnd()), cy + Math.sin(j*1.57 + rnd())*r*(.5+rnd())]);
    const n = waxPiece(S.wax, poly, S.flapL, sx, sy, ss);
    n.style.transformOrigin = `${cx*100}% ${cy*100}%`;
    n.style.zIndex = 7;
    bits.push({ n, vx: (cx-.5)*190 + (rnd()-.5)*60, vy: -30 - rnd()*110, spin: (rnd()-.5)*620, tumble: 200 + rnd()*500 });
  }
  const dur = 1.25;
  tween(dur*1000, t => {
    const s = t*dur;
    bits.forEach(b => {
      b.n.style.transform = `translate(${b.vx*s}px,${b.vy*s + 560*s*s}px) rotate(${b.spin*s}deg) rotateX(${b.tumble*s}deg)`;
      b.n.style.opacity = clamp((1 - t)*3, 0, 1);
    });
  }, id).then(() => bits.forEach(b => b.n.remove())).catch(() => {});
  await tween(360, t => {
    const e = 1 - Math.pow(1-t, 3);
    S.top.style.transform = `translateY(${-3*e}px) rotate(${-2.5*e}deg)`;
    S.bottom.style.transform = `translate(${e}px,${4*e}px) rotate(${3*e}deg)`;
  }, id);
}

async function openFlap(id) {
  await tween(1500, t => {
    // paper resists, swings, then settles with a tiny rebound
    let a = ease(clamp(t/.86, 0, 1)) * 180;
    if (t > .86) a = 180 - Math.sin((t-.86)/.14*Math.PI) * 6;
    const past = a > 90;
    S.flapL.style.zIndex = past ? 0 : 4;
    S.outer.style.visibility = past ? 'hidden' : '';
    S.inner.style.visibility = past ? '' : 'hidden';
    S.top.style.visibility = past ? 'hidden' : '';
    const tf = `perspective(1100px) rotateX(${a}deg)`;
    S.flap.style.transform = tf;
    S.top.style.transformOrigin = `50% ${-S.seal.sy}px`;
    S.top.style.transform = `${tf} translateY(-3px)`;
    (past ? S.inner : S.outer).style.filter = `brightness(${1 - Math.sin(a*Math.PI/180)*.42})`;
  }, id);
}

async function takeOutLetter(id) {
  const { W, H, ex, ey, vw, vh, P } = S;
  buildPanels();
  phase('letter');
  const ph = P.h/3;
  const s0 = Math.min(W*.9 / P.w, H*.84 / ph);       // folded packet fits the envelope
  const fh = ph*s0;
  const set = (cx, cy, s, tilt = 0) => {             // cx,cy = centre of the folded packet
    S.letterL.style.transform = `translate3d(${cx - P.w/2}px,${cy - P.h/2}px,0) rotate(${tilt}deg) scale(${s})`;
  };
  const cx = ex + W/2;
  const startY = ey + H - fh/2 - 6;
  const drop = clamp(vh - 24 - (ey + H), 0, fh*.6);  // envelope is drawn down as the letter comes up
  const outY = ey + drop - fh/2 - 4;
  const finalY = Math.max(outY, fh/2 + 10);
  set(cx, startY, s0);
  S.letterL.classList.add('lift');

  await tween(2100, t => {
    const e = ease(t);
    place(0, drop * ease(clamp(t*1.4, 0, 1)), 1);
    set(cx, lerp(startY, finalY, e), s0, Math.sin(t*Math.PI)*-1.4);
  }, id);

  /* envelope recedes behind the letter */
  S.letterL.style.zIndex = 8;
  const midY = P.y + P.h/2;
  await tween(1500, t => {
    const e = ease(t);
    set(lerp(cx, P.x + P.w/2, e), lerp(finalY, midY, e), lerp(s0, 1, e));
    place(0, lerp(drop, midY - (ey + H/2), e), lerp(1, .8, e));
    for (const l of [S.backL, S.frontL, S.flapL]) {
      l.style.opacity = 1 - clamp((t-.3)/.7, 0, 1);
      l.style.filter = `brightness(${1 - e*.5}) blur(${e*3}px)`;
    }
  }, id);
  for (const l of [S.backL, S.frontL, S.flapL]) l.style.display = 'none';
}

async function unfold(id) {
  await wait(250, id);
  for (const [i, from] of [[0, -180], [2, 180]]) {
    await tween(1250, t => {
      let k = ease(clamp(t/.9, 0, 1));
      let a = from * (1 - k);
      if (t > .9) a = Math.sign(from) * Math.sin((t-.9)/.1*Math.PI) * 4;
      fold(i, a);
    }, id);
    await wait(120, id);
  }
  showSheet();
}

function showSheet() {
  S.letterL.classList.remove('lift');
  S.letterL.style.zIndex = 8;
  S.letterL.style.transform = `translate3d(${S.P.x}px,${S.P.y}px,0)`;
  S.sheet.style.visibility = 'visible';
  (S.panels || []).forEach(p => p.remove());
  S.panels = null;
}

/* ───────── handwriting ───────── */
/* Pre-calculate geometry once so the animation loop never touches layout */
function measureWords() {
  const sheetRect = S.sheet.getBoundingClientRect();
  return [...S.text.querySelectorAll('.w')].map(word => {
    const r = word.getBoundingClientRect();
    const chars = word.textContent.length;
    const duration = clamp(chars * 48, 140, 650);
    return {
      el: word,
      left: r.left - sheetRect.left,
      top: r.top - sheetRect.top,
      width: r.width,
      height: r.height,
      duration,
      endChar: word.textContent.slice(-1),
      parent: word.parentNode
    };
  });
}

async function write(id) {
  const items = measureWords();
  S.writing = true;

  for (let n = 0; n < items.length && S.writing; n++) {
    const item = items[n];
    const next = items[n + 1];

    await tween(item.duration, t => {
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const rightInset = (1 - e) * 100;
      item.el.style.clipPath = `inset(-30% ${rightInset}% -30% -10%)`;

      const wave = Math.sin(t * item.width * 0.28) * 0.11 + Math.cos(t * Math.PI) * 0.04;
      const nx = item.left + item.width * e;
      const ny = item.top + item.height * (0.58 + wave);

      S.nib.style.transform = `translate3d(${nx}px, ${ny}px, 0)`;
      S.nib.style.opacity = S.writing ? 0.85 : 0;

      const screenY = S.P.y + item.top - window.scrollY;
      if (screenY > innerHeight - 110) window.scrollBy(0, 2);
    }, id);

    item.el.classList.add('done');

    let pause = /[.!?…]/.test(item.endChar) ? 340 : /[,;:—]/.test(item.endChar) ? 200 : 45;
    if (next && next.parent !== item.parent) pause += 280;
    if (next && S.writing) {
      if (pause > 80) S.nib.style.opacity = 0;
      await wait(pause, id);
    }
  }
  finish();
}

function finish() {
  S.writing = false;
  S.nib.style.opacity = 0;
  S.text.querySelectorAll('.w').forEach(w => w.classList.add('done'));
  Gift.offer(S);          // "Read it again" now appears after the gift
}

async function play(id) {
  if (id !== run || S.opening) return;     // ignore double taps
  S.opening = true;
  S.open.remove();
  hint.style.opacity = 0;
  phase('opening');
  try {
    if (calm.matches) {
      for (const l of [S.backL, S.frontL, S.flapL]) l.style.display = 'none';
      phase('letter');
      showSheet();
      finish();
      return;
    }
    place(0, 0, 1);
    await breakSeal(id);
    await openFlap(id);
    await takeOutLetter(id);
    await unfold(id);
    await wait(900, id);
    await write(id);
  } catch (e) {
    if (e !== CANCEL) { console.error(e); showSheet(); finish(); }  // never leave her with a blank page
  }
}

function reset() {
  run++;
  Gift.reset();
  replayBtn.hidden = true;
  hint.style.opacity = '';
  phase('envelope');
  build();
  float(run);
}
replayBtn.addEventListener('click', reset);

/* tap the letter while it is writing to show everything at once */
stage.addEventListener('click', e => { if (S && S.writing && e.target.closest('.sheet')) finish(); });

/* rotate / resize (width changes only, so the mobile URL bar doesn't restart things) */
let lastW = innerWidth, timer;
addEventListener('resize', () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (innerWidth === lastW) return;
    lastW = innerWidth;
    if (Gift.active) return;
    if (S.sheet.style.visibility === 'visible') {
      S.vw = stage.clientWidth; S.vh = innerHeight;
      size(); S.letterL.style.transform = `translate3d(${S.P.x}px,${S.P.y}px,0)`;
    } else reset();
  }, 200);
});

/* ───────── golden dust ───────── */
function dust() {
  const c = document.getElementById('dust'), g = c.getContext('2d');
  let w, h;
  const fit = () => { w = c.width = innerWidth; h = c.height = innerHeight; };
  addEventListener('resize', fit); fit();
  const motes = Array.from({ length: 46 }, () => ({
    x: Math.random(), y: Math.random(), r: .4 + Math.random()**3*2.4,
    v: .003 + Math.random()*.008, p: Math.random()*7 }));
  (function frame(t) {
    g.clearRect(0, 0, w, h);
    for (const m of motes) {
      const y = ((m.y - (calm.matches ? 0 : t/1000*m.v)) % 1 + 1) % 1;
      const x = m.x*w + Math.sin(t/3400 + m.p)*14;
      g.fillStyle = `rgba(${m.p < 1.4 ? '226,146,174' : '240,207,142'},${(.18 + .28*(.5 + .5*Math.sin(t/1300 + m.p*3))).toFixed(2)})`;
      g.beginPath(); g.arc(x, y*h, m.r, 0, 7); g.fill();
    }
    if (!calm.matches) requestAnimationFrame(frame);
  })(0);
}

makeTextures();
dust();
// wait for the handwriting font so measurements and the monogram are right
const fontReady = document.fonts
  ? Promise.all([
      document.fonts.load('30px "Letter Hand"', 'A' + LETTER.recipient),
      document.fonts.load('30px "Body Hand"', LETTER.message)
    ])
  : Promise.resolve();
fontReady.catch(() => {}).then(reset);
})();
