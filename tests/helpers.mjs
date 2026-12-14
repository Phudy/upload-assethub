/**
 * ตัวช่วยสำหรับเทสทั้งหมด
 * โหลด dist/asset-merge.html เข้า jsdom แล้วคืน window ที่พร้อมใช้งาน
 * ฟังก์ชันระดับบนสุดของแอปเป็น global ทั้งหมด เรียกผ่าน w.eval() ได้
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import * as XLSX from 'xlsx';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FIXTURES = path.join(root, 'fixtures');
export const DIST = path.join(root, 'dist', 'asset-merge.html');

export function hasFixtures(names) {
  return names.every(n => fs.existsSync(path.join(FIXTURES, n)));
}

/** เปิดแอปใน jsdom · stub ทุกอย่างที่ jsdom ไม่มี */
export function openApp({ withGzip = false } = {}) {
  let html = fs.readFileSync(DIST, 'utf8');
  // ตัด CDN ออก แล้วฉีด XLSX ของ node เข้าไปแทน
  html = html.replace(/<script src="https:\/\/cdnjs[^>]*><\/script>/, '<script>window.__noCdn=1</' + 'script>');

  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/app.html' });
  const w = dom.window;
  w.XLSX = XLSX;
  w.confirm = () => true;
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });

  if (withGzip) {
    // jsdom ไม่มี CompressionStream · จำลองด้วย zlib ให้ผลลัพธ์เหมือนเบราว์เซอร์
    w.CompressionStream = class {};
    w.Blob = class { constructor(parts) { this._t = parts.join(''); } stream() { const t = this._t; return { pipeThrough: () => t }; } };
    w.Response = class {
      constructor(t) { this._t = t; }
      async arrayBuffer() {
        const b = zlib.gzipSync(Buffer.from(this._t, 'utf8'));
        return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
      }
    };
  }
  return { dom, window: w, document: w.document };
}

/** รอให้สคริปต์ทั้งหมดรันจบ */
export const settle = (ms = 400) => new Promise(r => setTimeout(r, ms));

/** อ่านไฟล์ SAP ให้ได้ array of rows แบบเดียวกับที่แอปทำ */
export function readRowsFromDisk(w, file) {
  const buf = fs.readFileSync(file);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const u = new Uint8Array(ab);
  if ((u[0] === 0x50 && u[1] === 0x4b) || (u[0] === 0xd0 && u[1] === 0xcf)) {
    const wb = XLSX.read(ab, { type: 'array' });
    return XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
  }
  return w.decodeText(ab).split(/\r?\n/).map(w.splitRow);
}

/** โหลดไฟล์ทั้งสามเข้า store ของแอป แล้วสั่งรวมข้อมูล */
export async function loadAndMerge(w, { hub1, hub2, hr, dataDate = '31/8/2569' }) {
  for (const [file, kind] of [[hub1, 'hub1'], [hub2, 'hub2'], [hr, 'hr']]) {
    w.__rows = readRowsFromDisk(w, file);
    const detected = w.detect(w.__rows);
    if (detected !== kind) throw new Error(`${path.basename(file)} ถูกแยกเป็น ${detected} แทนที่จะเป็น ${kind}`);
    w.eval(`store.${kind} = parse${{ hub1: 'Hub1', hub2: 'Hub2', hr: 'Hr' }[kind]}(__rows)`);
  }
  w.document.querySelector('#dataDate').value = dataDate;
  w.document.querySelector('#run').disabled = false;
  w.document.querySelector('#run').click();
  await settle(1500);
}
