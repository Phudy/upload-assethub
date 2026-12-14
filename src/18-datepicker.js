/* ---------- data date picker ---------- */
const TH_MONTH = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน',
                  'กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
const TH_ABBR  = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.',
                  'ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const ddState = {be: 0, m: 0, fmt: 'slash', view: 0};

/** จำนวนวันของเดือน m (0-11) ในปี พ.ศ. be — รองรับปีอธิกสุรทิน */
const lastDay = (be, m) => new Date(be - 543, m + 1, 0).getDate();

function ddFormat(be, m, fmt){
  const d = lastDay(be, m);
  return fmt === 'long' ? `${d} ${TH_MONTH[m]} ${be}` : `${d}/${m+1}/${be}`;
}
function ddApply(){
  const {be, m, fmt} = ddState;
  const raw = ddFormat(be, m, fmt);
  $('#dataDate').value = raw;
  $('#ddLong').textContent = ddFormat(be, m, 'long');
  $('#ddRaw').textContent = fmt === 'long' ? 'บันทึกเป็น ' + raw : raw;
}
function ddRenderGrid(){
  const now = new Date();
  const nowBe = now.getFullYear() + 543, nowM = now.getMonth();
  $('#ddYear').textContent = ddState.view;
  $('#ddGrid').innerHTML = TH_ABBR.map((ab, i) => {
    const on = ddState.view === ddState.be && i === ddState.m;
    const isNow = ddState.view === nowBe && i === nowM;
    return `<button type="button" class="ddm ${on?'on':''} ${isNow?'now':''}" data-m="${i}"
      style="animation-delay:${i*18}ms"><b>${ab}</b><em>${lastDay(ddState.view, i)} วัน</em></button>`;
  }).join('');
  $('#ddGrid').querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
    ddState.m = +b.dataset.m; ddState.be = ddState.view;
    ddApply(); ddRenderGrid();
    setTimeout(ddClose, 160);
  });
}
function ddOpen(){ $('.ddfield').classList.add('open'); ddState.view = ddState.be; ddRenderGrid(); }
function ddClose(){ $('.ddfield').classList.remove('open'); }
function ddSetMonthsAgo(n){
  const d = new Date();
  d.setDate(1); d.setMonth(d.getMonth() - n);
  ddState.be = d.getFullYear() + 543;
  ddState.m = d.getMonth();
  ddState.view = ddState.be;
  ddApply(); ddRenderGrid();
}

function initDatePicker(){
  ddSetMonthsAgo(1);                 // ตั้งต้นที่สิ้นเดือนที่ผ่านมา
  $('#ddBtn').onclick = e => { e.stopPropagation(); $('.ddfield').classList.contains('open') ? ddClose() : ddOpen(); };
  $('#ddPrev').onclick = () => { ddState.view--; ddRenderGrid(); };
  $('#ddNext').onclick = () => { ddState.view++; ddRenderGrid(); };
  $('#ddPop').addEventListener('click', e => e.stopPropagation());
  document.addEventListener('click', e => { if (!e.target.closest('.ddfield')) ddClose(); });
  $('#ddSeg').querySelectorAll('[data-f]').forEach(b => b.onclick = () => {
    $('#ddSeg').querySelectorAll('[data-f]').forEach(x => x.classList.remove('on'));
    b.classList.add('on');
    ddState.fmt = b.dataset.f;
    ddApply();
  });
  $('#ddPop').querySelectorAll('[data-q]').forEach(b => b.onclick = () => ddSetMonthsAgo(b.dataset.q === 'prev' ? 1 : 0));
  $('#ddType').onclick = () => {
    const f = $('.ddfield');
    const manual = f.classList.toggle('manual');
    ddClose();
    if (manual){ $('#dataDate').focus(); $('#ddType').textContent = 'กลับไปเลือกเดือน'; }
    else { $('#ddType').textContent = 'พิมพ์เอง'; ddApply(); }
  };
}
