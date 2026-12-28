import { Container, Mesh, MeshGeometry, RenderTexture, Shader, Texture, UniformGroup, type Renderer, type TextureSource } from 'pixi.js';
import { makeRng } from '../core/rng';
import { makeCanvas, type City } from './city';
import { TILE, tiles, type Rect } from './tiles';
import type { Effects } from './effects';
import type { Painter } from './painter';
import { quads, sharpMesh } from './sharp';
import { PIXEL } from './style';

/** So viele Becken und so viele Wellen kennt der Shader höchstens. */
const POOLS = 6;
const HITS = 12;
/** So schnell läuft eine Welle, in Stadtpixeln pro Sekunde, und so lange lebt sie. */
const SPEED = 88;
export const SPLASH = 1.5;
/** So lange zuckt der Strom, der durchs Becken springt. */
export const BOLT = 0.55;

/** Raster 4 x 4: ab welcher Helligkeit ein Pixel angeht. */
export const BAYER = `
float bayer(ivec2 p){
  // Ausgerechnet statt nachgeschlagen, das geht spürbar schneller: 0 8 2 10 / 12 4 14 6 / 3 11 1 9 / 15 7 13 5.
  int q = p.x ^ p.y;
  return (float(((q & 1) << 3) | ((p.y & 1) << 2) | (q & 2) | ((p.y & 2) >> 1)) + 0.5) / 16.0;
}`;

// Ein Bildpunkt hier ist ein Stadtpixel. uLayer: 0 = Fluss, 1 = Becken, 2 = Strom und Glanz, der über der abgedunkelten Stadt liegt.
const FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 vUV; out vec4 finalColor;
uniform vec2 uSize; uniform float uKeep;
uniform sampler2D uCity; uniform sampler2D uLight;${BAYER}
uniform sampler2D uMask; uniform sampler2D uWindows;
uniform float uTime; uniform float uCalm;
uniform vec3 uDeep; uniform vec3 uBody; uniform vec3 uShine;
uniform vec4 uPools[${POOLS}]; uniform vec4 uHits[${HITS}];
uniform float uLayer; uniform float uReach; uniform float uStill;
uniform sampler2D uGrain;
float hash(vec2 p){ return texelFetch(uGrain, ivec2(p) & 255, 0).r; }
/** Weiches Rauschen aus einem Bild mit Zufallswerten, das ist viel billiger als Rechnen. */
float noise(vec2 p){ vec2 f = fract(p); return texture(uGrain, (floor(p) + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0).r; }
/** Was sich spiegelt: die fertig gerechnete Stadt samt Fenstern. a = 1, wo ein Fenster leuchtet. */
vec4 mirrored(vec2 p){
  ivec2 at = ivec2(clamp(p, vec2(1.0), uSize - 2.0));
  return vec4(texelFetch(uCity, at, 0).rgb, texelFetch(uWindows, at, 0).a);
}
/** Fünf Stufen von tief bis hell. Nur an den Grenzen gerastert, so bleiben ruhige Flächen. */
vec3 tone(float v, float b){
  float k = clamp(v, 0.0, 1.0) * 5.0; k = floor(k) + step(b, smoothstep(0.25, 0.75, fract(k)));
  return k < 2.5 ? mix(uDeep, uBody, k * 0.4) : mix(uBody, uShine, (k - 2.0) * 0.27);
}
// Gerastert in Stufen wie das Licht der Stadt, sonst streut jede Welle grelle Einzelpunkte ins Dunkel.
float lev(float b, float v){ return floor(clamp(v, 0.0, 1.0) * 10.0 + 0.25 + b * 0.5) / 10.0; }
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
  float turn = 0.0;
  if (pool < 0.5) {
    vec4 m = texelFetch(uMask, ivec2(p), 0);
    if (m.r > 0.5) { depth = m.b * 255.0; turn = m.g * 6.2587; }
  }
  if (depth < 0.0 || (uLayer < 0.5 && pool > 0.5) || (uLayer > 0.5 && uLayer < 1.5 && pool < 0.5)) { finalColor = vec4(0.0); return; }

  // Offenes Meer neben Becken: dunkel und ruhig, denn nur das Becken leitet. Darum fallen Wellen, Strom und Glanz dort ganz weg, das spart auch Zeit.
  float open = uStill * (1.0 - pool);
  if (open > 0.5 && uLayer > 1.5) { finalColor = vec4(0.0); return; }

  // Wellen von Treffern laufen über das Wasser und verbiegen, was sich spiegelt.
  float wave = 0.0; vec2 push = vec2(0.0); float near = 0.0;
  if (open < 0.5) for (int i = 0; i < ${HITS}; i++) {
    vec4 h = uHits[i];
    if (h.w <= 0.0) break;
    vec2 to = p - h.xy; float r = length(to); float at = r - h.z * ${SPEED}.0;
    float a = h.w * exp(-h.z * 2.2) * exp(-at * at / 26.0);
    wave += a; push += to / max(r, 1.0) * a;
    near += h.w * exp(-h.z * 4.5) * exp(-r * r / 1800.0);
  }
  wave = min(wave, 1.0);
  if (pool < 0.5) power = min(0.7, near);
  vec4 now = texture(uLight, vUV);
  vec2 light = vec2(max(now.r, max(now.g, now.b)), now.a);
  float lit = max(light.r, light.g * uKeep);
  // So schwach käme beim Rastern überall null heraus, dann lohnt das Rechnen nicht.
  if (uLayer > 1.5 && power <= 0.2 && wave < 0.029 && light.r < 0.031) { finalColor = vec4(0.0); return; }

  // Strom: gezackte Adern, die mit 14 Bildern pro Sekunde springen.
  float beat = uCalm > 0.5 ? floor(uTime * 2.0) * 0.12 : floor(uTime * 14.0) * 0.11;
  float vein = 0.0; float haze = 0.0;
  if (power > 0.02) {
    float here = smoothstep(0.60 - power * 0.22, 0.86 - power * 0.2, noise(p * 0.022 + vec2(uTime * 0.21, 7.0 - uTime * 0.16)) + 0.12);
    if (here > 0.35) {
      float n = noise(p * 0.042 + vec2(beat, -beat * 0.6)) * 0.66 + noise(p * 0.13 - vec2(beat * 1.7, beat)) * 0.34;
      vein = step(abs(n - 0.5), 0.007 + 0.004 * power) * floor(smoothstep(0.35, 0.8, here) * 4.0 + 0.5) / 4.0;
    }
    // Der Schein um die Adern fließt ruhig, nur die dünnen Adern selbst springen.
    if (here > 0.0) haze = (1.0 - smoothstep(0.0, 0.05 + 0.07 * power, abs(noise(p * 0.045 + vec2(uTime * 0.9, -uTime * 0.6)) - 0.5))) * here * power;
  }

  if (uLayer > 1.5) {
    // Nur Licht: Adern, Wellenkämme, Ufer unter Strom, Glanz von allem, was gerade leuchtet.
    vec3 c = vec3(0.0);
    float strong = smoothstep(0.2, 0.8, power);
    c += vec3(0.80, 0.97, 1.0) * vein * strong;
    // Das ganze Becken glimmt, in der Dünung ungleich hell.
    c += uShine * lev(b, strong * (0.05 + 0.42 * noise(vec2(p.x * 0.03 + uTime * 0.6, p.y * 0.07 - uTime * 0.8)))) * 0.42;
    c += uShine * lev(b, wave * 0.85) * 0.5;
    c += uShine * lev(b, (1.0 - depth / 9.0) * strong) * 0.55 * step(depth, 9.0);
    float shimmer = noise(vec2(p.x * 0.09 + uTime * 0.5, p.y * 0.42 - uTime * 1.3));
    c += uShine * step(0.66, shimmer) * lev(b, light.r * 0.8) * 0.34;
    finalColor = vec4(c, 0.0);
    return;
  }

  // Dünung: breite, langsame Wellen, dazwischen ein feines Netz aus Licht wie am Grund eines Beckens.
  float swell = noise(vec2(p.x * 0.028 + uTime * 0.16, p.y * 0.07 - uTime * 0.32)) * 0.6 + noise(vec2(p.x * 0.07 - uTime * 0.23, p.y * 0.16 + uTime * 0.2)) * 0.4;
  float lift = 0.08 + (0.07 + 0.12 * uStill) * pool + 0.38 * lit * (1.0 - 0.75 * open) - 0.05 * open;
  float low = lift + (swell - 0.5) * (0.42 + 0.35 * lit) + 0.10 * smoothstep(30.0, 0.0, depth);
  vec3 c;
  if (open > 0.5) c = tone(low, b);
  else {
    float web = abs(noise(vec2(p.x * 0.045 + uTime * 0.22, p.y * 0.085 + uTime * 0.1)) - noise(vec2(p.x * 0.052 - uTime * 0.2, p.y * 0.078 + 9.0 - uTime * 0.15)));
    float net = (1.0 - smoothstep(0.0, 0.055, web)) * smoothstep(0.3, 0.7, swell + 0.12 * pool + 0.3 * lit);
    // Der Grund der Becken bleibt dunkler als ihr Lichtnetz, sonst gehen Teilchen darauf unter.
    c = tone(low + net * (0.26 + 0.4 * lit), b) * mix(1.0, 0.66 + 0.34 * net, pool);
  }

  // Spiegelung: das Ufer steht Kopf im Wasser und zittert zeilenweise. Unbeleuchtetes spiegelt sich kaum.
  // In schmalen Kanälen zerfällt das Spiegelbild in Streifen, dort bleibt es fast weg.
  float fade = exp(-depth / (pool > 0.5 ? 34.0 : uReach)) * (pool > 0.5 ? 1.0 : smoothstep(5.0, 12.0, uReach));
  // Weit draußen spiegelt sich nichts mehr.
  if (fade > 0.05) {
    if (pool < 0.5) src = p + vec2(cos(turn), sin(turn)) * (depth * 1.62 + 4.0);
    float sway = (noise(vec2(p.y * 0.34 - uTime * 1.5, p.x * 0.05 + uTime * 0.3)) - 0.5) * (2.4 + depth * 0.09);
    vec2 at = src + vec2(sway * 2.0, sway * 0.7) + push * 7.0;
    vec4 m = mirrored(at);
    float shine = max(m.r, max(m.g, m.b));
    // In festen Stufen statt gerastert, sonst zerfallen kleine Fenster zu Krümeln.
    float show = clamp(fade * (0.08 + 0.52 * smoothstep(0.14, 0.6, shine) + 1.1 * m.a), 0.0, 0.9);
    c = mix(c, m.rgb * 1.12 + uBody * 0.10, floor(show * 6.0 + 0.5) / 6.0);
  }

  // Glitzer: kurze Striche, die auf- und abtauchen, mehr davon im Licht.
  vec2 cell = floor(vec2(p.x / 7.0, p.y / 3.0));
  float star = hash(cell);
  float blink = sin(uTime * (0.7 + star * 1.3) + star * 40.0);
  float dash = step(mod(p.x, 7.0), 2.0 + 3.0 * fract(star * 7.0)) * step(mod(p.y, 3.0), 1.0);
  c = mix(c, uShine, dash * step(0.90 - 0.07 * pool - 0.1 * lit, star) * step(0.55, blink) * (0.45 + 0.55 * lit));

  c = mix(c, uShine, lev(b, wave * 0.8) * 0.75);
  c = mix(c, uShine, lev(b, haze * 0.75) * 0.4);
  c = mix(c, vec3(0.78, 0.97, 1.0), vein * (0.45 + 0.55 * power));
  // Schaum leckt am Ufer.
  if (depth < 2.7) {
    float lap = 1.2 + 1.4 * noise(vec2(p.x * 0.2 + p.y * 0.2, uTime * 0.8));
    c = mix(c, mix(uBody, uShine, 0.35 + 0.65 * lit), step(depth, lap) * 0.7);
  }
  // Ohne Strom in der Nähe ist auch das Wasser Nacht. Becken bleiben zu erkennen, sie gehören zum Spielfeld.
  float awake = max(smoothstep(0.05, 0.6, max(light.r, light.g)), max(power, min(1.0, wave)));
  c *= mix(mix(0.2, 0.5, pool), 1.0, awake);
  // Farbiges Licht färbt auch das Wasser.
  if (light.r > 0.0) {
    vec3 hue = now.rgb / light.r;
    c = mix(c, max(c.r, max(c.g, c.b)) * hue * 1.15, 0.75 * (1.0 - min(hue.r, min(hue.g, hue.b))) * min(1.0, light.r * 1.6));
  }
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
  readonly river = new Container<Mesh<MeshGeometry, Shader>>();
  readonly pools = new Container<Mesh<MeshGeometry, Shader>>();
  readonly shine = new Container<Mesh<MeshGeometry, Shader>>();
  private maps = [0, 1, 2].map(() => RenderTexture.create({ width: 4, height: 4, scaleMode: 'linear' }));
  private roots = [new Container(), new Container(), new Container()];
  private group = new UniformGroup({
    uTime: { value: 0, type: 'f32' }, uCalm: { value: 0, type: 'f32' }, uReach: { value: 20, type: 'f32' }, uStill: { value: 0, type: 'f32' },
    uDeep: { value: new Float32Array(3), type: 'vec3<f32>' }, uBody: { value: new Float32Array(3), type: 'vec3<f32>' }, uShine: { value: new Float32Array(3), type: 'vec3<f32>' },
    uPools: { value: new Float32Array(POOLS * 4), type: 'vec4<f32>', size: POOLS }, uHits: { value: new Float32Array(HITS * 4), type: 'vec4<f32>', size: HITS },
  });
  private n = 0;
  private wet = false;
  private grain = grain();
  /** Läuft gerade etwas übers Wasser? */
  private busy = false;
  private odd = false;
  private shone = false;
  private fresh = true;

  constructor(vertex: string) {
    [this.river, this.pools, this.shine].forEach((s, i) => { s.addChild(sharpMesh(vertex, this.maps[i]!.source)); if (i === 2) s.children[0]!.blendMode = 'add'; });
  }

  /** Räumt das alte Wasser weg, bevor die alte Stadt verschwindet. */
  drop(): void {
    for (const root of this.roots) for (const c of root.removeChildren()) { const m = c as Mesh; const s = m.shader; m.geometry.destroy(); m.destroy(); s?.destroy(); }
  }
  /** Neue Stadt, neues Wasser. */
  build(w: number, h: number, plan: { deep: string; body: string; glint: string; reach: number; still: number }, bank: City['bank'], vertex: string, sources: Record<'uCity' | 'uLight' | 'uMask' | 'uWindows', TextureSource>, city: UniformGroup): void {
    this.fresh = true;
    for (const s of [this.river, this.pools, this.shine]) s.scale.set(PIXEL);
    this.wet = bank.length > 0;
    const u = this.group.uniforms;
    u.uDeep = rgb(plan.deep); u.uBody = rgb(plan.body); u.uShine = rgb(plan.glint);
    // So weit reichen Spiegelbilder ins Wasser, in schmalen Flüssen nicht bis zur Mitte.
    u.uReach = plan.reach;
    u.uStill = plan.still;
    this.bank = bank;
    this.areas = [];
    this.roots.forEach((root, i) => {
      this.maps[i]!.resize(w, h);
      const shader = Shader.from({ gl: { vertex, fragment: FRAG, name: 'wasser' }, resources: { ...sources, uGrain: this.grain.source, city, water: this.group, layer: new UniformGroup({ uLayer: { value: i, type: 'f32' } }) } });
      const geometry = new MeshGeometry({ positions: new Float32Array([0, 0, w, 0, w, h, 0, h]), uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) });
      root.addChild(new Mesh({ geometry, shader }));
    });
  }

  /** Rechnet und zeigt nur die Ausschnitte, in denen Wasser ist. Alles in Stadtpixeln. */
  private area(i: number, list: readonly Rect[]): void {
    const { width: w, height: h } = this.maps[i]!;
    const parts = list.map(([x0, y0, x1, y1]): Rect => {
      const [a, b] = [Math.max(0, Math.floor(x0)), Math.max(0, Math.floor(y0))];
      return [a, b, Math.max(a + 1, Math.min(w, Math.ceil(x1))), Math.max(b + 1, Math.min(h, Math.ceil(y1)))];
    });
    const key = [w, h, ...parts].join();
    if (this.areas[i] === key) return;
    this.areas[i] = key;
    const net = quads(parts, w, h);
    Object.assign((this.roots[i]!.children[0] as Mesh).geometry, net);
    Object.assign([this.river, this.pools, this.shine][i]!.children[0]!.geometry, net);
  }
  private areas: string[] = [];
  private bank: City['bank'] = [];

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
    // Fluss und Glanz wechseln sich mit den Becken ab, jedes kommt also jedes zweite Bild dran.
    this.odd = !this.odd;
    if (this.shine.visible && !this.shone) this.fresh = true;
    this.shone = this.shine.visible;
    const due = [this.fresh || !this.odd, this.fresh || this.odd, this.fresh || !this.odd];
    this.fresh = false;
    const round = Array.from({ length: this.n }, (_, i): Rect => { const [x, y, r] = (u.uPools as Float32Array).subarray(i * 4) as unknown as Rect; return [x - r - 1, y - r - 1, x + r + 1, y + r + 1]; });
    const river = this.wet ? this.bank : [];
    if (this.wet && due[0]) this.area(0, river);
    if (this.n && due[1]) this.area(1, round);
    // Der Glanz addiert sich: Wo Fluss und Becken sich überlappen, darf er nur einmal liegen.
    if (this.shine.visible && due[2]) this.area(2, this.n && this.wet ? tiles(this.maps[2]!.width, this.maps[2]!.height, (x, y) => [...river, ...round].some((q) => x < q[2] && x + TILE > q[0] && y < q[3] && y + TILE > q[1])) : [...river, ...round]);
    [this.river, this.pools, this.shine].forEach((s, i) => { if (s.visible && due[i]) renderer.render({ container: this.roots[i]!, target: this.maps[i]!, clear: true }); });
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
