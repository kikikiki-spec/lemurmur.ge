'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const { routes, render, content } = require('../site/render');
const { dictionaries } = require('../site/i18n');
const forms = require('../site/forms');
const base = process.env.PREVIEW_URL || 'http://localhost:4173';
const output = process.env.BROWSER_ARTIFACTS_DIR || '/private/tmp/lemurmure-redesign-qa';
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  const result = { publicAudit: null, pageChecks: 0, layoutChecks: 0, forms: [], runtimeErrors: [], consoleErrors: [], externalRequests: [], failedRequests: [], screenshots: output };
  try {
    if (process.env.AUDIT_PUBLIC === '1') {
      const auditContext = await browser.newContext({ locale: 'ru-RU', viewport: { width: 390, height: 844 } });
      const auditPage = await auditContext.newPage();
      const errors = []; auditPage.on('pageerror', error => errors.push(error.message));
      await auditPage.goto('https://lemurmur-ge.vercel.app', { waitUntil: 'networkidle' });
      const initialLocale = await auditPage.locator('html').getAttribute('lang');
      await auditPage.locator('[data-lang="ru"]').click();
      const russianLocale = await auditPage.locator('html').getAttribute('lang');
      const title = await auditPage.locator('h1').innerText();
      await auditPage.locator('#reservation-form button[type="submit"]').click();
      const validation = await auditPage.locator('#form-error').innerText();
      result.publicAudit = { initialLocale, russianLocale, title, validation, errors, note: 'No email app was opened and no request was sent.' };
      console.log('Public-site audit: ' + JSON.stringify(result.publicAudit));
      await auditPage.screenshot({ path: path.join(output, 'original-russian.png'), fullPage: true });
      await auditContext.close();
    }
    const context = await browser.newContext({ locale: 'en-GB', reducedMotion: 'reduce', viewport: { width: 1440, height: 1000 } });
    await context.addInitScript(() => { window.leMurmureTestEvents = []; document.addEventListener('lemurmure:action', event => window.leMurmureTestEvents.push(event.detail)); });
    const page = await context.newPage();
    page.on('pageerror', error => result.runtimeErrors.push(error.message));
    page.on('console', message => { if (message.type() === 'error' && !/\/admin\/?$|\/api\/requests$/.test(message.location().url || '')) result.consoleErrors.push(message.text()); });
    page.on('request', request => { if (/^https?:/.test(request.url()) && !request.url().startsWith(base)) result.externalRequests.push(request.url()); });
    page.on('response', response => { const url = new URL(response.url()); if (response.url().startsWith(base) && response.status() >= 400 && !/\/admin\/?$/.test(url.pathname)) result.failedRequests.push({ url: response.url(), status: response.status() }); });
    for (const locale of ['en','ka','ru']) {
      for (const route of routes) {
        const response = await page.goto(base + '/' + locale + route, { waitUntil: 'load' });
        assert.equal(response.status(), route === '/admin/' ? 503 : 200, locale + route);
        assert.equal(await page.locator('html').getAttribute('lang'), locale);
        assert.equal(await page.locator('main h1').count(), 1);
        assert.ok((await page.title()).endsWith(' | LE MURMURE'));
        const duplicateIds = await page.evaluate(() => { const ids = [...document.querySelectorAll('[id]')].map(element => element.id); return ids.filter((id, index) => ids.indexOf(id) !== index); });
        assert.deepEqual(duplicateIds, [], locale + route + ' duplicate ids');
        assert.deepEqual(await page.locator('main img').evaluateAll(images => images.filter(image => !image.alt).map(image => image.src)), []);
        for (const width of [320, 390, 768, 1440]) {
          await page.setViewportSize({ width, height: 1000 });
          const overflow = await page.evaluate(() => ({ viewport: innerWidth, document: document.documentElement.scrollWidth, bad: [...document.querySelectorAll('header *,main *,footer *')].filter(element => { const bounds = element.getBoundingClientRect(); return bounds.width > 0 && bounds.right > innerWidth + 2 && getComputedStyle(element).position !== 'absolute'; }).slice(0, 8).map(element => ({ tag: element.tagName, className: element.className, right: element.getBoundingClientRect().right })) }));
          if (overflow.document > width + 1) await page.screenshot({ path: path.join(output, 'overflow-' + locale + '-' + route.replaceAll('/', '_') + '-' + width + '.png'), fullPage: true });
          assert.ok(overflow.document <= width + 1, locale + route + '/' + width + ': ' + JSON.stringify(overflow));
          assert.deepEqual(await page.locator('h1,h2,h3,label:not(.sr-only)').evaluateAll(elements => elements.filter(element => element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 2).map(element => element.textContent)), [], locale + route + '/' + width + ' clipped text');
          result.layoutChecks++;
        }
        result.pageChecks++;
      }
      await page.goto(base + '/' + locale + '/', { waitUntil: 'load' });
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.evaluate(async () => { await Promise.all([...document.querySelectorAll('main img')].map(image => { image.loading = 'eager'; return image.decode(); })); });
      await page.screenshot({ path: path.join(output, 'desktop-' + locale + '.png'), fullPage: true });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: path.join(output, 'mobile-' + locale + '.png'), fullPage: true });
      await page.locator('.menu-toggle').click();
      assert.equal(await page.locator('#mobile-menu').evaluate(element => element.open), true);
      assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'), 'true');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#mobile-menu').evaluate(element => element.open), false);
      assert.equal(await page.locator('.menu-toggle').evaluate(element => element === document.activeElement), true);
      await page.locator('.menu-toggle').click();
      await page.locator('#mobile-menu a[href="/' + locale + '/business-hall/"]').click();
      await page.waitForURL('**/' + locale + '/business-hall/');
      assert.equal(await page.locator('#mobile-menu').evaluate(element => element.open), false);

      await page.goto(base + '/' + locale + '/business-hall/directory/');
      assert.equal(await page.locator('.directory-card:visible').count(), 17);
      await page.locator('#directory-search').fill('Meta');
      assert.equal(await page.locator('.directory-card:visible').count(), 1);
      await page.locator('#directory-search').fill('no-such-company');
      assert.equal(await page.locator('#directory-empty').isVisible(), true);
      await page.locator('#directory-search').fill('');
      await page.locator('#directory-category').selectOption('wellness');
      assert.equal(await page.locator('.directory-card:visible').count(), 2);
      await page.locator('#directory-category').selectOption('');

      await page.goto(base + '/' + locale + '/gallery/');
      for (const [index, name] of ['atrium','entrance','exterior'].entries()) {
        await page.locator('[data-gallery="' + index + '"]').click();
        await page.locator('#lightbox-image').evaluate(image => image.decode());
        assert.match(await page.locator('#lightbox-image').getAttribute('src'), new RegExp(name));
        assert.equal(await page.locator('#lightbox-image').getAttribute('alt'), dictionaries[locale][name + 'Alt']);
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('[data-gallery="' + index + '"]').evaluate(element => element === document.activeElement), true);
      }
      await page.locator('[data-gallery="0"]').click(); await page.keyboard.press('ArrowLeft');
      assert.match(await page.locator('#lightbox-image').getAttribute('src'), /exterior/);
      await page.keyboard.press('ArrowRight'); assert.match(await page.locator('#lightbox-image').getAttribute('src'), /atrium/); await page.keyboard.press('Escape');

      await page.locator('[data-assistance-open]').click();
      assert.equal(await page.locator('#assistance-dialog .badge').innerText(), dictionaries[locale].assistanceLabel);
      assert.equal(await page.locator('#assistance-dialog input').count(), 0);
      await page.locator('#assistance-dialog summary').first().click();
      assert.equal(await page.locator('#assistance-dialog details[open]').count(), 1);
      await page.keyboard.press('Escape');
      await page.locator('[data-cookie-open]').first().click(); await page.locator('#consent-analytics').check(); await page.locator('#save-preferences').click(); await page.keyboard.press('Escape');
      await page.locator('[data-cookie-open]').first().click(); assert.equal(await page.locator('#consent-analytics').isChecked(), true); await page.locator('#reject-tracking').click();
      assert.equal(await page.locator('#consent-analytics').isChecked(), false); await page.keyboard.press('Escape');

      for (const [type, route] of [['apartment','/apartments/king/'],['commercial','/commercial-leasing/'],['corporate','/corporate/'],['conference','/meetings/'],['general','/contact/'],['appointment','/business-hall/directory/meta-pilates/']]) {
        if (type === 'appointment') {
          const record = content.businesses.find(record => record.slug === 'meta-pilates'); record.bookingEnabled = true; const fixture = render(locale, route, { preview: true }); record.bookingEnabled = false;
          await page.route('**/' + locale + route, handler => handler.fulfill({ contentType: 'text/html', body: fixture }));
        }
        await page.goto(base + '/' + locale + route, { waitUntil: 'load' });
        const form = page.locator('form[data-request="' + type + '"]');
        await form.locator('[type="submit"]').click();
        assert.equal(await form.locator('[aria-invalid="true"]').count(), 1);
        const data = { type, locale, name: 'Тест / ტესტი <script>alert(1)</script>', email: 'test@example.invalid', phone: '+995 555 123 456', message: 'Browser test & <script>no HTML</script>', company: 'Development fixture', industry: 'Office', timing: 'Next year', requirements: 'Team stay', event: 'Workshop', date: '2029-04-02', time: '10:30', attendees: '20', equipment: 'Please confirm', accommodation: 'Please discuss', service: 'Please confirm visit options', period: 'Three months', guests: '2', arrival: '2029-04-02', departure: '2029-04-08' };
        for (const [name, value] of Object.entries(data)) { const input = form.locator('[name="' + name + '"]'); if (await input.count() && !['type','locale'].includes(name)) await input.fill(value); }
        await form.locator('[name="consent"]').check();
        await form.locator('[type="submit"]').click();
        assert.equal(await page.locator('#enquiry-dialog').evaluate(element => element.open), true, type + '/' + locale);
        assert.equal(await page.locator('#enquiry-title').innerText(), dictionaries[locale].emailReady);
        assert.match(await page.locator('#email-link').getAttribute('href'), /^mailto:businesshalllemurmure@gmail.com\?subject=/);
        const mail = new URL(await page.locator('#email-link').getAttribute('href'));
        assert.equal(mail.searchParams.get('subject'), forms.types[type].subject + ' LE MURMURE');
        assert.ok(mail.searchParams.get('body').includes(data.name));
        assert.equal(await page.locator('#enquiry-preview script').count(), 0);
        await context.grantPermissions(['clipboard-read','clipboard-write']); await page.locator('#copy-enquiry').click();
        await page.waitForFunction(() => document.getElementById('copy-status').textContent.length > 0);
        assert.equal(await page.locator('#copy-status').innerText(), dictionaries[locale].copied);
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => !document.body.classList.contains('modal-open'));
        assert.equal(await page.locator('body').evaluate(element => element.classList.contains('modal-open')), false);
        result.forms.push(type + '/' + locale);
        if (type === 'appointment') await page.unroute('**/' + locale + route);
      }
    }
    // Preserve typed request values when switching language; do not put them in storage/URL.
    await page.goto(base + '/en/apartments/');
    await page.locator('[name="name"]').fill('Test personal data'); await page.locator('[name="email"]').fill('private@example.invalid');
    await page.locator('#language').selectOption('ru'); await page.waitForURL('**/ru/apartments/');
    assert.equal(await page.locator('[name="name"]').inputValue(), 'Test personal data'); assert.equal(await page.locator('[name="email"]').inputValue(), 'private@example.invalid');
    assert.equal(await page.evaluate(() => JSON.stringify(localStorage).includes('private@example.invalid')), false);
    assert.equal(await page.locator('h1').innerText(), dictionaries.ru.apartmentTitle);
    await page.locator('#language').selectOption('ka'); await page.waitForURL('**/ka/apartments/'); assert.equal(await page.locator('[name="name"]').inputValue(), 'Test personal data');
    await page.reload(); assert.equal(await page.locator('html').getAttribute('lang'), 'ka');
    await page.goto(base + '/'); await page.waitForURL('**/ka/');
    // Server acceptance is tested through controlled browser responses; never send a notification.
    await page.route('**/api/capabilities', handler => handler.fulfill({ contentType: 'application/json', body: JSON.stringify({ requests: true }) }));
    await page.route('**/api/requests', handler => handler.fulfill({ status: 503, contentType: 'application/json', body: '{"code":"unavailable"}' }));
    await page.goto(base + '/ru/contact/'); await page.waitForFunction(() => document.querySelector('.delivery-note').hidden);
    await page.locator('[name="name"]').fill('Controlled test'); await page.locator('[name="email"]').fill('test@example.invalid'); await page.locator('[name="consent"]').check();
    await page.locator('form [type="submit"]').click(); await page.waitForFunction(() => document.querySelector('.form-status').textContent.length > 0);
    assert.equal(await page.locator('.form-status').innerText(), dictionaries.ru.unavailable); assert.equal(await page.locator('[name="name"]').inputValue(), 'Controlled test');
    assert.equal(await page.evaluate(() => leMurmureTestEvents.filter(event => event.name === 'request_received').length), 0);
    await page.unroute('**/api/requests'); await page.route('**/api/requests', handler => handler.fulfill({ status: 201, contentType: 'application/json', body: '{"received":true}' }));
    await page.locator('form [type="submit"]').click(); await page.waitForFunction(() => document.querySelector('[name="name"]').value === ''); assert.equal(await page.locator('.form-status').innerText(), dictionaries.ru.received);
    assert.deepEqual(await page.evaluate(() => leMurmureTestEvents.filter(event => event.name === 'request_received')), [{ name: 'request_received', category: 'general' }]);
    assert.equal(await page.evaluate(() => JSON.stringify(leMurmureTestEvents).includes('test@example.invalid')), false);
    await page.unroute('**/api/requests'); await page.unroute('**/api/capabilities');
    // Browser language detection and unsupported language fallback.
    for (const [language, expected] of [['ru-RU','ru'],['ka-GE','ka'],['fr-FR','en']]) {
      const fresh = await browser.newContext({ locale: language }); const tab = await fresh.newPage(); await tab.goto(base + '/'); await tab.waitForURL('**/' + expected + '/'); assert.equal(await tab.locator('html').getAttribute('lang'), expected); await fresh.close();
    }
    const fallbackContext = await browser.newContext({ locale: 'ru-RU', viewport: { width: 320, height: 844 } });
    await fallbackContext.addInitScript(() => { Storage.prototype.getItem = () => { throw Error('Disabled storage'); }; Storage.prototype.setItem = () => { throw Error('Disabled storage'); }; });
    const fallback = await fallbackContext.newPage(); fallback.on('pageerror', error => result.runtimeErrors.push(error.message)); await fallback.goto(base + '/'); await fallback.waitForURL('**/ru/'); await fallback.locator('#language').selectOption('en'); await fallback.waitForURL('**/en/'); await fallbackContext.close();
    const noJsContext = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const noJs = await noJsContext.newPage(); await noJs.goto(base + '/ru/apartments/'); assert.equal(await noJs.locator('h1').isVisible(), true); assert.equal(await noJs.locator('noscript').isVisible(), true); await noJsContext.close();
    // 200% zoom-equivalent reflow: a 1440px display maps to 720 CSS px at scale 2.
    await page.goto(base + '/ru/apartments/'); await page.setViewportSize({ width: 1440, height: 1000 });
    const session = await context.newCDPSession(page);
    await session.send('Emulation.setDeviceMetricsOverride', { width: 720, height: 500, deviceScaleFactor: 2, mobile: false });
    assert.equal(await page.evaluate(() => innerWidth), 720); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    await page.screenshot({ path: path.join(output, 'russian-200-percent-reflow.png'), fullPage: true }); await session.send('Emulation.clearDeviceMetricsOverride');
    await page.goto(base + '/en/'); await page.keyboard.press('Tab'); assert.equal(await page.locator('.skip-link').evaluate(element => element === document.activeElement), true); await page.keyboard.press('Enter'); await page.waitForFunction(() => document.activeElement.id === 'main');
    const forbidden = await context.request.get(base + '/api/admin/requests'); assert.equal(forbidden.status(), 401);
    for (const url of ['/.env','/site/content.json','/backend/requests.js','/db/migrations/001_requests.sql','/.git/config']) assert.equal((await context.request.get(base + url)).status(), 404, url + ' must stay private');
    const capability = await (await context.request.get(base + '/api/capabilities')).json(); assert.deepEqual(capability, { requests: false, admin: false, ai: false, payments: false, tracking: false });
    // Expected 503 stub is excluded; no production request was sent.
    result.failedRequests = result.failedRequests.filter(record => record.url !== base + '/api/requests');
    assert.deepEqual(result.runtimeErrors, []); assert.deepEqual(result.consoleErrors, []); assert.deepEqual(result.externalRequests, []); assert.deepEqual(result.failedRequests, []);
    fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify({ status: 'PASS', ...result }, null, 2));
    console.log(JSON.stringify({ status: 'PASS', ...result }, null, 2));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
