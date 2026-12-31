const { subscribe } = require('../lib/newsletter');
const origins = new Set(['https://ashleymillerlifecoach.com', 'https://www.ashleymillerlifecoach.com']);

function makeHandler(signup = subscribe) {
  return async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    const reply = (status, message) => {
      res.statusCode = status;
      res.end(JSON.stringify({ ok: status === 200, message }));
    };
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return reply(405, 'Method not allowed');
    }
    if (!origins.has(req.headers.origin)) return reply(403, 'Please sign up on Ashley’s website.');
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return reply(415, 'Expected JSON.');
    let body;
    try {
      let raw = '';
      req.setEncoding('utf8');
      for await (const chunk of req) {
        raw += chunk;
        if (Buffer.byteLength(raw) > 4096) return reply(413, 'Request too large.');
      }
      body = JSON.parse(raw);
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error();
    } catch {
      return reply(400, 'Invalid form data.');
    }
    try {
      const ip = String(req.headers['x-vercel-forwarded-for'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0].trim();
      await signup(body, ip);
      return reply(200, 'Subscribed');
    } catch (err) {
      if (err.status === 429) res.setHeader('Retry-After', '3600');
      if ([400, 409, 429].includes(err.status)) return reply(err.status, err.message);
      console.error('Visionary Edit signup failed', err.code || err.name);
      return reply(503, 'We couldn’t complete your signup. Please try again in a few minutes.');
    }
  };
}
module.exports = makeHandler();
module.exports.makeHandler = makeHandler;
module.exports.config = { api: { bodyParser: false } };
