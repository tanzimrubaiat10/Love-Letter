/* New Year sky: canvas fireworks that sit behind the envelope and letter. */
(() => {
'use strict';
const c = document.getElementById('sky'), g = c.getContext('2d');
if (matchMedia('(prefers-reduced-motion: reduce)').matches) { c.remove(); return; }

const COLOURS = ['255,208,128', '255,236,196', '196,150,255', '150,104,232', '224,198,255', '240,158,188', '212,78,116'];
// gold and violet listed twice, so pink and rose stay occasional
const PICK = [0, 1, 2, 3, 4, 0, 1, 2, 3, 4, 5, 6];
const pick = () => PICK[Math.floor(Math.random() * PICK.length)];
const TRAIL = 11, MAX = innerWidth < 700 ? 520 : 800;
const rand = (a, b) => a + Math.random() * (b - a);
let W, H, unit, rockets = [], sparks = [], flashes = [], next = .3, last = 0, loud = true, hushed = false;

function fit() {
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  W = innerWidth; H = innerHeight;
  c.width = W * dpr; c.height = H * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  unit = Math.min(W, H * .7);
}

/* one-off soft dot, reused for every glowing head */
const sprites = COLOURS.map(rgb => {
  const s = document.createElement('canvas'); s.width = s.height = 32;
  const x = s.getContext('2d'), r = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,250,235,1)'); r.addColorStop(.18, `rgba(${rgb},.85)`); r.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = r; x.fillRect(0, 0, 32, 32);
  return s;
});

function launch() {
  // while the letter is being read, keep bursts high and toward the sides
  const x = loud ? rand(W*.1, W*.9) : (Math.random() < .5 ? rand(W*.04, W*.22) : rand(W*.78, W*.96));
  const apex = H * rand(.09, loud ? .38 : .24), grav = H * .55;
  rockets.push({ x, y: H + 8, vx: rand(-18, 18), vy: -Math.sqrt(2 * grav * (H - apex)), grav,
    col: pick(), tail: [], emit: 0 });
}

function add(p) {
  if (sparks.length >= MAX) return;
  p.age = 0; p.tail = []; sparks.push(p);
}

function burst(r) {
  const willow = Math.random() < .28;
  const big = rand(.55, 1.15) * (loud ? 1 : .7);
  const col = willow ? 0 : r.col, second = pick();
  const n = Math.round((willow ? 70 : 105) * big);
  const speed = unit * (willow ? .5 : .72) * big;
  for (let i = 0; i < n; i++) {
    // even spread over a sphere, then flattened to the screen, so it reads as 3D
    const z = rand(-1, 1), a = rand(0, Math.PI*2), flat = Math.sqrt(1 - z*z);
    const v = speed * (Math.random() < .2 ? rand(.35, .65) : rand(.9, 1.05));
    add({ x: r.x, y: r.y, vx: Math.cos(a)*flat*v, vy: Math.sin(a)*flat*v,
      drag: willow ? 1.35 : 1.9, grav: unit * (willow ? .2 : .13), size: rand(1, 1.8),
      life: willow ? rand(2.4, 3.5) : rand(1.3, 2.2), col: i % 4 ? col : second,
      glitter: willow || Math.random() < .18 });
  }
  flashes.push({ x: r.x, y: r.y, col, age: 0, r: unit * big * .9 });
}

function step(p, dt) {
  p.tail.push(p.x, p.y);
  if (p.tail.length > TRAIL*2) p.tail.splice(0, 2);
  p.x += p.vx*dt; p.y += p.vy*dt;
}

function streak(p, colour, alpha, width) {
  if (!p.tail.length || alpha <= .01) return;
  g.lineWidth = width; g.strokeStyle = `rgba(${COLOURS[colour]},${alpha})`;
  g.beginPath(); g.moveTo(p.tail[0], p.tail[1]);
  for (let i = 2; i < p.tail.length; i += 2) g.lineTo(p.tail[i], p.tail[i+1]);
  g.lineTo(p.x, p.y); g.stroke();
}

function dot(p, colour, alpha, radius) {
  if (alpha <= .01) return;
  g.globalAlpha = Math.min(1, alpha);
  g.drawImage(sprites[colour], p.x - radius, p.y - radius, radius*2, radius*2);
  g.globalAlpha = 1;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.033, (now - (last || now)) / 1000); last = now;
  if (!dt) return;
  next -= dt;
  if (next <= 0 && !hushed) {
    launch();
    if (loud && Math.random() < .22) launch();
    next = loud ? rand(.55, 1.4) : rand(3, 5.5);
  }
  if (hushed && !rockets.length && !sparks.length && !flashes.length) return;
  g.clearRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  g.lineCap = g.lineJoin = 'round';

  // each explosion briefly lights the night around it
  flashes = flashes.filter(f => (f.age += dt) < .9);
  for (const f of flashes) {
    const k = Math.pow(1 - f.age/.9, 2) * .17;
    const r = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
    r.addColorStop(0, `rgba(${COLOURS[f.col]},${k})`); r.addColorStop(1, `rgba(${COLOURS[f.col]},0)`);
    g.fillStyle = r; g.fillRect(f.x - f.r, f.y - f.r, f.r*2, f.r*2);
  }

  rockets = rockets.filter(r => {
    r.vy += r.grav*dt; step(r, dt);
    if (r.vy > -40) { burst(r); return false; }
    streak(r, 0, .5, 1.4); dot(r, 0, .9, 4);
    if ((r.emit += dt) > .025) {       // exhaust embers
      r.emit = 0;
      add({ x: r.x, y: r.y, vx: rand(-14, 14), vy: rand(10, 45), drag: 2, grav: 40, size: .7, life: rand(.25, .55), col: 0 });
    }
    return true;
  });

  sparks = sparks.filter(p => {
    if ((p.age += dt) >= p.life) return false;
    const d = Math.exp(-p.drag*dt);
    p.vx *= d; p.vy = p.vy*d + p.grav*dt;
    step(p, dt);
    const left = 1 - p.age/p.life;
    const twinkle = p.glitter && left < .6 ? (Math.random() < .45 ? 1.7 : .15) : 1;
    const a = Math.min(1, left*1.5) * twinkle;
    streak(p, p.col, a*.7, p.size * 1.15);
    dot(p, p.col, a*.9, p.size * 2.4);
    return true;
  });
}

document.addEventListener('letter:phase', e => {
  hushed = e.detail === 'gift';          // quiet sky for the rose
  loud = e.detail !== 'letter' && !hushed;
  c.classList.toggle('quiet', !loud);
  if (loud) next = Math.min(next, .6);
});
addEventListener('resize', fit);
fit();
requestAnimationFrame(frame);
})();
