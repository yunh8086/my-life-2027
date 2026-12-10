import { all, ins, upd, del } from '../db.js';
import { esc, ymd, ddayLabel, diffDays, fmtK, modal, formObj, nn } from '../utils.js';
import { empty } from '../components.js';

export async function render(el) {
  const draw = async () => {
    const list = await all('ddays', (q) => q.order('target_date'));
    const today = ymd();
    const up = list.filter((x) => x.target_date >= today);
    const past = list.filter((x) => x.target_date < today).reverse();
    const card = (x) => {
      const n = diffDays(today, x.target_date);
      return `<div class="dd-card ${n < 0 ? 'past' : n <= 30 ? 'soon' : ''}" data-id="${x.id}">
        <button class="icon-btn pin" data-pin="${x.id}" title="${x.pinned ? '대시보드 고정 해제' : '대시보드에 고정'}">${x.pinned ? '★' : '☆'}</button>
        <div class="muted sm">${fmtK(x.target_date)} · ${x.target_date.slice(0, 4)}</div>
        <div class="n">${ddayLabel(x.target_date)}</div>
        <div style="font-weight:600">${esc(x.title)}</div>
        ${x.memo ? `<div class="muted sm">${esc(x.memo)}</div>` : ''}
      </div>`;
    };
    el.innerHTML = `
      <div class="page-hd"><div><div class="eyebrow">COUNTDOWN</div><h1>D-Day</h1></div><button class="btn primary" id="add">+ D-Day</button></div>
      ${up.length ? `<div class="dd-grid">${up.map(card).join('')}</div>` : empty('다가오는 D-Day가 없어요. 시험일, 원서 마감, 아이 행사 등을 등록해 보세요.')}
      ${past.length ? `<h2 style="margin:30px 0 12px">지난 D-Day</h2><div class="dd-grid">${past.map(card).join('')}</div>` : ''}
      <p class="hint" style="margin-top:20px">★ 표시한 D-Day는 ‘오늘’ 화면에 보여요. 30일 이내는 노란색으로 강조돼요.</p>`;
    el.querySelector('#add').onclick = () => form(null, draw);
    el.querySelectorAll('.dd-card').forEach((c) => (c.onclick = (e) => {
      const pin = e.target.closest('[data-pin]');
      const x = list.find((d) => d.id === c.dataset.id);
      if (pin) { e.stopPropagation(); upd('ddays', x.id, { pinned: !x.pinned }).then(draw); return; }
      form(x, draw);
    }));
  };
  await draw();
}

function form(x, onDone) {
  const v = x || { title: '', target_date: ymd(), pinned: true, memo: '' };
  modal({
    title: x ? 'D-Day 수정' : 'D-Day 추가',
    body: `<form class="form">
      <label>이름<input name="title" required value="${esc(v.title)}" placeholder="예) 정보처리기사 필기 시험"></label>
      <label>날짜<input type="date" name="target_date" required value="${v.target_date}"></label>
      <label>메모<input name="memo" value="${esc(v.memo)}"></label>
      <label class="chk"><input type="checkbox" name="pinned" ${v.pinned ? 'checked' : ''}> ‘오늘’ 화면에 고정</label>
      <div class="form-actions">${x ? '<button type="button" class="btn danger" data-del>삭제</button>' : ''}<span class="sp"></span><button class="btn primary">저장</button></div></form>`,
    onMount(m, close) {
      const f = m.querySelector('form');
      f.onsubmit = async (e) => {
        e.preventDefault();
        const o = formObj(f); o.memo = nn(o.memo);
        if (x) await upd('ddays', x.id, o); else await ins('ddays', o);
        close(); onDone();
      };
      m.querySelector('[data-del]')?.addEventListener('click', async () => {
        if (!confirm('삭제할까요?')) return;
        await del('ddays', x.id); close(); onDone();
      });
    },
  });
}
