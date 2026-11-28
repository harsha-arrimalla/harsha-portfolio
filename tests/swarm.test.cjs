const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

// Run against a production server: npm run build && npm run start -- --port 3100
const origin = process.env.PORTFOLIO_URL || 'http://127.0.0.1:3100';

async function mountFixture(page, speed) {
  await page.goto(origin, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__swarm);
  await page.evaluate(async speed => {
    const previous = window.__swarm;
    const Engine = previous.constructor;
    const stage = previous.stage;
    previous.destroy();
    document.querySelector('main').hidden = true;
    document.querySelector('.hx-header').hidden = true;
    document.querySelector('.sw-hud').hidden = true;
    document.documentElement.classList.remove('sw-revealed');
    window.scrollTo(0, 0);
    const root = document.createElement('div');
    root.style.cssText = 'margin:100px 8vw 0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;font:18px/1.5 sans-serif';
    const image = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="160"><rect width="300" height="160" fill="#5566dd"/><circle cx="150" cy="80" r="55" fill="#ffcc55"/></svg>');
    root.innerHTML = `
      <div data-sw="rect" style="padding:16px;border:1px solid;min-height:160px">
        <h2 data-sw="text" style="font-size:34px;line-height:1.1">Text wraps here</h2>
      </div>
      <p data-sw="text" style="margin:0">A longer paragraph wraps onto several lines. Each word must wait for its own cursor to arrive before it becomes visible.</p>
      <img data-sw="image" src="${image}" style="width:100%;height:160px;object-fit:cover" />
      <button data-sw="chip" style="height:44px">Click to create</button>
      <div data-sw="line" style="height:1px;width:100%;background:currentColor"></div>
      <div data-sw="line" style="height:120px;width:1px;background:currentColor"></div>
      <div data-sw="rect" data-sw-group="test-copies" style="height:100px;border:1px solid">Master</div>
      <div data-sw="rect" data-sw-group="test-copies" style="height:100px;border:1px solid">Copy</div>`;
    document.body.appendChild(root);
    await root.querySelector('img').decode();
    const engine = new Engine(stage);
    engine.speed = speed;
    window.__swarm = engine;
    const samples = {
      caret: [], hotspot: [], drag: [], imageClip: [], badge: [], reveal: [], copy: [], click: [], bounds: [], spacing: [], kinds: new Set(),
    };
    const seen = new Map();
    const clicked = new Set();
    let watching = true;
    function sample() {
      for (const agent of engine.agents) {
        const item = agent.item;
        const overlay = agent.overlay;
        const node = engine.sprites.get(agent.id);
        if (item) samples.kinds.add(item.kind);
        const hotspot = { arrow: [4, 3], dup: [4, 3], cross: [12, 12], ibeam: [12, 12], pen: [3.5, 3.5] }[agent.shape];
        const matrix = node?.querySelector('svg')?.getScreenCTM();
        if (matrix) {
          const actual = new DOMPoint(...hotspot).matrixTransform(matrix);
          samples.hotspot.push(Math.hypot(actual.x - (agent.x - scrollX), actual.y - (agent.y - scrollY)));
        }
        if (overlay?.caret) samples.caret.push(Math.hypot(agent.x - overlay.caret.x, agent.y - overlay.caret.y - overlay.caret.h / 2));
        if (overlay?.box && !overlay.handles && agent.shape === 'cross') {
          samples.drag.push(Math.hypot(agent.x - overlay.box.x - overlay.box.w, agent.y - overlay.box.y - overlay.box.h));
        }
        if (overlay?.box && agent.shape === 'dup') samples.copy.push(Math.hypot(agent.x - overlay.box.x - overlay.box.w / 2, agent.y - overlay.box.y - overlay.box.h / 2));
        if (overlay?.measure) samples.spacing.push(Math.abs(Number(overlay.measure.text) - Math.hypot(overlay.measure.w, overlay.measure.h)));
        if (item?.kind === 'chip' && item.state === 'done' && !clicked.has(item.id)) {
          const r = item.el.getBoundingClientRect();
          samples.click.push(Math.hypot(agent.x - (r.left + r.width / 2 + scrollX), agent.y - (r.top + r.height / 2 + scrollY)));
          clicked.add(item.id);
        }
        if (item && !item.master && overlay?.box && item.state === 'active') {
          const r = item.el.getBoundingClientRect();
          samples.bounds.push(Math.hypot(overlay.box.x - (r.left + scrollX), overlay.box.y - (r.top + scrollY)));
        }
        if (item?.kind === 'image' && overlay?.badge) {
          const inset = item.el.style.clipPath.match(/[\d.]+/g).map(Number);
          samples.imageClip.push(Math.hypot((item.w - inset[1]) - (agent.x - item.x), (item.h - inset[2]) - (agent.y - item.y)));
        }
        if (item?.kind === 'text' && overlay?.caret) {
          const shown = item.spans.filter(span => span.classList.contains('on'));
          if (shown.length > (seen.get(item.id) || 0)) {
            const fragments = shown.at(-1).getClientRects();
            const glyph = fragments[fragments.length - 1];
            samples.reveal.push(Math.hypot(agent.x - (glyph.right + scrollX), agent.y - (glyph.top + glyph.height / 2 + scrollY)));
          }
          seen.set(item.id, shown.length);
        }
      }
      const expectedBadges = engine.agents.flatMap(agent => {
        const o = agent.overlay;
        const boxes = [];
        if (o?.badge && o.box) boxes.push({ x: o.box.x + o.box.w / 2, y: o.box.y + o.box.h + 8 });
        if (o?.measure) boxes.push({ x: o.measure.x + o.measure.w / 2, y: o.measure.y + o.measure.h / 2 - 7 });
        return boxes;
      });
      [...stage.badges.children].forEach((badge, index) => {
        const r = badge.getBoundingClientRect();
        const expected = expectedBadges[index];
        if (expected) samples.badge.push(Math.hypot(r.left + r.width / 2 + scrollX - expected.x, r.top + scrollY - expected.y));
      });
      if (watching) requestAnimationFrame(sample);
    }
    engine.mount(root);
    requestAnimationFrame(sample);
    window.__syncFixture = {
      root,
      stop() {
        watching = false;
        const result = Object.fromEntries(Object.entries(samples).map(([key, value]) => [key, key === 'kinds' ? [...value] : value]));
        engine.destroy();
        return result;
      },
    };
  }, speed);
}

test('cursor hotspots, reveals and drawing geometry share a frame at 1× and 3×', { timeout: 90000 }, async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const speed of [1, 3]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    if (speed === 3) {
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    }
    await mountFixture(page, speed);
    await page.waitForTimeout(700);
    await page.setViewportSize({ width: 1100, height: 900 });
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      // Simulate a late font/layout change while a cursor is working.
      window.__syncFixture.root.style.fontSize = '22px';
      document.fonts.dispatchEvent(new Event('loadingdone'));
    });
    await page.waitForFunction(() => window.__swarm.phase !== 'building', undefined, { timeout: 25000 });
    const result = await page.evaluate(() => window.__syncFixture.stop());
    assert.deepEqual(errors, []);
    assert.deepEqual(result.kinds.sort(), ['chip', 'image', 'line', 'rect', 'text']);
    for (const kind of ['caret', 'hotspot', 'drag', 'imageClip', 'badge', 'reveal', 'copy', 'click', 'bounds', 'spacing']) {
      assert(result[kind].length > 0, `${kind} was not exercised at ${speed}×`);
      assert(Math.max(...result[kind]) < 1, `${kind} drift at ${speed}×: ${Math.max(...result[kind]).toFixed(2)}px`);
    }
    console.log(`${speed}×:`, Object.fromEntries(['caret', 'hotspot', 'drag', 'imageClip', 'badge', 'reveal'].map(key => [key, { samples: result[key].length, maxPixels: Math.max(...result[key]) }])));
    await context.close();
  }
});

test('free cursor travel has no mid-flight easing discontinuity', { timeout: 20000 }, async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(origin, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__swarm);
  const result = await page.evaluate(() => {
    const engine = window.__swarm;
    engine.destroy();
    engine.tempo = 1;
    const agent = engine.makeAgent(100, 100);
    agent.pace = 1;
    const motion = engine.moveTo(agent, 700, 100);
    motion.next();
    const positions = [agent.x];
    for (let i = 0; i < 200; i++) {
      const state = motion.next(1 / 120);
      positions.push(agent.x);
      if (state.done) break;
    }
    return { positions, maxStep: Math.max(...positions.slice(1).map((x, i) => x - positions[i])) };
  });
  assert.equal(result.positions.at(-1), 700);
  assert(result.maxStep < 40, `A 600px move jumped ${result.maxStep}px in one 120Hz frame`);
  assert(result.positions.every((x, i) => i === 0 || x >= result.positions[i - 1]));
});

test('Skip, navigation, scroll catch-up and live reduced-motion changes leave readable content', { timeout: 45000 }, async t => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(origin, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await page.waitForFunction(() => document.documentElement.classList.contains('sw-revealed'));
  assert(await page.locator('[data-sw]').evaluateAll(items => items.every(el => getComputedStyle(el).opacity === '1')));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__swarm);
  await page.locator('.cv-case-title a').first().focus();
  assert(await page.evaluate(() => {
    const card = document.querySelector('.cv-case');
    const items = window.__swarm.items.filter(item => card.contains(item.el));
    return items.every(item => item.state === 'done') && window.__swarm.agents.every(agent => !items.includes(agent.item));
  }), 'Focus should settle the card and release its drawing agents');
  await page.evaluate(() => scrollTo(0, 2200));
  await page.waitForTimeout(400);
  assert(await page.evaluate(() => window.__swarm.items.filter(item => item.y + item.h < scrollY - 160).every(item => item.state === 'done')));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => !document.documentElement.classList.contains('sw-armed'));
  assert(await page.locator('h1').isVisible());
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload({ waitUntil: 'networkidle' });
  await page.setViewportSize({ width: 900, height: 900 });
  await page.waitForFunction(() => !document.querySelector('.sw-stage'));
  assert(await page.locator('h1').isVisible());
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload({ waitUntil: 'networkidle' });
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Read Aarna case study →', exact: true }).click();
  await page.waitForURL('**/projects/aarna');
  await page.waitForFunction(() => !document.querySelector('.sw-stage'));
});
