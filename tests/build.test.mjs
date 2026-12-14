/**
 * เทสความถูกต้องของไฟล์ที่ build ออกมา · ไม่ต้องใช้ dependency
 *   node --test tests/build.test.mjs
 *
 * ก่อนรันต้อง npm run build
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root } from './harness.mjs';

const DIST = path.join(root, 'dist', 'asset-merge.html');
const dist = () => fs.readFileSync(DIST, 'utf8');

test('มีไฟล์ dist · ถ้ายังไม่มีให้รัน npm run build', () => {
  assert.ok(fs.existsSync(DIST), 'ไม่พบ dist/asset-merge.html');
});

test('โค้ดทุกไฟล์ใน src ถูกรวมเข้า dist ครบ ไม่มีตัวอักษรหาย', () => {
  const out = dist();
  for (const f of fs.readdirSync(path.join(root, 'src')).sort()) {
    const body = fs.readFileSync(path.join(root, 'src', f), 'utf8').trimEnd();
    assert.ok(out.includes(body), `เนื้อไฟล์ src/${f} ไม่ครบใน dist`);
  }
  for (const f of fs.readdirSync(path.join(root, 'css')).sort()) {
    const body = fs.readFileSync(path.join(root, 'css', f), 'utf8').trimEnd();
    assert.ok(out.includes(body), `เนื้อไฟล์ css/${f} ไม่ครบใน dist`);
  }
});

test('$$ ไม่ถูกกลืนตอน build · String.replace ตีความ $$ เป็น escape', () => {
  const out = dist();
  const src = fs.readFileSync(path.join(root, 'src', '04-utils.js'), 'utf8');
  assert.ok(src.includes('const $$ ='), 'src ต้องมีตัวช่วย $$');
  assert.ok(out.includes('const $$ ='), 'dist ต้องยังมี $$ ไม่ใช่ $');
  const srcCount = (src.match(/\$\$/g) || []).length;
  assert.ok(srcCount > 0);
  assert.ok((out.match(/\$\$\(/g) || []).length >= 5, 'การเรียก $$( ต้องยังอยู่ใน dist');
});

test('ไม่มี <link> หรือ <script src> หลงเหลือใน dist', () => {
  const out = dist();
  assert.ok(!/<link rel="stylesheet" href="css\//.test(out), 'ต้องรวม css เข้าไฟล์แล้ว');
  assert.ok(!/<script src="src\//.test(out), 'ต้องรวม js เข้าไฟล์แล้ว');
});

test('โค้ด Apps Script ถูกฝังลงบล็อก #gsCode', () => {
  const out = dist();
  const gs = fs.readFileSync(path.join(root, 'apps-script', 'Code.gs'), 'utf8').trim();
  const a = out.indexOf('id="gsCode">') + 'id="gsCode">'.length;
  const embedded = out.slice(a, out.indexOf('</' + 'script>', a)).trim();
  assert.equal(embedded, gs, 'โค้ดที่ฝังต้องตรงกับ apps-script/Code.gs ทุกตัวอักษร');
});

test('dist เป็น HTML ที่สมบูรณ์', () => {
  const out = dist();
  assert.ok(out.startsWith('<!DOCTYPE html>'));
  assert.ok(out.trimEnd().endsWith('</html>'));
  const open = (out.match(/<script[ >]/g) || []).length;
  const close = (out.match(/<\/script>/g) || []).length;
  assert.equal(open, close, 'จำนวนแท็ก script เปิด/ปิดต้องเท่ากัน');
});

test('ลำดับโมดูลใน dist ตรงกับลำดับเลขหน้าชื่อไฟล์', () => {
  const out = dist();
  const files = fs.readdirSync(path.join(root, 'src')).sort();
  let prev = -1;
  for (const f of files) {
    const i = out.indexOf(`/* === src/${f} === */`);
    assert.ok(i > prev, `src/${f} ต้องอยู่หลังไฟล์ก่อนหน้า`);
    prev = i;
  }
});

test('สคริปต์ที่รวมแล้ว parse ผ่าน ไม่มี syntax error', () => {
  const out = dist();
  const a = out.indexOf('<script>', out.indexOf('id="gsCode"'));
  const js = out.slice(a + '<script>'.length, out.lastIndexOf('</' + 'script>'));
  assert.doesNotThrow(() => new Function(js), 'สคริปต์รวมต้อง parse ได้');
});

test('ทุก $(\'#id\') มีอิลิเมนต์รองรับจริงในหน้า', () => {
  const out = dist();
  const ids = new Set([...out.matchAll(/id="([\w-]+)"/g)].map(m => m[1]));
  const used = new Set([...out.matchAll(/\$\('#([\w-]+)'\)/g)].map(m => m[1]));
  const missing = [...used].filter(u => !ids.has(u));
  assert.deepEqual(missing, [], 'selector ที่ไม่มีอิลิเมนต์: ' + missing.join(', '));
});

test('ไม่มี xhr.upload.onprogress · เคยทำให้เกิด CORS preflight ที่ Apps Script ตอบไม่ได้', () => {
  // ตัดคอมเมนต์ออกก่อน เพราะในซอร์สมีคอมเมนต์อธิบายกับดักนี้อยู่
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
  for (const f of fs.readdirSync(path.join(root, 'src'))) {
    const code = strip(fs.readFileSync(path.join(root, 'src', f), 'utf8'));
    assert.ok(!/\.upload\s*\.\s*on\w+\s*=/.test(code), `src/${f} ห้ามผูก event บน XMLHttpRequestUpload`);
    assert.ok(!/\.upload\s*\.\s*addEventListener/.test(code), `src/${f} ห้ามผูก event บน XMLHttpRequestUpload`);
  }
});

test('เคอร์เซอร์ SVG ไม่เกิน 32x32 และ data URI ไม่มีอักขระที่ทำให้ CSS พัง', () => {
  const out = dist();
  const uris = [...out.matchAll(/cursor:url\("data:image\/svg\+xml;utf8,([^"]+)"\)/g)].map(m => m[1]);
  assert.ok(uris.length >= 2, 'ต้องมีกฎเคอร์เซอร์ทั้งธีมมืดและสว่าง');
  for (const u of uris) {
    assert.ok(!/[()"']/.test(u), 'data URI ต้องไม่มี ( ) " หรือ \'');
    const svg = decodeURIComponent(u);
    assert.ok(svg.startsWith('<svg'));
    assert.ok(svg.includes('width="32" height="32"'), 'เคอร์เซอร์ต้องเป็น 32x32');
  }
});

test('หัวคอลัมน์เงินยังมีช่องว่างนำหน้าตามไฟล์ SAP', () => {
  const schema = fs.readFileSync(path.join(root, 'src', '03-schema.js'), 'utf8');
  assert.ok(schema.includes('"   มูลค่าการได้มา"'), 'ห้าม trim ช่องว่างนำหน้า');
  assert.ok(schema.includes('"     ค่าเสื่อมสะสม"'));
  assert.ok(schema.includes('"   มูลค่าตามบัญชี"'));
});

test('Apps Script มีคำสั่งครบทุกโหมด', () => {
  const gs = fs.readFileSync(path.join(root, 'apps-script', 'Code.gs'), 'utf8');
  for (const k of ['function doPost', 'function doGet', 'function bulk', 'function start',
                   'function chunk', 'function finish', 'function fingerprint', 'LOG_SHEET']) {
    assert.ok(gs.includes(k), 'Apps Script ต้องมี ' + k);
  }
  assert.ok(!gs.includes('</' + 'script>'), 'ห้ามมี </script> ใน Code.gs');
});

test('ชื่อระดับบนสุดไม่ซ้ำข้ามไฟล์ใน src · ทุกไฟล์แชร์ global ตัวที่โหลดทีหลังจะทับตัวเดิมเงียบ ๆ', () => {
  // เคยพัง: 23-hud.js ประกาศ function decodeText ทับตัวถอดรหัส .xls ใน 05-parse.js
  // อาการคือ HUB1/HUB2 แบบ .xls อัปโหลดไม่ได้ "Cannot read properties of undefined (reading 'forEach')"
  const seen = new Map(), dup = [];
  const re = /^(?:async\s+)?(?:function\s*\*?\s*([A-Za-z_$][\w$]*)|(?:const|let|var|class)\s+([A-Za-z_$][\w$]*))/gm;
  for (const f of fs.readdirSync(path.join(root, 'src')).sort()) {
    const body = fs.readFileSync(path.join(root, 'src', f), 'utf8');
    for (const m of body.matchAll(re)) {
      const name = m[1] || m[2];
      if (seen.has(name)) dup.push(`${name} (${seen.get(name)} กับ ${f})`);
      else seen.set(name, f);
    }
  }
  assert.deepEqual(dup, [], 'ชื่อซ้ำ: ' + dup.join(', '));
});
