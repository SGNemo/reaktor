import type { ComboLooks, KindLook, QuarterLook } from '../../view/style';
import { boom, chord, hiss, tone } from '../../view/sound';

/** Lampe, Block mit Blitz, Stern, Hufeisen. */
export const kinds = {
  n: {
    color: '#5fe3ff',
    rows: ['...aaa...', '..abbba..', '.abbbbba.', 'abbwwbbba', 'abbwwbbba', 'abbbbbbca', '.abbbbca.', '..abcca..', '...aaa...'],
    colors: { a: '#0f5f86', b: '#5fe3ff', w: '#ffffff', c: '#2aa9d0' },
  },
  b: {
    color: '#ff8a3c',
    rows: ['..aaaaaaaaa..', '.abbbbbbbbba.', 'abbwwbbbkkbba', 'abwwbbbkkbbba', 'abbbbbkkbbbba', 'abbbbkkkkkbba', 'abbbbbbkkbbba', 'abbbbbkkbbbca', 'abbbbkkbbbcca', 'abbbbkbbbbcca', 'abbbbbbbbccca', '.abbbbbcccca.', '..aaaaaaaaa..'],
    colors: { a: '#7a2f0c', b: '#ff8a3c', w: '#ffe3c2', c: '#d2601c', k: '#fff3c4' },
  },
  s: {
    color: '#ff6ac8',
    rows: ['.....a.....', '.....a.....', '..a.aba.a..', '...abbba...', '..abwwbba..', 'aabbwwbbbaa', '..abbbbca..', '...abbca...', '..a.aca.a..', '.....a.....', '.....a.....'],
    colors: { a: '#ffa8e2', b: '#ff6ac8', w: '#ffffff', c: '#c42f8c' },
  },
  m: {
    color: '#ff4f5e',
    rows: ['..aaaaaaa..', '.abbbbbbba.', 'abbwbbbbbca', 'abwbaaabbca', 'abba...abca', 'abba...abca', 'abba...abca', 'awwa...awwa', 'awwa...awwa', 'aaaa...aaaa'],
    colors: { a: '#7e1220', b: '#ff4f5e', w: '#ffffff', c: '#cc2f3a' },
  },
} satisfies Record<string, KindLook>;

/** Brunnen, Blumenbeet, goldenes Denkmal, Sternlaterne, Festzelt. */
const keepsakes: QuarterLook['keepsakes'] = [
  { rows: ['...aaaaa...', '..abbbbba..', '.abbwbbwbba', 'abbbbwbbbba', 'abwbwwwbwba', 'abbbbwbbbba', '.abbwbbwba.', '..abbbbba..', '...aaaaa...'], colors: { a: '#c9b8d8', b: '#2f8fd0', w: '#e6fbff' } },
  { rows: ['...ggggg...', '..gpgygpg..', '.gygpgpgyg.', 'gpgyggggpgg', 'ggpgyyygygg', 'gpgyggggpgg', '.gygpgpgyg.', '..gpgygpg..', '...ggggg...'], colors: { g: '#3f8a4a', p: '#ff6ac8', y: '#ffd23c' } },
  { rows: ['....ggg....', '....gwg....', '..g.ggg.g..', '...ggggg...', '....ggg....', '....g.g....', '....g.g....', '..sssssss..', '.sssssssss.'], colors: { g: '#ffd23c', w: '#fff8d8', s: '#8d7f9c' } },
  { rows: ['.....y.....', '.....y.....', '...yyyyy...', '.yyywwwyyy.', '...ywwwy...', '..yyyyyyy..', '..yy.k.yy..', '.....k.....', '....kkk....'], colors: { y: '#ff8ad6', w: '#ffffff', k: '#6a5a80' } },
  { rows: ['.....y.....', '....rwr....', '...rrwrr...', '..rrwwwrr..', '.rrrwwwrrr.', 'rrwwwwwwwrr', 'r.w.kkk.w.r', '..w.kkk.w..', '..w.kkk.w..'], colors: { y: '#ffd23c', r: '#ff4f5e', w: '#fff1d6', k: '#3a1f40' } },
];

export const look: QuarterLook = {
  keepsakes,
  style: {
    night: '#0b0818', street: '#f08a3e', accent: '#ffb255', ink: '#fff1d6', outline: '#080512', gold: '#ffd23c', unknown: '#ff7ae0',
  },
  city: {
    seed: 11,
    signs: ['#ff9440', '#ffd27a', '#59e08a', '#ff5fc4', '#ffe9b0', '#ff4d4d', '#ffffff', '#a06bff', '#5fe3ff', '#fff3c4', '#ff6a5a', '#ffc857'],
    roofs: [['#1a1530', '#8a4a58'], ['#161229', '#6f3e5c'], ['#1d1733', '#9c5a55'], ['#141026', '#5c3866']],
    lane: ['#1b1530', '#ffe0a0'],
    lot: ['#120e22', '#7a3f3c'],
    plaza: ['#15102a', '#7a3f3c'],
    wall: ['#0f0b1e', '#3a1f40'],
    rim: ['#2a2344', '#ffc48a'],
    side: ['#2a2344', '#d98a70'],
    shadow: ['#06040f', '#a04a30'],
    park: ['#0d1618', '#4d5c30'],
    tree: ['#142428', '#8a9040'],
    treeTop: ['#1c3236', '#cfc060'],
    node: ['#2c2348', '#fff1d6'],
    nodeCore: ['#0b0818', '#c96a3c'],
    windows: ['#9fefff', '#ffe3a0', '#ffc05a'],
    water: { at: 0.66, width: 32, sway: [20, 4], bridges: true, color: ['#050a1c', '#17345e'], shore: ['#1b1630', '#c96a3c'], glint: ['#0a1330', '#ffb86a'] },
  },
};

export const combos = {
  loch: {
    color: '#fff1d6',
    spot: { glow: '#b9a5ff', core: '#000000' },
    arm: () => tone('sine', 82, 55, 0.14, 0.5),
    shade: 0.78,
    stop: [0.32, 0.12],
    rate: () => 0.5,
    play(fx, c, t) {
      fx.holes.push({ ...c, armed: false, t: 0, start: t });
      tone('sawtooth', 150, 28, 0.2, 2.7, 0.3, 0.2);
      tone('sine', 70, 30, 0.4, 2.8, 0.2, 0.4);
      hiss(180, 2800, 0.22, 2.4, 0.3, 1.4, 1.9);
    },
  },
  feuer: {
    color: '#ffd23c',
    spot: { glow: '#ffd23c', core: '#fff3c4' },
    arm: () => tone('sine', 660, 990, 0.14, 0.5),
    shade: 0.62,
    stop: [0.45, 0.15],
    rate: (fx) => (fx.streaks.some((s) => s.rocket && s.t < s.d) ? 0.5 : 0.9),
    play(fx, c, _t, rockets) {
      const gold = '#ffd23c';
      hiss(900, 7000, 0.13, 0.42, 0, 3, 0.3);
      boom(0.45, 120, 0.5, 0.45);
      chord([392, 523, 659, 784], 0.1, 0.05, 0.8);
      fx.burst(c.x, c.y, gold, 46, 1.4);
      for (const r of rockets) {
        fx.streak(r.from, r.to, r.wait, r.time, gold, true);
        tone('sine', 500 + Math.random() * 200, 1900 + Math.random() * 500, 0.045, 0.5, r.wait / 0.5, 0.05);
      }
    },
  },
} satisfies ComboLooks;
