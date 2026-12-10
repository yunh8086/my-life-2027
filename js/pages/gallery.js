import { all, ins, upd, del, uploadImage, signedUrls, removeImage } from '../db.js';
import { store } from '../store.js';
import { esc, ymd, fmtK, modal, toast } from '../utils.js';
import { empty } from '../components.js';

let year = new Date().getFullYear();

export async function render(el) {
  const draw = async () => {
    const photos = await all('photos', (q) => q.gte('taken_date', `${year}-01-01`).lte('taken_date', `${year}-12-31`).order('taken_date', { ascending: false }).order('created_at', { ascending: false }));
    const urls = await signedUrls(photos.map((p) => p.path));
    const byMonth = {};
    photos.forEach((p) => (byMonth[p.taken_date.slice(0, 7)] ||= []).push(p));

    el.innerHTML = `
      <div class="page-hd"><div><div class="eyebrow">GALLERY</div><h1>갤러리</h1></div>
        <div class="inline">
          <div class="datenav"><button class="btn sm ghost" data-mv="-1">◀</button><b>${year}년</b><button class="btn sm ghost" data-mv="1">▶</button></div>
          <input type="date" id="upDate" value="${ymd()}" style="width:auto" title="사진 날짜">
          <label class="btn primary" style="cursor:pointer">+ 사진 올리기<input type="file" id="files" accept="image/*" multiple hidden></label>
        </div></div>
      <p class="hint" style="margin-top:-12px">선택한 날짜로 저장돼요. 사진은 자동으로 줄여서(최대 1600px) 저장 공간을 아껴요.</p>
      ${photos.length ? Object.entries(byMonth).map(([m, l]) => `<div class="ph-month">${Number(m.slice(5))}월 <span class="muted sm">${l.length}장</span></div>
        <div class="ph-grid">${l.map((p) => `<button class="ph" data-id="${p.id}">${urls[p.path] ? `<img src="${urls[p.path]}" alt="${esc(p.caption || '')}" loading="lazy">` : ''}${p.caption ? `<span class="cap">${esc(p.caption)}</span>` : ''}</button>`).join('')}</div>`).join('') : empty(`${year}년에 올린 사진이 없어요.`)}`;

    el.querySelectorAll('[data-mv]').forEach((b) => (b.onclick = () => { year += Number(b.dataset.mv); draw(); }));
    el.querySelector('#files').onchange = async (e) => {
      const files = [...e.target.files];
      if (!files.length) return;
      const date = el.querySelector('#upDate').value || ymd();
      toast(`${files.length}장 올리는 중…`);
      let ok = 0;
      for (const f of files) {
        try { const path = await uploadImage(f, store.user.id); await ins('photos', { path, taken_date: date }); ok++; } catch { /* 토스트로 안내됨 */ }
      }
      toast(`${ok}장을 올렸어요.`);
      year = Number(date.slice(0, 4));
      draw();
    };
    el.querySelectorAll('.ph[data-id]').forEach((b) => (b.onclick = () => view(photos.find((p) => p.id === b.dataset.id), urls, draw)));
  };
  await draw();
}

function view(p, urls, onDone) {
  modal({
    title: fmtK(p.taken_date),
    wide: true,
    body: `<img class="ph-full" src="${urls[p.path] || ''}" alt="">
      <form class="form" style="margin-top:14px">
        <div class="row2"><label>날짜<input type="date" name="d" value="${p.taken_date}"></label><label>설명<input name="c" value="${esc(p.caption)}" placeholder="이 날의 한 줄"></label></div>
        <div class="form-actions"><button type="button" class="btn danger" data-del>삭제</button><a class="btn ghost" href="${urls[p.path] || '#'}" target="_blank" rel="noopener">원본 열기</a><span class="sp"></span><button class="btn primary">저장</button></div>
      </form>`,
    onMount(m, close) {
      const f = m.querySelector('form');
      f.onsubmit = async (e) => {
        e.preventDefault();
        await upd('photos', p.id, { taken_date: f.d.value || p.taken_date, caption: f.c.value.trim() || null });
        close(); onDone();
      };
      m.querySelector('[data-del]').onclick = async () => {
        if (!confirm('사진을 삭제할까요?')) return;
        await removeImage(p.path); await del('photos', p.id); close(); onDone();
      };
    },
  });
}
