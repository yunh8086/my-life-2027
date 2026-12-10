// 여러 화면에서 함께 쓰는 할 일·일정 컴포넌트
import { all, ins, upd, del } from './db.js';
import { store, memberColor, member } from './store.js';
import { esc, ymd, modal, formObj, nn } from './utils.js';

export const STATUS = {
  todo: { s: '', l: '할 일' },
  doing: { s: '●', l: '진행 중' },
  done: { s: '✓', l: '완료' },
  forwarded: { s: '→', l: '이월' },
  canceled: { s: '✕', l: '취소' },
};

export function taskRow(t, { showDate = false } = {}) {
  const st = STATUS[t.status] || STATUS.todo;
  return `<li class="task st-${t.status}" data-id="${t.id}">
    <button type="button" class="tbox" data-act="toggle" aria-label="완료 체크">${st.s}</button>
    <span class="pri pri-${t.priority}">${t.priority}${t.rank ?? ''}</span>
    <button type="button" class="ttl" data-act="edit">${esc(t.title)}</button>
    ${showDate ? `<span class="muted sm">${t.task_date.slice(5)}</span>` : ''}
  </li>`;
}

// root: 새로 그려진 목록 요소 / tasks: 해당 데이터 / onChange: 다시 그리기
export function bindTasks(root, tasks, onChange) {
  root.addEventListener('click', async (e) => {
    const li = e.target.closest('.task');
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!li || !act) return;
    const t = tasks.find((x) => x.id === li.dataset.id);
    if (!t) return;
    if (act === 'toggle') {
      await upd('tasks', t.id, { status: t.status === 'done' ? 'todo' : 'done' });
      onChange();
    } else if (act === 'edit') {
      taskModal(t, { onDone: onChange });
    }
  });
}

export async function nextRank(date, pri, excludeId) {
  const r = await all('tasks', (q) => q.eq('task_date', date).eq('priority', pri));
  return r.filter((x) => x.id !== excludeId).reduce((m, x) => Math.max(m, x.rank || 0), 0) + 1;
}

export async function taskModal(t, { date = ymd(), planId = null, onDone } = {}) {
  const plans = await all('plans', (q) => q.neq('status', 'done').order('created_at'));
  const v = t || { title: '', task_date: date, priority: 'B', rank: '', status: 'todo', plan_id: planId, memo: '' };
  modal({
    title: t ? '할 일 수정' : '할 일 추가',
    body: `<form class="form">
      <label>할 일<input name="title" required value="${esc(v.title)}"></label>
      <div class="row3">
        <label>날짜<input type="date" name="task_date" required value="${v.task_date}"></label>
        <label>우선순위<select name="priority">${['A', 'B', 'C'].map((p) => `<option ${v.priority === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label>
        <label>순번<input type="number" name="rank" min="1" value="${v.rank ?? ''}" placeholder="자동"></label>
      </div>
      <label>상태<select name="status">${Object.entries(STATUS).map(([k, s]) => `<option value="${k}" ${v.status === k ? 'selected' : ''}>${s.s || '□'} ${s.l}</option>`).join('')}</select></label>
      <label>연결할 플랜<select name="plan_id"><option value="">없음</option>${plans.map((p) => `<option value="${p.id}" ${v.plan_id === p.id ? 'selected' : ''}>[${esc(p.category)}] ${esc(p.title)}</option>`).join('')}</select></label>
      <label>메모<textarea name="memo" rows="3">${esc(v.memo)}</textarea></label>
      <div class="form-actions">${t ? '<button type="button" class="btn danger" data-del>삭제</button>' : ''}<span class="sp"></span><button class="btn primary">저장</button></div>
    </form>
    <p class="hint">A = 꼭 해야 하는 일 · B = 해야 하는 일 · C = 하면 좋은 일</p>`,
    onMount(m, close) {
      const f = m.querySelector('form');
      f.onsubmit = async (e) => {
        e.preventDefault();
        const o = formObj(f);
        o.plan_id = nn(o.plan_id);
        o.memo = nn(o.memo);
        o.rank = o.rank ? Number(o.rank) : await nextRank(o.task_date, o.priority, t?.id);
        if (t) await upd('tasks', t.id, o); else await ins('tasks', o);
        close(); onDone?.();
      };
      m.querySelector('[data-del]')?.addEventListener('click', async () => {
        if (!confirm('이 할 일을 삭제할까요?')) return;
        await del('tasks', t.id); close(); onDone?.();
      });
    },
  });
}

export const memberDot = (id) => `<i class="mdot" style="--c:${memberColor(id)}"></i>`;

export function eventChip(ev) {
  const time = ev.start_time ? `<b>${ev.start_time}</b> ` : '';
  return `<button type="button" class="ev" data-ev="${ev.id}" style="--c:${memberColor(ev.member_id)}" title="${esc(member(ev.member_id)?.name || '')} · ${esc(ev.title)}">${time}${esc(ev.title)}</button>`;
}

export function eventModal(ev, { date = ymd(), onDone } = {}) {
  const v = ev || { title: '', start_date: date, end_date: date, start_time: '', end_time: '', member_id: store.members[0]?.id || null, memo: '' };
  modal({
    title: ev ? '일정 수정' : '일정 추가',
    body: `<form class="form">
      <label>일정<input name="title" required value="${esc(v.title)}"></label>
      <div class="row2">
        <label>시작일<input type="date" name="start_date" required value="${v.start_date}"></label>
        <label>종료일<input type="date" name="end_date" value="${v.end_date || v.start_date}"></label>
      </div>
      <div class="row2">
        <label>시작 시간<input type="time" name="start_time" value="${v.start_time || ''}"></label>
        <label>종료 시간<input type="time" name="end_time" value="${v.end_time || ''}"></label>
      </div>
      <label>누구 일정인가요?<div class="seg">${store.members.map((m) => `<label class="seg-i"><input type="radio" name="member_id" value="${m.id}" ${v.member_id === m.id ? 'checked' : ''}><span>${memberDot(m.id)}${esc(m.name)}</span></label>`).join('')}</div></label>
      <label>메모<textarea name="memo" rows="3">${esc(v.memo)}</textarea></label>
      <div class="form-actions">${ev ? '<button type="button" class="btn danger" data-del>삭제</button>' : ''}<span class="sp"></span><button class="btn primary">저장</button></div>
    </form>`,
    onMount(m, close) {
      const f = m.querySelector('form');
      f.onsubmit = async (e) => {
        e.preventDefault();
        const o = formObj(f);
        if (!o.end_date || o.end_date < o.start_date) o.end_date = o.start_date;
        o.start_time = nn(o.start_time); o.end_time = nn(o.end_time);
        o.member_id = nn(o.member_id); o.memo = nn(o.memo);
        if (ev) await upd('events', ev.id, o); else await ins('events', o);
        close(); onDone?.();
      };
      m.querySelector('[data-del]')?.addEventListener('click', async () => {
        if (!confirm('이 일정을 삭제할까요?')) return;
        await del('events', ev.id); close(); onDone?.();
      });
    },
  });
}

// 플랜 진행률: 세부 단계 완료 비율 (단계가 없으면 상태로 판단)
export function planProgress(plan, miles) {
  const ms = miles.filter((m) => m.plan_id === plan.id);
  const done = ms.filter((m) => m.done).length;
  const pct = ms.length ? Math.round((done / ms.length) * 100) : plan.status === 'done' ? 100 : 0;
  return { done, total: ms.length, pct };
}

export const empty = (msg) => `<div class="empty">${msg}</div>`;
