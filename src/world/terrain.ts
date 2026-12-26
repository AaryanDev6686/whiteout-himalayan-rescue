import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { clamp } from '../systems/model';
import { heightAt, fbm, trailX } from './elevation';
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
function axis(lo: number, hi: number, innerLo: number, innerHi: number) {
  const out: number[] = [];
  for (let n = lo; n < innerLo; n += 12) out.push(n);
  for (let n = innerLo; n < innerHi; n += 2) out.push(n);
  for (let n = innerHi; n <= hi; n += 12) out.push(n);
  return out;
}
export function makeTerrain(scene: Scene): Mesh {
  const xs = axis(-1800, 1800, -180, 180), zs = axis(-900, 1900, -120, 500);
  const positions: number[] = [], indices: number[] = [], uv: number[] = [], colors: number[] = [];
  for (let j = 0; j < zs.length; j++) for (let i = 0; i < xs.length; i++) {
    const x = xs[i], z = zs[j], y = heightAt(x, z);
    positions.push(x, y, z);
    uv.push((x + y * .22) / 9, (z + y * .35) / 9);
    const slope = Math.hypot(heightAt(x + 2, z) - y, heightAt(x, z + 2) - y) / 2;
    const rock = smooth(.65, 1.65, slope);
    const grain = fbm(x * .13, z * .13);
    const path = (1 - smooth(1.3, 3.8, Math.abs(x - trailX(z)))) * (z > -40 && z < 410 ? .10 : 0);
    const s = .78 + grain * .20 - path;
    colors.push(s * (1 - rock * .67), s * (1 - rock * .65), s * (1 - rock * .62), 1);
    if (i < xs.length - 1 && j < zs.length - 1) {
      const a = j * xs.length + i, b = a + 1, c = a + xs.length, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  const mesh = new Mesh('glacial valley', scene);
  const data = new VertexData();
  data.positions = positions; data.indices = indices; data.normals = normals; data.uvs = uv; data.colors = colors;
  data.applyToMesh(mesh);
  mesh.useVertexColors = true; mesh.hasVertexAlpha = false; mesh.freezeWorldMatrix();
  return mesh;
}
