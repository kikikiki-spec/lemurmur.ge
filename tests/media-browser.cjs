const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const baseUrl = process.env.PREVIEW_URL || 'http://localhost:4173';
const output = process.env.BROWSER_ARTIFACTS_DIR || '/private/tmp/lemurmure-media-qa';
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  try {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    const failures = [];
    const mediaRequests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.url().startsWith(baseUrl) && response.status() >= 400) failures.push(response.url());
      if (response.url().endsWith('.mp4')) mediaRequests.push(response.status());
    });
    await page.goto(baseUrl + '/en/business-hall/', { waitUntil: 'networkidle' });
    assert.deepEqual(mediaRequests, [], 'Video must not download before the visitor requests playback');
    const checks = [];
    for (const language of ['ka', 'en', 'ru']) {
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 1000 });
        if (await page.locator('html').getAttribute('lang') !== language) {
          await page.locator('#language').selectOption(language);
          await page.waitForURL('**/' + language + '/business-hall/');
        }
        const video = page.locator('#business-hall-video');
        await video.scrollIntoViewIfNeeded();
        const state = await video.evaluate(element => ({
          controls: element.controls, inline: element.playsInline, autoplay: element.autoplay,
          preload: element.preload, label: element.getAttribute('aria-label'),
          expected: window.LeMurmureI18n.dictionaries[document.documentElement.lang].videoLabel
        }));
        assert.equal(state.controls, true);
        assert.equal(state.inline, true);
        assert.equal(state.autoplay, false);
        assert.equal(state.preload, 'none');
        assert.equal(state.label, state.expected);
        assert.ok(state.label.length > 10);
        await video.evaluate(element => { element.currentTime = 0; });
        await video.evaluate(element => element.play());
        await page.waitForFunction(() => document.querySelector('video').currentTime > 0.25);
        const metadata = await video.evaluate(element => ({
          duration: element.duration, width: element.videoWidth, height: element.videoHeight,
          frames: element.getVideoPlaybackQuality().totalVideoFrames, error: element.error,
          audioBytes: element.webkitAudioDecodedByteCount || 0
        }));
        assert.ok(Math.abs(metadata.duration - 29.8) < 0.05, 'Tour must be exactly 29.8 seconds');
        assert.equal(metadata.width, 720);
        assert.equal(metadata.height, 1208);
        assert.ok(metadata.frames > 0, 'Browser must decode actual video frames');
        assert.equal(metadata.audioBytes, 0);
        assert.equal(metadata.error, null);
        await video.evaluate(element => element.pause());
        const paused = await video.evaluate(element => element.currentTime);
        await page.waitForTimeout(200);
        assert.equal(await video.evaluate(element => element.currentTime), paused, 'Pause must stop playback');
        await video.evaluate(element => { element.currentTime = 15; });
        await page.waitForFunction(() => !document.querySelector('video').seeking);
        await video.evaluate(element => element.play());
        await page.waitForFunction(() => document.querySelector('video').currentTime > 15.25);
        await video.evaluate(element => { element.pause(); element.currentTime = element.duration - 0.3; });
        await video.evaluate(element => element.play());
        await page.waitForFunction(() => document.querySelector('video').ended);
        await video.evaluate(element => { element.currentTime = 0; });
        await video.evaluate(element => element.play());
        await page.waitForFunction(() => document.querySelector('video').currentTime > 0.25);
        await video.evaluate(element => element.pause());
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
        await page.locator('.directory-tour').screenshot({ path: path.join(output, `tour-${language}-${width}.png`) });
        checks.push({ language, width, duration: metadata.duration, decodedFrames: metadata.frames });
      }
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(failures, []);
    assert.ok(mediaRequests.some(status => status === 206), 'Server must support video byte-range requests');
    console.log(JSON.stringify({ status: 'PASS', checks, errors, failures, verified: ['no initial video download', 'native controls', 'inline playback', 'localized labels', '29.8-second duration', 'decoded frames', 'play', 'pause', 'seek', 'end', 'restart', 'silent audio', 'HTTP byte ranges'], screenshots: output }, null, 2));
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
