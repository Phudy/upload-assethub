/* ---------- dashboard ---------- */
const PIE = ['#8B5CF6','#34D399','#F59E0B','#38BDF8','#FB7185','#A78BFA','#22D3EE','#FBBF24','#F472B6','#4ADE80'];

function renderDash(){
  const rows = view;
  let sa=0, sd=0, sb=0, owned=0;
  for (const r of rows){ sa+=r[9]; sd+=r[10]; sb+=r[11]; if (r[13]) owned++; }
  const depRate = sa ? Math.abs(sd)/sa*100 : 0;

  $('#kpis').innerHTML = [
    ['','รายการสินทรัพย์', fmtInt(rows.length), rows.length !== merged.length ? `กรองจากทั้งหมด ${fmtInt(merged.length)}` : 'ทุกรายการ'],
    ['info','มูลค่าการได้มา', fmtShort(sa), fmtMoney(sa)+' บาท'],
    ['amber','ค่าเสื่อมสะสม', fmtShort(sd), 'คิดเป็น '+depRate.toFixed(1)+'% ของมูลค่าการได้มา'],
    ['ok','มูลค่าตามบัญชี', fmtShort(sb), fmtMoney(sb)+' บาท'],
    ['','ระบุผู้ครอบครอง', fmtInt(owned), rows.length ? (owned/rows.length*100).toFixed(1)+'% ของรายการ' : '—'],
    ['','ศูนย์ต้นทุนที่เกี่ยวข้อง', fmtInt(agg(rows,1).size), 'หน่วยงานที่มีสินทรัพย์'],
  ].map(([c,k,v,d]) => `<div class="kpi ${c}"><div class="k">${k}</div><div class="v ${String(v).length>10?'sm':''}">${v}</div><div class="d">${esc(d)}</div></div>`).join('');

  // donut ตามสถานะ
  const st = [...agg(rows,19).entries()].sort((a,b)=>b[1][0]-a[1][0]).slice(0,8);
  const tot = st.reduce((s,x)=>s+x[1][0],0) || 1;
  let acc = 0, arcs = '';
  st.forEach(([k,v],i) => {
    const frac = v[0]/tot, r = 54, C = 2*Math.PI*r;
    arcs += `<circle cx="70" cy="70" r="${r}" fill="none" stroke="${PIE[i%PIE.length]}" stroke-width="20"
      stroke-dasharray="${(frac*C).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-acc*C).toFixed(2)}"
      transform="rotate(-90 70 70)"><title>${esc(k)}</title></circle>`;
    acc += frac;
  });
  $('#donut').innerHTML = `<svg width="140" height="140" viewBox="0 0 140 140">${arcs}
    <text x="70" y="66" text-anchor="middle" font-family="IBM Plex Mono" font-size="17" fill="var(--text)">${fmtInt(rows.length)}</text>
    <text x="70" y="83" text-anchor="middle" font-size="10" fill="var(--muted)">รายการ</text></svg>`;
  $('#donutLegend').innerHTML = st.map(([k,v],i) =>
    `<div class="lg"><i style="background:${PIE[i%PIE.length]}"></i><span>${esc(k)}</span><b>${fmtInt(v[0])}</b></div>`).join('');

  bars('#topClass', agg(rows,21), 3, v => fmtShort(v));
  bars('#topCc', agg(rows,2), 3, v => fmtShort(v));

  const yr = new Map();
  for (const r of rows){ const y = yearOf(r[8]); if (!y) continue; yr.set(y, (yr.get(y)||[0,0,0,0])); const e = yr.get(y); e[0]++; e[1]+=r[9]; e[3]+=r[11]; }
  const ys = [...yr.entries()].sort((a,b)=>b[0].localeCompare(a[0])).slice(0,10);
  bars('#byYear', new Map(ys), 1, v => fmtShort(v), true);
}

function bars(sel, map, metric, fmt, keepOrder){
  let items = [...map.entries()].map(([k,v]) => [k, Math.abs(v[metric]), v[0]]);
  if (!keepOrder) items.sort((a,b)=>b[1]-a[1]);
  items = items.slice(0,10);
  const max = Math.max(...items.map(x=>x[1]), 1);
  $(sel).innerHTML = items.length ? items.map(([k,v,n]) => `
    <div class="brow">
      <span class="lb" title="${esc(k)}">${esc(k)}</span>
      <span class="vl">${fmt(v)} · ${fmtInt(n)} รายการ</span>
      <span class="btrack"><i style="width:${(v/max*100).toFixed(1)}%"></i></span>
    </div>`).join('') : '<div class="cap">ไม่มีข้อมูล</div>';
}
