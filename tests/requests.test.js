const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
test('request endpoint exists and refuses unconfigured delivery', async t => {
  assert.ok(fs.existsSync(path.join(__dirname, '../backend/requests.js')), 'Server request boundary must exist');
  const { createHandler } = require('../backend/requests');
  const server = http.createServer(createHandler({ env: {} })); server.listen(0, '127.0.0.1'); await once(server, 'listening'); t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const response = await fetch(origin, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(response.status, 503); assert.equal((await response.json()).received, undefined);
});
test('request acceptance persists once, rejects invalid input, and retains failed email for retry', async t => {
  const { createHandler } = require('../backend/requests');
  const records = new Map(); let sends = 0;
  const store = { async accept({ key, fingerprint, payload }) { if (records.has(key)) return { id: records.get(key).id, created: false, conflict: records.get(key).fingerprint !== fingerprint }; const record = { id: 'test-request', fingerprint, payload }; records.set(key, record); return { id: record.id, created: true }; }, async mark(id, state) { for (const record of records.values()) if (record.id === id) record.delivery = state; } };
  const env = { REQUESTS_ENABLED: 'true', REQUEST_RATE_SECRET: 'test-secret-long-enough-for-this-fixture', REQUEST_RETENTION_DAYS: '90' };
  const handler = createHandler({ env, store, mail: { async send() { sends++; throw new Error('Controlled delivery failure'); } } });
  const server = http.createServer(handler); server.listen(0, '127.0.0.1'); await once(server, 'listening'); t.after(() => server.close()); const origin = 'http://127.0.0.1:' + server.address().port;
  const data = { type: 'general', locale: 'ru', name: 'Тест', email: 'test@example.invalid', consent: true, message: '<script>not HTML</script>' };
  const send = (body, key = '11111111-1111-4111-8111-111111111111', custom = {}) => fetch(origin, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', 'Idempotency-Key': key, ...custom }, body: JSON.stringify(body) });
  let response = await send(data); assert.equal(response.status, 201); assert.equal((await response.json()).received, true); assert.equal(records.size, 1); assert.equal(sends, 1); assert.equal([...records.values()][0].delivery, 'retry');
  response = await send(data); assert.equal(response.status, 200); assert.equal(records.size, 1); assert.equal(sends, 1);
  response = await send({ ...data, name: 'Changed' }); assert.equal(response.status, 409);
  response = await send({ ...data, email: 'x\r\nBcc: attack@example.com' }); assert.equal(response.status, 422);
  response = await send({ ...data, website: 'bot' }); assert.equal(response.status, 422);
  response = await send(data, undefined, { Origin: 'https://evil.example' }); assert.equal(response.status, 403);
  response = await send(data, undefined, { 'Content-Type': 'text/plain' }); assert.equal(response.status, 415);
  response = await send({ ...data, message: 'x'.repeat(20000) }); assert.equal(response.status, 413);
  assert.equal(records.size, 1);
});

test('storage failure and rate limiting never produce a false receipt', async t => {
  const { createHandler } = require('../backend/requests');
  let fail = true;
  const store = { async accept() { if (fail) throw new Error('Controlled storage outage'); return { limited: true }; }, async mark() { throw new Error('Must not run'); } };
  const handler = createHandler({ env: { REQUESTS_ENABLED: 'true', REQUEST_RATE_SECRET: 'fixture-only-not-a-real-secret-long-enough' }, store });
  const server = http.createServer(handler); server.listen(0, '127.0.0.1'); await once(server, 'listening'); t.after(() => server.close());
  const origin = 'http://127.0.0.1:' + server.address().port;
  const send = () => fetch(origin, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', 'Idempotency-Key': '22222222-2222-4222-8222-222222222222' }, body: JSON.stringify({ type: 'general', locale: 'ka', name: 'ტესტი', email: 'test@example.invalid', consent: true }) });
  let response = await send(); assert.equal(response.status, 503); assert.equal((await response.json()).received, undefined);
  fail = false; response = await send(); assert.equal(response.status, 429); assert.equal((await response.json()).received, undefined);
});

test('provider adapters use server configuration, fixed subjects and sandbox recipient', async () => {
  const { createMail, createStore, configured } = require('../backend/requests');
  const env = { REQUESTS_ENABLED: 'true', SUPABASE_URL: 'https://test.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'fixture-only-key', REQUEST_RATE_SECRET: 'fixture-secret-longer-than-thirty-two-characters', REQUEST_RETENTION_DAYS: '90', EMAIL_ENABLED: 'true', EMAIL_MODE: 'sandbox', RESEND_API_KEY: 'fixture-only-key', EMAIL_FROM: 'development@example.invalid' };
  assert.equal(configured({ ...env, EMAIL_ENABLED: 'false' }), false);
  assert.equal(configured(env), true);
  assert.equal(createMail({ ...env, EMAIL_MODE: 'live', LIVE_EMAIL_APPROVED: 'false' }), null);
  const calls = [];
  const request = async (url, options) => { calls.push({ url, options }); return new Response(JSON.stringify({ id: 'development-record', created: true }), { status: 200, headers: { 'Content-Type': 'application/json' } }); };
  const mail = createMail(env, request);
  await mail.send({ id: 'development-record' }, { type: 'general', locale: 'ru', name: 'Development', email: 'test@example.invalid', consent: true, message: '<b>Plain text</b>', to: 'forged@example.invalid', subject: 'forged' });
  const payload = JSON.parse(calls[0].options.body);
  assert.deepEqual(payload.to, ['delivered@resend.dev']); assert.equal(payload.subject, '[General Enquiry] LE MURMURE'); assert.equal(payload.html, undefined); assert.match(payload.text, /<b>Plain text<\/b>/); assert.equal(payload.text.includes('forged@example.invalid'), false);
  const store = createStore(env, request);
  await store.accept({ key: 'development-id', fingerprint: 'hash', network: 'hashed-network', payload: { type: 'general' } });
  assert.equal(calls[1].url, 'https://test.supabase.co/rest/v1/rpc/accept_lm_request'); assert.equal(JSON.parse(calls[1].options.body).p_retention_days, 90);
  await store.mark('development-record', 'retry'); assert.equal(calls[2].options.method, 'PATCH'); assert.equal(JSON.parse(calls[2].options.body).delivery_status, 'retry');
});
