import { all } from '../db.js';
import { store } from '../store.js';
import { esc, ymd, parse, addDays, addMonths, weekStart, monthMatrix, WEEK, modal, fmtK, ddayLabel, lsGet, lsSet } from '../utils.js';
import { eventChip, eventModal, taskRow, bindTasks, taskModal, memberDot, empty } from '../components.js';

let view = lsGet('cal.view', 'month');
let cur = ymd();
const hidden = new Set(lsGet('cal.hidden', []));

function range() {
  const d = parse(cur);
  if (view === 'year') return [`${d.getFullYear()}-01-01`, `${d.getFullYear()}-12-31`];
  if (view === 'week') { const s = weekStart(cur); return [s, addDays(s, 6)]; }
  const m = monthMatrix(d.getFullYear(), d.getMonth());
  return [m[0], m[41]];
}

function title() {
  const d = parse(cur);
  if (view === 'year') return `${d.getFullYear()}년`;
  if (view === 'month') return `${d.getFullYear()}년 ${d.getMonth() + 1}월`;
  const s = parse(weekStart(cur)); const e = parse(addDays(weekStart(cur), 6));
  return `${s.getFullYear()}년 ${s.getMonth() + 1}월 ${s.getDate()}일 – ${e.getMonth() + 1}월 ${e.getDate()}일`;
}

function move(n) {
  if (view === 'year') { const d = parse(cur); cur = `${d.getFullYear() + n}-01-01`; }
  else if (view === 'month') cur = addMonths(cur, n);
  else cur = addDays(cur, 7 * n);
}

// 기간 일정을 날짜별로 펼치기
function byDay(events, [from, to]) {
  const map = {};
  for (const ev of events) {
    if (ev.member_id && hidden.has(ev.member_id)) continue;
    let d = ev.start_date < from ? from : ev.start_date;
    const end = ev.end_date > to ? to : ev.end_date;
    while (d <= end) { (map[d] ||= []).push(ev); d = addDays(d, 1); }
  }
  Object.values(map).forEach((l) => l.sort((a, b) => (a.start_time || '').localeCompare(b.start_time || '')));
  return map;
}

export async function render(el) {
  const draw = async () => {
    const r = range();
    const [events, tasks, ddays] = await Promise.all([
      all('events', (q) => q.lte('start_date', r[1]).gte('end_date', r[0])),
      view === 'year' ? [] : all('tasks', (q) => q.gte('task_date', r[0]).lte('task_date', r[1]).order('priority').order('rank')),
      all('ddays', (q) => q.gte('target_date', r[0]).lte('target_date', r[1])),
    ]);
    const evMap = byDay(events, r);
    const tMap = {}; tasks.forEach((t) => (tMap[t.task_date] ||= []).push(t));
    const dMap = {}; ddays.forEach((x) => (dMap[x.target_date] ||= []).push(x));
    const today = ymd();

    let body = '';
    if (view === 'month') {
      const d = parse(cur); const m = d.getMonth();
      body = `<div class="cal-head">${WEEK.map((w) => `<div>${w}</div>`).join('')}</div><div class="cal-month">${monthMatrix(d.getFullYear(), m).map((day) => {
        const dd = parse(day); const evs = evMap[day] || []; const ts = tMap[day] || [];
        const tDone = ts.filter((t) => t.status === 'done').length;
        return `<div class="cal-cell ${dd.getMonth() !== m ? 'out' : ''} ${day === today ? 'today' : ''} ${dd.getDay() === 0 ? 'sun' : ''}" data-date="${day}">
          <div class="cal-dn"><span class="dn">${dd.getDate()}</span>${ts.length ? `<span class="tcount">✓${tDone}/${ts.length}</span>` : ''}</div>
          ${(dMap[day] || []).map((x) => `<div class="ddmark">${esc(x.title)}</div>`).join('')}
          ${evs.slice(0, 3).map(eventChip).join('')}${evs.length > 3 ? `<span class="more">+${evs.length - 3}개 더</span>` : ''}
        </div>`;
      }).join('')}</div>`;
    } else if (view === 'week') {
      const s = weekStart(cur);
      body = `<div class="cal-week">${Array.from({ length: 7 }, (_, i) => addDays(s, i)).map((day) => {
        const dd = parse(day); const evs = evMap[day] || []; const ts = tMap[day] || [];
        return `<div class="wk-col ${day === today ? 'today' : ''}" data-date="${day}">
          <div class="wk-hd"><span class="${dd.getDay() === 0 ? 'sun' : ''}">${WEEK[dd.getDay()]}</span><span class="d">${dd.getDate()}</span></div>
          ${(dMap[day] || []).map((x) => `<div class="ddmark">${esc(x.title)}</div>`).join('')}
          <div class="wk-sec">일정</div>${evs.map(eventChip).join('') || '<span class="muted sm">-</span>'}
          <div class="wk-sec">할 일</div><ul class="tasks wk-tasks">${ts.map((t) => taskRow(t)).join('')}</ul>
          <button type="button" class="btn ghost sm" data-add="${day}" style="margin-top:auto">+ 추가</button>
        </div>`;
      }).join('')}</div>`;
    } else {
      const y = parse(cur).getFullYear();
      body = `<div class="cal-year">${Array.from({ length: 12 }, (_, m) => `<div class="mini">
        <h3 data-month="${y}-${String(m + 1).padStart(2, '0')}-01">${m + 1}월</h3>
        <div class="mini-g">${WEEK.map((w) => `<span class="hd">${w}</span>`).join('')}${monthMatrix(y, m).map((day) => {
          const dd = parse(day);
          if (dd.getMonth() !== m) return '<span></span>';
          const cls = [evMap[day] ? 'has' : '', dMap[day] ? 'dd' : '', day === today ? 'today' : ''].join(' ');
          return `<span class="${cls}" data-date="${day}" title="${(dMap[day] || []).map((x) => esc(x.title)).join(', ')}">${dd.getDate()}</span>`;
        }).join('')}</div></div>`).join('')}</div>`;
    }

    el.innerHTML = `
      <div class="page-hd"><div><div class="eyebrow">CALENDAR</div><h1>${title()}</h1></div>
        <button class="btn primary" id="add">+ 일정</button></div>
      <div class="cal-tools">
        <div class="datenav"><button class="btn sm ghost" data-mv="-1">◀</button><button class="btn sm ghost" id="today">오늘</button><button class="btn sm ghost" data-mv="1">▶</button></div>
        <div class="tabs">${[['year', '연간'], ['month', '월간'], ['week', '주간']].map(([k, l]) => `<button data-view="${k}" class="${view === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        <span class="sp"></span>
        <div class="inline">${store.members.map((m) => `<button class="chip ${hidden.has(m.id) ? 'off' : ''}" data-mem="${m.id}">${memberDot(m.id)}${esc(m.name)}</button>`).join('')}</div>
      </div>
      ${body}`;

    el.querySelectorAll('[data-mv]').forEach((b) => (b.onclick = () => { move(Number(b.dataset.mv)); draw(); }));
    el.querySelector('#today').onclick = () => { cur = ymd(); draw(); };
    el.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => { view = b.dataset.view; lsSet('cal.view', view); draw(); }));
    el.querySelectorAll('[data-mem]').forEach((b) => (b.onclick = () => {
      const id = b.dataset.mem; hidden.has(id) ? hidden.delete(id) : hidden.add(id); lsSet('cal.hidden', [...hidden]); draw();
    }));
    el.querySelector('#add').onclick = () => eventModal(null, { date: view === 'year' ? ymd() : cur, onDone: draw });
    el.querySelectorAll('[data-month]').forEach((h) => (h.onclick = () => { cur = h.dataset.month; view = 'month'; lsSet('cal.view', view); draw(); }));
    el.querySelectorAll('.wk-tasks').forEach((ul) => bindTasks(ul, tasks, draw));
    el.querySelectorAll('[data-add]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); addMenu(b.dataset.add, draw); }));

    el.addEventListener('click', onClick);
    function onClick(e) {
      if (!el.isConnected) return;
      const evId = e.target.closest('[data-ev]')?.dataset.ev;
      if (evId) { const ev = events.find((x) => x.id === evId); if (ev) eventModal(ev, { onDone: draw }); return; }
      if (view === 'week') return;
      const date = e.target.closest('.cal-cell, .mini-g span[data-date]')?.dataset.date;
      if (date) dayModal(date, draw);
    }
    // 다음 draw 때 중복 등록 방지
    const prev = el._calClick; if (prev) el.removeEventListener('click', prev); el._calClick = onClick;
  };
  await draw();
}

function addMenu(date, onDone) {
  modal({
    title: fmtK(date),
    body: `<div class="grid2"><button class="btn" data-k="ev">+ 일정</button><button class="btn" data-k="task">+ 할 일</button></div>`,
    onMount(m, close) {
      m.querySelector('[data-k=ev]').onclick = () => { close(); eventModal(null, { date, onDone }); };
      m.querySelector('[data-k=task]').onclick = () => { close(); taskModal(null, { date, onDone }); };
    },
  });
}

async function dayModal(date, onDone) {
  const [events, tasks, ddays] = await Promise.all([
    all('events', (q) => q.lte('start_date', date).gte('end_date', date).order('start_time', { nullsFirst: true })),
    all('tasks', (q) => q.eq('task_date', date).order('priority').order('rank')),
    all('ddays', (q) => q.eq('target_date', date)),
  ]);
  modal({
    title: fmtK(date),
    body: `${ddays.map((x) => `<div class="ddmark" style="margin-bottom:8px">${esc(x.title)} · ${ddayLabel(x.target_date)}</div>`).join('')}
      <div class="card-hd"><h3>일정</h3><button class="btn sm" data-k="ev">+ 일정</button></div>
      <div class="stack" style="gap:4px">${events.map(eventChip).join('') || empty('일정이 없어요.')}</div>
      <hr class="div">
      <div class="card-hd"><h3>할 일</h3><span class="inline"><a class="link" href="#/todos/${date}">할 일 화면 →</a><button class="btn sm" data-k="task">+ 할 일</button></span></div>
      ${tasks.length ? `<ul class="tasks">${tasks.map((t) => taskRow(t)).join('')}</ul>` : empty('할 일이 없어요.')}`,
    onMount(m, close) {
      const refresh = () => { close(); onDone(); };
      m.querySelector('[data-k=ev]').onclick = () => { close(); eventModal(null, { date, onDone }); };
      m.querySelector('[data-k=task]').onclick = () => { close(); taskModal(null, { date, onDone }); };
      m.querySelectorAll('[data-ev]').forEach((b) => (b.onclick = () => { close(); eventModal(events.find((x) => x.id === b.dataset.ev), { onDone }); }));
      const ul = m.querySelector('.tasks'); if (ul) bindTasks(ul, tasks, refresh);
      m.querySelector('.link').onclick = close;
    },
  });
}
