'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { render, routes } = require('./site/render');
const { locales } = require('./site/i18n');
const { createHandler, configured, sendJson } = require('./backend/requests');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.mp4': 'video/mp4', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2' };
const securityHeaders = { 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', 'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; media-src 'self'; connect-src 'self'; font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self' mailto:" };
function createPreviewServer({ dist = false, env = process.env } = {}) {
  const root = dist ? path.join(__dirname, 'dist') : __dirname;
  const requestHandler = createHandler({ env });
  return http.createServer((request, response) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
    catch { response.writeHead(400).end('Bad request'); return; }
    for (const [key, value] of Object.entries(securityHeaders)) response.setHeader(key, value);
    if (env.PREVIEW_MODE !== 'false') response.setHeader('X-Robots-Tag', 'noindex, nofollow');
    if (pathname === '/api/requests') return requestHandler(request, response);
    if (pathname === '/api/capabilities') return sendJson(response, 200, { requests: configured(env), admin: false, ai: false, payments: false, tracking: false });
    if (/^\/api\/admin(?:\/|$)/.test(pathname)) return sendJson(response, 401, { code: 'unauthorized' });
    if (pathname.startsWith('/api/')) return sendJson(response, 404, { code: 'notFound' });
    if (!['GET', 'HEAD'].includes(request.method)) { response.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; }
    let locale = 'en', route = pathname, automatic = true;
    const match = /^\/(en|ka|ru)(\/.*)?$/.exec(pathname);
    if (match) { locale = match[1]; route = match[2] || '/'; automatic = false; }
    if (!route.endsWith('/')) route += '/';
    const known = routes.includes(route);
    if (known && !pathname.endsWith('/') && pathname !== '/') { response.writeHead(308, { Location: pathname + '/' }).end(); return; }
    if (known && route === '/admin/') {
      const html = render(locale, route, { preview: true }); response.writeHead(503, { 'Content-Type': types['.html'], 'Cache-Control': 'no-store' }); response.end(request.method === 'HEAD' ? '' : html); return;
    }
    if (known && !dist) {
      const html = render(locale, route, { automatic, preview: env.PREVIEW_MODE !== 'false', origin: env.SITE_URL || 'https://lemurmur-ge.vercel.app' });
      response.writeHead(200, { 'Content-Type': types['.html'] }); response.end(request.method === 'HEAD' ? '' : html); return;
    }
    const aliases = { '/site-i18n.js': '/site/i18n.js', '/forms.js': '/site/forms.js' };
    const allowed = ['/styles.css', '/app.js', '/site-i18n.js', '/forms.js', '/robots.txt', '/sitemap.xml'];
    const publicAsset = /^\/assets\/[a-zA-Z0-9_-]+\.(?:webp|jpe?g|png|svg|avif|gif|ico|woff2?|ttf|otf|mp4)$/.test(pathname) || /^\/assets\/OFL-[a-z-]+\.txt$/.test(pathname);
    if (!known && !allowed.includes(pathname) && !publicAsset) return notFound();
    let filename = known ? pathname.replace(/\/$/, '') + '/index.html' : !dist && aliases[pathname] ? aliases[pathname] : pathname;
    if (pathname === '/') filename = '/index.html';
    const file = path.resolve(root, '.' + filename);
    if (!file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
    fs.stat(file, (error, stat) => {
      if (error || !stat.isFile()) return notFound();
      const headers = { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Content-Length': stat.size };
      let start = 0, end = stat.size - 1;
      if (request.headers.range) {
        const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range);
        if (range && (range[1] || range[2])) { start = range[1] ? Number(range[1]) : Math.max(0, stat.size - Number(range[2])); end = range[1] && range[2] ? Math.min(Number(range[2]), stat.size - 1) : stat.size - 1; } else start = stat.size;
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || start >= stat.size) { response.writeHead(416, { 'Content-Range': `bytes */${stat.size}`, 'Content-Length': 0 }).end(); return; }
        headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`; headers['Content-Length'] = end - start + 1;
      }
      response.writeHead(request.headers.range ? 206 : 200, headers);
      if (request.method === 'HEAD' || stat.size === 0) response.end(); else fs.createReadStream(file, { start, end }).on('error', () => response.destroy()).pipe(response);
    });
    function notFound() { response.writeHead(404, { 'Content-Type': types['.html'] }); response.end(request.method === 'HEAD' ? '' : render(locale, '/404/', { preview: true })); }
  });
}
if (require.main === module) {
  const port = Number(process.env.PORT || 4173);
  const server = createPreviewServer({ dist: process.argv.includes('--dist') });
  server.on('error', error => { console.error(error.code === 'EADDRINUSE' ? `Port ${port} is in use. Try PORT=4174 npm start.` : error.message); process.exitCode = 1; });
  server.listen(port, '127.0.0.1', () => console.log(`LE MURMURE private local preview: http://localhost:${port}\nNothing is published. Press Ctrl+C to stop.`));
}
module.exports = { createPreviewServer, securityHeaders };
