import { all, ins, upd, del } from '../db.js';
import { store } from '../store.js';
import { esc, ymd, fmtDot, modal, formObj, nn, toast, lsGet, lsSet } from '../utils.js';
import { empty } from '../components.js';

// kind: [이름, 제목 라벨, 기관 라벨, 역할 라벨, 기간형 여부]
export const KINDS = {
  experience: ['경력', '회사명', '부서', '직무·직급', true],
  project: ['프로젝트', '프로젝트명', '소속·고객사', '나의 역할', true],
  education: ['학력', '학교명', '구분 (졸업·재학·편입 등)', '전공·학위', true],
  certificate: ['자격증', '자격증명', '발급기관', '등급·자격번호', false],
  language: ['어학', '시험명', '주관기관', '점수·등급', false],
  training: ['교육·연수', '과정명', '교육기관', '이수 시간', true],
  award: ['수상', '수상명', '수여기관', '등급', false],
  skill: ['기술·역량', '기술명', '분류', '수준', false],
};

const period = (i) => {
  const ranged = KINDS[i.kind]?.[4];
  if (!ranged) return fmtDot(i.end_date || i.start_date);
  const s = fmtDot(i.start_date); const e = i.is_current ? '현재' : fmtDot(i.end_date);
  return s && e ? `${s} – ${e}` : s || e;
};
const sortItems = (l) => [...l].sort((a, b) => (b.is_current - a.is_current) || (b.end_date || b.start_date || '').localeCompare(a.end_date || a.start_date || ''));

const TABS = [['items', '이력 관리'], ['resume', '이력서'], ['cover', '자기소개서']];

export async function render(el, [tab = 'items', docId]) {
  if (!TABS.some((t) => t[0] === tab)) tab = 'items';
  const tabs = `<div class="tabs no-print" style="margin-bottom:20px">${TABS.map(([k, l]) => `<a href="#/career/${k}" class="${tab === k ? 'on' : ''}">${l}</a>`).join('')}</div>`;
  const head = (sub) => `<div class="page-hd no-print"><div><div class="eyebrow">CAREER</div><h1>커리어</h1>${sub ? `<p class="muted" style="margin:4px 0 0">${sub}</p>` : ''}</div></div>${tabs}`;
  if (tab === 'items') return items(el, head);
  if (tab === 'resume') return resume(el, head);
  return cover(el, head, docId);
}

// ── 이력 관리 ─────────────────────────────────────────────────────────
async function items(el, head) {
  const draw = async () => {
    const list = await all('career_items');
    el.innerHTML = `${head('경력·학력·자격을 쌓아 두면 이력서와 자기소개서에 자동으로 쓰여요.')}
      ${Object.entries(KINDS).map(([k, [name]]) => {
        const l = sortItems(list.filter((i) => i.kind === k));
        return `<section class="car-sec"><h3><span>${name} <span class="muted sm">${l.length}</span></span><button class="btn sm ghost" data-add="${k}">+ 추가</button></h3>
          ${l.length ? l.map((i) => `<div class="car-item" data-id="${i.id}"><span class="p">${period(i)}</span><div><b>${esc(i.title)}</b>${i.role ? ` · ${esc(i.role)}` : ''}${i.org ? ` <span class="muted sm">${esc(i.org)}</span>` : ''}${i.description ? `<div class="d">${esc(i.description)}</div>` : ''}</div></div>`).join('') : '<p class="muted sm" style="margin:4px 0">-</p>'}</section>`;
      }).join('')}`;
    el.querySelectorAll('[data-add]').forEach((b) => (b.onclick = () => itemForm(null, b.dataset.add, draw)));
    el.querySelectorAll('.car-item').forEach((n) => (n.onclick = () => itemForm(list.find((i) => i.id === n.dataset.id), null, draw)));
  };
  await draw();
}

function itemForm(it, kind, onDone) {
  const v = it || { kind, title: '', org: '', role: '', start_date: '', end_date: '', is_current: false, description: '' };
  const fields = (k) => {
    const [, t, o, r, ranged] = KINDS[k];
    return `<label>${t}<input name="title" required value="${esc(v.title)}"></label>
      <div class="row2"><label>${o}<input name="org" value="${esc(v.org)}"></label><label>${r}<input name="role" value="${esc(v.role)}"></label></div>
      ${ranged ? `<div class="row2"><label>시작<input type="date" name="start_date" value="${v.start_date || ''}"></label><label>종료<input type="date" name="end_date" value="${v.end_date || ''}"></label></div>
        <label class="chk"><input type="checkbox" name="is_current" ${v.is_current ? 'checked' : ''}> 현재 진행 중</label>`
        : `<label>취득·응시일<input type="date" name="end_date" value="${v.end_date || v.start_date || ''}"></label>`}
      <label>설명·성과<textarea name="description" rows="5" placeholder="숫자로 보여 주면 좋아요. 예) 운영 프로세스 개선으로 처리 시간 30% 단축">${esc(v.description)}</textarea></label>`;
  };
  modal({
    title: it ? '이력 수정' : `${KINDS[kind][0]} 추가`,
    body: `<form class="form"><label>구분<select name="kind">${Object.entries(KINDS).map(([k, [n]]) => `<option value="${k}" ${v.kind === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <div id="flds" class="form">${fields(v.kind)}</div>
      <div class="form-actions">${it ? '<button type="button" class="btn danger" data-del>삭제</button>' : ''}<span class="sp"></span><button class="btn primary">저장</button></div></form>`,
    onMount(m, close) {
      const f = m.querySelector('form');
      f.elements.kind.onchange = (e) => {
        const cur = formObj(f); Object.assign(v, cur, { is_current: !!cur.is_current });
        m.querySelector('#flds').innerHTML = fields(e.target.value);
      };
      f.onsubmit = async (e) => {
        e.preventDefault();
        const o = formObj(f);
        const row = {
          kind: o.kind, title: o.title, org: nn(o.org), role: nn(o.role), description: nn(o.description),
          start_date: nn(o.start_date) ?? null, end_date: o.is_current ? null : nn(o.end_date) ?? null, is_current: !!o.is_current,
        };
        if (it) await upd('career_items', it.id, row); else await ins('career_items', row);
        close(); onDone();
      };
      m.querySelector('[data-del]')?.addEventListener('click', async () => {
        if (!confirm('삭제할까요?')) return;
        await del('career_items', it.id); close(); onDone();
      });
    },
  });
}

// ── 이력서 ───────────────────────────────────────────────────────────
async function resume(el, head) {
  const list = await all('career_items');
  const p = store.profile || {};
  let on = lsGet('resume.sections', Object.keys(KINDS));
  const draw = () => {
    const secs = Object.keys(KINDS).filter((k) => on.includes(k)).map((k) => [k, sortItems(list.filter((i) => i.kind === k))]).filter(([, l]) => l.length);
    el.innerHTML = `${head()}
      <div class="doc-layout">
        <article class="paper" id="print-area">
          <div class="rs-head"><div class="rs-name">${esc(p.name || '이름')}</div>
            ${p.headline ? `<div class="hl">${esc(p.headline)}</div>` : ''}
            <div class="ct">${[p.email, p.phone, p.address, p.birth].filter(Boolean).map(esc).join(' · ')}</div></div>
          ${p.intro ? `<div class="rs-intro">${esc(p.intro)}</div>` : ''}
          ${secs.map(([k, l]) => `<section class="rs-sec"><h2>${KINDS[k][0]}</h2>${l.map((i) => `<div class="rs-it"><div class="p">${period(i)}</div><div><b>${esc(i.title)}</b>${i.role ? ` · ${esc(i.role)}` : ''}${i.org ? ` <span class="muted">| ${esc(i.org)}</span>` : ''}${i.description ? `<div class="d">${esc(i.description)}</div>` : ''}</div></div>`).join('')}</section>`).join('') || '<p class="muted">이력 관리에서 항목을 추가하면 여기에 채워져요.</p>'}
          <div class="muted sm" style="text-align:right;margin-top:24px">${ymd().replace(/-/g, '.')} 기준</div>
        </article>
        <aside class="card no-print stack">
          <button class="btn primary block" id="print">PDF로 저장 · 인쇄</button>
          <p class="hint" style="margin:-8px 0 0">인쇄 창에서 ‘PDF로 저장’을 고르세요.</p>
          <div><h3 style="margin-bottom:8px">넣을 항목</h3>${Object.entries(KINDS).map(([k, [n]]) => `<label class="chk" style="display:flex;gap:8px;padding:3px 0"><input type="checkbox" data-sec="${k}" ${on.includes(k) ? 'checked' : ''}> ${n} <span class="muted sm">${list.filter((i) => i.kind === k).length}</span></label>`).join('')}</div>
          <a class="btn ghost" href="#/settings">인적사항·자기소개 수정</a>
          <a class="btn ghost" href="#/career/items">이력 항목 수정</a>
        </aside>
      </div>`;
    el.querySelector('#print').onclick = () => window.print();
    el.querySelectorAll('[data-sec]').forEach((c) => (c.onchange = () => {
      on = c.checked ? [...on, c.dataset.sec] : on.filter((x) => x !== c.dataset.sec);
      lsSet('resume.sections', on); draw();
    }));
  };
  draw();
}

// ── 자기소개서 ───────────────────────────────────────────────────────
const DEFAULT_SECTIONS = [
  ['성장과정 및 가치관', '나를 만든 경험 하나와, 그 경험이 지금 일하는 방식에 준 영향'],
  ['지원동기', '왜 이 회사·이 직무인가? 회사의 방향과 나의 경력 목표가 만나는 지점'],
  ['직무역량 및 경험', '상황 → 내가 한 일 → 결과(숫자: %, 기간, 비용, 인원)'],
  ['입사 후 포부', '입사 1년 / 3년 안에 기여할 구체적인 일'],
];

async function cover(el, head, docId) {
  const [docs, list] = await Promise.all([
    all('documents', (q) => q.eq('kind', 'cover').order('updated_at', { ascending: false })),
    all('career_items'),
  ]);
  const doc = docs.find((d) => d.id === docId) || docs[0];

  const newDoc = async (base) => {
    const content = base ? structuredClone(base.content) : { target: '', sections: DEFAULT_SECTIONS.map(([title, guide]) => ({ title, guide, body: '', limit: 1000 })) };
    const d = await ins('documents', { kind: 'cover', title: base ? `${base.title} (복사본)` : '새 자기소개서', content });
    location.hash = `#/career/cover/${d.id}`;
  };

  const side = `<nav class="doc-list">${docs.map((d) => `<a href="#/career/cover/${d.id}" class="${d.id === doc?.id ? 'on' : ''}">${esc(d.title)}</a>`).join('')}</nav>
    <button class="btn ghost block" id="new" style="height:38px">+ 새 자기소개서</button>`;

  if (!doc) {
    el.innerHTML = `${head('지원처마다 복사해서 고쳐 쓰면 편해요.')}${empty('아직 자기소개서가 없어요.<br><br><button class="btn primary" id="new">+ 새 자기소개서 만들기</button>')}`;
    el.querySelector('#new').onclick = () => newDoc();
    return;
  }

  const c = doc.content || {};
  c.sections ||= [];
  let lastTa = null;
  let timer = null;
  const count = (s) => `공백 포함 ${s.length}자 · 제외 ${s.replace(/\s/g, '').length}자`;

  el.innerHTML = `${head('지원처마다 복사해서 고쳐 쓰면 편해요.')}
    <div class="doc-layout no-print">
      <section class="card">
        <div class="form">
          <div class="row2"><label>문서 이름<input id="dtitle" value="${esc(doc.title)}"></label><label>지원처 · 직무<input id="dtarget" value="${esc(c.target)}" placeholder="예) ○○기업 운영기획 경력직"></label></div>
        </div>
        <hr class="div">
        <div id="secs">${c.sections.map((s, i) => `<div class="cl-sec" data-i="${i}">
          <div class="h"><input class="st" value="${esc(s.title)}" aria-label="항목 제목"><input class="lim" type="number" min="0" step="100" value="${s.limit || ''}" placeholder="글자 제한" style="width:110px" title="글자 수 제한 (공백 포함)"><button class="icon-btn" data-rm="${i}" aria-label="항목 삭제">✕</button></div>
          ${s.guide ? `<div class="hint" style="margin:0">💡 ${esc(s.guide)}</div>` : ''}
          <textarea class="sb" rows="9">${esc(s.body)}</textarea>
          <div class="cl-count"></div></div>`).join('')}</div>
        <button class="btn ghost" id="addSec">+ 항목 추가</button>
      </section>
      <aside class="stack">
        <section class="card stack" style="gap:8px">${side}</section>
        <section class="card stack" style="gap:8px">
          <div class="muted sm" id="saved">자동 저장돼요</div>
          <button class="btn primary" id="print">PDF로 저장 · 인쇄</button>
          <button class="btn" id="copy">복사본 만들기</button>
          <button class="btn danger" id="rmDoc">삭제</button>
        </section>
        <section class="card"><h3 style="margin-bottom:4px">내 이력에서 근거 넣기</h3><p class="hint" style="margin:0 0 8px">마지막으로 쓰던 칸의 커서 위치에 들어가요.</p>
          <div class="ev-list">${sortItems(list).map((i) => `<button data-ci="${i.id}"><b>${esc(i.title)}</b><br><span class="muted sm">${KINDS[i.kind]?.[0] || ''} · ${period(i)}</span></button>`).join('') || '<p class="muted sm">이력 관리에 항목을 추가해 보세요.</p>'}</div>
        </section>
      </aside>
    </div>
    <div id="print-area" class="print-only cl-print"></div>`;

  const read = () => {
    doc.title = el.querySelector('#dtitle').value.trim() || '자기소개서';
    c.target = el.querySelector('#dtarget').value.trim();
    el.querySelectorAll('.cl-sec').forEach((n) => {
      const s = c.sections[Number(n.dataset.i)];
      s.title = n.querySelector('.st').value; s.body = n.querySelector('.sb').value; s.limit = Number(n.querySelector('.lim').value) || 0;
    });
  };
  const save = async () => {
    timer = null;
    read();
    await upd('documents', doc.id, { title: doc.title, content: c, updated_at: new Date().toISOString() });
    el.querySelector('#saved').textContent = `저장됨 · ${new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}`;
  };
  const schedule = () => { el.querySelector('#saved').textContent = '저장 중…'; clearTimeout(timer); timer = setTimeout(save, 1200); };
  const refreshCount = (n) => {
    const body = n.querySelector('.sb').value; const lim = Number(n.querySelector('.lim').value) || 0;
    const cc = n.querySelector('.cl-count');
    cc.textContent = count(body) + (lim ? ` / ${lim}자` : '');
    cc.classList.toggle('over', !!lim && body.length > lim);
  };
  el.querySelectorAll('.cl-sec').forEach((n) => {
    refreshCount(n);
    n.querySelector('.sb').addEventListener('focus', (e) => (lastTa = e.target));
    n.addEventListener('input', () => { refreshCount(n); schedule(); });
  });
  el.querySelector('#dtitle').oninput = schedule;
  el.querySelector('#dtarget').oninput = schedule;
  el.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = async () => {
    if (!confirm('이 항목을 삭제할까요?')) return;
    read(); c.sections.splice(Number(b.dataset.rm), 1); await save(); cover(el, head, doc.id);
  }));
  el.querySelector('#addSec').onclick = async () => { read(); c.sections.push({ title: '새 항목', guide: '', body: '', limit: 0 }); await save(); cover(el, head, doc.id); };
  el.querySelector('#new').onclick = async () => { clearTimeout(timer); await save(); newDoc(); };
  el.querySelector('#copy').onclick = async () => { clearTimeout(timer); await save(); newDoc(doc); };
  el.querySelector('#rmDoc').onclick = async () => {
    if (!confirm(`‘${doc.title}’을 삭제할까요?`)) return;
    clearTimeout(timer); await del('documents', doc.id); location.hash = '#/career/cover'; toast('삭제했어요.');
  };
  el.querySelectorAll('[data-ci]').forEach((b) => (b.onclick = () => {
    const i = list.find((x) => x.id === b.dataset.ci);
    const ta = lastTa || el.querySelector('.sb');
    if (!ta) return;
    const line = `[${period(i)}] ${i.title}${i.role ? ' · ' + i.role : ''}${i.org ? ' (' + i.org + ')' : ''}${i.description ? ' — ' + i.description.split('\n')[0] : ''}`;
    const s = ta.selectionStart ?? ta.value.length;
    const pre = ta.value.slice(0, s); const post = ta.value.slice(ta.selectionEnd ?? s);
    const ins2 = (pre && !pre.endsWith('\n') ? '\n' : '') + line + '\n';
    ta.value = pre + ins2 + post;
    ta.focus(); ta.selectionStart = ta.selectionEnd = (pre + ins2).length;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }));
  el.querySelector('#print').onclick = async () => {
    clearTimeout(timer); await save();
    const p = store.profile || {};
    el.querySelector('#print-area').innerHTML = `<div class="rs-head"><div class="rs-name">자기소개서</div><div class="hl">${esc(p.name || '')}${c.target ? ' · ' + esc(c.target) : ''}</div></div>
      ${c.sections.map((s) => `<h2>${esc(s.title)}</h2><p>${esc(s.body)}</p>`).join('')}`;
    window.print();
  };
  // 다른 화면으로 이동할 때 저장 대기분 바로 저장
  const flush = () => { if (timer) { clearTimeout(timer); timer = null; save(); } window.removeEventListener('hashchange', flush); };
  window.addEventListener('hashchange', flush);
}
