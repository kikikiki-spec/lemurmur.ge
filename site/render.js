'use strict';
const content = require('./content.json');
const { locales, t: translate } = require('./i18n');
const forms = require('./forms');

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const published = records => records.filter(record => record.status === 'published');
const baseRoutes = ['/', '/apartments/', '/business-hall/', '/business-hall/directory/', '/business/', '/commercial-leasing/', '/corporate/', '/meetings/', '/our-hotels/', '/about/', '/contact/', '/faq/', '/gallery/', '/privacy/', '/admin/'];
const routes = [...baseRoutes, ...published(content.apartments).map(record => '/apartments/' + record.slug + '/'), ...published(content.businesses).map(record => '/business-hall/directory/' + record.slug + '/'), ...content.hotels.map(record => '/our-hotels/' + record.slug + '/')];
const navigation = [['/', 'home'], ['/apartments/', 'apartments'], ['/business-hall/', 'hall'], ['/business/', 'business'], ['/our-hotels/', 'hotels'], ['/about/', 'about'], ['/contact/', 'contact']];
const businessPaths = [['/corporate/', 'corporate', 'corporateText', 'corporateAction'], ['/commercial-leasing/', 'leasing', 'leasingText', 'leasingAction'], ['/meetings/', 'meetings', 'meetingsText', 'meetingsAction']];
const faqGroups = [['apartments', ['Apartment', 'Stay', 'Facilities']], ['hall', ['Hall']], ['business', ['Business']], ['meetings', ['Meetings']], ['hotels', ['Hotels']], ['contact', ['Contact']]];

function render(locale, route = '/', options = {}) {
  if (!locales.includes(locale)) throw new Error('Unsupported locale');
  const t = key => escape(translate(locale, key));
  const localized = value => typeof value === 'object' && value !== null ? value[locale] || '' : value || '';
  const apartmentName = record => localized(record.title) || translate(locale, ['king', 'premium'].includes(record.slug) ? record.slug : 'apartments');
  const apartmentDescription = record => localized(record.description) || (record.descriptionKey ? translate(locale, record.descriptionKey) : '');
  function recordImages(record, limit) {
    return (record.images || []).slice(0, limit).map(image => {
      if (!/^\/assets\/[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g|avif)$/.test(image.src) || /\/(?:bedroom|living|lobby|detail)\.jpg$/.test(image.src) || !locales.every(language => image.alt?.[language]?.trim()) || !Number.isSafeInteger(image.width) || !Number.isSafeInteger(image.height) || image.width < 1 || image.height < 1) throw new Error('Published media needs a genuine local file, dimensions and all alt translations');
      return `<figure class="content-photo"><img src="${escape(image.src)}" width="${image.width}" height="${image.height}" alt="${escape(image.alt[locale])}" loading="lazy">${localized(image.caption) ? `<figcaption>${escape(localized(image.caption))}</figcaption>` : ''}</figure>`;
    }).join('');
  }
  const url = path => '/' + locale + path;
  const button = (path, key, style = '', extra = '') => `<a class="button ${style}" href="${escape(url(path))}" ${extra}>${t(key)}<span aria-hidden="true">↗</span></a>`;
  const intro = (title, text, tag = '') => `<section class="page-intro container">${tag ? `<p class="eyebrow">${t(tag)}</p>` : ''}<h1>${t(title)}</h1>${text ? `<p class="lead">${t(text)}</p>` : ''}</section>`;
  const photo = (id, style = '', eager = false) => {
    const record = content.gallery.find(record => record.id === id);
    const smallWidth = { atrium: 480, entrance: 320, exterior: 576 }[id];
    return `<img class="${style}" src="/assets/${id}.webp" srcset="/assets/${id}-small.webp ${smallWidth}w, /assets/${id}.webp ${record.width}w" sizes="(max-width: 700px) 100vw, 60vw" width="${record.width}" height="${record.height}" alt="${t(id + 'Alt')}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'}>`;
  };
  const contactLinks = () => `<div class="contact-links">${content.contacts.phones.map(phone => `<a href="tel:${phone}">${escape(phone.replace(/^(\+995)(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3 $4'))}</a>`).join('')}<a href="mailto:${escape(content.contacts.email)}">${escape(content.contacts.email)}</a>${content.contacts.whatsapp ? `<a href="${escape(content.contacts.whatsapp)}" rel="noopener noreferrer">WhatsApp</a>` : ''}</div>`;
  const apartmentCards = () => `<div class="cards two">${published(content.apartments).map((record, index) => `<article class="card apartment-card">${recordImages(record, 1)}<span class="card-index" aria-hidden="true">0${index + 1}</span><p class="eyebrow">${t('comingSoon')}</p><h3>${escape(apartmentName(record))}</h3><p>${escape(apartmentDescription(record))}</p>${button('/apartments/' + record.slug + '/', 'viewApartment', 'button-outline')}</article>`).join('')}</div>`;
  const businessCards = (limit, filter = '') => `<div class="cards three" ${filter ? 'id="directory-results"' : ''}>${published(content.businesses).slice(0, limit).map(record => `<article class="card directory-card" data-category="${escape(record.category)}" data-search="${escape(Object.values(record.name).join(' ').toLocaleLowerCase())}"><p class="eyebrow">${t(record.category)}</p><h3>${escape(record.name[locale])}</h3>${record.description[locale] ? `<p>${escape(record.description[locale])}</p>` : ''}${button('/business-hall/directory/' + record.slug + '/', 'viewBusiness', 'button-text')}</article>`).join('')}</div>`;
  const corporateCards = () => `<div class="cards three">${businessPaths.map(([path, title, text, action], index) => `<article class="card"><span class="card-index" aria-hidden="true">0${index + 1}</span><h3>${t(title)}</h3><p>${t(['corporateSummary', 'leasingSummary', 'meetingsSummary'][index])}</p>${button(path, action, 'button-text')}</article>`).join('')}</div>`;
  const hotelCards = () => `<div class="cards two">${content.hotels.map(record => `<article class="card hotel-card"><p class="eyebrow">${t('tbilisi')}</p><h3>${escape(record.name)}</h3><p>${t('hotelPending')}</p>${button('/our-hotels/' + record.slug + '/', 'hotelDetails', 'button-text')}</article>`).join('')}</div>`;
  const video = () => `<section class="section container directory-tour"><div><p class="eyebrow">LE MURMURE</p><h2>${t('videoTitle')}</h2><p>${t('videoText')}</p><a class="text-link" href="/assets/business-hall-tour.mp4" download>${t('downloadVideo')} <span aria-hidden="true">↓</span></a></div><video id="business-hall-video" controls playsinline preload="none" poster="/assets/business-hall-poster.webp" width="720" height="1208" aria-label="${t('videoLabel')}"><source src="/assets/business-hall-tour.mp4" type="video/mp4"><p>${t('videoFallback')} <a href="/assets/business-hall-tour.mp4" download>${t('downloadVideo')}</a></p></video></section>`;
  const faqItem = suffix => `<details><summary>${t('faq' + suffix + 'Q')}</summary><p>${t('faq' + suffix + 'A')}</p></details>`;
  const bookingLink = category => button('/apartments/#request', 'prebook', '', category ? `data-category-select="${escape(category)}"` : '');

  function form(type, reference = '') {
    const definition = forms.types[type];
    const common = ['name', 'email', 'phone'];
    const required = new Set(['name', 'email', ...forms.requiredByType[type]]);
    function field(name) {
      const id = 'field-' + name;
      const key = name === 'email' ? 'emailField' : name === 'category' ? 'categoryField' : name === 'business' ? 'businessField' : name;
      let input;
      const attributes = `id="${id}" name="${name}" ${required.has(name) ? 'required' : ''} ${forms.limits[name] ? `maxlength="${forms.limits[name]}"` : ''}`;
      if (name === 'category') input = `<select ${attributes}><option value="">${t('unsure')}</option>${published(content.apartments).map(record => `<option value="${escape(record.slug)}" ${reference === record.slug ? 'selected' : ''}>${escape(apartmentName(record))}</option>`).join('')}</select>`;
      else if (name === 'business') input = `<select ${attributes}><option value="">—</option>${published(content.businesses).filter(record => record.bookingEnabled).map(record => `<option value="${escape(record.slug)}" ${reference === record.slug ? 'selected' : ''}>${escape(record.name[locale])}</option>`).join('')}</select>`;
      else if (['message', 'equipment', 'requirements', 'space'].includes(name)) input = `<textarea ${attributes} rows="${name === 'message' ? 4 : 3}"></textarea>`;
      else {
        const type = ['arrival', 'departure', 'date'].includes(name) ? 'date' : name === 'time' ? 'time' : name === 'email' ? 'email' : name === 'phone' ? 'tel' : ['guests', 'attendees'].includes(name) ? 'number' : 'text';
        const autocomplete = { name: 'name', email: 'email', phone: 'tel', company: 'organization' }[name];
        input = `<input ${attributes} type="${type}" ${autocomplete ? `autocomplete="${autocomplete}"` : ''} ${type === 'number' ? 'min="1" step="1"' : ''} ${type === 'date' ? 'min="' + forms.localDate() + '"' : ''}>`;
      }
      return `<div class="field ${['message', 'equipment', 'requirements', 'space', 'period'].includes(name) ? 'full' : ''}"><label for="${id}">${t(key)}${required.has(name) ? ' *' : ''}</label>${input}<span class="field-error" id="${id}-error"></span></div>`;
    }
    return `<section class="request-section section" id="request"><div class="container request-grid"><div><p class="eyebrow">LE MURMURE</p><h2>${t(definition.title)}</h2><p>${t('formIntro')}</p>${type === 'apartment' ? `<p class="notice">${t('apartmentNotice')}</p>` : ''}${contactLinks()}</div><form class="request-form" data-request="${type}" data-reference="${escape(reference)}" novalidate><p class="full form-note">${t('required')}</p><p class="full delivery-note" role="status">${t('fallbackNote')}</p>${definition.fields.map(field).join('')}${common.map(field).join('')}${field('message')}<div class="honeypot" aria-hidden="true"><label for="website">Website</label><input id="website" name="website" autocomplete="off" tabindex="-1"></div><div class="field full"><label class="check-label" for="field-consent"><input id="field-consent" name="consent" type="checkbox" required><span>${t('consent')} *</span></label><span class="field-error" id="field-consent-error"></span><a class="text-link" href="${url('/privacy/')}">${t('privacy')} ↗</a></div><p class="form-status full" role="status" aria-live="polite" tabindex="-1" hidden></p><div class="form-actions full"><button type="submit" class="button">${t('prepare')} <span aria-hidden="true">↗</span></button><button type="button" class="button button-outline email-fallback" hidden>${t('prepare')}</button></div><noscript><p>${t('fallbackNote')} <a href="mailto:${escape(content.contacts.email)}">${escape(content.contacts.email)}</a></p></noscript></form></div></section>`;
  }

  let title = 'home';
  let description = 'heroText';
  let body = '';
  const apartment = published(content.apartments).find(record => route === '/apartments/' + record.slug + '/');
  const tenant = published(content.businesses).find(record => route === '/business-hall/directory/' + record.slug + '/');
  const hotel = content.hotels.find(record => route === '/our-hotels/' + record.slug + '/');
  if (route === '/') {
    body = `<section class="hero" id="home"><div class="hero-media">${photo('atrium', 'hero-image', true)}</div><div class="hero-shade"></div><div class="container hero-content"><p class="eyebrow">${t('kutaisi')}</p><h1>${t('heroTitle')}</h1><p class="lead">${t('heroText')}</p><div class="hero-actions">${button('/apartments/', 'exploreApartments', 'button-light')}${button('/business-hall/', 'exploreHall', 'button-light')}</div></div><div class="container hero-caption"><span>LE MURMURE</span><a href="${url('/gallery/')}">${t('atrium')} ↗</a></div></section>
      <section class="section container" id="destinations"><div class="section-heading"><p class="eyebrow">LE MURMURE · KUTAISI</p><h2>${t('connectedTitle')}</h2><p class="lead">${t('connectedText')}</p></div><div class="destination-grid"><article class="destination"><div>${photo('entrance')}</div><div class="destination-copy"><p class="eyebrow">${t('comingSoon')}</p><h3>${t('apartments')}</h3><p>${t('apartmentIntro')}</p>${button('/apartments/', 'exploreApartments', 'button-text')}</div></article><article class="destination"><div>${photo('exterior')}</div><div class="destination-copy"><p class="eyebrow">${t('publicAccess')}</p><h3>${t('hall')}</h3><p>${t('hallText')}</p>${button('/business-hall/', 'exploreHall', 'button-text')}</div></article></div></section>
      <section class="section section-tint" id="apartments"><div class="container"><div class="section-heading"><p class="eyebrow">${t('comingSoon')}</p><h2>${t('apartmentTitle')}</h2><p>${t('apartmentIntro')}</p></div>${apartmentCards()}<div class="section-tail"><div><h3>${t('stays')}</h3><p>${t('staysText')}</p></div>${bookingLink()}</div></div></section>
      <section class="section container" id="business-hall"><div class="section-heading"><p class="eyebrow">${t('publicAccess')}</p><h2>${t('hall')}</h2><p>${t('hallText')}</p></div>${businessCards(3)}<div class="section-tail">${button('/business-hall/directory/', 'exploreBusinesses', 'button-outline')}</div></section>
      <section class="section section-dark" id="business"><div class="container"><div class="section-heading"><h2>${t('businessTitle')}</h2><p>${t('businessText')}</p></div>${corporateCards()}</div></section>
      <section class="section container" id="our-hotels"><div class="section-heading"><h2>${t('hotels')}</h2><p>${t('hotelsText')}</p></div>${hotelCards()}</section>
      <section class="section section-tint" id="discover"><div class="container split"><div class="architecture-frame">${photo('exterior')}</div><div><p class="eyebrow">${t('kutaisi')}</p><h2>${t('discover')}</h2><p class="lead">${t('discoverText')}</p>${button('/about/', 'about', 'button-text')}</div></div></section>
      <section class="section container contact-preview" id="contact"><h2>${t('contact')}</h2><p>${t('contactText')}</p>${contactLinks()}${button('/contact/', 'contact', 'button-outline')}</section>`;
  } else if (route === '/apartments/') {
    title = 'apartments'; description = 'apartmentIntro';
    body = intro('apartmentTitle', 'apartmentIntro', 'comingSoon') + `<section class="section container"><p class="notice">${t('apartmentNotice')}</p>${apartmentCards()}<p class="form-note">${t('photosPending')}</p><div class="section-tail"><div><h2>${t('stays')}</h2><p>${t('staysText')}</p></div></div><div class="split facilities" id="amenities"><div><h2>${t('facilities')}</h2><p>${t('facilitiesText')}</p></div><div><h3>${t('connectedServices')}</h3><p>${t('facilitiesNote')}</p>${button('/business-hall/', 'exploreHall', 'button-text')}</div></div></section>` + form('apartment');
  } else if (apartment) {
    title = ['king', 'premium'].includes(apartment.slug) ? apartment.slug : 'apartments'; description = apartment.descriptionKey || 'apartmentIntro';
    body = `<section class="page-intro container"><p class="eyebrow">${t('comingSoon')}</p><h1>${escape(apartmentName(apartment))}</h1><p class="lead">${escape(apartmentDescription(apartment))}</p></section><section class="container detail-content">${apartment.images?.length ? recordImages(apartment) : `<p class="notice">${t('photosPending')}</p>`}${published(apartment.units || []).map(unit => `<details><summary>${escape(localized(unit.title))}</summary><p>${escape(localized(unit.description))}</p>${recordImages(unit)}</details>`).join('')}<h2>${t('facilities')}</h2><p>${t('facilitiesText')}</p><p>${t('facilitiesNote')}</p><h2>${t('stays')}</h2><p>${t('staysText')}</p>${button('/apartments/', 'back', 'button-text')}</section>` + form('apartment', apartment.slug);
  } else if (route === '/business-hall/') {
    title = 'hall'; description = 'hallText';
    body = intro('hallTitle', 'hallText', 'publicAccess') + `<section class="container">${button('/business-hall/directory/', 'exploreBusinesses')} ${button('/commercial-leasing/', 'leasing', 'button-outline')}</section>` + video() + `<section class="section section-tint"><div class="container"><div class="section-heading"><h2>${t('directory')}</h2><p>${t('directoryText')}</p></div>${businessCards(6)}<div class="section-tail">${button('/business-hall/directory/', 'all', 'button-outline')}</div></div></section>`;
  } else if (route === '/business-hall/directory/') {
    title = 'directory'; description = 'directoryText';
    const categories = [...new Set(published(content.businesses).map(record => record.category))];
    body = intro('directory', 'directoryText') + `<section class="section container"><form class="directory-filters" role="search"><div class="field"><label for="directory-search">${t('search')}</label><input id="directory-search" type="search" autocomplete="off"></div><div class="field"><label for="directory-category">${t('category')}</label><select id="directory-category"><option value="">${t('all')}</option>${categories.map(key => `<option value="${key}">${t(key)}</option>`).join('')}</select></div></form><p class="directory-count" role="status" aria-live="polite"></p>${businessCards(undefined, 'filter')}<p class="notice" id="directory-empty" hidden>${t('noResults')}</p></section>`;
  } else if (tenant) {
    title = 'hall'; description = 'directoryText';
    body = `<section class="page-intro container"><a class="text-link" href="${url('/business-hall/directory/')}">← ${t('directory')}</a><p class="eyebrow">${t(tenant.category)}</p><h1>${escape(tenant.name[locale])}</h1>${tenant.description[locale] ? `<p class="lead">${escape(tenant.description[locale])}</p>` : ''}<p>${t('moreDetails')}</p>${tenant.website ? `<a class="text-link" href="${escape(tenant.website)}" target="_blank" rel="noopener noreferrer">${t('officialWebsite')} ↗</a>` : ''}</section>`;
    body += `<section class="container">${recordImages(tenant)}</section>`;
    if (tenant.bookingEnabled) body += form('appointment', tenant.slug);
    else body += `<section class="section container"><p class="notice">${t('bookingPending')}</p>${button('/contact/', 'humanContact', 'button-outline')}</section>`;
  } else if (route === '/business/') {
    title = 'business'; description = 'businessText';
    body = intro('businessTitle', 'businessText') + `<section class="section container">${corporateCards()}</section>`;
  } else if (['/commercial-leasing/', '/corporate/', '/meetings/'].includes(route)) {
    const mapping = businessPaths.find(record => record[0] === route);
    title = mapping[1]; description = mapping[2];
    const type = route === '/commercial-leasing/' ? 'commercial' : route === '/corporate/' ? 'corporate' : 'conference';
    body = intro(title, description) + (type === 'commercial' ? `<div class="container"><p class="notice">${t('unitsPending')}</p></div>` : '') + form(type);
  } else if (route === '/our-hotels/') {
    title = 'hotels'; description = 'hotelsText'; body = intro('hotels', 'hotelsText') + `<section class="section container">${hotelCards()}</section>`;
  } else if (hotel) {
    title = 'hotels'; description = 'hotelPending';
    body = `<section class="page-intro container"><p class="eyebrow">${t('tbilisi')}</p><h1>${escape(hotel.name)}</h1><p class="lead">${localized(hotel.description) ? escape(localized(hotel.description)) : t('hotelPending')}</p>${recordImages(hotel)}${button('/our-hotels/', 'back', 'button-text')}</section>`;
  } else if (route === '/about/') {
    title = 'about'; description = 'aboutText'; body = intro('about', 'aboutText') + `<section class="section container split"><div class="architecture-frame">${photo('entrance')}</div><div><h2>${t('connectedTitle')}</h2><p>${t('connectedText')}</p>${button('/apartments/', 'exploreApartments', 'button-outline')}${button('/business-hall/', 'exploreHall', 'button-text')}</div></section>`;
  } else if (route === '/contact/') {
    title = 'contact'; description = 'contactText'; body = intro('contact', 'contactText') + `<section class="container split" id="location"><div>${contactLinks()}<address>${t('address')}</address><a class="text-link" href="${escape(content.contacts.map)}" target="_blank" rel="noopener noreferrer">${t('map')} ↗</a></div><div class="architecture-frame">${photo('exterior')}</div></section>` + form('general');
  } else if (route === '/faq/') {
    title = 'faq'; description = 'faqApartmentA'; body = intro('faq', '') + `<section class="container faq-content">${faqGroups.map(([key, items]) => `<section class="faq-group"><h2>${t(key)}</h2>${items.map(faqItem).join('')}</section>`).join('')}</section>`;
  } else if (route === '/gallery/') {
    title = 'gallery'; description = 'galleryText';
    body = intro('gallery', 'galleryText') + `<section class="section container gallery-grid">${content.gallery.map((record, index) => `<button class="gallery-item" data-gallery="${index}" aria-label="${t('viewPhoto')} · ${t(record.id)}">${photo(record.id)}<span>${t(record.id)} <span aria-hidden="true">↗</span></span></button>`).join('')}</section>` + video();
  } else if (route === '/privacy/') {
    title = 'privacy'; description = 'privacyText'; body = intro('privacy', 'privacyIntro') + `<section class="container prose"><p>${t('privacyText')}</p><p>${t('privacyDelivery')}</p><p>${t('privacyRights')}</p><a class="text-link" href="mailto:${escape(content.contacts.email)}">${escape(content.contacts.email)}</a><h2>${t('cookieSettings')}</h2><p>${t('cookieText')}</p><button class="button" data-cookie-open>${t('cookieSettings')}</button></section>`;
  } else if (route === '/admin/') {
    title = 'adminTitle'; description = 'adminText'; body = intro('adminTitle', 'adminText') + `<section class="container section">${button('/contact/', 'contact', 'button-outline')}</section>`;
  } else {
    title = 'notFound'; description = 'notFoundText'; body = intro(title, description) + `<section class="container section">${button('/', 'home')}</section>`;
  }

  const pageTitle = (apartment ? apartmentName(apartment) : tenant ? tenant.name[locale] : hotel ? hotel.name : translate(locale, title)) + ' | LE MURMURE';
  const path = url(route);
  let origin = options.origin || '';
  if (origin && (!/^https?:\/\//.test(origin) || new URL(origin).pathname !== '/' || new URL(origin).username || new URL(origin).password)) throw new Error('SITE_URL must be an origin');
  origin = origin.replace(/\/$/, '');
  const seo = origin ? `<link rel="canonical" href="${escape(origin + path)}">${locales.map(language => `<link rel="alternate" hreflang="${language}" href="${escape(origin + '/' + language + route)}">`).join('')}<link rel="alternate" hreflang="x-default" href="${escape(origin + '/en' + route)}"><meta property="og:url" content="${escape(origin + path)}"><meta property="og:image" content="${escape(origin + '/assets/exterior.webp')}">` : '';
  const current = navPath => route === navPath || (navPath !== '/' && route.startsWith(navPath));
  const navLinks = navigation.map(([navPath, key]) => `<a href="${url(navPath)}" ${current(navPath) ? 'aria-current="page"' : ''}>${t(key)}</a>`).join('');
  const footerLinks = [...navigation.slice(1), ['/faq/', 'faq'], ['/gallery/', 'gallery'], ['/privacy/', 'privacy']].map(([path, key]) => `<a href="${url(path)}">${t(key)}</a>`).join('');
  const galleryData = content.gallery.map(record => ({ src: '/assets/' + record.id + '.webp', alt: translate(locale, record.id + 'Alt'), caption: translate(locale, record.id) }));
  const data = { locale, route, automatic: Boolean(options.automatic), recipient: content.contacts.email, gallery: galleryData };
  const json = value => JSON.stringify(value).replace(/</g, '\\u003c');
  const verification = options.searchConsole ? `<meta name="google-site-verification" content="${escape(options.searchConsole)}">` : '';
  const structuredData = origin ? `<script type="application/ld+json">${json({ '@context': 'https://schema.org', '@type': 'Organization', name: content.brand, url: origin, email: content.contacts.email, telephone: content.contacts.phones[0], address: { '@type': 'PostalAddress', streetAddress: '2a, 2nd Lane, A. Tsereteli Street', addressLocality: 'Kutaisi', addressCountry: 'GE' } })}</script>` : '';
  return `<!DOCTYPE html>
<html lang="${locale}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#20201d"><title>${escape(pageTitle)}</title><meta name="description" content="${t(description)}"><meta property="og:title" content="${escape(pageTitle)}"><meta property="og:description" content="${t(description)}"><meta property="og:type" content="website"><meta property="og:locale" content="${{ en: 'en_GB', ka: 'ka_GE', ru: 'ru_RU' }[locale]}">${route === '/admin/' || !routes.includes(route) || options.preview ? '<meta name="robots" content="noindex, nofollow">' : ''}${seo}${verification}${structuredData}<meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/styles.css"><script src="/site-i18n.js" defer></script><script src="/forms.js" defer></script><script src="/app.js" defer></script></head>
<body><a class="skip-link" href="#main">${t('skip')}</a><header class="site-header" id="top"><div class="header-top container"><a class="wordmark" href="${url('/')}" aria-label="LE MURMURE"><span>LE MURMURE</span><small>KUTAISI · GEORGIA</small></a><div class="header-actions"><a class="header-phone" href="tel:${content.contacts.phones[0]}">${t('call')} ↗</a><label class="sr-only" for="language">${t('languages')}</label><select id="language" aria-label="${t('languages')}">${[['en', 'English'], ['ka', 'ქართული'], ['ru', 'Русский']].map(([language, label]) => `<option lang="${language}" value="${language}" ${language === locale ? 'selected' : ''}>${label}</option>`).join('')}</select><a class="button header-book" href="${url('/apartments/#request')}">${t('prebook')} <span aria-hidden="true">↗</span></a><button type="button" class="menu-toggle" aria-controls="mobile-menu" aria-expanded="false" aria-label="${t('menu')}"><span aria-hidden="true">☰</span></button></div></div><nav class="desktop-nav container" aria-label="${t('navigation')}">${navLinks}</nav><a class="mobile-prebook" href="${url('/apartments/#request')}">${t('prebook')} ↗</a></header>
<dialog id="mobile-menu" class="mobile-menu" aria-label="${t('menu')}"><div class="dialog-top"><span class="wordmark">LE MURMURE</span><button type="button" class="icon-button" data-close="mobile-menu" aria-label="${t('close')}">×</button></div><nav aria-label="${t('navigation')}">${navLinks}<a href="${url('/apartments/#request')}">${t('prebook')}</a></nav>${contactLinks()}</dialog>
<main id="main" tabindex="-1">${body}</main>
<footer><div class="container footer-grid"><div><a class="wordmark" href="${url('/')}"><span>LE MURMURE</span><small>KUTAISI · GEORGIA</small></a><p>${t('connectedTitle')}</p><address>${t('address')}</address>${contactLinks()}</div><nav aria-label="${t('footerNavigation')}">${footerLinks}</nav><div><h2 class="footer-heading">${t('hotels')}</h2>${content.hotels.map(record => `<a class="footer-hotel" href="${url('/our-hotels/' + record.slug + '/')}">${escape(record.name)} · ${t('tbilisi')}</a>`).join('')}<button class="text-link" data-cookie-open>${t('cookieSettings')}</button></div></div><div class="container footer-bottom"><span>© ${new Date().getFullYear()} LE MURMURE. ${t('rights')}</span><a href="#top">↑ ${t('home')}</a></div></footer>
<button class="assistance-launcher" data-assistance-open aria-haspopup="dialog" aria-controls="assistance-dialog">${t('assistance')} <span aria-hidden="true">?</span></button>
<dialog id="assistance-dialog" class="assistance-dialog" aria-labelledby="assistance-title"><div class="dialog-top"><h2 id="assistance-title">${t('assistance')}</h2><button class="icon-button" data-close="assistance-dialog" aria-label="${t('close')}">×</button></div><p class="badge">${t('assistanceLabel')}</p><p>${t('assistanceText')}</p>${['Apartment', 'Hall', 'Business', 'Meetings', 'Hotels'].map(faqItem).join('')}<a class="button" href="${url('/contact/')}">${t('humanContact')} ↗</a><a class="text-link" href="${url('/faq/')}">${t('faq')}</a></dialog>
<dialog id="cookie-dialog" class="cookie-dialog" aria-labelledby="cookie-title"><div class="dialog-top"><h2 id="cookie-title">${t('cookieSettings')}</h2><button class="icon-button" data-close="cookie-dialog" aria-label="${t('close')}">×</button></div><p>${t('cookieText')}</p><label class="check-label"><input type="checkbox" id="consent-analytics"><span>${t('analytics')}</span></label><label class="check-label"><input type="checkbox" id="consent-advertising"><span>${t('advertising')}</span></label><div class="form-actions"><button class="button" id="save-preferences">${t('savePreferences')}</button><button class="button button-outline" id="reject-tracking">${t('reject')}</button></div><p id="preferences-status" role="status"></p></dialog>
<dialog id="gallery-dialog" class="lightbox" aria-labelledby="lightbox-caption"><div class="dialog-top"><span id="lightbox-counter"></span><button class="icon-button" data-close="gallery-dialog" aria-label="${t('close')}">×</button></div><div class="lightbox-stage"><button class="icon-button" id="gallery-prev" aria-label="${t('previous')}">←</button><img id="lightbox-image" alt=""><button class="icon-button" id="gallery-next" aria-label="${t('next')}">→</button></div><p id="lightbox-caption"></p></dialog>
<dialog id="enquiry-dialog" class="enquiry-dialog" aria-labelledby="enquiry-title"><div class="dialog-top"><h2 id="enquiry-title">${t('emailReady')}</h2><button class="icon-button" data-close="enquiry-dialog" aria-label="${t('close')}">×</button></div><p>${t('notSent')}</p><p class="recipient">${escape(content.contacts.email)}</p><pre id="enquiry-preview" tabindex="0"></pre><div class="form-actions"><a class="button" id="email-link" href="mailto:${escape(content.contacts.email)}">${t('openEmail')} ↗</a><button class="button button-outline" id="copy-enquiry">${t('copy')}</button></div><p id="copy-status" role="status"></p></dialog>
<script type="application/json" id="page-data">${json(data)}</script>
</body></html>`;
}

module.exports = { render, routes, escape, content };
