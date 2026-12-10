import { all, insMany, upsert } from './db.js';

export const store = { user: null, members: [], cats: [], profile: null };

const DEF_MEMBERS = [['나', '#FFD400'], ['배우자', '#111111'], ['첫째', '#8A8A8A'], ['둘째', '#C8C8C8']];
const DEF_CATS = [
  ['income', '급여'], ['income', '부수입'], ['income', '기타 수입'],
  ['expense', '식비'], ['expense', '주거·공과금'], ['expense', '교통·차량'], ['expense', '육아·아이 교육'],
  ['expense', '자기계발', true], ['expense', '의료·건강'], ['expense', '생활·쇼핑'],
  ['expense', '경조사·선물'], ['expense', '보험·저축'], ['expense', '기타 지출'],
];
const DEF_BOARDS = [
  ['일기', 'list', '하루를 돌아보는 짧은 기록'],
  ['강의·독서 노트', 'card', '배운 것을 내 언어로 정리'],
  ['포트폴리오', 'gallery', '결과물과 수료증 모음'],
];

// 첫 로그인 때 기본 데이터 만들기
export async function seedIfEmpty() {
  const [m, c, b, p] = await Promise.all([
    all('family_members', (q) => q.limit(1)),
    all('fin_categories', (q) => q.limit(1)),
    all('boards', (q) => q.limit(1)),
    all('profile', (q) => q.limit(1)),
  ]);
  const jobs = [];
  if (!m.length) jobs.push(insMany('family_members', DEF_MEMBERS.map(([name, color], i) => ({ name, color, sort: i }))));
  if (!c.length) jobs.push(insMany('fin_categories', DEF_CATS.map(([type, name, g], i) => ({ type, name, is_growth: !!g, sort: i }))));
  if (!b.length) jobs.push(insMany('boards', DEF_BOARDS.map(([name, view_type, description], i) => ({ name, view_type, description, sort: i }))));
  if (!p.length) jobs.push(upsert('profile', { user_id: store.user.id, email: store.user.email }));
  await Promise.all(jobs);
}

export async function loadMembers() {
  store.members = await all('family_members', (q) => q.order('sort').order('created_at'));
  return store.members;
}
export async function loadCats() {
  store.cats = await all('fin_categories', (q) => q.order('sort'));
  return store.cats;
}
export async function loadProfile() {
  const r = await all('profile', (q) => q.limit(1));
  store.profile = r[0] || null;
  return store.profile;
}

export const member = (id) => store.members.find((m) => m.id === id);
export const memberColor = (id) => member(id)?.color || '#111111';
export const cat = (id) => store.cats.find((c) => c.id === id);
