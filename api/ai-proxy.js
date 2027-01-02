const ALLOWED_HOSTS = new Set([
  'generativelanguage.googleapis.com',
  'api.openai.com',
  'api.deepseek.com',
  'api.cloudflare.com',
  'api.sarvam.ai',
  'api.apinex.bond',
  'api.groq.com',
  'openrouter.ai'
]);

function allowedEndpoint(url) {
  if (url.protocol !== 'https:' || !ALLOWED_HOSTS.has(url.hostname) || url.username || url.password) return false;
  const p = url.pathname;
  if (url.hostname === 'generativelanguage.googleapis.com') return /^\/v1beta\/models\/[a-zA-Z0-9._-]+:generateContent$/.test(p);
  if (url.hostname === 'api.openai.com') return p === '/v1/chat/completions' || p === '/v1/responses';
  if (url.hostname === 'api.deepseek.com') return p === '/chat/completions';
  if (url.hostname === 'api.sarvam.ai') return p === '/v2/chat/completions';
  if (url.hostname === 'api.apinex.bond') return p === '/v1/chat/completions' || p === '/v1/models';
  if (url.hostname === 'api.groq.com') return p === '/openai/v1/chat/completions';
  if (url.hostname === 'openrouter.ai') return p === '/api/v1/chat/completions';
  if (url.hostname === 'api.cloudflare.com') return /^\/client\/v4\/accounts\/[a-zA-Z0-9_-]+\/ai\/(websearch|v1\/chat\/completions)\/$/.test(p);
  return false;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-goog-api-key, api-subscription-key, cf-aig-gateway-id, HTTP-Referer, X-Title');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  let target;
  try {
    target = new URL(typeof req.query.url === 'string' ? req.query.url : '');
  } catch {
    return res.status(400).json({ error: 'A valid provider URL is required.' });
  }
  if (!allowedEndpoint(target)) return res.status(400).json({ error: 'This provider endpoint is not allowed.' });

  try {
    const headers = {};
    for (const name of ['authorization', 'content-type', 'x-goog-api-key', 'api-subscription-key', 'cf-aig-gateway-id']) {
      const value = req.headers[name];
      if (typeof value === 'string') headers[name] = value;
    }
    const upstream = await fetch(target.toString(), {
      method: req.method,
      headers,
      body: req.method === 'GET' ? undefined : (typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {})),
      redirect: 'manual',
      signal: AbortSignal.timeout(60000)
    });
    res.status(upstream.status);
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json; charset=utf-8');
    return res.send(Buffer.from(await upstream.arrayBuffer()));
  } catch (error) {
    return res.status(502).json({ error: error instanceof Error ? error.message : 'Provider request failed.' });
  }
};
