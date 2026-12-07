// Proxy giữ API key bí mật. Đặt biến môi trường ANTHROPIC_API_KEY trong Netlify → Site settings → Environment variables.
export default async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  let body;
  try { body = await req.json(); } catch { return new Response('Bad request', { status: 400 }); }
  const messages = (body.messages || []).slice(-8).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content).slice(0, 2000) }));
  if (!messages.length) return new Response('Bad request', { status: 400 });
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: 'claude-haiku-4-5', max_tokens: 600, system: String(body.system || '').slice(0, 3000), messages })
  });
  if (!r.ok) return new Response('Upstream error', { status: 502 });
  const data = await r.json();
  const text = (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n');
  return Response.json({ text });
};
