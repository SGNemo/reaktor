import { expect, test, type Page } from '@playwright/test';
import { COMBOS, type ComboId } from '../src/content';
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
/** Die Ankunft im neuen Viertel von Hand weiterdrehen: Ohne Grafikkarte dauert sie sonst je nach Rechner beliebig lang. */
const arrive = async (page: Page) => {
  await expect.poll(async () => (await state(page)).mode).toBe('arrive');
  await page.evaluate(() => (window as any).reaktor.step(3));
};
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
  const text = await page.evaluate(() => (window as any).reaktor.exportText());
  await page.locator('#bReset').click();
  await page.locator('#bReset').click();
  expect((await state(page)).total).toBe(0);
  await page.locator('#bMenu').click();
  // Das Feld zum Einfügen kommt erst beim ersten Druck auf den Knopf.
  await expect(page.locator('#saveText')).toBeHidden();
  await page.locator('#bImport').click();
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
  await arrive(page);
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
  await arrive(page);
  await expect.poll(async () => (await state(page)).mode).toBe('aim');
  expect(await page.evaluate(() => (window as any).reaktor.d.g.quarter)).toBe('hafen');
  // Wer zum Farmen zurückgeht, wird nicht mehr weggeschickt.
  await page.locator('#bTree').click();
  await page.locator('#q-altstadt').click();
  await expect(page.locator('#shop')).not.toHaveClass(/on/);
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
  await arrive(page);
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
  await arrive(page);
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

test('Klick zündet genau das Angezeigte, der Baum wartet auf ein neues Haus, Ankunft nur beim ersten Mal', async ({ page }) => {
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  // Alles in einem Aufruf, damit kein echtes Bild dazwischenkommt.
  const shots = await page.evaluate(() => {
    const { d } = (window as any).reaktor;
    const out: { same: boolean; sure: boolean }[] = [];
    for (let i = 0; i < 4; i++) {
      for (let k = 0; k < 9000 && d.mode !== 'aim'; k++) d.update(1 / 60);
      const v = d.fx.view;
      const q = d.field.ps[i * 3];
      d.move(v.ox + q.x * v.s, v.oy + q.y * v.s);
      // Nur ein Bild, dann zittert die Hand beim Klicken.
      d.draw();
      const { x, y, chain } = d.aim;
      d.move(v.ox + q.x * v.s + 6, v.oy + q.y * v.s);
      d.press();
      const from = d.replay.chain.popped[0].from;
      out.push({ same: from.x === x && from.y === y, sure: d.replay.chain.strom >= chain.sure });
    }
    return out;
  });
  expect(shots).toEqual(Array(4).fill({ same: true, sure: true }));

  const house = await page.evaluate(() => {
    const { d } = (window as any).reaktor;
    for (let k = 0; k < 9000 && d.mode !== 'aim'; k++) d.update(1 / 60);
    // Der letzte Funke bringt ein Haus ans Netz, und kaufen kann man auch etwas.
    d.g.strom = 1e6;
    d.left = 1;
    const v = d.fx.view;
    const q = d.field.ps[0];
    d.move(v.ox + q.x * v.s, v.oy + q.y * v.s);
    d.press();
    for (let k = 0; k < 9000 && d.mode === 'chain'; k++) d.update(1 / 60);
    d.cityTo = Math.floor(d.city) + 1.02;
    let seen = 0;
    for (let k = 0; k < 900 && d.mode === 'flow'; k++) { d.update(1 / 60); if (d.fest.t < 5 && d.mode === 'flow') seen = d.fest.t; }
    return { mode: d.mode, seen };
  });
  expect(house.mode).toBe('shop');
  expect(house.seen).toBeGreaterThan(1.2);

  const modes = await page.evaluate(() => {
    const { d } = (window as any).reaktor;
    d.g.quarter = 'hafen';
    d.start();
    const first = [d.mode, d.arrival.first];
    for (let k = 0; k < 30; k++) d.update(1 / 60);
    d.press();
    d.update(1 / 60);
    const skipped = d.mode;
    d.start();
    return { first, skipped, again: d.mode };
  });
  expect(modes).toEqual({ first: ['arrive', true], skipped: 'aim', again: 'aim' });
});

test('Dreimal vorgespult: Der Rest vom Run läuft von selbst schneller, das Schild schaltet es aus', async ({ page }) => {
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  const seen = await page.evaluate(() => {
    const { d, hold } = (window as any).reaktor;
    hold(true);
    // Ein frisches Spiel hat nur kurze Ketten, hier sollen sie als lang zählen.
    Object.defineProperty(d, 'long', { get: () => true });
    const fast: boolean[] = [];
    for (let i = 0; i < 4; i++) {
      const v = d.fx.view;
      const q = d.field.ps[0];
      d.move(v.ox + q.x * v.s, v.oy + q.y * v.s);
      d.press();
      fast.push(d.fast);
      d.chainTime = Math.max(d.chainTime, 0.31);
      d.press();
      for (let k = 0; k < 3000 && d.mode === 'chain'; k++) d.update(1 / 60);
    }
    return fast;
  });
  expect(seen).toEqual([false, false, false, true]);
  await page.locator('#rush').click();
  await expect(page.locator('#rush')).toBeHidden();
});

test('Großer Monitor: alles größer, der Zeiger trifft trotzdem', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 1210 });
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  expect((await page.locator('#bMenu').boundingBox())!.height).toBeGreaterThan(80);
  const t = await target(page);
  await page.mouse.move(t.x * 2, t.y * 2);
  await page.mouse.down();
  await page.mouse.up();
  await expect.poll(async () => (await state(page)).left).toBe(4);
});

test('Startbildschirm: Beim ersten Mal fällt der Strom aus, dann kommt der Name. Der Knopf startet den Run', async ({ page }) => {
  await page.goto('/?seed=7&test&title');
  await expect(page.locator('body.ready')).toBeVisible();
  const mode = () => page.evaluate(() => (window as any).reaktor.d.mode);
  expect(await mode()).toBe('title');
  await expect(page.locator('#logo canvas')).toHaveCount(0);
  // Der erste Klick überspringt nur den Ausfall, er startet noch nichts.
  await page.mouse.click(600, 300);
  await expect(page.locator('#logo canvas')).toHaveCount(9);
  expect(await mode()).toBe('title');
  await expect(page.locator('#titleGo')).toHaveText('Spiel starten');
  await expect(page.locator('#bTree')).toHaveCSS('opacity', '0');
  await page.locator('#titleGo').click();
  await expect.poll(mode).toBe('aim');
  await expect(page.locator('#title')).toBeHidden();
  await expect(page.locator('#tip')).toContainText('So geht es');
  // Wer schon gespielt hat, sieht seinen Stand und kommt mit der Leertaste weiter.
  await page.evaluate(() => { const { d } = (window as any).reaktor; d.g.total = 700; d.g.run = 4; window.dispatchEvent(new Event('pagehide')); });
  await page.reload();
  await expect(page.locator('#titleGo')).toHaveText('Weiterspielen');
  await expect(page.locator('#titleInfo')).toContainText('Altstadt');
  await expect(page.locator('#flashes')).toBeHidden();
  await expect(page.locator('#logo canvas')).toHaveCount(9);
  await page.keyboard.press(' ');
  await expect.poll(mode).toBe('aim');
  expect(await state(page)).toMatchObject({ total: 700, run: 4, left: 5 });
});

test('Nach einem Kauf zeigt das Zielen im nächsten Run, was er bringt, danach nicht mehr', async ({ page }) => {
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  const more = () => page.evaluate(() => {
    const { reaktor } = window as any;
    const { d } = reaktor;
    const q = d.field.ps.find((p: any) => p.kind === 'n');
    d.move(d.fx.X(q.x), d.fx.Y(q.y));
    reaktor.step(1);
    return [d.boost.more, !!d.old];
  });
  expect(await more()).toEqual([0, false]);
  await page.evaluate(() => { const { d } = (window as any).reaktor; d.g.strom = 1e6; d.g.total = 1e6; d.g.current = undefined; d.left = 0; d.openShop(); d.buySkill('wert1'); d.closeShop(); });
  const [share, on] = await more() as [number, boolean];
  expect(on).toBe(true);
  expect(share).toBeGreaterThan(0.05);
  await page.evaluate(() => { const { d } = (window as any).reaktor; d.g.current = undefined; d.left = 0; d.openShop(); d.closeShop(); });
  expect((await more())[1]).toBe(false);
});

test('Doppelklick am Run-Ende zündet und kauft nichts, danach zählt der Klick wieder', async ({ page }) => {
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  const r = await page.evaluate(async () => {
    const w = window as any;
    w.reaktor.hold(true);
    const { d } = w.reaktor;
    const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
    // Letzter Funke, Kette durch, dann das Ende mit einem Klick überspringen.
    const end = async (strom: number) => {
      d.start();
      d.g.strom = strom;
      d.left = 1;
      const q = d.field.ps[0];
      d.move(d.fx.X(q.x), d.fx.Y(q.y));
      await wait(450);
      d.press();
      for (let i = 0; i < 4000 && d.mode !== 'flow'; i++) d.update(1 / 60);
      for (let i = 0; i < 20; i++) d.update(1 / 60);
      const from = d.mode;
      d.press();
      for (let i = 0; i < 60 && d.mode === 'flow'; i++) d.update(1 / 60);
      return from;
    };
    const flow = [await end(-1e9)];
    d.press();
    const run = [d.mode, d.left === d.st.sparks];
    await wait(450);
    d.press();
    const later = d.mode;
    for (let i = 0; i < 4000 && d.mode !== 'aim'; i++) d.update(1 / 60);
    flow.push(await end(1e6));
    const bought = () => Object.keys(d.g.own).length;
    const click = () => document.querySelector<HTMLElement>('#n-kerze')!.click();
    click();
    const shop = [d.mode, bought()];
    await wait(450);
    click();
    return { flow, run, later, shop, after: bought() };
  });
  expect(r).toEqual({ flow: ['flow', 'flow'], run: ['aim', true], later: 'chain', shop: ['shop', 0], after: 1 });
});

test('Geladener Stand: Der Startbildschirm verschwindet', async ({ page }) => {
  await page.goto('/?seed=7&test&title');
  await expect(page.locator('#title')).toBeVisible();
  await page.evaluate(() => { const { reaktor } = window as any; reaktor.d.g.total = 500; reaktor.d.g.run = 4; reaktor.load(reaktor.exportText()); });
  await expect(page.locator('#title')).toBeHidden();
});

test('Doppelklick in der Kaufliste kauft nie zwei verschiedene Skills', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  await page.evaluate(() => {
    const { d } = (window as any).reaktor;
    Object.assign(d.g, { strom: 1e9, run: 40, hist: [900, 1200], quarters: { altstadt: { total: 1e12, wonAt: 1 } } });
    d.start();
    d.openShop();
  });
  const rows = () => page.locator('#treeList .offer').evaluateAll((a) => a.map((e) => e.id));
  await expect(page.locator('#treeList')).toBeVisible();
  // Erst messen, wenn das Fenster ganz oben angekommen ist.
  await expect.poll(async () => (await page.locator('#shop').boundingBox())!.y).toBe(0);
  // Einmalig kaufbar: Nach dem ersten Klick ist die Zeile fertig, der zweite darf nichts mehr tun.
  const id = await page.evaluate(() => [...document.querySelectorAll('#treeList .offer.can')].find((e) => !/\d\/\d/.test(e.textContent!))!.id);
  const before = await rows();
  const own = (await state(page)).own;
  // Echte Maus statt locator.dblclick(): Der sucht die Zeile nach dem ersten Klick neu und zieht die Maus dabei manchmal aus der Liste.
  const box = (await page.locator('#' + id).boundingBox())!;
  await page.mouse.move(box.x + 90, box.y + box.height / 2);
  await page.mouse.dblclick(box.x + 90, box.y + box.height / 2);
  const now = (await state(page)).own;
  expect(Object.keys(now).filter((k) => now[k] !== (own[k] ?? 0))).toEqual([id.slice(2)]);
  // Solange die Maus auf der Liste steht, bleibt alles an seinem Platz. Neues kommt unten dazu.
  await expect(page.locator('#' + id)).toContainText('gekauft');
  expect((await rows()).slice(0, before.indexOf(id) + 1)).toEqual(before.slice(0, before.indexOf(id) + 1));
  await page.mouse.move(300, 400);
  await expect(page.locator('#' + id)).toHaveCount(0);
});

test('Rückkehr nach einer Pause: Fenster mit Ertrag, der Knopf zeigt Kaufbares, das Merkheft nur Entdecktes', async ({ page }) => {
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  await page.evaluate(() => {
    const { d, hold } = (window as any).reaktor;
    hold(true);
    Object.assign(d.g, { strom: 3000, total: 1e6, run: 40, hist: [900, 1200], found: ['feuer'], quarters: { altstadt: { total: 1e12, wonAt: 1 } }, idleAt: Date.now() - 3 * 3600e3 });
    // Beim Verlassen der Seite wird gespeichert.
  });
  await page.reload();
  await expect(page.locator('body.ready')).toBeVisible();
  await expect(page.locator('#welcome')).toContainText('Du warst 3 Std. weg.');
  await expect(page.locator('#welcomeGain')).toHaveText(/^\+[1-9]/);
  await page.locator('#welcomeGo').click();
  await expect(page.locator('#welcome')).toBeHidden();
  await expect(page.locator('#canBuy')).toHaveText(/^[1-9]/);
  await page.locator('#bTree').click();
  await expect(page.locator('#canBuy')).toBeHidden();
  await page.locator('#tabBook').click();
  const book = await page.locator('#book').innerText();
  for (const c of Object.keys(COMBOS) as ComboId[]) expect(book.includes(COMBOS[c].name)).toBe(c === 'feuer');
});

test('Rückkehr mitten in der Kette oder im Menü: Das Fenster wartet, bis Ruhe ist', async ({ page }) => {
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  // Drei Stunden im Hintergrund, ohne wirklich zu warten.
  await page.evaluate(() => {
    const { d, hold } = (window as any).reaktor;
    hold(true);
    Object.assign(d.g, { total: 1e6, run: 40, quarters: { altstadt: { total: 1e12, wonAt: 1 } } });
    const now = Date.now;
    let off = 0;
    let hid = false;
    Date.now = () => now.call(Date) + off;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hid });
    (window as any).pause = () => {
      hid = true; document.dispatchEvent(new Event('visibilitychange'));
      off += 3 * 3600e3;
      hid = false; document.dispatchEvent(new Event('visibilitychange'));
    };
  });
  const box = page.locator('#welcome');
  const t = await target(page);
  await page.evaluate((at) => { const { d } = (window as any).reaktor; d.move(at.x, at.y); d.press(); (window as any).pause(); }, t);
  expect((await state(page)).mode).toBe('chain');
  await expect(box).toBeHidden();
  await page.evaluate(() => { const r = (window as any).reaktor; for (let i = 0; i < 60 && r.d.mode === 'chain'; i++) r.step(1); r.hold(false); });
  await expect(box).toContainText('Du warst 3 Std. weg.');
  await expect(page.locator('#welcomeGain')).toHaveText(/^\+[1-9]/);
  await page.locator('#welcomeGo').click();

  await page.locator('#bMenu').click();
  await page.evaluate(() => (window as any).pause());
  await expect(box).toBeHidden();
  await page.locator('#menuClose').click();
  await expect(box).toBeVisible();
});

test('Kaufen bewegt den Baum nicht, weder am Skill noch in der Liste', async ({ page }) => {
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  await page.evaluate(() => { const { d, hold } = (window as any).reaktor; hold(true); Object.assign(d.g, { strom: 20000, total: 700, run: 6, quarters: { altstadt: { total: 700, wonAt: 0 } } }); d.openShop(); });
  await expect(page.locator('#treeList .offer.can').first()).toBeVisible();
  // Von weit weg, da flog die Kamera früher beim Klick heran.
  for (let i = 0; i < 4; i++) await page.locator('#treeOut').click();
  const own = () => page.evaluate(() => Object.values((window as any).reaktor.d.g.own as Record<string, number>).reduce((a, b) => a + b, 0));
  const hub = async () => { const b = (await page.locator('.hub').boundingBox())!; return [Math.round(b.x), Math.round(b.y), Math.round(b.width)]; };
  const at = await hub();
  for (const what of ['.nd.can .chip', '#treeList .offer.can']) for (let i = 0; i < 3; i++) {
    const before = await own();
    await page.locator(what).first().click();
    expect(await own()).toBeGreaterThan(before);
    await page.waitForTimeout(500);
    expect(await hub()).toEqual(at);
  }
  // Danach reicht der Strom für fast nichts mehr. Die Liste bleibt trotzdem offen, bis der Baum das nächste Mal aufgeht.
  await page.evaluate(() => { const row = document.querySelector('#treeList .offer.can em')!; (window as any).reaktor.d.g.strom = Number(row.textContent!.replace(/\D/g, '')); });
  await page.locator('#treeList .offer.can').first().click();
  await page.waitForTimeout(500);
  await expect(page.locator('#treeList .offer.can')).toHaveCount(0);
  await expect(page.locator('#treeList')).toBeVisible();
  expect(await hub()).toEqual(at);
  // Von Hand zugeklappt steht der Baum auch still.
  await page.locator('#treeFind').click();
  await expect(page.locator('#treeList')).toBeHidden();
  expect(await hub()).toEqual(at);
});

test('Ton hält an, sobald ein anderes Fenster vorne ist, und kommt mit dem Spiel zurück', async ({ page }) => {
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  const sound = () => page.evaluate(() => (window as any).reaktor.sound().state);
  await page.locator('#bMenu').click();
  await expect.poll(sound).toBe('running');
  // Wechsel zu einem anderen Programm: Das Fenster bleibt sichtbar, hat aber den Fokus nicht mehr.
  await page.evaluate(() => { document.hasFocus = () => false; dispatchEvent(new Event('blur')); });
  await expect.poll(sound).toBe('suspended');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.waitForTimeout(300);
  expect(await sound()).toBe('suspended');
  await page.evaluate(() => { document.hasFocus = () => true; dispatchEvent(new Event('focus')); });
  await expect.poll(sound).toBe('running');
});

test('Große Schrift vergrößert alles, passt ins Fenster und bleibt gemerkt', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  const height = async (id: string) => (await page.locator(id).boundingBox())!.height;
  const before = await height('#bMenu');
  await page.locator('#bMenu').click();
  await page.locator('#large').click();
  await expect.poll(() => height('#bMenu')).toBeCloseTo(before * 1.25, 0);
  expect(await page.evaluate(() => { const m = document.getElementById('menu')!; return m.scrollHeight - m.clientHeight; })).toBeLessThanOrEqual(0);
  await page.reload();
  await expect(page.locator('body.ready')).toBeVisible();
  expect(await height('#bMenu')).toBeCloseTo(before * 1.25, 0);
  // Zielen trifft auch vergrößert die richtige Stelle.
  await page.mouse.move(500, 400);
  expect(await page.evaluate(() => { const { x, y } = (window as any).reaktor.d.pointer; return [Math.round(x), Math.round(y)]; })).toEqual([400, 320]);
});

test.describe('Englischer Browser', () => {
  test.use({ locale: 'en-GB' });
  test('startet auf Englisch, der Umschalter im Menü wechselt und behält den Stand', async ({ page }) => {
    await page.goto('/?seed=7&test');
    await expect(page.locator('body.ready')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#bTree')).toContainText('Skills');
    await expect(page.locator('#tip')).toContainText('How to play');
    await page.evaluate(() => { const g = (window as any).reaktor.d.g; g.total = 700; g.quarters.altstadt = { total: 700, wonAt: 0 }; g.strom = 300; g.run = 4; });
    await page.locator('#bMenu').click();
    await page.locator('#lang-de').click();
    // Die Seite lädt neu, und das Menü ist wieder offen.
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await expect(page.locator('#menu h2')).toHaveText('Menü');
    await expect(page.locator('#menu')).toBeVisible();
    await expect(page.locator('#lang-de')).toHaveAttribute('aria-pressed', 'true');
    expect(await state(page)).toMatchObject({ total: 700, strom: 300, run: 4 });
    // Die Wahl gilt auch beim nächsten Mal, egal was der Browser spricht.
    await page.reload();
    await expect(page.locator('#bTree')).toContainText('Baum');
    await expect(page.locator('#menu')).toBeHidden();
  });
});

test('Der Hinweis unten links gibt den Blick frei, wenn man dort zielt', async ({ page }) => {
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  const tip = page.locator('#tip');
  await expect(tip).toHaveClass(/on/);
  const box = (await tip.boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 20);
  await expect(tip).toHaveClass(/near/);
  await page.mouse.move(900, 200);
  await expect(tip).not.toHaveClass(/near/);
});

test('Fenster ziehen: Die Stadt füllt danach wieder das ganze Bild', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  await page.evaluate(() => (window as any).reaktor.step(0.2));
  await page.setViewportSize({ width: 1600, height: 900 });
  await expect.poll(() => page.evaluate(() => { const { p } = (window as any).reaktor.d; return p.w; })).toBe(1600);
  // Echte Bildpunkte am rechten Rand, alles beleuchtet: Behält Pixi die alte Größe, ist dort nur die leere Hintergrundfarbe.
  const colors = await page.evaluate(() => {
    const { d } = (window as any).reaktor;
    d.field.ps.length = 0;
    d.city = d.cityTo = 12;
    d.reach = d.houses.map(() => 1);
    for (let i = 0; i < 4; i++) d.draw();
    const c = document.createElement('canvas');
    [c.width, c.height] = [150, 400];
    const g = c.getContext('2d')!;
    const from = document.querySelector<HTMLCanvasElement>('#stage canvas')!;
    const k = from.width / 1600;
    g.drawImage(from, 1430 * k, 300 * k, 150 * k, 400 * k, 0, 0, 150, 400);
    const { data } = g.getImageData(0, 0, 150, 400);
    const seen = new Set<string>();
    for (let i = 0; i < data.length; i += 4) seen.add([data[i]! >> 3, data[i + 1]! >> 3, data[i + 2]! >> 3].join());
    return seen.size;
  });
  expect(colors).toBeGreaterThan(40);
});

test('Details: Niedrig gilt sofort und bleibt gemerkt', async ({ page }) => {
  await page.goto('./?seed=1&test');
  await page.waitForSelector('body.ready');
  const lean = () => page.evaluate(() => (window as unknown as { reaktor: { painter: { lean: boolean } } }).reaktor.painter.lean);
  await page.click('#bMenu');
  await page.click('#detail-low');
  await expect(page.locator('#detail-low')).toHaveAttribute('aria-pressed', 'true');
  expect(await lean()).toBe(true);
  await page.reload();
  await page.waitForSelector('body.ready');
  expect(await lean()).toBe(true);
  await page.click('#bMenu');
  await page.click('#detail-high');
  expect(await lean()).toBe(false);
});

test('Halb geschriebener Spielstand: Die Sicherung springt ein und sagt Bescheid', async ({ page }) => {
  const save = (run: number, total: number) => JSON.stringify({ v: 3, game: { run, total, strom: 300, quarters: { altstadt: { total, wonAt: 0, lit: 1 } } } });
  await page.addInitScript(([half, good]) => {
    if (sessionStorage.getItem('da')) return;
    sessionStorage.setItem('da', '1');
    localStorage.setItem('reaktor-spielstand', half!);
    localStorage.setItem('reaktor-spielstand-sicher', good!);
  }, [save(9, 900).slice(0, 40), save(8, 800)]);
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  expect(await state(page)).toMatchObject({ run: 8, total: 800, strom: 300 });
  await expect(page.locator('#tip')).toContainText('Spielstand gerettet');
});

test('Fehler im Spiel: Fenster mit Bericht statt eingefrorenem Bild, der Stand bleibt', async ({ page }) => {
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  await page.evaluate(() => { const { d } = (window as any).reaktor; d.g.total = d.g.strom = 700; d.g.run = 4; d.openShop(); d.closeShop(); window.dispatchEvent(new Event('pagehide')); });
  const box = page.locator('#trouble');
  // Ein einzelner Aussetzer hält nichts an.
  await page.evaluate(() => { const { d } = (window as any).reaktor; const real = d.draw.bind(d); let n = 0; (window as any).drawn = () => n; d.draw = () => { if (++n === 1) throw new Error('einmal'); real(); }; });
  await expect.poll(() => page.evaluate(() => (window as any).drawn()), { timeout: 20_000 }).toBeGreaterThan(3);
  await expect(box).toBeHidden();
  await page.evaluate(() => { const { d } = (window as any).reaktor; d.g.total = 1; d.draw = () => { throw new TypeError('Testfehler in https://example.org/geheim/spiel.js:1:2'); }; });
  await expect(box).toBeVisible({ timeout: 20_000 });
  const report = await page.locator('#troubleReport').inputValue();
  expect(report).toMatch(/Nightwatt \d+\.\d+\.\d+/);
  expect(report).toContain('TypeError: Testfehler in spiel.js:1:2');
  expect(report).toContain('altstadt, Run 4');
  expect(report).not.toMatch(/example\.org|localhost|127\.0/);
  await expect(page.locator('#troubleSafe')).toBeHidden();
  await page.locator('#troubleReload').click();
  await expect(page.locator('body.ready')).toBeVisible();
  // Der kaputte Zustand wurde beim Neuladen nicht gespeichert.
  expect(await state(page)).toMatchObject({ total: 700, run: 4 });
  // Hält es gleich wieder an, hilft die Sicherung.
  await page.evaluate(() => { localStorage.setItem('reaktor-spielstand-sicher', localStorage.getItem('reaktor-spielstand')!.replace('"run":4', '"run":3')); (window as any).reaktor.d.draw = () => { throw new Error('schon wieder'); }; });
  await expect(page.locator('#troubleSafe')).toHaveText('Sicherung laden (Run 3)', { timeout: 20_000 });
  await page.locator('#troubleSafe').click();
  await expect(page.locator('body.ready')).toBeVisible();
  expect((await state(page)).run).toBe(3);
});

test('Zweites Fenster: Das ältere überschreibt den neueren Stand nicht', async ({ page, context }) => {
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  const other = await context.newPage();
  await other.goto('/?seed=7&test');
  await expect(other.locator('body.ready')).toBeVisible();
  const reloaded = page.waitForEvent('load');
  await other.evaluate(() => { const { d } = (window as any).reaktor; d.g.total = d.g.strom = 700; d.g.run = 4; window.dispatchEvent(new Event('pagehide')); });
  // Playwright gibt jeder Seite den Fokus, darum lädt das ältere sofort neu.
  await reloaded;
  await expect(page.locator('body.ready')).toBeVisible();
  expect(await state(page)).toMatchObject({ total: 700, run: 4 });
});

test('Erster Start: Hinweis auf Blitze mit Schalter, danach nie wieder. Im Menü Version und Mitwirkende', async ({ page }) => {
  await page.goto('/?seed=7&test&title');
  await expect(page.locator('body.ready')).toBeVisible();
  const note = page.locator('#flashes');
  await page.mouse.click(600, 300);
  await expect(page.locator('#title.on')).toBeVisible();
  await expect(note).toBeVisible();
  await page.locator('#flashCalm').click();
  await expect(page.locator('body')).toHaveClass(/calm/);
  await page.locator('#titleGo').click();
  await expect(note).toBeHidden();
  await page.locator('#bMenu').click();
  await expect(page.locator('#calm')).toBeChecked();
  await expect(page.locator('#version')).toHaveText(/^\d+\.\d+\.\d+$/);
  await page.locator('#bCredits').click();
  await expect(page.locator('#credits')).toBeVisible();
  await page.locator('#bLicenses').click();
  await expect(page.locator('#licenses')).toContainText('pixi.js');
  await page.keyboard.press('Escape');
  await expect(page.locator('#credits')).toBeHidden();
  await expect(page.locator('#menu')).toBeVisible();
  await page.evaluate(() => { const { d } = (window as any).reaktor; d.g.total = 700; d.g.run = 4; window.dispatchEvent(new Event('pagehide')); });
  await page.reload();
  await expect(page.locator('body.ready')).toBeVisible();
  await expect(note).toBeHidden();
});

test('Das Fadenkreuz sitzt genau unter der Maus, der Baum füllt das ganze Bild und geht mit Zurück und Esc zu', async ({ page }) => {
  await page.goto('/?seed=7&test');
  await expect(page.locator('body.ready')).toBeVisible();
  // Knapp neben jedem Teilchen: Nichts zieht das Ziel dorthin.
  const off = await page.evaluate(() => {
    const { d } = (window as any).reaktor;
    const v = d.fx.view;
    return Math.max(...d.field.ps.flatMap((q: any) => [[14, 0], [-9, 11], [0, 40]].map(([dx, dy]) => {
      const x = v.ox + q.x * v.s + dx!, y = v.oy + q.y * v.s + dy!;
      d.move(x, y);
      d.draw();
      return Math.hypot(v.ox + d.aim.x * v.s - x, v.oy + d.aim.y * v.s - y);
    })));
  });
  expect(off).toBeLessThan(0.01);
  for (const close of ['Escape', '#back']) {
    await page.locator('#bTree').click();
    await expect.poll(async () => (await page.locator('#shop').boundingBox())!.y).toBe(0);
    await expect(page.locator('#go')).toBeVisible();
    if (close === 'Escape') await page.keyboard.press(close); else await page.locator(close).click();
    await expect(page.locator('#shop')).toBeHidden();
    await expect.poll(async () => (await state(page)).mode).toBe('aim');
  }
  // Wo der Knopf lag, steht jetzt sofort das Fadenkreuz.
  await expect.poll(() => page.evaluate(() => (window as any).reaktor.d.pointing)).toBe(true);
});
