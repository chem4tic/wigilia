/* Shared by master.html and index.html (inlined by tools/build.py). Exposes window.W. */
window.W = (() => {
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function store(prefix) {
  return {
    get(k, d) { try { const v = localStorage.getItem(prefix + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(prefix + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(prefix + k); } catch (e) {} },
  };
}

/* ---------- ChordPro-ish text ---------- */
function parse(text) {
  const blocks = []; let cur = [], ref = false;
  const flush = () => { if (cur.length) blocks.push({ ref, lines: cur }); cur = []; };
  for (const raw of String(text || '').split('\n')) {
    const l = raw.trimEnd();
    if (/^\{soc\}$/i.test(l.trim())) { flush(); ref = true; continue; }
    if (/^\{eoc\}$/i.test(l.trim())) { flush(); ref = false; continue; }
    if (!l.trim()) { flush(); continue; }
    const parts = l.split(/\[([^\]]*)\]/), segs = [];
    if (parts[0]) segs.push(['', parts[0]]);
    for (let i = 1; i < parts.length; i += 2) segs.push([parts[i], parts[i + 1] || '']);
    cur.push(segs);
  }
  flush(); return blocks;
}
const PL = ['C','C#','D','D#','E','F','F#','G','G#','A','B','H'];
const EN = ['C','C#','D','D#','E','F','F#','G','G#','A','Bb','B'];
const SEMI = { C:0, D:2, E:4, F:5, G:7, A:9, B:10, H:11 };
function chord(c, t, intl) {
  return String(c).replace(/(^|[\s(\/])([A-Ha-h])(#|is|es)?/g, (m, pre, r, acc) => {
    const minor = r === r.toLowerCase(); let n = SEMI[r.toUpperCase()];
    if (acc === '#' || acc === 'is') n++; if (acc === 'es') n--;
    n = ((n + t) % 12 + 12) % 12;
    if (intl) return pre + EN[n] + (minor ? 'm' : '');
    const nm = PL[n]; return pre + (minor ? nm.toLowerCase() : nm);
  });
}
/* opts: {t: semitones, size: px, intl: bool, chords: bool (default true)} */
function renderLyrics(el, text, opts) {
  const o = Object.assign({ t: 0, size: 20, intl: false, chords: true }, opts);
  el.style.setProperty('--fs', o.size + 'px');
  el.innerHTML = parse(text).map(b => `<div class="st${b.ref ? ' ref' : ''}">` + b.lines.map(l => {
    if (!o.chords) return `<div class="ln txt">${esc(l.map(g => g[1]).join('').replace(/\s+/g, ' ').trim() || ' ')}</div>`;
    const has = l.some(g => g[0]);
    return `<div class="ln${has ? '' : ' plain'}">` + l.map(g => `<span class="sg"><span class="ch">${esc(g[0] ? chord(g[0], o.t, o.intl) : '')}</span><span class="tx">${esc(g[1] || ' ')}</span></span>`).join('') + '</div>';
  }).join('') + '</div>').join('');
}

/* ---------- sound ---------- */
let ac = null;
const sound = {
  on: true,
  unlock() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) {} },
  tick(speed) {
    if (!sound.on || !ac) return;
    try { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = 1100 + Math.min(600, speed * 250); g.gain.setValueAtTime(.07, ac.currentTime); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + .05); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .06); } catch (e) {}
  },
  chime() {
    if (!sound.on || !ac) return;
    try { [784, 988, 1175, 1568].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; const t = ac.currentTime + i * .1; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .8); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .85); }); } catch (e) {}
  },
};

/* ---------- wheel ----------
   pool: [{n, title}] — n is the song's number in the songbook.
   A spin is fully described by {pick, turns, jitter}, so every device that
   gets the same parameters lands on the same slice. */
const COLS = ['#d42638','#0f5a40','#f4c55b','#f7f1e3','#9b1528','#1e7a56'];
const TXT = {'#d42638':'#fff','#0f5a40':'#fff','#f4c55b':'#3a2604','#f7f1e3':'#6e1420','#9b1528':'#fff','#1e7a56':'#fff'};
const short = (t, n) => t.length > n ? t.slice(0, n - 1).trim() + '…' : t;
const SPIN_MS = 6000, SETTLE_MS = 600, BLINK_MS = 1200;

function makeWheel(canvas, pin, box) {
  const ctx = canvas.getContext('2d');
  const w = { angle: 0, pool: [], win: -1, glow: 0, spinning: false, size: 0, empty: 'Brak kolęd na kole' };
  const colorAt = (i, N) => { let c = COLS[i % COLS.length]; if (i === N - 1 && N > 1 && c === COLS[0]) c = COLS[2]; return c; };
  w.draw = () => {
    const size = w.size; if (!size) return;
    const p = w.pool, N = p.length, r = size / 2;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.save(); ctx.translate(r, r);
    const rim = ctx.createLinearGradient(-r, -r, r, r); rim.addColorStop(0, '#ffe29a'); rim.addColorStop(.5, '#d9a23a'); rim.addColorStop(1, '#fff0c0');
    ctx.beginPath(); ctx.arc(0, 0, r - 2, 0, 7); ctx.fillStyle = rim; ctx.fill();
    if (!N) {
      ctx.beginPath(); ctx.arc(0, 0, r - 12, 0, 7); ctx.fillStyle = '#0f5a40'; ctx.fill();
      ctx.restore(); ctx.fillStyle = '#fff'; ctx.font = '600 18px Outfit,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(w.empty, r, r * .55); return;
    }
    const seg = 2 * Math.PI / N;
    ctx.rotate(w.angle);
    const fsz = Math.max(10, Math.min(18, size / (N > 18 ? 42 : N > 10 ? 34 : 26)));
    p.forEach((s, i) => {
      const a = i * seg - Math.PI / 2, col = colorAt(i, N);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r - 12, a, a + seg); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      if (i === w.win && w.glow > 0) { ctx.fillStyle = `rgba(255,255,255,${.45 * w.glow})`; ctx.fill(); }
      ctx.strokeStyle = 'rgba(4,26,19,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.save(); ctx.rotate(a + seg / 2); ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = TXT[col];
      ctx.font = `600 ${fsz}px Outfit,sans-serif`;
      ctx.fillText(`${short(s.title, N > 18 ? 20 : 26)}  ${s.n}`, r - 24, 0); ctx.restore();
    });
    const sh = ctx.createRadialGradient(0, 0, r * .2, 0, 0, r - 12); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(.85, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.25)');
    ctx.beginPath(); ctx.arc(0, 0, r - 12, 0, 7); ctx.fillStyle = sh; ctx.fill();
    ctx.restore();
    for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * Math.PI; ctx.beginPath(); ctx.arc(r + Math.cos(a) * (r - 6), r + Math.sin(a) * (r - 6), 2.6, 0, 7); ctx.fillStyle = i % 2 ? '#fffbe9' : '#d42638'; ctx.fill(); }
  };
  w.resize = () => { const b = canvas.parentElement.getBoundingClientRect(); if (!b.width) return; w.size = b.width; canvas.width = w.size * devicePixelRatio; canvas.height = w.size * devicePixelRatio; w.draw(); };
  const ro = new ResizeObserver(w.resize); ro.observe(canvas.parentElement);
  w.setPool = pool => { if (w.spinning) return; w.pool = pool; w.win = -1; w.glow = 0; w.draw(); };
  w.params = N => ({ pick: Math.floor(Math.random() * N), turns: 6 + Math.floor(Math.random() * 3), jitter: Math.round((Math.random() - .5) * 50) / 100 });
  const flap = speed => { pin.classList.add('flap'); setTimeout(() => pin.classList.remove('flap'), Math.max(30, Math.min(90, 40 / speed))); };
  /* quintic ease-out over SPIN_MS (quick start, long slow crawl), small overshoot settling back, then the winner blinks */
  w.spin = (pool, prm, onDone) => {
    w.pool = pool; w.spinning = true; w.win = -1; w.glow = 0; box.classList.add('spinning');
    const N = pool.length, seg = 2 * Math.PI / N, start = w.angle;
    const base = -(prm.pick + .5) * seg + prm.jitter * seg;
    let target = base + 2 * Math.PI * Math.ceil((start - base) / (2 * Math.PI));
    target += 2 * Math.PI * prm.turns;
    const over = seg * .12, t0 = performance.now();
    let lastSeg = Math.floor(-start / seg), prevA = start, prevT = t0;
    function f(now) {
      const t = now - t0; let a;
      if (t < SPIN_MS) { const k = t / SPIN_MS; a = start + (target + over - start) * (1 - Math.pow(1 - k, 5)); }
      else { const k = Math.min(1, (t - SPIN_MS) / SETTLE_MS); a = target + over * (1 - (1 - Math.cos(Math.PI * k)) / 2); }
      w.angle = a; w.draw();
      const speed = Math.abs(a - prevA) / Math.max(1, now - prevT) * 16; prevA = a; prevT = now;
      const sgi = Math.floor(-w.angle / seg); if (sgi !== lastSeg) { lastSeg = sgi; flap(speed); sound.tick(speed); }
      if (t < SPIN_MS + SETTLE_MS) requestAnimationFrame(f); else blink();
    }
    function blink() {
      w.angle %= 2 * Math.PI; w.win = prm.pick; sound.chime();
      const b0 = performance.now();
      (function g(now) { const t = now - b0; w.glow = .5 + .5 * Math.sin(t / 120); w.draw(); if (t < BLINK_MS) requestAnimationFrame(g); else { w.glow = 1; w.draw(); onDone && onDone(); } })(b0);
    }
    requestAnimationFrame(f);
  };
  w.finish = () => { w.spinning = false; w.win = -1; w.glow = 0; box.classList.remove('spinning'); w.draw(); };
  return w;
}

/* ---------- snow + keep screen awake ---------- */
function snow(canvas) {
  const sx = canvas.getContext('2d'); let flakes = [];
  const size = () => { canvas.width = innerWidth * devicePixelRatio; canvas.height = innerHeight * devicePixelRatio; const n = Math.round(innerWidth * innerHeight / 14000); flakes = Array.from({ length: n }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: .6 + Math.random() * 2.2, v: .25 + Math.random() * .6, d: Math.random() * 6 })); };
  const frame = t => {
    sx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); sx.clearRect(0, 0, innerWidth, innerHeight);
    for (const f of flakes) { f.y += f.v; f.x += Math.sin(t / 1600 + f.d) * .3; if (f.y > innerHeight + 4) { f.y = -4; f.x = Math.random() * innerWidth; } sx.beginPath(); sx.arc(f.x, f.y, f.r, 0, 7); sx.fillStyle = `rgba(255,255,255,${.12 + f.r * .12})`; sx.fill(); }
    requestAnimationFrame(frame);
  };
  addEventListener('resize', size); size(); requestAnimationFrame(frame);
}
function keepAwake() {
  const req = async () => { try { if (navigator.wakeLock && document.visibilityState === 'visible') await navigator.wakeLock.request('screen'); } catch (e) {} };
  document.addEventListener('visibilitychange', req); req();
}

/* ---------- live session over MQTT ----------
   Everyone in session 123 talks on topics under ROOT + '123/':
     state  retained, from the master: {phase:'idle'|'spin'|'song', pool, song, by, spinId}
     spin   from the master when a spin starts: {spinId, pool, prm, song, by}
     req    from guests: {type:'hello'|'bye'|'spin', cid, name}
   A public broker is used; there is no security, by design. */
const params = new URLSearchParams(location.search);
const BROKER = params.get('broker') || 'wss://broker.hivemq.com:8884/mqtt';
const ROOT = 'wigilijne-spiewanie-2026/v1/';
function sync({ sid, cid, will, subs, onMsg, onStatus }) {
  if (!window.mqtt) { onStatus('off'); return null; }
  const base = ROOT + sid + '/';
  const opt = { clientId: 'ws26-' + cid + '-' + Math.random().toString(36).slice(2, 7), clean: true, reconnectPeriod: 2000, keepalive: 30, connectTimeout: 8000 };
  if (will) opt.will = { topic: base + 'req', payload: JSON.stringify(will), qos: 0, retain: false };
  const c = mqtt.connect(BROKER, opt);
  onStatus('wait');
  c.on('connect', () => { onStatus('on'); c.subscribe(subs.map(s => base + s), { qos: 1 }); api.onConnect && api.onConnect(); });
  c.on('reconnect', () => onStatus('wait'));
  c.on('offline', () => onStatus('off'));
  c.on('error', () => onStatus('off'));
  c.on('message', (topic, payload) => {
    if (!payload || !payload.length) { onMsg(topic.slice(base.length), null); return; }
    let m; try { m = JSON.parse(payload.toString()); } catch (e) { return; }
    onMsg(topic.slice(base.length), m);
  });
  const api = {
    pub(sub, obj, retain) { c.publish(base + sub, obj == null ? '' : JSON.stringify(obj), { qos: 1, retain: !!retain }); },
    end() { try { c.end(true); } catch (e) {} },
    onConnect: null,
  };
  return api;
}
const rid = () => Math.random().toString(36).slice(2, 10);

function sungHtml(list){
  if(!list||!list.length)return '';
  return 'Już zaśpiewane:<ol>'+list.map(x=>`<li><b>${esc(x.title)}</b>${x.by?`<i>${esc(x.by)}</i>`:''}</li>`).join('')+'</ol>';
}
function linkCard(url, host){
  return `<div class="linkcard"><p>Tekstu tej kolędy nie ma jeszcze w śpiewniku.</p>${url?`<a class="big" href="${esc(url)}" target="_blank" rel="noopener">Otwórz tekst i chwyty</a>`:''}${host?'<p class="hint">Żeby mieć go tutaj: Edytuj → wklej tekst z chwytami → Zapisz. Telefony dostaną go przy losowaniu.</p>':''}</div>`;
}
const RESULT_MS = 6000; /* how long the result card stays up; a tap closes it sooner */
function holdResult(el, done) {
  const card = el.querySelector('.card') || el;
  let cd = card.querySelector('.cd');
  if (!cd) { cd = document.createElement('p'); cd.className = 'cd'; card.appendChild(cd); }
  const end = Date.now() + RESULT_MS;
  const tick = () => { const s = Math.max(1, Math.ceil((end - Date.now()) / 1000)); cd.innerHTML = `Otwieram tekst za <b>${s}</b> s - dotknij, aby otworzyć natychmiast`; };
  let t = null, iv = null;
  const close = () => { if (t === null) return; clearTimeout(t); clearInterval(iv); t = null; el.onclick = null; el.classList.remove('on'); done(); };
  tick(); iv = setInterval(tick, 200);
  el.classList.add('on'); t = setTimeout(close, RESULT_MS); el.onclick = close;
}
return { holdResult, $, esc, store, parse, chord, renderLyrics, sound, makeWheel, snow, keepAwake, sync, rid, sungHtml, linkCard, BROKER };
})();
