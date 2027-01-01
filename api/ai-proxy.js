const ALLOWED_HOSTS = new Set([
  'generativelanguage.googleapis.com',
  'api.openai.com',
  'api.deepseek.com',
  'api.cloudflare.com',
  'api.sarvam.ai',
  'api.apinex.bond'
]);

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-goog-api-key, api-subscription-key, cf-aig-gateway-id');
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

  if (target.protocol !== 'https:' || !ALLOWED_HOSTS.has(target.hostname) || target.username || target.password) {
    return res.status(400).json({ error: 'This provider URL is not allowed.' });
  }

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

    const contentType = upstream.headers.get('content-type') || 'application/json; charset=utf-8';
    res.status(upstream.status);
    res.setHeader('Content-Type', contentType);
    const body = await upstream.arrayBuffer();
    return res.send(Buffer.from(body));
  } catch (error) {
    return res.status(502).json({ error: error instanceof Error ? error.message : 'Provider request failed.' });
  }
};
