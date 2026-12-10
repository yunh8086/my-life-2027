import { sb } from './db.js';
import { store, seedIfEmpty, loadMembers, loadCats, loadProfile } from './store.js';
import { esc, $, $$ } from './utils.js';
import { PLAN_YEAR } from './config.js';

const NAV = [
  ['dashboard', '오늘'], ['calendar', '캘린더'], ['todos', '할 일'], ['plans', `${PLAN_YEAR} 플랜`],
  ['ddays', 'D-Day'], ['finance', '가계부'], ['gallery', '갤러리'], ['boards', '게시판'],
  ['career', '커리어'], ['settings', '설정'],
];
const app = document.getElementById('app');
const brand = `<span class="logo"></span><span>My Franklin <b>${PLAN_YEAR}</b></span>`;

function renderLogin(msg = '') {
  app.innerHTML = `<div class="login">
    <form class="login-box" autocomplete="on">
      <div class="brand big">${brand}</div>
      <p class="muted">나를 위한 다이어리</p>
      <label>이메일<input type="email" name="email" autocomplete="username" required></label>
      <label>비밀번호<input type="password" name="password" autocomplete="current-password" required></label>
      <button class="btn primary block">시작하기</button>
      <p class="err">${esc(msg)}</p>
      <p class="hint">한 번 로그인하면 이 기기에서는 계속 유지돼요.</p>
    </form></div>`;
  const f = $('form', app);
  f.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('button', f); btn.disabled = true; btn.textContent = '확인 중…';
    const { data, error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value });
    if (error) return renderLogin('이메일 또는 비밀번호를 확인해 주세요.');
    boot(data.session);
  };
}

function renderShell() {
  app.innerHTML = `<div class="shell">
    <aside class="side" id="side">
      <div class="brand">${brand}</div>
      <nav>${NAV.map(([k, l]) => `<a href="#/${k}" data-k="${k}">${l}</a>`).join('')}</nav>
      <div class="side-ft"><span class="muted sm">${esc(store.user.email)}</span><button type="button" class="btn ghost sm" id="logout">로그아웃</button></div>
    </aside>
    <div class="scrim" id="scrim"></div>
    <div class="main">
      <header class="topbar"><button type="button" class="icon-btn" id="menuBtn" aria-label="메뉴">☰</button><div class="brand">${brand}</div></header>
      <main id="view" class="view"></main>
    </div></div>`;
  const side = $('#side');
  const toggle = (open) => { side.classList.toggle('open', open); $('#scrim').classList.toggle('on', open); };
  $('#menuBtn').onclick = () => toggle(!side.classList.contains('open'));
  $('#scrim').onclick = () => toggle(false);
  $$('nav a', side).forEach((a) => a.addEventListener('click', () => toggle(false)));
  $('#logout').onclick = () => sb.auth.signOut();
}

let token = 0;
async function route() {
  if (!store.user) return;
  const [k, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  const name = NAV.some((n) => n[0] === k) ? k : 'dashboard';
  $$('#side nav a').forEach((a) => a.classList.toggle('on', a.dataset.k === name));
  const view = $('#view');
  const box = document.createElement('div');
  box.className = 'page';
  box.innerHTML = '<div class="loading">불러오는 중…</div>';
  view.replaceChildren(box);
  window.scrollTo(0, 0);
  const my = ++token;
  try {
    const mod = await import(`./pages/${name}.js`);
    if (my !== token) return;
    await mod.render(box, rest.map(decodeURIComponent));
  } catch (e) {
    console.error(e);
    box.innerHTML = `<div class="empty">화면을 불러오지 못했어요.<br><span class="sm">${esc(e.message || e)}</span></div>`;
  }
}

async function boot(session) {
  store.user = session.user;
  renderShell();
  try {
    await seedIfEmpty();
    await Promise.all([loadMembers(), loadCats(), loadProfile()]);
  } catch (e) {
    $('#view').innerHTML = `<div class="empty">DB에 연결하지 못했어요. README의 1단계(schema.sql 실행)를 확인해 주세요.<br><span class="sm">${esc(e.message || e)}</span></div>`;
    return;
  }
  route();
}

window.addEventListener('hashchange', route);
sb.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') { store.user = null; renderLogin(); }
});

const { data: { session } } = await sb.auth.getSession();
if (session) boot(session); else renderLogin();
