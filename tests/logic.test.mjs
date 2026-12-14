/**
 * เทสตรรกะหลัก · ไม่ต้องติดตั้ง dependency ใด ๆ
 *   node --test tests/
 *
 * ใช้ fixture สังเคราะห์ใน fixtures/ ซึ่งไม่มีข้อมูลพนักงานจริง
 * ถ้ามีไฟล์จริงวางไว้ที่ fixtures/real/ เทสชุดท้ายจะทำงานเพิ่มให้เอง
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadLogic, rows, root } from './harness.mjs';

const FX = {
  hub1old: 'hub1-old.rows.json',
  hub1new: 'hub1-new.rows.json',
  hub2: 'hub2.rows.json',
  hr: 'hr.rows.json',
};

function mergeWith(hub1File, dataDate = '31/8/2569') {
  const L = loadLogic({ dataDate });
  L.store.hub1 = L.parseHub1(rows(hub1File));
  L.store.hub2 = L.parseHub2(rows(FX.hub2));
  L.store.hr = L.parseHr(rows(FX.hr));
  return { L, report: L.merge() };
}

test('แยกประเภทไฟล์ได้ถูกทั้งสามชนิด และ HUB1 สองหน้าตา', () => {
  const L = loadLogic();
  assert.equal(L.detect(rows(FX.hub1old)), 'hub1', 'HUB1 แบบ .xls ข้อความ');
  assert.equal(L.detect(rows(FX.hub1new)), 'hub1', 'HUB1 แบบ .xlsx ของ SAP');
  assert.equal(L.detect(rows(FX.hub2)), 'hub2');
  assert.equal(L.detect(rows(FX.hr)), 'hr');
});

test('HUB1 แบบใหม่ที่มีแบนเนอร์ SAP ต้องไม่ถูกแยกเป็น HUB2', () => {
  const L = loadLogic();
  const r = rows(FX.hub1new);
  const hasBanner = r.some(x => x.join('|').includes('การแสดงรายการแบบไดนามิก'));
  assert.ok(hasBanner, 'fixture ต้องมีแบนเนอร์ SAP จริง ๆ ถึงจะเทสได้ตรงจุด');
  assert.equal(L.detect(r), 'hub1');
});

test('HUB1 ทั้งสองหน้าตาให้ผลลัพธ์เหมือนกันทุกช่อง', () => {
  // แต่ละ loadLogic รันในแซนด์บ็อกซ์ของตัวเอง array จึงคนละ realm · เทียบผ่าน JSON
  const a = JSON.stringify(mergeWith(FX.hub1old).report.rows);
  const b = JSON.stringify(mergeWith(FX.hub1new).report.rows);
  assert.equal(a, b, 'ผลการรวมต้องตรงกันไม่ว่าจะอ่านจากไฟล์หน้าตาไหน');
});

test('รวมข้อมูลได้จำนวนแถวและยอดรวมตามที่คาด', () => {
  const { report: r } = mergeWith(FX.hub1old);
  assert.equal(r.rows.length, 10, 'ต้องข้ามบรรทัดยอดรวมของ SAP');
  assert.equal(r.sumA.toFixed(2), '2923044.33');
  assert.equal(r.sumD.toFixed(2), '-1878796.72');
  assert.equal(r.sumB.toFixed(2), '1044247.61');
});

test('ชนิดข้อมูลแต่ละคอลัมน์ถูกต้อง · Cap.date ต้องเป็นข้อความเสมอ', () => {
  const { L, report: r } = mergeWith(FX.hub1old);
  const row = r.rows[0];
  assert.equal(row.length, 22);
  assert.equal(typeof row[8], 'string', 'Cap.date ต้องเป็นข้อความ ห้ามกลายเป็นวันที่');
  assert.equal(row[8], '09.09.2020');
  for (const c of L.MONEYCOLS.map(c => c - 1)) {
    assert.equal(typeof row[c], 'number', `คอลัมน์ ${L.COLS[c].trim()} ต้องเป็นตัวเลข`);
  }
  assert.equal(typeof row[3], 'number', 'สินทรัพย์ต้องเป็นตัวเลข');
  assert.equal(typeof row[4], 'number', 'SNo. ต้องเป็นตัวเลข');
  assert.equal(typeof row[17], 'string', 'ASS.NO. ต้องเป็นข้อความ');
});

test('ต่อ HUB2 และ HR เข้ากับ HUB1 ได้ถูกต้อง', () => {
  const { report: r } = mergeWith(FX.hub1old);
  const byAss = Object.fromEntries(r.rows.map(x => [x[17], x]));

  const ok = byAss['550000003-0'];
  assert.equal(ok[18], '2010');
  assert.equal(ok[19], 'ติดตั้ง/ใช้งาน', 'Status Name มาจากตารางอ้างอิง');
  assert.equal(ok[13], 'นางทดสอบ สอง', 'ชื่อพนักงานมาจาก HR');
  assert.equal(ok[2], 'ผจฟ.2กปบ.', 'ชื่อ ศ.ต้นทุน มาจากตารางอ้างอิง');

  const missing = byAss['550000009-0'];
  assert.equal(missing[18], '', 'ไม่พบใน HUB2 → Status ว่าง');
  assert.equal(missing[21], '', 'ไม่พบใน HUB2 → ชื่อคลาสว่าง');
});

test('จับปัญหาคุณภาพข้อมูลครบทุกประเภท', () => {
  const { report: r } = mergeWith(FX.hub1old);
  assert.equal(r.noHub2.length, 1, 'สินทรัพย์ที่ไม่มีใน HUB2');
  assert.deepEqual([...r.hrCodes], ['999999'], 'Pers.No. ที่ไม่มีในทะเบียน HR');
  assert.equal(r.badHr.length, 1);
  assert.deepEqual([...r.ccCodes], ['I399999999'], 'ศูนย์ต้นทุนที่ไม่มีในตารางอ้างอิง');
  assert.equal(r.badCc.length, 2);
  assert.equal(r.noOwner.length, 2, 'แถวที่ไม่มี Pers.No.');
  assert.equal(r.zeroBook.length, 1, 'มูลค่าตามบัญชีเป็นศูนย์');
});

test('Data Date เติมลงทุกแถว', () => {
  const { report: r } = mergeWith(FX.hub1old, '30/9/2569');
  assert.ok(r.rows.every(x => x[16] === '30/9/2569'));
});

test('toNum อ่านตัวเลขที่มีคอมมาและช่องว่างได้', () => {
  const L = loadLogic();
  assert.equal(L.toNum('56,654.45'), 56654.45);
  assert.equal(L.toNum('-1,163,170.51'), -1163170.51);
  assert.equal(L.toNum(''), 0);
  assert.equal(L.toNum('  1 234.5 '), 1234.5);
});

test('yearOf ดึงปีจาก Cap.date', () => {
  const L = loadLogic();
  assert.equal(L.yearOf('09.09.2020'), '2020');
  assert.equal(L.yearOf(''), '');
});

test('agg จัดกลุ่มและรวมยอดถูก', () => {
  const { L, report: r } = mergeWith(FX.hub1old);
  const byCc = L.agg(r.rows, 1);
  const g = byCc.get('I301031040');
  assert.equal(g[0], 4, 'ศูนย์ต้นทุนนี้มี 4 รายการ');
  assert.equal(g[1].toFixed(2), '1468225.28');
});

/* ---------- ไฟล์จริง · ทำงานเมื่อมีไฟล์วางไว้ที่ fixtures/real/ ---------- */
const realDir = path.join(root, 'fixtures', 'real');
const realRows = n => JSON.parse(fs.readFileSync(path.join(realDir, n), 'utf8'));
const hasReal = ['hub1.rows.json', 'hub2.rows.json', 'hr.rows.json'].every(n =>
  fs.existsSync(path.join(realDir, n)));

test('ข้อมูลจริง · จำนวนแถวและยอดรวมตรงกับค่าที่บันทึกไว้', { skip: !hasReal && 'ไม่มีไฟล์ใน fixtures/real/' }, () => {
  const expected = JSON.parse(fs.readFileSync(path.join(realDir, 'expected.json'), 'utf8'));
  const L = loadLogic({ dataDate: expected.dataDate });
  L.store.hub1 = L.parseHub1(realRows('hub1.rows.json'));
  L.store.hub2 = L.parseHub2(realRows('hub2.rows.json'));
  L.store.hr = L.parseHr(realRows('hr.rows.json'));
  const r = L.merge();
  assert.equal(r.rows.length, expected.rows);
  assert.equal(r.sumA.toFixed(2), expected.sumA);
  assert.equal(r.sumD.toFixed(2), expected.sumD);
  assert.equal(r.sumB.toFixed(2), expected.sumB);
});
