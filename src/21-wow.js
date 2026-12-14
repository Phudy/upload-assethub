/* ---------- ลูกเล่นภาพเคลื่อนไหว ----------
   โมดูลเสริมทั้งหมด ถ้าลบไฟล์นี้ทิ้งแอปยังทำงานครบ เพราะจุดที่เรียกเช็ก typeof ก่อนเสมอ
   ทุกอย่างเคารพสวิตช์เอฟเฟกต์ (fx.on) และการตั้งค่าลดการเคลื่อนไหวของเครื่อง */
const motionOk = () => fx.on && fxAllowed();

/* แถบไฮไลต์ใต้แท็บ · เลื่อนไปอยู่ใต้แท็บที่เลือก */
function moveInk(){
  const tabs = $('#tabs'), ink = $('#tabInk'), on = tabs.querySelector('.tab.on');
  if (!on || !on.offsetWidth) return;
  tabs.classList.add('inked');
  ink.style.width = on.offsetWidth + 'px';
  ink.style.transform = `translateX(${on.offsetLeft}px)`;
}
window.addEventListener('resize', () => requestAnimationFrame(moveInk));

/* ตัวเลข KPI ไหลจากค่าเดิมไปค่าใหม่ทุกครั้งที่กรอง */
let kpiRaf = 0;
function kpiSnapshot(){ return $$('#kpis .v').map(el => +el.dataset.n || 0); }
function kpiTween(prev){
  cancelAnimationFrame(kpiRaf);
  if (!motionOk()) return;
  const els = $$('#kpis .v');
  const first = !prev || prev.length !== els.length;
  const from = els.map((el,i) => first ? 0 : prev[i]);
  const to = els.map(el => +el.dataset.n || 0);
  if (from.every((v,i) => v === to[i])) return;
  const fmt = (el, n) => el.dataset.f === 'int' ? fmtInt(Math.round(n)) : fmtShort(n);
  const t0 = performance.now(), dur = first ? 1100 : 520;
  const step = now => {
    const p = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(2, -10 * p);             // ease-out expo
    els.forEach((el,i) => { el.textContent = fmt(el, from[i] + (to[i] - from[i]) * (p === 1 ? 1 : e)); });
    if (p < 1) kpiRaf = requestAnimationFrame(step);
  };
  kpiRaf = requestAnimationFrame(step);
}

/* รวมข้อมูลเสร็จ · คลื่นพลังงานจากปุ่ม แล้วแดชบอร์ดเปิดตัว */
function wowMerged(){
  const dash = $('#v-dash');
  requestAnimationFrame(moveInk);
  if (typeof hudMerged === 'function') hudMerged();
  if (!motionOk()) return;
  dash.classList.add('intro');
  setTimeout(() => dash.classList.remove('intro'), 2000);
  const r = $('#run').getBoundingClientRect();
  ['', ' b2'].forEach(c => {
    const b = document.createElement('i');
    b.className = 'burst' + c;
    b.style.left = (r.left + r.width / 2) + 'px';
    b.style.top = (r.top + r.height / 2) + 'px';
    document.body.appendChild(b);
    setTimeout(() => b.remove(), 1200);
  });
}

/* สลับธีมแบบวงกลมกระจายออกจากปุ่ม */
function themeSwap(e, flip){
  if (!document.startViewTransition || !motionOk()) return flip();
  const x = e && e.clientX ? e.clientX : innerWidth - 40;
  const y = e && e.clientY ? e.clientY : 30;
  const de = document.documentElement.style;
  de.setProperty('--tx', x + 'px');
  de.setProperty('--ty', y + 'px');
  de.setProperty('--tr', Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 'px');
  document.startViewTransition(flip);
}

/* ส่งขึ้นชีตสำเร็จ · Sync Shockwave: คลื่นวงแหวน + เส้นสแกน + ตราประทับโฮโลแกรม */
function wowSyncReset(){
  $('#gsModal .mcard').classList.remove('synced');
  $('#mHolo').classList.remove('on');
  $('#mHolo').innerHTML = '';
}
function wowSynced(rows, secs, blind){
  const card = $('#gsModal .mcard');
  wowSyncReset();
  void card.offsetWidth;                            // รีสตาร์ตแอนิเมชันถ้าส่งซ้ำ
  $('#mHolo').innerHTML = `${blind ? 'SENT' : 'SYNCED'} · <b>${fmtInt(rows)}</b> ROWS · <b>${secs.toFixed(1)}s</b>`;
  $('#mHolo').classList.add('on');
  if (typeof decodeText === 'function') decodeText($('#mHolo'), 900);
  if (motionOk()) card.classList.add('synced');
}
