/* ---------- wiring ---------- */
/* ---------- wiring ---------- */
Object.keys(PORT).forEach(k => {
  const el = $(PORT[k]);
  const open = () => { $('#filePicker').value=''; $('#filePicker').click(); };
  el.addEventListener('click', open);
  el.addEventListener('keydown', e => { if (e.key==='Enter'||e.key===' '){ e.preventDefault(); open(); } });
});
$('#filePicker').addEventListener('change', e => accept([...e.target.files]));

const dz = $('#dz'), veil = $('#veil');
dz.addEventListener('click', () => { $('#filePicker').value=''; $('#filePicker').click(); });

let dragDepth = 0;
const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
window.addEventListener('dragenter', e => {
  if (!hasFiles(e)) return;
  e.preventDefault(); dragDepth++; veil.classList.add('on'); dz.classList.add('over');
});
window.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
window.addEventListener('dragleave', e => {
  if (!hasFiles(e)) return;
  dragDepth = Math.max(0, dragDepth-1);
  if (!dragDepth){ veil.classList.remove('on'); dz.classList.remove('over'); }
});
window.addEventListener('drop', e => {
  e.preventDefault();
  dragDepth = 0; veil.classList.remove('on'); dz.classList.remove('over');
  const files = [...(e.dataTransfer?.files || [])];
  if (files.length) accept(files);
});

$('#run').addEventListener('click', async () => {
  $('#run').disabled = true; setPb(.15);
  document.documentElement.classList.add('busy');
  log('กำลังรวมข้อมูล …');
  await yieldUI();
  try{
    const t0 = performance.now();
    report = merge(); merged = report.rows; view = merged;
    sortCol = -1;
    setPb(.7); await yieldUI();

    $('#pGroup').innerHTML = PIVOTS.map(([i,l]) => `<option value="${i}">แยกตาม${l}</option>`).join('');
    buildFilters(); buildColMenu();
    $('#ws').classList.add('on'); $('#exportbar').classList.add('on');
    applyFilter(); renderQA();
    $('#st2').classList.add('done'); $('#st3').classList.add('on');
    setPb(1);
    log('');
    toast(`รวมข้อมูลเสร็จ ${fmtInt(merged.length)} แถว ใน ${((performance.now()-t0)/1000).toFixed(1)} วินาที`, 'ok');
    if (typeof wowMerged === 'function') wowMerged();
    $('#ws').scrollIntoView({behavior:'smooth', block:'start'});
  }catch(e){
    log('รวมข้อมูลไม่สำเร็จ: ' + e.message, true);
    toast('รวมข้อมูลไม่สำเร็จ: ' + e.message, 'err');
    setPb(0);
  }
  document.documentElement.classList.remove('busy');
  $('#run').disabled = false;
});

function syncCounts(){
  $('#tabCount').textContent = fmtInt(view.length);
  let sb = 0; for (const r of view) sb += r[11];
  $('#ebSum').innerHTML = `จะส่งออก <b>${fmtInt(view.length)}</b> แถว · มูลค่าตามบัญชีรวม <b>${fmtMoney(sb)}</b> บาท`;
}

$$('.tab').forEach(t => t.onclick = () => {
  $$('.tab').forEach(x => x.classList.remove('on'));
  $$('.view').forEach(x => x.classList.remove('on'));
  t.classList.add('on');
  $('#v-' + t.dataset.view).classList.add('on');
  $('#exportbar').classList.toggle('on', !['pivot','sheet'].includes(t.dataset.view));
  if (t.dataset.view === 'table') paint();
  if (typeof moveInk === 'function') moveInk();
});

let tmr, cfgTmr;
$('#q').addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(applyFilter, 200); });
['#fStatus','#fClass','#fCc','#fYear','#fOwner'].forEach(s => $(s).addEventListener('change', applyFilter));
$('#pGroup').addEventListener('change', renderPivot);
$('#pSort').addEventListener('change', renderPivot);

$('#colBtn').onclick = e => { e.stopPropagation(); $('#colMenu').classList.toggle('on'); };
document.addEventListener('click', e => { if (!e.target.closest('.pop')) $('#colMenu').classList.remove('on'); });

$('#dlXlsx').onclick = exportXlsx;
$('#dlCsv').onclick = () => { dl(csvOf(COLS, view), `Asset-Hub-Data-${stamp()}.csv`); toast('ดาวน์โหลด CSV แล้ว','ok'); };
$('#pCsv').onclick = () => { const [h,r] = pivotOut(); dl(csvOf(h,r), `Asset-Hub-สรุปกลุ่ม-${stamp()}.csv`); toast('ดาวน์โหลดสรุปแล้ว','ok'); };
$('#pXlsx').onclick = () => {
  const [h,r] = pivotOut();
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheetOf(h, r, [2,3,4]), 'สรุป');
  XLSX.writeFile(wb, `Asset-Hub-สรุปกลุ่ม-${stamp()}.xlsx`);
  toast('ดาวน์โหลดสรุปแล้ว','ok');
};

initDatePicker();
initFx();
loadCfg();
readCfgFromHash();
setTimeout(fetchLast, 400);
CFG_FIELDS.forEach(([id]) => $('#'+id).addEventListener('input', () => { clearTimeout(cfgTmr); cfgTmr = setTimeout(saveCfg, 350); }));
$('#gsNoCors').addEventListener('change', saveCfg);
$('#gsMode').addEventListener('change', saveCfg);
$('#fxOn').addEventListener('change', () => {
  fx.on = $('#fxOn').checked;
  document.documentElement.classList.toggle('cur-on', fx.on && fxAllowed());
  if (!fx.on) fxReset();
  saveCfg();
});
$('#lockBtn').onclick = () => setLock(!cfgLocked);
$('#peek').onclick = () => {
  const hidden = $('#gsToken').classList.toggle('masked');
  $('#peek').textContent = hidden ? 'ดู' : 'ซ่อน';
};
function cfgCode(){
  const o = {}; CFG_FIELDS.forEach(([id,k]) => o[k] = $('#'+id).value);
  o.noCors = $('#gsNoCors').checked; o.mode = $('#gsMode').value;
  return 'AH1:' + btoa(unescape(encodeURIComponent(JSON.stringify(o))));
}
function applyCfgCode(code){
  const o = JSON.parse(decodeURIComponent(escape(atob(String(code).trim().replace(/^AH1:/,'')))));
  setLock(false, true);
  CFG_FIELDS.forEach(([id,k]) => { if (o[k] != null) $('#'+id).value = o[k]; });
  $('#gsNoCors').checked = !!o.noCors;
  if (o.mode) $('#gsMode').value = o.mode;
  saveCfg();
}
function readCfgFromHash(){
  const m = /[#&]cfg=([^&]+)/.exec(location.hash || '');
  if (!m) return;
  try{
    applyCfgCode(decodeURIComponent(m[1]));
    history.replaceState(null, '', location.pathname + location.search);
    toast('รับค่าตั้งค่าจากลิงก์แล้ว พร้อมส่งขึ้น Google Sheet', 'ok');
  }catch(e){ toast('ลิงก์ตั้งค่าไม่ถูกต้อง', 'err'); }
}
$('#cfgLinkBtn').onclick = async () => {
  if (!$('#gsUrl').value.trim()){ toast('ยังไม่ได้กรอก Web App URL', 'err'); return; }
  const link = location.origin + location.pathname + location.search + '#cfg=' + encodeURIComponent(cfgCode());
  try { await navigator.clipboard.writeText(link); toast('คัดลอกลิงก์แล้ว ส่งให้เพื่อนเปิดครั้งเดียวก็ตั้งค่าเสร็จ', 'ok'); }
  catch(e){ prompt('คัดลอกลิงก์นี้ส่งให้เพื่อน', link); }
};
$('#cfgCopy').onclick = async () => {
  const code = cfgCode();
  try { await navigator.clipboard.writeText(code); toast('คัดลอกรหัสตั้งค่าแล้ว นำไปวางในเบราว์เซอร์อื่นได้', 'ok'); }
  catch(e){ prompt('คัดลอกข้อความนี้ไปวางในเบราว์เซอร์อื่น', code); }
};
$('#cfgPaste').onclick = () => {
  const code = prompt('วางรหัสตั้งค่าที่คัดลอกมา');
  if (!code) return;
  try{ applyCfgCode(code); $('#cfgLog').textContent = ''; toast('นำค่าตั้งค่าเข้ามาแล้ว', 'ok'); }
  catch(e){ toast('รหัสตั้งค่าไม่ถูกต้อง', 'err'); }
};
$('#cfgClear').onclick = () => {
  if (!confirm('ล้างค่า URL รหัสลับ และชื่อชีตที่บันทึกไว้ทั้งหมด?')) return;
  setLock(false, true);
  CFG_FIELDS.forEach(([id]) => $('#'+id).value = '');
  $('#gsSheet').value = 'Data'; $('#gsNoCors').checked = false;
  try { localStorage.removeItem(LS_KEY); } catch(e){}
  $('#cfgLog').textContent = ''; toast('ล้างค่าที่บันทึกแล้ว', 'ok');
};
$('#gsRun').onclick = pushToSheet;
$('#gsTest').onclick = gsTest;
$('#mClose').onclick = closeModal;
$('#mDone').onclick = closeModal;
$('#mCancel').onclick = () => { gsAbort = true; $('#mCancel').disabled = true; gsLog('ขอยกเลิก จะหยุดหลังก้อนปัจจุบันส่งเสร็จ', 'err'); };
// ตอน build ไฟล์เดียว โค้ด Apps Script จะถูกฝังไว้ในบล็อก #gsCode แล้ว
// ตอนรัน dev แบบแยกไฟล์ บล็อกนั้นว่าง จึงดึงจาก apps-script/Code.gs แทน (ต้องเสิร์ฟผ่าน http)
(function loadGsCode(){
  const embedded = $('#gsCode').textContent.trim();
  if (embedded){ $('#codeBox').textContent = embedded; return; }
  fetch('apps-script/Code.gs')
    .then(r => r.ok ? r.text() : Promise.reject(r.status))
    .then(t => { $('#codeBox').textContent = t.trim(); })
    .catch(() => { $('#codeBox').textContent = 'โหมด dev · เปิดไฟล์ apps-script/Code.gs โดยตรง หรือรัน node tools/build.mjs'; });
})();
$('#copyCode').onclick = async () => {
  try { await navigator.clipboard.writeText($('#codeBox').textContent); toast('คัดลอกโค้ดแล้ว','ok'); }
  catch(e){
    const r = document.createRange(); r.selectNode($('#codeBox'));
    getSelection().removeAllRanges(); getSelection().addRange(r);
    toast('กด Ctrl+C เพื่อคัดลอก');
  }
};

$('#edExit').onclick = () => setEditMode(false);
$('#edCancel').onclick = () => { if (confirm('ทิ้งการแก้ไขที่ยังไม่บันทึกทั้งหมด?')){ pending.clear(); updateEditBar(); redrawTables(); toast('ยกเลิกการแก้ไขแล้ว'); } };
$('#edSave').onclick = () => {
  const n = applyPending();
  recomputeReport();
  updateEditBar();
  buildFilters(); applyFilter(); renderQA();
  if (editMode) redrawTables();
  toast(`บันทึก ${fmtInt(n)} ช่องแล้ว · ตารางหลักและรายการปัญหาอัปเดตตามแล้ว`, 'ok');
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-edit="main"]');
  if (b) setEditMode(!editMode);
});

$('#dClose').onclick = closeDrawer;
$('#scrim').onclick = closeDrawer;
function flipTheme(){
  const cur = document.documentElement.dataset.theme;
  document.documentElement.dataset.theme = cur === 'dark' ? 'light' : 'dark';
  if (merged.length) renderDash();
}
// themeSwap ใน 21-wow.js ทำวงกลมกระจายจากปุ่ม · ถ้าไม่มีก็สลับเฉย ๆ
$('#theme').onclick = e => typeof themeSwap === 'function' ? themeSwap(e, flipTheme) : flipTheme();
const doReset = () => {
  if (merged.length && !confirm('ล้างไฟล์และผลลัพธ์ทั้งหมด?')) return;
  editMode = false; pending.clear(); updateEditBar();
  store.hub1 = store.hub2 = store.hr = null;
  merged = []; view = []; report = null;
  ['hub1','hub2','hr'].forEach(k => setPort(k, null, 0));
  $('#ws').classList.remove('on'); $('#exportbar').classList.remove('on');
  $('#st1').classList.remove('done'); $('#st2').className = 'step'; $('#st3').className = 'step';
  $('#st1').classList.add('on');
  setPb(0); log('');
  window.scrollTo({top:0, behavior:'smooth'});
  toast('ล้างข้อมูลแล้ว · ค่าตั้งค่า Google Sheet ยังอยู่ครบ', 'ok');
};
$('#reset').onclick = doReset;
$('#resetTxt').onclick = doReset;

document.addEventListener('keydown', e => {
  if (e.key === 'Escape'){ if ($('#gsModal').classList.contains('on')) closeModal(); else closeDrawer(); }
  if (e.key === '/' && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)){
    e.preventDefault();
    $$('.tab').find(t => t.dataset.view === 'table').click();
    $('#q').focus();
  }
});
