/* ---------- merge ---------- */
function merge(){
  const dd = $('#dataDate').value.trim();
  const {costCenter, status, assetClass} = MASTERS;
  const rows = [];
  const ccSet = new Set(), hrSet = new Set();
  const noHub2 = [], badHr = [], badCc = [], noOwner = [], zeroBook = [];
  let sumA = 0, sumD = 0, sumB = 0;

  for (const r of store.hub1){
    const cc = String(r[1]||'').trim();
    const asset = String(r[3]||'').trim();
    const sno = String(r[4]||'').trim();
    const assno = asset + '-' + sno;
    const pers = String(r[12]||'').trim();

    const h2 = store.hub2.get(assno);
    const ev2 = h2 ? h2[0] : '';
    const cls = h2 ? h2[1] : '';
    const hr = pers ? store.hr.get(pers) : null;

    const a = toNum(r[9]), d = toNum(r[10]), b = toNum(r[11]);
    sumA += a; sumD += d; sumB += b;

    const row = [
      String(r[0]||'').trim(), cc, costCenter[cc] || '',
      Number(asset), Number(sno), String(r[5]||'').trim(),
      String(r[6]||'').trim(), String(r[7]||'').trim(), String(r[8]||'').trim(),
      a, d, b,
      pers ? Number(pers) : '',
      hr ? hr[0] : '', hr ? hr[1] : '', hr ? hr[2] : '',
      dd, assno, ev2, status[ev2] || '', cls, assetClass[cls] || ''
    ];
    rows.push(row);

    if (!h2) noHub2.push(row);
    if (pers && !hr){ hrSet.add(pers); badHr.push(row); }
    if (!pers) noOwner.push(row);
    if (cc && !(cc in costCenter)){ ccSet.add(cc); badCc.push(row); }
    if (a > 0 && b === 0) zeroBook.push(row);
  }
  return {rows, noHub2, badHr, badCc, noOwner, zeroBook,
          ccCodes:[...ccSet], hrCodes:[...hrSet], sumA, sumD, sumB};
}

/* ---------- aggregation ---------- */
function agg(rows, col){
  const m = new Map();
  for (const r of rows){
    const k = r[col] === '' || r[col] == null ? '(ไม่ระบุ)' : String(r[col]);
    let e = m.get(k);
    if (!e){ e = [0,0,0,0]; m.set(k, e); }
    e[0]++; e[1] += r[9]; e[2] += r[10]; e[3] += r[11];
  }
  return m;
}
