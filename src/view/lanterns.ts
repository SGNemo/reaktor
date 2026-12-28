import type { City } from './city';
import type { Painter } from './painter';
import { PIXEL } from './style';

/**
 * Laternen gehen an, wo Strom vorbeikommt, auch in der dunklen Stadt. In der Kette bleiben sie an,
 * bei der Auszahlung läuft ihr Licht zum Haus. Alle Orte in Stadtpixeln.
 */
export class Lanterns {
  private city: City | null = null;
  /** Helligkeit jetzt, und wie lange sie noch voll leuchtet (Sekunden). Negativ = geht aus. */
  private heat = new Float32Array(0);
  private left = new Float32Array(0);
  private wait = new Float32Array(0);
  /** Frisch leuchtet sie voll, danach glüht sie schwächer weiter. So sieht man, wo der Strom gerade ist und wo er war. */
  private fresh = new Float32Array(0);
  /** In dieser Farbe ist sie angegangen. */
  private ink: (string | undefined)[] = [];
  calm = false;

  use(city: City): void {
    if (city === this.city) return;
    this.city = city;
    this.heat = new Float32Array(city.lamps.length);
    this.left = new Float32Array(city.lamps.length);
    this.wait = new Float32Array(city.lamps.length);
    this.fresh = new Float32Array(city.lamps.length);
  }
  clear(): void { this.heat.fill(0); this.left.fill(0); this.wait.fill(0); }
  /** Strom an dieser Stelle: Laternen in der Nähe gehen nacheinander an und bleiben time Sekunden hell. */
  spark(x: number, y: number, r: number, time: number, color?: string): void {
    this.city?.lamps.forEach((q, i) => {
      const d = Math.hypot(q.x - x, q.y - y);
      if (d > r) return;
      if (this.heat[i]! < 0.1 && this.wait[i]! <= 0) { this.wait[i] = 0.02 + d * 0.004; this.ink[i] = color; }
      this.left[i] = Math.max(this.left[i]!, time);
      this.fresh[i] = 1;
    });
  }
  /** Alles, was noch glüht, leuchtet noch einmal voll auf. */
  flare(): void { this.fresh.fill(1); }
  /** Ein Ring aus Licht läuft nach außen: zwischen den Abständen from und to. */
  ring(x: number, y: number, from: number, to: number, time: number): void {
    this.city?.lamps.forEach((q, i) => {
      const d = Math.hypot(q.x - x, q.y - y);
      if (d >= from && d < to && this.heat[i]! < 0.1) this.ink[i] = undefined;
      if (d >= from && d < to) this.fresh[i] = 1;
      if (d >= from && d < to) this.left[i] = Math.max(this.left[i]!, time);
    });
  }
  /** Die Kette ist vorbei: Das Licht läuft zum Haus. Je weiter weg, desto früher ist die Laterne aus. */
  drain(x: number, y: number, time: number): void {
    const { city } = this;
    if (!city) return;
    const far = Math.hypot(city.w, city.h);
    city.lamps.forEach((q, i) => { if (this.left[i]! > 0) this.left[i] = time * (1 - Math.hypot(q.x - x, q.y - y) / far); });
  }
  update(dt: number): void {
    const up = dt * (this.calm ? 3 : 9);
    const down = dt * 1.8;
    for (let i = 0; i < this.heat.length; i++) {
      if (this.heat[i]! >= 1) this.fresh[i] = Math.max(0, this.fresh[i]! - dt * 0.9);
      if (this.wait[i]! > 0) { this.wait[i]! -= dt; continue; }
      if (this.left[i]! > 0) { this.left[i]! -= dt; this.heat[i] = Math.min(1, this.heat[i]! + up); }
      else if (this.heat[i]! > 0) this.heat[i] = Math.max(0, this.heat[i]! - down);
    }
  }
  draw(p: Painter): void {
    this.city?.lamps.forEach((q, i) => {
      const k = this.heat[i]!;
      if (k <= 0) return;
      const [x, y] = [q.x * PIXEL, q.y * PIXEL];
      const c = this.ink[i];
      p.light(x, y, 72 * k, c, 0.58 + 0.42 * this.fresh[i]!);
      p.addHalo(p.glow, c ?? p.style.accent, x, y, 30 * k, 0.55 * k);
      p.glow.dot(x, y, 4, '#ffffff', k);
    });
  }
}
