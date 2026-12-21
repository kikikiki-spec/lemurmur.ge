'use strict';
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');
function walk(directory) { return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? (['.git','dist','node_modules'].includes(entry.name) ? [] : walk(path.join(directory, entry.name))) : /\.(?:js|cjs)$/.test(entry.name) ? [path.join(directory, entry.name)] : []); }
const files = walk(root); for (const file of files) execFileSync(process.execPath, ['--check', file]);
const { render, routes } = require('../site/render'), { locales } = require('../site/i18n');
for (const locale of locales) for (const route of routes) render(locale, route);
console.log(`Syntax checked ${files.length} JavaScript files; rendered ${routes.length * locales.length} localized pages with strict translation lookup.`);
