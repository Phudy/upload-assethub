/* ---------- filters ---------- */
function fillSelect(sel, map, label){
  const cur = sel.value;
  sel.length = 1;
  [...map.entries()].sort((a,b)=>b[1]-a[1]).forEach(([k,n]) => {
    const o = document.createElement('option');
    o.value = k; o.textContent = `${k} (${fmtInt(n)})`;
    sel.appendChild(o);
  });
  sel.value = cur;
}
function buildFilters(){
  const mk = col => { const m = new Map(); for (const r of merged){ const v = r[col]; if (v) m.set(String(v), (m.get(String(v))||0)+1); } return m; };
  fillSelect($('#fStatus'), mk(19));
  fillSelect($('#fClass'), mk(21));
  fillSelect($('#fCc'), mk(2));
  const y = new Map();
  for (const r of merged){ const v = yearOf(r[8]); if (v) y.set(v, (y.get(v)||0)+1); }
  const sel = $('#fYear'); sel.length = 1;
  [...y.keys()].sort((a,b)=>b.localeCompare(a)).forEach(k => {
    const o = document.createElement('option'); o.value = k; o.textContent = `${k} (${fmtInt(y.get(k))})`; sel.appendChild(o);
  });
}

function applyFilter(){
  const q = $('#q').value.trim().toLowerCase();
  const s = $('#fStatus').value, c = $('#fClass').value, cc = $('#fCc').value;
  const yy = $('#fYear').value, ow = $('#fOwner').value;
  view = merged.filter(r => {
    if (s && r[19] !== s) return false;
    if (c && r[21] !== c) return false;
    if (cc && r[2] !== cc) return false;
    if (yy && yearOf(r[8]) !== yy) return false;
    if (ow === 'has' && !r[13]) return false;
    if (ow === 'none' && r[13]) return false;
    if (!q) return true;
    return String(r[17]).toLowerCase().includes(q) || String(r[5]).toLowerCase().includes(q)
        || String(r[13]).toLowerCase().includes(q) || String(r[1]).toLowerCase().includes(q)
        || String(r[2]).toLowerCase().includes(q) || String(r[6]).toLowerCase().includes(q)
        || String(r[7]).toLowerCase().includes(q) || String(r[14]).toLowerCase().includes(q);
  });
  if (sortCol >= 0) sortView();
  renderChips(); renderTable(); renderDash(); renderPivot(); syncCounts();
}

function renderChips(){
  const items = [];
  const add = (label, val, reset) => { if (val) items.push([label, val, reset]); };
  add('ค้นหา', $('#q').value.trim(), () => $('#q').value = '');
  add('สถานะ', $('#fStatus').value, () => $('#fStatus').value = '');
  add('คลาส', $('#fClass').value, () => $('#fClass').value = '');
  add('ศูนย์ต้นทุน', $('#fCc').value, () => $('#fCc').value = '');
  add('ปีที่ได้มา', $('#fYear').value, () => $('#fYear').value = '');
  const ow = $('#fOwner');
  if (ow.value) items.push(['ผู้ครอบครอง', ow.options[ow.selectedIndex].text, () => ow.value = '']);
  const box = $('#chips');
  box.innerHTML = items.map((x,i) => `<span class="chip">${x[0]} <b>${esc(x[1])}</b><button data-c="${i}" title="ล้าง">✕</button></span>`).join('')
    + (items.length > 1 ? '<span class="chip"><button data-c="all" style="padding:0 8px">ล้างทั้งหมด</button></span>' : '');
  box.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
    if (b.dataset.c === 'all') items.forEach(x => x[2]()); else items[+b.dataset.c][2]();
    applyFilter();
  });
}
