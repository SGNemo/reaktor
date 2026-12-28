import 'pixi.js/unsafe-eval';
import {
  Application, BitmapFont, BufferImageSource, BitmapText, Color, Container, Filter, GlProgram, Mesh, MeshGeometry, RenderTexture,
  Shader, Sprite, Texture, UniformGroup, type BLEND_MODES, type TextureSource,
} from 'pixi.js';
import type { Kind } from '../core/field';
import { buildCity, makeCanvas, type City } from './city';
import { KIND_LOOKS, QUARTER_LOOKS, styleOf } from '../content/looks';
import type { QuarterId } from '../content';
import { BAYER, Water } from './water';
import { tint } from './mapkit';
import { quads, sharpMesh, sharpness } from './sharp';
import { FONT, LIT, NIGHT, PIXEL, setPixel, type PixelArt, type QuarterLook, type QuarterStyle } from './style';

/** Farben als Zahl. Pixi würde jede Farbe bei jedem Sprite neu lesen, das war fast ein Drittel der Zeichenzeit. */
const inks = new Map<string, number>();
function ink(c: string): number {
  let n = inks.get(c);
  if (n === undefined) {
    n = Color.shared.setValue(c).toNumber();
    if (inks.size > 4000) inks.clear();
    inks.set(c, n);
  }
  return n;
}

/** Farbe als Licht: kräftiger als auf dem Bildschirm, sonst wird Weiß daraus, sobald sich zwei gleiche überlagern. */
const beams = new Map<string, number>();
function beam(c: string): number {
  let n = beams.get(c);
  if (n === undefined) {
    const q = [16, 8, 0].map((k) => (ink(c) >> k) & 255);
    // Schwaches Gelb sieht auf dunklen Dächern nach Schlamm aus, warmes Orange nach Licht.
    if (q[0]! >= q[1]! && q[1]! > q[2]!) q[1]! *= 0.8;
    const [low, top] = [Math.min(...q), Math.max(...q)];
    n = low > 215 ? 0xffffff : q.reduce((sum, v) => sum * 256 + Math.round((255 * (v - low * 0.85)) / (top - low * 0.85)), 0);
    beams.set(c, n);
  }
  return n;
}

/** Sammelt pro Bild einfache Sprites und verwendet sie im nächsten Bild wieder. */
export class Batch {
  readonly node = new Container();
  private n = 0;
  constructor(private blend: BLEND_MODES = 'normal') {}
  begin(): void { this.n = 0; }
  put(tex: Texture, x: number, y: number, w: number, h: number, tint: string | number = 0xffffff, alpha = 1): void {
    let s = this.node.children[this.n] as Sprite | undefined;
    if (!s) {
      s = new Sprite(tex);
      s.blendMode = this.blend;
      this.node.addChild(s);
    }
    this.n++;
    if (s.texture !== tex) s.texture = tex;
    s.visible = true;
    s.position.set(x, y);
    s.scale.set(w / tex.width, h / tex.height);
    const n = typeof tint === 'number' ? tint : ink(tint);
    if (s.tint !== n) s.tint = n;
    s.alpha = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha;
  }
  end(): void {
    const c = this.node.children;
    for (let i = this.n; i < c.length && c[i]!.visible; i++) c[i]!.visible = false;
  }
  /** Rechteck. */
  rect(x: number, y: number, w: number, h: number, color: string, alpha = 1): void { this.put(Texture.WHITE, x, y, w, h, color, alpha); }
  /** Pixelpunkt, sitzt auf dem Pixelraster der Stadt. */
  dot(x: number, y: number, size: number, color: string, alpha = 1): void {
    const z = Math.max(2, Math.round(size / 2) * 2);
    this.put(Texture.WHITE, Math.round(x / 2) * 2 - z / 2, Math.round(y / 2) * 2 - z / 2, z, z, color, alpha);
  }
}

class Labels {
  readonly node = new Container();
  private n = 0;
  begin(): void { this.n = 0; }
  put(text: string, x: number, y: number, size: number, color: string, alpha = 1): BitmapText {
    let t = this.node.children[this.n] as BitmapText | undefined;
    if (!t) {
      t = new BitmapText({ text, style: { fontFamily: 'reaktor', fontSize: 64 } });
      t.anchor.set(0.5);
      this.node.addChild(t);
    }
    this.n++;
    if (t.text !== text) t.text = text;
    t.visible = true;
    t.position.set(x, y);
    t.scale.set(size / 64);
    t.tint = color;
    t.alpha = Math.min(1, Math.max(0, alpha));
    return t;
  }
  end(): void { for (let i = this.n; i < this.node.children.length; i++) this.node.children[i]!.visible = false; }
}

/** So hell darf ein Blitz das ganze Bild höchstens überdecken. */
const VEIL = 0.1;
/** Bildschirmpunkte je Punkt der Lichtkarte. */
const LIGHT = 4;

const CITY_VERT = `#version 300 es
precision highp float; precision highp int;
in vec2 aPosition; in vec2 aUV; out vec2 vUV;
uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix;
void main(){ vUV = aUV; gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.0)).xy, 0.0, 1.0); }`;

// Grund der Lichtkarte: im Alphakanal das Dauerlicht der Häuser. Farbiges Licht kommt danach obendrauf und lässt Alpha in Ruhe.
const BASE_FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 vUV; out vec4 finalColor;
uniform sampler2D uSteady;
void main(){ finalColor = vec4(0.0, 0.0, 0.0, texelFetch(uSteady, ivec2(gl_FragCoord.xy), 0).g); }`;

// Das Markenzeichen: Licht ist gerastert (Bayer-Matrix 4 x 4), in vier Stufen von schwarz bis hell.
// Mit nur an und aus stehen am Rand grelle Einzelpunkte im Dunkeln, das sieht nach Bildfehler aus.
const CITY_FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 vUV; out vec4 finalColor;
uniform sampler2D uWindows; uniform sampler2D uDark; uniform sampler2D uLit; uniform sampler2D uLight; uniform sampler2D uMap;
uniform vec2 uSize; uniform float uKeep; uniform float uNight; uniform float uShade; uniform float uClock;${BAYER}
// Fast ein Sinus, nur viel billiger. Eine Runde je 1.
float sway(float t){ float v = fract(t) * 2.0 - 1.0; return 4.0 * v * (abs(v) - 1.0); }
// Licht läuft zuerst die Straßen entlang, dann erst über Höfe und Dächer. Darum brauchen Blöcke mehr davon als Straßen.
// map.b markiert die zwölf Häuser: Am Netz leuchten sie in ihrer eigenen Farbe, der Rest bleibt gedämpft.
// Gerastert wird nur auf den Straßen. Auf Dächern sähe das Punktgitter nach Bildfehler aus, dort läuft das Licht weich aus.
float steps(float v, float road, float b){
  float block = smoothstep(0.2, 0.95, v);
  return mix(floor(block * 12.0 + 0.5) / 12.0, floor(min(1.0, v * 1.5) * 4.0 + b * 0.99) / 4.0, step(0.5, road));
}
vec3 cityAt(vec2 uv){
  vec2 at = floor(uv * uSize);
  vec4 light = texture(uLight, uv);
  float now = max(light.r, max(light.g, light.b));
  // Wo kein Licht hinkommt, ist nur Nacht. Das ist oft der größte Teil des Bildes und so fast umsonst.
  // Ein Hauch von Licht käme beim Rastern ohnehin nicht an, etwa am Rand einer großen Welle.
  if (now < 0.02) now = 0.0;
  if (now + light.a <= 0.0) return texelFetch(uDark, ivec2(at), 0).rgb * uNight * (1.0 - uShade);
  float b = bayer(ivec2(at));
  vec3 map = texelFetch(uMap, ivec2(at), 0).rgb;
  // Wolken ziehen als breite Schatten über die helle Stadt.
  float cloud = 0.86 + 0.14 * sway(at.x * 0.00207 + uClock * 0.0334 + 0.27 * sway(at.y * 0.0027 - uClock * 0.0207));
  float glow = min(1.0, map.g * cloud);
  vec3 lit = texelFetch(uLit, ivec2(at), 0).rgb;
  vec3 c = mix(texelFetch(uDark, ivec2(at), 0).rgb * uNight, lit, steps(light.a, map.r, b) * clamp(uKeep * (0.25 + 1.3 * glow + 0.9 * map.b), 0.0, 0.88));
  c *= 1.0 - uShade;
  if (now <= 0.0) return c;
  // Farbiges Licht färbt alles, worauf es fällt, auch Flächen, die die Farbe selbst kaum haben. Weißes zeigt die Stadt, wie sie ist.
  vec3 hue = light.rgb / now;
  float pure = 1.0 - min(hue.r, min(hue.g, hue.b));
  vec3 own = mix(lit * hue, max(lit.r, max(lit.g, lit.b)) * hue, 0.8 * pure) * (1.0 + 0.3 * pure);
  return mix(c, own, steps(now, map.r, b) * (1.0 - 0.3 * uShade));
}
void main(){
  vec4 w = texelFetch(uWindows, ivec2(vUV * uSize), 0);
  finalColor = vec4(w.a >= 1.0 ? w.rgb * (1.0 - uShade) : cityAt(vUV) * (1.0 - w.a) + w.rgb * (1.0 - uShade), 1.0);
}`;

const FILTER_VERT = `#version 300 es
precision highp float; precision highp int;
in vec2 aPosition; out vec2 vTextureCoord;
uniform vec4 uInputSize; uniform vec4 uOutputFrame; uniform vec4 uOutputTexture;
void main(){
  vec2 p = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  p.x = p.x * (2.0 / uOutputTexture.x) - 1.0;
  p.y = p.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
  gl_Position = vec4(p, 0.0, 1.0);
  vTextureCoord = aPosition * (uOutputFrame.zw * uInputSize.zw);
}`;
// Schwarzes Loch: verdreht das fertige Bild und saugt es zur Mitte.
const WARP_FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 vTextureCoord; out vec4 finalColor;
uniform sampler2D uTexture; uniform vec4 uInputSize; uniform vec4 uInputClamp;
uniform vec2 uCenter; uniform float uRadius; uniform float uPower;
void main(){
  vec2 d = vTextureCoord * uInputSize.xy - uCenter;
  float k = 1.0 - length(d) / uRadius;
  if (k > 0.0) {
    float a = -k * k * 2.6 * min(1.0, uPower * 1.6);
    d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d * (1.0 + k * 0.55 * uPower);
  }
  finalColor = texture(uTexture, clamp((uCenter + d) * uInputSize.zw, uInputClamp.xy, uInputClamp.zw));
}`;

const texOf = (c: HTMLCanvasElement, nearest = true): Texture => {
  const t = Texture.from(c, true);
  t.source.scaleMode = nearest ? 'nearest' : 'linear';
  return t;
};
function radial(size: number, stops: [number, number][]): Texture {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, a] of stops) r.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = r;
  g.fillRect(0, 0, size, size);
  return texOf(c, false);
}

/** Runder Lichtfleck für die Lichtkarte. Er hat kein Alpha, denn dort steckt das Dauerlicht. */
function glowOf(size: number, stops: [number, number][]): Texture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
    const i = stops.findIndex(([at]) => at >= r);
    if (i < 0) continue;
    const [b, a] = [stops[i]!, stops[Math.max(0, i - 1)]!];
    const v = b[0] > a[0] ? a[1] + ((b[1] - a[1]) * (r - a[0])) / (b[0] - a[0]) : b[1];
    data.fill(Math.round(v * 255), (y * size + x) * 4, (y * size + x) * 4 + 3);
  }
  return new Texture({ source: new BufferImageSource({ resource: data, width: size, height: size, alphaMode: 'premultiplied-alpha', scaleMode: 'linear' }) });
}

function spriteOf({ rows, colors }: PixelArt): Texture {
  const c = makeCanvas(rows[0]!.length, rows.length);
  const g = c.getContext('2d')!;
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (colors[ch]) { g.fillStyle = colors[ch]; g.fillRect(x, y, 1, 1); } }));
  return texOf(c);
}

/** Nur der Rand drumherum, in Weiß und auf jeder Seite einen Pixel größer. So bekommt ein Teilchen eine Markierung in jeder Farbe. */
function outlineOf({ rows, colors }: PixelArt): Texture {
  const full = (x: number, y: number) => !!colors[rows[y]?.[x] ?? ''];
  const [w, h] = [rows[0]!.length, rows.length];
  const line = Array.from({ length: h + 2 }, (_, j) => Array.from({ length: w + 2 }, (_, i) => {
    const [x, y] = [i - 1, j - 1];
    return !full(x, y) && (full(x - 1, y) || full(x + 1, y) || full(x, y - 1) || full(x, y + 1)) ? 'w' : '.';
  }).join(''));
  return spriteOf({ rows: line, colors: { w: '#ffffff' } });
}

/** Das Teilchen samt zwei Pixeln drumherum als eine Fläche. Dunkel darunter gelegt, steht es auf jeder Straße frei, ohne Kreis. */
function footOf({ rows, colors }: PixelArt): Texture {
  const [w, h] = [rows[0]!.length + 4, rows.length + 4];
  const near = (i: number, j: number) => {
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
      if (Math.abs(dx) + Math.abs(dy) < 4 && colors[rows[j - 2 + dy]?.[i - 2 + dx] ?? '']) return true;
    return false;
  };
  return spriteOf({ rows: Array.from({ length: h }, (_, j) => Array.from({ length: w }, (_, i) => (near(i, j) ? 'w' : '.')).join('')), colors: { w: '#ffffff' } });
}

/** Farben des Wassers für den Shader. */
function waterOf({ water: q }: QuarterLook['city']): { deep: string; body: string; glint: string; reach: number; still: number } {
  return { deep: tint(q.color, 0.26), body: q.color, glint: q.glint, reach: q.reach ?? 14, still: q.still ? 1 : 0 };
}

/** Zeichenfläche. Kennt Ebenen und Formen, aber keine Spielregeln. */
export class Painter {
  readonly app = new Application();
  w = 1;
  h = 1;
  city!: City;
  /** Bewegt sich beim Wackeln, wird vom Schwarzen Loch verbogen. */
  readonly scene = new Container();
  /** Flächen der Feldregel, zum Beispiel Wasserbecken. */
  readonly ground = new Batch();
  readonly cars = new Batch();
  readonly water = new Water(CITY_VERT);
  readonly big = new Labels();
  readonly wires = new Batch();
  readonly yards = new Batch();
  readonly glow = new Batch('add');
  readonly bodies = new Batch();
  readonly fx = new Batch();
  readonly fxGlow = new Batch('add');
  readonly over = new Batch();
  readonly text = new Labels();
  /** Wo gerade der Name eines neuen Hauses steht, Mitte und Größe. Beschriftungen der Feldregel weichen ihm aus. */
  sign: { x: number; y: number; w: number; h: number } | null = null;
  sprites!: Record<Kind, Texture>;
  outlines!: Record<Kind, Texture>;
  feet!: Record<Kind, Texture>;
  /** Andenken der erfüllten Wünsche in diesem Viertel. */
  keepsakes: Texture[] = [];
  private halo!: Texture;
  private disc!: Texture;
  private lamp!: Texture;
  private surf!: Texture;
  private lightsNow = new Batch('add');
  private lightsKeep = new Batch('add');
  private lightRoot = new Container();
  /** Das Dauerlicht der Häuser für sich: Es ändert sich nur, wenn ein Haus angeht, und muss sonst nicht neu gemischt werden. */
  private keepMap = RenderTexture.create({ width: 4, height: 4, scaleMode: 'nearest', dynamic: true });
  private uniforms = new UniformGroup({ uSize: { value: new Float32Array([1, 1]), type: 'vec2<f32>' }, uKeep: { value: LIT, type: 'f32' }, uNight: { value: NIGHT, type: 'f32' }, uShade: { value: 0, type: 'f32' }, uClock: { value: 0, type: 'f32' } });
  private base = new Mesh({
    geometry: new MeshGeometry(quads([[0, 0, 1, 1]], 1, 1)),
    shader: Shader.from({ gl: { vertex: CITY_VERT, fragment: BASE_FRAG, name: 'grund' }, resources: { uSteady: this.keepMap.source } }),
  });
  private keepKey = '';
  private keepShown = '';
  private shineTex: Texture | null = null;
  private shineShown = -1;
  /** Licht ist weich, ein Punkt je vier Bildschirmpunkte reicht, egal wie fein die Stadt ist. Hunderte große Kreise liegen hier übereinander. */
  private lightMap = RenderTexture.create({ width: 4, height: 4, scaleMode: 'linear' });
  /** Die fertige Stadt samt Fenstern, ein Bildpunkt je Stadtpixel. Ohne dynamic behält das Bild nach dem Ziehen am Fenster die alte Größe. */
  private cityMap = RenderTexture.create({ width: 4, height: 4, scaleMode: 'linear', dynamic: true });
  private cityRoot = new Container();
  private cityLayer = sharpMesh(CITY_VERT, this.cityMap.source);
  private windowCanvas = makeCanvas(1, 1);
  private windowTex: Texture | null = null;
  /** Bilder der jetzigen Stadt im Grafikspeicher. */
  private plans: Texture[] = [];
  private windowsShown: number[] = [];
  /** Weniger Details: Stadt und Wasser nur jedes zweite Bild. */
  lean = false;
  private turn = false;
  private fresh = true;
  private flash = new Sprite(Texture.WHITE);
  private warp!: Filter;
  private warpUniforms = new UniformGroup({
    uCenter: { value: new Float32Array([0, 0]), type: 'vec2<f32>' }, uRadius: { value: 1, type: 'f32' }, uPower: { value: 0, type: 'f32' },
  });

  style: QuarterStyle;
  look: QuarterLook;

  constructor(private quarter: QuarterId) {
    this.style = styleOf(quarter);
    this.look = QUARTER_LOOKS[quarter];
  }
  /** Zeigt ein anderes Viertel. false = es war schon da. */
  visit(quarter: QuarterId): boolean {
    if (quarter === this.quarter) return false;
    this.quarter = quarter;
    this.style = styleOf(quarter);
    this.look = QUARTER_LOOKS[quarter];
    this.fit();
    return true;
  }

  get canvas(): HTMLCanvasElement { return this.app.canvas; }

  async init(host: HTMLElement): Promise<void> {
    // Vorher selbst nachsehen: Pixi weicht sonst still auf Zeichenwege aus, die unsere Lichteffekte nicht können.
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe) throw new Error('Kein WebGL 2');
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    await this.app.init({
      preference: 'webgl', background: this.style.night, antialias: false, autoDensity: true,
      resolution: Math.min(2, window.devicePixelRatio || 1), width: window.innerWidth, height: window.innerHeight,
      autoStart: false, sharedTicker: false, powerPreference: 'high-performance',
    });
    this.app.ticker.stop();
    host.append(this.app.canvas);
    BitmapFont.install({
      name: 'reaktor',
      chars: [['a', 'z'], ['A', 'Z'], ['0', '9'], 'äöüÄÖÜßé +-.,!?%:„“”’/×'],
      resolution: 1,
      padding: 8,
      style: { fontFamily: FONT, fontSize: 96, fill: '#ffffff', stroke: { color: this.style.outline, width: 12, join: 'round' } },
    });
    this.halo = radial(128, [[0, 0.95], [0.22, 0.45], [0.55, 0.12], [1, 0]]);
    this.lamp = glowOf(128, [[0, 1], [0.43, 1], [1, 0]]);
    this.surf = glowOf(256, [[0, 0], [0.45, 0], [0.88, 0.85], [0.94, 0.85], [1, 0]]);
    this.disc = (() => {
      const c = makeCanvas(64, 64);
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 31, 0, 7); g.fill();
      return texOf(c, false);
    })();
    this.sprites = Object.fromEntries(Object.entries(KIND_LOOKS).map(([k, look]) => [k, spriteOf(look)])) as Record<Kind, Texture>;
    this.outlines = Object.fromEntries(Object.entries(KIND_LOOKS).map(([k, look]) => [k, outlineOf(look)])) as Record<Kind, Texture>;
    this.feet = Object.fromEntries(Object.entries(KIND_LOOKS).map(([k, look]) => [k, footOf(look)])) as Record<Kind, Texture>;
    this.warp = new Filter({ glProgram: GlProgram.from({ vertex: FILTER_VERT, fragment: WARP_FRAG, name: 'loch' }), resources: { warp: this.warpUniforms }, resolution: 'inherit' });
    this.base.blendMode = 'none';
    this.lightRoot.addChild(this.base, this.lightsNow.node);
    this.scene.addChild(
      this.cityLayer, this.water.river, this.cars.node, this.water.pools, this.ground.node, this.water.shine, this.big.node, this.wires.node, this.yards.node, this.glow.node, this.bodies.node,
      this.fx.node, this.fxGlow.node, this.over.node, this.text.node,
    );
    this.flash.alpha = 0;
    this.app.stage.addChild(this.scene, this.flash);
  }

  /** quality = Bildpunkte je Pixel der Oberfläche, auf großen Monitoren über 1. */
  resize(w: number, h: number, quality = 1): void {
    this.w = w;
    this.h = h;
    this.app.renderer.resolution = Math.min(2, window.devicePixelRatio || 1) * quality;
    this.app.renderer.resize(w, h);
    this.scene.filterArea = this.app.screen;
    this.fit();
  }
  /** Stadt in der Größe des Viertels bauen, falls sie nicht schon so dasteht. */
  private fit(): void {
    setPixel(this.look.city.zoom ?? 2);
    sharpness.uniforms.uStep = Math.max(1, PIXEL * this.app.renderer.resolution);
    const [cw, ch] = [Math.ceil(this.w / PIXEL), Math.ceil(this.h / PIXEL)];
    if (this.built === this.quarter && this.city.w === cw && this.city.h === ch) return;
    this.built = this.quarter;
    this.newCity(cw, ch);
  }
  private built: QuarterId | null = null;
  private newCity(cw: number, ch: number): void {
    this.water.drop();
    this.fresh = true;
    this.city = buildCity(cw, ch, this.style, this.look.city);
    for (const t of this.keepsakes) t.destroy(true);
    this.keepsakes = (this.look.keepsakes ?? []).map(spriteOf);
    const [lw, lh] = [Math.ceil((cw * PIXEL) / LIGHT), Math.ceil((ch * PIXEL) / LIGHT)];
    this.lightMap.resize(lw, lh);
    this.keepMap.resize(lw, lh);
    for (const node of [this.lightsKeep.node, this.lightsNow.node]) node.scale.set(lw / cw, lh / ch);
    this.base.scale.set(lw, lh);
    this.keepShown = '';
    // Erst der Shader, dann seine Bilder.
    for (const c of this.cityRoot.removeChildren()) { const q = c instanceof Mesh ? c.shader : null; c.destroy({ children: true }); q?.destroy(); }
    const res = this.uniforms.uniforms;
    (res.uSize as Float32Array).set([cw, ch]);
    // Pixi gibt Grafikspeicher nicht von selbst frei. Ohne das hier wächst er mit jedem Viertelwechsel und jedem Ziehen am Fenster.
    for (const t of this.plans) t.destroy(true);
    const { dark, lit, map, wet } = this.city;
    this.plans = [texOf(dark), texOf(lit), texOf(map), texOf(wet)];
    const [uDark, uLit, uMap, uMask] = this.plans.map((t) => t.source) as [TextureSource, TextureSource, TextureSource, TextureSource];
    const uLight = this.lightMap.source;
    this.windowCanvas = makeCanvas(cw, ch);
    this.windowTex?.destroy(true);
    this.windowTex = texOf(this.windowCanvas);
    this.windowsShown = [];
    const shader = Shader.from({
      gl: { vertex: CITY_VERT, fragment: CITY_FRAG, name: 'stadt' },
      resources: { uDark, uLit, uLight, uMap, uWindows: this.windowTex.source, city: this.uniforms },
    });
    const geometry = new MeshGeometry(quads([[0, 0, cw, ch]], cw, ch));
    // Die Stadt entsteht in Stadtpixeln und wird dann groß gezogen. Das spart drei Viertel der Arbeit, auf großen Monitoren noch mehr.
    this.cityMap.resize(cw, ch);
    Object.assign(this.cityLayer.geometry, quads([[0, 0, cw, ch]], cw, ch));
    this.cityLayer.scale.set(PIXEL);
    const streets = new Mesh({ geometry, shader });
    // Die Stadt deckt alles, da gibt es nichts zu mischen.
    streets.blendMode = this.cityLayer.blendMode = 'none';
    this.cityRoot.addChild(streets);
    this.water.build(cw, ch, waterOf(this.look.city), this.city.bank, CITY_VERT, { uCity: this.cityMap.source, uLight, uMask, uWindows: this.windowTex.source }, this.uniforms);
  }

  begin(): void {
    for (const b of this.batches()) b.begin();
    this.keepKey = '-';
    this.water.begin();
  }
  private batches() {
    return [this.cars, this.ground, this.big, this.wires, this.yards, this.glow, this.bodies, this.fx, this.fxGlow, this.over, this.text, this.lightsNow, this.lightsKeep];
  }
  /** Kurzes Licht, in Bildschirmpixeln. Mit Farbe färbt es Häuser und Straßen, ohne zeigt es sie, wie sie sind. */
  light(x: number, y: number, r: number, color?: string, a = 1): void {
    if (r > 2 && a > 0.01) this.lightsNow.put(this.lamp, (x - r) / PIXEL, (y - r) / PIXEL, (2 * r) / PIXEL, (2 * r) / PIXEL, (color ??= this.tone) ? beam(color) : 0xffffff, a);
  }
  /** Farbe für Licht ohne eigene. */
  tone: string | undefined;
  /** Welle aus Licht: ein Ring mit Schweif nach innen, r = äußerer Rand. */
  lightRing(x: number, y: number, r: number, color: string, a: number): void {
    if (r > 2 && a > 0.01) this.lightsNow.put(this.surf, (x - r) / PIXEL, (y - r) / PIXEL, (2 * r) / PIXEL, (2 * r) / PIXEL, beam(color), a);
  }
  /** Dauerlicht um ein Haus, in Stadtpixeln. */
  keep(x: number, y: number, r: number): void {
    if (r <= 1) return;
    this.lightsKeep.put(this.lamp, x - r, y - r, 2 * r, 2 * r, 0x00ff00);
    this.keepKey += `${x},${y},${r.toFixed(2)};`;
  }
  /** Dauerlicht der fertigen Stadtteile als Karte, weiß = hell. version zählt hoch, sobald sie sich ändert. */
  shine(map: HTMLCanvasElement, version: number, w: number, h: number): void {
    if (this.shineTex?.source.resource !== map) {
      this.shineTex?.destroy(true);
      this.shineTex = texOf(map, false);
    } else if (this.shineShown !== version) this.shineTex.source.update();
    this.shineShown = version;
    this.lightsKeep.put(this.shineTex, 0, 0, w, h, 0x00ff00);
    this.keepKey += `s${version};`;
  }
  /** Uhr für Wolken und Schimmer. */
  set time(v: number) { this.uniforms.uniforms.uClock = v; }
  set keepAlpha(v: number) { this.uniforms.uniforms.uKeep = v; }

  /** Schiebt eine Schrift so, dass sie ganz im Bild steht. */
  inside(t: BitmapText): void { const half = t.width / 2 + 10; t.x = half * 2 > this.w ? this.w / 2 : Math.min(this.w - half, Math.max(half, t.x)); }
  /** Zündet Fenster einzeln an. counts = Fenster pro Haus. */
  windows(counts: number[]): void {
    if (counts.every((n, i) => n === (this.windowsShown[i] ?? 0))) return;
    const g = this.windowCanvas.getContext('2d')!;
    if (counts.some((n, i) => n < (this.windowsShown[i] ?? 0))) { g.clearRect(0, 0, this.city.w, this.city.h); this.windowsShown = []; }
    counts.forEach((n, i) => {
      for (let k = this.windowsShown[i] ?? 0; k < n; k++) {
        const q = this.city.windows[i]![k];
        if (q) { g.fillStyle = q.color; g.fillRect(q.x, q.y, 2, 2); }
      }
      this.windowsShown[i] = n;
    });
    this.windowTex!.source.update();
  }

  addHalo(b: Batch, color: string, x: number, y: number, r: number, a: number): void {
    if (r > 0 && a > 0) b.put(this.halo, x - r, y - r, 2 * r, 2 * r, color, a);
  }
  addDisc(b: Batch, color: string, x: number, y: number, r: number, a = 1): void {
    if (r > 0) b.put(this.disc, x - r, y - r, 2 * r, 2 * r, color, a);
  }
  ring(b: Batch, x: number, y: number, r: number, size: number, color: string, a: number): void {
    const n = Math.min(260, Math.max(8, (r * 4.5) / size)) | 0;
    for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; b.dot(x + Math.cos(t) * r, y + Math.sin(t) * r, size, color, a); }
  }
  /** Fadenkreuz: vier Bögen genau auf dem Kreis, in dem der Funke trifft. Ein Quadrat zeigte in den Ecken Teilchen als getroffen, die es nicht sind. */
  reticle(b: Batch, x: number, y: number, r: number, size: number, color: string, a: number): void {
    const n = Math.max(3, Math.ceil((r * 0.9) / size));
    const seen = new Set<string>();
    for (let q = 0; q < 4; q++) for (let i = 0; i <= n; i++) {
      const at = (q + 0.5) * (Math.PI / 2) + (i / n - 0.5) * 0.9;
      // Ganze Stufen vom Zeiger aus: Der Bogen behält seine Form, wohin er auch wandert.
      const u = Math.round((Math.cos(at) * r) / size) * size;
      const v = Math.round((Math.sin(at) * r) / size) * size;
      if (!seen.has(u + '|' + v)) { seen.add(u + '|' + v); b.rect(x + u - size / 2, y + v - size / 2, size, size, color, a); }
    }
  }
  /** Vier Ecken um einen Punkt, wie im Sucher einer Kamera. r = halbe Breite. */
  corners(b: Batch, x: number, y: number, r: number, size: number, color: string, a: number): void {
    const [cx, cy, z] = [Math.round(x), Math.round(y), Math.round(r)];
    const len = Math.max(size * 2, Math.round(z * 0.4));
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      b.rect(cx + i * z - (i > 0 ? len : 0), cy + j * z - (j > 0 ? size : 0), len, size, color, a);
      b.rect(cx + i * z - (i > 0 ? size : 0), cy + j * z - (j > 0 ? len : 0), size, len, color, a);
    }
  }
  /** Leitung entlang der Punkte. part = 0..1, wie weit der Strom schon ist. */
  wire(path: [number, number][], part: number, layers: [size: number, color: string, alpha: number][]): void {
    let total = 0;
    for (let i = 1; i < path.length; i++) total += Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]);
    for (const [size, color, alpha] of layers) {
      let left = total * part;
      for (let i = 1; i < path.length && left > 0; i++) {
        const [x1, y1] = path[i - 1]!;
        const [x2, y2] = path[i]!;
        const len = Math.hypot(x2 - x1, y2 - y1);
        if (!len) continue;
        const k = Math.min(1, left / len);
        const ex = x1 + (x2 - x1) * k;
        const ey = y1 + (y2 - y1) * k;
        left -= len;
        if (Math.abs(ex - x1) > 1 && Math.abs(ey - y1) > 1) {
          // Schräg, zum Beispiel ein fliegender Pfeil: Pixel an Pixel.
          const n = Math.ceil((len * k) / Math.max(2, size * 0.6));
          for (let j = 0; j <= n; j++) this.wires.dot(x1 + ((ex - x1) * j) / n, y1 + ((ey - y1) * j) / n, size, color, alpha);
          continue;
        }
        this.wires.rect(Math.min(x1, ex) - size / 2, Math.min(y1, ey) - size / 2, Math.abs(ex - x1) + size, Math.abs(ey - y1) + size, color, alpha);
      }
    }
  }

  setWarp(on: boolean, x = 0, y = 0, r = 1, power = 0): void {
    const u = this.warpUniforms.uniforms;
    (u.uCenter as Float32Array).set([x, y]);
    u.uRadius = r;
    u.uPower = power;
    const has = !!this.scene.filters?.length;
    if (on !== has) this.scene.filters = on ? [this.warp] : [];
  }

  end(cam: { x: number; y: number; zoom: number; shade: number; flash: number; flashColor: string }): void {
    for (const b of this.batches()) b.end();
    this.scene.scale.set(cam.zoom);
    this.scene.position.set(cam.x - (this.w * (cam.zoom - 1)) / 2, cam.y - (this.h * (cam.zoom - 1)) / 2);
    this.uniforms.uniforms.uShade = cam.shade;
    const grey = Math.round(255 * (1 - cam.shade));
    for (const node of [this.cars.node, this.ground.node, this.water.river, this.water.pools]) node.tint = (grey << 16) | (grey << 8) | grey;
    // Mit weniger Details wechseln sich Stadt und Wasser ab, sonst kommt die Stadt in jedem Bild frisch.
    this.turn = !this.turn;
    const { renderer } = this.app;
    const fresh = !this.lean || this.fresh || this.turn;
    if (fresh) {
      if (this.keepKey !== this.keepShown) renderer.render({ container: this.lightsKeep.node, target: this.keepMap, clear: true });
      this.keepShown = this.keepKey;
      renderer.render({ container: this.lightRoot, target: this.lightMap, clear: true });
      renderer.render({ container: this.cityRoot, target: this.cityMap, clear: true });
    }
    if (!this.lean || this.fresh || !this.turn) this.water.render(renderer);
    this.fresh = false;
    this.flash.setSize(this.w, this.h);
    this.flash.tint = cam.flashColor;
    // Nur ein Hauch über dem ganzen Bild: Mehr legt sich als grauer Schleier über die Nacht.
    this.flash.alpha = Math.min(VEIL, cam.flash * 0.22);
    this.flash.visible = this.flash.alpha > 0.005;
    this.app.render();
  }
}
