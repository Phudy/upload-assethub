/* ---------- file reading ---------- */
function decodeText(buf){
  const b = new Uint8Array(buf);
  if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(buf.slice(2));
  if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(buf.slice(2));
  let s = new TextDecoder('utf-8').decode(buf);
  if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1);
  return s;
}
const isBin = buf => { const b = new Uint8Array(buf); return (b[0]===0x50&&b[1]===0x4B)||(b[0]===0xD0&&b[1]===0xCF); };

function splitRow(line){
  const out = line.split('\t');
  for (let i=0;i<out.length;i++){
    let f = out[i].trim();
    if (f.length>1 && f[0]==='"' && f[f.length-1]==='"') f = f.slice(1,-1).replace(/""/g,'"');
    out[i] = f;
  }
  return out;
}
async function readRows(file){
  const buf = await file.arrayBuffer();
  if (isBin(buf)){
    const wb = XLSX.read(buf,{type:'array'});
    return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''});
  }
  return decodeText(buf).split(/\r?\n/).map(splitRow);
}

const cellsOf = r => r.map(c => String(c ?? '').replace(/^\uFEFF/,'').trim());

function detect(rows){
  // ดูจากหัวตารางจริงก่อน เพราะทั้ง HUB1 และ HUB2 รุ่นใหม่มีแบนเนอร์ SAP เหมือนกัน
  for (const r of rows.slice(0,80)){
    const c = cellsOf(r);
    if (c.includes('Ev.2') && c.includes('คลาส')) return 'hub2';
    if (c.includes('Pers.No.') && c.includes('หมายเลขพนักงาน')) return 'hr';
    if (c.includes('BusA') && c.includes('Pers.No.')) return 'hub1';
  }
  for (const r of rows.slice(0,80)){
    const j = r.join('|');
    if (j.includes('การแสดงรายการแบบไดนามิก') || j.includes('ยอดสินทรัพย์คงเหลือ')) return 'hub2';
  }
  return null;
}

/* ช่องปลายทางในรูปแบบมาตรฐาน → ชื่อคอลัมน์ที่ยอมรับ (ไฟล์ SAP เปลี่ยนตำแหน่งคอลัมน์ได้) */
const H1MAP = [
  [0,  ['BusA'], true],
  [1,  ['ศ.ต้นทุน'], true],
  [3,  ['สินทรัพย์'], true],
  [4,  ['SNo.'], true],
  [5,  ['คำอธิบายของสินทรัพย์'], true],
  [6,  ['เลขที่ผลิตภัณฑ์'], false],
  [7,  ['เลขที่สินค้าคงคลัง','เลขสินค้าคงคลัง'], false],
  [8,  ['Cap.date'], true],
  [9,  ['มูลค่าการได้มา'], true],
  [10, ['ค่าเสื่อมสะสม'], true],
  [11, ['มูลค่าตามบัญชี'], true],
  [12, ['Pers.No.'], false],
];

function parseHub1(rows){
  let hi = -1, H = null;
  for (let i=0;i<rows.length && i<80;i++){
    const c = cellsOf(rows[i]);
    if (c.includes('BusA') && c.includes('Pers.No.')){ hi = i; H = c; break; }
  }
  if (hi < 0) throw new Error('ไม่พบหัวตารางที่มีทั้ง BusA และ Pers.No.');

  const at = {};
  for (const [slot, names, required] of H1MAP){
    const j = H.findIndex(h => names.includes(h));
    if (j < 0 && required) throw new Error('ไม่พบคอลัมน์ ' + names[0]);
    at[slot] = j;
  }

  const out = [];
  for (let i=hi+1;i<rows.length;i++){
    const r = rows[i];
    if (!r || !r.length) continue;
    const asset = String(r[at[3]] ?? '').trim();
    if (!/^\d+$/.test(asset)) continue;          // ข้ามบรรทัดยอดรวมและบรรทัดว่างของ SAP
    const o = new Array(13).fill('');
    for (const [slot] of H1MAP){
      const j = at[slot];
      if (j >= 0) o[slot] = String(r[j] ?? '').trim();
    }
    out.push(o);
  }
  if (!out.length) throw new Error('ไม่พบแถวข้อมูล');
  return out;
}
function parseHub2(rows){
  const map = new Map();
  for (const r of rows){
    if (r.length < 18) continue;
    const asset = String(r[1]||'').trim();
    if (!/^\d{6,}$/.test(asset)) continue;
    map.set(asset+'-'+String(r[3]||'').trim(), [String(r[15]||'').trim(), String(r[16]||'').trim()]);
  }
  if (!map.size) throw new Error('ไม่พบแถวข้อมูล');
  return map;
}
function parseHr(rows){
  let hi = -1;
  for (let i=0;i<rows.length && i<40;i++){
    if (cellsOf(rows[i]).includes('Pers.No.')){ hi = i; break; }
  }
  if (hi < 0) throw new Error('ไม่พบหัวตาราง Pers.No.');
  const H = cellsOf(rows[hi]);
  const at = n => H.indexOf(n);
  const cId = at('Pers.No.');
  const cName = at('หมายเลขพนักงาน') >= 0 ? at('หมายเลขพนักงาน') : cId+1;
  const cPos = at('ตำแหน่ง') >= 0 ? at('ตำแหน่ง') : cId+2;
  const cCc = at('ศูนย์ต้นทุน') >= 0 ? at('ศูนย์ต้นทุน') : H.length-1;
  const map = new Map();
  for (let i=hi+1;i<rows.length;i++){
    const r = rows[i], id = String(r[cId]||'').trim();
    if (!id) continue;
    map.set(id, [String(r[cName]||'').trim(), String(r[cPos]||'').trim(), String(r[cCc]||'').trim()]);
  }
  if (!map.size) throw new Error('ไม่พบแถวข้อมูลพนักงาน');
  return map;
}
