const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const section = html.match(/<section class="directory section-space"[^>]*>[\s\S]*?<\/section>/)[0];
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'translations.js'), 'utf8'), context);
const translations = context.window.LEMURMURE_TRANSLATIONS;
test('business hall has all 17 approved listings, no excluded individuals, and three navigation links', () => {
  assert.equal((section.match(/class="directory-card"/g) || []).length, 9);
  assert.equal((section.match(/<li data-i18n="tenant/g) || []).length, 8);
  assert.equal((html.match(/href="#business-hall" data-i18n="navBusinessHall"/g) || []).length, 3);
  const expected = ['Panorama','MetaPilates','Level','Fly24','Yoga','Youth','Music','Neuro','Andersen','Kids','Mind','American','Aster','Tg','NewPharm','Nexus','Koboldebi'];
  expected.forEach(tenant => assert.match(section, new RegExp('data-i18n="tenant'+tenant+'Name"')));
  const actual = Array.from(section.matchAll(/data-i18n="tenant([A-Za-z0-9]+)Name"/g), match => match[1]);
  assert.deepEqual(actual.sort(), expected.sort());
});
test('all directory text and accessible link labels are localized in English and Russian', () => {
  const keys = new Set(Array.from(section.matchAll(/data-i18n(?:-aria)?="([^"]+)"/g), match => match[1]));
  keys.add('navBusinessHall');
  for (const lang of ['en', 'ru']) {
    for (const key of keys) assert.ok(typeof translations[lang][key] === 'string' && translations[lang][key].trim(), lang+' '+key);
  }
  assert.equal((section.match(/class="directory-link"/g) || []).length, 3);
  assert.match(section, /https:\/\/www\.metapilates\.ge\/en\/studios\/kutaisi-le-murmure/);
  assert.match(section, /https:\/\/places\.georgia\.travel\/en\/establishments\/ltd-fly-24/);
  assert.match(section, /https:\/\/ge\.andersen\.com\//);
});
