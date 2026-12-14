/**
 * รวม index.html + css/*.css + src/*.js + apps-script/Code.gs
 * ให้เป็นไฟล์เดียว dist/asset-merge.html ที่เปิดได้ทันทีโดยไม่ต้องมีเซิร์ฟเวอร์
 *
 *   node tools/build.mjs
 *
 * ลำดับไฟล์สำคัญมาก โมดูลทั้งหมดเป็น classic script ที่แชร์ขอบเขต global
 * จึงต้องเรียงตามเลขนำหน้าชื่อไฟล์เสมอ
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const listed = dir =>
  fs.readdirSync(path.join(root, dir)).filter(f => !f.startsWith('.')).sort();

const html = read('index.html');
const css = listed('css').map(f => `/* === css/${f} === */\n` + read(`css/${f}`)).join('\n');
const js = listed('src').map(f => `/* === src/${f} === */\n` + read(`src/${f}`)).join('\n');
const gs = read('apps-script/Code.gs').trim();

if (gs.includes('</' + 'script>')) {
  throw new Error('apps-script/Code.gs มี </script> อยู่ข้างใน จะทำให้ HTML พัง');
}

let out = html;

// สำคัญ · String.replace ตีความ $$ $& $` $' ในสตริงแทนที่เป็น escape
// เนื้อไฟล์เรามี $$ (ตัวช่วย querySelectorAll) จึงต้องแทนด้วยฟังก์ชันเสมอ
const put = (hay, needle, payload) => hay.replace(needle, () => payload);

// แทน <link rel="stylesheet"> ทุกบรรทัดด้วย <style> ก้อนเดียว
const linkRe = /^[ \t]*<link rel="stylesheet" href="css\/[^"]+">[ \t]*\r?\n/gm;
if (!linkRe.test(out)) throw new Error('ไม่พบ <link> ของ css ใน index.html');
out = out.replace(linkRe, '');
out = put(out, '</head>', `<style>\n${css}\n</style>\n</head>`);

// แทน <script src> ทุกบรรทัดด้วย <script> ก้อนเดียว
const srcRe = /^[ \t]*<script src="src\/[^"]+"><\/script>[ \t]*\r?\n/gm;
if (!srcRe.test(out)) throw new Error('ไม่พบ <script src> ของ src ใน index.html');
let first = true;
out = out.replace(srcRe, () => (first ? ((first = false), '__BUNDLE__\n') : ''));
out = put(out, '__BUNDLE__', `<script>\n${js}\n</` + 'script>');

// ฝังโค้ด Apps Script ลงในบล็อกที่ปุ่ม "คัดลอกโค้ด" อ่าน
out = put(out,
  /<script type="text\/plain" id="gsCode"><\/script>/,
  `<script type="text/plain" id="gsCode">\n${gs}\n</` + 'script>'
);
if (!out.includes('id="gsCode">\n/**')) throw new Error('ฝัง Code.gs ไม่สำเร็จ');

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const dest = path.join(root, 'dist', 'asset-merge.html');
fs.writeFileSync(dest, out, 'utf8');

const kb = (Buffer.byteLength(out, 'utf8') / 1024).toFixed(0);
console.log(`สร้าง dist/asset-merge.html แล้ว · ${kb} KB · css ${listed('css').length} ไฟล์ · js ${listed('src').length} ไฟล์`);
