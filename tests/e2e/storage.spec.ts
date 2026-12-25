import { expect, test } from '@playwright/test';

/** What a browser can do to the things we keep in it. Runs before the page's own scripts. */
const TROUBLE = {
  blocked: `Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } })`,
  broken: `for (const k of ['answers', 'answered', 'weights', 'saved', 'compare', 'trims', 'quotes', 'costs', 'columns', 'road', 'quote-drafts', 'quote-kept', 'tours']) localStorage.getItem('silk:' + k) ?? localStorage.setItem('silk:' + k, '["byd')`,
  full: `Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }`,
};
for (const [name, script] of Object.entries(TROUBLE)) {
  test(`${name} storage: the finder, the list and Compare still work`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.addInitScript(script);
    await page.goto('find/?intro=off', { waitUntil: 'networkidle' });
    await page.locator('.ask-next').click();
    await expect(page.getByRole('heading', { name: /Question 2 of 8/ })).toBeVisible();
    await page.goto('cars/?intro=off', { waitUntil: 'networkidle' });
    await page.getByRole('combobox', { name: 'Kind of car' }).selectOption({ label: 'pickups' });
    await expect(page.locator('.bar output')).toHaveText(/^\d+ cars fit$/);
    for (const i of [0, 1]) await page.getByRole('button', { name: /^Compare / }).nth(i).click();
    await page.locator('.tray').getByRole('link', { name: 'Compare' }).click();
    await expect(page.locator('.cmp-cols h2, .cmp-cols h3')).not.toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('a link to a section of a car page ends at that section', async ({ page }) => {
  for (const id of ['costs', 'size', 'warranty', 'rivals']) {
    await page.goto('about:blank'); // otherwise only the end of the address changes and the page is not opened again
    await page.goto(`cars/byd-seal/?intro=off#${id}`, { waitUntil: 'networkidle' });
    await expect.poll(() => page.locator(`#${id}`).evaluate((el) => Math.round(el.getBoundingClientRect().top)), { message: id, intervals: [1500, 500, 500, 500] }).toBeGreaterThan(-4);
    await page.waitForTimeout(600);
    expect(await page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top), id).toBeLessThan(200);
  }
});

test('a link to a car that is gone says so', async ({ page }) => {
  await page.goto('price-check/?car=gone-car&quote=150000&intro=off', { waitUntil: 'networkidle' });
  await expect(page.locator('#quote')).toContainText('not on the site any more');
  expect(new URL(page.url()).searchParams.has('car')).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem('silk:quotes'))).toBeNull();
  await page.goto('costs/?cars=gone-car,byd-seal&intro=off', { waitUntil: 'networkidle' });
  await expect(page.locator('main')).toContainText('1 car in that link is not on the site any more.');
});
