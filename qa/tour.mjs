import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { preview } from 'vite';

const mobile = process.argv.includes('--mobile');
const fallback = process.argv.includes('--fallback');
const normal = process.argv.includes('--motion');
const synthetic = process.argv.includes('--microphone');

const folder = path.resolve('qa/screens', fallback ? 'fallback' : mobile ? 'mobile' : 'desktop');
fs.mkdirSync(folder, { recursive: true });
const log = (...args) => fs.appendFileSync(folder + '/run.log', JSON.stringify(args) + '\n');
const port = mobile ? 4182 : fallback ? 4183 : 4181;
const server = await preview({ preview: { port, host: '127.0.0.1', strictPort: true } });
const browser = await chromium.launch({
  channel: process.env.CHROME_PATH ? undefined : 'chrome',
  executablePath:
    process.env.CHROME_PATH ||
    (process.platform === 'win32'
      ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
      : undefined),
  args: ['--enable-unsafe-swiftshader', ...(fallback ? ['--disable-webgl'] : [])],
});
try {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 960, height: 600 },
    hasTouch: mobile,
    isMobile: mobile,
    deviceScaleFactor: Number(process.env.STORY_DPR || 1),
    reducedMotion: normal ? 'no-preference' : 'reduce',
  });
  const errors = [];
  // Both test paths use a stand-in for getUserMedia. Never activate a host microphone.
  await page.addInitScript((synthetic) => {
    let requests = 0;
    window.microphoneRequests = () => requests;
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async () => {
        requests++;
        if (synthetic) {
          const a = new AudioContext(),
            source = a.createOscillator(),
            dest = a.createMediaStreamDestination();
          source.connect(dest);
          source.start();
          await a.resume();
          window.testTrack = dest.stream.getAudioTracks()[0];
          window.testSignal = a;
          return dest.stream;
        }
        throw new DOMException('Permission denied by the test', 'NotAllowedError');
      },
    });
  }, synthetic);
  const frames = process.env.STORY_FRAMES;
  if (frames) {
    fs.mkdirSync(frames, { recursive: true });
    const session = await page.context().newCDPSession(page);
    let last = 0;
    session.on('Page.screencastFrame', ({ sessionId, metadata, data }) => {
      void session.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
      const now = Math.round(metadata.timestamp * 1000);
      if (now - last < 95) return;
      last = now;
      fs.writeFileSync(path.join(frames, now + '.jpg'), Buffer.from(data, 'base64'));
    });
    await session.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 72,
      maxWidth: 800,
      maxHeight: 600,
      everyNthFrame: 2,
    });
  }
  const error = (e) => {
    errors.push(String(e));
    log('error', String(e));
  };
  page.on('pageerror', error);
  page.on('console', (m) => {
    if (m.type() === 'error') error(m.text());
    else if (m.type() === 'warning') log(m.text().slice(0, 160));
  });
  page.on('response', (r) => {
    if (r.status() >= 400) error(r.url());
  });
  // All screenshots are safe to share. Personal photos never enter the test browser.
  await page.route(/\/(people|memories)\//, (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="260"><rect width="200" height="260" fill="#745475"/></svg>',
    }),
  );
  page.setDefaultTimeout(60000);
  const base = 'http://127.0.0.1:' + port;
  const wait = (t) => page.waitForTimeout(t);
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const click = async (name) => {
    log('click', name);
    if (mobile) await btn(name).tap();
    else await btn(name).click();
  };
  const phase = async (name) => {
    await page.waitForSelector('body[data-chapter-phase="' + name + '"]');
    log('phase', name);
  };
  const shot = async (name, delay = 540) => {
    await wait(delay);
    await page.screenshot({ path: path.join(folder, name + '.jpg'), quality: 91 });
    assert.equal(await page.getByRole('button', {name: /^(Mute|Unmute|Settings|Pause|Resume|Skip|Next)$/}).count(), 0);
    assert.equal(await page.locator('main').getAttribute('data-quality'), 'ultra');
    assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight));
    assert.equal(await page.locator('main.illustrated').count(), fallback ? 1 : 0);
    log(
      name,
      await page.evaluate(() => [
        document.body.dataset.chapterPhase,
        document.querySelector('main').className,
        document.querySelector('canvas').width,
      ]),
    );
  };
  const ready = async () => {
    if (!fallback) await page.waitForSelector('main:not(.illustrated)');
  };
  log('start', new Date().toISOString());
  const from = Number(process.env.STORY_FROM || 0);
  await page.goto(base + (from ? '?chapter=' + from : ''));
  await ready();
  await shot('00-invitation');
  const input = page.locator('input[type=password]');
  await input.fill('12345678');
  await click('Open the story');
  await page.getByRole('alert').waitFor();
  await input.fill('09122005');
  await click('Open the story');
  if (!from) {
    if (normal && !fallback) await shot('01-transition', 590);
    await shot('01-gate', normal ? 2450 : 480);
    assert.ok(await page.evaluate(() => !document.fullscreenEnabled || !!document.fullscreenElement));
    await click('Tap me to begin');
    await phase('typing');
    await shot('02-opening', normal ? 1760 : 580);
    await page.getByText('Today is yours.', {exact: true}).waitFor();
    await shot('02-today', normal ? 380 : 100);
    assert.equal(await page.locator('.line').evaluate(el => getComputedStyle(el).overflow), 'visible');
    if (normal) {
      await phase('warp');
      await shot('03-flight', 1750);
    }
    await phase('settled');
    await shot('03-universe');
    await click('Reveal a small memory');
    await page.locator('dialog').waitFor();
    await page.keyboard.press('Escape');
    await click('Keep going');
    await phase('wish');
    await shot('04-wish', normal ? 2350 : 490);
    await page.getByLabel('Birthday wish').fill('A sky full of stories');
    await click('Send to the stars');
    if (normal) await shot('04-sent', 1050);
    await phase('lights');
    await shot('05-dim', normal ? 2400 : 540);
    await click('Turn on lights');
    await phase('candles');
    await shot('05-candles', normal ? 1650 : 680);
    if (process.argv.includes('--measure')) {
      const sample = await page.evaluate(async () => {
        const stamp = () => new Promise((resolve) => requestAnimationFrame(resolve));
        const start = await stamp();
        let end = start;
        for (let i = 0; i < 36; i++) end = await stamp();
        return [Math.round(36000 / (end - start)), document.querySelector('canvas').width];
      });
      console.log('Candle scene in Chrome, rAF per second and render width', sample);
    }
    await click('Lights off');
    await click('Turn on lights');
    assert.equal(await page.evaluate(() => window.microphoneRequests()), 0);
    await click('Use microphone');
    if (synthetic) {
      await page.waitForFunction(() => window.testTrack?.readyState === 'ended');
      await page.evaluate(() => window.testSignal.close());
    } else {
      await page.getByText('Mic unavailable. Tap to blow.').waitFor();
      await click('Tap to blow');
    }
    assert.equal(await page.evaluate(() => window.microphoneRequests()), 1);
    if (normal) {
      await phase('blown');
      await shot('05-celebration', 1420);
    }
    await phase('cut-ready');
    await shot('05-cut');
    if (mobile || fallback) await click('Cut for me');
    else {
      const box = await btn('Cut the cake').boundingBox();
      await page.mouse.move(box.x + 26, box.y + 5);
      await page.mouse.down();
      await page.mouse.move(box.x + 26, box.y + box.height - 4, { steps: 8 });
      await page.mouse.up();
    }
    await phase('sliced');
    await shot('05-sliced');
    await click('Share the cake');
  }
  await page.waitForSelector('body[data-chapter=\"5\"]');
  if (normal) await shot('06-ajay', 2800);
  await phase('ready');
  await shot('06-gifts');
  for (const name of ['Maya', 'Reena', 'Yukti', 'Disha', 'Sneha', 'Tammana']) {
    await click('Open ' + name + '’s gift');
    await page.locator('dialog').waitFor();
    if (name === 'Maya') await shot('06-note');
    if (!from && name === 'Tammana')
      assert.match(await page.locator('dialog').innerText(), /A sky full of stories/);
    await page.locator('dialog .close').click();
  }
  await shot('06-shared');
  await click('See the flowers');
  await phase('lantern');
  if (!from) assert.match(await page.locator('.lantern').innerText(), /A sky full of stories/);
  await shot('07-wish', normal ? 2200 : 490);
  await click('Release lantern');
  await phase('garden');
  await shot('07-flowers', normal ? 1850 : 550);
  for (let i = 0; i < 5; i++) await click('Tap the moon');
  await page.locator('dialog .close').click();
  for (let i = 1; i <= 6; i++) {
    await click('Read memory from flower ' + i);
    await page.locator('dialog .close').click();
  }
  await phase('garden-ready');
  await shot('07-stars');
  await click('See our photos');
  await phase('photo-string');
  await shot('08-photos', normal ? 2150 : 510);
  for (let i = 1; i <= 5; i++) {
    assert.equal(await btn('See our selfie').count(), 0);
    await click('Open photo ' + i);
    await page.locator('dialog .close').click();
  }
  await click('See our selfie');
  await shot('08-ours');
  await click('Celebrate');
  await phase('final');
  if (normal && !fallback) await click('Light the sky');
  await shot('08-finale', 1800);
  await click('Read my letter');
  await page.locator('dialog .close').click();
  await click('Open diary');
  await shot('08-diary', normal ? 1550 : 540);
  await click('Turn page');
  await click('Previous page');
  await page.getByText('Page 1 of 5').waitFor();
  for (let i = 0; i < 4; i++) {
    await click('Turn page');
    await page.getByText('Page ' + (i + 2) + ' of 5').waitFor();
  }
  await click('Seal & Replay');
  await phase('ready');
  await ready();
  assert.deepEqual(errors, []);
  log('PASS');
  console.log('Birthday story completed', folder);
} catch (e) {
  log(String(e));
  throw e;
} finally {
  await browser.close();
  server.httpServer.close();
}
