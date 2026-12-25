import { expect, test } from '@playwright/test';

// Both tests hold back every script file until the choice is made, as a slow phone does.
test('a price typed before the page has woken up is kept', async ({ page }) => {
  let go = () => {};
  const wait = new Promise<void>((r) => { go = r; });
  await page.route('**/_astro/*.js', async (r) => { await wait; await r.continue(); });
  await page.goto('price-check/?intro=off', { waitUntil: 'commit' });
  const price = page.locator('#quote .money input').first();
  await price.fill('140000');
  await expect(page.locator('astro-island[ssr]').first()).toBeAttached();
  go();
  await expect(page.locator('.qc-word')).toBeVisible();
  await expect(price).toHaveValue('140,000');
});

test('a filter chosen before the page has woken up is kept', async ({ page }) => {
  let go = () => {};
  const wait = new Promise<void>((r) => { go = r; });
  await page.route('**/_astro/*.js', async (r) => { await wait; await r.continue(); });
  await page.goto('cars/?intro=off', { waitUntil: 'commit' });
  const price = page.locator('header select').nth(1);
  await price.selectOption({ index: 2 });
  const chosen = await price.inputValue();
  go();
  await expect(page).toHaveURL(/max=/);
  await expect(price).toHaveValue(chosen);
});
