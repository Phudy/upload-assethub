/* ---------- ห้องควบคุมโครงข่าย (Grid Control Room) ----------
   ไฟล์ HUB1 HUB2 HR คือไฟสามเฟสที่ต้องซิงก์กันก่อนรวมเป็นสายเดียว
   โมดูลเสริมล้วน ลบไฟล์นี้ทิ้งแอปยังทำงานครบ · ทุกอย่างเคารพ motionOk() จาก 21-wow.js
   สีทั้งหมดอ่านจากตัวแปรใน css/01-tokens.css ผ่าน cssVar() ไม่เขียนสีตาย */

const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const HUD_HEADLESS = /jsdom|HeadlessChrome/i.test(navigator.userAgent) || navigator.webdriver;
const PHASE_PORTS = ['#port-hub1', '#port-hub2', '#port-hr'];
const hud = {pal:null, rows:0, mergeSecs:null};

function hudPalette(){
  hud.pal = {
    p: [cssVar('--phase1'), cssVar('--phase2'), cssVar('--phase3')],
    net: cssVar('--gridnet'), node: cssVar('--gridnode'), ok: cssVar('--ok'), text: cssVar('--text'),
  };
}
new MutationObserver(hudPalette).observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});

/* ---------- โครงข่ายไฟฟ้าพื้นหลัง ----------
   จุดเชื่อมบนตารางเยื้อง เส้นสายแบบหักมุมเหมือนลายวงจร กระแสไฟวิ่งเป็นจุดสว่าง
   ใกล้เคอร์เซอร์จะปล่อยกระแสถี่ขึ้น · วาดเส้นนิ่งลง canvas สำรองครั้งเดียวต่อการย่อขยาย */
const net = {cv:null, ctx:null, base:null, nodes:[], edges:[], pulses:[], dpr:1, mx:-1e4, my:-1e4, raf:0, last:0};

function netBuild(){
  const cv = net.cv, w = innerWidth, h = innerHeight;
  net.dpr = Math.min(1.5, devicePixelRatio || 1);
  cv.width = w * net.dpr; cv.height = h * net.dpr;
  const gap = 118, cols = Math.ceil(w / gap) + 1, rows = Math.ceil(h / gap) + 1;
  net.nodes = []; net.edges = [];
  const id = (c, r) => r * cols + c;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
    net.nodes.push({x: c * gap + (Math.random() - .5) * 46, y: r * gap + (Math.random() - .5) * 46, hub: Math.random() < .12});
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++){
    if (c + 1 < cols && Math.random() < .62) net.edges.push([id(c,r), id(c+1,r)]);
    if (r + 1 < rows && Math.random() < .5) net.edges.push([id(c,r), id(c,r+1)]);
  }
  // เส้นหักมุมหนึ่งครั้ง: a → (b.x, a.y) → b  เก็บจุดหักไว้ให้กระแสวิ่งตาม
  net.edges = net.edges.map(([a, b]) => {
    const A = net.nodes[a], B = net.nodes[b];
    const K = Math.random() < .5 ? {x: B.x, y: A.y} : {x: A.x, y: B.y};
    const l1 = Math.hypot(K.x - A.x, K.y - A.y), l2 = Math.hypot(B.x - K.x, B.y - K.y);
    return {A, K, B, l1, len: l1 + l2};
  });
  const base = net.base || (net.base = document.createElement('canvas'));
  base.width = cv.width; base.height = cv.height;
  const g = base.getContext('2d');
  g.setTransform(net.dpr, 0, 0, net.dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  g.strokeStyle = hud.pal.net; g.lineWidth = 1;
  g.beginPath();
  for (const e of net.edges){ g.moveTo(e.A.x, e.A.y); g.lineTo(e.K.x, e.K.y); g.lineTo(e.B.x, e.B.y); }
  g.stroke();
  g.fillStyle = hud.pal.node;
  for (const n of net.nodes){ g.beginPath(); g.arc(n.x, n.y, n.hub ? 2.6 : 1.4, 0, 7); g.fill(); }
}

function netSpawn(near){
  if (!net.edges.length) return;
  let e = net.edges[(Math.random() * net.edges.length) | 0];
  if (near){
    // หาเส้นที่อยู่ใกล้เคอร์เซอร์จากการสุ่มไม่กี่ครั้ง · ถูกกว่าไล่ทุกเส้น
    let best = 1e9;
    for (let i = 0; i < 14; i++){
      const c = net.edges[(Math.random() * net.edges.length) | 0];
      const d = Math.hypot(c.K.x - net.mx, c.K.y - net.my);
      if (d < best){ best = d; e = c; }
    }
    if (best > 260) return;
  }
  net.pulses.push({e, t: 0, v: 150 + Math.random() * 170, c: (Math.random() * 3) | 0, rev: Math.random() < .5});
}

function netPoint(e, d){
  if (d <= e.l1){ const k = d / e.l1 || 0; return [e.A.x + (e.K.x - e.A.x) * k, e.A.y + (e.K.y - e.A.y) * k]; }
  const k = (d - e.l1) / (e.len - e.l1) || 0;
  return [e.K.x + (e.B.x - e.K.x) * k, e.K.y + (e.B.y - e.K.y) * k];
}

function netFrame(now){
  net.raf = requestAnimationFrame(netFrame);
  const on = motionOk() && !document.hidden;
  net.cv.classList.toggle('on', on);
  if (!on){ net.last = now; return; }
  const dt = Math.min(.05, (now - net.last) / 1000 || 0); net.last = now;
  const g = net.ctx, w = innerWidth, h = innerHeight;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, net.cv.width, net.cv.height);
  g.drawImage(net.base, 0, 0);
  g.setTransform(net.dpr, 0, 0, net.dpr, 0, 0);
  if (Math.random() < dt * 5) netSpawn(false);
  if (Math.random() < dt * 9) netSpawn(true);
  g.globalCompositeOperation = 'lighter';
  for (let i = net.pulses.length - 1; i >= 0; i--){
    const p = net.pulses[i];
    p.t += p.v * dt;
    if (p.t >= p.e.len){ net.pulses.splice(i, 1); continue; }
    const col = hud.pal.p[p.c];
    // หางกระแส 6 จุดไล่ความสว่าง
    for (let k = 0; k < 6; k++){
      const d = p.t - k * 7; if (d < 0) break;
      const [x, y] = netPoint(p.e, p.rev ? p.e.len - d : d);
      g.globalAlpha = (1 - k / 6) * .9;
      g.fillStyle = col;
      g.beginPath(); g.arc(x, y, k ? 1.5 : 2.4, 0, 7); g.fill();
    }
  }
  // จุดเชื่อมใกล้เคอร์เซอร์ติดไฟ
  for (const n of net.nodes){
    const d = Math.hypot(n.x - net.mx, n.y - net.my);
    if (d > 180) continue;
    g.globalAlpha = (1 - d / 180) * .8;
    g.fillStyle = hud.pal.p[1];
    g.beginPath(); g.arc(n.x, n.y, n.hub ? 4 : 2.4, 0, 7); g.fill();
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  if (net.pulses.length > 90) net.pulses.splice(0, net.pulses.length - 90);
}

function netInit(){
  net.cv = document.createElement('canvas');
  net.cv.id = 'gridfx'; net.cv.setAttribute('aria-hidden', 'true');
  net.ctx = net.cv.getContext('2d');
  if (!net.ctx) return;                                  // jsdom ไม่มี canvas
  document.body.prepend(net.cv);
  const bg = document.querySelector('.bgfx'); if (bg) bg.classList.add('netted');
  netBuild();
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(netBuild, 160); });
  addEventListener('mousemove', e => { net.mx = e.clientX; net.my = e.clientY; }, {passive:true});
  new MutationObserver(() => setTimeout(netBuild, 30)).observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});
  net.raf = requestAnimationFrame(netFrame);
}

/* ---------- boot · เปิดระบบครั้งแรกของ session ----------
   ตัวเลขในบันทึกมาจากตารางอ้างอิงจริงใน MASTERS · คลิกหรือกดปุ่มใดก็ได้เพื่อข้าม */
function hudBoot(){
  if (HUD_HEADLESS || !motionOk()) return;
  try { if (sessionStorage.getItem('ah_boot')) return; sessionStorage.setItem('ah_boot', '1'); } catch(e){}
  const n = k => fmtInt(Object.keys(MASTERS[k] || {}).length);
  const wave = (ph, amp) => {
    let d = '';
    for (let x = 0; x <= 560; x += 8){
      const y = 60 + Math.sin(x / 560 * Math.PI * 4 + ph) * amp;
      d += (x ? 'L' : 'M') + x + ' ' + y.toFixed(1);
    }
    return d;
  };
  const el = document.createElement('div');
  el.id = 'boot';
  el.innerHTML = `<div class="bwrap">
    <svg class="waves" viewBox="0 0 560 120" preserveAspectRatio="none" aria-hidden="true">
      <path d="${wave(0, 34)}"/><path d="${wave(2.094, 34)}"/><path d="${wave(4.189, 34)}"/>
      <path class="sum" d="${wave(0, 48)}"/>
    </svg>
    <h2>Asset <b>Hub</b></h2>
    <div class="blog"></div>
    <div class="bbar"><i></i></div>
    <div class="bskip">คลิกหรือกดปุ่มใดก็ได้เพื่อข้าม</div>
  </div>`;
  document.body.appendChild(el);
  const lines = [
    `โหลดตารางศูนย์ต้นทุน <i>${n('costCenter')}</i> รายการ`,
    `โหลดสถานะสินทรัพย์ <i>${n('status')}</i> และหมวดสินทรัพย์ <i>${n('assetClass')}</i>`,
    'ประมวลผลในเครื่องนี้ ไม่ส่งข้อมูลออกไปไหนจนกว่าจะกดส่งขึ้นชีต',
  ];
  const log = el.querySelector('.blog');
  const timers = lines.map((t, i) => setTimeout(() => { const d = document.createElement('div'); d.innerHTML = t; log.appendChild(d); }, 250 + i * 330));
  timers.push(setTimeout(() => el.classList.add('sync'), 950));
  let done = false;
  const close = () => {
    if (done) return; done = true;
    timers.forEach(clearTimeout);
    el.classList.add('out');
    setTimeout(() => el.remove(), 750);
    removeEventListener('keydown', close, true);
    decodeText(document.querySelector('.brand h1 b'));
  };
  el.addEventListener('click', close);
  addEventListener('keydown', close, true);
  timers.push(setTimeout(close, 1900));
}

/* ---------- ข้อความถอดรหัส · ใช้กับข้อความละติน/ตัวเลขเท่านั้น
   (สระและวรรณยุกต์ไทยสุ่มสลับแล้วอ่านไม่ออก) ---------- */
const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%/<>';
function decodeText(el, ms = 650){
  if (!el || !motionOk()) return;
  const nodes = [];
  const walk = n => n.nodeType === 3 ? nodes.push([n, n.textContent]) : n.childNodes.forEach(walk);
  walk(el);
  const t0 = performance.now();
  const step = now => {
    const p = Math.min(1, (now - t0) / ms);
    for (const [n, s] of nodes){
      const keep = Math.floor(s.length * p);
      n.textContent = s.slice(0, keep) + s.slice(keep).replace(/[A-Za-z0-9]/g, () => GLYPHS[(Math.random() * GLYPHS.length) | 0]);
    }
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------- ออสซิลโลสโคปสามเฟส ----------
   ไฟล์ที่ยังไม่โหลดเป็นเส้นแบนจาง ไฟล์ที่โหลดแล้วเป็นคลื่นเต็ม
   ครบสามไฟล์ เฟสค่อย ๆ เลื่อนมาทับกันเป็นคลื่นเดียว = พร้อมรวม */
const scope = {cv:null, ctx:null, lbl:null, amp:[0,0,0], ph:[0, 2.094, 4.189], vis:true, last:0};
function scopeInit(){
  const core = $('#mergeCore'); if (!core) return;
  const box = document.createElement('div');
  box.className = 'scope'; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<canvas></canvas><span class="slbl"></span>';
  const sub = core.querySelector('p.sub');
  sub ? sub.after(box) : core.prepend(box);
  scope.cv = box.querySelector('canvas'); scope.lbl = box.querySelector('.slbl');
  scope.ctx = scope.cv.getContext('2d');
  if (!scope.ctx){ box.remove(); return; }
  new IntersectionObserver(es => { scope.vis = es[0].isIntersecting; }).observe(box);
  requestAnimationFrame(scopeFrame);
}
function scopeFrame(now){
  requestAnimationFrame(scopeFrame);
  if (!scope.vis || document.hidden) return;
  const loaded = PHASE_PORTS.map(s => !!document.querySelector(s + '.loaded'));
  const n = loaded.filter(Boolean).length, ready = n === 3;
  scope.lbl.textContent = ready ? 'ซิงก์ครบ 3/3 · พร้อมรวม' : `ไฟล์เข้าแล้ว ${n}/3`;
  const cv = scope.cv, dpr = Math.min(2, devicePixelRatio || 1);
  const w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== (w * dpr | 0)){ cv.width = w * dpr; cv.height = h * dpr; }
  const g = scope.ctx; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const moving = motionOk(), t = moving ? now / 1000 : 0;
  const dt = Math.min(.5, (now - scope.last) / 1000 || 0); scope.last = now;
  const k = moving ? 1 - Math.exp(-dt * 5) : 1, kp = moving ? 1 - Math.exp(-dt * 2.6) : 1;   // ซิงก์เสร็จใน ~1.5 วิ ไม่ขึ้นกับ fps
  for (let i = 0; i < 3; i++){
    scope.amp[i] += ((loaded[i] ? 1 : .06) - scope.amp[i]) * k;
    const target = ready ? 0 : i * 2.094;
    scope.ph[i] += (target - scope.ph[i]) * kp;
  }
  g.lineWidth = 1.6; g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++){
    g.strokeStyle = hud.pal.p[i]; g.globalAlpha = .35 + scope.amp[i] * .6;
    g.shadowColor = hud.pal.p[i]; g.shadowBlur = 8 * scope.amp[i];
    g.beginPath();
    for (let x = 0; x <= w; x += 3){
      const y = h / 2 + Math.sin(x / w * Math.PI * 4 - t * 3 + scope.ph[i]) * (h * .36) * scope.amp[i];
      x ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
  g.shadowBlur = 0; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

/* ---------- Data Fusion ----------
   ตอนรวมเสร็จ: อนุภาคสามสีไหลจากการ์ดไฟล์เข้าแกนรวม แกนสว่างวาบ แล้วแดชบอร์ดพับขึ้น */
function hudFusion(){
  if (!motionOk()) return;
  const core = $('#mergeCore'), cr = core.getBoundingClientRect();
  const tx = cr.left + cr.width / 2, ty = cr.top + cr.height * .42;
  const cv = document.createElement('canvas'); cv.id = 'fusion';
  const g = cv.getContext('2d'); if (!g) return;
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  document.body.appendChild(cv);
  const parts = [];
  PHASE_PORTS.forEach((s, i) => {
    const r = document.querySelector(s).getBoundingClientRect();
    for (let j = 0; j < 46; j++){
      const sx = r.left + r.width * (.55 + Math.random() * .45), sy = r.top + Math.random() * r.height;
      parts.push({sx, sy, cx: (sx + tx) / 2 + (Math.random() - .5) * 120, cy: Math.min(sy, ty) - 40 - Math.random() * 90,
                  c: i, d: j * 9 + i * 60 + Math.random() * 80, s: 1.2 + Math.random() * 2});
    }
  });
  const t0 = performance.now(), dur = 620;
  let flashed = false;
  const frame = now => {
    const el = now - t0;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    g.globalCompositeOperation = 'lighter';
    let alive = 0;
    for (const p of parts){
      const q = (el - p.d) / dur;
      if (q < 0){ alive++; continue; }
      if (q > 1) continue;
      alive++;
      const e = q * q * (3 - 2 * q), u = 1 - e;
      for (let k = 0; k < 4; k++){                       // หางอนุภาค
        const ee = Math.max(0, e - k * .035), uu = 1 - ee;
        const x = uu * uu * p.sx + 2 * uu * ee * p.cx + ee * ee * tx;
        const y = uu * uu * p.sy + 2 * uu * ee * p.cy + ee * ee * ty;
        g.globalAlpha = (1 - k / 4) * (u * .7 + .3);
        g.fillStyle = hud.pal.p[p.c];
        g.beginPath(); g.arc(x, y, p.s * (1 - k * .18), 0, 7); g.fill();
      }
    }
    // วงพลังงานที่แกนรวม ขยายตามจำนวนอนุภาคที่มาถึง
    const arrived = parts.filter(p => el - p.d > dur).length / parts.length;
    if (arrived > 0){
      g.globalAlpha = .55 * (1 - Math.max(0, arrived - .85) / .15);
      g.strokeStyle = hud.pal.text; g.lineWidth = 2;
      g.beginPath(); g.arc(tx, ty, 6 + arrived * 34, 0, 7); g.stroke();
    }
    if (arrived > .9 && !flashed){
      flashed = true;
      core.classList.remove('fuse'); void core.offsetWidth; core.classList.add('fuse');
      setTimeout(() => core.classList.remove('fuse'), 950);
    }
    g.globalAlpha = 1;
    if (alive) requestAnimationFrame(frame); else cv.remove();
  };
  requestAnimationFrame(frame);
}

/* ---------- ปุ่มแม่เหล็กและคลื่นตอนกด ---------- */
const MAG_SEL = '.btn-p,.btn-cloud,#run,.kbdbtn,.btn-portal';
let magEl = null;
function magMove(e){
  if (!motionOk()) return;
  const b = e.target.closest && e.target.closest(MAG_SEL);
  if (magEl && magEl !== b){ magEl.style.removeProperty('--mx'); magEl.style.removeProperty('--my'); magEl = null; }
  if (!b || b.disabled) return;
  magEl = b; b.classList.add('mag');
  const r = b.getBoundingClientRect();
  b.style.setProperty('--mx', ((e.clientX - r.left - r.width / 2) / r.width * 8).toFixed(1) + 'px');
  b.style.setProperty('--my', ((e.clientY - r.top - r.height / 2) / r.height * 6).toFixed(1) + 'px');
}
function rippleAt(e){
  if (!motionOk() || !e.clientX) return;
  const b = e.target.closest && e.target.closest('.btn,.tab,.iconbtn,.kbdbtn,.btn-cloud');
  if (!b || b.disabled) return;
  if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
  b.style.overflow = 'hidden';
  const r = b.getBoundingClientRect(), s = document.createElement('span');
  s.className = 'ripple';
  s.style.left = (e.clientX - r.left) + 'px'; s.style.top = (e.clientY - r.top) + 'px';
  b.appendChild(s);
  setTimeout(() => s.remove(), 650);
}

/* ---------- telemetry · ค่าจริงทั้งหมด ไม่มีตัวเลขประดิษฐ์ ---------- */
function telemetryInit(){
  const foot = document.querySelector('.page > footer'); if (!foot) return;
  const t = document.createElement('div');
  t.className = 'telemetry'; t.setAttribute('aria-live', 'off');
  t.innerHTML = '<span><i class="led" id="tmLed"></i><b id="tmClock">--:--:--</b></span>'
    + '<span>ไฟล์ <b id="tmFiles">0/3</b></span><span>แถว <b id="tmRows">0</b></span>'
    + '<span>รวมล่าสุด <b id="tmMerge">—</b></span><span>เอฟเฟกต์ <b id="tmFx">—</b></span>';
  foot.prepend(t);
  const tick = () => {
    const d = new Date(), p = v => String(v).padStart(2, '0');
    t.querySelector('#tmClock').textContent = `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    const n = PHASE_PORTS.filter(s => document.querySelector(s + '.loaded')).length;
    t.querySelector('#tmFiles').textContent = n + '/3';
    t.querySelector('#tmRows').textContent = fmtInt(merged.length);
    t.querySelector('#tmMerge').textContent = hud.mergeSecs == null ? '—' : hud.mergeSecs.toFixed(2) + ' วิ';
    t.querySelector('#tmFx').textContent = motionOk() ? 'เปิด' : 'ปิด';
    t.querySelector('#tmLed').classList.toggle('on', n === 3 || merged.length > 0);
  };
  tick();
  if (!HUD_HEADLESS) setInterval(tick, 1000);           // เทสใน jsdom: ตัวจับเวลาค้างทำให้ process ไม่จบ
}

/* จับเวลารวมข้อมูลจริงจากปุ่มรวม · วัดตั้งแต่กดจนแดชบอร์ดพร้อม */
let hudT0 = 0;
function hudMerged(){
  if (hudT0) hud.mergeSecs = (performance.now() - hudT0) / 1000;
  hudFusion();
}

function hudInit(){
  hudPalette();
  netInit();
  scopeInit();
  telemetryInit();
  addEventListener('mousemove', magMove, {passive:true});
  document.addEventListener('pointerdown', rippleAt);
  $('#run').addEventListener('click', () => { hudT0 = performance.now(); }, true);
  hudBoot();
}
hudInit();
