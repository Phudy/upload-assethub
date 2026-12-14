/* ---------- utils ---------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const fmtInt = n => n.toLocaleString('en-US');
const fmtMoney = n => n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const fmtShort = n => {
  const a = Math.abs(n);
  if (a >= 1e9) return (n/1e9).toFixed(2)+' พันล้าน';
  if (a >= 1e6) return (n/1e6).toFixed(1)+' ล้าน';
  if (a >= 1e3) return (n/1e3).toFixed(0)+'K';
  return n.toFixed(0);
};
const toNum = s => {
  if (typeof s === 'number') return s;
  const t = String(s||'').replace(/[, \u00a0]/g,'').trim();
  if (!t) return 0;
  const v = Number(t);
  return isNaN(v) ? 0 : v;
};
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const yieldUI = () => new Promise(r => setTimeout(r, 16));
const yearOf = d => { const m = /(\d{4})\s*$/.exec(String(d||'')); return m ? m[1] : ''; };

function toast(msg, cls){
  const el = document.createElement('div');
  el.className = 'toast' + (cls ? ' ' + cls : '');
  const ico = cls === 'ok' ? '✓' : cls === 'err' ? '!' : 'i';
  el.innerHTML = `<span class="ti">${ico}</span><span></span><i class="tt"></i>`;
  el.children[1].textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => el.classList.add('out'), 3600);
  setTimeout(() => el.remove(), 4000);
}
function log(msg, err){ const el = $('#log'); el.className = 'log' + (err ? ' err' : ''); el.textContent = msg || ''; }
const setPb = p => { $('#pb').style.width = Math.round(p*100)+'%'; };
