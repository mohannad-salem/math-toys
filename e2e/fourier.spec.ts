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
    await expect(page.getByRole('slider', { name: 'Circles 4 / 256' })).toHaveValue('4');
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
    await expect(slider).toHaveAttribute('min', '1');
    await expect(slider).toHaveAttribute('max', '256');
    await slider.focus();
    await page.keyboard.press('End');
    await expect(page.getByRole('slider', { name: 'Circles 256 / 256' })).toHaveValue('256');
    await page.keyboard.press('Home');
    await expect(page.getByRole('slider', { name: 'Circles 1 / 256' })).toHaveValue('1');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('slider', { name: 'Circles 2 / 256' })).toHaveValue('2');
  });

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
      'Why not the faster FFT? At 256 points the plain DFT runs once in under a millisecond, and the code stays short enough to read in one go.',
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
      expect(count).toBe(7); // Pause, the slider, 3 chips and 2 folded-section summaries
      for (let i = 0; i < count; i += 1) {
        const box = await controls.nth(i).boundingBox();
        expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
        expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      }
      for (const name of ['Pause', 'π', 'Star', 'Heart']) {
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
