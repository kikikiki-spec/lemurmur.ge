(function () {
  'use strict';
  const i18n = window.LeMurmureI18n, forms = window.LeMurmureForms;
  let pageData, galleryIndex = 0, currentRequest = null, deliveryAvailable = false, changingLanguage = false;
  const pending = new WeakSet(), keys = new WeakMap();
  const t = key => i18n.t(pageData.locale, key);
  // Integration hook only: no provider, network, storage, contact data or free text.
  function interest(name, category = '') {
    if (!['destination_interest', 'directory_interest', 'contact_interest', 'request_received'].includes(name)) return;
    document.dispatchEvent(new CustomEvent('lemurmure:action', { detail: { name, category } }));
  }
  const storage = { get(key) { try { return localStorage.getItem(key); } catch { return null; } }, set(key, value) { try { localStorage.setItem(key, value); } catch {} } };
  function syncScroll() { document.body.classList.toggle('modal-open', Boolean(document.querySelector('dialog[open]'))); }
  function openDialog(id) { const dialog = document.getElementById(id); if (!dialog.open) dialog.showModal(); syncScroll(); if (id === 'mobile-menu') document.querySelector('.menu-toggle').setAttribute('aria-expanded', 'true'); }
  function closeDialog(id) { document.getElementById(id)?.close(); }
  function updateDeliveryUi(form) { form.querySelector('[type="submit"]').textContent = t(deliveryAvailable ? 'submit' : 'prepare') + ' ↗'; form.querySelector('.delivery-note').hidden = deliveryAvailable; form.querySelector('.email-fallback').hidden = !deliveryAvailable; }
  function setup() {
    pageData = JSON.parse(document.getElementById('page-data').textContent);
    if (pageData.automatic) { const locale = i18n.resolveLocale(storage.get('lemurmure-language'), navigator.languages || [navigator.language]); location.replace('/' + locale + pageData.route + location.hash); return; }
    const oldHashes = { '#booking': '/apartments/#request', '#amenities': '/apartments/#amenities', '#location': '/contact/#location', '#about': '/about/', '#apartments': '/apartments/', '#business-hall': '/business-hall/', '#gallery': '/gallery/' };
    if (oldHashes[location.hash] && pageData.route === '/') { location.replace('/' + pageData.locale + oldHashes[location.hash]); return; }
    document.querySelectorAll('dialog').forEach(dialog => dialog.addEventListener('close', () => { syncScroll(); if (dialog.id === 'mobile-menu') document.querySelector('.menu-toggle').setAttribute('aria-expanded', 'false'); }));
    document.querySelectorAll('input[type="date"]').forEach(input => { input.min = forms.localDate(); });
    filterDirectory(); document.querySelectorAll('form[data-request]').forEach(updateDeliveryUi);
  }
  async function checkDelivery() { try { const response = await fetch('/api/capabilities', { headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(5000) }); const state = response.ok ? await response.json() : {}; deliveryAvailable = state.requests === true; } catch { deliveryAvailable = false; } document.querySelectorAll('form[data-request]').forEach(updateDeliveryUi); }
  async function changeLanguage(locale) {
    if (changingLanguage || !i18n.locales.includes(locale) || locale === pageData.locale) return;
    changingLanguage = true; const path = '/' + locale + pageData.route + location.hash;
    // Typed details stay only in memory, never in URLs or browser storage.
    const values = [...document.querySelectorAll('form[data-request] input,form[data-request] textarea,form[data-request] select')].map(input => ({ name: input.name, value: input.value, checked: input.checked }));
    try {
      const response = await fetch(path, { headers: { Accept: 'text/html' } }); if (!response.ok) throw new Error('Page unavailable');
      const next = new DOMParser().parseFromString(await response.text(), 'text/html'); if (next.documentElement.lang !== locale || !next.getElementById('page-data')) throw new Error('Invalid page');
      document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close()); document.head.replaceWith(next.head); document.body.replaceWith(next.body); document.documentElement.lang = locale; history.pushState({}, '', path); storage.set('lemurmure-language', locale); setup();
      for (const entry of values) { const input = document.querySelector('form[data-request]')?.elements.namedItem(entry.name); if (input) { input.value = entry.value; if (input.type === 'checkbox') input.checked = entry.checked; } }
      currentRequest = null; document.getElementById('language').focus({ preventScroll: true });
    } catch { storage.set('lemurmure-language', locale); location.assign(path); } finally { changingLanguage = false; }
  }
  function filterDirectory() { const search = document.getElementById('directory-search'); if (!search) return; const query = search.value.trim().toLocaleLowerCase(), category = document.getElementById('directory-category').value; let count = 0; document.querySelectorAll('#directory-results [data-search]').forEach(card => { card.hidden = Boolean((category && category !== card.dataset.category) || (query && !card.dataset.search.includes(query))); if (!card.hidden) count++; }); document.getElementById('directory-empty').hidden = count > 0; document.querySelector('.directory-count').textContent = t('directory') + ' · ' + new Intl.NumberFormat(pageData.locale).format(count); }
  function updateGallery() { const record = pageData.gallery[galleryIndex], image = document.getElementById('lightbox-image'); image.src = record.src; image.alt = record.alt; document.getElementById('lightbox-caption').textContent = record.caption; document.getElementById('lightbox-counter').textContent = new Intl.NumberFormat(pageData.locale).format(galleryIndex + 1) + ' / ' + pageData.gallery.length; }
  function moveGallery(step) { galleryIndex = (galleryIndex + step + pageData.gallery.length) % pageData.gallery.length; updateGallery(); }
  function getRequest(form) { const raw = Object.fromEntries(new FormData(form)); return { ...raw, consent: raw.consent === 'on', type: form.dataset.request, locale: pageData.locale }; }
  function clearErrors(form) { form.querySelectorAll('[aria-invalid]').forEach(input => { input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby'); }); form.querySelectorAll('.field-error').forEach(element => { element.textContent = ''; }); const status = form.querySelector('.form-status'); status.hidden = true; status.classList.remove('error'); }
  function validate(form, data) { clearErrors(form); const error = forms.validate(data); if (!error) return true; const input = form.elements.namedItem(error.field), fieldError = document.getElementById('field-' + error.field + '-error'); if (input && fieldError) { fieldError.textContent = t(error.key); input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', fieldError.id); input.focus(); } const status = form.querySelector('.form-status'); status.textContent = t(error.key); status.hidden = false; status.classList.add('error'); return false; }
  function localizedEmailBody(data) { const labels = { name: 'name', email: 'emailField', phone: 'phone', category: 'categoryField', business: 'businessField' }; return [forms.types[data.type].subject + ' LE MURMURE', '', ...Object.entries(data).filter(([key, value]) => !['type', 'locale', 'consent'].includes(key) && value).map(([key, value]) => (labels[key] ? t(labels[key]) : t(key)) + ': ' + value), '', t('languageField') + ': ' + pageData.locale, '', t('consent')].join('\r\n'); }
  function prepareEmail(form, data) { if (!validate(form, data)) return; currentRequest = forms.normalize(data); const body = localizedEmailBody(currentRequest); document.getElementById('enquiry-preview').textContent = body; document.getElementById('email-link').href = 'mailto:' + pageData.recipient + '?subject=' + encodeURIComponent(forms.types[data.type].subject + ' LE MURMURE') + '&body=' + encodeURIComponent(body); document.getElementById('copy-status').textContent = ''; openDialog('enquiry-dialog'); }
  async function submit(form) {
    if (pending.has(form)) return; const data = getRequest(form); if (!validate(form, data)) return; if (!deliveryAvailable) { prepareEmail(form, data); return; }
    pending.add(form); const button = form.querySelector('[type="submit"]'); button.disabled = true; button.textContent = t('submitting'); if (!keys.has(form)) keys.set(form, crypto.randomUUID()); const status = form.querySelector('.form-status');
    try {
      const response = await fetch('/api/requests', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': keys.get(form) }, body: JSON.stringify(data), signal: AbortSignal.timeout(15000) }); const result = await response.json();
      if (![200, 201].includes(response.status) || result.received !== true) { if (result.error?.field && form.elements.namedItem(result.error.field)) { const input = form.elements.namedItem(result.error.field), hint = document.getElementById('field-' + result.error.field + '-error'); if (hint && i18n.dictionaries[pageData.locale][result.error.key]) { hint.textContent = t(result.error.key); input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', hint.id); input.focus(); } } throw new Error(response.status === 429 ? 'rateError' : 'unavailable'); }
      status.textContent = t('received'); status.classList.remove('error'); form.reset(); keys.delete(form); interest('request_received', data.type);
    } catch (error) { status.textContent = t(error.message === 'rateError' ? 'rateError' : 'unavailable'); status.classList.add('error'); }
    finally { status.hidden = false; status.focus({ preventScroll: false }); pending.delete(form); button.disabled = false; updateDeliveryUi(form); }
  }
  function openCookies() { let saved = {}; try { saved = JSON.parse(storage.get('lemurmure-consent')) || {}; } catch {} document.getElementById('consent-analytics').checked = saved.analytics === true; document.getElementById('consent-advertising').checked = saved.advertising === true; document.getElementById('preferences-status').textContent = ''; openDialog('cookie-dialog'); }
  function saveConsent(refuse) { const analytics = !refuse && document.getElementById('consent-analytics').checked, advertising = !refuse && document.getElementById('consent-advertising').checked; storage.set('lemurmure-consent', JSON.stringify({ version: 1, analytics, advertising })); document.getElementById('consent-analytics').checked = analytics; document.getElementById('consent-advertising').checked = advertising; document.getElementById('preferences-status').textContent = t('preferencesSaved'); /* Tracking stays disabled in this review build, irrespective of consent or provider IDs. */ }
  document.addEventListener('click', async event => {
    const target = event.target.closest('button,a'); if (!target) return;
    if (target.closest('.hero-actions') && target.tagName === 'A') interest('destination_interest', target.getAttribute('href').includes('/apartments/') ? 'apartments' : 'business-hall');
    if (target.closest('.directory-card') && target.tagName === 'A') interest('directory_interest', 'business-hall');
    if (target.tagName === 'A' && /^(?:mailto:|tel:|https:\/\/wa\.me\/)/.test(target.getAttribute('href') || '')) interest('contact_interest', target.getAttribute('href').startsWith('tel:') ? 'phone' : target.getAttribute('href').startsWith('mailto:') ? 'email' : 'whatsapp');
    if (target.matches('.menu-toggle')) openDialog('mobile-menu'); if (target.dataset.close) closeDialog(target.dataset.close); if (target.matches('#mobile-menu a')) closeDialog('mobile-menu'); if (target.hasAttribute('data-assistance-open')) openDialog('assistance-dialog'); if (target.hasAttribute('data-cookie-open')) openCookies(); if (target.id === 'save-preferences') saveConsent(false); if (target.id === 'reject-tracking') saveConsent(true);
    if (target.hasAttribute('data-gallery')) { galleryIndex = Number(target.dataset.gallery); updateGallery(); openDialog('gallery-dialog'); } if (target.id === 'gallery-prev') moveGallery(-1); if (target.id === 'gallery-next') moveGallery(1);
    if (target.matches('.email-fallback')) prepareEmail(target.closest('form'), getRequest(target.closest('form')));
    if (target.id === 'copy-enquiry') { try { await navigator.clipboard.writeText('To: ' + pageData.recipient + '\r\nSubject: ' + forms.types[currentRequest.type].subject + ' LE MURMURE\r\n\r\n' + localizedEmailBody(currentRequest)); document.getElementById('copy-status').textContent = t('copied'); } catch { const range = document.createRange(); range.selectNodeContents(document.getElementById('enquiry-preview')); const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range); document.getElementById('copy-status').textContent = t('copyFailed'); } }
  });
  document.addEventListener('change', event => { if (event.target.id === 'language') changeLanguage(event.target.value); if (event.target.id === 'directory-category') filterDirectory(); if (event.target.name === 'arrival') { const departure = event.target.form.elements.departure, arrival = event.target.value; if (forms.isDate(arrival)) { const next = new Date(arrival + 'T12:00:00'); next.setDate(next.getDate() + 1); departure.min = forms.localDate(next); } else departure.min = forms.localDate(); } });
  document.addEventListener('input', event => { if (event.target.id === 'directory-search') filterDirectory(); const form = event.target.closest('form[data-request]'); if (form) { clearErrors(form); keys.delete(form); } });
  document.addEventListener('submit', event => { if (event.target.matches('form[data-request]')) { event.preventDefault(); submit(event.target); } if (event.target.matches('.directory-filters')) event.preventDefault(); });
  document.addEventListener('keydown', event => { if (document.getElementById('gallery-dialog').open && ['ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); moveGallery(event.key === 'ArrowLeft' ? -1 : 1); } });
  window.addEventListener('popstate', () => { if (location.pathname !== '/' + pageData.locale + pageData.route) location.reload(); }); window.addEventListener('pageshow', syncScroll); window.addEventListener('resize', () => { if (innerWidth > 1100 && document.getElementById('mobile-menu').open) closeDialog('mobile-menu'); }); window.addEventListener('focus', () => document.querySelectorAll('input[type="date"]').forEach(input => { if (input.name !== 'departure') input.min = forms.localDate(); }));
  setup(); checkDelivery();
})();
