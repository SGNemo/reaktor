import { expect, test, type Page } from '@playwright/test';
import { SKILL_NUMBERS } from '../src/data/balance';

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
  await page.evaluate(() => { (window as any).reaktor.d.g.strom = 200; });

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
  await expect(page.locator('#n-druck')).toHaveClass(/max/);
  expect((await state(page)).strom).toBe(before.strom - SKILL_NUMBERS.druck.cost);
  await expect(page.locator('#n-feuer')).toBeHidden();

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
  await page.evaluate(() => { const g = (window as any).reaktor.d.g; g.total = 700; g.quarters.altstadt = { total: 700, wonAt: 0 }; g.strom = 300; g.run = 4; });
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

test('Baum ziehen und zoomen, in den Hafen wechseln, alter Stand lädt', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Stand der Version 1 mit fertiger Altstadt.
  await page.addInitScript(() => {
    if (!localStorage.getItem('reaktor-spielstand'))
      localStorage.setItem('reaktor-spielstand', '{"v":1,"game":{"run":15,"strom":60000,"total":41000,"own":{"kerze":1,"druck":1,"s":1,"feld":1,"funke":1,"m":1},"found":["feuer"],"hist":[9000],"best":12000,"seen":{"s":1,"m":1},"current":null,"wonAt":14}}');
  });
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  await page.locator('#bTree').click();
  await expect(page.locator('#shop')).toHaveClass(/on/);
  await expect(page.locator('#n-feuer')).toBeVisible();
  await expect(page.locator('#n-loch')).toBeHidden();

  // Ziehen verschiebt, kauft aber nichts, auch wenn man auf einem Skill anfängt.
  await page.locator('#n-brock').scrollIntoViewIfNeeded();
  const at = (await page.locator('#n-brock .chip').boundingBox())!;
  await page.mouse.move(at.x + 20, at.y + 20);
  await expect(page.locator('#card')).toContainText('Schwere Brocken');
  await page.mouse.down();
  await page.mouse.move(at.x + 90, at.y + 60, { steps: 4 });
  await page.mouse.up();
  const after = (await page.locator('#n-brock .chip').boundingBox())!;
  expect(after.x - at.x).toBeGreaterThan(50);
  expect((await state(page)).own.brock).toBeUndefined();
  await page.mouse.wheel(0, -300);
  await expect.poll(async () => (await page.locator('#n-brock .chip').boundingBox())!.width).toBeGreaterThan(after.width);

  await page.locator('#treeAll').click();
  await page.locator('#q-hafen').click();
  await expect.poll(async () => (await state(page)).mode).toBe('aim');
  const field = await page.evaluate(() => { const { d } = (window as any).reaktor; return { q: d.field.quarter, zones: d.field.zones.length, eel: d.field.ps.some((p: any) => p.kind === 'aal') }; });
  expect(field).toEqual({ q: 'hafen', zones: 2, eel: true });

  const t = await target(page);
  await page.mouse.move(t.x, t.y);
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(async () => (await state(page)).left, { timeout: 20_000 }).toBe(5);
  // Spielzeit von Hand weiterdrehen: Ohne Grafikkarte dauert die Kette sonst je nach Rechner beliebig lang.
  await page.evaluate(() => (window as any).reaktor.step(15));
  await expect.poll(async () => (await page.evaluate(() => (window as any).reaktor.d.g.quarters.hafen?.total ?? 0)), { timeout: 20_000 }).toBeGreaterThan(0);
  await page.reload();
  await expect(page.locator('body.ready')).toBeVisible();
  expect(await page.evaluate(() => (window as any).reaktor.d.g.quarter)).toBe('hafen');
  expect(errors).toEqual([]);
});

test('Fertiges Viertel: Der große Knopf führt ins neue, die Liste kauft', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  await page.evaluate(() => {
    const { d } = (window as any).reaktor;
    Object.assign(d.g, { strom: 3000, run: 40, hist: [900, 1200], quarters: { altstadt: { total: 1e12, wonAt: 1 } } });
    d.start();
    d.openShop();
  });
  // Ab drei kaufbaren Skills ist die Liste von selbst offen.
  await expect(page.locator('#treeList')).toBeVisible();
  await page.locator('#l-druck').click();
  expect((await state(page)).own.druck).toBe(1);
  await page.locator('#treeFind').click();
  await expect(page.locator('#treeList')).toBeHidden();

  await expect(page.locator('#go')).toHaveText('Weiter: Hafen');
  await page.locator('#go').click();
  await expect.poll(async () => (await state(page)).mode).toBe('aim');
  expect(await page.evaluate(() => (window as any).reaktor.d.g.quarter)).toBe('hafen');
  // Wer zum Farmen zurückgeht, wird nicht mehr weggeschickt.
  await page.locator('#bTree').click();
  await page.locator('#q-altstadt').click();
  await page.locator('#bTree').click();
  await expect(page.locator('#go')).toHaveText('Nächster Run');
  expect(errors).toEqual([]);
});

test('Schaltkasten: umstecken und Arten mischen', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (!localStorage.getItem('reaktor-spielstand'))
      localStorage.setItem('reaktor-spielstand', '{"v":1,"game":{"run":15,"strom":60000,"total":41000,"own":{"druck":1,"s":1,"m":1,"salz":1,"kasten":1,"nach":1,"domino":1},"found":[],"hist":[9000],"best":12000,"seen":{"s":1,"m":1},"current":null,"wonAt":14}}');
  });
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  await page.locator('#bTree').click();
  await page.locator('#tabBox').click();
  await expect(page.locator('#tree')).toBeHidden();
  const game = () => page.evaluate(() => { const { g } = (window as any).reaktor.d; return { plugged: g.plugged, mix: g.mix }; });

  await page.locator('#plug-nach').click();
  await page.locator('#plug-domino').click();
  expect((await game()).plugged).toEqual(['domino']);
  await page.locator('#socket-0').click();
  expect((await game()).plugged).toEqual([]);
  await page.locator('#plug-nach').click();

  await page.locator('#mix-m').click();
  expect((await game()).mix).toEqual(['b', 's']);
  await page.locator('#go').click();
  await expect.poll(async () => page.evaluate(() => { const { d } = (window as any).reaktor; return d.mode === 'aim' && d.st.relight > 0 && !d.field.ps.some((p: any) => p.kind === 'm'); })).toBe(true);

  await page.locator('#bTree').click();
  await page.locator('#tabBox').click();
  await page.locator('#mixAuto').click();
  expect((await game()).mix).toEqual([]);
  await page.reload();
  await expect(page.locator('body.ready')).toBeVisible();
  expect((await game()).plugged).toEqual(['nach']);
  expect(errors).toEqual([]);
});

test('Ton läuft nach dem ersten Klick, Lautstärken bleiben gespeichert', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  const sound = () => page.evaluate(() => (window as any).reaktor.sound());
  expect((await sound()).state).toBe('aus');
  const t = await target(page);
  await page.mouse.move(t.x, t.y);
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(async () => (await sound()).state).toBe('running');
  await expect.poll(async () => (await sound()).peak, { timeout: 20_000 }).toBeGreaterThan(5);

  await page.locator('#bMenu').click();
  await page.locator('#volMusic').fill('25');
  await page.locator('#volEffects').fill('0');
  await expect(page.locator('#volMusicValue')).toHaveText('25 %');
  await expect(page.locator('#volEffectsValue')).toHaveText('aus');
  await page.locator('#bSound').click();
  await expect.poll(async () => (await sound()).state).toBe('suspended');
  await page.reload();
  await expect(page.locator('body.ready')).toBeVisible();
  await expect(page.locator('#bSound')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#volMusic')).toHaveValue('25');
  await expect(page.locator('#volEffects')).toHaveValue('0');
  expect(errors).toEqual([]);
});

test('Die ganze Stadt leuchtet: Ende, weiterspielen, noch einmal ansehen', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?seed=2&test');
  await expect(page.locator('body.ready')).toBeVisible();
  // Alle Viertel fertig, nur das Ende hat noch niemand gesehen.
  await page.evaluate(() => {
    const { d } = (window as any).reaktor;
    for (const id of ['altstadt', 'hafen', 'bahnhof', 'fabrik', 'rummel', 'hochhaus', 'reaktor']) d.g.quarters[id] = { total: 8e15, wonAt: 3 };
    Object.assign(d.g, { quarter: 'reaktor', run: 900 });
    d.start();
  });
  await expect(page.locator('#ending')).toHaveClass(/on/);
  await expect(page.locator('#endingMap span')).toHaveCount(7);
  await page.keyboard.press('Space');
  await expect(page.locator('#endingGo')).toBeVisible();
  await expect(page.locator('#endingFacts')).toContainText('900');
  await page.locator('#endingGo').click();
  await expect(page.locator('#ending')).toBeHidden();
  expect((await state(page)).mode).toBe('aim');
  await page.reload();
  await expect(page.locator('body.ready')).toBeVisible();
  await expect(page.locator('#ending')).toBeHidden();
  await page.locator('#bMenu').click();
  await page.locator('#bEnding').click();
  await expect(page.locator('#ending')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Großer Monitor: alles größer, der Zeiger trifft trotzdem, der Name zerspringt', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1300 });
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  await expect(page.locator('#logo')).toBeVisible();
  expect((await page.locator('#bMenu').boundingBox())!.height).toBeGreaterThan(80);
  const t = await target(page);
  await page.mouse.move(t.x * 2, t.y * 2);
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(async () => (await state(page)).left).toBe(4);
  await expect(page.locator('#logo')).toBeHidden();
});
