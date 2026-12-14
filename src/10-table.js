/* ---------- virtual table ---------- */
function tpl(){ return COLS.map((_,i) => visible[i] ? W[i]+'px' : null).filter(Boolean).join(' '); }
function sortView(){
  const c = sortCol;
  view = view.slice().sort((a,b) => {
    const x = a[c], y = b[c];
    if (typeof x === 'number' && typeof y === 'number') return (x-y)*sortDir;
    return String(x).localeCompare(String(y),'th')*sortDir;
  });
}
function renderHead(){
  const t = tpl();
  const h = $('#vhead');
  h.style.gridTemplateColumns = t;
  h.innerHTML = COLS.map((c,i) => visible[i]
    ? `<div class="h ${NUM.has(i)?'num':''} ${editMode&&DERIVED.has(i)?'locked':''}" data-s="${i}" title="${esc(c.trim())}">${esc(c.trim())}${sortCol===i?`<em>${sortDir>0?'▲':'▼'}</em>`:''}</div>` : '').join('');
  h.querySelectorAll('[data-s]').forEach(el => el.onclick = () => {
    const i = +el.dataset.s;
    if (sortCol === i) sortDir = -sortDir; else { sortCol = i; sortDir = 1; }
    sortView(); renderHead(); renderTable();
  });
}
function renderTable(){
  renderHead();
  const body = $('#vbody'), box = $('#vt');
  body.style.height = (view.length * ROW_H) + 'px';
  body.style.minWidth = COLS.reduce((s,_,i) => s + (visible[i] ? W[i] : 0), 0) + 'px';
  $('#vempty').style.display = view.length ? 'none' : 'block';
  paint();
  let sa=0, sb=0;
  for (const r of view){ sa+=r[9]; sb+=r[11]; }
  $('#tinfo').textContent = `${fmtInt(view.length)} แถว` + (view.length !== merged.length ? ` จากทั้งหมด ${fmtInt(merged.length)}` : '');
  $('#tsum').textContent = `รวมมูลค่าการได้มา ${fmtMoney(sa)} · มูลค่าตามบัญชี ${fmtMoney(sb)}`;
  box.onscroll = paint;
}
function paint(){
  const box = $('#vt'), body = $('#vbody');
  const top = Math.max(0, box.scrollTop - 60);
  const start = Math.floor(top / ROW_H);
  const end = Math.min(view.length, Math.ceil((box.scrollTop + box.clientHeight + 60) / ROW_H));
  const t = tpl();
  const buf = [];
  for (let i=start;i<end;i++){
    const r = view[i];
    let cells = '';
    for (let j=0;j<COLS.length;j++){ if (visible[j]) cells += cellHtml(r, j); }
    buf.push(`<div class="vrow" data-i="${i}" style="top:${i*ROW_H}px;height:${ROW_H}px;grid-template-columns:${t}">${cells}</div>`);
  }
  body.innerHTML = buf.join('');
  box._rows = view;
  if (!editMode) body.querySelectorAll('.vrow').forEach(el => el.onclick = () => openDrawer(view[+el.dataset.i], el));
}

/* ---------- drawer ---------- */
function openDrawer(r, el){
  $$('.vrow').forEach(x => x.classList.remove('sel'));
  if (el) el.classList.add('sel');
  $('#dTitle').textContent = r[5] || '(ไม่มีคำอธิบาย)';
  $('#dSub').textContent = r[17] + ' · ' + (r[19] || 'ไม่มีสถานะ');
  $('#dBody').innerHTML = COLS.map((c,j) => {
    const v = NUM.has(j) ? (typeof r[j]==='number'?fmtMoney(r[j]):'') : r[j];
    return `<div class="dl"><dt>${esc(c.trim())}</dt><dd class="${NUM.has(j)||CODE.has(j)?'mono':''}">${esc(v)||'<span style="color:var(--faint)">—</span>'}</dd></div>`;
  }).join('');
  $('#drawer').classList.add('on'); $('#scrim').classList.add('on');
  $('#drawer').setAttribute('aria-hidden','false');
}
function closeDrawer(){
  $('#drawer').classList.remove('on'); $('#scrim').classList.remove('on');
  $('#drawer').setAttribute('aria-hidden','true');
  $$('.vrow').forEach(x => x.classList.remove('sel'));
}

/* ---------- column picker ---------- */
function buildColMenu(){
  const m = $('#colMenu');
  m.innerHTML = COLS.map((c,i) => `<label><input type="checkbox" data-col="${i}" ${visible[i]?'checked':''}>${esc(c.trim())}</label>`).join('')
    + `<div class="act"><button class="btn btn-g btn-s" data-all="1">เลือกทั้งหมด</button><button class="btn btn-g btn-s" data-key="1">เฉพาะคอลัมน์หลัก</button></div>`;
  m.querySelectorAll('[data-col]').forEach(cb => cb.onchange = () => {
    visible[+cb.dataset.col] = cb.checked;
    if (!visible.some(Boolean)) { visible[3] = true; buildColMenu(); }
    renderTable();
  });
  m.querySelector('[data-all]').onclick = () => { visible = COLS.map(()=>true); buildColMenu(); renderTable(); };
  m.querySelector('[data-key]').onclick = () => {
    const keep = new Set([1,2,3,4,5,9,11,13,19,21]);
    visible = COLS.map((_,i)=>keep.has(i)); buildColMenu(); renderTable();
  };
}
