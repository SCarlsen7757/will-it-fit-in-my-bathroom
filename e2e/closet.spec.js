const { test, expect } = require('@playwright/test');

const project = 'http://127.0.0.1:5187/bathroom-closet-checker/';

test('production serves the static API, depth ranges and usage guide', async ({ request }) => {
  const base = 'http://127.0.0.1:4187/';
  const guide = await (await request.get(base + 'api/index.json')).json();
  for (const route of guide.routes) {
    const response = await request.get(base + 'api/' + route.example);
    expect(response.headers()['content-type']).toContain('application/json');
    expect((await response.json()).depthRanges[0].fromDepth).toBe(1);
  }
  const fit = await (await request.get(base + 'api/fit/80/100.json')).json();
  expect(fit.roomDepth).toBe(46);
  expect(fit.depthRanges.map(r => [r.fromDepth, r.status])).toEqual([
    [1, 'good'], [58, 'close'], [60, 'warn'], [61, 'bad']
  ]);
  expect(await (await request.get(base + 'llms.txt')).text()).toContain('depthRanges');
  expect((await request.get(base + 'api/fit/80/251.json')).status()).toBe(404);
});

async function openProject(page, room) {
  if (room) {
    await page.route('**/room.config.ts*', route => route.fulfill({
      contentType: 'application/javascript',
      body: `export const roomConfig = ${JSON.stringify(room)};`
    }));
  }
  await page.goto(project);
}

test('the heading switches names as available space changes', async ({ page }) => {
  await page.goto('http://127.0.0.1:4187/');
  const fullName = 'will-it-fit-in-my-bathroom';
  for (const [width, expected] of [[1100, fullName], [280, 'wifimb'], [390, fullName], [740, fullName]]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.locator('#site-name')).toHaveText(expected);
    await expect(page.getByRole('heading', { name: 'Will it fit in my bathroom?' })).toBeVisible();
    expect(await page.locator('h1').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
});

test('production build loads the actual room configuration', async ({ page }) => {
  await page.goto('http://127.0.0.1:4187/');
  await expect(page.locator('#drawing text')).toHaveCount(3);
  await expect(page.locator('#w')).toBeEnabled();
  await expect(page.locator('section').last()).not.toContainText('Toilet');
  await expect(page.locator('#drawing g[transform]')).toBeVisible();
  await expect(page.locator('#drawing path[stroke-width="4"]')).toHaveCount(0);
  const box = page.locator('#drawing .hitbox');
  await expect(box).toHaveAttribute('stroke-dasharray', '4 3');
  const bounds = await box.boundingBox();
  expect(bounds.height / bounds.width).toBeCloseTo(82 / 71);
  await page.locator('#w').fill('80');
  await page.locator('#h').fill('100');
  await expect(box).toHaveAttribute('stroke', 'cyan');
  await page.locator('#d').fill('61');
  await expect(box).toHaveAttribute('stroke', '#ff8379');
});

test('fixture dimensions appear on hover and keyboard focus', async ({ page }) => {
  await openProject(page);
  const toilet = page.locator('.fixture');
  const tip = page.getByRole('tooltip');
  await toilet.hover();
  await expect(tip).toHaveText('Toilet Width · 71 cm Height · 82 cm Right wall gap · 0 cm Back wall gap · 60 cm');
  await page.locator('#w').hover();
  await expect(tip).toBeHidden();
  await toilet.focus();
  await expect(tip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();
});

test('tap a fixture for details and tap outside to dismiss', async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 320, height: 800 } });
  await openProject(page);
  await page.locator('.fixture').tap();
  await expect(page.getByRole('tooltip')).toBeVisible();
  await page.locator('header').tap();
  await expect(page.getByRole('tooltip')).toBeHidden();
  await page.close();
});

test('close fits highlight each nearby surface independently', async ({ page }) => {
  await openProject(page);
  const ceiling = page.locator('.near-ceiling');
  const toilet = page.locator('#drawing g[transform]');
  await page.locator('#w').fill('80');
  await page.locator('#h').fill('121');
  await expect(ceiling).toBeVisible();
  await expect(toilet).toHaveCSS('stroke', 'rgb(0, 255, 255)');
  await page.locator('#d').fill('58');
  await expect(ceiling).toBeVisible();
  await expect(toilet).toHaveAttribute('stroke', '#ffd47d');
  await expect(page.locator('.hitbox')).toHaveAttribute('stroke', '#ffd47d');
  await expect(page.locator('#result .row').filter({ hasText: 'Toilet' }).locator('strong.warn')).toHaveText('2.00 cm');
  await page.locator('#h').fill('100');
  await expect(ceiling).toHaveCount(0);
  await expect(toilet).toHaveAttribute('stroke', '#ffd47d');
  await page.locator('#d').fill('46');
  await page.locator('#h').fill('70');
  await page.locator('#w').fill('144');
  await expect(page.locator('.near-wall')).toHaveAttribute('stroke', '#ffd47d');
  await expect(ceiling).toHaveCount(0);
  await expect(toilet).toHaveAttribute('stroke', 'cyan');
});

test('a measured toilet mirrors against the left wall and scales to its height', async ({ page }) => {
  await openProject(page, { ...require('../tests/room'), obstacles: [
    { type: 'toilet', name: 'WC', wall: 'left', width: 71, height: 75, fromBack: 60 }
  ] });
  const profile = page.locator('#drawing g[transform]');
  await expect(profile).toHaveAttribute('stroke', '#8bcaff');
  await expect(page.locator('#drawing .hitbox')).toHaveCount(0);
  await expect(page.locator('#preview')).toHaveAccessibleName(/WC/);
  await expect(profile).toHaveAttribute('transform', /scale\(-/);
  const bounds = await profile.boundingBox();
  expect(bounds.height / bounds.width).toBeCloseTo(75 / 71, 1);
  await page.locator('#w').fill('50');
  await page.locator('#h').fill('100');
  await page.locator('#d').fill('60');
  await expect(profile).toHaveAttribute('stroke', '#ffd47d');
  await page.locator('#d').fill('61');
  await expect(profile).toHaveAttribute('stroke', '#ff8379');
});

test('floor markers expose only known measurements on hover, focus and tap', async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true });
  await openProject(page, { ...require('../tests/room'), obstacles: [
    { name: 'Basin', wall: 'left', offset: 5, width: 40, fromBack: 50 },
    { name: 'Bin', wall: 'right', width: 30, height: 45, fromBack: 65, showHitbox: true }
  ] });
  const tip = page.getByRole('tooltip');
  const basin = page.getByRole('img', { name: /Basin/ });
  await basin.hover();
  await expect(tip).toHaveText('Basin Width · 40 cm Left wall gap · 5 cm Back wall gap · 50 cm');
  await page.locator('#w').hover();
  await expect(tip).toBeHidden();
  await basin.focus();
  await expect(tip).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();
  await page.getByRole('img', { name: /Bin/ }).tap();
  await expect(tip).toHaveText('Bin Width · 30 cm Height · 45 cm Right wall gap · 0 cm Back wall gap · 65 cm');
  await expect(page.locator('.hitbox')).toBeVisible();
  await page.close();
});

test('floor obstacles affect depth, limits and the drawing', async ({ page }) => {
  await openProject(page, { ...require('../tests/room'), obstacles: [
    { name: 'Toilet', wall: 'right', width: 71, fromBack: 60 }
  ] });
  const result = page.locator('#result');
  await expect(page.locator('#preview')).toHaveAccessibleName(/Toilet/);
  await page.locator('#w').fill('80');
  await page.locator('#h').fill('100');
  await expect(result).toContainText('14.00 cm');
  await page.locator('#d').fill('60');
  await expect(result).toContainText('EXACT FIT');
  await page.locator('#d').fill('61');
  await expect(result).toContainText('DOES NOT FIT');
  await expect(result).toContainText('Overlap');
  await expect(result.locator('strong.bad')).toHaveText('Overlap');
  await page.locator('#h').clear();
  await expect(result).not.toContainText('Max height');
  await page.locator('#h').fill('100');
  await page.locator('#w').clear();
  await expect(result).toContainText('Max width: 73.57 cm');
  await page.locator('#w').fill('73.57');
  await expect(result).toContainText('CLOSE FIT');
});

test('a fork on a project path uses its room for limits, depth and drawing', async ({ page }) => {
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('requestfailed', request => failures.push(request.url()));
  await openProject(page, { leftHeight: 210, rightHeight: 110, floorWidth: 200, depth: 60 });
  await expect(page.locator('#drawing text')).toHaveText(['210', '110', '200.00 cm']);
  await page.locator('#w').fill('80');
  await expect(page.locator('#result')).toContainText('Max height: 170.00 cm');
  await page.locator('#h').fill('170');
  await page.locator('#d').fill('61');
  await expect(page.locator('#result')).toContainText('EXACT FIT');
  await expect(page.locator('#result')).toContainText('+1.00 cm');
  await page.locator('#w').clear();
  await expect(page.locator('#result')).toContainText('Max width: 80.00 cm');
  await expect(page.locator('#drawing g rect')).toBeVisible();
  await expect(page.locator('.layout')).toHaveCSS('display', 'grid');
  expect(failures).toEqual([]);
});

test('right alignment follows the tall wall and zoom targets the left corner', async ({ page }) => {
  await openProject(page, { leftHeight: 100, rightHeight: 200, floorWidth: 200, depth: 60 });
  await expect(page.locator('#alignment')).toHaveText('RIGHT ALIGNED');
  await expect(page.locator('#drawing text')).toHaveText(['100', '200', '200.00 cm']);
  const result = page.locator('#result');
  const width = page.locator('#w');
  const height = page.locator('#h');
  await height.fill('170');
  await expect(result).toContainText('Max width: 60.00 cm');
  await width.fill('60');
  await expect(result).toContainText('EXACT FIT');
  for (const label of ['Above left corner', 'To left at top', 'Floor gap on left']) {
    await expect(result).toContainText(label);
  }
  const bounds = () => page.locator('#drawing g rect').evaluate(rect => {
    const box = rect.getBBox();
    const room = document.getElementById('space').getBBox();
    return { left: box.x, wall: room.x, difference: box.x + box.width - room.x - room.width };
  });
  const fit = await bounds();
  expect(fit.difference).toBeCloseTo(0, 3);
  await page.locator('#plus').click();
  const center = await page.locator('#preview').evaluate(svg => svg.viewBox.baseVal.x + svg.viewBox.baseVal.width / 2);
  expect(center).toBeCloseTo(fit.left, 3);
  await width.fill('210');
  await expect(result).toContainText('Too tall at left wall by');
  const overflow = await bounds();
  expect(overflow.difference).toBeCloseTo(0, 3);
  expect(overflow.left).toBeLessThan(overflow.wall);
});

test('invalid room settings explain how to fix the slope', async ({ page }) => {
  await openProject(page, { leftHeight: 200, rightHeight: 200, floorWidth: 200, depth: 60 });
  await expect(page.locator('#result')).toContainText('Use different wall heights');
  await expect(page.locator('#w')).toBeDisabled();
});

for (const width of [320, 1100]) {
  test.describe(width + 'px', () => {
    test.use({ viewport: { width, height: 800 }, hasTouch: width === 320 });
    test.beforeEach(async ({ page }) => {
      await openProject(page, require('../tests/room'));
      await page.locator('#w').fill('55,0');
      await page.locator('#h').fill('137');
    });

    test('height alone shows width capped by the floor', async ({ page }) => {
      await page.locator('#w').clear();
      for (const [height, text] of [['138','Max width: 55.00 cm'], ['70','Max width: 144.57 cm'], ['173','NO WIDTH AVAILABLE'], ['180','NO WIDTH AVAILABLE']]) {
        await page.locator('#h').fill(height);
        await expect(page.locator('#result')).toContainText(text);
      }
    });

    test('width alone shows the height limit', async ({ page }) => {
      const result = page.locator('#result');
      await page.locator('#h').clear();
      await page.locator('#w').fill('80');
      await expect(result).toContainText('Max height: 122.09 cm');
      await page.locator('#h').fill('121');
      await expect(result).toContainText('CLOSE FIT');
      await expect(result).not.toContainText('either gap');
      await page.locator('#h').clear();
      await expect(result).toContainText('Max height: 122.09 cm');
      await page.locator('#w').fill('145');
      await expect(result).toContainText('Too wide');
      await expect(result).not.toContainText('Max height');
    });

    test('displayed limits fit when entered back into the form', async ({ page }) => {
      const result = page.locator('#result');
      await page.locator('#h').clear();
      await page.locator('#w').fill('57');
      await expect(result).toContainText('Max height: 136.72 cm');
      await page.locator('#h').fill('136.72');
      await expect(result).toContainText('CLOSE FIT');
      await page.locator('#w').clear();
      await page.locator('#h').fill('136');
      await expect(result).toContainText('Max width: 58.14 cm');
      await page.locator('#w').fill('58.14');
      await expect(result).toContainText('CLOSE FIT');
    });

    test('live fit and depth', async ({ page }) => {
      const result = page.locator('#result');
      await page.locator('#d').fill('50');
      for (const text of ['CLOSE FIT', '1.57 cm', '+4.00 cm']) {
        await expect(result).toContainText(text);
      }
      for (const [height, verdict] of [['137','CLOSE FIT'], ['138','EXACT FIT'], ['139','DOES NOT FIT'], ['120','[OK] FITS']]) {
        await page.locator('#h').fill(height);
        await expect(result).toContainText(verdict);
        const amber = verdict === 'CLOSE FIT' || verdict === 'EXACT FIT';
        await expect(page.locator('#drawing g rect')).toHaveAttribute('fill', amber ? '#805419' : '#204839');
        await expect(page.locator('#closet-key')).toHaveCSS('color', amber ? 'rgb(255, 212, 125)' : 'rgb(119, 255, 171)');
      }
      await page.locator('#w').fill('-1');
      await expect(result).toContainText('Enter width');
    });

    test(width === 320 ? 'two-finger pinch' : 'mouse wheel zoom', async ({ page }) => {
      const svg = page.locator('#preview');
      await svg.evaluate(el => el.scrollIntoView({block:'center'}));
      const rect = await svg.boundingBox();
      const x = rect.x + rect.width * 0.4, y = rect.y + rect.height / 2;
      const size = () => svg.evaluate(el => el.viewBox.baseVal.width);
      if (width === 320) {
        const session = await page.context().newCDPSession(page);
        const pinch = (type, radius) => session.send('Input.dispatchTouchEvent', {
          type, touchPoints: radius ? [{x:x-radius,y,id:1},{x:x+radius,y,id:2}] : []
        });
        await pinch('touchStart', 35);
        await pinch('touchMove', 80);
        await expect.poll(size).toBeLessThan(160);
        await pinch('touchMove', 45);
        await expect.poll(size).toBeGreaterThan(200);
        await pinch('touchEnd');
      } else {
        await page.mouse.move(x, y);
        await page.mouse.wheel(0, -120);
        await expect.poll(size).toBeLessThan(320);
        const anchor = await svg.evaluate(el => el.viewBox.baseVal.x + el.viewBox.baseVal.width * 0.4);
        expect(anchor).toBeCloseTo(128, 0);
        await page.mouse.wheel(0, 180);
        await expect.poll(size).toBe(320);
      }
    });

    test('zoom, pan and reset', async ({ page }) => {
      const svg = page.locator('#preview');
      const plus = page.getByRole('button', { name: 'Zoom in' });
      const box = () => svg.evaluate(el => el.viewBox.baseVal.width);
      const original = await page.locator('#result').innerText();
      await svg.scrollIntoViewIfNeeded();
      if (width === 320) await plus.tap();
      else await plus.click();
      expect(await box()).toBe(160);
      const before = await svg.evaluate(el => el.viewBox.baseVal.x);
      const bounds = await svg.boundingBox();
      const x = bounds.x + 120, y = bounds.y + 120;
      if (width === 320) {
        const session = await page.context().newCDPSession(page);
        for (const type of ['touchStart', 'touchMove', 'touchEnd']) {
          await session.send('Input.dispatchTouchEvent', {
            type, touchPoints: type === 'touchEnd' ? [] : [{ x: type === 'touchMove' ? x+40 : x, y }]
          });
        }
      } else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x+40, y);
        await page.mouse.up();
      }
      expect(await svg.evaluate(el => el.viewBox.baseVal.x)).toBeLessThan(before);
      await plus.click();
      await plus.click();
      await expect(plus).toBeDisabled();
      await page.locator('#minus').click();
      expect(await box()).toBe(80);
      await page.locator('#fit').click();
      expect(await box()).toBe(320);
      expect(await page.locator('#result').innerText()).toBe(original);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await plus.click();
      await page.getByText('[ RESET ]').click();
      expect(await box()).toBe(320);
      await expect(page.locator('#w')).toHaveValue('');
      await expect(page.locator('#result')).toBeEmpty();
    });
  });
}
