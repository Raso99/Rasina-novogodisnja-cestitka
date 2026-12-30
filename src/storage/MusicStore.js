import { MUSIC_SUPABASE_URL, MUSIC_SUPABASE_PUBLISHABLE_KEY } from '../config/musicSupabase.js';

export async function uploadBlessingMusic(file, onProgress = () => {}) {
  if (!file || !/\\.mp3$/i.test(file.name)) {
    throw new Error('Изаберите исправну MP3 датотеку.');
  }
  if (file.size > 10 * 1024 * 1024) throw new Error('MP3 песма мора бити мања од 10 MB.');
  const safeName = (file.name || 'pesma.mp3').normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(-80) || 'pesma.mp3';
  const objectName = `${crypto.randomUUID()}-${safeName}`;
  const url = `${MUSIC_SUPABASE_URL}/storage/v1/object/Muzika/${encodeURIComponent(objectName)}`;

  await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.setRequestHeader('apikey', MUSIC_SUPABASE_PUBLISHABLE_KEY);
    xhr.setRequestHeader('Authorization', `Bearer ${MUSIC_SUPABASE_PUBLISHABLE_KEY}`);
    xhr.setRequestHeader('Content-Type', 'audio/mpeg');
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable) onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
    });
    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        let detail = {};
        try { detail = JSON.parse(xhr.responseText || '{}'); } catch {}
        reject(new Error(detail.message || detail.error || 'Отпремање песме није успело. Проверите интернет и покушајте поново.'));
      }
    });
    xhr.addEventListener('error', () => reject(new Error('Грешка мреже током отпремања песме. Покушајте поново.')));
    xhr.addEventListener('abort', () => reject(new Error('Отпремање песме је прекинуто.')));
    xhr.send(file);
  });

  return `${MUSIC_SUPABASE_URL}/storage/v1/object/public/Muzika/${encodeURIComponent(objectName)}`;
}
