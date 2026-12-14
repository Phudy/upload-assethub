/* ---------- inline editing ---------- */
const DERIVED = new Set([2,13,14,15,17,19,21]);   // เติมอัตโนมัติ แก้มือไม่ได้
const INTCOL  = new Set([3,4,12]);                // ตัวเลขจำนวนเต็ม
let editMode = false;
const pending = new Map();                        // row -> Map(col -> ข้อความที่พิมพ์)

function baseText(row, col){
  const v = row[col];
  if (NUM.has(col)) return typeof v === 'number' ? fmtMoney(v) : '';
  return String(v ?? '');
}
function cellText(row, col){
  const m = pending.get(row);
  return (m && m.has(col)) ? m.get(col) : baseText(row, col);
}
const cellDirty = (row, col) => { const m = pending.get(row); return !!(m && m.has(col)); };
function stageEdit(row, col, txt){
  let m = pending.get(row);
  if (txt === baseText(row, col)){
    if (m){ m.delete(col); if (!m.size) pending.delete(row); }
  } else {
    if (!m){ m = new Map(); pending.set(row, m); }
    m.set(col, txt);
  }
  updateEditBar();
}
function pendingCount(){ let n = 0; for (const m of pending.values()) n += m.size; return n; }

/** เติมคอลัมน์ที่ผูกกันใหม่หลังแก้ค่าต้นทาง */
function rederive(row, cols){
  const {costCenter, status, assetClass} = MASTERS;
  const c = new Set(cols);
  if (c.has(1)) row[2] = costCenter[row[1]] || '';
  if (c.has(12)){
    const hr = (row[12] !== '' && store.hr) ? store.hr.get(String(row[12])) : null;
    row[13] = hr ? hr[0] : ''; row[14] = hr ? hr[1] : ''; row[15] = hr ? hr[2] : '';
  }
  if (c.has(3) || c.has(4)){
    row[17] = `${row[3]}-${row[4]}`;
    const h2 = store.hub2 ? store.hub2.get(row[17]) : null;
    row[18] = h2 ? h2[0] : ''; row[20] = h2 ? h2[1] : '';
  }
  row[19] = status[row[18]] || '';
  row[21] = assetClass[row[20]] || '';
}
function applyPending(){
  let n = 0;
  for (const [row, m] of pending){
    const cols = [];
    for (const [col, txt] of m){
      const t = String(txt).trim();
      if (NUM.has(col)) row[col] = toNum(t);
      else if (INTCOL.has(col)) row[col] = t === '' ? '' : (isNaN(Number(t)) ? t : Number(t));
      else row[col] = t;
      cols.push(col); n++;
    }
    rederive(row, cols);
  }
  pending.clear();
  return n;
}

/** สร้างรายการปัญหาใหม่จากข้อมูลปัจจุบัน ใช้ทั้งหลังรวมข้อมูลและหลังบันทึกการแก้ไข */
function recomputeReport(){
  const {costCenter} = MASTERS;
  const ccSet = new Set(), hrSet = new Set();
  const noHub2 = [], badHr = [], badCc = [], noOwner = [], zeroBook = [];
  let sumA = 0, sumD = 0, sumB = 0;
  for (const row of merged){
    sumA += row[9]; sumD += row[10]; sumB += row[11];
    if (!row[18] && !row[20]) noHub2.push(row);
    const pers = row[12] === '' ? '' : String(row[12]);
    if (pers && !row[13]){ hrSet.add(pers); badHr.push(row); }
    if (!pers) noOwner.push(row);
    if (row[1] && !(row[1] in costCenter)){ ccSet.add(row[1]); badCc.push(row); }
    if (row[9] > 0 && row[11] === 0) zeroBook.push(row);
  }
  report = {rows: merged, noHub2, badHr, badCc, noOwner, zeroBook,
            ccCodes:[...ccSet], hrCodes:[...hrSet], sumA, sumD, sumB};
}

function updateEditBar(){
  const n = pendingCount();
  $('#edCount').textContent = fmtInt(n);
  $('#editbar').classList.toggle('on', editMode);
  $('#edSave').disabled = n === 0;
  $('#edCancel').disabled = n === 0;
  $('#exportbar').classList.toggle('hidden', editMode);
  $$('[data-edit]').forEach(b => b.textContent = editMode ? 'ปิดโหมดแก้ไข' : 'แก้ไขตาราง');
}
function setEditMode(v){
  if (!v && pendingCount() && !confirm('ยังมีการแก้ไขที่ไม่ได้บันทึก จะทิ้งทั้งหมดหรือไม่')) return;
  if (!v) pending.clear();
  editMode = v;
  updateEditBar();
  redrawTables();
}
function redrawTables(){
  if (merged.length) renderTable();
  $$('.ibody.on').forEach(host => {
    const i = +host.id.replace('ib','');
    if (ISSUES[i]) mountVT(host, ISSUES[i][2]);
  });
}

/* คืนค่า html ของเซลล์หนึ่งช่อง ใช้ร่วมกันทั้งตารางหลักและตารางเคส */
function cellHtml(row, j){
  const txt = cellText(row, j);
  const cls = [
    'c',
    NUM.has(j) ? 'num' : (CODE.has(j) ? 'code' : ''),
    (NUM.has(j) && row[j] < 0) ? 'neg' : '',
    cellDirty(row, j) ? 'dirty' : '',
    (editMode && DERIVED.has(j)) ? 'locked' : ''
  ].filter(Boolean).join(' ');
  const ed = (editMode && !DERIVED.has(j)) ? ' contenteditable="true" data-col="'+j+'"' : '';
  return `<div class="${cls}" data-c="${j}"${ed} title="${esc(txt)}">${esc(txt)}</div>`;
}

function commitFromEl(el){
  const cont = el.closest('.vt');
  const rowEl = el.closest('.vrow');
  if (!cont || !rowEl || !cont._rows) return;
  const row = cont._rows[+rowEl.dataset.i];
  if (!row) return;
  const col = +el.dataset.col;
  stageEdit(row, col, el.textContent.replace(/\s+/g,' ').trim());
  el.classList.toggle('dirty', cellDirty(row, col));
  el.textContent = cellText(row, col);
}
const isEditableCell = el => !!(el && el.dataset && el.dataset.col !== undefined && el.getAttribute && el.getAttribute('contenteditable') === 'true');
document.addEventListener('focusin', e => {
  const el = e.target;
  if (isEditableCell(el)) el.dataset.orig = el.textContent;
});
document.addEventListener('focusout', e => {
  const el = e.target;
  if (isEditableCell(el)) commitFromEl(el);
});
document.addEventListener('keydown', e => {
  const el = e.target;
  if (!isEditableCell(el)) return;
  if (e.key === 'Enter'){ e.preventDefault(); step(el, 1); }
  else if (e.key === 'Escape'){ e.preventDefault(); el.textContent = el.dataset.orig || ''; el.blur(); }
  else if (e.key === 'Tab'){ e.preventDefault(); stepCol(el, e.shiftKey ? -1 : 1); }
});
function step(el, dir){
  const rowEl = el.closest('.vrow');
  const col = el.dataset.col;
  const next = dir > 0 ? rowEl.nextElementSibling : rowEl.previousElementSibling;
  el.blur();
  if (next){ const t = next.querySelector(`[data-col="${col}"]`); if (t) t.focus(); }
}
function stepCol(el, dir){
  const cells = [...el.closest('.vrow').querySelectorAll('[data-col]')];
  const i = cells.indexOf(el);
  el.blur();
  const t = cells[i + dir];
  if (t) t.focus();
}
