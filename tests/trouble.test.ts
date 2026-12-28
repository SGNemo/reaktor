import { expect, it, vi } from 'vitest';

vi.mock('../src/view/trouble.css', () => ({}));
const { browser, clean } = await import('../src/view/trouble');

it('Der Fehlerbericht enthält keine Ordner und keine Adressen', () => {
  expect(clean('at x (https://sgnemo.github.io/reaktor/assets/index-a1.js:3:99)')).toBe('at x (index-a1.js:3:99)');
  expect(clean('at x (file:///C:/Users/Max%20Muster/Desktop/reaktor.html?seed=1:3:9)')).toBe('at x (reaktor.html:3:9)');
  expect(clean('C:\\Users\\Max\\spiel.js kaputt')).toBe('spiel.js kaputt');
  expect(clean('open /home/max/spiel.js')).toBe('open spiel.js');
  expect(clean("Cannot read 'x' of undefined")).toBe("Cannot read 'x' of undefined");
});
it('nennt Browser und System nur grob', () => {
  const tail = 'AppleWebKit/537.36 (KHTML, like Gecko)';
  expect(browser(`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${tail} Chrome/141.0.0.0 Safari/537.36 Edg/141.0.1.2`)).toBe('Edg 141, Windows');
  expect(browser(`Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${tail} Chrome/141.0.0.0 Safari/537.36`)).toBe('Chrome 141, Windows');
  expect(browser('Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0')).toBe('Firefox 130, Linux');
});
