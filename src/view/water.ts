import { Container, Mesh, MeshGeometry, Rectangle, RenderTexture, Shader, Sprite, Texture, UniformGroup, type Renderer, type TextureSource } from 'pixi.js';
import { makeRng } from '../core/rng';
import { makeCanvas } from './city';
import type { Effects } from './effects';
import type { Painter } from './painter';
import { PIXEL, type CityPlan } from './style';

/** So viele Becken und so viele Wellen kennt der Shader höchstens. */
const POOLS = 6;
const HITS = 12;
/** So schnell läuft eine Welle, in Stadtpixeln pro Sekunde, und so lange lebt sie. */
const SPEED = 88;
export const SPLASH = 1.5;
/** So lange zuckt der Strom, der durchs Becken springt. */
export const BOLT = 0.55;

/** Liest die fertige Stadt an einer beliebigen Stelle. Stadt und Spiegelung benutzen dieselbe Funktion. */
export const CITY_LIB = `
uniform sampler2D uDark; uniform sampler2D uLit; uniform sampler2D uLight;
uniform sampler2D uMap;
uniform vec2 uSize; uniform float uKeep; uniform float uNight; uniform float uShade; uniform float uClock;
float bayer(ivec2 p){
  int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
  return (float(m[(p.y & 3) * 4 + (p.x & 3)]) + 0.5) / 16.0;
}
// Licht läuft zuerst die Straßen entlang, dann erst über Höfe und Dächer. Darum brauchen Blöcke mehr davon als Straßen.
// Die Kette verdunkelt nur, was gerade nicht beleuchtet wird: So leuchtet jede Explosion wirklich in die Nacht.
vec3 cityAt(vec2 uv){
  vec2 at = floor(uv * uSize);
  float b = bayer(ivec2(at));
  vec4 light = texture(uLight, uv);
  vec2 map = texture(uMap, uv).rg;
  float need = mix(0.35 + 0.65 * b, 0.6 * b + 0.02, map.r);
  // Wolken ziehen als breite Schatten über die helle Stadt.
  float cloud = 0.86 + 0.14 * sin(at.x * 0.013 + uClock * 0.21 + 1.7 * sin(at.y * 0.017 - uClock * 0.13));
  float glow = min(1.0, map.g * cloud);
  vec3 lit = texture(uLit, uv).rgb;
  vec3 c = mix(texture(uDark, uv).rgb * uNight, lit, step(need, light.g) * clamp(uKeep * (0.25 + 1.3 * glow), 0.0, 1.0));
  c *= 1.0 - uShade;
  return mix(c, lit, step(need, light.r) * (1.0 - 0.3 * uShade));
}`;

// Ein Bildpunkt hier ist ein Stadtpixel. uLayer: 0 = Fluss, 1 = Becken, 2 = Strom und Glanz, der über der abgedunkelten Stadt liegt.
const FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 vUV; out vec4 finalColor;
${CITY_LIB}
uniform sampler2D uMask; uniform sampler2D uWindows;
uniform float uTime; uniform float uCalm;
uniform vec3 uDeep; uniform vec3 uBody; uniform vec3 uShine;
uniform vec4 uPools[${POOLS}]; uniform vec4 uHits[${HITS}];
uniform float uLayer; uniform float uReach;
uniform sampler2D uGrain;
float hash(vec2 p){ return texture(uGrain, (p + 0.5) / 256.0).r; }
/** Weiches Rauschen aus einem Bild mit Zufallswerten, das ist viel billiger als Rechnen. */
float noise(vec2 p){ vec2 f = fract(p); return texture(uGrain, (floor(p) + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0).r; }
/** Was sich spiegelt. a = 1, wo ein Fenster leuchtet. */
vec4 mirrored(vec2 p){
  vec2 uv = clamp((floor(p) + 0.5) / uSize, vec2(0.002), vec2(0.998));
  vec4 w = texture(uWindows, uv);
  return vec4(cityAt(uv) * (1.0 - w.a) + w.rgb, w.a);
}
/** Fünf Stufen von tief bis hell. Nur an den Grenzen gerastert, so bleiben ruhige Flächen. */
vec3 tone(float v, float b){
  float k = clamp(v, 0.0, 1.0) * 5.0; k = floor(k) + step(b, smoothstep(0.25, 0.75, fract(k)));
  return k < 2.5 ? mix(uDeep, uBody, k * 0.4) : mix(uBody, uShine, (k - 2.0) * 0.27);
}
void main(){
  vec2 p = floor(vUV * uSize) + 0.5;
  float b = bayer(ivec2(p));
  // Wo ist Wasser, wie weit weg ist das Ufer, was spiegelt sich hier, wie viel Strom steckt drin?
  float depth = -1.0; vec2 src = p; float power = 0.0; float pool = 0.0;
  for (int i = 0; i < ${POOLS}; i++) {
    vec4 q = uPools[i];
    vec2 to = p - q.xy; float r = length(to);
    if (q.z > 0.0 && r < q.z) { depth = q.z - r; src = q.xy + to / max(r, 0.5) * (q.z + 5.0 + depth * 0.62); power = q.w; pool = 1.0; }
  }
  if (pool < 0.5) {
    vec4 m = texture(uMask, vUV);
    if (m.r > 0.5) { depth = m.b * 255.0; src = p + vec2(sign(m.g - 0.5) * (depth * 1.62 + 4.0), 0.0); }
  }
  if (depth < 0.0 || (uLayer < 0.5 && pool > 0.5) || (uLayer > 0.5 && uLayer < 1.5 && pool < 0.5)) { finalColor = vec4(0.0); return; }

  // Wellen von Treffern laufen über das Wasser und verbiegen, was sich spiegelt.
  float wave = 0.0; vec2 push = vec2(0.0); float near = 0.0;
  for (int i = 0; i < ${HITS}; i++) {
    vec4 h = uHits[i];
    if (h.w <= 0.0) break;
    vec2 to = p - h.xy; float r = length(to); float at = r - h.z * ${SPEED}.0;
    float a = h.w * exp(-h.z * 2.2) * exp(-at * at / 26.0);
    wave += a; push += to / max(r, 1.0) * a;
    near += h.w * exp(-h.z * 4.5) * exp(-r * r / 1800.0);
  }
  if (pool < 0.5) power = min(0.7, near);
  wave = min(wave, 1.0);
  vec2 light = texture(uLight, vUV).rg;
  float lit = max(light.r, light.g * uKeep);

  // Strom: gezackte Adern, die mit 14 Bildern pro Sekunde springen.
  float beat = uCalm > 0.5 ? floor(uTime * 2.0) * 0.12 : floor(uTime * 14.0) * 0.11;
  float vein = 0.0; float haze = 0.0;
  if (power > 0.02) {
    float n = noise(p * 0.042 + vec2(beat, -beat * 0.6)) * 0.66 + noise(p * 0.13 - vec2(beat * 1.7, beat)) * 0.34;
    float edge = abs(n - 0.5);
    // Der Schein um die Adern fließt ruhig, nur die dünnen Adern selbst springen.
    float soft = abs(noise(p * 0.045 + vec2(uTime * 0.9, -uTime * 0.6)) - 0.5);
    float here = smoothstep(0.60 - power * 0.22, 0.86 - power * 0.2, noise(p * 0.022 + vec2(uTime * 0.21, 7.0 - uTime * 0.16)) + 0.12);
    vein = step(edge, 0.007 + 0.004 * power) * step(0.6, here);
    haze = (1.0 - smoothstep(0.0, 0.05 + 0.07 * power, soft)) * here * power;
  }

  if (uLayer > 1.5) {
    // Nur Licht: Adern, Wellenkämme, Ufer unter Strom, Glanz von allem, was gerade leuchtet.
    vec3 c = vec3(0.0);
    float strong = smoothstep(0.2, 0.8, power);
    c += vec3(0.80, 0.97, 1.0) * vein * strong;
    // Das ganze Becken glimmt, in der Dünung ungleich hell.
    c += uShine * step(b, strong * (0.05 + 0.42 * noise(vec2(p.x * 0.03 + uTime * 0.6, p.y * 0.07 - uTime * 0.8)))) * 0.42;
    c += uShine * step(b, wave * 0.85) * 0.5;
    c += uShine * step(b, (1.0 - depth / 9.0) * strong) * 0.55 * step(depth, 9.0);
    float shimmer = noise(vec2(p.x * 0.09 + uTime * 0.5, p.y * 0.42 - uTime * 1.3));
    c += uShine * step(0.66, shimmer) * step(b, light.r * 0.8) * 0.34;
    finalColor = vec4(c, 0.0);
    return;
  }

  // Dünung: breite, langsame Wellen, dazwischen ein feines Netz aus Licht wie am Grund eines Beckens.
  float swell = noise(vec2(p.x * 0.028 + uTime * 0.16, p.y * 0.07 - uTime * 0.32)) * 0.6 + noise(vec2(p.x * 0.07 - uTime * 0.23, p.y * 0.16 + uTime * 0.2)) * 0.4;
  float lift = 0.08 + 0.07 * pool + 0.38 * lit;
  float low = lift + (swell - 0.5) * (0.42 + 0.35 * lit) + 0.10 * smoothstep(30.0, 0.0, depth);
  vec3 c = tone(low, b);
  float web = abs(noise(vec2(p.x * 0.045 + uTime * 0.22, p.y * 0.085 + uTime * 0.1)) - noise(vec2(p.x * 0.052 - uTime * 0.2, p.y * 0.078 + 9.0 - uTime * 0.15)));
  float net = (1.0 - smoothstep(0.0, 0.055, web)) * smoothstep(0.3, 0.7, swell + 0.12 * pool + 0.3 * lit);
  c = tone(low + net * (0.26 + 0.4 * lit), b);

  // Spiegelung: das Ufer steht Kopf im Wasser und zittert zeilenweise. Unbeleuchtetes spiegelt sich kaum.
  float sway = (noise(vec2(p.y * 0.34 - uTime * 1.5, p.x * 0.05 + uTime * 0.3)) - 0.5) * (2.4 + depth * 0.09);
  vec2 at = src + vec2(sway * 2.0, sway * 0.7) + push * 7.0;
  vec4 m = mirrored(at);
  float shine = max(m.r, max(m.g, m.b));
  float fade = exp(-depth / (pool > 0.5 ? 34.0 : uReach));
  // In festen Stufen statt gerastert, sonst zerfallen kleine Fenster zu Krümeln.
  float show = clamp(fade * (0.08 + 0.52 * smoothstep(0.14, 0.6, shine) + 1.1 * m.a), 0.0, 0.9);
  c = mix(c, m.rgb * 1.12 + uBody * 0.10, floor(show * 6.0 + 0.5) / 6.0);

  // Glitzer: kurze Striche, die auf- und abtauchen, mehr davon im Licht.
  vec2 cell = floor(vec2(p.x / 7.0, p.y / 3.0));
  float star = hash(cell);
  float blink = sin(uTime * (0.7 + star * 1.3) + star * 40.0);
  float dash = step(mod(p.x, 7.0), 2.0 + 3.0 * fract(star * 7.0)) * step(mod(p.y, 3.0), 1.0);
  c = mix(c, uShine, dash * step(0.90 - 0.07 * pool - 0.1 * lit, star) * step(0.55, blink) * (0.45 + 0.55 * lit));

  c = mix(c, uShine, step(b, wave * 0.8) * 0.75);
  c = mix(c, uShine, step(b, haze * 0.75) * 0.4);
  c = mix(c, vec3(0.78, 0.97, 1.0), vein * (0.45 + 0.55 * power));
  // Schaum leckt am Ufer.
  float lap = 1.2 + 1.4 * noise(vec2(p.x * 0.2 + p.y * 0.2, uTime * 0.8));
  c = mix(c, mix(uBody, uShine, 0.35 + 0.65 * lit), step(depth, lap) * 0.7);
  finalColor = vec4(c, 1.0);
}`;

/** Zufallswerte, immer dieselben. */
function grain(): Texture {
  const c = makeCanvas(256, 256);
  const g = c.getContext('2d')!;
  const d = g.createImageData(256, 256);
  const r = makeRng(77);
  for (let i = 0; i < d.data.length; i += 4) d.data.set([r() * 256, 0, 0, 255], i);
  g.putImageData(d, 0, 0);
  const t = Texture.from(c, true);
  t.source.scaleMode = 'linear';
  t.source.addressMode = 'repeat';
  return t;
}

const rgb = (hex: string) => new Float32Array([1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));

/** Alles Wasser im Bild: Fluss, Becken und der Strom darin. Rechnet in Stadtpixeln, darum bleibt es billig. */
export class Water {
  readonly river = new Sprite();
  readonly pools = new Sprite();
  readonly shine = new Sprite();
  private maps = [0, 1, 2].map(() => RenderTexture.create({ width: 4, height: 4, scaleMode: 'nearest' }));
  private roots = [new Container(), new Container(), new Container()];
  private group = new UniformGroup({
    uTime: { value: 0, type: 'f32' }, uCalm: { value: 0, type: 'f32' }, uReach: { value: 20, type: 'f32' },
    uDeep: { value: new Float32Array(3), type: 'vec3<f32>' }, uBody: { value: new Float32Array(3), type: 'vec3<f32>' }, uShine: { value: new Float32Array(3), type: 'vec3<f32>' },
    uPools: { value: new Float32Array(POOLS * 4), type: 'vec4<f32>', size: POOLS }, uHits: { value: new Float32Array(HITS * 4), type: 'vec4<f32>', size: HITS },
  });
  private n = 0;
  private wet = false;
  private grain = grain();
  /** Läuft gerade etwas übers Wasser? Dann jedes Bild rechnen, sonst reicht jedes zweite. */
  private busy = false;
  private odd = false;
  private fresh = true;

  constructor() {
    [this.river, this.pools, this.shine].forEach((s, i) => { s.texture = new Texture({ source: this.maps[i]!.source, frame: new Rectangle(0, 0, 4, 4), dynamic: true }); s.scale.set(PIXEL); });
    this.shine.blendMode = 'add';
  }

  /** Räumt das alte Wasser weg, bevor die alte Stadt verschwindet. */
  drop(): void {
    for (const root of this.roots) for (const c of root.removeChildren()) { const m = c as Mesh; const s = m.shader; m.geometry.destroy(); m.destroy(); s?.destroy(); }
  }
  /** Neue Stadt, neues Wasser. */
  build(w: number, h: number, plan: CityPlan['water'], vertex: string, sources: Record<'uDark' | 'uLit' | 'uLight' | 'uMap' | 'uMask' | 'uWindows', TextureSource>, city: UniformGroup): void {
    this.fresh = true;
    this.wet = !plan.dry;
    const u = this.group.uniforms;
    u.uDeep = rgb(plan.color[0]); u.uBody = rgb(plan.color[1]); u.uShine = rgb(plan.glint[1]);
    // So weit reichen Spiegelbilder ins Wasser, in schmalen Flüssen nicht bis zur Mitte.
    u.uReach = plan.width * 0.28;
    const wide = plan.sway[0] + plan.sway[1] + 2;
    this.bank = [w * plan.at - wide, w * plan.at + plan.width + wide];
    this.areas = [];
    this.roots.forEach((root, i) => {
      this.maps[i]!.resize(w, h);
      const shader = Shader.from({ gl: { vertex, fragment: FRAG, name: 'wasser' }, resources: { ...sources, uGrain: this.grain.source, city, water: this.group, layer: new UniformGroup({ uLayer: { value: i, type: 'f32' } }) } });
      const geometry = new MeshGeometry({ positions: new Float32Array([0, 0, w, 0, w, h, 0, h]), uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) });
      root.addChild(new Mesh({ geometry, shader }));
    });
  }

  /** Rechnet und zeigt nur den Ausschnitt, in dem Wasser ist. Alles in Stadtpixeln. */
  private area(i: number, x0: number, y0: number, x1: number, y1: number): void {
    const { width: w, height: h } = this.maps[i]!;
    [x0, y0, x1, y1] = [Math.max(0, Math.floor(x0)), Math.max(0, Math.floor(y0)), Math.min(w, Math.ceil(x1)), Math.min(h, Math.ceil(y1))];
    x1 = Math.max(x0 + 1, x1); y1 = Math.max(y0 + 1, y1);
    const key = [x0, y0, x1, y1, w, h].join();
    if (this.areas[i] === key) return;
    this.areas[i] = key;
    const g = (this.roots[i]!.children[0] as Mesh).geometry as MeshGeometry;
    g.positions = new Float32Array([x0, y0, x1, y0, x1, y1, x0, y1]);
    g.uvs = new Float32Array([x0 / w, y0 / h, x1 / w, y0 / h, x1 / w, y1 / h, x0 / w, y1 / h]);
    const s = [this.river, this.pools, this.shine][i]!;
    s.texture.frame.copyFrom(new Rectangle(x0, y0, x1 - x0, y1 - y0));
    s.texture.orig.copyFrom(s.texture.frame);
    s.texture.updateUvs();
    s.texture.update();
    s.position.set(x0 * PIXEL, y0 * PIXEL);
  }
  private areas: string[] = [];
  private bank: [number, number] = [0, 0];

  begin(): void { this.n = 0; }
  /** Rundes Becken, in Bildschirmpixeln. power = Strom darin, 0 bis 1. */
  pool(x: number, y: number, r: number, power: number): void {
    if (this.n < POOLS) (this.group.uniforms.uPools as Float32Array).set([x / PIXEL, y / PIXEL, r / PIXEL, power], this.n++ * 4);
  }
  /** Zeit und Wellen für dieses Bild. */
  frame(now: number, fx: Effects): void {
    const u = this.group.uniforms;
    // Im ruhigen Modus fließt das Wasser nur ganz langsam.
    u.uTime = fx.calm ? now * 0.25 : now;
    u.uCalm = fx.calm ? 1 : 0;
    this.busy = fx.splashes.length + fx.bolts.length > 0;
    const hits = u.uHits as Float32Array;
    hits.fill(0);
    fx.splashes.slice(-HITS).forEach((s, i) => hits.set([fx.X(s.x) / PIXEL, fx.Y(s.y) / PIXEL, s.t, s.power * (fx.calm ? 0.35 : 1)], i * 4));
  }
  render(renderer: Renderer): void {
    const u = this.group.uniforms;
    (u.uPools as Float32Array).fill(0, this.n * 4);
    this.group.update();
    this.river.visible = this.wet;
    this.pools.visible = this.n > 0;
    this.shine.visible = this.busy && (this.wet || this.n > 0);
    this.odd = !this.odd;
    if (this.odd && !this.busy && !this.fresh) return;
    this.fresh = false;
    const { height: h } = this.maps[0]!;
    let [x0, y0, x1, y1] = [1e9, 1e9, 0, 0];
    for (let i = 0; i < this.n; i++) {
      const [x, y, r] = (u.uPools as Float32Array).subarray(i * 4) as unknown as [number, number, number];
      [x0, y0, x1, y1] = [Math.min(x0, x - r - 1), Math.min(y0, y - r - 1), Math.max(x1, x + r + 1), Math.max(y1, y + r + 1)];
    }
    if (this.wet) this.area(0, this.bank[0], 0, this.bank[1], h);
    if (this.n) this.area(1, x0, y0, x1, y1);
    if (this.wet) [x0, y0, x1, y1] = [Math.min(x0, this.bank[0]), 0, Math.max(x1, this.bank[1]), h];
    if (this.shine.visible) this.area(2, x0, y0, x1, y1);
    [this.river, this.pools, this.shine].forEach((s, i) => { if (s.visible) renderer.render({ container: this.roots[i]!, target: this.maps[i]!, clear: true }); });
  }
}

/** Strom in einem Becken, 0 bis 1: ein leises Knistern in Ruhe, nach jedem Sprung und jedem Treffer viel mehr. Ort und Radius in Feldeinheiten. */
export function currentIn(fx: Effects, zone: { id: number; x: number; y: number; r: number }, now: number): number {
  let v = fx.calm ? 0.1 : 0.16 + 0.08 * Math.sin(now * 0.7 + zone.id * 2.4);
  const inside = (q: { x: number; y: number }) => Math.hypot(q.x - zone.x, q.y - zone.y) < zone.r + 6;
  // Weich hinauf, langsam hinunter: Das Becken glimmt auf, es blitzt nicht.
  const swell = (t: number, d: number) => Math.min(1, t / 0.12) * Math.max(0, 1 - t / d);
  for (const s of fx.splashes) if (inside(s)) v = Math.max(v, 0.6 * s.power * swell(s.t, SPLASH * 0.7));
  for (const b of fx.bolts) if (inside(b.a)) v = Math.max(v, swell(b.t, BOLT * 2.6));
  return fx.calm ? Math.min(0.45, v) : v;
}

const jag = (k: number) => { const s = Math.sin(k * 127.1) * 43758.5453; return s - Math.floor(s) - 0.5; };
/** Strom, der übers Wasser springt: gezackt, mit Seitenarmen, liegt über der abgedunkelten Stadt. */
export function drawBolts(p: Painter, fx: Effects): void {
  for (const b of fx.bolts) {
    if (b.t > BOLT) continue;
    const a = (1 - b.t / BOLT) ** 0.7;
    const seed = b.seed + (fx.calm ? 0 : Math.floor(b.t * 16) * 3.7);
    const [x1, y1, x2, y2] = [fx.X(b.a.x), fx.Y(b.a.y), fx.X(b.b.x), fx.Y(b.b.y)];
    const arm = (ax: number, ay: number, bx: number, by: number, wild: number, size: number, id: number) => {
      const len = Math.hypot(bx - ax, by - ay);
      const n = Math.max(3, Math.round(len / 26));
      let [px, py] = [ax, ay];
      for (let i = 1; i <= n; i++) {
        const k = i / n;
        const off = i === n && wild < 1 ? 0 : jag(seed + id * 17 + i * 3.1) * Math.min(60, len * 0.34) * (wild < 1 ? Math.sin(k * Math.PI) + 0.25 : 1);
        const [qx, qy] = [ax + (bx - ax) * k - ((by - ay) / len) * off, ay + (by - ay) * k + ((bx - ax) / len) * off];
        const m = Math.ceil(Math.hypot(qx - px, qy - py) / 4);
        for (let j = 0; j < m; j++) {
          const [x, y] = [px + ((qx - px) * j) / m, py + ((qy - py) * j) / m];
          p.glow.dot(x, y, size + 6, '#1fa8e0', 0.35 * a);
          p.glow.dot(x, y, size, '#d8fbff', a);
        }
        if (!(i % 2)) p.addHalo(p.glow, '#38c8ff', qx, qy, 34, 0.5 * a);
        [px, py] = [qx, qy];
      }
    };
    if (Math.hypot(x2 - x1, y2 - y1) < 6) continue;
    arm(x1, y1, x2, y2, 0, 4, 0);
    // Vom Ziel aus greift der Strom in alle Richtungen bis an die Kaimauer.
    if (b.pool) for (let i = 0; i < 5; i++) {
      const turn = (i / 5) * Math.PI * 2 + b.seed + jag(b.seed + i) * 0.8;
      const [cx, cy] = [Math.cos(turn), Math.sin(turn)];
      const [dx, dy] = [b.b.x - b.pool.x, b.b.y - b.pool.y];
      const m = dx * cx + dy * cy;
      const rim = -m + Math.sqrt(Math.max(0, m * m - dx * dx - dy * dy + (b.pool.r - 4) ** 2));
      const far = rim * Math.min(1, b.t / 0.09) * fx.view.s;
      if (far > 12) arm(x2, y2, x2 + cx * far, y2 + cy * far, 0, 2, i + 7);
    }
    for (let i = 0; i < 3; i++) {
      const k = 0.2 + 0.3 * i;
      const turn = Math.atan2(y2 - y1, x2 - x1) + (i % 2 ? -1 : 1) * (0.7 + jag(b.seed + i));
      const far = 40 + 50 * (jag(b.seed + i * 5) + 0.5);
      const [mx, my] = [x1 + (x2 - x1) * k, y1 + (y2 - y1) * k];
      arm(mx, my, mx + Math.cos(turn) * far, my + Math.sin(turn) * far, 1, 2, i + 1);
    }
  }
}

/** Teilchen spiegeln sich im Becken: zitternde Striche in ihrer Farbe, nach unten blasser. */
export function drawMirror(p: Painter, x: number, y: number, size: number, color: string, now: number, a: number): void {
  for (let i = 0; i < 4; i++) {
    const w = size * (0.95 - i * 0.17);
    const dx = Math.round((Math.sin(now * 2.1 + x * 0.05 + i * 1.3) * (2 + i * 1.6)) / 2) * 2;
    p.ground.rect(Math.round((x + dx - w / 2) / 2) * 2, Math.round((y + size * 0.62 + i * 6) / 2) * 2, Math.round(w / 2) * 2, 2, color, a * (0.62 - i * 0.13));
  }
}
