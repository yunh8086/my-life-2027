import { sb, all, ins, upd, del, upsert } from '../db.js';
import { store, loadMembers, loadCats, loadProfile } from '../store.js';
import { esc, formObj, nn, toast, ymd } from '../utils.js';

const TABLES = ['profile', 'family_members', 'events', 'plans', 'milestones', 'tasks', 'ddays', 'fin_categories', 'transactions', 'boards', 'posts', 'photos', 'career_items', 'documents'];

export async function render(el) {
  const draw = async () => {
    const p = store.profile || {};
    el.innerHTML = `
      <div class="page-hd"><div><div class="eyebrow">SETTINGS</div><h1>설정</h1></div></div>
      <div class="grid2" style="align-items:start">
        <div class="stack">
          <section class="card">
            <h2 style="margin-bottom:4px">나의 사명서</h2>
            <p class="hint" style="margin:0 0 12px">프랭클린 플래너의 출발점이에요. ‘오늘’ 화면 맨 위에 보여요.</p>
            <form class="form" id="mission">
              <label>사명서<textarea name="mission" rows="4" placeholder="예) 나는 배움을 멈추지 않는 사람으로서, 일과 가족 모두에서 신뢰받는 사람이 된다.">${esc(p.mission)}</textarea></label>
              <label>핵심 가치<textarea name="core_values" rows="3" placeholder="예) 성장 · 가족 · 정직 · 건강">${esc(p.core_values)}</textarea></label>
              <div class="form-actions"><span class="sp"></span><button class="btn primary">저장</button></div>
            </form>
          </section>
          <section class="card">
            <h2 style="margin-bottom:4px">인적사항 · 자기소개</h2>
            <p class="hint" style="margin:0 0 12px">이력서 머리말에 들어가요.</p>
            <form class="form" id="prof">
              <div class="row2"><label>이름<input name="name" value="${esc(p.name)}"></label><label>한 줄 소개<input name="headline" value="${esc(p.headline)}" placeholder="예) 15년차 운영기획 전문가"></label></div>
              <div class="row2"><label>이메일<input name="email" value="${esc(p.email)}"></label><label>연락처<input name="phone" value="${esc(p.phone)}"></label></div>
              <div class="row2"><label>주소<input name="address" value="${esc(p.address)}"></label><label>생년월일<input name="birth" value="${esc(p.birth)}" placeholder="선택"></label></div>
              <label>요약 자기소개<textarea name="intro" rows="4">${esc(p.intro)}</textarea></label>
              <div class="form-actions"><span class="sp"></span><button class="btn primary">저장</button></div>
            </form>
          </section>
        </div>
        <div class="stack">
          <section class="card">
            <h2 style="margin-bottom:4px">가족 구성원</h2>
            <p class="hint" style="margin:0 0 10px">캘린더에서 색으로 구분돼요.</p>
            <div id="mems">${store.members.map((m) => `<div class="set-row" data-id="${m.id}"><input type="color" value="${m.color}"><input class="nm" value="${esc(m.name)}"><button class="btn sm" data-save>저장</button><button class="icon-btn" data-del aria-label="삭제">✕</button></div>`).join('')}</div>
            <form class="inline" id="addMem" style="margin-top:8px"><input type="color" name="color" value="#8a8a8a" style="width:46px"><input class="grow" name="name" placeholder="이름 추가" required><button class="btn">추가</button></form>
          </section>
          <section class="card">
            <h2 style="margin-bottom:4px">가계부 카테고리 · 월 예산</h2>
            <p class="hint" style="margin:0 0 10px">‘자기계발’에 체크한 지출은 투자 금액으로 따로 모아서 보여 줘요.</p>
            <div id="cats">${store.cats.map((c) => `<div class="cat-row" data-id="${c.id}">
              <span class="tag ${c.type === 'income' ? '' : 'bk'}">${c.type === 'income' ? '수입' : '지출'}</span>
              <input class="nm" value="${esc(c.name)}">
              <input class="bg" type="number" min="0" step="10000" value="${c.budget || ''}" placeholder="월 예산" ${c.type === 'income' ? 'disabled' : ''}>
              <label class="chk" style="display:flex;gap:4px;white-space:nowrap"><input type="checkbox" class="gw" ${c.is_growth ? 'checked' : ''} ${c.type === 'income' ? 'disabled' : ''}>자기계발</label>
              <button class="btn sm" data-save>저장</button><button class="icon-btn" data-del aria-label="삭제">✕</button></div>`).join('')}</div>
            <form class="inline" id="addCat" style="margin-top:8px"><select name="type" style="width:auto"><option value="expense">지출</option><option value="income">수입</option></select><input class="grow" name="name" placeholder="카테고리 추가" required><button class="btn">추가</button></form>
          </section>
          <section class="card">
            <h2 style="margin-bottom:4px">데이터 백업</h2>
            <p class="hint" style="margin:0 0 10px">모든 기록을 JSON 파일 하나로 내려받아요. 사진 파일은 포함되지 않아요.</p>
            <button class="btn" id="export">전체 데이터 내려받기</button>
          </section>
          <section class="card">
            <h2 style="margin-bottom:10px">계정</h2>
            <div class="inline"><span class="muted">${esc(store.user.email)}</span><span class="sp"></span><button class="btn" id="logout">로그아웃</button></div>
          </section>
        </div>
      </div>`;

    const saveProfile = async (o) => {
      await upsert('profile', { ...o, user_id: store.user.id, updated_at: new Date().toISOString() });
      await loadProfile(); toast('저장했어요.');
    };
    el.querySelector('#mission').onsubmit = (e) => { e.preventDefault(); const o = formObj(e.target); saveProfile({ mission: nn(o.mission), core_values: nn(o.core_values) }); };
    el.querySelector('#prof').onsubmit = (e) => {
      e.preventDefault(); const o = formObj(e.target);
      Object.keys(o).forEach((k) => (o[k] = nn(o[k]))); saveProfile(o);
    };

    el.querySelector('#mems').onclick = async (e) => {
      const row = e.target.closest('.set-row'); if (!row) return;
      if (e.target.closest('[data-save]')) {
        await upd('family_members', row.dataset.id, { name: row.querySelector('.nm').value.trim() || '이름', color: row.querySelector('[type=color]').value });
        await loadMembers(); toast('저장했어요.');
      } else if (e.target.closest('[data-del]')) {
        if (!confirm('이 구성원을 삭제할까요? 해당 일정은 ‘미지정’으로 남아요.')) return;
        await del('family_members', row.dataset.id); await loadMembers(); draw();
      }
    };
    el.querySelector('#addMem').onsubmit = async (e) => {
      e.preventDefault(); const o = formObj(e.target);
      await ins('family_members', { ...o, sort: store.members.length }); await loadMembers(); draw();
    };

    el.querySelector('#cats').onclick = async (e) => {
      const row = e.target.closest('.cat-row'); if (!row) return;
      if (e.target.closest('[data-save]')) {
        await upd('fin_categories', row.dataset.id, { name: row.querySelector('.nm').value.trim() || '카테고리', budget: Number(row.querySelector('.bg').value) || 0, is_growth: row.querySelector('.gw').checked });
        await loadCats(); toast('저장했어요.');
      } else if (e.target.closest('[data-del]')) {
        if (!confirm('카테고리를 삭제할까요? 기존 내역은 ‘미분류’로 남아요.')) return;
        await del('fin_categories', row.dataset.id); await loadCats(); draw();
      }
    };
    el.querySelector('#addCat').onsubmit = async (e) => {
      e.preventDefault(); const o = formObj(e.target);
      await ins('fin_categories', { ...o, sort: store.cats.length }); await loadCats(); draw();
    };

    el.querySelector('#export').onclick = async () => {
      const out = { exported_at: new Date().toISOString() };
      for (const t of TABLES) out[t] = await all(t);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }));
      a.download = `my-franklin-backup-${ymd()}.json`;
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    el.querySelector('#logout').onclick = () => sb.auth.signOut();
  };
  await draw();
}
