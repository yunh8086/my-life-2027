import { all, ins } from '../db.js';
import { store, cat } from '../store.js';
import { esc, ymd, addDays, ddayLabel, diffDays, fmtK, won, monthRange, parse, WEEK, progressBar } from '../utils.js';
import { taskRow, bindTasks, nextRank, eventModal, planProgress, memberDot, empty } from '../components.js';

export async function render(el) {
  const draw = async () => {
    const today = ymd();
    const [ms, me] = monthRange(today);
    const [tasks, ddays, events, plans, miles, txs] = await Promise.all([
      all('tasks', (q) => q.eq('task_date', today).order('priority').order('rank')),
      all('ddays', (q) => q.eq('pinned', true).gte('target_date', today).order('target_date').limit(5)),
      all('events', (q) => q.lte('start_date', addDays(today, 6)).gte('end_date', today).order('start_date').order('start_time', { nullsFirst: true })),
      all('plans', (q) => q.eq('status', 'active').order('target_date', { nullsFirst: false }).limit(6)),
      all('milestones'),
      all('transactions', (q) => q.gte('tx_date', ms).lte('tx_date', me)),
    ]);

    const counted = tasks.filter((t) => !['forwarded', 'canceled'].includes(t.status));
    const done = counted.filter((t) => t.status === 'done').length;
    const pct = counted.length ? Math.round((done / counted.length) * 100) : 0;
    const inc = txs.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0);
    const exp = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0);
    const growth = txs.filter((t) => t.type === 'expense' && cat(t.category_id)?.is_growth).reduce((s, t) => s + Number(t.amount), 0);
    const d = parse(today);
    const mission = store.profile?.mission;
    const dayLabel = (s) => (s <= today ? '오늘' : s === addDays(today, 1) ? '내일' : fmtK(s));

    el.innerHTML = `
      <div class="page-hd"><div><div class="eyebrow">TODAY</div><h1>${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일</h1></div></div>
      ${mission ? `<div class="mission">“${esc(mission)}”</div>` : '<a class="mission empty-m" href="#/settings">설정에서 나의 사명서를 적어 보세요 →</a>'}
      <div class="dash">
        <section class="card span2">
          <div class="card-hd"><h2>오늘의 할 일 <span class="muted sm">${done}/${counted.length}</span></h2><a href="#/todos">전체 보기 →</a></div>
          ${progressBar(pct)}
          <form class="inline" id="qadd" style="margin:14px 0 6px">
            <select name="p" aria-label="우선순위"><option>A</option><option selected>B</option><option>C</option></select>
            <input class="grow" name="t" placeholder="할 일을 입력하고 Enter" required>
            <button class="btn primary">추가</button>
          </form>
          ${tasks.length ? `<ul class="tasks" id="tlist">${tasks.map((t) => taskRow(t)).join('')}</ul>` : empty('오늘 할 일이 아직 없어요.')}
        </section>
        <section class="card">
          <div class="card-hd"><h2>D-Day</h2><a href="#/ddays">관리 →</a></div>
          ${ddays.length ? ddays.map((x) => `<div class="ddrow"><span>${esc(x.title)}</span><b class="${diffDays(today, x.target_date) <= 30 ? 'soon' : ''}">${ddayLabel(x.target_date)}</b></div>`).join('') : empty('고정된 D-Day가 없어요.')}
        </section>
        <section class="card">
          <div class="card-hd"><h2>다가오는 일정</h2><a href="#/calendar">캘린더 →</a></div>
          ${events.length ? `<div id="evlist">${events.map((e) => `<div class="kv" data-ev="${e.id}" style="cursor:pointer"><span>${memberDot(e.member_id)} ${esc(e.title)}</span><span class="muted sm">${dayLabel(e.start_date)}${e.start_time ? ' ' + e.start_time : ''}</span></div>`).join('')}</div>` : empty('7일 안에 일정이 없어요.')}
          <button class="btn ghost sm" id="addEv" style="margin-top:10px">+ 일정</button>
        </section>
        <section class="card">
          <div class="card-hd"><h2>플랜 진행률</h2><a href="#/plans">플랜 →</a></div>
          ${plans.length ? plans.map((p) => { const g = planProgress(p, miles); return `<div class="pline"><div class="t"><span>${esc(p.title)}</span><span class="muted sm">${g.pct}%${p.target_date ? ' · ' + ddayLabel(p.target_date) : ''}</span></div>${progressBar(g.pct)}</div>`; }).join('') : empty('진행 중인 플랜이 없어요.')}
        </section>
        <section class="card">
          <div class="card-hd"><h2>${d.getMonth() + 1}월 가계</h2><a href="#/finance">가계부 →</a></div>
          <div class="kv"><span>수입</span><b>${won(inc)}</b></div>
          <div class="kv"><span>지출</span><b>${won(exp)}</b></div>
          <div class="kv"><span>잔액</span><b>${won(inc - exp)}</b></div>
          <div class="kv"><span><span class="tag y">자기계발 투자</span></span><b>${won(growth)}</b></div>
        </section>
      </div>`;

    const tl = el.querySelector('#tlist');
    if (tl) bindTasks(tl, tasks, draw);
    el.querySelector('#qadd').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target;
      const priority = f.p.value;
      await ins('tasks', { task_date: today, title: f.t.value.trim(), priority, rank: await nextRank(today, priority) });
      draw();
    };
    el.querySelector('#evlist')?.addEventListener('click', (e) => {
      const id = e.target.closest('[data-ev]')?.dataset.ev;
      const ev = events.find((x) => x.id === id);
      if (ev) eventModal(ev, { onDone: draw });
    });
    el.querySelector('#addEv').onclick = () => eventModal(null, { onDone: draw });
  };
  await draw();
}
