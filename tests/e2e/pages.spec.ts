import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const PAGES = ['', 'cars/', 'cars/byd-ti7/', 'cars/mg-zs/', 'find/', 'compare/?cars=byd-ti7,jetour-t2,tank-300', 'price-check/', 'costs/', 'brands/', 'brands/jetour/', 'guide/', 'guide/warranty/', 'guide/glossary/', 'new/', 'scores/', 'credits/', '404.html'];

/** Collects everything that went wrong while a page was open. */
export function watch(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  return errors;
}

for (const path of PAGES) {
  test(`/${path} loads cleanly and fits the screen`, async ({ page }) => {
    const errors = watch(page);
    await page.goto(path, { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toHaveCount(1);
    expect(await page.title()).toMatch(/Silk Lane/);
    // walk down the page, so that the parts that load late are tested too. The page scrolls smoothly, which would never get to the end in time, so jump.
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.8) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => setTimeout(r, 120)); } });
    await expect(page.locator('astro-island[ssr]'), 'every part of the page has started').toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'sideways overflow in px').toBeLessThanOrEqual(0);
    expect(await page.locator('body').innerText()).not.toMatch(/undefined|NaN|\[object|\bnull\b|[\u00b7\u2022\u2014]/);
    expect(errors).toEqual([]);
  });
}

for (const theme of ['light', 'dark'] as const) {
  test(`accessibility in ${theme}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    const found: string[] = [];
    for (const path of PAGES) {
      await page.goto(path, { waitUntil: 'networkidle' });
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      for (const v of violations) found.push(`/${path} ${v.id}: ${v.nodes[0].target} (${v.nodes.length})`);
    }
    expect(found).toEqual([]);
  });
}

test('a late file that does not arrive costs one reload and one message, not the whole section', async ({ page }) => {
  let loads = 0;
  page.on('load', () => loads++);
  await page.route('**/_astro/SearchDialog*.js', (r) => r.fulfill({ status: 404, body: '' }));
  await page.goto('?intro=off', { waitUntil: 'networkidle' });
  const search = page.getByRole('button', { name: 'Search cars, brands and guides' }), message = page.getByRole('alert').filter({ hasText: 'did not load' });
  await search.click();
  await expect.poll(() => loads, 'the page loads again by itself').toBe(2);
  await page.waitForLoadState('networkidle');
  await search.click();
  await expect(message).toBeVisible();
  await page.waitForTimeout(1500);
  expect(loads, 'but only once').toBe(2);
  await message.getByRole('button', { name: 'Close this message' }).click();
  await expect(message).toHaveCount(0);
  await expect(search).toBeVisible();
});

test('a wrong ?intro= value is ignored', async ({ page }) => {
  const errors = watch(page);
  await page.goto('?intro=1', { waitUntil: 'networkidle' });
  await expect(page.getByRole('button', { name: 'Watch the intro to this page' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the keyboard goes back to the button that opened a window', async ({ page }) => {
  const opens = async (name: string) => {
    const button = page.getByRole('button', { name, exact: true });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(button).toBeFocused();
    return button;
  };
  await page.goto('compare/?cars=byd-seal,jetour-t2&intro=off', { waitUntil: 'networkidle' });
  await opens('Search cars, brands and guides');
  await opens('Watch the intro to this page');
  const add = await opens('Add a car');
  await page.keyboard.press('Enter');
  await page.keyboard.type('byd ti 7');
  await expect(page.getByRole('option').first()).toContainText('BYD Ti 7');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 2, name: 'BYD Ti 7' }).getByRole('link').first()).toBeFocused();
  await page.getByRole('button', { name: 'Take the BYD Ti 7 out' }).focus();
  await page.keyboard.press('Enter');
  await expect(add).toBeFocused();
  await page.goto('costs/?intro=off', { waitUntil: 'networkidle' });
  await opens('Add a car');
});

test('a car page can be read without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false }), page = await context.newPage();
  await page.goto('cars/byd-ti7/');
  await expect(page.getByRole('heading', { level: 1, name: 'BYD Ti 7' })).toBeVisible();
  await expect(page.locator('body')).toContainText('AED');
  await expect(page.getByRole('heading', { name: 'Warranty and service' })).toBeVisible();
  await expect(page.locator('body')).not.toContainText('One moment', { useInnerText: true });
  for (const path of PAGES) { await page.goto(path); await expect(page.locator('.no-js'), `/${path} says what does not work`).toContainText('JavaScript'); }
  await context.close();
});
