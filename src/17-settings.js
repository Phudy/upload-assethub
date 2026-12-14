/* ---------- settings persistence ---------- */
const LS_KEY = 'assethub.settings.v1';
const CFG_FIELDS = [['gsUrl','url'],['gsToken','token'],['gsSheet','sheet'],['gsLink','link'],['gsUser','user'],['gsHub','hub']];
const HUB_URL = 'https://peaasset-hub.vercel.app/';   // ค่าเริ่มต้นของแอปตรวจผล

const RECENT_HOURS = 6;   // เตือนถ้ามีคนนำเข้าไปแล้วภายในกี่ชั่วโมง
let cfgLocked = false;

function saveCfg(){
  const o = {locked: cfgLocked, noCors: $('#gsNoCors').checked, mode: $('#gsMode').value, fx: $('#fxOn').checked};
  CFG_FIELDS.forEach(([id,k]) => o[k] = $('#'+id).value);
  try { localStorage.setItem(LS_KEY, JSON.stringify(o)); return true; }
  catch(e){ return false; }
}
function loadCfg(){
  let o = {};
  try { o = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); }
  catch(e){ o = {}; }
  CFG_FIELDS.forEach(([id,k]) => { if (o[k] != null) $('#'+id).value = o[k]; });
  if (!$('#gsSheet').value) $('#gsSheet').value = GS_CONFIG.sheet || 'Data';
  if (!$('#gsHub').value) $('#gsHub').value = HUB_URL;
  if (!$('#gsUrl').value && GS_CONFIG.url) $('#gsUrl').value = GS_CONFIG.url;
  if (!$('#gsToken').value && GS_CONFIG.token) $('#gsToken').value = GS_CONFIG.token;
  $('#gsNoCors').checked = !!o.noCors;
  if (o.mode) $('#gsMode').value = o.mode;
  if (o.fx !== undefined) $('#fxOn').checked = !!o.fx;
  fx.on = $('#fxOn').checked;
  document.documentElement.classList.toggle('cur-on', fx.on && fxAllowed());
  setLock(!!o.locked, true);
  try {
    localStorage.setItem(LS_KEY+'.probe','1'); localStorage.removeItem(LS_KEY+'.probe');
  } catch(e){
    $('#cfgState').textContent = 'เบราว์เซอร์นี้บันทึกค่าไว้ไม่ได้ · ลองเปิดไฟล์จากโฟลเดอร์โดยตรงหรือผ่าน http';
  }
}
function setLock(v, silent){
  cfgLocked = v;
  $('#cfgPanel').classList.toggle('locked', v);
  $('#lockText').textContent = v ? 'ปลดล็อก' : 'ล็อกค่า';
  $('#shackle').setAttribute('d', v ? 'M8 11V7a4 4 0 0 1 8 0v4' : 'M8 11V7a4 4 0 0 1 7.5-2');
  CFG_FIELDS.forEach(([id]) => $('#'+id).readOnly = v);
  if (!silent){ saveCfg(); toast(v ? 'ล็อกค่าตั้งค่าแล้ว' : 'ปลดล็อกแล้ว แก้ไขได้', 'ok'); }
}
function goTab(name){ $$('.tab').find(t => t.dataset.view === name)?.click(); }
