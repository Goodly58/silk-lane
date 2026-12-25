import { expect, test } from '@playwright/test';

test('home: the sentence chooses cars and opens the right list', async ({ page }) => {
  await page.goto('', { waitUntil: 'networkidle' });
  await page.getByRole('combobox', { name: 'Budget' }).selectOption({ label: 'AED 100,000' });
  await page.getByRole('combobox', { name: 'Fuel' }).selectOption({ label: 'electricity only' });
  const go = page.getByRole('link', { name: /^See the \d+ cars? that fit/ });
  const n = Number((await go.innerText()).match(/\d+/)![0]);
  expect(n).toBeGreaterThan(0);
  await go.click();
  await expect(page).toHaveURL(/max=100000.*fuel=electric/);
  await expect(page.getByText(new RegExp(`^${n} cars?\\b`)).first()).toBeVisible();
});

test('cars: filter, search, save, compare and table', async ({ page }) => {
  await page.goto('cars/', { waitUntil: 'networkidle' });
  await page.getByRole('combobox', { name: 'Kind of car' }).selectOption({ label: 'pickups' });
  await expect(page).toHaveURL(/body=pickup/);
  await page.goto('cars/?q=jetour', { waitUntil: 'networkidle' });
  await expect(page.getByRole('link', { name: /Jetour/ }).first()).toBeVisible();
  await page.getByRole('button', { name: /^Save Jetour/ }).first().click();
  await expect(page.getByRole('button', { name: /^Saved Jetour/ }).first()).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /^Compare Jetour/ }).first().click();
  await page.goto('cars/?view=table', { waitUntil: 'networkidle' });
  await expect(page.getByRole('table').first()).toBeVisible();
});

test('car: another trim changes the price, another angle changes the picture', async ({ page }) => {
  await page.goto('cars/byd-ti7/', { waitUntil: 'networkidle' });
  // The best scoring trim is shown first, so choose one that is not selected yet.
  await page.locator('input[name="version"]:not(:checked)').first().check({ force: true });
  await expect(page).toHaveURL(/trim=\d/);
  await page.getByRole('button', { name: 'Side', exact: true }).click();
  await expect(page.getByRole('img', { name: 'BYD Ti 7, side' }).first()).toBeVisible();
});

test('price check: a high quote and a low quote get different answers', async ({ page }) => {
  await page.goto('price-check/', { waitUntil: 'networkidle' });
  const box = page.getByRole('textbox', { name: 'The price you were given' }), answer = page.locator('#quote').getByRole('status').first();
  await box.fill('190000'); await box.blur();
  await expect(answer).toContainText(/too high/i);
  await box.fill('130000'); await box.blur();
  await expect(answer).toContainText(/good|great/i);
});

test('find my car: eight questions lead to three cars', async ({ page }) => {
  await page.goto('find/', { waitUntil: 'networkidle' });
  for (let i = 0; i < 9; i++) {
    const next = page.getByRole('button', { name: /^(Next|Skip|See|Show).*/ }).first();
    if (await page.getByRole('heading', { name: /Question \d of 8/ }).count()) await next.click(); else break;
    await page.waitForTimeout(350);
  }
  await expect(page.getByRole('heading', { name: /Question/ })).toHaveCount(0);
  expect(await page.locator('main a[href*="/cars/"]').count()).toBeGreaterThanOrEqual(3);
});

test('light and dark: the choice is remembered', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Switch between light and dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.goto('guide/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('search finds a car, a brand and a guide', async ({ page }) => {
  await page.goto('', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Search cars, brands and guides' }).click();
  const box = page.getByRole('combobox', { name: /search/i }).or(page.getByRole('dialog').getByRole('textbox')).first();
  await box.fill('warranty');
  await expect(page.getByRole('dialog')).toContainText(/warranty/i);
  await box.fill('ti 7');
  await page.getByRole('option', { name: /BYD Ti 7/ }).first().click();
  await expect(page).toHaveURL(/cars\/byd-ti7/);
});

test('a price typed for one trim is never judged against another trim', async ({ page }) => {
  await page.goto('price-check/?car=haval-h6&trim=1', { waitUntil: 'networkidle' });
  await page.locator('.qc-price input').first().fill('96000');
  await expect(page.locator('.qc-word')).toHaveText('Too high');
  // its own page starts with the trim the price is for
  await page.goto('cars/haval-h6/', { waitUntil: 'networkidle' });
  await page.locator('#quote').scrollIntoViewIfNeeded();
  await expect(page.locator('.qc-word')).toHaveText('Too high');
  // a link to the other trim shows that trim, and says what the price was for
  await page.goto('cars/haval-h6/?trim=2', { waitUntil: 'networkidle' });
  await page.locator('#quote').scrollIntoViewIfNeeded();
  await expect(page.locator('.qc-other')).toContainText('AED 96,000 for the Medium 2WD');
  await expect(page.locator('.qc-word')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show that trim' }).click();
  await expect(page.locator('.qc-word')).toHaveText('Too high');
});

test('a fifth car for the comparison is refused in words', async ({ page }) => {
  await page.goto('cars/', { waitUntil: 'networkidle' });
  for (let i = 0; i < 5; i++) await page.locator('.card-acts').nth(i).getByRole('button', { name: /^Compar/ }).click({ force: true });
  await expect(page.locator('.tray')).toContainText('Four is the most');
  await expect(page.locator('.tray li')).toHaveCount(4);
});

test('a removed quote can be brought back, also when it was the only one', async ({ page }) => {
  await page.goto('price-check/?car=byd-seal', { waitUntil: 'networkidle' });
  await page.locator('.qc-price input').first().fill('150000');
  await page.locator('.qc-saved .acts .icon-btn').first().press('Enter');
  const back = page.getByRole('button', { name: 'Bring back' });
  await expect(back).toBeFocused();
  await back.press('Enter');
  await expect(page.locator('.qc-saved li')).toHaveCount(1);
});
