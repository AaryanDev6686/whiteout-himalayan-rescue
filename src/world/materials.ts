import { Color3 } from '@babylonjs/core/Maths/math.color';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Scene } from '@babylonjs/core/scene';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { randomSource } from './elevation';

// Periodic value fields keep generated maps seamless at the texture boundary.
function field(size: number, seed: number) {
  const rand = randomSource(seed), values = Float32Array.from({ length: size * size }, rand);
  return (x: number, y: number) => {
    x = ((x % size) + size) % size; y = ((y % size) + size) % size;
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = values[iy * size + ix], b = values[iy * size + (ix + 1) % size];
    const c = values[((iy + 1) % size) * size + ix], d = values[((iy + 1) % size) * size + (ix + 1) % size];
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  };
}
function maps(scene: Scene, kind: 'snow' | 'rock' | 'wood' | 'ice') {
  const size = 1024, coarse = field(16, 13), mid = field(64, 37), fine = field(256, 91);
  const micro = field(512, 141);
  const height = new Float32Array(size * size);
  const iceCells = new Float32Array(12 * 12 * 2);
  if (kind === 'ice') for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
    for (let k = 0; k < 2; k++) {
      const h = Math.sin(x * 127.1 + y * 311.7 + (k ? 17 : 3)) * 43758.5453;
      iceCells[(y * 12 + x) * 2 + k] = h - Math.floor(h);
    }
  }
  const cell = (x: number, y: number, k: number) => iceCells[((((y % 12) + 12) % 12) * 12 + ((x % 12) + 12) % 12) * 2 + k];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const tx = x * 512 / size, ty = y * 512 / size;
    const a = coarse(tx / 32, ty / 32), b = mid(tx / 8, ty / 8), c = fine(tx / 2, ty / 2);
    const grain = micro(x / 2, y / 2);
    if (kind === 'ice') {
      const u = x / size * 12 + (a - .5) * .20, v = y / size * 12 + (b - .5) * .08;
      const ix = Math.floor(u), iy = Math.floor(v);
      let first = Infinity, second = Infinity;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const cx = ix + i, cy = iy + j;
        const d = Math.hypot(cx + cell(cx, cy, 0) - u, cy + cell(cx, cy, 1) - v);
        if (d < first) { second = first; first = d; } else if (d < second) second = d;
      }
      const crack = Math.max(0, 1 - (second - first) * 34);
      height[y * size + x] = .25 + a * .24 + b * .09 + c * .025 + crack * .26;
    } else height[y * size + x] = kind === 'snow'
      ? a * .36 + b * .20 + c * .16 + grain * .045 + Math.sin((tx + ty * 3) * Math.PI / 32 + a * 5) * .11
      : kind === 'rock' ? a * .48 + b * .33 + c * .19
      : .4 + Math.sin(tx * Math.PI / 8 + coarse(tx / 32, ty / 128) * 9) * .18 + b * .13 + c * .07;
  }
  const color = new DynamicTexture(kind + ' albedo', size, scene, true);
  const normal = new DynamicTexture(kind + ' normal', size, scene, true);
  const contexts = [color.getContext(), normal.getContext()];
  const images = contexts.map(ctx => ctx.getImageData(0, 0, size, size));
  const sample = (x: number, y: number) => height[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const n = y * size + x, i = n * 4, h = height[n];
    const rgb = kind === 'snow' ? [216 + h * 35, 226 + h * 27, 232 + h * 22]
      : kind === 'rock' ? [65 + h * 80, 71 + h * 76, 76 + h * 70]
      : kind === 'ice' ? [66 + h * 100, 112 + h * 100, 135 + h * 95]
      : [69 + h * 80, 49 + h * 58, 34 + h * 39];
    for (let k = 0; k < 3; k++) images[0].data[i + k] = rgb[k];
    images[0].data[i + 3] = 255;
    const nx = (sample(x - 1, y) - sample(x + 1, y)) * 6;
    const ny = (sample(x, y - 1) - sample(x, y + 1)) * 6;
    const len = Math.hypot(nx, ny, 1);
    images[1].data[i] = (nx / len * .5 + .5) * 255;
    images[1].data[i + 1] = (ny / len * .5 + .5) * 255;
    images[1].data[i + 2] = (1 / len * .5 + .5) * 255;
    images[1].data[i + 3] = 255;
  }
  contexts.forEach((ctx, i) => ctx.putImageData(images[i], 0, 0));
  for (const t of [color, normal]) {
    t.update(); t.wrapU = Texture.WRAP_ADDRESSMODE; t.wrapV = Texture.WRAP_ADDRESSMODE; t.anisotropicFilteringLevel = 16;
  }
  normal.gammaSpace = false;
  return { color, normal };
}
export function makeMaterials(scene: Scene) {
  const snowMaps = maps(scene, 'snow'), rockMaps = maps(scene, 'rock'), woodMaps = maps(scene, 'wood'), iceMaps = maps(scene, 'ice');
  const make = (name: string, rgb: number[], roughness: number, metallic = 0) => {
    const m = new PBRMaterial(name, scene);
    m.albedoColor = new Color3(...rgb as [number, number, number]);
    m.roughness = roughness; m.metallic = metallic;
    return m;
  };
  const snow = make('wind packed snow', [1, 1, 1], .89);
  snow.albedoTexture = snowMaps.color; snow.bumpTexture = snowMaps.normal; snow.bumpTexture.level = 1.15;
  const rock = make('granite', [1, 1, 1], .95);
  rock.albedoTexture = rockMaps.color; rock.bumpTexture = rockMaps.normal; rock.bumpTexture.level = 1.2;
  const wood = make('weathered timber', [1, 1, 1], .91);
  wood.albedoTexture = woodMaps.color; wood.bumpTexture = woodMaps.normal;
  const ice = make('river ice', [1, 1, 1], .22, .08);
  ice.albedoTexture = iceMaps.color; ice.bumpTexture = iceMaps.normal; ice.bumpTexture.level = .45;
  const needles = make('pine needles', [.055, .115, .082], .96);
  needles.bumpTexture = rockMaps.normal; needles.bumpTexture.level = .32;
  const bark = make('bark', [.10, .067, .044], .94);
  const metal = make('painted steel', [.075, .105, .12], .46, .68);
  const orange = make('rescue enamel', [.65, .16, .035], .45, .3);
  const glass = make('lit windows', [.20, .26, .27], .22, .15);
  glass.emissiveColor = new Color3(.42, .22, .075);
  const paper = make('weathered paper', [.63, .54, .36], .95);
  const dark = make('rubber', [.024, .032, .038], .87);
  const jacket = make('expedition fabric', [.43, .095, .035], .9);
  return { snow, rock, wood, ice, needles, bark, metal, orange, glass, paper, dark, jacket };
}
export type Materials = ReturnType<typeof makeMaterials>;
