import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Scene } from '@babylonjs/core/scene';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { heightAt, noise, randomSource, riverX, trailX } from './elevation';
import type { Materials } from './materials';

type Surface = { p: number[]; i: number[]; uv: number[]; c: number[] };
const surface = (): Surface => ({ p: [], i: [], uv: [], c: [] });
function meshFrom(name: string, s: Surface, scene: Scene): Mesh {
  const n: number[] = []; VertexData.ComputeNormals(s.p, s.i, n);
  const v = new VertexData();
  v.positions = s.p; v.indices = s.i; v.normals = n; v.uvs = s.uv; v.colors = s.c;
  const mesh = new Mesh(name, scene); v.applyToMesh(mesh); mesh.useVertexColors = true; mesh.hasVertexAlpha = false;
  return mesh;
}
function makePine(scene: Scene, m: Materials, seed: number, detail: boolean) {
  const r = randomSource(seed), leaves = surface(), snow = surface();
  const trunk = MeshBuilder.CreateCylinder('pine trunk', {
    height: 7.6, diameterTop: .035, diameterBottom: .46, tessellation: 7
  }, scene);
  trunk.position.y = 3.6; trunk.bakeCurrentTransformIntoVertices(); trunk.material = m.bark;
  function spray(start: Vector3, angle: number, length: number, width: number, drop: number, cover: boolean) {
    const dx = Math.cos(angle), dz = Math.sin(angle), tx = -dz, tz = dx;
    const sections = detail ? 4 : 3;
    const base = leaves.p.length / 3;
    const tops: { x: number; y: number; z: number; w: number }[] = [];
    for (let j = 0; j <= sections; j++) {
      const t = j / sections;
      const bulge = j === 0 ? .23 : j === sections ? .018 : Math.sin(t * Math.PI) * (.83 + r() * .32);
      const w = width * bulge;
      const x = start.x + dx * length * t, z = start.z + dz * length * t;
      const y = start.y - drop * t + Math.sin(t * Math.PI) * .07 + Math.pow(t, 5) * .06;
      tops.push({ x, y, z, w });
      const cross = [[0, .42], [-1, -.03], [0, -.48], [1, -.03]];
      for (let k = 0; k < 4; k++) {
        const [side, lift] = cross[k], jitter = .86 + r() * .25;
        leaves.p.push(x + tx * w * side * jitter, y + lift * w, z + tz * w * side * jitter);
        leaves.uv.push(t * 2, k / 4);
        const shade = (.68 + r() * .35) * (k === 2 ? .66 : 1);
        leaves.c.push(shade * .89, shade, shade * .91, 1);
      }
      if (j < sections) for (let k = 0; k < 4; k++) {
        const a = base + j * 4 + k, b = base + j * 4 + (k + 1) % 4;
        leaves.i.push(a, a + 4, b, b, a + 4, b + 4);
      }
    }
    if (!cover) return;
    const sb = snow.p.length / 3;
    for (let j = 0; j < tops.length; j++) {
      const t = tops[j], fade = j === 0 || j === tops.length - 1 ? .15 : .67 + r() * .17;
      const w = t.w * fade;
      for (const side of [-1, 0, 1]) {
        snow.p.push(t.x + tx * w * side, t.y + t.w * (side === 0 ? .48 : .24) + .015, t.z + tz * w * side);
        snow.uv.push(j / sections * 2, (side + 1) / 2);
        const s = .86 + r() * .13; snow.c.push(s, s, s, 1);
      }
      if (j < tops.length - 1) {
        const a = sb + j * 3;
        snow.i.push(a, a+1, a+3, a+1, a+4, a+3, a+1, a+2, a+4, a+2, a+5, a+4);
      }
    }
  }
  const tiers = detail ? 8 : 6;
  for (let level = 0; level < tiers; level++) {
    const t = level / tiers, y = 1.45 + t * 6.1;
    const count = detail ? 6 : 5, offset = r() * 6.28;
    for (let k = 0; k < count; k++) {
      const angle = offset + k * Math.PI * 2 / count + (r() - .5) * .22;
      const length = (1.82 * (1 - t) + .12) * (.78 + r() * .38);
      const start = new Vector3(0, y + (r() - .5) * .23, 0);
      spray(start, angle, length, length * .25, length * (.22 + r() * .15), r() < .65);
      if (detail && level < tiers - 2) {
        for (const side of [-1, 1]) {
          const p = start.add(new Vector3(Math.cos(angle) * length * .38, -length * .12, Math.sin(angle) * length * .38));
          spray(p, angle + side * .57, length * .52, length * .15, length * .20, r() < .25);
        }
      }
    }
  }
  const foliage = meshFrom('pine boughs', leaves, scene), caps = meshFrom('snow on boughs', snow, scene);
  foliage.material = m.needles; caps.material = m.snow;
  return [trunk, foliage, caps];
}
export function makeForest(scene: Scene, m: Materials, casters: Mesh[]) {
  const rand = randomSource(82139);
  const cells = new Map<string, { detail: boolean; variant: number; matrices: Matrix[] }>();
  for (let i = 0; i < 7300; i++) {
    const x = (rand() - .5) * 850, z = -155 + rand() * 740;
    if (Math.abs(x - trailX(z)) < 8 || Math.abs(x - riverX(z)) < 9 ||
      (Math.abs(x + 55) < 12 && Math.abs(z - 132) < 14) ||
      (Math.abs(x - 26) < 18 && Math.abs(z - 237) < 18) ||
      (Math.abs(x - 75) < 12 && Math.abs(z - 337) < 15) ||
      (Math.abs(x + 86) < 12 && Math.abs(z - 178) < 16) || z > 420) continue;
    const y = heightAt(x, z);
    if (y > 105 || Math.abs(heightAt(x + 2, z) - y) > 2 ||
      rand() > .3 + noise(x * .025, z * .025) * .66) continue;
    const detail = Math.abs(x) < 100, variant = Math.floor(rand() * 2);
    const key = [Math.floor(x / 150), Math.floor(z / 150), detail, variant].join('/');
    if (!cells.has(key)) cells.set(key, { detail, variant, matrices: [] });
    const scale = .62 + rand() * 1.04;
    cells.get(key)!.matrices.push(Matrix.Compose(new Vector3(scale * (.82 + rand() * .3), scale, scale),
      Quaternion.RotationYawPitchRoll(rand() * Math.PI * 2, 0, 0), new Vector3(x, y - .25, z)));
  }
  for (const detail of [false, true]) for (let variant = 0; variant < 2; variant++) {
    const prototypes = makePine(scene, m, 891 + variant * 43, detail);
    for (const [key, cell] of cells) {
      if (cell.detail !== detail || cell.variant !== variant) continue;
      const buffer = new Float32Array(cell.matrices.length * 16);
      cell.matrices.forEach((v, i) => v.copyToArray(buffer, i * 16));
      for (const source of prototypes) {
        const mesh = source.clone(source.name + ' / ' + key, null, true)!;
        mesh.makeGeometryUnique();
        mesh.thinInstanceSetBuffer('matrix', buffer, 16, true); mesh.thinInstanceRefreshBoundingInfo(true);
        mesh.receiveShadows = true; mesh.freezeWorldMatrix();
        if (detail) casters.push(mesh);
      }
    }
    for (const source of prototypes) source.dispose();
  }
}
