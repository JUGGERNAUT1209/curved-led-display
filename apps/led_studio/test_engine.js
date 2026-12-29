// node test_engine.js : runs every mode with every setting at its ends, then plays both games.
const E = require('./engine_core.js'); let bad = 0; const O = {master: 100, limit: 4, on: true};
const ok = (n, c, x = '') => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + n + (x !== '' ? '   ' + x : '')); };
const pic = (w, h, f) => { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set([...f(x, y), 255], (y * w + x) * 4); return d; };
E.live.images = [
  {w: 160, h: 90, frames: [{ms: 100, data: pic(160, 90, (x, y) => [x < 80 ? 255 : 0, 0, y < 45 ? 255 : 0])}, {ms: 100, data: pic(160, 90, () => [0, 255, 0])}]},
  {w: 20, h: 60, frames: [{ms: 100, data: pic(20, 60, () => [9, 99, 199])}]}];
E.live.screen = new Float32Array(E.N * 3).fill(90);
let runs = 0, crashed = 0, over = 0;
function run(id, p, ms) {
  let lit = 0; E.use(id, p); runs++;
  for (let t = 0; t < ms; t += 20) {
    E.live.bandsAt = E.live.screenAt = E.now(); for (let i = 0; i < 16; i++) E.live.bands[i] = Math.abs(Math.sin(t / 300 + i));
    try { const o = E.step(20, O); if (o.mA > 4001) over++; if (o.data.some(v => v > 20)) lit++; }
    catch (e) { crashed++; ok(id + ' ' + JSON.stringify(p), false, e.stack.split('\n').slice(0, 2).join(' ')); return lit; }
  }
  return lit;
}
for (const m of E.MODES) {
  const lit = run(m.id, {}, 6000); if (lit < 100) ok(m.id + ' shows something', false, lit);
  for (const p of m.params) {
    const vals = p.type === 'range' ? [p.min, p.max] : p.type === 'select' ? p.opts.map(o => o[0]) : p.type === 'bool' ? [true, false] : p.type === 'text' ? ['', 'नमस्ते 😀 x', 'a'.repeat(300)] : ['#000000', '#ffffff'];
    for (const v of vals) run(m.id, {[p.k]: v, ...(p.k === 'c1' || p.k === 'c2' ? {pal: 'custom'} : {})}, 700);
  }
}
ok(E.MODES.length + ' modes, ' + runs + ' setting checks: no crash', !crashed); ok('never above the power limit', !over);

const at = (x, y) => [...E.px.slice((y * 16 + x) * 3, (y * 16 + x) * 3 + 3)].map(v => v > 100 ? 1 : 0).join('');
const corners = p => { E.live.pick = 0; E.use('image', p); E.live.pick = 0; E.step(1, O); return [at(1, 1), at(14, 1), at(1, 7), at(14, 7)].join(' '); };   // TL TR BL BR
for (const [n, p, want] of [['as it is', {}, '101 001 100 000'], ['mirrored', {flip: true}, '001 101 000 100'], ['upside down', {turn: '180'}, '000 100 001 101'],
  ['turned right', {turn: '90', fit: 'stretch'}, '100 101 000 001'], ['turned left', {turn: '270', fit: 'stretch'}, '001 000 101 100']]) { const c = corners(p); ok('picture ' + n, c === want, c === want ? '' : c); }

const D = E.defaults('calib'), send = c => { for (let i = 0; i < E.N; i++) E.px.set(c, i * 3); }, HALF = {master: 100, limit: 4, on: true};
const through = (p, c) => { E.calibrate(p); E.use('colour', {a: '#' + c.map(v => Math.round(255 * Math.pow(v / 255, 1 / 2.2)).toString(16).padStart(2, '0')).join('')}); return [...E.step(20, HALF).data.slice(0, 3)]; };
const near = (a, b, t = 3) => a.every((v, i) => Math.abs(v - b[i]) <= t);
for (const c of [[255, 0, 0], [128, 64, 200], [9, 250, 90], [255, 255, 255], [70, 70, 70]]) ok('calibration untouched leaves ' + c, near(through(D, c), through(null, c), 1));
const T = {...D, R0: 240, R1: 12, R2: 4, G0: 30, G1: 220, G2: 0, B0: 0, B1: 40, B2: 250, W0: 255, W1: 200, W2: 150};
ok('calibrated red, green, blue, white come out as set', near(through(T, [255, 0, 0]), [240, 12, 4]) && near(through(T, [0, 255, 0]), [30, 220, 0]) && near(through(T, [0, 0, 255]), [0, 40, 250]) && near(through(T, [255, 255, 255]), [255, 200, 150]));
ok('half white is half the calibrated white', near(through(T, [128, 128, 128]), [128, 100, 75], 3), through(T, [128, 128, 128]));
ok('pink is halfway from red to white', near(through(T, [255, 128, 128]), [248, 106, 77], 4), through(T, [255, 128, 128]));
ok('yellow by itself, and set by hand', near(through(T, [255, 255, 0]), [255, 232, 4]) && near(through({...T, Yauto: false, Y0: 200, Y1: 100, Y2: 9}, [255, 255, 0]), [200, 100, 9]));
let jump = 0, last = null; for (let h = 0; h <= 360; h++) { const f = n => { const k = (n + h / 60) % 6; return 255 * (1 - Math.max(0, Math.min(k, 4 - k, 1))); }, o1 = through(T, [f(5), f(3), f(1)]); if (last) jump = Math.max(jump, ...o1.map((v, i) => Math.abs(v - last[i]))); last = o1; }
ok('no jumps all the way round the colour wheel', jump < 14, 'largest step ' + jump);
ok('calibration can be switched off', near(through({...T, on: false}, [255, 0, 0]), [255, 0, 0]));
E.calibrate(null);
E.use('white', {kelvin: 6500}); let o = E.step(20, O); ok('white is held at the 4 A limit', o.limited && o.mA <= 4001 && o.mA > 3000, Math.round(o.mA) + ' mA, wanted ' + Math.round(o.wantMA));
o = E.step(20, {...O, limit: 1}); ok('1 A limit', o.mA <= 1001 && o.mA > 900, Math.round(o.mA) + ' mA');
o = E.step(20, {...O, on: false}); ok('off is dark', o.bright === 0 && o.data.every(v => !v));
o = E.step(20, {...O, master: 10}); ok('10 % brightness', o.mA < 1000, Math.round(o.mA) + ' mA');

const S = () => E.state(), go = n => { for (let i = 0; i < n * 5; i++) { S().food = [[0, S().s[0][1] === 0 ? 5 : 0]]; E.step(44, O); } };
// water: a pretend 30-pictures-a-second camera with sensor noise and, sometimes, a bright hand
E.calibrate(null);
const film = (ms, hand, light = () => 0) => { let far = 0, top = 0; for (let t = 0; t < ms; t += 20) {
  if (t % 40 === 0) { const at = hand && hand(t), g = new Float32Array(E.CW * E.CH); for (let i = 0; i < g.length; i++) g[i] = 90 + (i % 7) * 6 + light(t) + (Math.random() - .5) * 2 + (at && Math.hypot(i % E.CW - at[0], Math.floor(i / E.CW) - at[1]) < 2.5 ? 90 : 0); E.camera(g); }
  E.step(20, O); const h = S().h; for (let i = 0; i < h.length; i++) { const a = Math.abs(h[i]); top = Math.max(top, a); if (i % E.CW > 24) far = Math.max(far, a); } } return {top, far}; };
const calm = {swell: 0, mirror: false}; let w;
E.camera(null); E.use('water', calm); film(1500); w = film(3000); ok('water stays flat when nothing moves', w.top < .01, w.top.toFixed(4));
w = film(2000, null, t => t > 600 ? 40 : t / 15); ok('water ignores the camera changing its brightness', w.top < .05, w.top.toFixed(4));
film(1500); w = film(500, t => [4 + t / 100, 9]); const early = w.far; ok('a moving hand makes ripples', w.top > .1, w.top.toFixed(2));
const hr = S().h, side = a => { let s = 0; for (let i = 0; i < hr.length; i++) if ((i % E.CW < 16) === a) s = Math.max(s, Math.abs(hr[i])); return s; }; ok('they start where the hand is', side(true) > 4 * side(false), side(true).toFixed(2) + ' against ' + side(false).toFixed(2));
w = film(2500); ok('and travel across the pool', w.far > 3 * early && w.far > .01, early.toFixed(3) + ' then ' + w.far.toFixed(3));
film(15000); w = film(500); ok('then the water settles', w.top < .02, w.top.toFixed(4));
E.camera(null); E.use('water', {...calm, mirror: true}); film(1000); film(500, t => [4 + t / 100, 9]); const hm = S().h; let L = 0, Rr = 0; for (let i = 0; i < hm.length; i++) if (i % E.CW < 16) L = Math.max(L, Math.abs(hm[i])); else Rr = Math.max(Rr, Math.abs(hm[i])); ok('mirror swaps the sides', Rr > 4 * L);
E.use('water', {push: 300, sens: 400, last: 12, speed: 400}); w = film(20000, t => [16 + 14 * Math.sin(t / 90), 9 + 7 * Math.cos(t / 130)]); ok('wild movement stays under control', w.top <= 1.5 && E.px.every(v => v >= 0 && v <= 255.5));
E.use('water', {...calm}); E.camera(null); E.live.pokes.push([8, 4]); E.step(20, O); E.step(20, O); ok('the mouse makes a ripple too', Math.abs(S().h[8 * E.CW + 16]) > .1);

E.use('snake', {ramp: 0});
for (const [k, a] of [['down', 1], ['left', 0], ['up', 1], ['right', 0]]) {
  E.key(k); E.step(1, O); const seen = new Set(); for (let i = 0; i < 40; i++) { go(1); seen.add(S().s[0][a]); if (S().s.length > 3) S().s.length = 3; }
  ok('snake ' + k + ': through the edge, still alive', !E.game.over && seen.size === (a ? 9 : 16), seen.size + ' places visited');
}
E.use('snake', {ramp: 0}); E.key('left'); go(3); ok('snake ignores turning straight back', !E.game.over && S().d[0] === 1);
for (const self of ['over', 'cut', 'pass']) { E.use('snake', {len: 8, self, ramp: 0}); for (const k of ['down', 'left', 'up']) E.key(k); go(5); ok('snake bites itself: ' + self, E.game.over === (self === 'over'), 'length ' + S().s.length); }
E.use('snake', {auto: true, speed: 400}); let best = 0; for (let t = 0; t < 120000; t += 20) { E.step(20, O); best = Math.max(best, E.game.score); } ok('snake plays itself', best > 10, 'best ' + best);

for (const p of [{way: 'down', wide: 10}, {way: 'down', wide: 16}, {way: 'side'}]) {
  let rows = 0, games = 0, was = 0; E.use('tetris', {...p, auto: true, speed: 400});
  for (let t = 0; t < 240000; t += 20) { E.step(20, O); const l = S().lines; if (l > was) rows += l - was; if (l < was) games++; was = l; }
  ok('tetris plays itself ' + JSON.stringify(p), rows > 5, rows + ' rows, ' + games + ' games lost in 4 minutes');
}
for (const way of ['down', 'side']) {
  E.use('tetris', {way}); const s = S(), b = s.h - 1; s.p = {t: 'O', r: 0, x: 4, y: 0}; for (let x = 2; x < s.w; x++) s.g[b][x] = s.g[b - 1][x] = 'T';
  for (let i = 0; i < 4; i++) E.key(way === 'down' ? 'left' : 'down'); E.step(20, O); E.key('drop'); for (let i = 0; i < 30; i++) E.step(20, O);
  ok('tetris by keys, ' + way, s.lines === 2 && s.g.every(r => r.every(c => !c)), s.lines + ' rows cleared, score ' + E.game.score);
}
E.use('tetris', {}); const r0 = S().p.r, t0 = S().p.t; E.key('up'); E.step(20, O); ok('up turns the piece', t0 === 'O' || S().p.r === (r0 + 1) % 4);
E.key('pause'); const y0 = S().p.y; for (let i = 0; i < 200; i++) E.step(20, O); ok('pause holds the piece', S().p.y === y0); E.key('pause');
for (let i = 0; i < 40 && !E.game.over; i++) { E.key('drop'); E.step(20, O); E.step(20, O); } ok('stacking to the top ends the game', E.game.over);
for (let i = 0; i < 60; i++) E.step(20, O); E.key('drop'); ok('space starts a new game', !E.game.over);
console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
