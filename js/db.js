import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { toast } from './utils.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

async function run(p) {
  const { data, error } = await p;
  if (error) { console.error(error); toast('오류: ' + error.message, true); throw error; }
  return data;
}

export const all = (t, f = (x) => x) => run(f(sb.from(t).select('*')));
export const ins = (t, row) => run(sb.from(t).insert(row).select().single());
export const insMany = (t, rows) => run(sb.from(t).insert(rows).select());
export const upd = (t, id, row) => run(sb.from(t).update(row).eq('id', id).select().single());
export const del = (t, id) => run(sb.from(t).delete().eq('id', id));
export const upsert = (t, row) => run(sb.from(t).upsert(row).select().single());

// 사진 ------------------------------------------------------------------
const BUCKET = 'photos';

async function resize(file, max = 1600) {
  try {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s);
    c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
    return blob ? { blob, ext: 'jpg', type: 'image/jpeg' } : null;
  } catch {
    return null;
  }
}

export async function uploadImage(file, uid) {
  const r = (await resize(file)) || {
    blob: file,
    ext: (file.name.split('.').pop() || 'jpg').toLowerCase(),
    type: file.type || 'application/octet-stream',
  };
  const path = `${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${r.ext}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, r.blob, { contentType: r.type, upsert: false });
  if (error) { toast('업로드 오류: ' + error.message, true); throw error; }
  return path;
}

export async function signedUrls(paths) {
  const list = [...new Set(paths.filter(Boolean))];
  if (!list.length) return {};
  const { data, error } = await sb.storage.from(BUCKET).createSignedUrls(list, 60 * 60);
  if (error) { console.error(error); return {}; }
  const m = {};
  data.forEach((d) => { if (d.signedUrl) m[d.path] = d.signedUrl; });
  return m;
}

export async function removeImage(path) {
  if (!path) return;
  await sb.storage.from(BUCKET).remove([path]);
}
