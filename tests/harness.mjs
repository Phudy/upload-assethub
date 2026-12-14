/**
 * ฮาร์เนสสำหรับเทสตรรกะล้วน ไม่ต้องใช้ jsdom หรือ dependency ใด ๆ
 *
 * โหลดเฉพาะโมดูลที่ไม่แตะ DOM (schema, utils, parse, merge) มารันในแซนด์บ็อกซ์
 * ของ node แล้วคืนฟังก์ชันออกมาให้เทสเรียกตรง ๆ
 *
 * โมดูลเหล่านี้เป็น classic script ที่แชร์ขอบเขต global กัน จึงต่อสตริงกันได้เลย
 * ขอแค่เรียงตามลำดับเลขหน้าชื่อไฟล์
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const PURE = ['02-masters.js', '03-schema.js', '04-utils.js', '05-parse.js', '07-merge.js'];

/** สตับ DOM เท่าที่โมดูลตรรกะต้องใช้ · merge() อ่านค่า #dataDate ช่องเดียว */
function makeStubs(dataDate) {
  const el = () => ({
    value: dataDate,
    textContent: '',
    className: '',
    style: {},
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    querySelector: el,
    querySelectorAll: () => [],
    addEventListener() {},
    appendChild() {},
    setAttribute() {},
  });
  return {
    document: { querySelector: el, querySelectorAll: () => [], createElement: el, addEventListener() {} },
    window: { addEventListener() {} },
    matchMedia: () => ({ matches: false }),
    console,
    TextDecoder,
    TextEncoder,
    performance,
  };
}

export function loadLogic({ dataDate = '31/8/2569' } = {}) {
  const code = PURE.map(f => fs.readFileSync(path.join(root, 'src', f), 'utf8')).join('\n');
  const ctx = vm.createContext(makeStubs(dataDate));
  vm.runInContext(code, ctx, { filename: 'bundle-logic.js' });
  // ดึงของที่ประกาศด้วย const/let ออกมาผ่าน eval ในบริบทเดียวกัน
  const grab = name => vm.runInContext(name, ctx);
  return {
    ctx,
    eval: expr => vm.runInContext(expr, ctx),
    COLS: grab('COLS'),
    NUMCOLS: grab('NUMCOLS'),
    MONEYCOLS: grab('MONEYCOLS'),
    MASTERS: grab('MASTERS'),
    store: grab('store'),
    detect: grab('detect'),
    parseHub1: grab('parseHub1'),
    parseHub2: grab('parseHub2'),
    parseHr: grab('parseHr'),
    merge: grab('merge'),
    agg: grab('agg'),
    toNum: grab('toNum'),
    yearOf: grab('yearOf'),
    splitRow: grab('splitRow'),
    decodeText: grab('decodeText'),
  };
}

/** โหลด fixture ที่เก็บเป็น array of rows ใน JSON */
export function rows(name) {
  return JSON.parse(fs.readFileSync(path.join(root, 'fixtures', name), 'utf8'));
}

export const fixtureExists = name => fs.existsSync(path.join(root, 'fixtures', name));
