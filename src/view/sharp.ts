import { Mesh, MeshGeometry, Shader, UniformGroup, type TextureSource } from 'pixi.js';
import type { Rect } from './tiles';

/**
 * Zieht ein Bild aus Stadtpixeln auf krumme Größen groß, ohne dass Pixel mal ein, mal zwei Punkte breit werden:
 * innen glatt, nur am Rand zweier Pixel höchstens ein gemischter Bildschirmpunkt. Bei geraden Größen ist es genau das harte Pixelbild.
 */
const FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 vUV; out vec4 finalColor;
uniform sampler2D uImage; uniform float uStep;
void main(){
  ivec2 size = textureSize(uImage, 0);
  vec2 p = vUV * vec2(size) - 0.5;
  ivec2 i = ivec2(floor(p));
  vec2 f = clamp((fract(p) - 0.5) * uStep + 0.5, 0.0, 1.0);
  ivec2 last = size - 1;
  vec4 a = texelFetch(uImage, clamp(i, ivec2(0), last), 0);
  vec4 b = texelFetch(uImage, clamp(i + ivec2(1, 0), ivec2(0), last), 0);
  vec4 c = texelFetch(uImage, clamp(i + ivec2(0, 1), ivec2(0), last), 0);
  vec4 d = texelFetch(uImage, clamp(i + 1, ivec2(0), last), 0);
  finalColor = mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}`;

/** Bildschirmpunkte je Stadtpixel, gilt für alle Ebenen der Stadt. */
export const sharpness = new UniformGroup({ uStep: { value: 2, type: 'f32' } });

/** Rechtecke aus einem Bild als Netz. */
export function quads(parts: readonly Rect[], w: number, h: number): { positions: Float32Array; uvs: Float32Array; indices: Uint32Array } {
  return {
    positions: new Float32Array(parts.flatMap(([x0, y0, x1, y1]) => [x0, y0, x1, y0, x1, y1, x0, y1])),
    uvs: new Float32Array(parts.flatMap(([x0, y0, x1, y1]) => [x0 / w, y0 / h, x1 / w, y0 / h, x1 / w, y1 / h, x0 / w, y1 / h])),
    indices: new Uint32Array(parts.flatMap((_, k) => [0, 1, 2, 0, 2, 3].map((q) => q + k * 4))),
  };
}

export const sharpMesh = (vertex: string, image: TextureSource): Mesh<MeshGeometry, Shader> => new Mesh({
  geometry: new MeshGeometry(quads([[0, 0, 1, 1]], 1, 1)),
  shader: Shader.from({ gl: { vertex, fragment: FRAG, name: 'scharf' }, resources: { uImage: image, sharpness } }),
});
