/**
 * เซิร์ฟเวอร์ static เล็ก ๆ สำหรับ dev
 *   node tools/serve.mjs  →  http://localhost:8080
 *
 * ต้องเปิดผ่าน http ไม่ใช่ file:// ไม่งั้น localStorage และ fetch ไป Apps Script จะพัง
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT) || 8080;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.gs': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
};

http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const rel = url === '/' ? 'index.html' : url.replace(/^\/+/, '');
  const file = path.join(root, rel);
  if (!file.startsWith(root)) { res.writeHead(403).end('forbidden'); return; }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('ไม่พบไฟล์ ' + rel); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(buf);
  });
}).listen(port, () => {
  console.log(`เปิด http://localhost:${port}  (dev แบบแยกไฟล์)`);
  console.log(`      http://localhost:${port}/dist/asset-merge.html  (ไฟล์เดียวที่ build แล้ว)`);
});
