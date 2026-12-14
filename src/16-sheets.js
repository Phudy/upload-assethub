/* ---------- push to Google Sheet ---------- */
const CORS_HELP = 'ติดต่อ Apps Script ไม่ได้ · สาเหตุที่พบบ่อย (1) เปิดไฟล์นี้แบบ file:// (2) URL ไม่ได้ลงท้าย /exec หรือ deploy ไม่ได้ตั้ง Anyone (3) เครือข่ายบล็อก script.google.com';
let gsSteps = [], gsT0 = 0, gsAbort = false, gsBusy = false;

function gsLog(msg, cls){
  const box = $('#gsLog');
  const t = new Date().toLocaleTimeString('th-TH',{hour12:false});
  const el = document.createElement('div');
  if (cls) el.className = cls;
  el.innerHTML = `<span class="ts">${t}</span><span>${esc(msg)}</span>`;
  box.appendChild(el);
  box.scrollTop = box.scrollHeight;
}
function setSteps(list){
  gsSteps = list.map(t => ({t, s:'wait', ms:0}));
  drawSteps();
}
function stepState(i, s){
  if (!gsSteps[i]) return;
  if (gsSteps[i].s === s) return;            // กันการประทับเวลาซ้ำ
  if (gsSteps[i].s === 'ok' && s === 'ok') return;
  gsSteps[i].s = s;
  if (s !== 'wait' && s !== 'run') gsSteps[i].ms = performance.now() - gsT0;
  drawSteps();
}
function drawSteps(){
  $('#gsSteps').innerHTML = gsSteps.map(x => `
    <div class="stepitem ${x.s==='wait'?'':x.s}">
      <span class="dot">${x.s==='ok'?'✓':x.s==='fail'?'✕':''}</span>
      <span>${esc(x.t)}</span>
      ${x.ms ? `<span class="t">${(x.ms/1000).toFixed(1)} วิ</span>` : ''}
    </div>`).join('');
}
function setProg(p, stage){
  const C = 351.86;
  $('#rFill').style.strokeDashoffset = (C * (1 - Math.max(0, Math.min(1, p)))).toFixed(1);
  $('#mPct').textContent = Math.round(p*100);
  if (stage) $('#mStage').textContent = stage;
  const el = performance.now() - gsT0;
  $('#mElapsed').textContent = (el/1000).toFixed(1);
  $('#mEta').textContent = (p > 0.03 && p < 1) ? ((el/p - el)/1000).toFixed(0)+' วิ' : '—';
}

async function gsPost(url, payload){
  if ($('#gsNoCors').checked){
    await fetch(url, {method:'POST', mode:'no-cors', body: JSON.stringify(payload)});
    return {ok:true, unverified:true};
  }
  let res;
  try {
    // ไม่ตั้ง Content-Type เพื่อให้เป็น simple request ไม่ต้องทำ CORS preflight
    res = await fetch(url, {method:'POST', body: JSON.stringify(payload), redirect:'follow'});
  } catch(e){
    const err = new Error(CORS_HELP); err.cors = true; throw err;
  }
  const txt = await res.text();
  let j;
  try { j = JSON.parse(txt); }
  catch(e){ throw new Error('ตอบกลับผิดรูปแบบ · ตรวจว่า Deploy แบบ Anyone แล้วหรือยัง'); }
  if (!j.ok) throw new Error(j.error || 'Apps Script แจ้งข้อผิดพลาด');
  return j;
}
async function gsPostRetry(url, payload, label){
  try { return await gsPost(url, payload); }
  catch(e){
    if (e.cors) throw e;
    gsLog(label + ' พลาด กำลังลองใหม่ · ' + e.message, 'err');
    await new Promise(r => setTimeout(r, 1500));
    return gsPost(url, payload);
  }
}

function fingerprint(str){
  const bytes = new TextEncoder().encode(str);
  let h = 0x811c9dc5;
  for (let i=0;i<bytes.length;i++){
    h = (h ^ bytes[i]) >>> 0;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return ('0000000' + h.toString(16)).slice(-8);
}

async function gsTest(){
  const url = $('#gsUrl').value.trim();
  const out = (m, c) => { const el = $('#cfgLog'); el.className = 'log' + (c==='err'?' err':''); el.textContent = m; };
  if (!url){ out('ยังไม่ได้กรอก Web App URL','err'); return; }
  if (!/\/exec$/.test(url)){ out('URL ต้องลงท้ายด้วย /exec · ถ้าลงท้าย /dev คือลิงก์ทดสอบ ใช้ไม่ได้','err'); return; }
  out('กำลังทดสอบ …');
  try{
    const j = JSON.parse(await (await fetch(url)).text());
    if (!j.ok){ out('สคริปต์ตอบ: ' + (j.error||''), 'err'); toast('สคริปต์ตอบกลับผิดพลาด','err'); return; }

    const mine = $('#gsToken').value.trim();
    const notes = [];
    if (j.secretFp === undefined){
      notes.push('สคริปต์ที่ deploy ไว้เป็นเวอร์ชันเก่า ยังไม่รองรับโหมดเร็วและการเทียบรหัสลับ · ไปที่ Deploy → Manage deployments → Version = New version');
    } else if (j.isDefault){
      notes.push('สคริปต์ยังใช้ SECRET ค่าเริ่มต้นที่ยังไม่ได้แก้');
    } else if (!mine){
      notes.push('ยังไม่ได้กรอกรหัสลับในแอป');
    } else if (fingerprint(mine) === j.secretFp){
      notes.push('รหัสลับตรงกับที่ deploy ไว้');
    } else {
      notes.push(`รหัสลับไม่ตรงกับเวอร์ชันที่ deploy อยู่ · ในสคริปต์ยาว ${j.secretLen} ตัวอักษร ที่คุณกรอกยาว ${mine.length} ตัวอักษร`);
      notes.push(j.secretLen === mine.length
        ? 'ยาวเท่ากันแต่ไม่ตรง อาจมีอักขระต่างกันหรือ deploy ยังเป็นเวอร์ชันเก่า'
        : 'ความยาวไม่เท่ากัน แปลว่าคนละรหัสแน่นอน');
    }
    const bad = /ไม่ตรง|เก่า|ค่าเริ่มต้น|ยังไม่ได้กรอก/.test(notes[0]);
    out('เชื่อมต่อสำเร็จ · ' + notes.join(' · '), bad ? 'err' : '');
    toast(bad ? 'เชื่อมต่อได้ แต่รหัสลับมีปัญหา' : 'พร้อมนำเข้า', bad ? 'err' : 'ok');
    fetchLast();
    toast(j.ok ? 'เชื่อมต่อได้' : 'สคริปต์ตอบกลับผิดพลาด', j.ok ? 'ok' : 'err');
  }catch(e){
    out(CORS_HELP + ' · ลองเปิด URL ในแท็บใหม่ ถ้าขึ้น ok:true แปลว่าติดข้อ (1) ให้ติ๊กส่งแบบไม่รอผลตอบกลับ หรือเสิร์ฟไฟล์ผ่าน http','err');
    toast('เชื่อมต่อไม่ได้', 'err');
  }
}

function agoText(iso){
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const m = Math.round((Date.now() - d.getTime())/60000);
  if (m < 1) return 'เมื่อครู่นี้';
  if (m < 60) return m + ' นาทีที่แล้ว';
  const h = Math.round(m/60);
  if (h < 24) return h + ' ชั่วโมงที่แล้ว';
  const day = Math.round(h/24);
  return day === 1 ? 'เมื่อวาน' : day + ' วันที่แล้ว';
}
function stampText(l){
  const d = new Date(l.at);
  const when = isNaN(d) ? String(l.at)
    : d.toLocaleString('th-TH',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
  return `${l.user} · ${when} น. · ${fmtInt(l.rows)} แถว · ${agoText(l.at)}`;
}
function showLast(l){
  const box = $('#lastBox');
  if (!l){ box.style.display = 'none'; return; }
  box.style.display = '';
  $('#lastTxt').textContent = stampText(l);
}
async function fetchLast(){
  const url = $('#gsUrl').value.trim();
  if (!url || $('#gsNoCors').checked) return null;
  try{
    const j = await gsPost(url, {token: $('#gsToken').value.trim(), mode:'info'});
    showLast(j.last || null);
    return j.last || null;
  }catch(e){ return null; }
}

function tsvOf(header, rows){
  const clean = v => {
    if (typeof v === 'number') return String(v);
    const t = String(v ?? '');
    return /[\t\r\n]/.test(t) ? t.replace(/[\t\r\n]+/g, ' ') : t;
  };
  const out = [header.map(clean).join('\t')];
  for (let i=0;i<rows.length;i++) out.push(rows[i].map(clean).join('\t'));
  return out.join('\n');
}
const canGzip = () => typeof CompressionStream !== 'undefined';
async function gzipText(text){
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
function toBase64(u8){
  let s = '';
  const CH = 0x8000;
  for (let i=0;i<u8.length;i+=CH) s += String.fromCharCode.apply(null, u8.subarray(i, i+CH));
  return btoa(s);
}
/**
 * ส่ง payload ก้อนใหญ่ด้วย fetch เท่านั้น
 * ห้ามใช้ xhr.upload.onprogress เพราะการผูก event บน XMLHttpRequestUpload
 * ทำให้คำขอหลุดจากสถานะ simple request แล้วเบราว์เซอร์จะยิง OPTIONS ก่อน
 * ซึ่ง Apps Script ตอบไม่ได้ คำขอจึงล้มทันที
 */
async function postBig(url, payload){
  let res;
  try {
    res = await fetch(url, {method:'POST', body: JSON.stringify(payload), redirect:'follow'});
  } catch(e){
    const err = new Error(CORS_HELP); err.cors = true; throw err;
  }
  const txt = await res.text();
  let j;
  try { j = JSON.parse(txt); }
  catch(e){ throw new Error('ตอบกลับผิดรูปแบบ · ตรวจว่า Deploy แบบ Anyone แล้วหรือยัง'); }
  if (!j.ok){
    if (/ไม่รู้จักคำสั่ง/.test(j.error || ''))
      throw new Error('สคริปต์ยังเป็นเวอร์ชันเก่า ไม่รู้จักโหมดเร็ว · ไปที่ Deploy → Manage deployments → Version = New version');
    throw new Error(j.error || 'Apps Script แจ้งข้อผิดพลาด');
  }
  return j;
}

/** ส่งทั้งชุดครั้งเดียว: TSV → gzip → base64 → Apps Script เขียนลงชีตฝั่งเซิร์ฟเวอร์ */
async function pushBulk(url, token, sheet, rows, me, blind){
  stepState(0,'run');
  setProg(0.02, 'กำลังเตรียมข้อมูล');
  await yieldUI();
  const tsv = tsvOf(COLS, rows);
  gsLog(`สร้างตาราง ${fmtInt(rows.length)} แถว · ${(tsv.length/1048576).toFixed(1)} MB`);
  setProg(0.06, 'กำลังบีบอัด');
  await yieldUI();
  const gz = await gzipText(tsv);
  const b64 = toBase64(gz);
  gsLog(`บีบอัดเหลือ ${(gz.length/1048576).toFixed(2)} MB · ส่งจริง ${(b64.length/1048576).toFixed(2)} MB`, 'ok');
  stepState(0,'ok');

  stepState(1,'run');
  setProg(0.12, 'กำลังอัปโหลด');
  const payload = {token, sheet, mode:'bulk', user: me, gz: b64, num: NUMCOLS, money: MONEYCOLS};

  if (blind){
    await fetch(url, {method:'POST', mode:'no-cors', body: JSON.stringify(payload)});
    stepState(1,'ok'); stepState(2,'ok');
    setProg(1);
    return {ok:true, unverified:true};
  }

  // เบราว์เซอร์ไม่ยอมให้อ่านความคืบหน้าขาขึ้นโดยไม่ทำให้คำขอต้อง preflight
  // จึงประเมินจากเวลาที่ผ่านไปเทียบกับขนาดไฟล์แทน
  const mb = b64.length / 1048576;
  const upSec = Math.max(4, mb * 2.2);
  const t0 = performance.now();
  let phase = 'up';
  const tick = setInterval(() => {
    const el = (performance.now() - t0) / 1000;
    if (phase === 'up'){
      const p = Math.min(0.98, el / upSec);
      setProg(0.12 + p * 0.5, `กำลังอัปโหลด ${(mb*p).toFixed(1)} / ${mb.toFixed(1)} MB`);
      if (p >= 0.98){
        phase = 'srv';
        stepState(1,'ok'); stepState(2,'run');
        gsLog('อัปโหลดเสร็จ กำลังรอ Google เขียนลงชีต');
      }
    } else {
      const q = Number($('#mPct').textContent) / 100;
      setProg(Math.min(0.96, q + (0.96 - q) * 0.05), 'Google กำลังเขียนลงชีต');
    }
  }, 400);

  let fin;
  try { fin = await postBig(url, payload); }
  finally { clearInterval(tick); }

  stepState(1,'ok'); stepState(2,'ok');
  setProg(1);
  return fin;
}

function openModal(){
  $('#cursorglow').classList.remove('on');
  $('#gsModal').classList.add('on');
  $('#gsModal').setAttribute('aria-hidden','false');
}
function closeModal(){
  if (gsBusy){ if (!confirm('กำลังนำเข้าอยู่ ปิดหน้าต่างนี้จะหยุดกลางคัน ยืนยันหรือไม่')) return; gsAbort = true; }
  $('#gsModal').classList.remove('on');
  $('#gsModal').setAttribute('aria-hidden','true');
  if (fx.on) $('#cursorglow').classList.add('on');
}

async function pushToSheet(){
  const url = $('#gsUrl').value.trim();
  const token = $('#gsToken').value.trim();
  const sheet = $('#gsSheet').value.trim() || 'Data';
  if (!url){ toast('ยังไม่ได้ตั้งค่า Web App URL ที่แท็บตั้งค่า', 'err'); goTab('sheet'); return; }
  if (!view.length){ toast('ไม่มีแถวให้ส่ง', 'err'); return; }

  const me = $('#gsUser').value.trim();
  let warn = '';
  const last = await fetchLast();
  if (last){
    const hrs = (Date.now() - new Date(last.at).getTime()) / 3600000;
    if (hrs >= 0 && hrs < RECENT_HOURS){
      warn = `\n\n⚠ ${last.user} เพิ่งนำเข้าไปแล้ว ${agoText(last.at)} (${fmtInt(last.rows)} แถว)\n`
           + `การส่งครั้งนี้จะเขียนทับข้อมูลชุดนั้นทั้งหมด ควรเช็กกับทีมก่อน\n`;
    }
  }
  if (!confirm(`จะเขียนทับชีต "${sheet}" ด้วยข้อมูล ${fmtInt(view.length)} แถว${warn}\nยืนยันหรือไม่`)) return;
  if (!me && !confirm('ยังไม่ได้ตั้งชื่อผู้นำเข้าที่แท็บตั้งค่า จะบันทึกเป็น "ไม่ระบุชื่อ" ดำเนินการต่อหรือไม่')) { goTab('sheet'); return; }

  const rows = view.slice();
  const blind = $('#gsNoCors').checked;
  const fast = $('#gsMode').value === 'bulk' && canGzip();
  if ($('#gsMode').value === 'bulk' && !fast) toast('เบราว์เซอร์นี้บีบอัดไม่ได้ ใช้โหมดทีละก้อนแทน');
  const nChunks = fast ? 0 : Math.ceil(rows.length / GS_CHUNK);

  gsAbort = false; gsBusy = true;
  document.documentElement.classList.add('busy');
  $('#gsRun').disabled = true;
  $('#gsLog').innerHTML = '';
  $('#mLogBox').open = true;
  $('#mLogBox').classList.add('busy');
  $('#rFill').setAttribute('class', 'rfill');  // SVG: className อ่านอย่างเดียว
  $('#rCheck').classList.remove('on');
  if (typeof wowSyncReset === 'function') wowSyncReset();
  document.querySelector('.ringwrap').classList.remove('hide');
  $('#mChunks').textContent = nChunks || 1;
  $('#mChunk').textContent = '0';
  $('#mRows').textContent = `0 / ${fmtInt(rows.length)} แถว`;
  $('#mSub').textContent = `ปลายทางชีต "${sheet}" · ${fast ? 'โหมดเร็ว' : 'โหมดทีละก้อน'}` + (blind ? ' · ไม่รอผลตอบกลับ' : '');
  $('#mSegs').innerHTML = (!fast && nChunks <= 60) ? Array.from({length:nChunks}, () => '<i></i>').join('') : '';
  $('#mCancel').style.display = fast ? 'none' : '';
  $('#mDone').style.display = 'none';
  $('#mOpen').style.display = 'none';
  $('#mHub').style.display = 'none';
  $('#mMeta').style.display = fast ? 'none' : '';
  setSteps(fast
    ? ['เตรียมและบีบอัดข้อมูล', 'อัปโหลดขึ้น Apps Script', 'Google เขียนลงชีต']
    : ['ล้างชีตปลายทางและเขียนหัวตาราง', `ส่งข้อมูล ${fmtInt(rows.length)} แถว`, 'จัดรูปแบบและตัดแถวส่วนเกิน']);
  gsT0 = performance.now();
  setProg(0, 'กำลังเชื่อมต่อ');
  openModal();

  const segs = [...$('#mSegs').querySelectorAll('i')];
  const totalSteps = nChunks + 2;
  let fin = null;
  const finishOk = () => {
    setProg(1, blind ? 'ส่งครบแล้ว' : 'นำเข้าสำเร็จ');
    $('#rFill').setAttribute('class', 'rfill done');  // SVG: className อ่านอย่างเดียว
    setTimeout(() => {
      document.querySelector('.ringwrap').classList.add('hide');
      $('#rCheck').classList.add('on');
    }, 400);
    $('#mSub').textContent = blind
      ? `ส่งครบ ${fmtInt(rows.length)} แถวแล้ว กรุณาเปิดชีต "${sheet}" ตรวจดูว่าข้อมูลขึ้นครบ`
      : `เขียนลงชีต "${sheet}" แล้ว ${fmtInt(rows.length)} แถว ใช้เวลา ${((performance.now()-gsT0)/1000).toFixed(1)} วินาที`;
    gsLog(blind ? 'ส่งครบทุกก้อนแล้ว' : `นำเข้าสำเร็จ ${fmtInt(rows.length)} แถว`, 'ok');
    if (!blind && fin) showLast({at: fin.at || new Date().toISOString(), user: fin.user || me || 'ไม่ระบุชื่อ', rows: rows.length});
    const link = $('#gsLink').value.trim();
    if (/^https?:\/\//.test(link)){ $('#mOpen').href = link; $('#mOpen').style.display = ''; }
    const hub = $('#gsHub').value.trim() || HUB_URL;
    if (/^https?:\/\//.test(hub)){ $('#mHub').href = hub; $('#mHub').style.display = ''; }
    toast('นำเข้า Google Sheet เสร็จแล้ว', 'ok');
    if (typeof wowSynced === 'function') wowSynced(rows.length, (performance.now()-gsT0)/1000, blind);
  };
  try{
    if (blind) gsLog('โหมดส่งแบบไม่รอผลตอบกลับ · ยืนยันผลอัตโนมัติไม่ได้ ต้องเปิดชีตตรวจเอง');
    if (fast){
      gsLog(`เริ่มนำเข้าแบบเร็วไปยังชีต "${sheet}" · ${fmtInt(rows.length)} แถว`);
      fin = await pushBulk(url, token, sheet, rows, me, blind);
      finishOk();
      return;
    }
    stepState(0,'run');
    gsLog(`เริ่มนำเข้าไปยังชีต "${sheet}" · ${fmtInt(rows.length)} แถว · ${nChunks} ก้อน`);
    await gsPost(url, {token, sheet, mode:'start', header:COLS, total:rows.length, cols:COLS.length});
    stepState(0,'ok'); gsLog('ล้างชีตและเขียนหัวตารางแล้ว', 'ok');
    setProg(1/totalSteps, 'กำลังส่งข้อมูล');

    stepState(1,'run');
    for (let i=0, n=0; i<rows.length; i+=GS_CHUNK, n++){
      if (gsAbort) throw new Error('ยกเลิกโดยผู้ใช้ · ข้อมูลในชีตอาจไม่ครบ ควรส่งใหม่อีกครั้ง');
      if (segs[n]) segs[n].className = 'run';
      const chunk = rows.slice(i, i+GS_CHUNK);
      const from = i+1, to = i+chunk.length;
      setProg((n+1)/totalSteps, `กำลังส่งแถว ${fmtInt(from)}–${fmtInt(to)}`);
      await gsPostRetry(url, {token, sheet, mode:'chunk', startRow:i+2, rows:chunk}, `ก้อนที่ ${n+1}`);
      if (segs[n]) segs[n].className = 'on';
      $('#mChunk').textContent = n+1;
      $('#mRows').textContent = `${fmtInt(to)} / ${fmtInt(rows.length)} แถว`;
      gsLog(`ก้อนที่ ${n+1}/${nChunks} · แถว ${fmtInt(from)}–${fmtInt(to)} สำเร็จ`);
      setProg((n+2)/totalSteps);
    }
    stepState(1,'ok');

    stepState(2,'run'); setProg((nChunks+1)/totalSteps, 'กำลังจัดรูปแบบ');
    fin = await gsPost(url, {token, sheet, mode:'finish', total:rows.length, cols:COLS.length, user: me, money: MONEYCOLS});
    stepState(2,'ok');

    finishOk();
  }catch(e){
    const i = gsSteps.findIndex(x => x.s === 'run');
    if (i >= 0) stepState(i,'fail');
    $('#rFill').setAttribute('class', 'rfill fail');  // SVG: className อ่านอย่างเดียว
    $('#mStage').textContent = gsAbort ? 'ยกเลิกแล้ว' : 'นำเข้าไม่สำเร็จ';
    const n = $('#gsToken').value.trim().length;
    $('#mSub').textContent = /รหัสลับ/.test(e.message)
      ? `${e.message} · รหัสลับที่ส่งไปยาว ${n} ตัวอักษร ตรวจที่แท็บตั้งค่าว่าตรงกับ SECRET ในสคริปต์`
      : e.message;
    gsLog(e.message, 'err');
    toast(gsAbort ? 'ยกเลิกการนำเข้า' : 'นำเข้าไม่สำเร็จ', 'err');
  }finally{
    gsBusy = false;
    document.documentElement.classList.remove('busy');
    $('#mLogBox').classList.remove('busy');
    $('#gsRun').disabled = false;
    $('#mCancel').style.display = 'none';
    $('#mDone').style.display = '';
  }
}
