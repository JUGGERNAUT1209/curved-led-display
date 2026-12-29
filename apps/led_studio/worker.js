// Runs the engine away from the page, so it keeps going when the window is hidden, and talks to LedStudio.exe.
importScripts('engine_core.js');
const opts = {on: true, master: 50, limit: 4}; let old = false;   // old sketch: it cannot go above 50 %
let ws = null, wanted = '', link = 'auto', last = performance.now(), count = 0;
const tell = s => { if (ws && ws.readyState === 1) ws.send(s); };
function want() { const n = !opts.on || !mode.needs ? 'none' : mode.needs === 'screen' ? 'screen ' + P.mon : mode.needs; if (n !== wanted) { wanted = n; tell('need ' + n); } }
function connect() {
  ws = new WebSocket('ws://' + location.host + '/ws'); ws.binaryType = 'arraybuffer';
  ws.onopen = () => { wanted = ''; tell('link ' + link); postMessage({host: true}); };
  ws.onmessage = e => {
    if (typeof e.data === 'string') { const s = JSON.parse(e.data); if (s.replaced) { ws.onclose = null; ws.close(); ws = null; } old = !!s.old; postMessage({status: s}); return; }
    const b = new Uint8Array(e.data);
    if (b[0] === 2) { for (let i = 0; i < 16; i++) live.bands[i] = b[i + 1] / 255; live.bandsAt = clockMs; }
    if (b[0] === 3) { live.screen = Float32Array.from(b.subarray(1)); live.screenAt = clockMs; }
  };
  ws.onclose = () => { postMessage({host: false}); setTimeout(connect, 1000); };
}
onmessage = ({data: m}) => {
  if (m.use) { use(m.use, m.params); want(); }
  if (m.tune) { tune(m.tune); want(); }
  if (m.opts) { Object.assign(opts, m.opts); if (mode) want(); }
  if (m.key) key(m.key);
  if (m.best) game.best = m.best;
  if (m.calib) calibrate(m.calib);
  if (m.poke && live.pokes.length < 20) live.pokes.push(m.poke);
  if (m.video) watch(m.video);
  if (m.images) live.images = m.images;
  if (m.pick != null) live.pick = m.pick;
  if (m.link) { link = m.link; tell('link ' + link); }
  if (m.tell) tell(m.tell);
};
let watching = 0;
async function watch(stream) {                 // video frames from the webcam, shrunk to 32 x 18 brightness values
  const mine = ++watching, r = stream.getReader(), w = CW * 4, h = CH * 4, g = new OffscreenCanvas(w, h).getContext('2d', {willReadFrequently: true});
  g.imageSmoothingQuality = 'medium';
  try {
    for (;;) {
      const {value: f, done} = await r.read(); if (done) break;
      if (mine !== watching) { f.close(); r.cancel(); return; }
      g.drawImage(f, 0, 0, w, h); f.close();
      const d = g.getImageData(0, 0, w, h).data, gray = new Float32Array(CN);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; gray[(y >> 2) * CW + (x >> 2)] += (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 16; }
      camera(gray);
    }
  } catch (e) { console.warn('camera', e); }
  if (mine === watching) camera(null);
}
const packet = new Uint8Array(N * 3 + 2); packet[0] = 1;
setInterval(() => {
  const t = performance.now(), ms = t - last; last = t; if (!mode) return;
  const o = step(ms, old && opts.master > 50 ? {...opts, master: 50} : opts); packet[1] = o.bright; packet.set(o.data, 2); want();
  if (ws && ws.readyState === 1 && ws.bufferedAmount < 4000) ws.send(packet);
  if (++count % 2) return;                     // the preview needs only half of them
  postMessage({px: Uint8Array.from(o.data), bright: o.bright, mA: o.mA, wantMA: o.wantMA, limited: o.limited, pick: st.pick, quiet: !!mode.needs && clockMs - (mode.needs === 'audio' ? live.bandsAt : live.screenAt) > 1500,
    game: mode.group === 'Games' ? {score: game.score, best: game.best, over: game.over, paused: game.paused, extra: game.extra} : null});
}, 20);
connect();
