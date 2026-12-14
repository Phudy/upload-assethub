/* ---------- export ---------- */
function dl(blob, name){
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const stamp = () => new Date().toISOString().slice(0,10).replace(/-/g,'');

function csvOf(header, rows){
  const q = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"'+s.replace(/"/g,'""')+'"' : s; };
  const parts = ['\uFEFF' + header.map(h => q(String(h).trim())).join(',') + '\n'];
  for (let i=0;i<rows.length;i+=5000) parts.push(rows.slice(i,i+5000).map(r => r.map(q).join(',')).join('\n') + '\n');
  return new Blob(parts, {type:'text/csv;charset=utf-8'});
}
function sheetOf(header, rows, money){
  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  for (let i=0;i<rows.length;i++) for (const c of money){
    const cell = ws[XLSX.utils.encode_cell({r:i+1,c})];
    if (cell) cell.z = '#,##0.00';
  }
  return ws;
}
async function exportXlsx(){
  toast('กำลังสร้างไฟล์ Excel …');
  await yieldUI();
  try{
    const ws = sheetOf(COLS, view, [9,10,11]);
    ws['!cols'] = W.map(w => ({wch: Math.round(w/7)}));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data');
    XLSX.writeFile(wb, `Asset-Hub-Data-${stamp()}.xlsx`, {compression:true});
    toast('สร้างไฟล์ Excel เรียบร้อย', 'ok');
  }catch(e){ toast('สร้าง Excel ไม่สำเร็จ ลอง CSV แทน', 'err'); }
}
function pivotOut(){
  const label = (PIVOTS.find(p => p[0] === +$('#pGroup').value)||[])[1] || 'กลุ่ม';
  return [[label,'จำนวนรายการ','มูลค่าการได้มา','ค่าเสื่อมสะสม','มูลค่าตามบัญชี'], pivotRows];
}
