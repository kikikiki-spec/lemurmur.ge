const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { routes, render } = require('../site/render');
const root = path.join(__dirname, '..'), output = path.join(root, 'dist');
test('Vercel keeps static pages with explicit disabled admin boundaries and security headers', () => {
  const config = require('../vercel.json');
  assert.equal(config.framework, null); assert.equal(config.buildCommand, 'npm run build'); assert.equal(config.outputDirectory, 'dist'); assert.equal(config.installCommand, '');
  assert.ok(config.rewrites.some(rule => rule.source === '/api/admin/:path*' && rule.destination === '/api/admin'));
  assert.ok(config.headers[0].headers.some(header => header.key === 'Content-Security-Policy'));
});
test('build creates all locale routes, valid public links, unchanged assets and no private source', () => {
  const build = () => execFileSync(process.execPath, ['scripts/build.js'], { cwd: root }); build();
  for (const locale of ['en','ka','ru']) for (const route of routes) {
    const html = fs.readFileSync(path.join(output, locale, route, 'index.html'), 'utf8');
    assert.equal(html, render(locale, route, { preview: true, origin: 'https://lemurmur-ge.vercel.app' }));
    for (const match of html.matchAll(/(?:src|href|poster)="([^"]+)"/g)) {
      const reference = match[1].split('#')[0];
      if (!reference || /^(?:https?:|mailto:|tel:)/.test(reference)) continue;
      const target = path.join(output, reference);
      assert.ok(fs.existsSync(target), reference);
    }
    if (route !== '/admin/') assert.match(html, /hreflang="ru"/);
  }
  const assets = fs.readdirSync(output + '/assets');
  for (const filename of assets) assert.deepEqual(fs.readFileSync(output + '/assets/' + filename), fs.readFileSync(root + '/assets/' + filename));
  assert.ok(assets.includes('business-hall-tour.mp4'));
  assert.equal(fs.readFileSync(output + '/robots.txt', 'utf8'), 'User-agent: *\nDisallow: /\n');
  const sitemap = fs.readFileSync(output + '/sitemap.xml', 'utf8'); assert.doesNotMatch(sitemap, /admin|api\//); assert.match(sitemap, /\/ru\/business-hall\/directory\/meta-pilates\//);
  fs.writeFileSync(output + '/stale.js', 'obsolete'); build(); assert.equal(fs.existsSync(output + '/stale.js'), false);
  for (const filename of ['backend', 'api', 'site', 'db', 'server.js', '.env', '.git', 'docs', 'tests', 'assets/README.md']) assert.equal(fs.existsSync(output + '/' + filename), false, filename + ' must stay private');
});
