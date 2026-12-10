import { all, ins, upd, del } from '../db.js';
import { PLAN_YEAR } from '../config.js';
import { esc, ymd, ddayLabel, modal, formObj, nn, progressBar, toast, fmtDot, lsGet, lsSet } from '../utils.js';
import { planProgress, empty, taskModal } from '../components.js';

export const PLAN_CATS = ['경력', '자격증', '학력', '어학', '디지털·IT', '건강', '재무', '가족', '기타'];
const STATUS = { active: '진행 중', done: '완료', hold: '보류' };
const CAREER_KIND = { 경력: 'experience', 자격증: 'certificate', 학력: 'education', 어학: 'language', '디지털·IT': 'skill' };

let year = PLAN_YEAR;
let filter = lsGet('plans.filter', '전체');

export async function render(el) {
  const draw = async () => {
    const [plans, miles] = await Promise.all([
      all('plans', (q) => q.eq('year', year).order('sort').order('created_at')),
      all('milestones', (q) => q.order('sort').order('created_at')),
    ]);
    const list = filter === '전체' ? plans : plans.filter((p) => p.category === filter);
    const progs = plans.map((p) => planProgress(p, miles).pct);
    const avg = progs.length ? Math.round(progs.reduce((a, b) => a + b, 0) / progs.length) : 0;
    const doneCnt = plans.filter((p) => p.status === 'done').length;

    el.innerHTML = `
      <div class="page-hd"><div><div class="eyebrow">UPSKILLING · RESKILLING</div><h1>${year} 플랜</h1></div>
        <div class="inline"><select id="yr" style="width:auto">${[year - 1, year, year + 1].map((y) => `<option ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select>
        <button class="btn primary" id="add">+ 새 플랜</button></div></div>
      <div class="summary-bar"><div><div class="muted sm">전체 진행률</div><div class="big-num">${avg}%</div></div>
        <div>${progressBar(avg)}<p class="hint">플랜 ${plans.length}개 · 완료 ${doneCnt}개 · 세부 단계를 체크하면 자동으로 올라가요.</p></div></div>
      <div class="inline" style="margin-bottom:16px">${['전체', ...PLAN_CATS].map((c) => `<button class="chip ${filter === c ? 'on' : ''}" data-cat="${c}">${c} ${c === '전체' ? plans.length : plans.filter((p) => p.category === c).length || ''}</button>`).join('')}</div>
      ${list.length ? `<div class="plan-grid">${list.map((p) => {
        const g = planProgress(p, miles);
        return `<div class="plan-card ${p.status === 'done' ? 'done' : ''}" data-id="${p.id}">
          <div class="top"><span class="tag">${esc(p.category)}</span>${p.status === 'done' ? '<span class="tag y">완료 ✓</span>' : p.status === 'hold' ? '<span class="tag">보류</span>' : p.target_date ? `<span class="tag bk">${ddayLabel(p.target_date)}</span>` : ''}</div>
          <h3>${esc(p.title)}</h3>
          ${progressBar(g.pct)}
          <div class="meta"><span>${g.total ? `단계 ${g.done}/${g.total}` : '세부 단계 없음'}</span><b style="color:#111">${g.pct}%</b></div>
          ${p.target_date ? `<div class="meta"><span>목표일 ${p.target_date}</span></div>` : ''}
        </div>`;
      }).join('')}</div>` : empty('아직 플랜이 없어요. “+ 새 플랜”으로 2027년 목표를 세워 보세요.<br>예) 정보처리기사 취득 · 사이버대 경영학 편입 · 토익 850 · 데이터 분석 과정 수료')}`;

    el.querySelector('#yr').onchange = (e) => { year = Number(e.target.value); draw(); };
    el.querySelector('#add').onclick = () => planForm(null, draw);
    el.querySelectorAll('[data-cat]').forEach((b) => (b.onclick = () => { filter = b.dataset.cat; lsSet('plans.filter', filter); draw(); }));
    el.querySelectorAll('.plan-card').forEach((c) => (c.onclick = () => planDetail(plans.find((p) => p.id === c.dataset.id), draw)));
  };
  await draw();
}

function planForm(p, onDone) {
  const v = p || { category: PLAN_CATS[1], title: '', description: '', start_date: ymd(), target_date: '', status: 'active', year };
  modal({
    title: p ? '플랜 수정' : '새 플랜',
    body: `<form class="form">
      <div class="row2"><label>분야<select name="category">${PLAN_CATS.map((c) => `<option ${v.category === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label>상태<select name="status">${Object.entries(STATUS).map(([k, l]) => `<option value="${k}" ${v.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <label>목표<input name="title" required value="${esc(v.title)}" placeholder="예) 정보처리기사 자격 취득"></label>
      <label>왜 / 어떻게 (선택)<textarea name="description" rows="3" placeholder="이 목표가 나에게 중요한 이유, 방법">${esc(v.description)}</textarea></label>
      <div class="row2"><label>시작일<input type="date" name="start_date" value="${v.start_date || ''}"></label>
      <label>목표일 (D-Day)<input type="date" name="target_date" value="${v.target_date || ''}"></label></div>
      <label>연도<input type="number" name="year" value="${v.year || year}"></label>
      ${p ? '' : '<label>세부 단계 (한 줄에 하나씩, 선택)<textarea name="steps" rows="4" placeholder="교재 구입\n필기 접수\n필기 합격\n실기 합격"></textarea></label>'}
      <div class="form-actions"><span class="sp"></span><button class="btn primary">저장</button></div></form>`,
    onMount(m, close) {
      const f = m.querySelector('form');
      f.onsubmit = async (e) => {
        e.preventDefault();
        const o = formObj(f);
        const steps = (o.steps || '').split('\n').map((s) => s.trim()).filter(Boolean);
        delete o.steps;
        o.start_date = nn(o.start_date); o.target_date = nn(o.target_date); o.description = nn(o.description);
        o.year = Number(o.year) || year;
        if (p) await upd('plans', p.id, o);
        else {
          const np = await ins('plans', o);
          for (let i = 0; i < steps.length; i++) await ins('milestones', { plan_id: np.id, title: steps[i], sort: i });
        }
        close(); onDone();
      };
    },
  });
}

async function planDetail(p, onDone) {
  const [miles, tasks] = await Promise.all([
    all('milestones', (q) => q.eq('plan_id', p.id).order('sort').order('created_at')),
    all('tasks', (q) => q.eq('plan_id', p.id).order('task_date', { ascending: false }).limit(10)),
  ]);
  const g = planProgress(p, miles);
  modal({
    title: p.title,
    wide: true,
    body: `<div class="inline" style="margin-bottom:12px"><span class="tag">${esc(p.category)}</span><span class="tag">${STATUS[p.status]}</span>
        ${p.target_date ? `<span class="tag bk">${ddayLabel(p.target_date)}</span><span class="muted sm">${p.start_date || ''} → ${p.target_date}</span>` : ''}</div>
      ${p.description ? `<p style="white-space:pre-wrap;margin:0 0 14px">${esc(p.description)}</p>` : ''}
      <div class="pline"><div class="t"><b>진행률</b><b>${g.pct}%</b></div>${progressBar(g.pct)}</div>
      <hr class="div">
      <h3 style="margin-bottom:6px">세부 단계</h3>
      <ul class="ms-list">${miles.map((ms) => `<li class="${ms.done ? 'done' : ''}" data-id="${ms.id}">
          <button class="tbox" data-act="tg" style="${ms.done ? 'background:var(--y)' : ''}">${ms.done ? '✓' : ''}</button>
          <span class="t">${esc(ms.title)}</span><span class="muted sm">${ms.done_at ? '완료 ' + ms.done_at : ms.due_date || ''}</span>
          <button class="icon-btn" data-act="rm" aria-label="삭제" style="font-size:13px">✕</button></li>`).join('') || '<li class="muted sm">세부 단계를 추가하면 진행률이 계산돼요.</li>'}</ul>
      <form class="inline" id="msAdd" style="margin-top:10px"><input class="grow" name="t" placeholder="세부 단계 추가" required><input type="date" name="d" style="width:auto" aria-label="기한"><button class="btn">추가</button></form>
      <hr class="div">
      <div class="card-hd"><h3>연결된 할 일</h3><button class="btn sm" id="addTask">+ 할 일로 보내기</button></div>
      ${tasks.length ? tasks.map((t) => `<div class="kv"><span>${t.status === 'done' ? '✓ ' : ''}${esc(t.title)}</span><span class="muted sm">${t.task_date}</span></div>`).join('') : '<p class="muted sm">아직 없어요.</p>'}
      <hr class="div">
      <div class="form-actions">
        <button class="btn danger" id="rm">삭제</button><span class="sp"></span>
        ${p.target_date ? '<button class="btn" id="dday">D-Day 등록</button>' : ''}
        <button class="btn" id="career">커리어에 기록</button>
        <button class="btn" id="edit">수정</button>
        ${p.status !== 'done' ? '<button class="btn y" id="complete">완료 처리</button>' : ''}
      </div>`,
    onMount(m, close) {
      const reopen = () => { close(); onDone(); planDetail(p, onDone); };
      m.querySelector('.ms-list').onclick = async (e) => {
        const li = e.target.closest('li[data-id]'); const act = e.target.closest('[data-act]')?.dataset.act;
        if (!li || !act) return;
        const ms = miles.find((x) => x.id === li.dataset.id);
        if (act === 'tg') await upd('milestones', ms.id, { done: !ms.done, done_at: ms.done ? null : ymd() });
        if (act === 'rm') { if (!confirm('이 단계를 삭제할까요?')) return; await del('milestones', ms.id); }
        reopen();
      };
      m.querySelector('#msAdd').onsubmit = async (e) => {
        e.preventDefault();
        await ins('milestones', { plan_id: p.id, title: e.target.t.value.trim(), due_date: e.target.d.value || null, sort: miles.length });
        reopen();
      };
      m.querySelector('#addTask').onclick = () => { close(); taskModal(null, { planId: p.id, onDone }); };
      m.querySelector('#edit').onclick = () => { close(); planForm(p, onDone); };
      m.querySelector('#rm').onclick = async () => {
        if (!confirm('플랜과 세부 단계를 모두 삭제할까요?')) return;
        await del('plans', p.id); close(); onDone();
      };
      m.querySelector('#complete')?.addEventListener('click', async () => {
        await upd('plans', p.id, { status: 'done' });
        toast('축하해요! 플랜을 완료했어요. 🎉');
        close(); onDone();
      });
      m.querySelector('#dday')?.addEventListener('click', async () => {
        await ins('ddays', { title: p.title, target_date: p.target_date, pinned: true });
        toast('D-Day에 등록했어요.');
      });
      m.querySelector('#career').onclick = async () => {
        const done = p.status === 'done';
        if (!done && !confirm('아직 완료 전인 플랜이에요. 진행 중으로 기록할까요?')) return;
        await ins('career_items', {
          kind: CAREER_KIND[p.category] || 'training', title: p.title,
          start_date: p.start_date, end_date: done ? ymd() : null, is_current: !done,
          description: p.description,
        });
        toast(`커리어 > 이력 관리에 기록했어요. (${fmtDot(ymd())})`);
      };
    },
  });
}
