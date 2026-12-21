'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { render, routes } = require('../site/render');
const { locales } = require('../site/i18n');
const root = path.join(__dirname, '..'), output = path.join(root, 'dist');
const options = { preview: process.env.PREVIEW_MODE !== 'false', origin: process.env.SITE_URL || 'https://lemurmur-ge.vercel.app', searchConsole: process.env.SEARCH_CONSOLE_VERIFICATION || '' };
// Build output is disposable; original source and assets are never removed.
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
function write(relative, value) { const target = path.join(output, relative); fs.mkdirSync(path.dirname(target), { recursive: true }); fs.writeFileSync(target, value); }
for (const locale of locales) for (const route of routes) write(locale + route + 'index.html', render(locale, route, options));
for (const route of routes.filter(route => route !== '/admin/')) write(route.slice(1) + 'index.html', render('en', route, { ...options, automatic: true }));
write('404.html', render('en', '/404/', { ...options, preview: true }));
for (const [source, target] of [['styles.css', 'styles.css'], ['app.js', 'app.js'], ['site/i18n.js', 'site-i18n.js'], ['site/forms.js', 'forms.js']]) fs.copyFileSync(path.join(root, source), path.join(output, target));
fs.cpSync(path.join(root, 'assets'), path.join(output, 'assets'), { recursive: true, filter: source => fs.statSync(source).isDirectory() || /\.(?:jpg|jpeg|png|webp|avif|gif|svg|ico|woff2?|ttf|otf|mp4)$/.test(source) || /^OFL-[a-z-]+\.txt$/.test(path.basename(source)) });
const origin = options.origin.replace(/\/$/, '');
write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + locales.flatMap(locale => routes.filter(route => route !== '/admin/').map(route => '<url><loc>' + origin + '/' + locale + route + '</loc></url>')).join('') + '</urlset>');
write('robots.txt', options.preview ? 'User-agent: *\nDisallow: /\n' : 'User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /en/admin/\nDisallow: /ka/admin/\nDisallow: /ru/admin/\nSitemap: ' + origin + '/sitemap.xml\n');
console.log(`Built ${locales.length * routes.length} localized pages and ${routes.length - 1} compatible unprefixed routes. Preview indexing: ${options.preview ? 'OFF' : 'ON'}. Payments and tracking: OFF.`);
