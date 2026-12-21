const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('localized pages, strict dictionaries and request validation are available', () => {
  for (const file of ['site/i18n.js', 'site/render.js', 'site/forms.js']) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', file)), `${file} must exist`);
  }
  const { dictionaries, resolveLocale } = require('../site/i18n');
  for (const locale of ['ka', 'ru']) assert.deepEqual(Object.keys(dictionaries[locale]), Object.keys(dictionaries.en));
  assert.equal(resolveLocale(null, ['ru-RU', 'en-US']), 'ru');
  assert.equal(resolveLocale('ka', ['ru']), 'ka');
  assert.equal(resolveLocale('invalid', ['de-DE']), 'en');
  const { routes, render } = require('../site/render');
  assert.ok(routes.includes('/apartments/king/'));
  assert.ok(routes.includes('/business-hall/directory/meta-pilates/'));
  for (const locale of ['en', 'ka', 'ru']) for (const route of routes) {
    const html = render(locale, route);
    assert.match(html, new RegExp(`<html lang="${locale}"`));
    assert.match(html, /<h1\b/);
    assert.doesNotMatch(html, /undefined|\[object Object\]|assets\/(?:bedroom|living|lobby|detail)\.jpg/);
    assert.doesNotMatch(html, /Nina Saginadze|Natia Kukhianidze|Ketevan Putkaradze/);
  }
});

test('six distinct request types validate consent, contact details, dates and type-specific fields', () => {
  const forms = require('../site/forms');
  assert.equal(Object.keys(forms.types).length, 6);
  const valid = { type: 'apartment', locale: 'ru', name: 'Тест', email: 'test@example.invalid', consent: true, category: 'king', arrival: '2029-01-01', departure: '2029-01-04', guests: '2' };
  assert.equal(forms.validate(valid, '2028-01-01'), null);
  assert.equal(forms.validate({ ...valid, consent: false }, '2028-01-01').field, 'consent');
  assert.equal(forms.validate({ ...valid, departure: valid.arrival }, '2028-01-01').field, 'departure');
  assert.equal(forms.validate({ ...valid, email: 'x@example.com\r\nBcc: attacker@example.com' }, '2028-01-01').field, 'email');
  assert.equal(forms.validate({ ...valid, guests: '1.5' }, '2028-01-01').field, 'guests');
  assert.equal(forms.validate({ ...valid, arrival: '', departure: '', period: 'Three months next spring' }, '2028-01-01'), null);
  for (const [type, field] of [['commercial', 'company'], ['corporate', 'company'], ['conference', 'event'], ['appointment', 'business']]) {
    assert.equal(forms.validate({ ...valid, type }, '2028-01-01').field, field);
  }
  assert.match(forms.emailBody({ ...valid, message: '<script>alert(1)</script>' }), /<script>alert\(1\)<\/script>/);
  assert.match(forms.types.apartment.subject, /^\[Apartment Pre-booking\]/);
});

test('owner can add a translated apartment category and approved media through content records', () => {
  const { content, render } = require('../site/render');
  const record = { slug: 'courtyard', title: { en: 'Courtyard Apartment', ka: 'ეზოს აპარტამენტი', ru: 'Апартаменты во дворе' }, description: { en: 'Owner supplied description.', ka: 'მფლობელის აღწერა.', ru: 'Описание владельца.' }, status: 'published', images: [{ src: '/assets/entrance.webp', width: 484, height: 632, alt: { en: 'Approved entrance', ka: 'დადასტურებული შესასვლელი', ru: 'Подтверждённый вход' } }], units: [] };
  content.apartments.push(record);
  try {
    const detail = render('ru', '/apartments/courtyard/');
    assert.match(detail, /<h1>Апартаменты во дворе<\/h1>/);
    assert.match(detail, /Описание владельца\./);
    assert.match(detail, /alt="Подтверждённый вход"/);
    record.status = 'draft';
    assert.doesNotMatch(render('ru', '/apartments/'), /Апартаменты во дворе/);
  } finally { content.apartments.pop(); }
});
