/* ---------- command palette (Ctrl+K) และหน้าต่างคีย์ลัด (?) ----------
   คำสั่งทุกตัวเรียกปุ่มหรือฟังก์ชันที่มีอยู่แล้ว ไม่มีตรรกะใหม่ของตัวเอง */
const hasData = () => merged.length > 0;
const press = sel => () => { const b = $(sel); if (b && !b.disabled) b.click(); };

const CMDS = [
  ['นำทาง','◎','แดชบอร์ด','ภาพรวม KPI และกราฟ','dashboard home ภาพรวม', hasData, () => goTab('dash'), '1'],
  ['นำทาง','▦','ตารางข้อมูล','ดูและกรองทุกแถว','table data rows', hasData, () => goTab('table'), '2'],
  ['นำทาง','∑','สรุปตามกลุ่ม','Pivot ตามสถานะ คลาส ศูนย์ต้นทุน','pivot group summary', hasData, () => goTab('pivot'), '3'],
  ['นำทาง','!','คุณภาพข้อมูล','รายการที่จับคู่ไม่ครบ','quality issue qa ปัญหา', hasData, () => goTab('qa'), '4'],
  ['นำทาง','⚙','ตั้งค่า Google Sheet','URL รหัสลับ ชื่อผู้นำเข้า','settings config sheet', hasData, () => goTab('sheet'), '5'],

  ['ข้อมูล','⇪','นำเข้าไฟล์','เลือก HUB1 HUB2 HR','import upload file open', null, press('#dz')],
  ['ข้อมูล','⚡','รวมข้อมูล','ต่อ HUB2 และ HR เข้ากับ HUB1','merge run join', () => !$('#run').disabled, press('#run')],
  ['ข้อมูล','⌕','ค้นหาในตาราง','โฟกัสช่องค้นหา','search find filter', hasData, () => { goTab('table'); $('#q').focus(); }, '/'],
  ['ข้อมูล','✕','ล้างตัวกรองทั้งหมด','กลับไปแสดงทุกแถว','clear filter reset', hasData, () => {
    $('#q').value = ''; ['#fStatus','#fClass','#fCc','#fYear','#fOwner'].forEach(s => $(s).value = '');
    applyFilter(); toast('ล้างตัวกรองแล้ว', 'ok');
  }],
  ['ข้อมูล','✎','สลับโหมดแก้ไขตาราง','แก้ในตารางเหมือน Excel','edit mode', hasData, () => { goTab('table'); setEditMode(!editMode); }],
  ['ข้อมูล','▥','แสดงทุกคอลัมน์','22 คอลัมน์','columns all', hasData, () => { visible = COLS.map(() => true); buildColMenu(); renderTable(); goTab('table'); }],
  ['ข้อมูล','▤','เฉพาะคอลัมน์หลัก','ซ่อนคอลัมน์รอง','columns key main', hasData, () => {
    const keep = new Set([1,2,3,4,5,9,11,13,19,21]);
    visible = COLS.map((_,i) => keep.has(i)); buildColMenu(); renderTable(); goTab('table');
  }],

  ['ส่งออก','☁','ส่งขึ้น Google Sheet','เขียนทับชีต Data ทั้งแผ่น','send push upload google sheet', hasData, press('#gsRun')],
  ['ส่งออก','⬇','ดาวน์โหลด Excel','ตามตัวกรองปัจจุบัน','excel xlsx download', hasData, press('#dlXlsx')],
  ['ส่งออก','⬇','ดาวน์โหลด CSV','ตามตัวกรองปัจจุบัน','csv download', hasData, press('#dlCsv')],
  ['ส่งออก','⇄','ทดสอบการเชื่อมต่อ','เช็ก URL และรหัสลับกับ Apps Script','test connection ping', null, () => { goTab('sheet'); $('#gsTest').click(); }],

  ['ระบบ','◐','สลับธีมมืด / สว่าง','','theme dark light mode', null, press('#theme')],
  ['ระบบ','✦','เปิด / ปิดเอฟเฟกต์','เคอร์เซอร์ ฉากหลัง และภาพเคลื่อนไหว','effects fx animation cursor', null, () => {
    const c = $('#fxOn'); c.checked = !c.checked; c.dispatchEvent(new Event('change'));
    toast(c.checked ? 'เปิดเอฟเฟกต์แล้ว' : 'ปิดเอฟเฟกต์แล้ว', 'ok');
  }],
  ['ระบบ','∿','เล่นฉากเปิดระบบอีกครั้ง','คลื่นสามเฟสซิงก์เป็นสายเดียว','boot intro replay animation', () => typeof hudBoot === 'function' && motionOk(), () => {
    try { sessionStorage.removeItem('ah_boot'); } catch(e){}
    hudBoot();
  }],
  ['ระบบ','⌨','คีย์ลัดทั้งหมด','','keyboard shortcuts help', null, () => openKeys(), '?'],
  ['ระบบ','↺','ล้างข้อมูล','เริ่มใหม่ ค่าตั้งค่ายังอยู่','reset clear new', null, press('#reset')],
].map(([g,ico,t,s,kw,ok,run,key]) => ({g,ico,t,s,kw,ok,run,key}));

const pal = {list:[], sel:0, back:null};

function hl(text, q){
  if (!q) return esc(text);
  const i = text.toLowerCase().indexOf(q);
  return i < 0 ? esc(text) : esc(text.slice(0,i)) + '<mark>' + esc(text.slice(i, i+q.length)) + '</mark>' + esc(text.slice(i+q.length));
}

function palRender(){
  const q = $('#cmdQ').value.trim().toLowerCase();
  const score = c => {
    if (!q) return 1;
    const t = c.t.toLowerCase();
    if (t.startsWith(q)) return 3;
    if (t.includes(q)) return 2;
    return (c.s + ' ' + c.kw).toLowerCase().includes(q) ? 1 : 0;
  };
  pal.list = CMDS.map(c => [c, score(c)]).filter(x => x[1]).sort((a,b) => b[1]-a[1]).map(x => x[0]);
  pal.sel = Math.min(pal.sel, Math.max(0, pal.list.length - 1));
  let grp = '';
  $('#cmdList').innerHTML = pal.list.length ? pal.list.map((c,i) => {
    const head = !q && c.g !== grp ? `<div class="cmdgrp">${esc(grp = c.g)}</div>` : '';
    const off = c.ok && !c.ok();
    return head + `<button class="cmd ${i===pal.sel?'on':''}" data-i="${i}" role="option" aria-selected="${i===pal.sel}" ${off?'disabled':''}>
      <span class="ci">${c.ico}</span>
      <span class="cl">${hl(c.t, q)}${c.s ? `<small>${off ? 'ต้องรวมข้อมูลก่อน' : esc(c.s)}</small>` : ''}</span>
      ${c.key ? `<kbd>${esc(c.key)}</kbd>` : ''}
    </button>`;
  }).join('') : '<div class="cmdnone">ไม่พบคำสั่งที่ตรงกับ “' + esc(q) + '”</div>';
  $('#cmdList').querySelectorAll('.cmd').forEach(b => {
    b.onclick = () => palRun(+b.dataset.i);
    b.onmousemove = () => { if (pal.sel !== +b.dataset.i){ pal.sel = +b.dataset.i; palMark(); } };
  });
}
function palMark(){
  $('#cmdList').querySelectorAll('.cmd').forEach(b => {
    const on = +b.dataset.i === pal.sel;
    b.classList.toggle('on', on); b.setAttribute('aria-selected', on);
    if (on) b.scrollIntoView({block:'nearest'});
  });
}
function palRun(i){
  const c = pal.list[i];
  if (!c || (c.ok && !c.ok())) return;
  closePal(false);
  setTimeout(c.run, 0);
}
function openPal(){
  closeKeys();
  pal.back = document.activeElement;
  $('#cmdQ').value = ''; pal.sel = 0;
  palRender();
  $('#cmdk').classList.add('on'); $('#cmdk').setAttribute('aria-hidden','false');
  $('#cmdQ').focus();
}
function closePal(restore = true){
  if (!$('#cmdk').classList.contains('on')) return;
  $('#cmdk').classList.remove('on'); $('#cmdk').setAttribute('aria-hidden','true');
  if (restore && pal.back && pal.back.focus) pal.back.focus();
}

const KEYS = [
  [['Ctrl','K'], 'ค้นหาและสั่งงานทุกอย่าง'],
  [['/'], 'ไปที่ช่องค้นหาในตาราง'],
  [['1'],['5'], 'สลับแท็บ 1 ถึง 5'],
  [['?'], 'เปิดหน้าต่างนี้'],
  [['Esc'], 'ปิดหน้าต่างหรือแผงด้านข้าง'],
  [['Enter'], 'โหมดแก้ไข · ลงแถวถัดไป'],
  [['Tab'], 'โหมดแก้ไข · ไปช่องขวา'],
];
function openKeys(){
  closePal(false);
  $('#keyList').innerHTML = KEYS.map(k => {
    const d = k[k.length - 1];
    const keys = k.length === 3 ? `<kbd>${k[0][0]}</kbd>–<kbd>${k[1][0]}</kbd>` : k[0].map(x => `<kbd>${esc(x)}</kbd>`).join('');
    return `<dt>${keys}</dt><dd>${esc(d)}</dd>`;
  }).join('');
  $('#keys').classList.add('on'); $('#keys').setAttribute('aria-hidden','false');
  $('#keysClose').focus();
}
function closeKeys(){ $('#keys').classList.remove('on'); $('#keys').setAttribute('aria-hidden','true'); }

$('#cmdBtn').onclick = openPal;
$('#keysBtn').onclick = openKeys;
$('#keysClose').onclick = closeKeys;
$('#cmdQ').addEventListener('input', () => { pal.sel = 0; palRender(); });
$('#cmdk').addEventListener('mousedown', e => { if (e.target.id === 'cmdk') closePal(); });
$('#keys').addEventListener('mousedown', e => { if (e.target.id === 'keys') closeKeys(); });
$('#cmdQ').addEventListener('keydown', e => {
  const n = pal.list.length;
  if (e.key === 'ArrowDown'){ e.preventDefault(); pal.sel = (pal.sel + 1) % (n || 1); palMark(); }
  else if (e.key === 'ArrowUp'){ e.preventDefault(); pal.sel = (pal.sel - 1 + n) % (n || 1); palMark(); }
  else if (e.key === 'Enter'){ e.preventDefault(); palRun(pal.sel); }
});

// ดักก่อนตัวจัดการคีย์ใน 20-wiring (capture) เพื่อให้ Esc ปิดหน้าต่างของเราก่อน
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'){
    e.preventDefault(); e.stopPropagation();
    $('#cmdk').classList.contains('on') ? closePal() : openPal();
    return;
  }
  if (e.key === 'Escape' && ($('#cmdk').classList.contains('on') || $('#keys').classList.contains('on'))){
    e.stopPropagation(); closePal(); closeKeys(); return;
  }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === '?'){ e.preventDefault(); openKeys(); return; }
  if (/^[1-5]$/.test(e.key) && hasData() && !$('#gsModal').classList.contains('on')){
    const v = ['dash','table','pivot','qa','sheet'][+e.key - 1];
    goTab(v);
  }
}, true);
