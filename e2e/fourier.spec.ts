import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function expectNoAxeErrors(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations).toEqual([]);
}

/** How many canvas pixels are not transparent: proof that the engine drew something. */
async function drawnPixels(page: Page): Promise<number> {
  return page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
    const data = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data;
    if (!data) return 0;
    let count = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 0) count += 1;
    return count;
  });
}

const EXPLANATION =
  'Every circle spins at a steady speed, and each one rides on the tip of the one before. Big, slow circles sketch the rough shape. Small, fast ones add the sharp corners. With enough circles, the last tip can trace any closed drawing, including yours.';

test.describe('Fourier exhibit: header and defaults', () => {
  test('shows the exhibit number, title, wall label and stage label (criterion 1)', async ({
    page,
  }) => {
    await page.goto('/');
    const section = page.locator('#fourier');
    const number = section.getByText('01', { exact: true });
    await expect(number).toBeVisible();
    await expect(number).toHaveCSS('color', 'rgb(228, 68, 42)');
    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Fourier epicycles');
    const label = section.locator('.toy-label');
    await expect(label).toHaveText(
      'Joseph Fourier, 1807. Circles riding on circles can draw anything, even your doodle.',
    );
    await expect(label.locator('b')).toHaveText('Joseph Fourier, 1807.');
    await expect(label).toHaveCSS('border-left-color', 'rgb(228, 68, 42)');

    const live = section.getByText('EXHIBIT 01 · LIVE', { exact: true });
    await expect(live).toBeVisible();
    const square = await live.evaluate((el) => {
      const style = getComputedStyle(el, '::before');
      return { background: style.backgroundColor, width: style.width, height: style.height };
    });
    expect(square).toEqual({ background: 'rgb(228, 68, 42)', width: '8px', height: '8px' });
  });

  test('opens on π with 4 circles, playing, and draws on the canvas (criterion 2)', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await expect(page.getByRole('slider', { name: 'Circles 4 / 256' })).toHaveAttribute('aria-valuenow', '4');
    // The rendered text is π, not the product sign Π that uppercase would draw.
    await expect(page.getByRole('button', { name: 'π' })).toHaveText('π', { useInnerText: true });
    await expect(page.getByRole('button', { name: 'Star' })).toHaveText('STAR', {
      useInnerText: true,
    });
    await expect(page.getByRole('button', { name: 'π' })).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => drawnPixels(page)).toBeGreaterThan(100);
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('starts paused and shows the whole traced curve (criterion 2)', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
      await expect(page.getByRole('slider', { name: 'Circles 4 / 256' })).toBeVisible();
      await expect.poll(() => drawnPixels(page)).toBeGreaterThan(100);
      // A paused picture does not change.
      const before = await page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL());
      await page.waitForTimeout(400);
      const after = await page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL());
      expect(after).toBe(before);
    });
  });
});

test.describe('Fourier exhibit: controls', () => {
  test('the slider runs from 1 to 256 and its label follows it (criterion 3)', async ({ page }) => {
    await page.goto('/');
    const slider = page.getByRole('slider', { name: /^Circles/ });
    await expect(slider).toHaveAttribute('aria-valuemin', '1');
    await expect(slider).toHaveAttribute('aria-valuemax', '256');
    await slider.focus();
    await page.keyboard.press('End');
    await expect(page.getByRole('slider', { name: 'Circles 256 / 256' })).toHaveAttribute('aria-valuenow', '256');
    await page.keyboard.press('Home');
    await expect(page.getByRole('slider', { name: 'Circles 1 / 256' })).toHaveAttribute('aria-valuenow', '1');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('slider', { name: 'Circles 2 / 256' })).toHaveAttribute('aria-valuenow', '2');
    await expect(slider).toHaveAttribute('aria-valuetext', '2');
  });

  for (const size of [
    { name: 'desktop', width: 1280, height: 800 },
    { name: 'phone', width: 375, height: 700 },
  ]) {
    test(`dragging the slider slowly from 1 past 10 and past 100 never goes back and never moves the input, at ${size.name} width (criteria 1, 2)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto('/');
      const slider = page.getByRole('slider', { name: /^Circles/ });
      await slider.scrollIntoViewIfNeeded();
      await slider.focus();
      await page.keyboard.press('Home');
      await expect(slider).toHaveAttribute('aria-valuenow', '1');
      const box = await slider.boundingBox();
      if (!box) throw new Error('The slider has no box');
      const y = box.y + box.height / 2;
      await page.mouse.move(box.x + 8, y);
      await page.mouse.down();
      const values: number[] = [];
      const boxes = new Set<string>();
      for (let x = box.x + 8; x <= box.x + box.width + 4; x += 1) {
        await page.mouse.move(x, y);
        const now = await slider.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return { value: Number(el.getAttribute('aria-valuenow')), box: `${r.left}|${r.width}` };
        });
        values.push(now.value);
        boxes.add(now.box);
      }
      await page.mouse.up();
      expect(Math.max(...values)).toBe(256);
      expect(values.some((v) => v > 10 && v < 100)).toBe(true);
      expect(values.some((v) => v > 100)).toBe(true);
      values.forEach((v, i) => {
        if (i > 0) expect(v, `value at step ${i}`).toBeGreaterThanOrEqual(values[i - 1]);
      });
      // Every small number is easy to hit: the first 32 circles take half the track.
      expect(values.filter((v) => v <= 32).length).toBeGreaterThan(values.length / 3);
      expect([...boxes]).toHaveLength(1);
    });
  }

  test('Play and Pause toggle the animation, by mouse and by keyboard (criteria 4, 9)', async ({
    page,
  }) => {
    await page.goto('/');
    const canvas = page.locator('canvas');
    const snapshot = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());

    const pause = page.getByRole('button', { name: 'Pause' });
    await pause.focus();
    await page.keyboard.press('Enter');
    const play = page.getByRole('button', { name: 'Play' });
    await expect(play).toBeVisible();
    // Wait for the paused frame, then check that nothing moves.
    await page.waitForTimeout(200);
    const still = await snapshot();
    await page.waitForTimeout(400);
    expect(await snapshot()).toBe(still);

    await play.click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await expect.poll(snapshot).not.toBe(still);
  });

  test('the shape chips load a shape and the current one is pressed (criterion 5)', async ({
    page,
  }) => {
    await page.goto('/');
    const pi = page.getByRole('button', { name: 'π' });
    const star = page.getByRole('button', { name: 'Star' });
    const heart = page.getByRole('button', { name: 'Heart' });
    await page.getByRole('button', { name: 'Pause' }).click();
    const snapshot = () => page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL());
    await page.waitForTimeout(200);
    const piPicture = await snapshot();

    await star.focus();
    await page.keyboard.press('Space');
    await expect(star).toHaveAttribute('aria-pressed', 'true');
    await expect(pi).toHaveAttribute('aria-pressed', 'false');
    await expect(heart).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(snapshot).not.toBe(piPicture);

    await heart.click();
    await expect(heart).toHaveAttribute('aria-pressed', 'true');
    await expect(star).toHaveAttribute('aria-pressed', 'false');
    await pi.click();
    await expect(pi).toHaveAttribute('aria-pressed', 'true');
  });

  test('pressed chips use the pressed fill and text in the light and dark themes (criterion 5)', async ({
    page,
  }) => {
    await page.goto('/');
    const pi = page.getByRole('button', { name: 'π' });
    await expect(pi).toHaveCSS('background-color', 'rgb(228, 68, 42)');
    await expect(pi).toHaveCSS('color', 'rgb(17, 17, 17)');
    await page.getByRole('banner').getByRole('button').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(pi).toHaveCSS('background-color', 'rgb(255, 106, 77)');
    await expect(pi).toHaveCSS('color', 'rgb(17, 17, 17)');
  });
});

test.describe('Fourier exhibit: notes', () => {
  test('explains what is going on (criterion 6)', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: "What's going on" })).toBeVisible();
    await expect(page.getByText(EXPLANATION, { exact: true })).toBeVisible();
  });

  test('"Go deeper" is folded and shows the equation as MathML (criterion 7)', async ({ page }) => {
    await page.goto('/');
    const deeper = page.locator('details', { hasText: 'Go deeper' });
    await expect(deeper).not.toHaveAttribute('open', '');
    await expect(deeper.locator('math')).toBeHidden();
    await deeper.locator('summary').click();
    await expect(deeper).toHaveAttribute('open', '');
    await expect(deeper.locator('math')).toBeVisible();
    await expect(deeper.locator('.katex-html')).toHaveCount(0);
    await expect(deeper).toContainText('discrete Fourier transform (DFT)');
  });

  test('"CS under the hood" is folded and shows live numbers (criterion 8)', async ({ page }) => {
    await page.goto('/');
    const drawer = page.locator('details', { hasText: 'CS under the hood' });
    await expect(drawer).not.toHaveAttribute('open', '');
    await drawer.locator('summary').click();
    await expect(drawer).toHaveAttribute('open', '');

    await expect(drawer.getByText('Frame time')).toBeVisible();
    await expect(drawer.locator('.meter__row b')).toHaveText(/^\d+\.\d ms$/);
    await expect(drawer).toContainText(/\d+ fps/);
    await expect(drawer).toContainText(/\d+\.\d% of the shape's size/);
    await expect(drawer).toContainText(/run once in \d+\.\d\d ms/);
    await expect(drawer).toContainText('4 circles: O(k)');
    await expect(drawer).toContainText('capped at 2');
    await expect(drawer).toContainText('64-bit floats');
    await expect(drawer).toContainText('paused when off screen');
    await expect(drawer.locator('.cs-why')).toHaveText(
      'Why not the faster FFT? At 256 points the plain DFT runs once in a few milliseconds, and the code stays short enough to read in one go.',
    );

    // The circle count follows the slider.
    await page.getByRole('slider', { name: /^Circles/ }).focus();
    await page.keyboard.press('End');
    await expect(drawer).toContainText('256 circles: O(k)');

    // The bar eases its width over 300 ms.
    await expect(drawer.locator('.meter__bar i')).toHaveCSS('transition-duration', '0.3s');
  });

  test('the drawer says "paused" and the bar stays inside the track when paused', async ({
    page,
  }) => {
    await page.goto('/');
    const drawer = page.locator('details', { hasText: 'CS under the hood' });
    await drawer.locator('summary').click();
    await page.getByRole('button', { name: 'Pause' }).click();
    await expect(drawer).toContainText('now paused');
    await expect(drawer.locator('.cs-why')).toHaveCSS('margin-top', '12px');
    const bar = await drawer.locator('.meter__bar i').boundingBox();
    const track = await drawer.locator('.meter__bar').boundingBox();
    expect((bar?.width ?? 0) <= (track?.width ?? 0)).toBe(true);
  });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`Fourier exhibit accessibility, ${colorScheme} theme (criterion 9)`, () => {
    test.use({ colorScheme });

    test('axe finds zero errors, with both folded sections open', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
      await expectNoAxeErrors(page);
      await page.locator('details > summary').first().click();
      await page.locator('details > summary').nth(1).click();
      await expect(page.locator('details[open]')).toHaveCount(2);
      await expectNoAxeErrors(page);
    });

    test('every control is at least 44 x 44 px and has a name; the canvas is an image', async ({
      page,
    }) => {
      await page.goto('/');
      await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
      const toy = page.locator('#fourier');
      const controls = toy.locator('button, input, summary');
      const count = await controls.count();
      expect(count).toBe(12); // 3 guess chips, Pause, the slider, 3 shape chips, Draw your own, Copy link and 2 folded-section summaries
      for (let i = 0; i < count; i += 1) {
        const box = await controls.nth(i).boundingBox();
        expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      }
      for (const name of ['Pause', 'π', 'Star', 'Heart', '1–8', '9–25', '26–256']) {
        await expect(toy.getByRole('button', { name })).toBeVisible();
      }
      await expect(toy.getByRole('slider', { name: /^Circles/ })).toBeVisible();
      await expect(toy.getByRole('img', { name: /circles/i })).toBeVisible();
    });
  });
}

test.describe('Fourier exhibit: theme and lifecycle', () => {
  test('the canvas follows the page theme', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Pause' }).click();
    await page.waitForTimeout(200);
    const trace = () =>
      page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const colours = new Set<string>();
        for (let i = 0; i < data.length; i += 4 * 97) {
          if (data[i + 3] === 255) colours.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
        }
        return [...colours];
      });
    const toggle = page.getByRole('banner').getByRole('button');
    const before = await page.locator('html').getAttribute('data-theme');
    const lightColours = await trace();
    await toggle.click();
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', before ?? '');
    await page.waitForTimeout(200);
    const darkColours = await trace();
    expect(JSON.stringify(darkColours)).not.toBe(JSON.stringify(lightColours));
  });

  test('no sideways scrolling at 320 px with both sections open', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await page.locator('details > summary').first().click();
    await page.locator('details > summary').nth(1).click();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

const DRAW_HINT = 'Draw one loop with your finger or mouse. Lift to finish.';
const TOO_SHORT_HINT = 'Too short to trace. Draw a bigger loop.';

/** Presses at the stage's centre-right and moves round a circle of `radius` px, without lifting. */
async function dragLoop(page: Page, radius: number, steps = 40): Promise<void> {
  const box = await page.locator('canvas').boundingBox();
  if (!box) throw new Error('No canvas');
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx + radius, cy);
  await page.mouse.down();
  for (let i = 1; i <= steps; i += 1) {
    const a = (i / steps) * 2 * Math.PI;
    await page.mouse.move(cx + radius * Math.cos(a), cy + radius * Math.sin(a));
  }
}

test.describe('Fourier exhibit: draw your own', () => {
  const drawButton = (page: Page) => page.getByRole('button', { name: 'Draw your own' });
  const cancelButton = (page: Page) =>
    page.getByRole('button', { name: 'Cancel drawing', pressed: true });

  test('enters drawing mode with the hint, and the stage takes the pointer (criteria 1, 2)', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(drawButton(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByText(DRAW_HINT)).toBeHidden();
    await drawButton(page).click();
    await expect(cancelButton(page)).toBeVisible();
    const hint = page.getByText(DRAW_HINT);
    await expect(hint).toBeVisible();
    // The hint sits along the bottom of the stage.
    const stage = await page.locator('.stage-box').boundingBox();
    const hintBox = await hint.boundingBox();
    expect(hintBox && stage && hintBox.y + hintBox.height > stage.y + stage.height - 20).toBe(true);
    await expect(page.locator('canvas')).toHaveCSS('touch-action', 'none');
  });

  test('a good drawing becomes the new shape and starts playing (criteria 2, 5)', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Pause' }).click();
    await drawButton(page).click();
    // In drawing mode the old shape is hidden: the stage is blank until the stroke starts.
    await expect.poll(() => drawnPixels(page)).toBe(0);
    await dragLoop(page, 100);
    await expect.poll(() => drawnPixels(page)).toBeGreaterThan(100);
    await page.mouse.up();
    await expect(page.getByText(DRAW_HINT)).toBeHidden();
    await expect(page.getByRole('button', { name: 'Draw your own' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    for (const name of ['π', 'Star', 'Heart']) {
      await expect(page.getByRole('button', { name, exact: true })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
    }
    // A chip still replaces the drawn shape.
    await page.getByRole('button', { name: 'Star' }).click();
    await expect(page.getByRole('button', { name: 'Star' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('a too-short drawing is refused and drawing mode stays on (criterion 4)', async ({
    page,
  }) => {
    await page.goto('/');
    await drawButton(page).click();
    await dragLoop(page, 100, 8);
    await page.mouse.up();
    await expect(page.getByText(TOO_SHORT_HINT)).toBeVisible();
    await expect(cancelButton(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'π' })).toHaveAttribute('aria-pressed', 'true');
    // A bigger loop on the second try is accepted.
    await dragLoop(page, 100);
    await page.mouse.up();
    await expect(page.getByText(TOO_SHORT_HINT)).toBeHidden();
    await expect(drawButton(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'π' })).toHaveAttribute('aria-pressed', 'false');
  });

  test('a loop smaller than 10% of the stage is refused (criterion 4)', async ({ page }) => {
    await page.goto('/');
    await drawButton(page).click();
    const box = await page.locator('canvas').boundingBox();
    const radius = (box?.width ?? 400) * 0.03;
    await dragLoop(page, radius, 60);
    await page.mouse.up();
    await expect(page.getByText(TOO_SHORT_HINT)).toBeVisible();
    await expect(cancelButton(page)).toBeVisible();
  });

  test('Cancel drawing leaves drawing mode and keeps the shape (criterion 3)', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Heart' }).click();
    await drawButton(page).click();
    await expect.poll(() => drawnPixels(page)).toBe(0);
    await cancelButton(page).click();
    // The previous shape comes back.
    await expect.poll(() => drawnPixels(page)).toBeGreaterThan(100);
    await expect(drawButton(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByText(DRAW_HINT)).toBeHidden();
    await expect(page.getByRole('button', { name: 'Heart' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('canvas')).not.toHaveCSS('touch-action', 'none');
  });

  test('Escape leaves drawing mode and keeps the shape (criterion 3)', async ({ page }) => {
    await page.goto('/');
    await drawButton(page).click();
    await page.keyboard.press('Escape');
    await expect.poll(() => drawnPixels(page)).toBeGreaterThan(100);
    await expect(drawButton(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByText(DRAW_HINT)).toBeHidden();
    await expect(page.getByRole('button', { name: 'π' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('the pointer leaving the stage counts as lifting (criterion 2)', async ({ page }) => {
    await page.goto('/');
    await drawButton(page).click();
    await dragLoop(page, 100);
    // Still down: now leave the stage.
    await page.mouse.move(2, 2);
    await expect(page.getByText(DRAW_HINT)).toBeHidden();
    await expect(drawButton(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'π' })).toHaveAttribute('aria-pressed', 'false');
    await page.mouse.up();
  });

  test('on a phone-sized screen the stage takes the pointer and the page stays put (criterion 2)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/');
    await drawButton(page).click();
    // The browser scrolls a pointer-driven page only where touch-action allows it: none here.
    await expect(page.locator('canvas')).toHaveCSS('touch-action', 'none');
    await page.locator('canvas').scrollIntoViewIfNeeded();
    const before = await page.evaluate(() => window.scrollY);
    await dragLoop(page, 80);
    await page.mouse.up();
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
    await expect(drawButton(page)).toBeVisible();
  });
});

test.describe('Fourier exhibit: share link (criteria 23 to 26)', () => {
  const bytesOf = (page: Page, link: string): Promise<number[]> =>
    page.evaluate((text) => {
      const b64 = text.split('#fourier=v1.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return [...atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))].map((c) => c.charCodeAt(0));
    }, link);

  const heartLink = async (page: Page): Promise<string> => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Heart' }).click();
    await page.getByRole('button', { name: 'Copy link' }).click();
    return page.evaluate(() => navigator.clipboard.readText());
  };

  test('Copy link copies the address with the shape; the label returns after 2 seconds', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/');
    await page.getByRole('button', { name: 'Heart' }).click();
    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toMatch(/#fourier=v1\.[A-Za-z0-9_-]{342}$/);
    await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible({
      timeout: 3500,
    });
  });

  test('Copy link leaves out the query string of the page address', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/?ref=abc');
    await page.getByRole('button', { name: 'Copy link' }).click();
    const link = await page.evaluate(() => navigator.clipboard.readText());
    expect(link).toBe(`${new URL(page.url()).origin}/#fourier=${link.split('#fourier=')[1]}`);
    expect(link).toMatch(/\/#fourier=v1\./);
    expect(link).not.toContain('?');
  });

  test('double-tapping Copy link keeps the label right', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/');
    await page.getByRole('button', { name: 'Copy link' }).dblclick();
    await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible({
      timeout: 3500,
    });
  });

  test('a blocked clipboard shows "Couldn\'t copy" and a selected field with the link', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: () => Promise.reject(new Error('blocked')) },
      });
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect(page.getByRole('button', { name: "Couldn't copy" })).toBeVisible();
    const field = page.getByRole('textbox', { name: 'Link to copy by hand' });
    await expect(field).toHaveValue(/#fourier=v1\./);
    const selected = await field.evaluate((el: HTMLInputElement) =>
      el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0),
    );
    expect(selected).toMatch(/#fourier=v1\./);
    await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible({
      timeout: 3500,
    });
  });

  test('opening a good link loads that shape at 4 circles, playing, scrolled to the section', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const link = await heartLink(page);
    const fresh = await context.newPage();
    await fresh.goto(link);
    await expect(fresh.getByRole('button', { name: 'Pause' })).toBeVisible();
    await expect(fresh.getByRole('slider', { name: /^Circles/ })).toHaveAttribute('aria-valuenow', '4');
    await expect(fresh.getByRole('button', { name: 'π' })).toHaveAttribute('aria-pressed', 'false');
    await expect(fresh.getByRole('button', { name: 'Heart' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    // The stage holds the heart, not π: copying again gives nearly the same bytes (rounding may move a few).
    await fresh.getByRole('button', { name: 'Copy link' }).click();
    const again = await fresh.evaluate(() => navigator.clipboard.readText());
    const [first, second] = [await bytesOf(fresh, link), await bytesOf(fresh, again)];
    expect(second).toHaveLength(256);
    second.forEach((byte, i) => expect(Math.abs(byte - first[i])).toBeLessThanOrEqual(3));
    await expect.poll(() => fresh.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await expect(fresh.locator('#fourier')).toBeInViewport();
  });

  test('pasting a link into an open page loads it without a reload, and jumps there', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const link = await heartLink(page);
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'π' })).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate((url) => {
      location.hash = new URL(url).hash;
    }, link);
    await expect(page.getByRole('button', { name: 'π' })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('slider', { name: /^Circles/ })).toHaveAttribute('aria-valuenow', '4');
    await expect(page.locator('#fourier')).toBeInViewport();
    await page.evaluate(() => {
      location.hash = '#fourier=v1.@@@';
    });
    await expect(page.getByRole('button', { name: 'π' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('a second blocked copy puts focus back on the link field', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: () => Promise.reject(new Error('blocked')) },
      });
    });
    await page.goto('/');
    const field = page.getByRole('textbox', { name: 'Link to copy by hand' });
    for (let tap = 0; tap < 2; tap += 1) {
      await page.getByRole('button', { name: /^(Copy link|Couldn't copy)$/ }).click();
      await expect(field).toBeFocused();
    }
  });

  test('a bad link opens the default π view', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    for (const hash of ['#fourier=v1.@@@', '#fourier=v2.AAAA', `#fourier=v1.${'A'.repeat(2500)}`]) {
      await page.goto(`/${hash}`);
      await page.reload();
      await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'π' })).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByRole('slider', { name: /^Circles/ })).toHaveAttribute('aria-valuenow', '4');
      expect(await drawnPixels(page)).toBeGreaterThan(0);
    }
    expect(errors).toEqual([]);
  });
});

test.describe('Fourier exhibit: the stage stays still (D-026)', () => {
  for (const width of [320, 390, 1280]) {
    test(`the stage does not move through guesses, reveals, shape changes and the hidden prompt at ${width} px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await expect(page.locator('.predict')).toBeVisible();
      await page.locator('#fourier').scrollIntoViewIfNeeded();
      const stageTop = () =>
        page
          .locator('.stage-box')
          .evaluate((el) => Math.round(el.getBoundingClientRect().top + window.scrollY));
      const promptHeight = () =>
        page.locator('.predict').evaluate((el) => el.getBoundingClientRect().height);
      const top = await stageTop();
      const height = await promptHeight();
      const same = async () => {
        expect(await stageTop()).toBe(top);
        expect(await promptHeight()).toBe(height);
      };
      const slider = page.getByRole('slider');

      for (const shape of ['π', 'Star', 'Heart']) {
        await page.getByRole('button', { name: shape, exact: true }).click();
        await same();
        for (const range of ['1–8', '9–25', '26–256']) {
          await page.getByRole('button', { name: range }).click();
          await same();
          await slider.focus();
          await page.keyboard.press('End');
          await expect(page.locator('.predict-reply').first()).toContainText('became clear');
          await same();
        }
      }

      // The own drawing hides the prompt, from everyone, and keeps its space.
      await page.getByRole('button', { name: 'Draw your own' }).click();
      await dragLoop(page, 80);
      await page.mouse.up();
      const prompt = page.locator('.predict');
      await expect(prompt).toHaveAttribute('aria-hidden', 'true');
      await expect(prompt).toBeHidden();
      await same();
      await expect(page.getByRole('button', { name: '1–8' })).toBeHidden();
      await page.getByRole('button', { name: 'Star', exact: true }).click();
      await expect(prompt).toBeVisible();
      await same();
    });
  }

  test('reduced motion switches shapes with no fade, and a fade ends on the last shape', async ({
    page,
  }) => {
    await page.goto('/');
    for (const name of ['Star', 'Heart', 'π', 'Star']) {
      await page.getByRole('button', { name, exact: true }).click();
    }
    await expect(page.getByRole('button', { name: 'Star', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.locator('.predict-q').first()).toHaveText(
      'How many circles does it take to draw a clear star?',
    );
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: 'Heart', exact: true }).click();
    await expect(page.locator('.predict-q').first()).toHaveText(
      'How many circles does it take to draw a clear heart?',
    );
  });
});
