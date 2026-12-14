/* ---------- ports ---------- */
const PORT = {hub1:'#port-hub1', hub2:'#port-hub2', hr:'#port-hr'};
const WIRE = {hub1:'#w1', hub2:'#w2', hr:'#w3'};
const kb = n => n < 1024*1024 ? (n/1024).toFixed(0)+' KB' : (n/1024/1024).toFixed(1)+' MB';

function setPort(kind, file, count, err){
  const el = $(PORT[kind]);
  el.classList.toggle('loaded', !!count && !err);
  el.classList.toggle('bad', !!err);
  el.querySelector('[data-note]').textContent = err || (file ? file.name : 'คลิกเพื่อเลือกไฟล์');
  el.querySelector('[data-cnt]').innerHTML = count
    ? `<b>${fmtInt(count)}</b><s>${file ? kb(file.size) : ''}</s>` : '';
  $(WIRE[kind]).classList.toggle('live', !!count && !err);
  const beam = $(WIRE[kind] + 'b');
  if (beam) beam.classList.toggle('live', !!count && !err);
  const ready = store.hub1 && store.hub2 && store.hr;
  $('#mergeCore').classList.toggle('ready', !!ready);
  $('#run').disabled = !ready;
  $('#st1').classList.toggle('done', !!ready);
  $('#st2').classList.toggle('on', !!ready);
}

async function accept(files){
  for (const file of files){
    try{
      log('กำลังอ่าน ' + file.name + ' …');
      await yieldUI();
      const rows = await readRows(file);
      const kind = detect(rows);
      if (!kind){ toast('แยกประเภทไฟล์ ' + file.name + ' ไม่ได้', 'err'); continue; }
      if (kind === 'hub1'){ store.hub1 = parseHub1(rows); setPort('hub1', file, store.hub1.length); }
      if (kind === 'hub2'){ store.hub2 = parseHub2(rows); setPort('hub2', file, store.hub2.size); }
      if (kind === 'hr'){ store.hr = parseHr(rows); setPort('hr', file, store.hr.size); }
      toast('อ่าน ' + kind.toUpperCase() + ' สำเร็จ', 'ok');
      log('');
    }catch(e){
      toast(file.name + ': ' + e.message, 'err');
      log(file.name + ': ' + e.message, true);
    }
  }
}
