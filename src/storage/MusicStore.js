import { MUSIC_SUPABASE_URL, MUSIC_SUPABASE_PUBLISHABLE_KEY } from '../config/musicSupabase.js';

export async function uploadBlessingMusic(file) {
  if (!file || !/\\.mp3$/i.test(file.name) || (file.type && file.type !== 'audio/mpeg')) {
    throw new Error('Изаберите исправну MP3 датотеку.');
  }
  if (file.size > 10 * 1024 * 1024) throw new Error('MP3 песма мора бити мања од 10 MB.');
  const safeName = (file.name || 'pesma.mp3').normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(-80) || 'pesma.mp3';
  const objectName = `${crypto.randomUUID()}-${safeName}`;
  const response = await fetch(`${MUSIC_SUPABASE_URL}/storage/v1/object/muzika/${encodeURIComponent(objectName)}`, {
    method: 'POST',
    headers: { apikey: MUSIC_SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${MUSIC_SUPABASE_PUBLISHABLE_KEY}`, 'Content-Type': 'audio/mpeg', 'x-upsert': 'false' },
    body: file,
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(detail.message || detail.error || 'Отпремање песме није успело. Проверите интернет и покушајте поново.');
  }
  return `${MUSIC_SUPABASE_URL}/storage/v1/object/public/muzika/${encodeURIComponent(objectName)}`;
}
