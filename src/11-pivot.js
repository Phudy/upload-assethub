/* ---------- pivot ---------- */
const PIVOTS = [[2,'ชื่อ ศ.ต้นทุน'],[1,'รหัส ศ.ต้นทุน'],[21,'ชื่อคลาส'],[19,'สถานะ'],[13,'ชื่อพนักงาน'],[14,'ตำแหน่ง'],[0,'BusA'],[15,'ศ.ต้นทุน HR']];
let pivotRows = [];

function renderPivot(){
  const col = +$('#pGroup').value;
  const mode = $('#pSort').value;
  let items = [...agg(view, col).entries()].map(([k,v]) => [k, ...v]);
  items.sort((a,b) => mode === 'k' ? String(a[0]).localeCompare(String(b[0]),'th') : Math.abs(b[+mode+1]) - Math.abs(a[+mode+1]));
  pivotRows = items;
  const tot = items.reduce((s,x) => s + Math.abs(x[4]), 0) || 1;
  const label = (PIVOTS.find(p => p[0] === col)||[])[1] || '';
  $('#phead').innerHTML = [label,'จำนวน','มูลค่าการได้มา','ค่าเสื่อมสะสม','มูลค่าตามบัญชี','สัดส่วน']
    .map((h,i) => `<div class="h ${i>0?'num':''}">${h}</div>`).join('');
  $('#pbody').innerHTML = items.map(x => `
    <div class="vrow" style="position:relative;top:auto;height:${ROW_H}px;grid-template-columns:minmax(240px,1.6fr) 120px 1fr 1fr 1fr 90px">
      <div class="c" title="${esc(x[0])}">${esc(x[0])}</div>
      <div class="c num">${fmtInt(x[1])}</div>
      <div class="c num">${fmtMoney(x[2])}</div>
      <div class="c num neg">${fmtMoney(x[3])}</div>
      <div class="c num">${fmtMoney(x[4])}</div>
      <div class="c num">${(Math.abs(x[4])/tot*100).toFixed(1)}%</div>
    </div>`).join('');
  $('#pinfo').textContent = `${fmtInt(items.length)} กลุ่ม จาก ${fmtInt(view.length)} แถวที่กรองไว้`;
}
