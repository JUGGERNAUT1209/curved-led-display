// LED Studio engine: draws every mode into a 16 x 9 picture. No page code in here, so node can test it.
// Colours in px are what the LEDs get (linear, 0-255). Colours picked on screen go through lin() first.
const W = 16, H = 9, N = W * H;
const px = new Float32Array(N * 3);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rnd = n => Math.floor(Math.random() * n);
const lin = hex => [1, 3, 5].map(i => Math.pow(parseInt(hex.substr(i, 2), 16) / 255, 2.2) * 255);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
function hsv(h, s, v) {
  h = ((h % 256) + 256) % 256; s = clamp(s, 0, 255) / 255; v = clamp(v, 0, 255) / 255;
  const hh = h / 256 * 6, i = Math.floor(hh), f = hh - i, p = v * (1 - s), q = v * (1 - s * f), t = v * (1 - s * (1 - f));
  const c = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i];
  return [c[0] * 255, c[1] * 255, c[2] * 255];
}
const hash = (i, j, k) => ((Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791)) & 1023) / 1023;
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), sm = a => a * a * (3 - 2 * a);
  const u = sm(x - xi), v = sm(y - yi), w = sm(z - zi), L = (a, b, t) => a + (b - a) * t, c = (a, b, d) => hash(xi + a, yi + b, zi + d);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const set = (x, y, c) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
};
const add = (x, y, c) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3; for (let k = 0; k < 3; k++) px[i + k] = Math.min(255, px[i + k] + c[k]);
};
const get = (x, y) => { const i = (y * W + x) * 3; return [px[i], px[i + 1], px[i + 2]]; };
const fade = k => { for (let i = 0; i < px.length; i++) px[i] *= k; };
const each = f => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) set(x, y, f(x, y)); };

// ---- what the running mode can see ------------------------------------------
let mode = null, P = {}, st = {}, tt = 0, dt = 0, real = 0, acc = 0, clockMs = 0;   // tt, dt follow the speed setting
const now = () => clockMs;
const live = {bands: new Float32Array(16), bandsAt: -1e9, screen: null, screenAt: -1e9, images: [], pick: null, cam: null, camAt: -1e9, motion: new Float32Array(576), pokes: []};
function ticks(ms) { acc += dt; let n = 0; while (acc >= ms && n < 6) { acc -= ms; n++; } if (acc > ms) acc = 0; return n; }

// ---- palettes -------------------------------------------------------------------
const PALS = {
  sunset: ['#2b0a3d', '#b3124f', '#ff5a1f', '#ffc23d'], ocean: ['#001a4d', '#0062c4', '#00c2c7', '#b8fff2'],
  forest: ['#03300f', '#0f7a2a', '#8ed12f', '#f2ffb0'], candy: ['#ff2e88', '#ff9ad1', '#7ad7ff', '#8c5cff'],
  ice: ['#0a2a6b', '#4aa8ff', '#e8fbff', '#9fd8ff'], gold: ['#3a1500', '#c45a00', '#ffb32e', '#fff0b3'],
  party: ['#ff0040', '#ffcc00', '#00e07a', '#007bff', '#b300ff']
};
for (const k in PALS) PALS[k] = PALS[k].map(lin);
function sample(stops, t) {
  t = ((t % 1) + 1) % 1 * stops.length; const i = Math.floor(t) % stops.length;
  return mix(stops[i], stops[(i + 1) % stops.length], t - Math.floor(t));
}
let custom = {key: '', stops: []};
function col(h, s, v) {                        // h s v as in hsv(), steered by the mode's colour settings
  h += (P.hue || 0) * 256 / 360; const sat = P.sat == null ? 1 : P.sat / 100;
  if (!P.pal || P.pal === 'natural') return hsv(h, s * sat, v);
  if (P.pal === 'custom') { const key = P.c1 + P.c2; if (custom.key !== key) custom = {key, stops: [lin(P.c1), lin(P.c2)]}; }
  const c = sample(P.pal === 'custom' ? custom.stops : PALS[P.pal], h / 256), g = c[0] * .3 + c[1] * .59 + c[2] * .11;
  return dim(mix([g, g, g], c, sat), clamp(v, 0, 255) / 255);
}

// ---- settings the modes share ---------------------------------------------------
const R = (k, label, def, min, max, step = 1, unit = '', more = {}) => ({k, label, type: 'range', def, min, max, step, unit, ...more});
const C = (k, label, def, more = {}) => ({k, label, type: 'color', def, ...more});
const B = (k, label, def, more = {}) => ({k, label, type: 'bool', def, ...more});
const O = (k, label, def, opts, more = {}) => ({k, label, type: 'select', def, opts, ...more});
const SPEED = R('speed', 'Speed', 100, 10, 400, 5, '%');
const LOOK = () => [
  O('pal', 'Colours', 'natural', [['natural', 'Natural'], ['sunset', 'Sunset'], ['ocean', 'Ocean'], ['forest', 'Forest'], ['candy', 'Candy'], ['ice', 'Ice'], ['gold', 'Gold'], ['party', 'Party'], ['custom', 'My two colours']]),
  C('c1', 'First colour', '#ff3b1f', {show: p => p.pal === 'custom'}),
  C('c2', 'Second colour', '#1f6bff', {show: p => p.pal === 'custom'}),
  R('hue', 'Colour shift', 0, 0, 360, 1, '°'),
  R('sat', 'Colour strength', 100, 0, 100, 1, '%')];
const GRADE = sat => [
  R('expo', 'Exposure', 100, 20, 300, 5, '%'), R('contrast', 'Contrast', 100, 50, 250, 5, '%'),
  R('sat', 'Colour strength', sat, 0, 250, 5, '%'), R('shadow', 'Lift dark areas', 100, 50, 250, 5, '%')];
const LEVEL = R('level', 'Brightness of this mode', 100, 5, 100, 1, '%');

// ---- letters and digits ------------------------------------------------------------
const FONT = [0,0,0,0,0,0,0,95,0,0,0,7,0,7,0,20,127,20,127,20,36,42,127,42,18,35,19,8,100,98,54,73,85,34,80,0,5,3,0,0,0,28,34,65,0,0,65,34,28,0,8,42,28,42,8,8,8,62,8,8,0,80,48,0,0,8,8,8,8,8,0,96,96,0,0,32,16,8,4,2,62,81,73,69,62,0,66,127,64,0,66,97,81,73,70,33,65,69,75,49,24,20,18,127,16,39,69,69,69,57,60,74,73,73,48,1,113,9,5,3,54,73,73,73,54,6,73,73,41,30,0,54,54,0,0,0,86,54,0,0,8,20,34,65,0,20,20,20,20,20,0,65,34,20,8,2,1,81,9,6,50,73,121,65,62,126,17,17,17,126,127,73,73,73,54,62,65,65,65,34,127,65,65,34,28,127,73,73,73,65,127,9,9,9,1,62,65,73,73,122,127,8,8,8,127,0,65,127,65,0,32,64,65,63,1,127,8,20,34,65,127,64,64,64,64,127,2,12,2,127,127,4,8,16,127,62,65,65,65,62,127,9,9,9,6,62,65,81,33,94,127,9,25,41,70,70,73,73,73,49,1,1,127,1,1,63,64,64,64,63,31,32,64,32,31,63,64,56,64,63,99,20,8,20,99,7,8,112,8,7,97,81,73,69,67,0,127,65,65,0,2,4,8,16,32,0,65,65,127,0,4,2,1,2,4,64,64,64,64,64,0,1,2,4,0,32,84,84,84,120,127,72,68,68,56,56,68,68,68,32,56,68,68,72,127,56,84,84,84,24,8,126,9,1,2,12,82,82,82,62,127,8,4,4,120,0,68,125,64,0,32,64,68,61,0,127,16,40,68,0,0,65,127,64,0,124,4,24,4,120,124,8,4,4,120,56,68,68,68,56,124,20,20,20,8,8,20,20,24,124,124,8,4,4,8,72,84,84,84,32,4,63,68,64,32,60,64,64,32,124,28,32,64,32,28,60,64,48,64,60,68,40,16,40,68,12,80,80,80,60,68,100,84,76,68,0,8,54,65,0,0,0,127,0,0,0,65,54,8,0,8,4,8,16,8];                       // 5 x 7, ASCII 32-126, one byte per column, bit 0 at the top
const DIG = [[7, 5, 5, 5, 7], [2, 6, 2, 2, 7], [7, 1, 7, 4, 7], [7, 1, 7, 1, 7], [5, 5, 7, 1, 1], [7, 4, 7, 1, 7], [7, 4, 7, 5, 7], [7, 1, 1, 1, 1], [7, 5, 7, 5, 7], [7, 5, 7, 1, 7]];
const digit = (n, x0, y0, c) => DIG[n].forEach((row, r) => { for (let k = 0; k < 3; k++) if ((row >> (2 - k)) & 1) set(x0 + k, y0 + r, c); });
function number(n, y0, c) {
  const s = String(n).slice(-4); let x = Math.floor((W - s.length * 4 + 1) / 2);
  for (const d of s) { digit(+d, x, y0, c); x += 4; }
}
// Text as columns of 9 cells: 0 = off, 1 = on, [r, g, b] = its own colour (emoji)
function textColumns(text, font, gap) {
  const cols = [];
  if (font === 'pc' && typeof OffscreenCanvas !== 'undefined') {
    const cv = new OffscreenCanvas(8, H), f = '600 9px "Segoe UI", "Nirmala UI", "Segoe UI Emoji", sans-serif';
    let g = cv.getContext('2d', {willReadFrequently: true});
    g.font = f; cv.width = clamp(Math.ceil(g.measureText(text).width) + 2, 1, 4000);
    g.font = f; g.fillStyle = '#fff'; g.fillText(text, 1, 8);
    const d = g.getImageData(0, 0, cv.width, H).data;
    for (let x = 0; x < cv.width; x++) {
      const c = [];
      for (let y = 0; y < H; y++) {
        const i = (y * cv.width + x) * 4, own = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 40;
        c.push(d[i + 3] < 90 ? 0 : own ? [LIN[d[i]], LIN[d[i + 1]], LIN[d[i + 2]]] : 1);
      }
      cols.push(c);
    }
    return cols;
  }
  for (const ch of text) {
    let k = ch.codePointAt(0) - 32; if (k < 0 || k > 94) k = 31;
    const bits = []; for (let i = 0; i < 5; i++) bits.push(FONT[k * 5 + i] || 0);
    if (ch === ' ') bits.length = 3;
    if (font === 'bold') { bits.push(0); for (let i = bits.length - 1; i > 0; i--) bits[i] |= bits[i - 1]; }
    for (let i = 0; i < gap; i++) bits.push(0);
    for (const b of bits) cols.push(Array.from({length: H}, (_, y) => y >= 1 && y <= 7 && (b >> (y - 1)) & 1 ? 1 : 0));
  }
  return cols;
}

// ---- pictures: live.images = [{w, h, frames: [{data: RGBA, ms}]}] ----------------------
const LIN = Float32Array.from({length: 256}, (_, i) => Math.pow(i / 255, 2.2) * 255);
function shrink(im, f) {                       // one frame to 16 x 9, averaged in linear light
  const res = new Float32Array(N * 3), {w, h} = im, d = f.data, bg = lin(P.bg), turn = +P.turn, flat = turn % 180 === 0;
  const sw = flat ? w : h, sh = flat ? h : w;  // size after turning
  let kx = sw / W, ky = sh / H;
  if (P.fit === 'cover') kx = ky = Math.min(kx, ky);
  if (P.fit === 'contain') kx = ky = Math.max(kx, ky);
  kx /= P.zoom / 100; ky /= P.zoom / 100;
  const cx = sw / 2 + P.panx / 100 * sw / 2, cy = sh / 2 + P.pany / 100 * sh / 2;
  const n = P.sharp ? 1 : clamp(Math.ceil(Math.max(kx, ky)), 2, 12);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const s = [0, 0, 0];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let u = cx + (x - W / 2 + (i + .5) / n) * kx; const v = cy + (y - H / 2 + (j + .5) / n) * ky;
      if (P.flip) u = sw - u;
      let a = u, b = v;                        // back to the place in the picture as stored
      if (turn === 90) { a = v; b = h - u; } else if (turn === 180) { a = w - u; b = h - v; } else if (turn === 270) { a = w - v; b = u; }
      a = Math.floor(a); b = Math.floor(b);
      let q = 0, al = 0;
      if (a >= 0 && b >= 0 && a < w && b < h) { q = (b * w + a) * 4; al = d[q + 3] / 255; }
      for (let k = 0; k < 3; k++) s[k] += bg[k] * (1 - al) + (al ? LIN[d[q + k]] * al : 0);
    }
    res.set([s[0] / n / n, s[1] / n / n, s[2] / n / n], (y * W + x) * 3);
  }
  return res;
}
function grade(c) {                            // colour strength, exposure, dark areas, contrast
  const g = c[0] * .3 + c[1] * .59 + c[2] * .11, s = P.sat / 100;
  return c.map(v => {
    v = Math.max(0, (g + (v - g) * s) / 255 * P.expo / 100);
    v = Math.pow(v, 100 / P.shadow);
    return clamp((v - .25) * P.contrast / 100 + .25, 0, 1) * 255;
  });
}

// ---- webcam: where is something moving? The picture arrives as 32 x 18 brightness values (0-255) ----
const CW = 32, CH = 18, CN = CW * CH;
let before = null, noise = 1;
const middle = a => Float32Array.from(a).sort()[a.length >> 1];
function camera(gray) {                        // null = the camera stopped
  if (!gray) { before = live.cam = null; live.motion.fill(0); return; }
  live.cam = gray; live.camAt = clockMs;
  if (!before) { before = Float32Array.from(gray); return; }
  const d = gray.map((v, i) => v - before[i]), all = middle(d);          // the camera adjusting itself changes everything alike
  const away = d.map(v => Math.abs(v - all)); noise += (Math.min(4, middle(away)) - noise) * .05;
  for (let i = 0; i < CN; i++) { live.motion[i] = Math.max(0, away[i] - 1.5 - 3 * noise); before[i] += (gray[i] - before[i]) * .4; }
}
const POOLS = {water: ['#001238', '#0a6fd6', '#dff6ff'], lagoon: ['#00201c', '#00b39a', '#f2ffd9'], lava: ['#1c0000', '#d62a00', '#ffd23c'], ink: ['#000000', '#1c2f66', '#a9c4ff'], violet: ['#12002e', '#8a1fd1', '#ffc2f0']};

// ---- games -------------------------------------------------------------------------------
const keys = [];
const game = {score: 0, best: {}, over: false, paused: false, extra: ''};
function key(k) {
  if (!mode || mode.group !== 'Games') return;
  if (k === 'restart') { start(); return; }
  if (game.over) { if ((k === 'drop' || k === 'ok') && st.deadFor > 500) start(); return; }
  if (k === 'pause') { game.paused = !game.paused; return; }
  if (k === 'hold') { if (!P.auto) game.paused = true; return; }        // the window lost focus
  if (k === 'ok') { game.paused = false; return; }
  if (!game.paused && keys.length < 6) keys.push(k);
}
function gameOver() { game.over = true; st.deadFor = 0; game.best[mode.id] = Math.max(game.best[mode.id] || 0, game.score); }
function deadScreen(c) {                       // blink, then the score
  st.deadFor += real;
  if (P.auto && st.deadFor > 3500) { start(); return; }
  if (st.deadFor < 900) { mode.draw(); if (Math.floor(st.deadFor / 150) % 2) fade(.2); return; }
  px.fill(0); number(game.score, 2, c);
}

const SHAPES = {
  I: ['....', 'XXXX', '....', '....'], O: ['XX', 'XX'], T: ['.X.', 'XXX', '...'], S: ['.XX', 'XX.', '...'],
  Z: ['XX.', '.XX', '...'], J: ['X..', 'XXX', '...'], L: ['..X', 'XXX', '...']
};
const TYPES = Object.keys(SHAPES), CELLS = {}; // CELLS[type][turn] = [[x, y] x 4]
for (const t of TYPES) {
  let m = SHAPES[t].map(r => [...r].map(c => c === 'X')); CELLS[t] = [];
  for (let r = 0; r < 4; r++) {
    const c = []; m.forEach((row, y) => row.forEach((v, x) => { if (v) c.push([x, y]); })); CELLS[t].push(c);
    m = m[0].map((_, x) => m.map(row => row[x]).reverse());
  }
}
const TCOL = {
  classic: {I: '#00e5ff', O: '#ffd500', T: '#b026ff', S: '#19e34a', Z: '#ff2030', J: '#2456ff', L: '#ff8a00'},
  pastel: {I: '#8fe9ff', O: '#ffe9a0', T: '#d9a6ff', S: '#a6f2b4', Z: '#ff9aa2', J: '#a3b8ff', L: '#ffc894'}
};
const row = () => Array(st.w).fill(0);
const tetris = {
  free(p) {
    return CELLS[p.t][p.r].every(([x, y]) => { x += p.x; y += p.y; return x >= 0 && x < st.w && y < st.h && (y < 0 || !st.g[y][x]); });
  },
  next() {                                     // all seven pieces in random order, then again
    if (!st.bag.length) { st.bag = [...TYPES]; for (let i = 6; i > 0; i--) { const j = rnd(i + 1); [st.bag[i], st.bag[j]] = [st.bag[j], st.bag[i]]; } }
    return st.bag.pop();
  },
  spawn() {
    const t = st.nx || tetris.next(), wide = t === 'O' ? 2 : t === 'I' ? 4 : 3; st.nx = tetris.next();
    st.p = {t, r: 0, x: Math.floor((st.w - wide) / 2), y: t === 'I' ? -1 : 0};
    st.fall = 0; st.lock = 0; st.plan = null; if (!tetris.free(st.p)) gameOver();
  },
  move(dx, dy) {
    const q = {...st.p, x: st.p.x + dx, y: st.p.y + dy}; if (!tetris.free(q)) return false;
    st.p = q; if (dx) st.lock = 0; return true;
  },
  turn() {
    if (st.p.t === 'O') return;
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [-1, -1], [1, -1]]) {
      const q = {...st.p, r: (st.p.r + 1) % 4, x: st.p.x + dx, y: st.p.y + dy};
      if (tetris.free(q)) { st.p = q; st.lock = 0; return; }
    }
  },
  land() {
    let out = false;
    for (const [x, y] of CELLS[st.p.t][st.p.r]) { if (y + st.p.y < 0) out = true; else st.g[y + st.p.y][x + st.p.x] = st.p.t; }
    st.p = null; st.full = st.g.map((r, i) => r.every(Boolean) ? i : -1).filter(i => i >= 0);
    if (st.full.length) st.flash = 260; else if (out) gameOver(); else tetris.spawn();
  },
  clearRows() {
    const n = st.full.length; st.g = st.g.filter((_, i) => !st.full.includes(i)); while (st.g.length < st.h) st.g.unshift(row());
    st.lines += n; game.score += [0, 1, 3, 5, 8][n] * st.level; st.level = 1 + Math.floor(st.lines / 5); st.full = []; tetris.spawn();
  },
  plan() {                                     // where would a decent player put it?
    let best = null;
    for (let r = 0; r < 4; r++) for (let x = -2; x < st.w; x++) {
      const q = {...st.p, r, x}; if (!tetris.free(q)) continue;
      while (tetris.free({...q, y: q.y + 1})) q.y++;
      const g = st.g.map(a => [...a]); let bad = 0, holes = 0;
      for (const [cx, cy] of CELLS[q.t][r]) { if (cy + q.y < 0) bad = 50; else g[cy + q.y][cx + q.x] = 1; }
      const left = g.filter(a => !a.every(Boolean)), done = st.h - left.length; while (left.length < st.h) left.unshift(row());
      const hs = [];
      for (let c = 0; c < st.w; c++) { let top = left.findIndex(a => a[c]); if (top < 0) top = st.h; hs.push(st.h - top); for (let y = top; y < st.h; y++) if (!left[y][c]) holes++; }
      const s = 1.5 * done - .51 * hs.reduce((a, b) => a + b, 0) - .9 * holes - .18 * hs.slice(1).reduce((a, h, i) => a + Math.abs(h - hs[i]), 0) - bad;
      if (!best || s > best.s) best = {s, r, x};
    }
    return best || {r: 0, x: st.p.x};
  },
  auto() {
    keys.length = 0; st.aiT += dt; if (st.aiT < 70) return; st.aiT = 0; st.plan ||= tetris.plan();
    if (st.p.t !== 'O' && st.p.r !== st.plan.r) tetris.turn();
    else if (st.p.x !== st.plan.x) { if (!tetris.move(Math.sign(st.plan.x - st.p.x), 0)) st.plan.x = st.p.x; }
    else if (!tetris.move(0, 1)) tetris.land();
  },
  keys() {
    const map = P.way === 'down' ? {left: 'l', right: 'r', down: 'd', up: 't'} : {down: 'l', up: 'r', right: 'd', left: 't'};
    while (keys.length && st.p && !game.over) {
      const k = keys.shift(), m = map[k];
      if (m === 'l') tetris.move(-1, 0);
      else if (m === 'r') tetris.move(1, 0);
      else if (m === 'd') { if (tetris.move(0, 1)) st.fall = 0; }
      else if (m === 't' || k === 'turn') tetris.turn();
      else if (k === 'drop') { while (tetris.move(0, 1)); tetris.land(); }
    }
  }
};

// ---- the modes ------------------------------------------------------------------------------
const MODES = [
  {id: 'rainbow', group: 'Effects', name: 'Rainbow', info: 'A rainbow sliding across the display.',
    params: [SPEED, R('size', 'Width of the bands', 100, 20, 400, 5, '%'), R('angle', 'Direction', 25, 0, 360, 5, '°'), B('steps', 'Hard stripes', false), ...LOOK()],
    run() {
      const a = P.angle * Math.PI / 180, k = 1300 / P.size, cx = Math.cos(a) * k, cy = Math.sin(a) * k;
      each((x, y) => { let h = x * cx + y * cy - tt * .06; if (P.steps) h = Math.round(h / 43) * 43; return col(h, 255, 255); });
    }},
  {id: 'plasma', group: 'Effects', name: 'Plasma', info: 'Slow waves of colour mixing together.',
    params: [SPEED, R('size', 'Size of the waves', 100, 30, 300, 5, '%'), R('range', 'Range of colours', 100, 10, 200, 5, '%'), R('gaps', 'Dark gaps', 0, 0, 100, 5, '%'), ...LOOK()],
    run() {
      const t = tt * .0012, z = 100 / P.size;
      each((x, y) => {
        const v = (Math.sin((x - 8) * .45 * z + t) + Math.sin((y - 4) * .65 * z - 2 * t) + Math.sin((x + y - 12) * .3 * z + t / 2)) / 3;
        return col((v * .5 + .5) * 255 * P.range / 100 + tt * .01, 255, 255 * (1 - P.gaps / 100 * (.5 - .5 * Math.sin(v * 9))));
      });
    }},
  {id: 'fire', group: 'Effects', name: 'Fire', info: 'Flames rising from the bottom.',
    params: [SPEED, R('height', 'Flame height', 60, 10, 100, 1, '%'), R('spark', 'Sparks', 47, 5, 100, 1, '%'),
      O('kind', 'Flame colour', 'classic', [['classic', 'Orange'], ['blue', 'Gas blue'], ['green', 'Green'], ['purple', 'Purple'], ['white', 'White hot']]), B('top', 'Burn downwards', false)],
    init() { st.heat = Array.from({length: W}, () => new Float32Array(H)); },
    run() {
      for (let n = ticks(30); n > 0; n--) for (const h of st.heat) {
        for (let k = 0; k < H; k++) h[k] = Math.max(0, h[k] - rnd(Math.round(130 - P.height * 1.15) + 2));
        for (let k = H - 1; k >= 2; k--) h[k] = (h[k - 1] + 2 * h[k - 2]) / 3;
        if (Math.random() * 100 < P.spark) { const k = rnd(3); h[k] = Math.min(255, h[k] + 160 + rnd(96)); }
      }
      st.heat.forEach((h, x) => {
        for (let k = 0; k < H; k++) {
          const t = h[k] * .75, r = Math.min(255, t * 4), g = clamp(t * 4 - 256, 0, 255), b = clamp(t * 4 - 512, 0, 255);
          set(x, P.top ? k : H - 1 - k, {classic: [r, g, b], blue: [b, g, r], green: [g, r, b], purple: [r * .7, b, Math.max(g, r * .9)], white: [r, r * .75, r * .5 + b * .4]}[P.kind]);
        }
      });
    }},
  {id: 'aurora', group: 'Effects', name: 'Aurora', info: 'Northern lights drifting slowly.',
    params: [SPEED, R('band', 'Width of the bands', 100, 30, 300, 5, '%'), R('size', 'Size of the curtains', 100, 40, 250, 5, '%'), R('range', 'Range of colours', 100, 0, 300, 5, '%'), R('glow', 'Background glow', 0, 0, 40, 1, '%'), ...LOOK()],
    run() {
      const t = tt * .00025, z = 100 / P.size;
      each((x, y) => {
        const n = noise3(x * .16 * z + t * 2, y * .28 * z, t), b = Math.max(0, 1 - Math.abs(n - .5) * 400 / P.band);
        return col(76 + n * 70 * P.range / 100, 220, Math.max(Math.pow(b, 1.5), P.glow / 250) * 255);
      });
    }},
  {id: 'matrix', group: 'Effects', name: 'Matrix rain', info: 'Falling code with fading trails.',
    params: [SPEED, R('trail', 'Trail length', 50, 5, 95, 1, '%'), R('dense', 'How many drops', 70, 10, 100, 1, '%'), B('head', 'White leading dot', true), ...LOOK()],
    init() { st.d = Array.from({length: W}, () => ({p: -rnd(14), per: 1 + rnd(2), n: 0, at: -1})); },
    run() {
      for (let n = ticks(60); n > 0; n--) {
        fade(.55 + P.trail * .0043);
        st.d.forEach((q, x) => {
          if (++q.n < q.per) return;
          q.n = 0; if (P.head && q.at >= 0) set(x, q.at, col(96, 235, 220)); q.at = -1;
          if (++q.p >= H + 3) { q.p = -1 - rnd(Math.round(4 + (100 - P.dense) * .5)); q.per = 1 + rnd(2); }
          if (q.p >= 0 && q.p < H) { set(x, q.p, P.head ? [170, 255, 180] : col(96, 235, 255)); q.at = q.p; }
        });
      }
    }},
  {id: 'twinkle', group: 'Effects', name: 'Twinkle', info: 'Stars that flash and fade. Uses very little power.',
    params: [SPEED, R('dense', 'How many stars', 50, 2, 100, 1, '%'), R('trail', 'Fade time', 50, 5, 98, 1, '%'), R('range', 'Range of colours', 25, 0, 100, 1, '%'), C('sky', 'Sky colour', '#000000'), ...LOOK()],
    init() { st.v = new Float32Array(N); st.h = new Float32Array(N); },
    run() {
      for (let n = ticks(40); n > 0; n--) {
        for (let i = 0; i < N; i++) st.v[i] *= .75 + P.trail * .0024;
        for (let k = P.dense / 70; k > 0; k--) if (Math.random() < k) { const i = rnd(N); st.v[i] = 1; st.h[i] = Math.random(); }
      }
      const sky = lin(P.sky); each((x, y) => { const i = y * W + x; return mix(sky, col(140 + st.h[i] * 2.56 * P.range, 170, 255), st.v[i]); });
    }},
  {id: 'ripples', group: 'Effects', name: 'Ripples', info: 'Rings spreading like drops on water.',
    params: [SPEED, R('count', 'Rings at once', 3, 1, 8), R('thick', 'Ring thickness', 100, 40, 300, 5, '%'), R('reach', 'How far they spread', 12, 4, 20, 1, ' LEDs'), ...LOOK()],
    init() { st.r = []; },
    run() {
      const drop = r => ({cx: rnd(W), cy: rnd(H), r, h: rnd(256)});
      while (st.r.length < P.count) st.r.push(drop(st.r.length * P.reach / P.count)); st.r.length = P.count;
      for (let n = ticks(30); n > 0; n--) st.r.forEach((q, i) => { q.r += .15; if (q.r > P.reach) st.r[i] = drop(0); });
      px.fill(0);
      for (const q of st.r) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const v = Math.max(0, 1 - Math.abs(Math.hypot(x - q.cx, (y - q.cy) * 1.1) - q.r) / (1.3 * P.thick / 100)) * Math.max(0, 1 - q.r / P.reach);
        if (v > 0) add(x, y, col(150 + q.h, 255, v * 255));
      }
    }},
  {id: 'comets', group: 'Effects', name: 'Comets', info: 'Streaks shooting along the rows.',
    params: [SPEED, R('count', 'Comets at once', 5, 1, 12), R('trail', 'Tail length', 60, 5, 95, 1, '%'), O('dir', 'Direction', 'both', [['both', 'Both ways'], ['right', 'To the right'], ['left', 'To the left']]), ...LOOK()],
    init() { st.c = []; },
    run() {
      const born = any => { const d = P.dir === 'right' ? 1 : P.dir === 'left' ? -1 : rnd(2) ? 1 : -1; return {y: rnd(H), vx: (.25 + Math.random() * .45) * d, x: any ? rnd(W) : d > 0 ? -1 : W, h: rnd(256)}; };
      while (st.c.length < P.count) st.c.push(born(true)); st.c.length = P.count;
      for (let n = ticks(30); n > 0; n--) {
        fade(.5 + P.trail * .0048);
        st.c.forEach((c, i) => { c.x += c.vx; if (c.x < -3 || c.x > W + 2) c = st.c[i] = born(false); set(Math.round(c.x), c.y, col(c.h, 200, 255)); });
      }
    }},
  {id: 'life', group: 'Effects', name: 'Game of Life', info: "Conway's cells living and dying. Starts again when it settles.",
    params: [SPEED, R('dense', 'Cells at the start', 35, 10, 70, 1, '%'), R('trail', 'Ghost trails', 50, 0, 95, 1, '%'), R('range', 'Colour change with age', 50, 0, 100, 1, '%'), ...LOOK()],
    init() { st.a = Uint8Array.from({length: N}, () => Math.random() * 100 < P.dense ? 1 : 0); st.age = new Uint8Array(N); st.gen = st.same = 0; st.last = -1; },
    run() {
      for (let n = ticks(220); n > 0; n--) {
        const a = st.a, nx = new Uint8Array(N); let count = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          let k = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) k += a[((y + dy + H) % H) * W + (x + dx + W) % W];
          const i = y * W + x, on = a[i] ? k === 2 || k === 3 : k === 3; nx[i] = on ? 1 : 0; st.age[i] = on ? Math.min(40, st.age[i] + 1) : 0; count += nx[i];
        }
        st.a = nx; st.gen++; st.same = count === st.last ? st.same + 1 : 0; st.last = count;
        if (st.same > 10 || st.gen > 160 || !count) mode.init();
        each((x, y) => { const i = y * W + x; return st.a[i] ? col(80 + st.age[i] * P.range / 10, 200, 255) : dim(get(x, y), P.trail / 100); });
      }
    }},
  {id: 'lava', group: 'Effects', name: 'Lava lamp', info: 'Warm blobs that float, merge and split.',
    params: [SPEED, R('count', 'Blobs', 4, 1, 8), R('size', 'Blob size', 100, 40, 250, 5, '%'), R('soft', 'Soft edges', 60, 5, 100, 1, '%'), R('glow', 'Background glow', 15, 0, 60, 1, '%'), ...LOOK()],
    run() {
      const t = tt * .0006, at = [];
      for (let i = 0; i < P.count; i++) at.push([7.5 + 6.5 * Math.sin(t * (.7 + (i * 37 % 10) * .07) + i * 1.7), 4 + 3.6 * Math.sin(t * (.6 + (i * 53 % 10) * .09) + i * 2.3)]);
      each((x, y) => {
        let f = 0; for (const [cx, cy] of at) f += 5.3 * P.size / 100 / ((x - cx) ** 2 + (y - cy) ** 2 + .5);
        const v = clamp((f - .7) * 90 / P.soft, 0, 1); return col(Math.min(f, 3) * 12, 255, (P.glow / 100 + v * (1 - P.glow / 100)) * 255);
      });
    }},

  {id: 'colour', group: 'Light', name: 'One colour', info: 'A plain colour, or a fade between two, for mood lighting.',
    params: [C('a', 'Colour', '#ff7a1a'), B('two', 'Fade into a second colour', false), C('b', 'Second colour', '#b3124f', {show: p => p.two}),
      O('dir', 'Fade runs', 'lr', [['lr', 'Left to right'], ['tb', 'Top to bottom'], ['in', 'From the middle'], ['time', 'Over time']], {show: p => p.two}), R('breathe', 'Breathing', 0, 0, 100, 1, '%'), SPEED],
    run() {
      const a = lin(P.a), b = lin(P.b), v = 1 - P.breathe / 100 * (.5 - .5 * Math.cos(tt * .0015)), q = .5 - .5 * Math.cos(tt * .0006);
      each((x, y) => dim(!P.two ? a : mix(a, b, P.dir === 'lr' ? x / 15 : P.dir === 'tb' ? y / 8 : P.dir === 'in' ? Math.min(1, Math.hypot((x - 7.5) / 8, (y - 4) / 4.5)) : q), v));
    }},
  {id: 'white', group: 'Light', name: 'White lamp', info: 'Room light, from candle to daylight. Uses the most power of any mode.',
    params: [R('kelvin', 'Warmth', 2700, 1800, 6500, 100, ' K'), O('area', 'Light up', 'all', [['all', 'Everything'], ['half', 'Every second LED'], ['edge', 'Only the edge'], ['mid', 'Only the middle']])],
    run() {
      const t = clamp((P.kelvin - 1800) / 4700, 0, 1), c = [255, 120 + 135 * Math.pow(t, .55), 20 + 235 * Math.pow(t, .9)];
      each((x, y) => (P.area === 'all' || (P.area === 'half' ? (x + y) % 2 === 0 : P.area === 'edge' ? !x || !y || x === W - 1 || y === H - 1 : x > 3 && x < 12 && y > 1 && y < 7)) ? c : [0, 0, 0]);
    }},

  {id: 'text', group: 'Show', name: 'Text', info: 'Your words, scrolling or standing still.',
    params: [{k: 'text', label: 'Text', type: 'text', def: 'HELLO WORLD'}, O('move', 'Movement', 'left', [['left', 'Scroll left'], ['right', 'Scroll right'], ['bounce', 'Back and forth'], ['still', 'Stand still']]), SPEED, B('smooth', 'Smooth scrolling', false),
      O('font', 'Letters', 'pixel', [['pixel', 'Pixel'], ['bold', 'Pixel bold'], ['pc', 'Any language and emoji']]), R('gap', 'Space between letters', 1, 0, 4, 1, '', {show: p => p.font !== 'pc'}), R('y', 'Move up or down', 0, -4, 4),
      O('paint', 'Letter colour', 'solid', [['solid', 'One colour'], ['rainbow', 'Moving rainbow'], ['fade', 'Top to bottom fade']]), C('a', 'Colour', '#ffb000', {show: p => p.paint !== 'rainbow'}), C('b', 'Second colour', '#ff2060', {show: p => p.paint === 'fade'}),
      C('bg', 'Background', '#000000'), R('blink', 'Blinks a second', 0, 0, 5, .5)],
    run() {
      const key = [P.text, P.font, P.gap].join('\0'); if (st.key !== key) { st.key = key; st.cols = textColumns(P.text || ' ', P.font, P.gap); st.off = 0; }
      const n = st.cols.length; let o; st.off += dt / 80;
      if (P.move === 'still') o = (n - W - (P.font === 'pc' ? 0 : P.gap)) / 2;
      else if (P.move === 'bounce') { const w = Math.abs(n - W) + 2, q = st.off * .5 % (2 * w); o = Math.min(0, n - W) - 1 + (q < w ? q : 2 * w - q); }
      else { const q = st.off % (n + W); o = P.move === 'left' ? q - W : n - q; }
      if (!P.smooth || P.move === 'still') o = Math.round(o);
      const a = lin(P.a), b = lin(P.b), bg = lin(P.bg), i0 = Math.floor(o), f = o - i0;
      if (P.blink && Math.floor(clockMs * P.blink / 500) % 2) { each(() => bg); return; }
      each((x, y) => {
        const r = y - P.y, cell = i => {
          const c = st.cols[i] && st.cols[i][r]; if (!c) return bg;
          return c.length ? c : P.paint === 'solid' ? a : P.paint === 'fade' ? mix(a, b, clamp((r - 1) / 6, 0, 1)) : hsv(i * 5 - tt * .05, 235, 255);
        };
        return f ? mix(cell(x + i0), cell(x + i0 + 1), f) : cell(x + i0);
      });
    }},
  {id: 'image', group: 'Show', name: 'Image and GIF', info: 'Your pictures. GIFs play, and several pictures can run as a slideshow.',
    params: [O('fit', 'Fit', 'cover', [['cover', 'Fill the display'], ['contain', 'Show all of it'], ['stretch', 'Stretch']]), R('zoom', 'Zoom', 100, 50, 600, 5, '%'), R('panx', 'Move sideways', 0, -100, 100, 1, '%'), R('pany', 'Move up or down', 0, -100, 100, 1, '%'),
      O('turn', 'Turn', '0', [['0', 'No'], ['90', 'Right'], ['180', 'Upside down'], ['270', 'Left']]), B('flip', 'Mirror', false), B('sharp', 'Sharp pixels, for pixel art', false), {...SPEED, label: 'GIF speed'}, ...GRADE(120), C('bg', 'Background', '#000000'),
      B('slides', 'Slideshow', false), R('secs', 'Time per picture', 8, 2, 120, 1, ' s', {show: p => p.slides})],
    init() { st.pick = live.pick || 0; st.fi = st.fa = st.age = 0; },
    run() {
      const L = live.images; if (!L.length) { px.fill(0); return; }
      if (live.pick != null) { st.pick = live.pick; st.fi = st.fa = st.age = 0; live.pick = null; }
      st.age += real; if (P.slides && L.length > 1 && st.age > P.secs * 1000) { st.pick++; st.fi = st.fa = st.age = 0; }
      st.pick %= L.length; const im = L[st.pick], fr = im.frames; st.fi %= fr.length; st.fa += dt;
      while (fr.length > 1 && st.fa >= fr[st.fi].ms) { st.fa -= fr[st.fi].ms; st.fi = (st.fi + 1) % fr.length; }
      const ver = [P.fit, P.zoom, P.panx, P.pany, P.turn, P.flip, P.sharp, P.bg].join(); if (im.ver !== ver) { im.ver = ver; im.small = []; }
      const s = im.small[st.fi] ||= shrink(im, fr[st.fi]); each((x, y) => { const i = (y * W + x) * 3; return grade([s[i], s[i + 1], s[i + 2]]); });
    }},
  {id: 'clock', group: 'Show', name: 'Clock', info: 'The time, with the seconds filling the bottom row.',
    params: [B('h24', '24-hour clock', true), B('secs', 'Show seconds', true), B('blink', 'Blink the colon', true), O('paint', 'Colour', 'solid', [['solid', 'One colour'], ['rainbow', 'Slow rainbow']]),
      C('a', 'Digits', '#39c8ff', {show: p => p.paint === 'solid'}), C('b', 'Seconds', '#0a3a66', {show: p => p.secs}), C('bg', 'Background', '#000000')],
    run() {
      const d = new Date(), bg = lin(P.bg), m = d.getMinutes(), y = P.secs ? 1 : 2; let h = d.getHours(); if (!P.h24) h = h % 12 || 12; each(() => bg);
      const c = P.paint === 'solid' ? lin(P.a) : hsv(tt * .01, 200, 255);
      if (h > 9 || P.h24) digit(Math.floor(h / 10), 0, y, c); digit(h % 10, 4, y, c); digit(Math.floor(m / 10), 9, y, c); digit(m % 10, 13, y, c);
      if (!P.blink || d.getMilliseconds() < 500) { set(7, y + 1, c); set(7, y + 3, c); }
      if (P.secs) for (let x = 0; x <= Math.floor(d.getSeconds() * W / 60); x++) set(x, 8, lin(P.b));
    }},

  {id: 'music', group: 'Live', name: 'Music', info: 'Follows whatever is playing on this PC.', needs: 'audio',
    params: [O('kind', 'Style', 'bars', [['bars', 'Bars'], ['mid', 'Bars from the middle'], ['mirror', 'Mirrored bars'], ['pulse', 'Pulse'], ['flow', 'Flowing history']]), R('gain', 'Sensitivity', 100, 20, 300, 5, '%'), R('fall', 'How fast it falls', 50, 5, 100, 1, '%'),
      R('bass', 'Bass', 100, 0, 200, 5, '%'), R('treble', 'Treble', 100, 0, 200, 5, '%'), B('peak', 'Peak dots', true, {show: p => p.kind === 'bars' || p.kind === 'mirror'}),
      O('map', 'Colour follows', 'height', [['height', 'Height'], ['note', 'Low to high notes']], {show: p => p.kind !== 'pulse'}), R('range', 'Range of colours', 100, 0, 300, 5, '%'), ...LOOK()],
    init() { st.v = new Float32Array(16); st.pk = new Float32Array(16); st.hist = []; },
    run() {
      const ok = clockMs - live.bandsAt < 600, d = Math.exp(-real * P.fall / 9000), rg = P.range / 100;
      for (let i = 0; i < 16; i++) {
        const t = ok ? clamp(live.bands[i] * P.gain / 100 * (i < 5 ? P.bass : i > 10 ? P.treble : 100) / 100, 0, 1) : 0;
        st.v[i] = Math.max(t, st.v[i] * d); st.pk[i] = Math.max(st.v[i], st.pk[i] - real * .0005);
      }
      const tone = (x, k) => col(P.map === 'height' ? 96 - k * 88 * rg : x * 14 * rg, 255, 255), src = x => P.kind === 'mirror' ? (x < 8 ? 7 - x : x - 8) * 2 : x;
      if (P.kind === 'pulse') {
        const b = (st.v[0] + st.v[1] + st.v[2]) / 3, all = st.v.reduce((a, v) => a + v, 0) / 16;
        each((x, y) => { const r = Math.hypot((x - 7.5) / 8, (y - 4) / 4.5); return col(tt * .01 + r * 60 * rg, 255, Math.max(clamp((b * 1.5 - r) * 2.2, 0, 1), all * .35) * 255); });
      } else if (P.kind === 'flow') {
        for (let n = ticks(50); n > 0; n--) { st.hist.unshift(Float32Array.from(st.v)); if (st.hist.length > W) st.hist.length = W; }
        each((x, y) => { const h = st.hist[W - 1 - x], i = (H - 1 - y) * 15 / 8, v = h ? Math.max(h[Math.floor(i)], h[Math.ceil(i)]) : 0; return col(P.map === 'height' ? 160 - v * 160 * rg : i * 14 * rg, 255, v * v * 255); });
      } else if (P.kind === 'mid') each((x, y) => { const k = Math.abs(y - 4) / 4; return dim(tone(x, k), clamp((st.v[x] * 5 - Math.abs(y - 4)), 0, 1)); });
      else {
        each((x, y) => { const k = H - 1 - y; return dim(tone(x, k / 8), clamp(st.v[src(x)] * H - k, 0, 1)); });
        if (P.peak) for (let x = 0; x < W; x++) { const p = st.pk[src(x)]; if (p > .06) set(x, H - 1 - Math.min(8, Math.floor(p * 8.9)), [190, 190, 190]); }
      }
    }},
  {id: 'screen', group: 'Live', name: 'PC screen', info: 'Mirrors your screen. Best with full-screen videos and games.', needs: 'screen',
    params: [O('mon', 'Which screen', '1', [['1', 'Screen 1'], ['2', 'Screen 2'], ['3', 'Screen 3']]), R('smooth', 'Smoothing', 35, 0, 95, 1, '%'), B('blur', 'Soft blur', false), ...GRADE(130)],
    run() {
      if (!live.screen || clockMs - live.screenAt > 2000) { px.fill(0); st.s = null; return; }
      st.s ||= Float32Array.from(live.screen); const k = P.smooth ? 1 - Math.pow(P.smooth / 100, real / 20) : 1;
      for (let i = 0; i < N * 3; i++) st.s[i] += (live.screen[i] - st.s[i]) * k;
      const at = (x, y) => { const i = (clamp(y, 0, 8) * W + clamp(x, 0, 15)) * 3; return [st.s[i], st.s[i + 1], st.s[i + 2]]; };
      each((x, y) => {
        if (!P.blur) return grade(at(x, y));
        const c = [0, 0, 0]; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const g = at(x + i, y + j); for (let q = 0; q < 3; q++) c[q] += g[q] / 9; } return grade(c);
      });
    }},

  {id: 'water', group: 'Live', name: 'Water', info: 'A pool that ripples when something moves in front of your webcam. You can also draw on the preview with the mouse. The video never leaves this PC.', camera: true,
    params: [O('cam', 'Camera', '1', [['1', 'Camera 1'], ['2', 'Camera 2'], ['3', 'Camera 3']]), O('view', 'Show', 'water', [['water', 'Ripples'], ['cam', 'What the camera sees, for aiming it']]), B('mirror', 'Mirror, like a real reflection', true),
      R('sens', 'Sensitivity to movement', 100, 10, 400, 5, '%'), R('push', 'Strength of the ripples', 100, 20, 300, 5, '%'), R('size', 'Size of the ripples', 2, 1, 6, 1), SPEED, R('last', 'How long they last', 2.5, .5, 12, .5, ' s'),
      O('edge', 'At the edges', 'bounce', [['bounce', 'Ripples bounce back'], ['open', 'Ripples run off']]), R('rain', 'Raindrops when nothing moves', 0, 0, 100, 5, '%'), R('swell', 'Gentle swell', 25, 0, 100, 5, '%'),
      O('pool', 'Colours', 'water', [['water', 'Water'], ['lagoon', 'Lagoon'], ['lava', 'Lava'], ['ink', 'Dark ink'], ['violet', 'Violet'], ['own', 'My own']]),
      C('c1', 'Deep', '#001238', {show: p => p.pool === 'own'}), C('c2', 'Water', '#0a6fd6', {show: p => p.pool === 'own'}), C('c3', 'Crests', '#dff6ff', {show: p => p.pool === 'own'})],
    init() { st.h = new Float32Array(CN); st.v = new Float32Array(CN); st.calm = 0; },
    dent(x, y, r, k) {                         // press the surface down round one spot
      for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) { const d = ((i - x) ** 2 + (j - y) ** 2) / (r * r); if (d < 6) st.v[j * CW + i] -= k * Math.exp(-d); }
    },
    push() {                                   // the moving spots, spread out to the chosen ripple size
      let f = new Float32Array(CN), any = 0;
      if (clockMs - live.camAt < 250) for (let i = 0; i < CN; i++) { const x = i % CW, m = live.motion[P.mirror ? i - x + CW - 1 - x : i]; f[i] = Math.min(1, m * P.sens / 2500); any = Math.max(any, f[i]); }
      if (any < .02) return null;
      let near = null;
      for (let n = 0; n < P.size + 3; n++) {
        if (n === P.size) near = f;
        const g = new Float32Array(CN);
        for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { let s = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) s += f[clamp(y + b, 0, CH - 1) * CW + clamp(x + a, 0, CW - 1)]; g[y * CW + x] = s / 9; }
        f = g;
      }
      return near.map((a, i) => a - f[i]);     // water pushed down here rises right beside it, so only ripples travel
    },
    run() {
      if (P.view === 'cam') {
        if (!live.cam || clockMs - live.camAt > 1000) { px.fill(0); return; }
        each((x, y) => { let s = 0; for (let k = 0; k < 4; k++) { const i = x * 2 + (k & 1); s += live.cam[(y * 2 + (k >> 1)) * CW + (P.mirror ? CW - 1 - i : i)] / 4; } const v = LIN[Math.round(clamp(s, 0, 255))]; return [v, v, v]; }); return;
      }
      const {h, v} = st, f = mode.push(), k = P.push / 100, keep = Math.exp(-.032 / P.last), r = .8 + P.size * .55;
      for (const [x, y] of live.pokes.splice(0)) mode.dent(x * 2, y * 2, r, .5 * k);
      st.calm = f ? 0 : st.calm + real;
      if (P.rain && st.calm > 1500 && Math.random() * 100000 < P.rain * real * 3) mode.dent(rnd(CW), rnd(CH), r, .8 * k);
      for (let n = ticks(16); n > 0; n--) {
        let mean = 0; for (let i = 0; i < CN; i++) mean += h[i] / CN;
        for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
          const i = y * CW + x, a = h[i], lap = (x ? h[i - 1] : a) + (x < CW - 1 ? h[i + 1] : a) + (y ? h[i - CW] : a) + (y < CH - 1 ? h[i + CW] : a) - 4 * a;
          const rim = P.edge === 'open' ? Math.min(x, y, CW - 1 - x, CH - 1 - y) : 9;
          v[i] = (v[i] + lap * .06 - (f ? f[i] * .09 * k : 0) - mean * .002) * keep * (rim < 3 ? .8 + rim * .06 : 1);
        }
        for (let i = 0; i < CN; i++) h[i] = clamp(h[i] + v[i], -1.5, 1.5);
      }
      const [deep, water, crest] = (P.pool === 'own' ? [P.c1, P.c2, P.c3] : POOLS[P.pool]).map(lin), at = (x, y) => h[clamp(y, 0, CH - 1) * CW + clamp(x, 0, CW - 1)];
      each((x, y) => {
        const X = x * 2, Y = y * 2, a = (at(X, Y) + at(X + 1, Y) + at(X, Y + 1) + at(X + 1, Y + 1)) / 4, slope = at(X - 1, Y - 1) - at(X + 2, Y + 2);     // light comes from the top left
        const sw = P.swell / 100 * .3 * (Math.sin(x * .5 + tt * .0011) + Math.sin(y * .7 - tt * .0008 + x * .2)) / 2, t = .4 + sw + a * 1.9 - slope * .6;
        return t < 1 ? mix(deep, water, clamp(t, 0, 1)) : mix(water, crest, clamp((t - 1) * 2.4, 0, 1));
      });
    }},

  {id: 'tetris', group: 'Games', name: 'Tetris', info: 'Fill complete rows to clear them.', restart: ['way', 'wide', 'auto'],
    params: [O('way', 'Layout', 'down', [['down', 'Pieces fall down'], ['side', 'Pieces fall to the right']]), R('wide', 'Board width', 10, 6, 16, 1, '', {show: p => p.way === 'down'}), R('speed', 'Starting speed', 100, 30, 400, 10, '%'), R('ramp', 'Faster each level', 15, 0, 40, 1, '%'),
      B('ghost', 'Show where it will land', true), B('nextp', 'Show the next piece', true, {show: p => p.way === 'down' && p.wide <= 10}), O('cols', 'Piece colours', 'classic', [['classic', 'Classic'], ['pastel', 'Pastel'], ['one', 'One colour']]), C('a', 'Piece colour', '#ffb000', {show: p => p.cols === 'one'}),
      C('wall', 'Wall colour', '#33415c', {show: p => p.way === 'down' && p.wide < 16}), B('auto', 'Let it play by itself', false)],
    init() {
      const down = P.way === 'down'; Object.assign(st, {w: down ? P.wide : H, h: down ? H : W, bag: [], nx: null, full: [], flash: 0, lines: 0, level: 1, aiT: 0});
      st.g = Array.from({length: st.h}, row); tetris.spawn();
    },
    draw() {
      px.fill(0); const down = P.way === 'down', x0 = down && st.w > 10 ? Math.floor((W - st.w) / 2) : 0;
      const paint = t => lin(P.cols === 'one' ? P.a : TCOL[P.cols][t]), dot = (x, y, c) => { if (y >= 0) down ? set(x0 + x, y, c) : set(y, H - 1 - x, c); };
      if (st.p) {
        if (P.ghost && !P.auto) { const q = {...st.p}; while (tetris.free({...q, y: q.y + 1})) q.y++; for (const [x, y] of CELLS[q.t][q.r]) dot(x + q.x, y + q.y, dim(paint(q.t), .07)); }
        for (const [x, y] of CELLS[st.p.t][st.p.r]) dot(x + st.p.x, y + st.p.y, paint(st.p.t));
      }
      st.g.forEach((r, y) => r.forEach((t, x) => { if (t) dot(x, y, st.full.includes(y) && Math.floor(st.flash / 65) % 2 ? [255, 255, 255] : dim(paint(t), .6)); }));
      if (!down || st.w === W) return;
      const w = lin(P.wall); for (let y = 0; y < H; y++) { if (x0) set(x0 - 1, y, w); set(x0 + st.w, y, w); }
      if (st.w > 10) return;
      if (P.nextp && st.nx) for (const [x, y] of CELLS[st.nx][0]) set(12 + x, y + (st.nx === 'I' ? 0 : 1), dim(paint(st.nx), .6));
      for (let i = 0; i < Math.min(st.level, 12); i++) set(12 + i % 4, 8 - Math.floor(i / 4), dim(w, 1.5));
    },
    run() {
      if (game.over) { deadScreen(lin('#ff4040')); return; }
      if (!game.paused) {
        if (st.flash > 0) { st.flash -= real; keys.length = 0; if (st.flash <= 0) tetris.clearRows(); } else if (P.auto) tetris.auto(); else tetris.keys();
        if (st.p && !game.over) {
          st.fall += dt; if (st.fall >= 900 * Math.pow(1 - P.ramp / 100, st.level - 1)) { st.fall = 0; tetris.move(0, 1); }
          if (tetris.free({...st.p, y: st.p.y + 1})) st.lock = 0; else if ((st.lock += real) > 500) tetris.land();
        }
      }
      if (game.over) return;
      game.extra = 'Level ' + st.level + ', ' + st.lines + (st.lines === 1 ? ' row' : ' rows'); mode.draw(); if (game.paused) fade(.3);
    }},
  {id: 'snake', group: 'Games', name: 'Snake', info: 'Eat the dots and grow. The edges are open: leave on one side, come back on the other.', restart: ['len', 'auto'],
    params: [R('speed', 'Speed', 100, 30, 400, 10, '%'), R('ramp', 'Faster with each dot', 2, 0, 10, .5, '%'), O('self', 'If it bites itself', 'over', [['over', 'Game over'], ['cut', 'Lose the tail'], ['pass', 'Nothing happens']]), R('food', 'Dots on the board', 1, 1, 8), R('grow', 'Grows by', 1, 1, 5), R('len', 'Starting length', 3, 2, 12),
      C('a', 'Head', '#eaff6b'), C('b', 'Body', '#18c437'), C('c', 'Tail', '#003d3a'), C('f', 'Dots', '#ff2436'), C('bg', 'Background', '#000000'), B('auto', 'Let it play by itself', false)],
    init() { Object.assign(st, {s: Array.from({length: P.len}, (_, i) => [(6 - i + W) % W, 4]), d: [1, 0], q: [], grow: 0, food: [], t: 0, ate: 0}); mode.feed(); },
    feed() {
      if (st.food.length > P.food) st.food.length = P.food;
      while (st.food.length < P.food) {
        const busy = new Set([...st.s, ...st.food].map(c => c[1] * W + c[0])), free = []; for (let i = 0; i < N; i++) if (!busy.has(i)) free.push(i);
        if (!free.length) return; const i = free[rnd(free.length)]; st.food.push([i % W, Math.floor(i / W)]);
      }
    },
    draw() {
      const bg = lin(P.bg), a = lin(P.a), b = lin(P.b), c = lin(P.c), f = lin(P.f); each(() => bg);
      for (const q of st.food) set(q[0], q[1], dim(f, .75 + .25 * Math.sin(clockMs * .008)));
      for (let i = st.s.length - 1; i >= 0; i--) set(st.s[i][0], st.s[i][1], i ? mix(b, c, i / Math.max(6, st.s.length)) : a);
    },
    think() {                                  // shortest way to a dot, using the open edges
      const no = new Set(st.s.slice(0, -1).map(c => c[1] * W + c[0])), [hx, hy] = st.s[0], D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const go = (x, y, d) => [(x + d[0] + W) % W, (y + d[1] + H) % H], from = new Map([[hy * W + hx, null]]), Q = [[hx, hy]];
      while (Q.length) {
        const [x, y] = Q.shift();
        if (st.food.some(f => f[0] === x && f[1] === y)) { let k = y * W + x, d = null; while (from.get(k)) { d = from.get(k).d; k = from.get(k).k; } if (d) return d; }
        for (const d of D) { const [a, b] = go(x, y, d), k = b * W + a; if (!from.has(k) && !no.has(k)) { from.set(k, {k: y * W + x, d}); Q.push([a, b]); } }
      }
      return D.find(d => { const [a, b] = go(hx, hy, d); return !no.has(b * W + a); }) || st.d;
    },
    run() {
      if (game.over) { deadScreen(lin(P.a)); return; }
      while (keys.length) {                    // turns queue up; turning straight back is ignored
        const d = {left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1]}[keys.shift()], l = st.q[st.q.length - 1] || st.d;
        if (d && !P.auto && st.q.length < 3 && (d[0] !== 0) !== (l[0] !== 0)) st.q.push(d);
      }
      if (!game.paused) {
        mode.feed(); st.t += dt; const per = Math.max(45, 220 * Math.pow(1 - P.ramp / 100, st.ate));
        for (let n = 0; st.t >= per && n < 6 && !game.over; n++) {
          st.t -= per; st.d = P.auto ? mode.think() : st.q.shift() || st.d;
          const h = [(st.s[0][0] + st.d[0] + W) % W, (st.s[0][1] + st.d[1] + H) % H], fi = st.food.findIndex(f => f[0] === h[0] && f[1] === h[1]);
          if (fi >= 0) { st.food.splice(fi, 1); st.grow += P.grow; st.ate++; game.score++; }
          if (st.grow > 0 && st.s.length < N) st.grow--; else st.s.pop();
          const hit = st.s.findIndex(c => c[0] === h[0] && c[1] === h[1]);
          if (hit >= 0 && P.self === 'over') { gameOver(); return; }
          if (hit >= 0 && P.self === 'cut') st.s.length = Math.max(1, hit);
          st.s.unshift(h); mode.feed(); if (!st.food.length) { gameOver(); return; }    // the snake fills the display
        }
      }
      game.extra = 'Length ' + st.s.length; mode.draw(); if (game.paused) fade(.3);
    }}
];
// ---- calibration: what to send for each corner colour, and everything between is blended ----
const POINTS = [['R', 'Red', [255, 0, 0]], ['G', 'Green', [0, 255, 0]], ['B', 'Blue', [0, 0, 255]], ['W', 'White', [255, 255, 255]],
  ['Y', 'Yellow', [255, 255, 0]], ['C', 'Cyan', [0, 255, 255]], ['M', 'Magenta', [255, 0, 255]]];
const isMix = k => 'YCM'.includes(k);
let CAL = null;                                // null = colours go out untouched
function calibrate(p) {
  if (!p || !p.on) { CAL = null; return; }
  const pt = k => [p[k + '0'], p[k + '1'], p[k + '2']], sum = (a, b) => a.map((v, i) => Math.min(255, v + b[i]));
  const R = pt('R'), G = pt('G'), B = pt('B'), pair = (k, a, b) => p[k + 'auto'] ? sum(a, b) : pt(k);
  CAL = {one: [R, G, B], two: [pair('C', G, B), pair('M', R, B), pair('Y', R, G)], W: pt('W')};     // two[i] = the mix without colour i
}
function corrected(r, g, b, out, at) {         // white part + two-colour part + pure part, each from its calibrated corner
  const v = [r, g, b], lo = r <= g && r <= b ? 0 : g <= b ? 1 : 2, hi = lo === 0 ? (g >= b ? 1 : 2) : lo === 1 ? (r >= b ? 0 : 2) : (r >= g ? 0 : 1), mid = 3 - lo - hi;
  const a = (v[hi] - v[mid]) / 255, m = (v[mid] - v[lo]) / 255, w = v[lo] / 255, P1 = CAL.one[hi], P2 = CAL.two[lo], W3 = CAL.W;
  for (let k = 0; k < 3; k++) out[at + k] = a * P1[k] + m * P2[k] + w * W3[k];
}
MODES.push({id: 'calib', group: 'Setup', name: 'Calibrate', info: 'Tune each colour until it looks right on the display. Every mode then uses it, and the colours in between are blended.',
  params: [B('on', 'Use this calibration', true), O('pt', 'Colour to adjust', 'W', POINTS.map(p => [p[0], p[1]])),
    ...POINTS.flatMap(([k, name, def]) => {
      const show = p => p.pt === k && !(isMix(k) && p[k + 'auto']);
      return [...(isMix(k) ? [B(k + 'auto', 'Work it out from the two colours', true, {show: p => p.pt === k})] : []),
        ...['Red light', 'Green light', 'Blue light'].map((t, i) => R(k + i, t, def[i], 0, 255, 1, '', {show}))];
    }),
    O('view', 'Show on the display', 'fill', [['fill', 'The colour being adjusted'], ['all', 'All seven side by side'], ['ramp', 'Dark to colour to white'], ['grey', 'Grey steps'], ['rainbow', 'Moving rainbow']])],
  run() {
    const pure = i => POINTS[i][2], at = Math.max(0, POINTS.findIndex(p => p[0] === P.pt));
    if (P.view === 'fill') each(() => pure(at));
    else if (P.view === 'all') each(x => pure(Math.min(6, Math.floor(x * 7 / W))));
    else if (P.view === 'grey') each(x => { const v = 255 * Math.pow((Math.floor(x / 2) + 1) / 8, 2.2); return [v, v, v]; });
    else if (P.view === 'rainbow') each((x, y) => hsv(x * 16 - tt * .03, 255 - y * 24, 255));
    else each((x, y) => { const c = pure(Math.min(6, y)); if (y > 6) return dim([255, 255, 255], Math.pow(x / 15, 2.2)); return x < 9 ? dim(c, Math.pow(x / 8, 2.2)) : mix(c, [255, 255, 255], (x - 8) / 7); });
  }});
const byId = Object.fromEntries(MODES.map(m => [m.id, m]));
for (const m of MODES) m.params.push(LEVEL);
const defaults = id => Object.fromEntries(byId[id].params.map(p => [p.k, p.def]));

function start() {
  px.fill(0); st = {}; tt = acc = 0; keys.length = 0; Object.assign(game, {score: 0, over: false, paused: false, extra: ''});
  if (mode.init) mode.init();
}
function use(id, params) { mode = byId[id]; P = {...defaults(id), ...params}; start(); }
function tune(params) { const old = P; P = {...defaults(mode.id), ...params}; if ((mode.restart || []).some(k => old[k] !== P[k])) start(); }

// ---- brightness and power --------------------------------------------------------------------
// Real LEDs: about 20 mA per colour at full, after the strip's white balance (255, 145, 169), plus about 1 mA each idle.
// The ESP32 keeps its own limit as a safety net (4000 mA in FastLED's model), so this never asks for more than that.
const LEDS = 148, BOARD_MA = 4000;
const out = {data: new Uint8ClampedArray(N * 3), bright: 0, mA: 0, wantMA: 0, limited: false};
const fix = [0, 0, 0];
function finish(o) {                           // o = {on, master 0-100, limit in A}
  let r = 0, g = 0, b = 0; const lv = o.on ? P.level / 100 : 0, d = out.data;
  for (let i = 0; i < N * 3; i += 3) {
    fix[0] = px[i]; fix[1] = px[i + 1]; fix[2] = px[i + 2];
    if (CAL) corrected(Math.min(255, fix[0]), Math.min(255, fix[1]), Math.min(255, fix[2]), fix, 0);
    d[i] = fix[0] * lv; d[i + 1] = fix[1] * lv; d[i + 2] = fix[2] * lv; r += d[i]; g += d[i + 1]; b += d[i + 2];
  }
  const full = (r + g * 145 / 255 + b * 169 / 255) / 255 * 20, board = (r * 16 + g * 11 + b * 15) / 255, m = o.on ? o.master / 100 : 0;
  const k = Math.min(1, full * m ? Math.max(0, o.limit * 1000 - LEDS) / (full * m) : 1, board * m ? (BOARD_MA - LEDS) / (board * m) : 1);
  out.bright = m && k ? Math.max(1, Math.floor(255 * m * k)) : 0;
  out.mA = full * out.bright / 255 + LEDS; out.wantMA = full * m + LEDS; out.limited = k < .995; return out;
}
function step(ms, o) {
  real = Math.min(100, ms); clockMs += real; dt = real * (P.speed == null ? 100 : P.speed) / 100; tt += dt;
  mode.run(); for (let i = 0; i < px.length; i++) if (!(px[i] >= 0)) px[i] = 0;
  return finish(o);
}
if (typeof module !== 'undefined') module.exports = {calibrate, camera, CW, CH, MODES, byId, defaults, use, tune, step, key, px, live, game, W, H, N, now, state: () => st};
