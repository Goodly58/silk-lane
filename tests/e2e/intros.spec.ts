import { expect, test } from '@playwright/test';

const INTROS: Record<string, string> = { home: '', find: 'find/', cars: 'cars/', car: 'cars/byd-ti7/', compare: 'compare/', 'price-check': 'price-check/', costs: 'costs/', brands: 'brands/', guide: 'guide/', new: 'new/', scores: 'scores/' };
type Tour = { duration: number; seek: (t: number) => void };
const tour = 'window.__tour';

for (const [id, path] of Object.entries(INTROS)) {
  test(`the ${id} intro plays from start to end`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`${path}?intro=${id}`, { waitUntil: 'load' });
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.waitForFunction(`${tour} && document.querySelector('.film')`);
    const words = new Set<string>();
    for (const at of [0.1, 0.35, 0.6, 0.9]) {
      await page.evaluate((x) => { const t = (window as unknown as { __tour: Tour }).__tour; t.seek(t.duration * x); }, at);
      await page.waitForTimeout(80);
      words.add(await page.getByRole('dialog').innerText());
      const seen = await page.locator('.film *').evaluateAll((all) => {
        const film = document.querySelector('.film')!.getBoundingClientRect();
        return all.filter((e) => { const r = e.getBoundingClientRect(); return e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && r.width * r.height > 0.004 * film.width * film.height && r.right > film.left && r.left < film.right && r.bottom > film.top && r.top < film.bottom; }).length;
      });
      expect(seen, `things to look at, ${Math.round(at * 100)}% into the film`).toBeGreaterThan(3);
    }
    expect(words.size, 'the captions change').toBeGreaterThan(1);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('a first visit opens the intro once, and it can be played again', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  await page.goto('', { waitUntil: 'load' });
  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 10_000 });
  await page.keyboard.press('Escape');
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(2500);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Watch the intro to this page' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});
