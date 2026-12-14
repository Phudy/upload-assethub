/* ---------- reusable virtual table ---------- */
const FULLW = W.reduce((a,b) => a+b, 0);
function mountVT(host, rows){
  host.innerHTML =
    `<div class="vt" style="height:min(46vh,400px)"><div class="vhead"></div><div class="vbody"></div></div>
     <div class="tfoot"><span></span><span></span></div>`;
  const box = host.querySelector('.vt');
  const head = host.querySelector('.vhead');
  const body = host.querySelector('.vbody');
  const t = W.map(w => w+'px').join(' ');
  head.style.gridTemplateColumns = t;
  head.style.minWidth = FULLW+'px';
  head.innerHTML = COLS.map((c,i) => `<div class="h ${NUM.has(i)?'num':''} ${editMode&&DERIVED.has(i)?'locked':''}" style="cursor:default" title="${esc(c.trim())}">${esc(c.trim())}</div>`).join('');
  box._rows = rows;
  body.style.height = (rows.length*ROW_H)+'px';
  body.style.minWidth = FULLW+'px';

  const draw = () => {
    const start = Math.floor(Math.max(0, box.scrollTop-60) / ROW_H);
    const end = Math.min(rows.length, Math.ceil((box.scrollTop + box.clientHeight + 60) / ROW_H));
    const buf = [];
    for (let i=start;i<end;i++){
      const r = rows[i];
      let cells = '';
      for (let j=0;j<COLS.length;j++) cells += cellHtml(r, j);
      buf.push(`<div class="vrow" data-i="${i}" style="top:${i*ROW_H}px;height:${ROW_H}px;grid-template-columns:${t}">${cells}</div>`);
    }
    body.innerHTML = buf.join('');
    if (!editMode) body.querySelectorAll('.vrow').forEach(el => el.onclick = () => openDrawer(rows[+el.dataset.i], el));
  };
  box.onscroll = draw;
  draw();

  let sa=0, sb=0;
  for (const r of rows){ sa+=r[9]; sb+=r[11]; }
  const foot = host.querySelectorAll('.tfoot span');
  foot[0].textContent = `${fmtInt(rows.length)} แถว · คลิกแถวเพื่อดูรายละเอียด`;
  foot[1].textContent = `รวมมูลค่าการได้มา ${fmtMoney(sa)} · มูลค่าตามบัญชี ${fmtMoney(sb)}`;
}
