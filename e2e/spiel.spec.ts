import { expect, test, type Page } from '@playwright/test';

/** Bildschirmpunkte der Teilchen, die als Ziel am meisten bringen. */
const target = (page: Page) => page.evaluate(() => {
  const { d } = (window as any).reaktor;
  const v = d.fx.view;
  let best = { x: 0, y: 0, n: 0 };
  for (const p of d.field.ps) {
    const n = d.field.ps.filter((q: any) => Math.hypot(q.x - p.x, q.y - p.y) < 80).length;
    if (n > best.n) best = { x: v.ox + p.x * v.s, y: v.oy + p.y * v.s, n };
  }
  return best;
});
const state = (page: Page) => page.evaluate(() => { const { d } = (window as any).reaktor; return { mode: d.mode, left: d.left, run: d.g.run, total: d.g.total, strom: d.g.strom, own: { ...d.g.own } }; });

test('Funken zünden, Run beenden, Knoten kaufen, Stand bleibt', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  // Startkapital, damit der Kauf nicht vom Glück abhängt.
  await page.evaluate(() => { (window as any).reaktor.d.g.strom = 100; });

  for (let left = 5; left > 0; left--) {
    // Eine Kette dauert ein paar Sekunden, ohne Grafikkarte deutlich länger.
    await expect.poll(async () => (await state(page)).mode, { timeout: 20_000 }).toBe('aim');
    expect((await state(page)).left).toBe(left);
    const t = await target(page);
    await page.mouse.move(t.x, t.y);
    await page.mouse.down();
    await page.mouse.up();
    await expect.poll(async () => (await state(page)).left).toBe(left - 1);
  }
  await expect(page.locator('#shop')).toHaveClass(/on/, { timeout: 20_000 });
  const before = await state(page);
  expect(before.run).toBe(2);
  expect(before.total).toBeGreaterThan(0);

  await page.locator('#n-druck').click();
  await expect(page.locator('#n-druck')).toContainText('Gekauft');
  expect((await state(page)).strom).toBe(before.strom - 80);
  await expect(page.locator('#n-feuer')).toHaveCount(0);

  await page.keyboard.press('Space');
  await expect.poll(async () => (await state(page)).mode).toBe('aim');

  await page.reload();
  await expect(page.locator('body.ready')).toBeVisible();
  expect(await state(page)).toMatchObject({ run: 2, own: { druck: 1 }, total: before.total });
  expect(errors).toEqual([]);
});

test('Spielstand als Text sichern und laden', async ({ page }) => {
  await page.goto('/?test');
  await expect(page.locator('body.ready')).toBeVisible();
  await page.evaluate(() => { const g = (window as any).reaktor.d.g; g.total = 700; g.strom = 300; g.run = 4; });
  await page.locator('#bMenu').click();
  const text = await page.locator('#saveText').inputValue();
  await page.locator('#bReset').click();
  await page.locator('#bReset').click();
  expect((await state(page)).total).toBe(0);
  await page.locator('#bMenu').click();
  await page.locator('#saveText').fill('Unsinn');
  await page.locator('#bImport').click();
  await expect(page.locator('#menuNote')).toContainText('kein gültiger');
  await page.locator('#saveText').fill(text);
  await page.locator('#bImport').click();
  expect(await state(page)).toMatchObject({ total: 700, strom: 300, run: 4 });
});
