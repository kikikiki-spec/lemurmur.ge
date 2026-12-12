const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { once } = require('node:events');

test('preview serves media types, HEAD requests, and seekable byte ranges', { timeout: 10000 }, async t => {
  const reservation = net.createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const port = reservation.address().port;
  await new Promise(resolve => reservation.close(resolve));
  const child = spawn(process.execPath, ['server.js'], {
    cwd: path.join(__dirname, '..'), env: { ...process.env, PORT: String(port) }
  });
  t.after(() => child.kill());
  await Promise.race([
    once(child.stdout, 'data'),
    once(child, 'exit').then(([code]) => { throw new Error('Preview exited: ' + code); })
  ]);
  const base = `http://127.0.0.1:${port}`;
  const bytes = fs.readFileSync(path.join(__dirname, '..', 'assets/lobby.jpg'));
  const full = await fetch(base + '/assets/lobby.jpg');
  assert.equal(full.status, 200);
  assert.equal(full.headers.get('accept-ranges'), 'bytes');
  assert.equal(full.headers.get('content-length'), String(bytes.length));
  assert.deepEqual(Buffer.from(await full.arrayBuffer()), bytes);
  const head = await fetch(base + '/assets/lobby.jpg', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-length'), String(bytes.length));
  assert.equal((await head.arrayBuffer()).byteLength, 0);
  for (const [range, start, end] of [['bytes=0-31', 0, 31], ['bytes=100-', 100, bytes.length - 1], ['bytes=-16', bytes.length - 16, bytes.length - 1]]) {
    const partial = await fetch(base + '/assets/lobby.jpg', { headers: { Range: range } });
    assert.equal(partial.status, 206, range);
    assert.equal(partial.headers.get('content-range'), `bytes ${start}-${end}/${bytes.length}`);
    assert.deepEqual(Buffer.from(await partial.arrayBuffer()), bytes.subarray(start, end + 1));
  }
  for (const range of [`bytes=${bytes.length}-`, 'bytes=20-10', 'bytes=-0', 'bytes=bad']) {
    const invalid = await fetch(base + '/assets/lobby.jpg', { headers: { Range: range } });
    assert.equal(invalid.status, 416, range);
    assert.equal(invalid.headers.get('content-range'), `bytes */${bytes.length}`);
  }
  const video = await fetch(base + '/assets/business-hall-tour.mp4', { method: 'HEAD' });
  assert.equal(video.status, 200);
  assert.equal(video.headers.get('content-type'), 'video/mp4');
});
