import type { KindLook, QuarterLook } from '../../view/style';

export const kinds = {
  aal: {
    color: '#b8ff4a',
    rows: ['.......aaaa..', '......abbbba.', '.....abbkbbba', '.....abbbbbba', '......abbaaa.', '..aaa.abba...', '.abbba.abba..', 'abbabba.abba.', 'abba.abbabba.', '.aba..abbba..', '..a....aaa...'],
    colors: { a: '#3f7a12', b: '#b8ff4a', k: '#0b1a04' },
  },
  zwil: {
    color: '#b98cff',
    rows: ['...cc.cc...', '...cc.cc...', '..aaaaaaa..', '.abbbbbbba.', 'abbwwbbbbba', 'abwwkbbkbba', 'abbbkbbkbba', 'abbbbbbbbba', 'abbbkkkkbda', '.abbbbbbda.', '..aaaaaaa..'],
    colors: { a: '#4a2a8f', b: '#b98cff', w: '#ffffff', c: '#e9dcff', d: '#8a5ae0', k: '#1a0b3a' },
  },
} satisfies Record<string, KindLook>;

export const look: QuarterLook = {
  style: {
    night: '#06101a', street: '#2f9c96', accent: '#6ff0dc', ink: '#e8fff6', outline: '#040a10', gold: '#ffd23c', unknown: '#ff7ae0',
  },
  city: {
    seed: 29,
    signs: ['#ff8a5c', '#ffd27a', '#7dff9a', '#ff5fc4', '#ffe9b0', '#ff6a5a', '#bfefff', '#5fe3ff', '#a06bff', '#ffb255', '#ffe14a', '#ffffff'],
    roofs: [['#10202c', '#35706f'], ['#0e1b28', '#2c5a68'], ['#132632', '#4b8074'], ['#0c1824', '#74564a']],
    lane: ['#122634', '#d6fff0'],
    lot: ['#0b1722', '#2a5558'],
    plaza: ['#0e1d2a', '#2f6163'],
    wall: ['#081420', '#16343e'],
    rim: ['#1d3646', '#b4ffe6'],
    side: ['#1d3646', '#5cb8a8'],
    shadow: ['#040a12', '#1c4a50'],
    park: ['#0a1820', '#24504a'],
    tree: ['#12281f', '#4c9a68'],
    treeTop: ['#1b3a30', '#a4e08c'],
    node: ['#1f3a4a', '#e8fff6'],
    nodeCore: ['#06101a', '#2f9c96'],
    windows: ['#9fefff', '#ffe3a0', '#ffc05a'],
    water: { at: 0.6, width: 92, sway: [9, 2], bridges: false, color: ['#04121f', '#0f4d6e'], shore: ['#1a3040', '#8fd8c4'], glint: ['#0a2436', '#5fd6e0'] },
    decorate(draw, { w, h, waterAt }, r) {
      // Container am Kai, in Stapeln.
      const paint = [['#2a1a1e', '#ff7a4d'], ['#122a30', '#4ad0c0'], ['#2a2514', '#ffd45a'], ['#1a1a34', '#8a8cff']] as const;
      for (let y = 34; y < h - 20; y += 9) {
        if (r() < 0.45) continue;
        const x = waterAt(y);
        for (let k = 0; k < 2; k++) if (x - 30 + k * 14 > 0) draw(x - 32 + k * 14, y, 12, 5, paint[(r() * 4) | 0]!);
      }
      // Kräne ragen übers Wasser.
      for (let y = 46; y < h - 30; y += 84) {
        const x = waterAt(y);
        draw(x - 9, y, 7, 12, ['#33301c', '#ffd45a']);
        draw(x - 14, y + 4, 52, 3, ['#403a20', '#ffe37a']);
        for (let k = 0; k < 6; k++) draw(x + 2 + k * 6, y + 5, 2, 1, ['#1a1810', '#8a6a20']);
        draw(x + 34, y + 7, 1, 7, ['#403a20', '#fff3c4']);
        draw(x + 31, y + 14, 7, 4, ['#2a1a1e', '#ff7a4d']);
      }
      // Schiffe mit Deckslicht.
      for (let y = 70, k = 0; y < h - 50; y += 78, k++) {
        const x = waterAt(y) + (k % 2 ? 56 : 48);
        const c = paint[(k + 1) % 4]!;
        draw(x + 3, y, 9, 3, ['#1c3040', '#d6fff0']);
        draw(x + 1, y + 3, 13, 30, ['#1c3040', '#d6fff0']);
        draw(x + 3, y + 33, 9, 3, ['#1c3040', '#d6fff0']);
        for (let j = 0; j < 3; j++) draw(x + 3, y + 6 + j * 7, 9, 5, j % 2 ? c : paint[k % 4]!);
        draw(x + 4, y + 27, 7, 4, ['#26455a', '#ffffff']);
      }
      // Molen vom rechten Ufer.
      for (let y = 60; y < h - 20; y += 96) draw(waterAt(y) + 74, y, 20, 4, ['#1a3040', '#c9a86a']);
      void w;
    },
  },
  zone(p, { zone, x, y, r, now }) {
    // Wasserbecken: gepixelter Kreis mit Wellen, Rand wie eine Kaimauer.
    const edge = (step: number, size: number, color: string, a: number, rr: number) => {
      const n = Math.ceil((Math.PI * 2 * rr) / step);
      for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; p.ground.dot(x + Math.cos(t) * rr, y + Math.sin(t) * rr, size, color, a); }
    };
    p.addDisc(p.ground, '#0a3a5c', x, y, r, 0.78);
    p.addDisc(p.ground, '#0e4f74', x, y, r * 0.8, 0.4);
    for (let i = -4; i <= 4; i++) {
      const yy = y + (i * r) / 4.7;
      const half = Math.sqrt(Math.max(0, r * r - (yy - y) ** 2)) - 14;
      const slide = ((now * (i % 2 ? 9 : -7) + zone.id * 40 + i * 37) % 60 + 60) % 60;
      for (let xx = -half + slide; xx < half - 14; xx += 60) p.ground.rect(Math.round((x + xx) / 2) * 2, Math.round(yy / 2) * 2, 16, 2, '#58c7e8', 0.4);
    }
    edge(9, 6, '#04121f', 0.9, r + 3);
    edge(12, 4, '#6ff0dc', 0.75, r);
  },
};
export const combos = {} as any;
