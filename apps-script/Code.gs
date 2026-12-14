/**
 * รับข้อมูลจาก "ระบบสร้างข้อมูล Asset Hub" มาเขียนลงชีตปลายทาง
 * พร้อมบันทึกว่าใครนำเข้าเมื่อไรไว้ในชีต _ImportLog
 *
 * ติดตั้งครั้งเดียว
 *  1. เปิดไฟล์ Google Sheet ปลายทาง → เมนู Extensions → Apps Script
 *  2. ลบโค้ดเดิมใน Code.gs ทิ้ง แล้ววางไฟล์นี้ลงไป
 *  3. แก้ SECRET เป็นรหัสลับของคุณเอง แล้วกดบันทึก
 *  4. Deploy → New deployment → Select type = Web app
 *       Execute as     : Me
 *       Who has access : Anyone
 *     กด Deploy แล้วกด Authorize access อนุญาตสิทธิ์ตามที่ระบบถาม
 *  5. คัดลอก Web app URL ที่ลงท้ายด้วย /exec ไปกรอกในแอป พร้อมรหัสลับ
 *
 * แก้โค้ดครั้งใด ต้อง Deploy → Manage deployments → Version = New version
 * ไม่เช่นนั้น URL เดิมจะยังรันโค้ดชุดเก่า
 */

const SECRET = 'เปลี่ยนรหัสนี้ก่อนใช้งาน';

/** ชีตบันทึกประวัติการนำเข้า สร้างให้อัตโนมัติ */
const LOG_SHEET = '_ImportLog';

/** คอลัมน์ยอดเงินที่ต้องจัดรูปแบบ #,##0.00 นับจาก 1 คือ J, K, L
 *  แอปจะส่งค่านี้มาด้วยทุกครั้ง ค่าตรงนี้ใช้เป็นค่าสำรองเท่านั้น */
const MONEY_COLS = [10, 11, 12];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const req = JSON.parse(e.postData.contents);
    if (req.token !== SECRET) return reply({ ok: false, error: 'รหัสลับไม่ถูกต้อง' });

    const ss = SpreadsheetApp.getActive();

    // อ่านประวัติการนำเข้าล่าสุด ไม่ต้องรอ lock
    if (req.mode === 'info') return reply({ ok: true, last: lastImport(ss) });

    if (!lock.tryLock(30000)) return reply({ ok: false, error: 'มีการนำเข้าอื่นทำงานอยู่ ลองใหม่อีกครั้ง' });

    const name = req.sheet || 'Data';
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);

    if (req.mode === 'bulk') return reply(bulk(ss, sh, req));
    if (req.mode === 'start') return reply(start(sh, req));
    if (req.mode === 'chunk') return reply(chunk(sh, req));
    if (req.mode === 'finish') return reply(finish(ss, sh, req));
    return reply({ ok: false, error: 'ไม่รู้จักคำสั่ง ' + req.mode });

  } catch (err) {
    return reply({ ok: false, error: String((err && err.message) || err) });
  } finally {
    lock.releaseLock();
  }
}

/**
 * เปิดด้วยเบราว์เซอร์เพื่อทดสอบว่า deploy สำเร็จ
 * คืนลายนิ้วมือของ SECRET ที่เวอร์ชันนี้ถืออยู่ ไม่ได้คืนตัวรหัสจริง
 * แอปจะคำนวณลายนิ้วมือของรหัสที่คุณกรอกด้วยสูตรเดียวกันแล้วเทียบให้
 */
function doGet() {
  return reply({
    ok: true,
    message: 'พร้อมรับข้อมูล',
    api: 2,                         // 2 = รองรับโหมดเร็ว bulk
    secretLen: String(SECRET).length,
    secretFp: fingerprint(String(SECRET)),
    isDefault: String(SECRET) === 'เปลี่ยนรหัสนี้ก่อนใช้งาน'
  });
}

/** FNV-1a 32 บิต เขียนให้เหมือนกันทั้งฝั่งสคริปต์และฝั่งเบราว์เซอร์ */
function fingerprint(s) {
  const bytes = Utilities.newBlob(s).getBytes();   // UTF-8
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h = (h ^ (bytes[i] & 0xff)) >>> 0;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return ('0000000' + h.toString(16)).slice(-8);
}

/** ล้างชีตเดิม ขยายขนาดให้พอ แล้วเขียนหัวตาราง */
function start(sh, req) {
  const need = Number(req.total) + 1;
  const cols = Number(req.cols);

  sh.clearContents();
  sh.clearFormats();
  sh.getRange(1, 1).clearNote();

  if (sh.getMaxRows() < need) sh.insertRowsAfter(sh.getMaxRows(), need - sh.getMaxRows());
  if (sh.getMaxColumns() < cols) sh.insertColumnsAfter(sh.getMaxColumns(), cols - sh.getMaxColumns());

  sh.getRange(1, 1, 1, req.header.length).setValues([req.header]).setFontWeight('bold');
  sh.setFrozenRows(1);
  SpreadsheetApp.flush();
  return { ok: true, maxRows: sh.getMaxRows() };
}

/** เขียนข้อมูลหนึ่งก้อนลงตำแหน่งที่กำหนด */
function chunk(sh, req) {
  const rows = req.rows;
  if (!rows || !rows.length) return { ok: true, written: 0 };
  sh.getRange(req.startRow, 1, rows.length, rows[0].length).setValues(rows);
  SpreadsheetApp.flush();
  return { ok: true, written: rows.length, startRow: req.startRow };
}

/**
 * โหมดเร็ว: รับข้อมูลทั้งชุดเป็น TSV ที่ถูก gzip แล้ว base64 มาในครั้งเดียว
 * คลายไฟล์แล้วเขียนลงชีตเป็นบล็อกใหญ่ ไม่ต้องยิงหลายรอบจากเบราว์เซอร์
 */
function bulk(ss, sh, req) {
  const blob = Utilities.newBlob(Utilities.base64Decode(req.gz), 'application/x-gzip', 'data.gz');
  const lines = Utilities.ungzip(blob).getDataAsString('UTF-8').split('\n');
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  if (lines.length < 2) return { ok: false, error: 'ไม่พบข้อมูลในไฟล์ที่ส่งมา' };

  const header = lines[0].split('\t');
  const total = lines.length - 1;
  const cols = header.length;

  const isNum = {};
  (req.num || []).forEach(function (i) { isNum[i] = true; });

  sh.clearContents();
  sh.clearFormats();
  sh.getRange(1, 1).clearNote();

  const need = total + 1;
  if (sh.getMaxRows() < need) sh.insertRowsAfter(sh.getMaxRows(), need - sh.getMaxRows());
  if (sh.getMaxColumns() < cols) sh.insertColumnsAfter(sh.getMaxColumns(), cols - sh.getMaxColumns());

  sh.getRange(1, 1, 1, cols).setValues([header]).setFontWeight('bold');
  sh.setFrozenRows(1);

  // เขียนทีละบล็อกใหญ่ เพื่อไม่ให้กินหน่วยความจำเกิน
  const BLOCK = 25000;   // แถวต่อการเขียนหนึ่งครั้ง ลดลงถ้าเจอ error หน่วยความจำ
  for (var s = 1; s <= total; s += BLOCK) {
    var e = Math.min(total, s + BLOCK - 1);
    var block = [];
    for (var i = s; i <= e; i++) {
      var f = lines[i].split('\t');
      var row = new Array(cols);
      for (var c = 0; c < cols; c++) {
        var v = f[c] === undefined ? '' : f[c];
        if (isNum[c] && v !== '') {
          var n = Number(v);
          row[c] = isFinite(n) ? n : v;   // ถ้าแปลงไม่ได้ ปล่อยเป็นข้อความให้เห็นปัญหา แทนที่จะกลายเป็น 0 เงียบ ๆ
        } else {
          row[c] = v;
        }
      }
      block.push(row);
      lines[i] = null;
    }
    sh.getRange(s + 1, 1, block.length, cols).setValues(block);
  }

  return finish(ss, sh, { total: total, user: req.user, money: req.money });
}

/** ตัดแถวส่วนเกิน จัดรูปแบบ แล้วประทับว่าใครนำเข้าเมื่อไร */
function finish(ss, sh, req) {
  const total = Number(req.total);
  const last = total + 1;

  const extra = sh.getMaxRows() - last;
  if (extra > 0) sh.deleteRows(last + 1, extra);

  const money = (req.money && req.money.length) ? req.money : MONEY_COLS;
  if (total > 0 && money.length) {
    // ถ้าคอลัมน์ยอดเงินติดกัน สั่งครั้งเดียวจบ เร็วกว่าสั่งทีละคอลัมน์
    const lo = Math.min.apply(null, money);
    const hi = Math.max.apply(null, money);
    if (hi - lo + 1 === money.length) {
      sh.getRange(2, lo, total, money.length).setNumberFormat('#,##0.00').setHorizontalAlignment('right');
    } else {
      money.forEach(function (c) {
        sh.getRange(2, c, total, 1).setNumberFormat('#,##0.00').setHorizontalAlignment('right');
      });
    }
  }

  const at = new Date();
  const user = String(req.user || '').trim() || 'ไม่ระบุชื่อ';
  const when = Utilities.formatDate(at, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm');

  // ประทับไว้เป็นโน้ตบนเซลล์ A1 ของชีตข้อมูล ชี้เมาส์ค้างก็เห็น
  sh.getRange(1, 1).setNote(
    'นำเข้าล่าสุดโดย ' + user + '\n' + when + ' น.\n' + total.toLocaleString() + ' แถว'
  );

  // บันทึกลงชีตประวัติ
  const log = ss.getSheetByName(LOG_SHEET) || ss.insertSheet(LOG_SHEET);
  if (log.getLastRow() === 0) {
    log.getRange(1, 1, 1, 4).setValues([['เวลา', 'ผู้นำเข้า', 'ชีตปลายทาง', 'จำนวนแถว']]).setFontWeight('bold');
    log.setFrozenRows(1);
  }
  log.appendRow([at, user, sh.getName(), total]);

  SpreadsheetApp.flush();
  return { ok: true, rows: total, user: user, at: at.toISOString() };
}

/** คืนข้อมูลการนำเข้าครั้งล่าสุดจากชีตประวัติ */
function lastImport(ss) {
  const log = ss.getSheetByName(LOG_SHEET);
  if (!log || log.getLastRow() < 2) return null;
  const r = log.getRange(log.getLastRow(), 1, 1, 4).getValues()[0];
  return {
    at: r[0] instanceof Date ? r[0].toISOString() : String(r[0]),
    user: String(r[1]),
    sheet: String(r[2]),
    rows: Number(r[3]) || 0
  };
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
