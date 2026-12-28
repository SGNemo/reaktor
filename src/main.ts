import './style.css';
import { makeRng } from './core/rng';
import { QUARTERS, SKILLS } from './content';
import { canBuy, collectIdle, type GameState } from './core/game';
import { reached } from './core/milestones';
import { exportText, importText } from './core/save';
import { Director } from './view/director';
import { Ending } from './view/ending';
import { Painter } from './view/painter';
import { tick } from './view/music';
import { click, hover, sample, welcomeGo } from './view/sfx';
import { isAwake, rest, setVolume, voices, wake as wakeSound } from './view/sound';
import { DETAILS, Pace } from './view/pace';
import { setUpCredits } from './view/credits';
import { keepOld, loadGame, loadSettings, lockSave, oldGame, onOtherWindow, onSaveFail, rescued, saveGame, saveSettings } from './view/storage';
import { calmDown, guard, inTrouble, setFacts, trouble, watchErrors } from './view/trouble';
import { DemoEnd } from './view/demoEnd';
import { DEMO, DESKTOP } from './view/edition';
import { ICONS } from './view/icons';
import { drawLogo } from './view/logo';
import { FONT } from './view/style';
import { iconImg } from './view/tree';
import { el } from './view/dom';
import { speak } from './content/words';
import { NAME } from './data/name';
import { guess, lang, LANGS, t } from './lang';
import { dress } from './view/dress';
import { $, fmt, tip } from './view/ui';
import { AWAY, Welcome } from './view/welcome';

/** Merkt über das Neuladen hinweg, dass das Menü offen war. */
const REOPEN = 'reaktor-menue';
/** Wann die Grafik zuletzt ausgefallen ist, damit das Neuladen nicht endlos kreist. */
const LOSSES = 'reaktor-grafik';

async function boot(): Promise<void> {
  const stage = $('stage');
  const settings = loadSettings();
  // Beim ersten Start entscheidet der Browser, danach das Menü.
  speak(settings.lang ?? guess(navigator.languages ?? [navigator.language]));
  dress();
  watchErrors();
  setVolume(settings);
  // Musik und Töne beginnen mit dem ersten Klick, vorher erlaubt es der Browser nicht.
  const wake = () => { wakeSound(); tick(); };
  const game = loadGame();
  await document.fonts.load(`40px '${FONT}'`).catch(() => undefined);
  const away = game.idleAt ? Date.now() - game.idleAt : 0;
  const idle = collectIdle(game, Date.now());
  const painter = new Painter(game.quarter);
  await painter.init(stage);

  // ?seed=1 macht einen Durchlauf wiederholbar (für Tests).
  const seed = Number(new URLSearchParams(location.search).get('seed')) || Math.floor(Math.random() * 2 ** 31);
  const d = new Director(painter, game, makeRng(seed), settings.calm);
  const pace = new Pace(settings.detail);
  setFacts(() => [`${d.g.quarter}, Run ${d.g.run}, ${d.mode}, ${d.field.ps.length}`]);
  let big = 1;
  let at = 1e9;
  const move = (e: PointerEvent) => { at = e.clientY / big; d.move(e.clientX / big, at); };
  const ending = DEMO ? new DemoEnd() : new Ending();
  const resize = () => {
    // Auf großen Monitoren wird alles zusammen größer. Halbe Stufen, weil ein Stadtpixel zwei Punkte breit ist und so gerade bleibt.
    const normal = innerHeight < 1150 ? 1 : Math.max(1, Math.floor(Math.min(innerWidth / 1250, innerHeight / 600) * 2) / 2);
    // „Große Schrift“ geht so weit, wie Baum und Menü noch passen. Reicht es nicht für eine halbe Stufe, hilft eine viertel.
    const room = Math.min(innerWidth / 1000, innerHeight / 576);
    const half = Math.floor(room * 2) / 2;
    const large = Math.max(normal, half > normal ? half : Math.floor(room * 4) / 4);
    $('largeRow').hidden = large === normal;
    big = settings.large ? large : normal;
    document.body.style.setProperty('--u', String(big));
    document.body.classList.toggle('big', big > 1);
    document.body.classList.toggle('low', innerHeight / big < 740);
    painter.resize(Math.max(320, Math.ceil(innerWidth / big)), Math.max(320, Math.ceil(innerHeight / big)), pace.stage ? [1, 1, 0.7, 0.45][pace.stage]! / Math.min(2, devicePixelRatio || 1) : Math.ceil(big * 2) / 2);
    painter.lean = d.lean = pace.stage > 0;
    d.fit();
    if (ending.open) ending.layout();
  };
  resize();
  // Die Grafikkarte war kurz weg (Treiber neu gestartet, Ruhezustand): neu laden, der Stand ist nach jeder Kette gespeichert.
  let dark = false;
  painter.canvas.addEventListener('webglcontextlost', () => { dark = true; setTimeout(() => {
    let losses: number[] = [];
    try { losses = (JSON.parse(sessionStorage.getItem(LOSSES) ?? '[]') as number[]).filter((at) => Date.now() - at < 60_000); sessionStorage.setItem(LOSSES, JSON.stringify([...losses, Date.now()])); } catch { /* dann eben ohne Bremse */ }
    if (losses.length < 3) location.reload(); else noStart();
  }, 1000); });
  // Der Startbildschirm: Name, ein Knopf, dahinter die eigene Stadt. In Tests (?test) geht es ohne ihn los, mit ?test&title kommt er.
  const query = new URLSearchParams(location.search);
  const withTitle = !query.has('test') || query.has('title');
  const logo = $('logo');
  const title = $('title');
  if (withTitle) {
    const first = game.run === 1 && !game.total && !game.current;
    d.openTitle(first);
    logo.setAttribute('aria-label', NAME);
    title.hidden = false;
    $('titleGo').textContent = first ? t.titleStart : t.titleOn;
    const { name, houses } = QUARTERS[game.quarter];
    $('titleInfo').textContent = first ? '' : t.titleInfo(name, Math.floor(d.cityShown + 1e-6), houses.length);
    // Wer dem System schon gesagt hat, dass sich wenig bewegen soll, braucht den Hinweis nicht.
    $('flashes').hidden = !first || settings.calm;
  } else d.start();
  let named = false;
  /** Erst wenn die Stadt dunkel ist, geht der Name an. */
  const showName = () => {
    if (!withTitle || d.mode !== 'title' || !d.titleReady) return;
    if (!named) { drawLogo(logo, NAME, settings.calm); title.classList.add('on'); }
    named = true;
    const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = logo;
    d.sign = { x: x + w / 2, y: y + h * 0.9, w };
  };
  /** Der Startbildschirm ist zu, oder ein anderer Stand wurde geladen. */
  const leftTitle = () => {
    if (title.hidden || title.classList.contains('off') || d.mode === 'title') return;
    title.classList.add('off');
    setTimeout(() => { title.hidden = true; }, settings.calm ? 200 : 700);
    if (d.g === game) hello();
  };
  const welcome = new Welcome();
  onSaveFail(() => tip(t.noSave, t.noSaveInfo, 20_000));
  // Zwei Fenster mit demselben Spiel: Wer zuletzt gespeichert hat, ist weiter. Das andere holt sich den Stand, sobald man es wieder benutzt.
  onOtherWindow(() => {
    lockSave();
    const again = () => location.reload();
    if (document.hasFocus()) again(); else for (const e of ['focus', 'pointerdown']) addEventListener(e, again, { once: true });
  });
  /** Begrüßung nach dem Startbildschirm. */
  function hello(): void {
    if (rescued) tip(t.rescued, t.rescuedInfo(game.run), 12_000);
    else if (away >= AWAY && game.total) welcome.show(game, away, idle, settings.calm);
    else if (idle >= 100) tip(t.page.welcome, t.idleShort(fmt(idle)), 7000);
  }
  if (!withTitle) hello();
  // Idle-Strom mitsichern, wenn das Fenster zugeht.
  addEventListener('pagehide', () => { if (d.mode !== 'chain') saveGame(d.g); });
  // Wer am Fensterrand zieht, löst bei jedem Schritt eine neue Stadt aus. Darum erst bauen, wenn die Hand kurz ruht.
  // Mitten in der Kette bliebe der Stromkreis an der alten Stelle liegen, dann wartet der Umbau bis zum Ende.
  let settle = 0;
  const build = () => { if (d.mode === 'chain') settle = window.setTimeout(build, 200); else resize(); };
  addEventListener('resize', () => { clearTimeout(settle); settle = window.setTimeout(build, 150); });
  // Auf einen Bildschirm mit anderer Skalierung gezogen: Das meldet der Browser nicht als neue Größe.
  const rescale = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { resize(); rescale(); }, { once: true });
  rescale();

  // ---------- Eingaben ----------
  let finger = false;
  // Wer das Run-Ende mit einem Doppelklick überspringt, soll im Baum nichts aus Versehen kaufen.
  for (const type of ['pointerdown', 'click'] as const) $('shop').addEventListener(type, (e) => { if (d.deaf) { e.stopPropagation(); e.preventDefault(); } }, true);
  stage.addEventListener('pointerdown', (e) => {
    wake();
    if (d.mode === 'title') return d.press();
    stage.focus({ preventScroll: true });
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return;
      move(e);
      d.press();
    } else if (d.mode === 'aim') {
      finger = true;
      stage.setPointerCapture(e.pointerId);
      move(e);
    } else d.press();
  });
  stage.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || finger) move(e); });
  stage.addEventListener('pointerup', (e) => { if (finger) { finger = false; d.press(); } if (e.pointerType !== 'mouse') d.leave(); });
  stage.addEventListener('pointercancel', () => { finger = false; d.leave(); });
  stage.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') d.leave(); });
  // Geht der Baum, das Menü oder ein Hinweis über der Maus zu, steht das Fadenkreuz sofort da und nicht erst nach der nächsten Bewegung.
  let mouse: PointerEvent | null = null;
  addEventListener('pointermove', (e) => { mouse = e.pointerType === 'mouse' ? e : null; }, true);
  document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
  const resume = () => { if (mouse && d.mode === 'aim' && !d.pointing && document.elementFromPoint(mouse.clientX, mouse.clientY) === painter.canvas) move(mouse); };
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  const menu = $('menu');
  const showEnding = () => { menu.classList.remove('on'); ending.calm = settings.calm; ending.show(d.g, () => { d.music(); stage.focus({ preventScroll: true }); }); };
  d.onEnding = () => { showEnding(); saveGame(d.g); };
  const inMenu = () => menu.classList.contains('on');
  const closeWelcome = () => { welcome.close(); stage.focus({ preventScroll: true }); };
  addEventListener('keydown', (e) => {
    if (inTrouble() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (about.isOpen()) { if (e.key === 'Escape') about.close(); return; }
    if (ending.open) {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); wake(); if (!e.repeat) ending.press(); }
      return;
    }
    if (welcome.open) {
      if (e.key === 'Escape' || (e.key === ' ' && !(e.target instanceof HTMLButtonElement))) { e.preventDefault(); $('welcomeGo').click(); }
      return;
    }
    if (e.key === 'Escape') { if (inMenu()) closeMenu(); else if (d.mode === 'shop') d.closeShop(); else if (DESKTOP) $('bMenu').click(); return; }
    if (inMenu()) return;
    if (d.mode === 'shop') {
      if (e.key === ' ') { e.preventDefault(); wake(); if (!e.repeat && !d.deaf) d.closeShop(); }
      return;
    }
    if (e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement) return;
    const step = e.shiftKey ? 60 : 20;
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (move) { d.nudge(move[0]!, move[1]!); e.preventDefault(); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); wake(); if (!e.repeat) d.press(); }
  });

  // Knöpfe ohne eigenen Klang klicken, Skills und Angebote zupfen leise, wenn die Maus darüber geht.
  const PLAIN = '#rush, #menu button, #menu .check, #bMenu, #tabs button, #treeTools button, #endingGo';
  const under = (e: Event, what: string) => (e.target instanceof Element ? e.target.closest(what) : null);
  document.addEventListener('click', (e) => { if (under(e, PLAIN) && !(e.target instanceof HTMLInputElement)) { wake(); click(); } }, true);
  document.addEventListener('pointerover', (e) => {
    const b = under(e, '#tree .nd, #shop .offer');
    if (e.pointerType === 'mouse' && b && !(e.relatedTarget instanceof Node && b.contains(e.relatedTarget))) hover();
  });

  const button = (id: string, run: () => void) => { $(id).onclick = () => { wake(); run(); }; };
  button('titleGo', () => { if (d.mode === 'title') d.press(); toStage(); });
  const toStage = () => stage.focus({ preventScroll: true });
  for (const id of ['go', 'back']) button(id, () => { d.closeShop(); toStage(); });
  button('welcomeGo', () => { closeWelcome(); welcomeGo(); });
  button('welcomeTree', () => { closeWelcome(); d.openShop(); });
  button('bTree', () => d.openShop());
  const showSound = () => { $('bSound').replaceChildren(iconImg('ton' + settings.sound, ICONS[settings.sound ? 'ton' : 'stumm']!, settings.sound ? '#fff1d6' : '#8d7f9a')); $('bSound').setAttribute('aria-pressed', String(settings.sound)); };
  showSound();
  const applySound = () => { setVolume(settings); showSound(); saveSettings(settings); wake(); };
  $('bSound').onclick = () => { settings.sound = !settings.sound; applySound(); if (settings.sound) sample(); };
  for (const [id, key] of [['volMusic', 'music'], ['volEffects', 'effects']] as const) {
    const slider = $<HTMLInputElement>(id);
    const show = () => { $(id + 'Value').textContent = slider.value === '0' ? t.off : t.percent(slider.value); slider.style.setProperty('--v', slider.value + '%'); };
    slider.value = String(Math.round(settings[key] * 100));
    show();
    slider.oninput = () => { settings[key] = Number(slider.value) / 100; settings.sound = true; show(); applySound(); if (key === 'effects') sample(); };
  }
  // Fenster nicht mehr vorne: Der Ton hält an und geht beim Zurückkommen weiter. Eine laufende Kette spielt stumm zu Ende.
  let resting = false;
  const quiet = () => { if (isAwake()) { resting = true; rest(); } };
  const loud = () => { if (resting && !document.hidden && document.hasFocus()) { resting = false; wake(); } };
  addEventListener('blur', quiet);
  addEventListener('focus', loud);
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); quiet(); return; }
    loud();
    const gone = hiddenAt ? Date.now() - hiddenAt : 0;
    hiddenAt = 0;
    if (gone < AWAY || !d.g.total) return;
    const got = collectIdle(d.g, Date.now());
    back = back?.g === d.g ? { g: d.g, gone: back.gone + gone, got: back.got + got } : { g: d.g, gone, got };
    greet();
  });
  // Läuft noch eine Kette oder ist das Menü offen, wartet das Fenster, bis Ruhe ist.
  let back: { g: GameState; gone: number; got: number } | null = null;
  const greet = () => {
    if (!back || ending.open || inMenu() || welcome.open || (d.mode !== 'aim' && d.mode !== 'shop')) return;
    if (back.g === d.g) welcome.show(d.g, back.gone, back.got, settings.calm);
    back = null;
  };

  // ---------- Menü ----------
  const about = setUpCredits();
  button('bCredits', about.open);
  const text = $<HTMLTextAreaElement>('saveText');
  const say = (s: string) => { $('menuNote').textContent = s; };
  let sure = 0;
  const calmReset = () => { sure = 0; $('bReset').textContent = t.page.reset; };
  function closeMenu(): void { menu.classList.remove('on'); calmReset(); toStage(); }
  button('bMenu', () => {
    if (inMenu()) return closeMenu();
    text.hidden = true;
    say('');
    full.checked = isFull();
    const old = oldGame();
    $('bOld').hidden = !old;
    if (old) $('bOld').textContent = t.old(old.run);
    $('bEnding').hidden = !d.g.seen[DEMO ? 'demoende' : 'ende'];
    menu.classList.add('on');
  });
  button('menuClose', closeMenu);
  menu.onclick = (e) => { if (e.target === menu) closeMenu(); };
  button('bEnding', showEnding);
  const calm = $<HTMLInputElement>('calm');
  calm.checked = settings.calm;
  document.body.classList.toggle('calm', settings.calm);
  const early = $<HTMLInputElement>('flashCalm');
  const setCalm = (on: boolean) => { settings.calm = d.calm = calm.checked = early.checked = on; document.body.classList.toggle('calm', on); saveSettings(settings); };
  calm.onchange = () => setCalm(calm.checked);
  early.onchange = () => setCalm(early.checked);
  const large = $<HTMLInputElement>('large');
  large.checked = settings.large;
  const showDetail = () => $('details').replaceChildren(...DETAILS.map((id) => {
    const b = el('button', 'flat', t.details[id]);
    b.id = 'detail-' + id;
    b.setAttribute('aria-pressed', String(id === settings.detail));
    b.onclick = () => {
      settings.detail = id;
      pace.choose(id);
      saveSettings(settings);
      resize();
      showDetail();
      $(b.id).focus();
    };
    return b;
  }));
  showDetail();
  large.onchange = () => { settings.large = large.checked; saveSettings(settings); resize(); };
  // Neu laden statt umbauen: So ist wirklich jede Stelle in der neuen Sprache. Das Menü geht danach von selbst wieder auf.
  $('langs').replaceChildren(...LANGS.map(({ id, name }) => {
    const b = el('button', 'flat', name);
    b.lang = id;
    b.id = 'lang-' + id;
    b.setAttribute('aria-pressed', String(id === lang));
    b.onclick = () => {
      if (id === lang) return;
      if (d.mode === 'chain') return say(t.waitChain);
      saveGame(d.g);
      saveSettings({ ...settings, lang: id });
      try { sessionStorage.setItem(REOPEN, '1'); } catch { /* dann bleibt das Menü eben zu */ }
      location.reload();
    };
    return b;
  }));
  const full = $<HTMLInputElement>('full');
  const isFull = () => DESKTOP?.isFullscreen() ?? !!document.fullscreenElement;
  $('fullRow').hidden = !DESKTOP && !document.fullscreenEnabled;
  full.onchange = () => {
    if (DESKTOP) return DESKTOP.setFullscreen(full.checked);
    (full.checked ? document.documentElement.requestFullscreen() : document.exitFullscreen()).catch(() => { full.checked = isFull(); });
  };
  document.addEventListener('fullscreenchange', () => { full.checked = isFull(); });
  if (DESKTOP) {
    DESKTOP.onFullscreen((on) => { full.checked = on; });
    document.querySelector('[data-t=saveInfo]')!.textContent = t.savePc;
    $('bQuit').hidden = false;
    button('bQuit', () => DESKTOP!.quit());
  }
  if (DEMO) $('bEnding').textContent = t.demo.show;
  button('bExport', () => {
    const copy = exportText(d.g);
    text.hidden = true;
    const byHand = () => { text.value = copy; text.hidden = false; text.select(); say(t.copyByHand); };
    // Ohne sichere Verbindung gibt es keine Zwischenablage.
    if (navigator.clipboard) navigator.clipboard.writeText(copy).then(() => say(t.copied), byHand); else byHand();
  });
  const swap = (g: GameState) => {
    keepOld(d.g);
    d.replaceGame(g);
    closeMenu();
    tip(t.loaded, t.loadedInfo(g.run));
  };
  button('bImport', () => {
    if (d.mode === 'chain') return say(t.waitChain);
    // Erst das Feld zum Einfügen zeigen, dann laden.
    if (text.hidden || !text.value.trim()) { text.value = ''; text.hidden = false; text.focus(); return say(t.paste); }
    const g = importText(text.value);
    if (!g) return say(t.badSave);
    swap(g);
  });
  button('bOld', () => {
    if (d.mode === 'chain') return say(t.waitChain);
    const g = oldGame();
    if (g) swap(g);
  });
  button('bReset', () => {
    if (!sure) { sure = 1; $('bReset').textContent = t.sure; return; }
    keepOld(d.g);
    d.reset();
    closeMenu();
  });

  // ---------- Bildtakt ----------
  // Was in der Kasse liegt, sieht man beim Spielen nur hier: So viele Skills sind gerade kaufbar.
  const badge = () => {
    const n = Object.keys(SKILLS).filter((id) => canBuy(d.g, id)).length;
    $('canBuy').textContent = d.mode !== 'shop' && n ? String(n) : '';
    $('bTree').title = t.purse(fmt(Math.floor(d.g.strom)), n);
  };
  badge();
  setInterval(badge, 500);
  // Erfolge auf Steam: immer die ganze Liste, sobald etwas dazukommt. So zählen auch alte und geladene Stände.
  if (DESKTOP && !DEMO) {
    let known = '';
    setInterval(() => {
      const ids = reached(d.g);
      if (ids.join() !== known) { known = ids.join(); if (ids.length) DESKTOP!.award(ids); }
    }, 1000);
  }
  let last = performance.now();
  const watch = !new URLSearchParams(location.search).has('test');
  let told = false;
  let idle4 = 0;
  const draw = guard(() => {
    if (dark) return;
    const ts = performance.now();
    const raw = (ts - last) / 1000;
    last = ts;
    // Schwacher Rechner: weniger Details, statt zu ruckeln. Gemessen wird nur, während die Stadt zu sehen ist.
    if (!held && !ending.open && !inMenu() && d.mode !== 'shop' && pace.frame(raw)) resize();
    // Hilft auch das nicht, einmal sagen, woran es liegt.
    if (pace.stuck && watch && !told) { told = true; tip(t.slow, onProcessor() ? t.slowNoCard : t.slowInfo, 14_000); }
    if (ending.open) {
      if (!held) { ending.update(Math.min(0.05, Math.max(0, raw))); ending.draw(); }
    } else if (!held) {
      showName();
      leftTitle();
      greet();
      if (!inMenu() && !welcome.open) d.update(Math.min(0.05, Math.max(0, raw)));
      // Hinter dem Baum ist die Stadt kaum zu sehen, da reicht jedes vierte Bild.
      resume();
      if (d.mode !== 'shop' || d.sliding || ++idle4 % 4 === 0) d.draw();
    }
  });
  const frame = () => { draw(); requestAnimationFrame(frame); };
  setTimeout(() => { if (!inTrouble()) calmDown(); }, 60_000);
  let held = false;
  if (new URLSearchParams(location.search).has('test'))
    Object.assign(window, {
      reaktor: {
        d, painter, ending, sound: voices, exportText: () => exportText(d.g), load: (t: string) => d.replaceGame(importText(t)!),
        hold: (v: boolean) => { held = v; },
        step: (t: number) => { for (let i = 0; i < Math.round(t * 60); i++) d.update(1 / 60); d.draw(); },
      },
    });
  requestAnimationFrame(frame);
  document.body.classList.add('ready');
  setTimeout(() => d.warm(), 400);
  try { if (sessionStorage.getItem(REOPEN)) { sessionStorage.removeItem(REOPEN); $('bMenu').click(); } } catch { /* kein Speicher, kein Menü */ }
}

/** Rechnet der Prozessor das Bild, weil keine brauchbare Grafikkarte da ist? */
function onProcessor(): boolean {
  const g = document.createElement('canvas').getContext('webgl2');
  const info = g?.getExtension('WEBGL_debug_renderer_info');
  return !!g && /swiftshader|llvmpipe|basic render|software/i.test(String(g.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : g.RENDERER)));
}
function noStart(): void {
  // In der Desktop-Version gäbe es im Vollbild sonst keinen Weg hinaus. Dort zeigt die Hülle die Meldung und schließt.
  if (DESKTOP) DESKTOP.giveUp(t.noStart(NAME), t.noStartPc);
  else tip(t.noStart(NAME), t.noStartInfo, 1e9);
}

boot().catch((e: unknown) => {
  // Fehlt WebGL, hilft kein Neuladen. Alles andere erklärt das Fenster.
  if (document.createElement('canvas').getContext('webgl2')) return trouble(e, 'start');
  console.error(e);
  noStart();
});
