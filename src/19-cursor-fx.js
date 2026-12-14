/* ---------- cursor effects ---------- */
const fx = {on:true, x:0, y:0, queued:false, glowEl:null, vt:null,
            gx:0, gy:0, vx:0, vy:0, orbRaf:0, orbReady:false};
const fxAllowed = () => {
  try {
    return !matchMedia('(hover: none)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch(e){ return true; }
};
const GLOW_SEL = '.panel,.card,.kpi,.issue,.mcard,.port,.dzhero';
const TILT_SEL = /\b(card|kpi|port)\b/;
const TILT = 5;

function fxReset(){
  if (fx.glowEl){ fx.glowEl.classList.remove('fx-on'); fx.glowEl = null; }
  if (fx.vt){ fx.vt.classList.remove('fx-cross'); fx.vt = null; }
  $('#cellchip').classList.remove('on');
  $('#cursorglow').classList.remove('on');
  if (fx.orbRaf){ cancelAnimationFrame(fx.orbRaf); fx.orbRaf = 0; }
}

/** วงแสงตามเมาส์ แบบสปริงหน่วงเล็กน้อยให้มีแรงเฉื่อย */
function orbLoop(){
  const el = $('#cursorglow');
  const ax = (fx.x - fx.gx) * 0.14;
  const ay = (fx.y - fx.gy) * 0.14;
  fx.vx = (fx.vx + ax) * 0.74;
  fx.vy = (fx.vy + ay) * 0.74;
  fx.gx += fx.vx; fx.gy += fx.vy;
  el.style.transform = `translate3d(${fx.gx.toFixed(1)}px,${fx.gy.toFixed(1)}px,0)`;
  const still = Math.abs(fx.x - fx.gx) < 0.3 && Math.abs(fx.vx) < 0.3
             && Math.abs(fx.y - fx.gy) < 0.3 && Math.abs(fx.vy) < 0.3;
  fx.orbRaf = still ? 0 : requestAnimationFrame(orbLoop);
}
function orbKick(){
  const el = $('#cursorglow');
  if (!fx.orbReady){ fx.gx = fx.x; fx.gy = fx.y; fx.orbReady = true; }
  if (!el.classList.contains('on')) el.classList.add('on');
  if (!fx.orbRaf) fx.orbRaf = requestAnimationFrame(orbLoop);
}

/** ใส่เส้นเล็งให้ตารางถ้ายังไม่มี */
function ensureXhair(vt){
  let x = vt.querySelector(':scope > .xhair');
  if (!x){
    x = document.createElement('div');
    x.className = 'xhair';
    x.innerHTML = '<i class="xh"></i><i class="xv"></i>';
    vt.insertBefore(x, vt.firstChild);
  }
  return x;
}

function fxFrame(){
  fx.queued = false;
  const el = document.elementFromPoint(fx.x, fx.y);
  if (!el) return;

  // สปอตไลต์บนการ์ด
  const g = el.closest(GLOW_SEL);
  if (g !== fx.glowEl){
    if (fx.glowEl){ fx.glowEl.classList.remove('fx-on'); fx.glowEl.style.removeProperty('--rx'); fx.glowEl.style.removeProperty('--ry'); }
    fx.glowEl = g;
    if (g) g.classList.add('fx-on');
  }
  if (g){
    const r = g.getBoundingClientRect();
    g.style.setProperty('--gx', (fx.x - r.left) + 'px');
    g.style.setProperty('--gy', (fx.y - r.top) + 'px');
    // เอียงแบบ 3D เฉพาะการ์ดเล็ก ๆ · มุมสูงสุด TILT องศา
    if (TILT_SEL.test(g.className)){
      const nx = (fx.x - r.left) / r.width - .5, ny = (fx.y - r.top) / r.height - .5;
      g.style.setProperty('--ry', (nx * TILT).toFixed(2) + 'deg');
      g.style.setProperty('--rx', (-ny * TILT).toFixed(2) + 'deg');
    }
  }

  // เส้นเล็งในตาราง
  const vt = el.closest('.vt');
  if (vt !== fx.vt){
    if (fx.vt) fx.vt.classList.remove('fx-cross');
    fx.vt = vt;
    if (vt) vt.classList.add('fx-cross');
  }
  if (vt){
    const x = ensureXhair(vt);
    const r = vt.getBoundingClientRect();
    const px = fx.x - r.left + vt.scrollLeft;
    const py = fx.y - r.top + vt.scrollTop;
    const h = x.querySelector('.xh'), v = x.querySelector('.xv');
    h.style.width = vt.scrollWidth + 'px';
    h.style.transform = `translateY(${py}px)`;
    v.style.height = vt.scrollHeight + 'px';
    v.style.transform = `translateX(${px}px)`;
  }

  // ป้ายพิกัดเซลล์ เฉพาะโหมดแก้ไข
  const chip = $('#cellchip');
  const cell = editMode ? el.closest('.c[data-c]') : null;
  const rowEl = cell ? cell.closest('.vrow') : null;
  if (cell && rowEl){
    const j = +cell.dataset.c;
    const locked = DERIVED.has(j);
    chip.innerHTML = `<b>${esc(COLS[j].trim())}</b><em>แถว ${fmtInt(+rowEl.dataset.i + 1)}</em>`
      + (locked ? '<span class="lk">🔒 เติมอัตโนมัติ</span>' : '<span class="ed">แก้ไขได้</span>');
    chip.style.left = fx.x + 'px';
    chip.style.top = fx.y + 'px';
    chip.classList.add('on');
  } else chip.classList.remove('on');
}

function fxMove(e){
  if (!fx.on) return;
  fx.x = e.clientX; fx.y = e.clientY;
  orbKick();
  if (!fx.queued){ fx.queued = true; requestAnimationFrame(fxFrame); }
}

/** ประกายไฟฟ้าตอนคลิกปุ่มหลัก */
function spark(x, y){
  if (!fx.on) return;
  if (typeof Element === 'undefined' || !Element.prototype.animate) return;   // เบราว์เซอร์เก่าที่ไม่มี Web Animations
  const cs = getComputedStyle(document.documentElement);
  const colors = ['--brand','--cyan','--amber','--ok'].map(v => cs.getPropertyValue(v).trim());
  for (let i=0;i<16;i++){
    const s = document.createElement('i');
    s.className = 'spark';
    s.style.left = x + 'px';
    s.style.top = y + 'px';
    s.style.background = colors[i % colors.length];
    document.body.appendChild(s);
    const a = (i / 16) * Math.PI * 2 + Math.random() * 0.4;
    const d = 26 + Math.random() * 46;
    s.animate(
      [ {transform:'translate(-50%,-50%) scale(1)', opacity:1},
        {transform:`translate(${Math.cos(a)*d - 50}%, ${Math.sin(a)*d - 50}%) scale(0)`, opacity:0} ],
      {duration: 480 + Math.random()*260, easing:'cubic-bezier(.2,.8,.3,1)'}
    ).onfinish = () => s.remove();
  }
}

function initFx(){
  if (!fxAllowed()){ fx.on = false; $('#fxOn').checked = false; return; }
  document.documentElement.classList.add('cur-on');
  window.addEventListener('mousemove', fxMove, {passive:true});
  document.addEventListener('mouseleave', () => $('#cursorglow').classList.remove('on'));
  document.addEventListener('mouseenter', () => { if (fx.on) $('#cursorglow').classList.add('on'); });
  window.addEventListener('scroll', () => { if (fx.on && !fx.queued){ fx.queued = true; requestAnimationFrame(fxFrame); } }, {passive:true, capture:true});
  document.addEventListener('click', e => {
    const b = e.target.closest('.btn-cloud,.btn-portal');
    if (b) spark(e.clientX, e.clientY);
  });
}
