/**
 * เทสที่รันได้โดยไม่ต้องมีไฟล์ข้อมูลจริง
 * ตรวจว่าแอปโหลดได้ ไม่มี error และกฎสำคัญที่เคยพังมาแล้วยังอยู่ครบ
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { openApp, settle, DIST } from './helpers.mjs';

test('แอปโหลดได้โดยไม่มี error และมีอิลิเมนต์ครบ', async () => {
  const { window: w, document: d } = openApp();
  const errs = [];
  w.addEventListener('error', e => errs.push(e.message));
  await settle();
  assert.deepEqual(errs, [], 'ต้องไม่มี error ตอนโหลด');

  for (const id of ['run', 'dataDate', 'vt', 'issues', 'gsUrl', 'gsToken', 'gsRun', 'gsModal', 'cellchip', 'cursorglow']) {
    assert.ok(d.querySelector('#' + id), `ต้องมี #${id}`);
  }
  assert.equal(d.querySelectorAll('.tab').length, 5, 'ต้องมี 5 แท็บ');
});

test('ทุก $(\'#id\') ในโค้ดมีอิลิเมนต์จริงรองรับ', () => {
  const html = fs.readFileSync(DIST, 'utf8');
  const ids = new Set([...html.matchAll(/id="([\w-]+)"/g)].map(m => m[1]));
  const used = new Set([...html.matchAll(/\$\('#([\w-]+)'\)/g)].map(m => m[1]));
  const missing = [...used].filter(u => !ids.has(u));
  assert.deepEqual(missing, [], 'selector ที่ไม่มีอิลิเมนต์: ' + missing.join(', '));
});

test('ไม่มี xhr.upload.onprogress · เคยทำให้เกิด CORS preflight ที่ Apps Script ตอบไม่ได้', () => {
  const html = fs.readFileSync(DIST, 'utf8');
  const raw = html.slice(html.indexOf('<script>', html.indexOf('id="gsCode"')));
  // ตัดคอมเมนต์ก่อน เพราะซอร์สมีคอมเมนต์อธิบายกับดักนี้อยู่ (แบบเดียวกับ build.test.mjs)
  const code = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
  assert.ok(!/upload\s*\.\s*onprogress/.test(code), 'ห้ามผูก event บน XMLHttpRequestUpload');
  assert.ok(!/upload\.addEventListener/.test(code), 'ห้ามผูก event บน XMLHttpRequestUpload');
});

test('เคอร์เซอร์ SVG ไม่เกิน 32x32 และไม่มีอักขระที่ทำให้ data URI พัง', () => {
  const html = fs.readFileSync(DIST, 'utf8');
  const uris = [...html.matchAll(/cursor:url\("data:image\/svg\+xml;utf8,([^"]+)"\)/g)].map(m => m[1]);
  assert.ok(uris.length >= 2, 'ต้องมีกฎเคอร์เซอร์ทั้งธีมมืดและสว่าง');
  for (const u of uris) {
    assert.ok(!/[()"']/.test(u), 'data URI ต้องไม่มี ( ) " หรือ \'');
    const svg = decodeURIComponent(u);
    assert.ok(svg.startsWith('<svg'), 'ถอดกลับต้องเป็น svg');
    assert.ok(svg.includes('width="32" height="32"'), 'เคอร์เซอร์ต้องเป็น 32x32');
  }
});

test('ลำดับคอลัมน์ของชีต Data ตรงตามสัญญา 22 ช่อง', async () => {
  const { window: w } = openApp();
  await settle();
  const cols = w.eval('COLS');
  assert.equal(cols.length, 22);
  assert.equal(cols[0], 'BusA');
  assert.equal(cols[8], 'Cap.date');
  assert.equal(cols[17], 'ASS.NO.');
  assert.equal(cols[21], 'ชื่อคลาส');
  // หัวตารางสามช่องนี้มีช่องว่างนำหน้าตามไฟล์ SAP ห้ามตัดทิ้ง
  assert.equal(cols[9], '   มูลค่าการได้มา');
  assert.equal(cols[10], '     ค่าเสื่อมสะสม');
  assert.equal(cols[11], '   มูลค่าตามบัญชี');
  // array จาก jsdom อยู่คนละ realm กับ node · คัดลอกออกมาก่อนเทียบ
  assert.deepEqual([...w.eval('NUMCOLS')], [3, 4, 9, 10, 11, 12]);
  assert.deepEqual([...w.eval('MONEYCOLS')], [10, 11, 12]);
});

test('ตารางอ้างอิงฝังมาครบ', async () => {
  const { window: w } = openApp();
  await settle();
  const m = w.eval('MASTERS');
  assert.ok(Object.keys(m.costCenter).length > 700, 'ศูนย์ต้นทุนต้องมีมากกว่า 700 รายการ');
  assert.equal(Object.keys(m.status).length, 13);
  assert.ok(Object.keys(m.assetClass).length > 70);
  assert.equal(m.status['2010'], 'ติดตั้ง/ใช้งาน');
});

test('ตัวเลือกวันสิ้นเดือนคำนวณถูก รวมปีอธิกสุรทิน', async () => {
  const { window: w } = openApp();
  await settle();
  assert.equal(w.eval('lastDay(2569, 1)'), 28, 'ก.พ. 2569 มี 28 วัน');
  assert.equal(w.eval('lastDay(2567, 1)'), 29, 'ก.พ. 2567 มี 29 วัน');
  assert.equal(w.eval('lastDay(2569, 8)'), 30, 'ก.ย. มี 30 วัน');
  assert.equal(w.eval("ddFormat(2569, 6, 'slash')"), '31/7/2569');
  assert.equal(w.eval("ddFormat(2569, 6, 'long')"), '31 กรกฎาคม 2569');
});

test('Apps Script ฝังมาในหน้าและมีคำสั่งครบ', () => {
  const html = fs.readFileSync(DIST, 'utf8');
  const a = html.indexOf('id="gsCode">') + 'id="gsCode">'.length;
  const gs = html.slice(a, html.indexOf('</' + 'script>', a));
  for (const k of ['function doPost', 'function doGet', 'function bulk', 'function finish', 'function fingerprint', 'LOG_SHEET']) {
    assert.ok(gs.includes(k), 'Apps Script ต้องมี ' + k);
  }
});
