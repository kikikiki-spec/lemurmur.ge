const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('actual property photos appear in their sections and in the interactive gallery', () => {
  for (const [id, name] of [['home', 'atrium'], ['about', 'entrance'], ['location', 'exterior']]) {
    const section = html.match(new RegExp('<section[^>]*id="' + id + '"[\\s\\S]*?<\\/section>'))[0];
    assert.match(section, new RegExp('src="assets/' + name + '\\.webp"'));
    assert.doesNotMatch(section, /data-i18n="placeholder"|map-grid/);
  }
  const gallery = html.match(/<section[^>]*id="gallery"[\s\S]*?<\/section>/)[0];
  assert.equal((gallery.match(/data-gallery="\d+"/g) || []).length, 3);
  assert.doesNotMatch(gallery, /data-i18n="placeholder"/);
  for (const name of ['atrium', 'entrance', 'exterior']) {
    assert.match(gallery, new RegExp('src="assets/' + name + '\\.webp"'));
    assert.ok(fs.existsSync(path.join(root, 'assets', name + '.webp')));
    assert.ok(fs.existsSync(path.join(root, 'assets', name + '-small.webp')));
  }
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'translations.js'), 'utf8'), context);
  for (const language of ['en', 'ru']) {
    for (const name of ['atrium', 'entrance', 'exterior']) {
      for (const suffix of ['Alt', 'Caption']) assert.ok(context.window.LEMURMURE_TRANSLATIONS[language][name + suffix]?.trim());
      const key = 'view' + name[0].toUpperCase() + name.slice(1);
      assert.ok(context.window.LEMURMURE_TRANSLATIONS[language][key]?.trim());
    }
  }
});

test('Business Hall tour is local, accessible, and user controlled', () => {
  const section = html.match(/<section class="directory section-space"[^>]*>[\s\S]*?<\/section>/)[0];
  const video = section.match(/<video\b[^>]*>[\s\S]*?<\/video>/)?.[0];
  assert.ok(video, 'Business Hall must include the property tour');
  assert.match(video, /\bcontrols\b/);
  assert.match(video, /\bplaysinline\b/);
  assert.match(video, /preload="none"/);
  assert.match(video, /poster="assets\/business-hall-poster.webp"/);
  assert.match(video, /src="assets\/business-hall-tour.mp4" type="video\/mp4"/);
  assert.doesNotMatch(video, /\b(?:autoplay|loop)\b/);
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'translations.js'), 'utf8'), context);
  for (const language of ['en', 'ru']) {
    for (const key of ['businessHallVideoLabel', 'businessHallVideoTitle', 'businessHallVideoText', 'videoFallback', 'downloadVideo']) {
      assert.ok(context.window.LEMURMURE_TRANSLATIONS[language][key]?.trim(), language + ' ' + key);
    }
  }
});

test('optimized tour has a front-loaded MP4 index, a video track and no audio track', () => {
  const mp4 = fs.readFileSync(path.join(root, 'assets/business-hall-tour.mp4'));
  function atoms(start, end) {
    const result = [];
    let offset = start;
    while (offset < end) {
      const length = mp4.readUInt32BE(offset);
      assert.ok(length >= 8 && offset + length <= end, 'Valid MP4 atom size');
      result.push({ type: mp4.toString('ascii', offset + 4, offset + 8), start: offset, end: offset + length });
      offset += length;
    }
    assert.equal(offset, end);
    return result;
  }
  const top = atoms(0, mp4.length);
  const types = top.map(atom => atom.type);
  assert.ok(types.includes('moov') && types.includes('mdat'));
  assert.ok(types.indexOf('moov') < types.indexOf('mdat'), 'Fast start puts the index before video data');
  const movie = top.find(atom => atom.type === 'moov');
  const children = atoms(movie.start + 8, movie.end);
  const header = children.find(atom => atom.type === 'mvhd');
  assert.equal(mp4[header.start + 8], 0, 'Read the encoded version-zero movie header');
  const timescale = mp4.readUInt32BE(header.start + 20);
  assert.ok(Math.abs(mp4.readUInt32BE(header.start + 24) / timescale - 29.8) < 0.001);
  const handlers = children.filter(atom => atom.type === 'trak').map(track => {
    const media = atoms(track.start + 8, track.end).find(atom => atom.type === 'mdia');
    const handler = atoms(media.start + 8, media.end).find(atom => atom.type === 'hdlr');
    return mp4.toString('ascii', handler.start + 16, handler.start + 20);
  });
  assert.deepEqual(handlers, ['vide'], 'The only track must be video; no audio track may remain');
  assert.ok(mp4.length < 8 * 1024 * 1024, 'Tour should stay below 8 MiB');
});
