// Lưu tiến độ học viên vào Netlify Blobs.
// Biến môi trường trên Netlify: CLASS_CODE (mã lớp, mặc định PAN01), TEACHER_PASSWORD (bắt buộc để xem kết quả).
import { getStore } from '@netlify/blobs';

const json = (o, status = 200) => Response.json(o, { status });
const slug = n => n.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export default async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const b = await req.json().catch(() => ({}));
  const store = getStore('students');

  if (b.action === 'list') {
    const pass = process.env.TEACHER_PASSWORD;
    if (!pass || b.pass !== pass) return json({ error: 'bad-pass' }, 401);
    const { blobs } = await store.list();
    const students = await Promise.all(blobs.map(x => store.get(x.key, { type: 'json' })));
    return json({ students: students.filter(Boolean) });
  }

  const CODE = (process.env.CLASS_CODE || 'PAN01').trim().toUpperCase();
  if (String(b.code || '').trim().toUpperCase() !== CODE) return json({ error: 'bad-code' }, 403);
  const name = String(b.name || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  const key = slug(name);
  if (!key) return json({ error: 'bad-name' }, 400);

  const now = new Date().toISOString();
  const rec = (await store.get(key, { type: 'json' })) || { name, created: now, days: {}, speaks: [] };
  rec.last = now;

  if (b.action === 'save') {
    const n = String(parseInt(b.day, 10));
    if (n === 'NaN') return json({ error: 'bad-day' }, 400);
    const d = rec.days[n] || { stars: 0, plays: 0 };
    d.stars = Math.max(d.stars || 0, Math.min(3, b.stars | 0));
    d.plays = (d.plays || 0) + 1;
    d.lastMistakes = b.mistakes | 0;
    d.last = now;
    rec.days[n] = d;
    if (b.text) {
      rec.speaks = [{ day: +n, at: now, text: String(b.text).slice(0, 1500), fb: String(b.fb || '').slice(0, 2000), score: typeof b.score === 'number' ? b.score : null }, ...(rec.speaks || [])].slice(0, 40);
    }
  }

  await store.setJSON(key, rec);
  return json(rec);
};
