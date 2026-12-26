import { Constants } from '@babylonjs/core/Engines/constants';
import { RawCubeTexture } from '@babylonjs/core/Materials/Textures/rawCubeTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Scene } from '@babylonjs/core/scene';
import { noise } from '../world/elevation';
// A locally generated, low-frequency environment for PBR reflections.
export function makeEnvironmentMap(scene: Scene) {
  const size = 128, faces: Uint8Array[] = [];
  for (let face = 0; face < 6; face++) {
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const u = (x + .5) / size * 2 - 1, v = (y + .5) / size * 2 - 1;
      const dirs = [[1,-v,-u],[-1,-v,u],[u,1,v],[u,-1,-v],[u,-v,1],[-u,-v,-1]];
      let [dx, dy, dz] = dirs[face];
      const len = Math.hypot(dx, dy, dz); dx /= len; dy /= len; dz /= len;
      const angle = Math.atan2(dz, dx);
      const ridge = .04 + .18 * noise(Math.cos(angle) * 4 + 10, Math.sin(angle) * 4) +
        .09 * noise(Math.cos(angle) * 12 + 10, Math.sin(angle) * 12);
      let r: number, g: number, b: number;
      if (dy < ridge) {
        const t = Math.max(0, -dy);
        r = 120 + 38 * t; g = 140 + 35 * t; b = 153 + 32 * t;
      } else {
        const t = Math.min(1, dy);
        r = 183 - 96 * t; g = 202 - 69 * t; b = 211 - 41 * t;
        const sun = Math.pow(Math.max(0, dx * -.48 + dy * .40 + dz * .76), 64);
        r += 65 * sun; g += 43 * sun; b += 20 * sun;
      }
      const i = (y * size + x) * 4;
      data[i] = Math.min(255, r); data[i + 1] = Math.min(255, g); data[i + 2] = Math.min(255, b); data[i + 3] = 255;
    }
    faces.push(data);
  }
  const cube = new RawCubeTexture(scene, faces, size, Constants.TEXTUREFORMAT_RGBA, Constants.TEXTURETYPE_UNSIGNED_BYTE, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  cube.name = 'Procedural alpine environment'; cube.gammaSpace = true;
  scene.environmentTexture = cube; scene.environmentIntensity = .55;
  return cube;
}
