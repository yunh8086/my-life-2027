import { all, ins, insMany, upd } from '../db.js';
import { esc, ymd, addDays, parse, WEEK, progressBar, toast } from '../utils.js';
import { taskRow, bindTasks, nextRank, taskModal, STATUS, empty } from '../components.js';

let cur = ymd();

export async function render(el, [dateParam]) {
  if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) cur = dateParam;
  const draw = async () => {
    const [tasks, plans] = await Promise.all([
      all('tasks', (q) => q.eq('task_date', cur).order('priority').order('rank')),
      all('plans', (q) => q.neq('status', 'done').order('created_at')),
    ]);
    const counted = tasks.filter((t) => !['forwarded', 'canceled'].includes(t.status));
    const done = counted.filter((t) => t.status === 'done').length;
    const pct = counted.length ? Math.round((done / counted.length) * 100) : 0;
    const open = tasks.filter((t) => ['todo', 'doing'].includes(t.status));
    const d = parse(cur);
    const isToday = cur === ymd();
    const groups = { A: '꼭 해야 하는 일', B: '해야 하는 일', C: '하면 좋은 일' };

    el.innerHTML = `
      <div class="page-hd">
        <div><div class="eyebrow">DAILY TASKS</div><h1>할 일</h1></div>
        <div class="datenav"><button class="btn sm ghost" data-mv="-1">◀</button>
          <h2>${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})${isToday ? ' <span class="tag y">오늘</span>' : ''}</h2>
          <button class="btn sm ghost" data-mv="1">▶</button>
          <input type="date" id="pick" value="${cur}" style="width:auto">
          ${isToday ? '' : '<button class="btn sm" id="today">오늘</button>'}</div>
      </div>
      <div class="grid2" style="grid-template-columns:2fr 1fr;align-items:start">
        <section class="card">
          <form class="inline" id="add" style="margin-bottom:16px">
            <select name="p" aria-label="우선순위"><option>A</option><option selected>B</option><option>C</option></select>
            <input class="grow" name="t" placeholder="할 일을 입력하고 Enter" required>
            <select name="plan" aria-label="플랜 연결" style="max-width:180px"><option value="">플랜 연결 없음</option>${plans.map((p) => `<option value="${p.id}">${esc(p.title)}</option>`).join('')}</select>
            <button class="btn primary">추가</button>
          </form>
          ${tasks.length ? Object.entries(groups).map(([k, l]) => {
            const g = tasks.filter((t) => t.priority === k);
            return `<div class="pri-group"><h3><span class="pri-badge ${k}">${k}</span>${l} <span class="muted sm">${g.length}</span></h3>
              ${g.length ? `<ul class="tasks">${g.map((t) => taskRow(t)).join('')}</ul>` : '<p class="muted sm" style="margin:4px 0 0 32px">-</p>'}</div>`;
          }).join('') : empty('이 날의 할 일이 없어요. 위에서 추가해 보세요.')}
        </section>
        <div class="stack">
          <section class="card">
            <h2>오늘의 달성률</h2>
            <div class="big-num" style="margin:8px 0">${pct}%</div>
            ${progressBar(pct)}
            <p class="hint">${done}개 완료 / ${counted.length}개 (이월·취소 제외)</p>
            <hr class="div">
            <button class="btn block" id="fwd" ${open.length ? '' : 'disabled'}>남은 ${open.length}개 → 다음 날로 이월</button>
            <p class="hint">원래 칸에는 → 이월 표시가 남고, 다음 날에 같은 할 일이 새로 생겨요.</p>
          </section>
          <section class="card">
            <h2 style="margin-bottom:8px">프랭클린 기호</h2>
            <div class="legend" style="display:grid;gap:6px">${Object.values(STATUS).map((s) => `<span><b style="display:inline-block;width:18px">${s.s || '□'}</b> ${s.l}</span>`).join('')}</div>
            <p class="hint">체크 칸을 누르면 완료/해제, 제목을 누르면 상태·순번·메모를 바꿀 수 있어요.</p>
          </section>
        </div>
      </div>`;

    el.querySelectorAll('.tasks').forEach((ul) => bindTasks(ul, tasks, draw));
    el.querySelectorAll('[data-mv]').forEach((b) => (b.onclick = () => { cur = addDays(cur, Number(b.dataset.mv)); draw(); }));
    el.querySelector('#pick').onchange = (e) => { if (e.target.value) { cur = e.target.value; draw(); } };
    el.querySelector('#today')?.addEventListener('click', () => { cur = ymd(); draw(); });
    el.querySelector('#add').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target; const priority = f.p.value;
      await ins('tasks', { task_date: cur, title: f.t.value.trim(), priority, plan_id: f.plan.value || null, rank: await nextRank(cur, priority) });
      draw();
    };
    el.querySelector('#fwd').onclick = async () => {
      const next = addDays(cur, 1);
      const existing = await all('tasks', (q) => q.eq('task_date', next));
      const maxRank = (p) => existing.filter((t) => t.priority === p).reduce((m, t) => Math.max(m, t.rank || 0), 0);
      const add = {};
      await insMany('tasks', open.map((t) => ({
        task_date: next, title: t.title, priority: t.priority, plan_id: t.plan_id, memo: t.memo, status: 'todo',
        rank: maxRank(t.priority) + (add[t.priority] = (add[t.priority] || 0) + 1),
      })));
      await Promise.all(open.map((t) => upd('tasks', t.id, { status: 'forwarded' })));
      toast(`${open.length}개를 다음 날로 이월했어요.`);
      draw();
    };
  };
  await draw();
}

export { taskModal };
