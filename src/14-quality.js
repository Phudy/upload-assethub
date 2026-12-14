/* ---------- quality ---------- */
let ISSUES = [];
const openIssues = new Set();
function renderQA(){
  ISSUES = [
    ['ไม่พบใน HUB2',
     `จับคู่ ASS.NO. กับไฟล์ HUB2 ไม่ได้ ทำให้คอลัมน์ Status, Status Name, คลาส และชื่อคลาส ว่างทั้งหมด`,
     report.noHub2, 'ไม่พบใน HUB2'],
    ['Pers.No. ไม่มีในทะเบียน HR',
     `พบ ${fmtInt(report.hrCodes.length)} รหัสพนักงานที่ไม่มีในไฟล์ HR (${report.hrCodes.slice(0,8).join(', ')}${report.hrCodes.length>8?' …':''}) ชื่อพนักงาน ตำแหน่ง และ ศ.ต้นทุน HR จะว่าง`,
     report.badHr, 'Pers.No. ไม่พบใน HR'],
    ['ศูนย์ต้นทุนไม่มีในตารางอ้างอิง',
     `พบ ${fmtInt(report.ccCodes.length)} รหัส (${report.ccCodes.join(', ')}) ที่ไม่มีในตาราง master ทำให้ชื่อ ศ.ต้นทุน ว่าง`,
     report.badCc, 'ศูนย์ต้นทุนไม่พบใน master'],
    ['ยังไม่ระบุผู้ครอบครอง',
     `ไม่มี Pers.No. มาจากไฟล์ HUB1 ตั้งแต่ต้น จึงไม่ทราบว่าใครถือครองสินทรัพย์`,
     report.noOwner, 'ไม่ระบุผู้ครอบครอง'],
    ['มูลค่าตามบัญชีเป็นศูนย์',
     `มีมูลค่าการได้มาแต่ตัดค่าเสื่อมหมดแล้ว ควรตรวจว่ายังใช้งานอยู่จริงหรือควรจำหน่าย`,
     report.zeroBook, 'มูลค่าตามบัญชีเป็นศูนย์'],
  ].filter(x => x[2].length);

  if (!ISSUES.length){
    $('#issues').innerHTML =
      `<div class="issue good"><div class="ihead"><div class="ic">✓</div>
       <div><h4>ไม่พบปัญหา</h4><p>ทุกแถวจับคู่ครบและมีข้อมูลอ้างอิงสมบูรณ์</p></div></div></div>`;
    $('#tabIssues').textContent = '';
    return;
  }

  $('#issues').innerHTML = ISSUES.map((x,i) => `
    <div class="issue">
      <div class="ihead">
        <div class="ic">!</div>
        <div style="flex:1;min-width:230px">
          <h4>${esc(x[0])} <span class="n">${fmtInt(x[2].length)} แถว</span></h4>
          <p>${esc(x[1])}</p>
        </div>
        <button class="btn btn-g btn-s" data-t="${i}">ดูตาราง</button>
        <button class="btn btn-g btn-s" data-edit="${i}">แก้ไขตาราง</button>
        <button class="btn btn-a btn-s" data-x="${i}">Excel</button>
        <button class="btn btn-g btn-s" data-c="${i}">CSV</button>
      </div>
      <div class="ibody" id="ib${i}"></div>
    </div>`).join('');

  $('#issues').querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
    const i = +b.dataset.t, host = $('#ib'+i);
    const open = host.classList.toggle('on');
    b.textContent = open ? 'ซ่อนตาราง' : 'ดูตาราง';
    open ? openIssues.add(i) : openIssues.delete(i);
    if (open) mountVT(host, ISSUES[i][2]);
  });
  $('#issues').querySelectorAll('[data-edit]').forEach(b => b.onclick = () => {
    const i = +b.dataset.edit, host = $('#ib'+i);
    if (!editMode){
      host.classList.add('on');
      openIssues.add(i);
      $('#issues').querySelector(`[data-t="${i}"]`).textContent = 'ซ่อนตาราง';
      mountVT(host, ISSUES[i][2]);
      setEditMode(true);
    } else setEditMode(false);
  });
  $('#issues').querySelectorAll('[data-x]').forEach(b => b.onclick = () => issueXlsx(+b.dataset.x));
  $('#issues').querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
    const x = ISSUES[+b.dataset.c];
    dl(csvOf(COLS, x[2]), `Asset-Hub-${x[3]}-${stamp()}.csv`);
    toast('ดาวน์โหลด CSV แล้ว', 'ok');
  });
  // เปิดตารางที่กางค้างไว้กลับมาให้เหมือนเดิม
  openIssues.forEach(i => {
    const host = $('#ib'+i);
    if (!host || !ISSUES[i]) return;
    host.classList.add('on');
    const t = $('#issues').querySelector(`[data-t="${i}"]`);
    if (t) t.textContent = 'ซ่อนตาราง';
    mountVT(host, ISSUES[i][2]);
  });
  updateEditBar();
  $('#tabIssues').textContent = ISSUES.length;
}

async function issueXlsx(i){
  const x = ISSUES[i];
  toast('กำลังสร้างไฟล์ Excel …');
  await yieldUI();
  try{
    const ws = sheetOf(COLS, x[2], [9,10,11]);
    ws['!cols'] = W.map(w => ({wch: Math.round(w/7)}));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data');
    XLSX.writeFile(wb, `Asset-Hub-${x[3]}-${stamp()}.xlsx`, {compression:true});
    toast('ดาวน์โหลด Excel แล้ว', 'ok');
  }catch(e){ toast('สร้าง Excel ไม่สำเร็จ ลอง CSV แทน', 'err'); }
}
