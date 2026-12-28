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
  // Die Grafikkarte mischt selbst: Wir schieben den Punkt in die Mitte des Pixels, außer kurz vor dem Rand. Ein Griff ins Bild statt vier.
  vec2 size = vec2(textureSize(uImage, 0));
  vec2 p = vUV * size - 0.5;
  vec2 i = floor(p);
  finalColor = texture(uImage, (i + 0.5 + clamp((p - i - 0.5) * uStep + 0.5, 0.0, 1.0)) / size);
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

/** Das Bild muss weich abgetastet sein (scaleMode linear). */
export const sharpMesh = (vertex: string, image: TextureSource): Mesh<MeshGeometry, Shader> => new Mesh({
  geometry: new MeshGeometry(quads([[0, 0, 1, 1]], 1, 1)),
  shader: Shader.from({ gl: { vertex, fragment: FRAG, name: 'scharf' }, resources: { uImage: image, sharpness } }),
});
