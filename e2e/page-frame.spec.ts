import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const FOURIER_FILE = /\/assets\/Fourier-[^/]+\.js$/;
const LOADING = 'Loading the exhibit…';
const FAILED = "This exhibit didn't load. Check your connection, then try again.";

async function expectNoAxeErrors(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations).toEqual([]);
}

test.describe('page content', () => {
  test('shows the header, intro and footer, and no other toys (criteria 2, 3, 4, 9)', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page).toHaveTitle('Math Toys');

    const header = page.getByRole('banner');
    const brand = header.getByRole('link', { name: 'Math Toys' });
    await expect(brand).toBeVisible();
    await expect(brand).toHaveCSS('text-transform', 'uppercase');
    const nav = header.getByRole('navigation', { name: 'Toys' });
    await expect(nav.getByRole('link')).toHaveCount(1);
    const fourierLink = nav.getByRole('link', { name: '01 Fourier' });
    await expect(fourierLink).toHaveAttribute('aria-current', 'true');
    await expect(fourierLink.locator('i')).toHaveCSS('background-color', 'rgb(228, 68, 42)');
    await expect(header.getByRole('button')).toHaveCount(1);

    const title = page.getByRole('heading', { level: 1 });
    await expect(title).toHaveText('Math you can poke.');
    await expect(title.locator('span')).toHaveText('poke.');
    await expect(title.locator('span')).toHaveCSS('color', 'rgb(228, 68, 42)');
    await expect(
      page.getByText(
        "Exhibits you're allowed to touch. Each one asks you to guess first, then lets you play and see why.",
        { exact: true },
      ),
    ).toBeVisible();

    const footer = page.getByRole('contentinfo');
    await expect(footer.getByText('Built by Mohannad Salem', { exact: true })).toBeVisible();
    await expect(footer.getByRole('link', { name: 'Source on GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/mohannad-salem/math-toys',
    );

    const text = (await page.locator('body').innerText()).toLowerCase();
    for (const other of ['matrix', 'taylor', 'mandelbrot', 'galton', 'coming soon']) {
      expect(text).not.toContain(other);
    }
    for (const outOfScope of ['advertisement', 'privacy', 'cookie', 'consent']) {
      expect(text).not.toContain(outOfScope);
    }
  });

  test('every control is a real control of at least 44 x 44 px (criterion 10)', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('canvas')).toBeVisible();
    const controls = page.locator('a[href], button');
    const count = await controls.count();
    expect(count).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < count; i += 1) {
      const box = await controls.nth(i).boundingBox();
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
  });

  test('uses the bundled fonts, not another site (criterion 1)', async ({ page }) => {
    const hosts = new Set<string>();
    page.on('request', (request) => hosts.add(new URL(request.url()).host));
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    expect(hosts.size).toBe(1);
    const loaded = await page.evaluate(() =>
      [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family),
    );
    expect(loaded.join(' ')).toContain('Archivo');
    expect(loaded.join(' ')).toContain('Public Sans');
  });
});

for (const [colorScheme, ring] of [
  ['light', 'rgb(43, 80, 216)'],
  ['dark', 'rgb(117, 144, 255)'],
] as const) {
  test.describe(`focus ring, ${colorScheme} theme (criterion 1)`, () => {
    test.use({ colorScheme });

    for (const width of [320, 1280]) {
      test(`is 3 px, offset 3 px, in Matrix blue, and not clipped at ${width} px`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 });
        await page.goto('/');
        const header = page.getByRole('banner');
        const controls = [
          header.getByRole('link', { name: 'Math Toys' }),
          header.getByRole('link', { name: '01 Fourier' }),
          header.getByRole('button'),
        ];
        // Wait for React to draw the header, or the first Tab lands on an empty page.
        await expect(controls[0]).toBeVisible();
        await page.keyboard.press('Tab');
        for (const control of controls) {
          await expect(control).toBeFocused();
          await expect(control).toHaveCSS('outline-width', '3px');
          await expect(control).toHaveCSS('outline-offset', '3px');
          await expect(control).toHaveCSS('outline-style', 'solid');
          await expect(control).toHaveCSS('outline-color', ring);
          await page.keyboard.press('Tab');
        }

        // The nav scrolls sideways, which clips; the ring (3 px + 3 px offset) must still fit.
        const link = await controls[1].boundingBox();
        const nav = await page.locator('.toc').boundingBox();
        expect(link && nav).toBeTruthy();
        if (link && nav) {
          expect(link.x - nav.x).toBeGreaterThanOrEqual(6);
          expect(link.y - nav.y).toBeGreaterThanOrEqual(6);
          expect(nav.x + nav.width - (link.x + link.width)).toBeGreaterThanOrEqual(6);
          expect(nav.y + nav.height - (link.y + link.height)).toBeGreaterThanOrEqual(6);
        }
      });
    }
  });
}

test.describe('theme', () => {
  test.use({ colorScheme: 'dark' });

  test('follows the device, flips with the switch, and remembers the choice (criterion 5)', async ({
    page,
  }) => {
    await page.goto('/');
    const html = page.locator('html');
    const toggle = page.getByRole('banner').getByRole('button');

    await expect(html).toHaveAttribute('data-theme', 'dark');
    await expect(toggle).toHaveText('Light');
    expect(await page.evaluate(() => localStorage.getItem('math-toys-theme'))).toBeNull();

    await toggle.click();
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(toggle).toHaveText('Dark');
    expect(await page.evaluate(() => localStorage.getItem('math-toys-theme'))).toBe('light');

    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'light');
    await expect(toggle).toHaveText('Dark');

    await toggle.click();
    await expect(html).toHaveAttribute('data-theme', 'dark');
    expect(await page.evaluate(() => localStorage.getItem('math-toys-theme'))).toBe('dark');
  });

  test('applies a saved choice before the page first draws, without any script of the app', async ({
    page,
  }) => {
    await page.addInitScript(() => localStorage.setItem('math-toys-theme', 'light'));
    // Stop the app's own JavaScript, so only the early script in index.html can set the theme.
    await page.route('**/assets/*.js', (route) => route.abort());
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(250, 250, 246)');
  });

  test('ignores a saved value that is not light or dark', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('math-toys-theme', 'purple'));
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});

test.describe('layout', () => {
  async function columns(page: Page) {
    const value = await page
      .locator('.toy-body')
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns);
    return value.split(' ').length;
  }

  test('one column below 760 px, two from 760 px (criterion 6)', async ({ page }) => {
    await page.setViewportSize({ width: 759, height: 900 });
    await page.goto('/');
    await expect(page.locator('canvas')).toBeVisible();
    expect(await columns(page)).toBe(1);
    await page.setViewportSize({ width: 760, height: 900 });
    expect(await columns(page)).toBe(2);
    await page.setViewportSize({ width: 1280, height: 900 });
    expect(await columns(page)).toBe(2);
  });

  for (const width of [320, 759, 760, 1280]) {
    test(`no sideways scrolling at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      await expect(page.locator('canvas')).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

test.describe('loading the Fourier code (criteria 7 and 8)', () => {
  test('the Fourier code is a separate file loaded after the page frame', async ({ page }) => {
    const files: string[] = [];
    page.on('request', (request) => {
      if (request.url().endsWith('.js')) files.push(new URL(request.url()).pathname);
    });
    await page.goto('/');
    await expect(page.locator('canvas')).toBeVisible();
    expect(files.some((f) => FOURIER_FILE.test(f))).toBe(true);
    expect(files.filter((f) => !FOURIER_FILE.test(f))).toHaveLength(1);
  });

  test('shows "Loading the exhibit…" and no controls while the code loads', async ({ page }) => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(FOURIER_FILE, async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto('/');

    const stage = page.locator('.stage');
    await expect(stage.getByText(LOADING, { exact: true })).toBeVisible();
    await expect(stage.getByRole('button')).toHaveCount(0);
    await expect(stage.getByRole('slider')).toHaveCount(0);
    await expect(page.getByText(FAILED)).toHaveCount(0);

    release();
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.getByText(LOADING)).toHaveCount(0);
  });

  test('shows the failed state when the file is blocked, and Try again loads it', async ({
    page,
  }) => {
    // The file fails until the visitor presses Try again. (Vite also preloads it with a link,
    // so more than one request can fail before the retry.)
    let blocked = true;
    let requestsAfterRetry = 0;
    await page.route(FOURIER_FILE, (route) => {
      if (blocked) return route.abort();
      requestsAfterRetry += 1;
      return route.continue();
    });
    await page.goto('/');

    await expect(page.getByText(FAILED, { exact: true })).toBeVisible();
    await expect(page.getByText(LOADING)).toHaveCount(0);
    const retry = page.getByRole('button', { name: 'Try again' });
    await expect(retry).toBeVisible();
    // A main button: ink fill, bg text.
    await expect(retry).toHaveCSS('background-color', 'rgb(17, 17, 17)');
    await expect(retry).toHaveCSS('color', 'rgb(250, 250, 246)');

    blocked = false;
    await retry.click();
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.getByText(FAILED)).toHaveCount(0);
    expect(requestsAfterRetry).toBeGreaterThanOrEqual(1);
  });

  test('stays on the failed state, with Try again, while the file keeps failing', async ({
    page,
  }) => {
    await page.route(FOURIER_FILE, (route) => route.abort());
    await page.goto('/');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByText(FAILED, { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`axe, ${colorScheme} theme (criterion 10)`, () => {
    test.use({ colorScheme });

    test('loaded page has zero errors', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('canvas')).toBeVisible();
      await expectNoAxeErrors(page);
    });

    test('failed state has zero errors', async ({ page }) => {
      await page.route(FOURIER_FILE, (route) => route.abort());
      await page.goto('/');
      await expect(page.getByText(FAILED)).toBeVisible();
      await expectNoAxeErrors(page);
    });
  });
}
