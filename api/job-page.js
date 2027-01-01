const dns = require('node:dns/promises');
const net = require('node:net');

function isPrivate(address) {
  if (net.isIPv4(address)) {
    const [a,b] = address.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 0 || b === 168)) ||
      (a === 198 && (b === 18 || b === 19));
  }
  if (net.isIPv6(address)) {
    const value = address.toLowerCase().split('%')[0];
    return value === '::' || value === '::1' || value.startsWith('fc') ||
      value.startsWith('fd') || value.startsWith('fe8') ||
      value.startsWith('fe9') || value.startsWith('fea') ||
      value.startsWith('feb') || value.startsWith('::ffff:');
  }
  return true;
}

async function assertPublicUrl(url) {
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Use a normal public job posting link.');
  }
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || net.isIP(host) && isPrivate(host)) {
    throw new Error('That link is not a public job page.');
  }
  if (!net.isIP(host)) {
    const records = await dns.lookup(host, { all: true, verbatim: true });
    if (!records.length || records.some(record => isPrivate(record.address))) {
      throw new Error('That link could not be verified as a public job page.');
    }
  }
}

function textFromHtml(html) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .replace(/[ \t\r]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim()
    .slice(0, 30000);
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, OPTIONS');
    return res.status(405).json({ error: 'Use GET to read a public job posting.' });
  }

  let current;
  try {
    current = new URL(typeof req.query.url === 'string' ? req.query.url : '');
    await assertPublicUrl(current);
  } catch (error) {
    return res.status(400).json({ error: error.message || 'A valid public job URL is required.' });
  }

  try {
    let response;
    for (let redirects = 0; redirects <= 4; redirects++) {
      response = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        headers: { 'User-Agent': 'ReachPilotJobReader/1.0 (+public job description extraction)', 'Accept': 'text/html,application/xhtml+xml' },
        signal: AbortSignal.timeout(12000)
      });
      if (![301,302,303,307,308].includes(response.status)) break;
      const location = response.headers.get('location');
      if (!location || redirects === 4) throw new Error('The job page redirected too many times.');
      current = new URL(location, current);
      await assertPublicUrl(current);
    }

    if (!response || !response.ok) {
      return res.status(response?.status || 502).json({ error: 'The job site returned HTTP ' + (response?.status || 502) + '.' });
    }
    const type = response.headers.get('content-type') || '';
    if (!type.includes('text/html') && !type.includes('application/xhtml+xml')) {
      return res.status(415).json({ error: 'That link did not return a readable HTML job page. Paste the job description text instead.' });
    }
    const html = await response.text();
    const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').trim().slice(0,300);
    const text = textFromHtml(html);
    if (text.length < 100) {
      return res.status(422).json({ error: 'The job site did not expose readable posting text. Copy and paste the job description instead.' });
    }
    return res.status(200).json({ url: current.toString(), title, text });
  } catch (error) {
    return res.status(502).json({ error: error.message || 'Could not read that public job page.' });
  }
};
