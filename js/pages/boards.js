import { all, ins, upd, del, uploadImage, signedUrls, removeImage } from '../db.js';
import { store } from '../store.js';
import { esc, ymd, modal, formObj, nn } from '../utils.js';
import { empty } from '../components.js';

const VIEWS = { list: '목록형', card: '카드형', gallery: '갤러리형' };

export async function render(el, [boardId]) {
  let q = '';
  const draw = async () => {
    const boards = await all('boards', (x) => x.order('sort').order('created_at'));
    const board = boards.find((b) => b.id === boardId) || boards[0];
    const posts = board ? await all('posts', (x) => x.eq('board_id', board.id).order('post_date', { ascending: false }).order('created_at', { ascending: false })) : [];
    const shown = q ? posts.filter((p) => (p.title + ' ' + (p.content || '')).toLowerCase().includes(q.toLowerCase())) : posts;
    const urls = board?.view_type === 'gallery' ? await signedUrls(shown.map((p) => p.image_path)) : {};

    let list = '';
    if (!board) list = empty('게시판이 없어요. 왼쪽에서 추가해 보세요.');
    else if (!shown.length) list = empty(q ? '검색 결과가 없어요.' : '첫 글을 써 보세요.');
    else if (board.view_type === 'card') list = `<div class="post-cards">${shown.map((p) => `<div class="post-card" data-id="${p.id}"><div class="d">${p.post_date}</div><h3>${esc(p.title)}</h3><p>${esc((p.content || '').slice(0, 200))}</p></div>`).join('')}</div>`;
    else if (board.view_type === 'gallery') list = `<div class="ph-grid">${shown.map((p) => urls[p.image_path] ? `<button class="ph" data-id="${p.id}"><img src="${urls[p.image_path]}" alt="" loading="lazy"><span class="cap">${esc(p.title)}</span></button>` : `<button class="ph txt" data-id="${p.id}">${esc(p.title)}</button>`).join('')}</div>`;
    else list = `<div class="post-list">${shown.map((p) => `<div class="row" data-id="${p.id}"><span class="t">${esc(p.title)}${p.image_path ? ' <span class="muted sm">📷</span>' : ''}</span><span class="d">${p.post_date}</span></div>`).join('')}</div>`;

    el.innerHTML = `
      <div class="page-hd"><div><div class="eyebrow">BOARDS</div><h1>${board ? esc(board.name) : '게시판'}</h1>${board?.description ? `<p class="muted" style="margin:4px 0 0">${esc(board.description)}</p>` : ''}</div>
        ${board ? `<div class="inline"><input id="q" placeholder="검색" value="${esc(q)}" style="width:160px"><button class="btn ghost" id="setB">게시판 설정</button><button class="btn primary" id="write">+ 글쓰기</button></div>` : ''}</div>
      <div class="bd-layout">
        <nav class="bd-side">${boards.map((b) => `<a href="#/boards/${b.id}" class="${b.id === board?.id ? 'on' : ''}"><span>${esc(b.name)}</span><span class="k">${VIEWS[b.view_type] || ''}</span></a>`).join('')}
          <button class="btn ghost sm" id="addB" style="margin-top:6px">+ 게시판 추가</button></nav>
        <div>${list}</div>
      </div>`;

    el.querySelector('#addB').onclick = () => boardForm(null, boards.length, (nb) => { location.hash = `#/boards/${nb.id}`; });
    if (!board) return;
    boardId = board.id;
    el.querySelector('#setB').onclick = () => boardForm(board, 0, draw, () => { location.hash = '#/boards'; });
    el.querySelector('#write').onclick = () => postForm(null, board, draw);
    const qi = el.querySelector('#q');
    qi.onkeydown = (e) => { if (e.key === 'Enter') { q = qi.value.trim(); draw(); } };
    el.querySelectorAll('[data-id]').forEach((n) => (n.onclick = () => postView(posts.find((p) => p.id === n.dataset.id), board, draw)));
  };
  await draw();
}

function boardForm(b, count, onDone, onDeleted) {
  const v = b || { name: '', view_type: 'list', description: '' };
  modal({
    title: b ? '게시판 설정' : '게시판 추가',
    body: `<form class="form">
      <label>이름<input name="name" required value="${esc(v.name)}" placeholder="예) 영어 공부 기록"></label>
      <label>설명<input name="description" value="${esc(v.description)}"></label>
      <label>보기 방식<div class="seg">${Object.entries(VIEWS).map(([k, l]) => `<label class="seg-i"><input type="radio" name="view_type" value="${k}" ${v.view_type === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></label>
      <p class="hint" style="margin:0">목록형: 제목·날짜 위주 · 카드형: 내용 미리보기 · 갤러리형: 사진 중심</p>
      <div class="form-actions">${b ? '<button type="button" class="btn danger" data-del>게시판 삭제</button>' : ''}<span class="sp"></span><button class="btn primary">저장</button></div></form>`,
    onMount(m, close) {
      const f = m.querySelector('form');
      f.onsubmit = async (e) => {
        e.preventDefault();
        const o = formObj(f); o.description = nn(o.description);
        const r = b ? await upd('boards', b.id, o) : await ins('boards', { ...o, sort: count });
        close(); onDone(r);
      };
      m.querySelector('[data-del]')?.addEventListener('click', async () => {
        if (!confirm(`‘${b.name}’ 게시판과 안의 글을 모두 삭제할까요?`)) return;
        await del('boards', b.id); close(); onDeleted?.();
      });
    },
  });
}

async function postView(p, board, onDone) {
  const urls = await signedUrls([p.image_path]);
  modal({
    title: p.title,
    wide: true,
    body: `<div class="muted sm" style="margin-bottom:12px">${esc(board.name)} · ${p.post_date}</div>
      ${urls[p.image_path] ? `<img class="ph-full" src="${urls[p.image_path]}" alt="" style="margin-bottom:14px">` : ''}
      <div class="post-body">${esc(p.content || '')}</div>
      <hr class="div"><div class="form-actions"><button class="btn danger" data-del>삭제</button><span class="sp"></span><button class="btn primary" data-edit>수정</button></div>`,
    onMount(m, close) {
      m.querySelector('[data-edit]').onclick = () => { close(); postForm(p, board, onDone); };
      m.querySelector('[data-del]').onclick = async () => {
        if (!confirm('글을 삭제할까요?')) return;
        await removeImage(p.image_path); await del('posts', p.id); close(); onDone();
      };
    },
  });
}

function postForm(p, board, onDone) {
  const v = p || { title: '', post_date: ymd(), content: '', image_path: null };
  modal({
    title: p ? '글 수정' : `${board.name} · 새 글`,
    wide: true,
    body: `<form class="form">
      <div class="row2" style="grid-template-columns:3fr 1fr"><label>제목<input name="title" required value="${esc(v.title)}"></label><label>날짜<input type="date" name="post_date" value="${v.post_date}"></label></div>
      <label>내용<textarea name="content" rows="14">${esc(v.content)}</textarea></label>
      <label>사진 (선택)<input type="file" name="img" accept="image/*"></label>
      ${v.image_path ? '<label class="chk"><input type="checkbox" name="rmimg"> 기존 사진 삭제</label>' : ''}
      <div class="form-actions"><span class="sp"></span><button class="btn primary">저장</button></div></form>`,
    onMount(m, close) {
      const f = m.querySelector('form');
      f.onsubmit = async (e) => {
        e.preventDefault();
        const btn = f.querySelector('.btn.primary'); btn.disabled = true;
        try {
          const F = f.elements;
          const file = F.img.files[0];
          let image_path = v.image_path || null;
          if (file || F.rmimg?.checked) { await removeImage(image_path); image_path = null; }
          if (file) image_path = await uploadImage(file, store.user.id);
          const o = { title: F.title.value.trim(), post_date: F.post_date.value || ymd(), content: F.content.value, image_path, updated_at: new Date().toISOString() };
          if (p) await upd('posts', p.id, o); else await ins('posts', { ...o, board_id: board.id });
          close(); onDone();
        } finally { btn.disabled = false; }
      };
    },
  });
}
