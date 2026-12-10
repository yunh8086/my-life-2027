import { all, ins, upd, del } from '../db.js';
import { store, cat } from '../store.js';
import { esc, ymd, parse, addMonths, monthRange, won, fmtK, modal, formObj, nn, progressBar, lsGet, lsSet } from '../utils.js';
import { empty } from '../components.js';

let cur = ymd();
let mode = lsGet('fin.mode', 'month');
let lastType = 'expense';

const sum = (l) => l.reduce((s, t) => s + Number(t.amount), 0);
const catOpts = (type, sel) => store.cats.filter((c) => c.type === type).map((c) => `<option value="${c.id}" ${sel === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('');

export async function render(el) {
  const draw = () => (mode === 'year' ? drawYear() : drawMonth());

  const header = (titleTxt) => `
    <div class="page-hd"><div><div class="eyebrow">MONEY</div><h1>${titleTxt}</h1></div>
      <div class="inline">
        <div class="datenav"><button class="btn sm ghost" data-mv="-1">◀</button><button class="btn sm ghost" id="today">이번 달</button><button class="btn sm ghost" data-mv="1">▶</button></div>
        <div class="tabs"><button data-mode="month" class="${mode === 'month' ? 'on' : ''}">월간</button><button data-mode="year" class="${mode === 'year' ? 'on' : ''}">연간</button></div>
      </div></div>`;

  const bindHeader = () => {
    el.querySelectorAll('[data-mv]').forEach((b) => (b.onclick = () => { cur = addMonths(cur, Number(b.dataset.mv) * (mode === 'year' ? 12 : 1)); draw(); }));
    el.querySelector('#today').onclick = () => { cur = ymd(); draw(); };
    el.querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => { mode = b.dataset.mode; lsSet('fin.mode', mode); draw(); }));
  };

  async function drawMonth() {
    const [from, to] = monthRange(cur);
    const txs = await all('transactions', (q) => q.gte('tx_date', from).lte('tx_date', to).order('tx_date', { ascending: false }).order('created_at', { ascending: false }));
    const inc = txs.filter((t) => t.type === 'income'); const exp = txs.filter((t) => t.type === 'expense');
    const growth = exp.filter((t) => cat(t.category_id)?.is_growth);
    const d = parse(cur);
    const today = ymd();
    const defDate = today >= from && today <= to ? today : from;
    const byDate = {}; txs.forEach((t) => (byDate[t.tx_date] ||= []).push(t));
    const budgets = store.cats.filter((c) => c.type === 'expense').map((c) => ({ c, spent: sum(exp.filter((t) => t.category_id === c.id)) })).filter((b) => b.c.budget > 0 || b.spent > 0);
    const totalBudget = store.cats.filter((c) => c.type === 'expense').reduce((s, c) => s + Number(c.budget || 0), 0);

    el.innerHTML = `${header(`${d.getFullYear()}년 ${d.getMonth() + 1}월 가계부`)}
      <div class="stat-row">
        <div class="stat"><div class="l">수입</div><div class="v">${won(sum(inc))}</div></div>
        <div class="stat"><div class="l">지출</div><div class="v">${won(sum(exp))}</div></div>
        <div class="stat"><div class="l">잔액</div><div class="v">${won(sum(inc) - sum(exp))}</div></div>
        <div class="stat y"><div class="l">자기계발 투자</div><div class="v">${won(sum(growth))}</div></div>
      </div>
      <div class="grid2" style="grid-template-columns:3fr 2fr;align-items:start">
        <section class="card">
          <form class="form" id="add" style="margin-bottom:8px">
            <div class="inline">
              <div class="seg"><label class="seg-i"><input type="radio" name="type" value="expense" ${lastType === 'expense' ? 'checked' : ''}><span>지출</span></label><label class="seg-i"><input type="radio" name="type" value="income" ${lastType === 'income' ? 'checked' : ''}><span>수입</span></label></div>
              <input type="date" name="tx_date" value="${defDate}" required style="width:auto">
              <select name="category_id" style="width:auto">${catOpts(lastType)}</select>
            </div>
            <div class="inline">
              <input type="number" name="amount" placeholder="금액(원)" min="0" step="1" required style="width:150px">
              <input class="grow" name="memo" placeholder="내용 (예: 토익 응시료)">
              <button class="btn primary">추가</button>
            </div>
          </form>
          ${txs.length ? `<ul class="tx-list">${Object.entries(byDate).map(([dt, l]) => `<li class="tx-day">${fmtK(dt)}</li>${l.map((t) => {
            const c = cat(t.category_id);
            return `<li class="tx" data-id="${t.id}"><div><div class="c">${esc(c?.name || '미분류')}${c?.is_growth ? '<span class="gw">자기계발</span>' : ''}</div>${t.memo ? `<div class="m">${esc(t.memo)}</div>` : ''}</div><span></span><span class="a ${t.type === 'income' ? 'inc' : 'exp'}">${won(t.amount)}</span></li>`;
          }).join('')}`).join('')}</ul>` : empty('이번 달 기록이 없어요.')}
        </section>
        <section class="card">
          <div class="card-hd"><h2>예산</h2><a href="#/settings">예산 설정 →</a></div>
          ${totalBudget ? `<div class="bud ${sum(exp) > totalBudget ? 'over' : ''}"><div class="t"><b>전체</b><span>${won(sum(exp))} / ${won(totalBudget)}</span></div>${progressBar(Math.round((sum(exp) / totalBudget) * 100))}</div><hr class="div">` : ''}
          ${budgets.length ? budgets.map(({ c, spent }) => `<div class="bud ${c.budget && spent > c.budget ? 'over' : ''}"><div class="t"><span>${esc(c.name)}</span><span class="muted">${won(spent)}${c.budget ? ' / ' + won(c.budget) : ''}</span></div>${c.budget ? progressBar(Math.round((spent / c.budget) * 100)) : ''}</div>`).join('') : '<p class="muted sm">설정에서 카테고리별 월 예산을 정하면 여기서 사용률을 볼 수 있어요.</p>'}
        </section>
      </div>`;
    bindHeader();
    const f = el.querySelector('#add');
    f.querySelectorAll('[name=type]').forEach((r) => (r.onchange = () => { lastType = r.value; f.category_id.innerHTML = catOpts(r.value); }));
    f.onsubmit = async (e) => {
      e.preventDefault();
      const o = formObj(f);
      o.amount = Math.round(Number(o.amount)); o.memo = nn(o.memo); o.category_id = nn(o.category_id);
      await ins('transactions', o);
      drawMonth();
    };
    el.querySelectorAll('.tx[data-id]').forEach((li) => (li.onclick = () => txModal(txs.find((t) => t.id === li.dataset.id), drawMonth)));
  }

  async function drawYear() {
    const y = parse(cur).getFullYear();
    const txs = await all('transactions', (q) => q.gte('tx_date', `${y}-01-01`).lte('tx_date', `${y}-12-31`));
    const rows = Array.from({ length: 12 }, (_, m) => {
      const l = txs.filter((t) => Number(t.tx_date.slice(5, 7)) === m + 1);
      const inc = sum(l.filter((t) => t.type === 'income')); const exp = sum(l.filter((t) => t.type === 'expense'));
      const gr = sum(l.filter((t) => t.type === 'expense' && cat(t.category_id)?.is_growth));
      return { m: m + 1, inc, exp, gr };
    });
    const T = rows.reduce((a, r) => ({ inc: a.inc + r.inc, exp: a.exp + r.exp, gr: a.gr + r.gr }), { inc: 0, exp: 0, gr: 0 });
    const expCats = store.cats.filter((c) => c.type === 'expense').map((c) => ({ c, v: sum(txs.filter((t) => t.type === 'expense' && t.category_id === c.id)) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
    const max = Math.max(1, ...expCats.map((x) => x.v));
    const nowM = ymd().slice(0, 7);

    el.innerHTML = `${header(`${y}년 가계 결산`)}
      <div class="stat-row">
        <div class="stat"><div class="l">연 수입</div><div class="v">${won(T.inc)}</div></div>
        <div class="stat"><div class="l">연 지출</div><div class="v">${won(T.exp)}</div></div>
        <div class="stat"><div class="l">연 잔액</div><div class="v">${won(T.inc - T.exp)}</div></div>
        <div class="stat y"><div class="l">연 자기계발 투자</div><div class="v">${won(T.gr)}</div></div>
      </div>
      <div class="grid2" style="grid-template-columns:3fr 2fr;align-items:start">
        <section class="card tbl-wrap"><table class="tbl">
          <thead><tr><th>월</th><th>수입</th><th>지출</th><th>잔액</th><th>자기계발</th></tr></thead>
          <tbody>${rows.map((r) => `<tr class="${`${y}-${String(r.m).padStart(2, '0')}` === nowM ? 'cur' : ''}" data-m="${r.m}" style="cursor:pointer"><td>${r.m}월</td><td>${won(r.inc)}</td><td>${won(r.exp)}</td><td>${won(r.inc - r.exp)}</td><td>${won(r.gr)}</td></tr>`).join('')}</tbody>
          <tfoot><tr><td>합계</td><td>${won(T.inc)}</td><td>${won(T.exp)}</td><td>${won(T.inc - T.exp)}</td><td>${won(T.gr)}</td></tr></tfoot>
        </table></section>
        <section class="card"><h2 style="margin-bottom:10px">지출 카테고리</h2>
          ${expCats.length ? expCats.map(({ c, v }) => `<div class="bud"><div class="t"><span>${esc(c.name)}</span><span class="muted">${won(v)} · ${Math.round((v / T.exp) * 100)}%</span></div>${progressBar(Math.round((v / max) * 100))}</div>`).join('') : empty('지출 기록이 없어요.')}
        </section>
      </div>`;
    bindHeader();
    el.querySelectorAll('tr[data-m]').forEach((tr) => (tr.onclick = () => { cur = `${y}-${String(tr.dataset.m).padStart(2, '0')}-01`; mode = 'month'; lsSet('fin.mode', mode); draw(); }));
  }

  await draw();
}

function txModal(t, onDone) {
  modal({
    title: '내역 수정',
    body: `<form class="form">
      <div class="seg"><label class="seg-i"><input type="radio" name="type" value="expense" ${t.type === 'expense' ? 'checked' : ''}><span>지출</span></label><label class="seg-i"><input type="radio" name="type" value="income" ${t.type === 'income' ? 'checked' : ''}><span>수입</span></label></div>
      <div class="row2"><label>날짜<input type="date" name="tx_date" value="${t.tx_date}" required></label>
      <label>카테고리<select name="category_id">${catOpts(t.type, t.category_id)}</select></label></div>
      <label>금액(원)<input type="number" name="amount" value="${t.amount}" min="0" required></label>
      <label>내용<input name="memo" value="${esc(t.memo)}"></label>
      <div class="form-actions"><button type="button" class="btn danger" data-del>삭제</button><span class="sp"></span><button class="btn primary">저장</button></div></form>`,
    onMount(m, close) {
      const f = m.querySelector('form');
      f.querySelectorAll('[name=type]').forEach((r) => (r.onchange = () => { f.category_id.innerHTML = catOpts(r.value); }));
      f.onsubmit = async (e) => {
        e.preventDefault();
        const o = formObj(f); o.amount = Math.round(Number(o.amount)); o.memo = nn(o.memo); o.category_id = nn(o.category_id);
        await upd('transactions', t.id, o); close(); onDone();
      };
      m.querySelector('[data-del]').onclick = async () => { if (!confirm('삭제할까요?')) return; await del('transactions', t.id); close(); onDone(); };
    },
  });
}
