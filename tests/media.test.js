const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const { render } = require('../site/render');

test('actual property photos appear in their sections and in the interactive gallery', () => {
  for (const [route, name] of [['/', 'atrium'], ['/about/', 'entrance'], ['/contact/', 'exterior']]) {
    const section = render('en', route);
    assert.match(section, new RegExp('src="/assets/' + name + '\\.webp"'));
    assert.doesNotMatch(section, /data-i18n="placeholder"|map-grid/);
  }
  const gallery = render('en', '/gallery/');
  assert.equal((gallery.match(/data-gallery="\d+"/g) || []).length, 3);
  assert.doesNotMatch(gallery, /data-i18n="placeholder"/);
  for (const name of ['atrium', 'entrance', 'exterior']) {
    assert.match(gallery, new RegExp('src="/assets/' + name + '\\.webp"'));
    assert.ok(fs.existsSync(path.join(root, 'assets', name + '.webp')));
    assert.ok(fs.existsSync(path.join(root, 'assets', name + '-small.webp')));
  }
  const { dictionaries } = require('../site/i18n');
  for (const language of ['en', 'ka', 'ru']) {
    for (const name of ['atrium', 'entrance', 'exterior']) {
      assert.ok(dictionaries[language][name + 'Alt']?.trim());
      assert.ok(dictionaries[language][name]?.trim());
    }
  }
});

test('Business Hall tour is local, accessible, and user controlled', () => {
  const section = render('en', '/business-hall/');
  const video = section.match(/<video\b[^>]*>[\s\S]*?<\/video>/)?.[0];
  assert.ok(video, 'Business Hall must include the property tour');
  assert.match(video, /\bcontrols\b/);
  assert.match(video, /\bplaysinline\b/);
  assert.match(video, /preload="none"/);
  assert.match(video, /poster="\/assets\/business-hall-poster.webp"/);
  assert.match(video, /src="\/assets\/business-hall-tour.mp4" type="video\/mp4"/);
  assert.doesNotMatch(video, /\b(?:autoplay|loop)\b/);
  const { dictionaries } = require('../site/i18n');
  for (const language of ['en', 'ka', 'ru']) {
    for (const key of ['videoLabel', 'videoTitle', 'videoText', 'videoFallback', 'downloadVideo']) {
      assert.ok(dictionaries[language][key]?.trim(), language + ' ' + key);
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
