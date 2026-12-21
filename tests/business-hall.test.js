const test = require('node:test');
const assert = require('node:assert/strict');
const { content, render } = require('../site/render');
test('all 17 approved businesses have distinct localized profiles and no unapproved appointment actions', () => {
  assert.equal(content.businesses.length, 17);
  assert.equal(new Set(content.businesses.map(record => record.slug)).size, 17);
  for (const locale of ['en','ka','ru']) {
    const directory = render(locale, '/business-hall/directory/');
    assert.equal((directory.match(/class="card directory-card"/g) || []).length, 17);
    for (const business of content.businesses) {
      assert.ok(business.name[locale].trim());
      const profile = render(locale, '/business-hall/directory/' + business.slug + '/');
      assert.match(profile, /<h1>/);
      assert.ok(profile.includes(business.name[locale].replace(/&/g,'&amp;').replace(/'/g,'&#39;')));
      if (!business.bookingEnabled) assert.doesNotMatch(profile, /data-request="appointment"/);
    }
    assert.doesNotMatch(directory, /Nina Saginadze|Natia Kukhianidze|Ketevan Putkaradze/);
  }
});
test('verified provider links stay attached to the correct profile and unknown details stay absent', () => {
  for (const [slug, link] of [['meta-pilates','https://www.metapilates.ge/en/studios/kutaisi-le-murmure'],['fly-24','https://places.georgia.travel/en/establishments/ltd-fly-24'],['andersen-georgia','https://ge.andersen.com/']]) {
    assert.ok(render('en', '/business-hall/directory/' + slug + '/').includes(link));
  }
  for (const business of content.businesses) { assert.equal(business.hours, null); assert.equal(business.phone, null); assert.deepEqual(business.images, []); }
});
