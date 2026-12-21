'use strict';
const { createHash, createHmac } = require('node:crypto');
const forms = require('../site/forms');
const content = require('../site/content.json');

const sendJson = (response, status, body) => { response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' }); response.end(JSON.stringify(body)); };
function configured(env) { return env.REQUESTS_ENABLED === 'true' && /^https:\/\/[^/]+\.supabase\.co\/?$/.test(env.SUPABASE_URL || '') && Boolean(env.SUPABASE_SERVICE_ROLE_KEY) && (env.REQUEST_RATE_SECRET || '').length >= 32 && /^[1-9]\d{0,2}$/.test(env.REQUEST_RETENTION_DAYS || '') && Boolean(createMail(env)); }
function createStore(env, request = fetch) {
  async function rest(path, body, method = 'POST') {
    const response = await request(env.SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/' + path, { method, headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('Storage unavailable');
    return response.status === 204 ? null : response.json();
  }
  return {
    accept({ key, fingerprint, network, payload }) { return rest('rpc/accept_lm_request', { p_key: key, p_fingerprint: fingerprint, p_network: network, p_payload: payload, p_retention_days: Number(env.REQUEST_RETENTION_DAYS) }); },
    mark(id, state) { return rest('lm_requests?id=eq.' + encodeURIComponent(id), { delivery_status: state, updated_at: new Date().toISOString() }, 'PATCH'); }
  };
}
function createMail(env, request = fetch) {
  // Default is no delivery. A second explicit approval flag is needed for a real recipient.
  if (env.EMAIL_ENABLED !== 'true' || !env.RESEND_API_KEY || !env.EMAIL_FROM) return null;
  const recipient = env.EMAIL_MODE === 'sandbox' ? 'delivered@resend.dev' : env.LIVE_EMAIL_APPROVED === 'true' ? content.contacts.email : null;
  if (!recipient || /[\r\n]/.test(env.EMAIL_FROM)) return null;
  return { async send(record, data) {
    const response = await request('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + env.RESEND_API_KEY, 'Content-Type': 'application/json', 'Idempotency-Key': 'lm-request/' + record.id }, body: JSON.stringify({ from: env.EMAIL_FROM, to: [recipient], subject: forms.types[data.type].subject + ' LE MURMURE', text: forms.emailBody(data) }), signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('Email unavailable');
    return response.json();
  } };
}
function createHandler({ env = process.env, store: suppliedStore, mail: suppliedMail, request = fetch } = {}) {
  const ready = (configured(env) || (env.REQUESTS_ENABLED === 'true' && suppliedStore && (env.REQUEST_RATE_SECRET || '').length >= 32));
  const store = suppliedStore || (ready ? createStore(env, request) : null);
  const mail = suppliedMail || createMail(env, request);
  return async function handler(req, res) {
    if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return sendJson(res, 405, { code: 'method' }); }
    if (!ready) return sendJson(res, 503, { code: 'unavailable' });
    const expectedOrigin = env.APP_ORIGIN || (!env.VERCEL ? 'http://' + req.headers.host : '');
    if (!expectedOrigin || req.headers.origin !== expectedOrigin || req.headers['sec-fetch-site'] === 'cross-site') return sendJson(res, 403, { code: 'origin' });
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return sendJson(res, 415, { code: 'contentType' });
    const key = req.headers['idempotency-key'];
    if (typeof key !== 'string' || !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(key)) return sendJson(res, 400, { code: 'idempotency' });
    let input;
    try {
      if (Number(req.headers['content-length']) > 16384) return sendJson(res, 413, { code: 'size' });
      let size = 0; const chunks = [];
      if (req.body !== undefined) { if (Buffer.byteLength(JSON.stringify(req.body)) > 16384) return sendJson(res, 413, { code: 'size' }); input = typeof req.body === 'string' ? JSON.parse(req.body) : req.body; }
      else { for await (const chunk of req) { size += chunk.length; if (size > 16384) return sendJson(res, 413, { code: 'size' }); chunks.push(chunk); } input = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
    } catch { return sendJson(res, 400, { code: 'json' }); }
    if (!input || typeof input !== 'object' || Array.isArray(input)) return sendJson(res, 422, { code: 'invalid' });
    if (input.website) return sendJson(res, 422, { code: 'invalid' });
    const data = forms.normalize(input);
    const error = forms.validate(data);
    if (error) return sendJson(res, 422, { code: 'validation', error });
    if (data.type === 'apartment' && data.category && !content.apartments.some(record => record.status === 'published' && record.slug === data.category)) return sendJson(res, 422, { code: 'validation', error: { field: 'category', key: 'requiredError' } });
    if (data.type === 'appointment' && !content.businesses.some(record => record.status === 'published' && record.bookingEnabled && record.slug === data.business)) return sendJson(res, 422, { code: 'validation', error: { field: 'business', key: 'requiredError' } });
    const fingerprint = createHash('sha256').update(JSON.stringify(data)).digest('hex');
    // Vercel overwrites its platform-specific forwarding header. Other hosts use the socket address.
    const address = env.VERCEL === '1' ? req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'unknown' : req.socket?.remoteAddress || 'unknown';
    const network = createHmac('sha256', env.REQUEST_RATE_SECRET).update(String(address)).digest('hex');
    try {
      const result = await store.accept({ key, fingerprint, network, payload: data });
      if (result.limited) return sendJson(res, 429, { code: 'rate' });
      if (result.conflict) return sendJson(res, 409, { code: 'conflict' });
      if (!result.id) throw new Error('No durable receipt');
      if (result.created) {
        let state = mail ? 'sent' : 'disabled';
        try { if (mail) await mail.send(result, data); } catch { state = 'retry'; }
        try { await store.mark(result.id, state); } catch { /* Stored request remains pending for staff reconciliation. */ }
      }
      // Receipt refers only to durable storage, never to confirmed availability or email delivery.
      return sendJson(res, result.created ? 201 : 200, { received: true });
    } catch { return sendJson(res, 503, { code: 'unavailable' }); }
  };
}
module.exports = { createHandler, configured, createStore, createMail, sendJson };
