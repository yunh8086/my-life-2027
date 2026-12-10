// 공통 유틸리티 ---------------------------------------------------------
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const pad = (n) => String(n).padStart(2, '0');
export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

// 날짜는 모두 'YYYY-MM-DD' 문자열로 다룹니다.
export const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
export const addMonths = (s, n) => { const d = parse(s); d.setDate(1); d.setMonth(d.getMonth() + n); return ymd(d); };
const utc = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const diffDays = (from, to) => Math.round((utc(to) - utc(from)) / 86400000);
export const ddayLabel = (target, from = ymd()) => {
  const n = diffDays(from, target);
  return n === 0 ? 'D-DAY' : n > 0 ? `D-${n}` : `D+${-n}`;
};
export const monthRange = (s) => {
  const d = parse(s);
  return [ymd(new Date(d.getFullYear(), d.getMonth(), 1)), ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0))];
};
export const weekStart = (s) => { const d = parse(s); d.setDate(d.getDate() - d.getDay()); return ymd(d); };
export const monthMatrix = (y, m0) => {
  const first = new Date(y, m0, 1);
  const start = new Date(y, m0, 1 - first.getDay());
  return Array.from({ length: 42 }, (_, i) => ymd(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)));
};
export const fmtK = (s) => { const d = parse(s); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})`; };
export const fmtDot = (s) => (s ? s.slice(0, 7).replace('-', '.') : '');
export const won = (n) => (Number(n) || 0).toLocaleString('ko-KR') + '원';
export const nn = (v) => (v === '' || v === undefined ? null : v);

export function formObj(form) {
  const o = {};
  new FormData(form).forEach((v, k) => { o[k] = typeof v === 'string' ? v.trim() : v; });
  form.querySelectorAll('input[type=checkbox][name]').forEach((c) => { o[c.name] = c.checked; });
  return o;
}

export function toast(msg, err = false) {
  let box = document.getElementById('toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' err' : '');
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.remove(), err ? 5000 : 2200);
}

// 모달: 폼 입력 중 실수로 닫히지 않도록 바깥 클릭으로는 닫지 않습니다.
export function modal({ title, body, wide = false, onMount }) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
    <div class="modal-hd"><h3>${esc(title)}</h3><button type="button" class="icon-btn" data-close aria-label="닫기">✕</button></div>
    <div class="modal-bd">${body}</div></div>`;
  document.body.appendChild(wrap);
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); };
  document.addEventListener('keydown', onKey);
  wrap.querySelector('[data-close]').onclick = close;
  const m = wrap.querySelector('.modal');
  onMount?.(m, close);
  m.querySelector('input:not([type=hidden]):not([type=checkbox]):not([type=file]), textarea')?.focus();
  return { el: m, close };
}

export const progressBar = (pct) =>
  `<div class="prog" title="${pct}%"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;

export const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
export const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 무시 */ } };
