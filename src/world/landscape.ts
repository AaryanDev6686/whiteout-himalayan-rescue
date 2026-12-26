import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { Scene } from '@babylonjs/core/scene';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { heightAt, randomSource, riverX, trailX } from './elevation';
import { makeForest } from './forest';
import type { Barrier } from '../player/physics';
import type { Materials } from './materials';

export interface Landscape {
  casters: Mesh[]; barriers: Barrier[]; doors: Record<string, Mesh>;
  warmZones: { x: number; z: number; hx: number; hz: number }[];
  signals: Record<string, Mesh>;
}
export function buildLandscape(scene: Scene, m: Materials): Landscape {
  const rand = randomSource(1947);
  const casters: Mesh[] = [], barriers: Barrier[] = [], doors: Record<string, Mesh> = {};
  const warmZones: Landscape['warmZones'] = [], signals: Record<string, Mesh> = {};
  const batches = new Map<string, Mesh[]>();
  const materials = [m.snow, m.rock, m.wood, m.ice, m.needles, m.bark, m.metal, m.orange, m.glass, m.paper, m.dark, m.jacket];
  function queue(mesh: Mesh, mat: typeof m.snow) {
    mesh.material = mat;
    const list = batches.get(mat.name) || [];
    list.push(mesh); batches.set(mat.name, list);
    return mesh;
  }
  function box(name: string, x: number, y: number, z: number, w: number, h: number, d: number, mat: typeof m.snow, solid = false) {
    const b = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, scene);
    b.position.set(x, y + h / 2, z);
    if (solid) barriers.push({ x, z, hx: w / 2, hz: d / 2 });
    return queue(b, mat);
  }
  function beam(name: string, a: Vector3, b: Vector3, radius: number, mat: typeof m.snow) {
    const delta = b.subtract(a);
    const mesh = MeshBuilder.CreateCylinder(name, { height: delta.length(), diameter: radius * 2, tessellation: 6 }, scene);
    mesh.position = a.add(b).scale(.5);
    mesh.rotationQuaternion = Quaternion.FromUnitVectorsToRef(Vector3.Up(), delta.normalize(), new Quaternion());
    return queue(mesh, mat);
  }
  function rock(name: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, mat: typeof m.snow) {
    const b = MeshBuilder.CreateIcoSphere(name, { radius: 1, subdivisions: 2, flat: true }, scene);
    b.position.set(x, y, z); b.scaling.set(sx, sy, sz); b.rotation.y = rand() * Math.PI * 2;
    return queue(b, mat);
  }
  function building(name: string, x: number, z: number, w: number, d: number, h: number, doorId: string) {
    const y = heightAt(x, z) + .2, front = z - d / 2;
    box(name + ' foundation', x, y - .7, z, w + .7, .8, d + .7, m.rock);
    box(name + ' floor', x, y, z, w, .18, d, m.wood);
    box(name + ' back wall', x, y, z + d / 2, w, h, .22, m.wood, true);
    for (const sign of [-1, 1]) {
      box(name + ' side wall', x + sign * w / 2, y, z, .22, h, d, m.wood, true);
      box(name + ' front wall', x + sign * (w / 4 + .5), y, front, w / 2 - 1, h, .22, m.wood, true);
      box(name + ' jamb', x + sign * 1.06, y, front - .08, .15, h, .28, m.metal);
      box(name + ' window frame', x + sign * w * .32, y + 1.25, front - .15, 1.25, 1.35, .16, m.metal);
      box(name + ' window', x + sign * w * .32, y + 1.38, front - .25, 1.02, 1.08, .08, m.glass);
      box(name + ' mullion', x + sign * w * .32, y + 1.38, front - .31, .055, 1.08, .05, m.metal);
      for (let k = 0; k < Math.floor(h / .32); k++) {
        box(name + ' siding', x + sign * (w / 4 + .5), y + k * .32, front - .125, w / 2 - 1, .025, .03, m.bark);
      }
    }
    box(name + ' lintel', x, y + h - .35, front, 2.2, .35, .24, m.wood);
    const door = MeshBuilder.CreateBox(name + ' door', { width: 1.94, height: h - .38, depth: .18 }, scene);
    door.position.set(x, y + (h - .38) / 2, front);
    door.material = m.wood; doors[doorId] = door; casters.push(door);
    door.setPivotPoint(new Vector3(-.97, 0, 0));
    barriers.push({ x, z: front, hx: 1, hz: .16, door: doorId });
    for (const sign of [-1, 1]) {
      const roof = box(name + ' roof', x + sign * w / 4, y + h + .12, z, w / 2 + .6, .22, d + 1.1, m.metal);
      roof.rotation.z = -sign * .22;
      const snow = box(name + ' roof snow', x + sign * w / 4, y + h + .34, z, w / 2 + .65, .25, d + 1.1, m.snow);
      snow.rotation.z = -sign * .22;
    }
    warmZones.push({ x, z, hx: w / 2 - .35, hz: d / 2 - .35 });
    const lamp = new PointLight(name + ' lamp', new Vector3(x, y + h - .45, z), scene);
    lamp.diffuse = new Color3(1, .67, .36); lamp.intensity = .65; lamp.range = 10;
  }
  // The base is open to the trail, with a briefing board at its entrance.
  building('Base Camp', -12, -29, 9, 10, 3.4, 'base-door');
  building('North Shelter', -55, 132, 10, 14, 3.5, 'shelter');
  building('Research Station', 26, 237, 13, 18, 4.3, 'station');
  function marker(id: string, x: number, z: number, kind: 'board' | 'pack' | 'panel' | 'person') {
    const y = heightAt(x, z);
    if (kind === 'board') {
      for (const s of [-1, 1]) box(id + ' post', x + s * .72, y, z, .13, 2, .13, m.wood);
      box(id + ' frame', x, y + .95, z, 1.8, 1.1, .19, m.wood);
      box(id + ' paper', x, y + 1.06, z - .11, 1.55, .87, .04, m.paper);
      for (let i = 0; i < 5; i++) box(id + ' writing', x - .12, y + 1.17 + i * .12, z - .14, 1.05 - (i % 2) * .2, .018, .015, m.dark);
    } else if (kind === 'pack') {
      box(id + ' pack', x, y + .06, z, .75, .7, .44, m.jacket);
      box(id + ' strap', x, y + .13, z - .24, .13, .57, .05, m.dark);
      rock(id + ' roll', x, y + .80, z, .49, .16, .18, m.orange);
    } else if (kind === 'panel') {
      box(id + ' console', x, y, z, .95, 1.15, .58, m.metal);
      box(id + ' display', x, y + .68, z - .31, .63, .30, .05, m.glass);
    } else {
      rock(id + ' coat', x, y + .83, z, .44, .62, .32, m.jacket);
      rock(id + ' hood', x, y + 1.42, z, .25, .28, .26, m.dark);
      for (const s of [-1, 1]) {
        beam(id + ' leg', new Vector3(x + s * .18, y + .1, z - .5), new Vector3(x + s * .15, y + .63, z), .14, m.dark);
        beam(id + ' arm', new Vector3(x + s * .40, y + .68, z - .15), new Vector3(x + s * .29, y + 1.14, z), .13, m.jacket);
      }
    }
    const beacon = MeshBuilder.CreateTorus(id + ' locator', { diameter: .36, thickness: .035, tessellation: 24 }, scene);
    beacon.position.set(x, y + (kind === 'person' ? 2 : 1.6), z);
    beacon.material = m.orange; beacon.isVisible = false; signals[id] = beacon;
  }
  marker('brief', 0, -24, 'board');
  marker('cache', -18, 52, 'pack');
  marker('log', -55, 131, 'board');
  marker('power', 26, 235, 'panel');
  marker('relay', 75, 327, 'panel');
  marker('find', 20, 388, 'person');
  // An accessible rock alcove beside the lower basin.
  {
    const x = -86, z = 171, y = heightAt(x, z) - .15;
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let j = 0; j <= 5; j++) for (let i = 0; i <= 14; i++) {
      const a = i / 14 * Math.PI, taper = 1 - j * .07;
      const rough = 1 + Math.sin(i * 2.3 + j * 1.7) * .065;
      pos.push(x + Math.cos(a) * 3.5 * taper * rough, y + Math.sin(a) * 4.4 * taper * rough, z + j * 2.5);
      uv.push(i / 4, j / 2);
      if (j < 5 && i < 14) { const n = j * 15 + i; idx.push(n, n+1, n+15, n+1, n+16, n+15); }
    }
    const normal: number[] = []; VertexData.ComputeNormals(pos, idx, normal);
    const tunnel = new Mesh('rock alcove interior', scene), vd = new VertexData();
    vd.positions = pos; vd.indices = idx; vd.normals = normal; vd.uvs = uv; vd.applyToMesh(tunnel);
    queue(tunnel, m.rock);
    for (let j = 0; j < 5; j++) {
      for (const side of [-1, 1]) {
        const xx = x + side * (4.3 + rand() * 1.3), zz = z + j * 3;
        rock('fractured cave wall', xx, y + 1.8, zz, 2.1, 3.5 + rand() * 2, 3.3, m.rock);
        barriers.push({ x: xx, z: zz, hx: 1.9, hz: 2.7 });
      }
      rock('cave crown', x + (rand() - .5) * 2, y + 5.1, z + j * 3, 4.8, 2.2, 3.2, m.rock);
      rock('crown snow', x, y + 6.6, z + j * 3, 4.3, .62, 3, m.snow);
    }
    rock('alcove rear', x, y + 1.8, z + 14, 4, 3.8, 2, m.rock);
    barriers.push({ x, z: z + 14, hx: 3.5, hz: 1.4 });
  }
  const supplyY = heightAt(3, -29);
  box('supply case', 3, supplyY, -29, .90, .58, .60, m.orange);
  box('case latch', 3, supplyY + .27, -29.31, .15, .15, .04, m.metal);
  box('light switch', 22, heightAt(22, 232) + 1.1, 232, .18, .24, .10, m.metal);
  const ty = heightAt(75, 337), tx = 75, tz = 337;
  for (let level = 0; level < 7; level++) {
    const r0 = 2.8 - level * .30, r1 = 2.8 - (level + 1) * .30;
    for (let side = 0; side < 4; side++) {
      const corners = [[-1,-1],[1,-1],[1,1],[-1,1]];
      const a = corners[side], b = corners[(side + 1) % 4];
      const p = new Vector3(tx + a[0] * r0, ty + level * 3, tz + a[1] * r0);
      const q = new Vector3(tx + a[0] * r1, ty + (level + 1) * 3, tz + a[1] * r1);
      const r = new Vector3(tx + b[0] * r1, ty + (level + 1) * 3, tz + b[1] * r1);
      beam('relay mast', p, q, .105, level % 2 ? m.orange : m.metal);
      beam('relay brace', p, r, .058, m.metal);
    }
  }
  beam('antenna', new Vector3(tx, ty + 20, tz), new Vector3(tx, ty + 25, tz), .09, m.orange);
  for (let i = 0; i < 55; i++) {
    const z = -60 + rand() * 540, x = trailX(z) + (rand() < .5 ? -1 : 1) * (3.7 + rand() * 2);
    const y = heightAt(x, z);
    rock('wind drift', x, y - .06, z, .5 + rand() * 1.3, .16 + rand() * .34, .5 + rand(), m.snow);
  }
  // Trail stakes are sparse enough to leave navigation to the landscape.
  for (let z = -8; z < 410; z += 22) {
    const x = trailX(z) - 3.4, y = heightAt(x, z);
    box('trail stake', x, y, z, .10, 1.05, .10, m.wood);
    box('stake band', x, y + .79, z, .13, .18, .13, m.orange);
  }
  for (const mat of materials) {
    const list = batches.get(mat.name);
    if (!list?.length) continue;
    const merged = Mesh.MergeMeshes(list, true, true, undefined, false, false);
    if (merged) { merged.name = 'Static ' + mat.name; merged.freezeWorldMatrix(); merged.receiveShadows = true; casters.push(merged); }
  }
  makeForest(scene, m, casters);
  makeErratics(scene, m, casters);
  makeIce(scene, m);
  makeTracks(scene, m);
  for (const [label, x, z] of [['BASE CAMP', -12, -34.3], ['NORTH SHELTER', -55, 124.7], ['RESEARCH  /  04', 26, 227.7]] as const) {
    const tex = new DynamicTexture(label + ' sign', { width: 512, height: 96 }, scene, true);
    const ctx = tex.getContext() as unknown as CanvasRenderingContext2D; ctx.fillStyle = '#26343a'; ctx.fillRect(0, 0, 512, 96);
    ctx.fillStyle = '#f2ad6c'; ctx.fillRect(0, 0, 12, 96);
    ctx.fillStyle = '#e5e8df'; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(label, 263, 63); tex.update();
    const mat = new PBRMaterial(label + ' signage', scene); mat.albedoTexture = tex; mat.roughness = .8; mat.metallic = 0;
    const sign = MeshBuilder.CreatePlane(label, { width: 2.6, height: .49 }, scene);
    sign.position.set(x, heightAt(x, z) + 2.9, z - .10); sign.material = mat;
  }
  return { casters, barriers, doors, warmZones, signals };
}

function makeErratics(scene: Scene, m: Materials, casters: Mesh[]) {
  const rand = randomSource(82139);
  const rock = MeshBuilder.CreateIcoSphere('erratics', { radius: 1, subdivisions: 2, flat: true }, scene);
  rock.material = m.rock;
  const matrices: Matrix[] = [];
  for (let i = 0; i < 900; i++) {
    const x = (rand() - .5) * 670, z = -130 + rand() * 700;
    if (Math.abs(x - trailX(z)) < 5) continue;
    const s = .25 + Math.pow(rand(), 3) * 3.4;
    matrices.push(Matrix.Compose(new Vector3(s, s * (.35 + rand() * .6), s * (.6 + rand() * .8)),
      Quaternion.RotationYawPitchRoll(rand() * 6.28, rand() * .4, rand() * .3), new Vector3(x, heightAt(x, z) - s * .18, z)));
  }
  const buffer = new Float32Array(matrices.length * 16);
  matrices.forEach((v, i) => v.copyToArray(buffer, i * 16));
  rock.thinInstanceSetBuffer('matrix', buffer, 16, true); rock.thinInstanceRefreshBoundingInfo(true);
  rock.receiveShadows = true; casters.push(rock);
}
function makeIce(scene: Scene, m: Materials) {
  const p: number[] = [], uv: number[] = [], ind: number[] = [];
  for (let i = 0; i <= 360; i++) {
    const z = -140 + i * 1.9, x = riverX(z), y = heightAt(x, z) + .25;
    const width = 3.1 + Math.sin(z * .13) * .4;
    p.push(x - width, y, z, x + width, y, z);
    uv.push(0, z / 8, 1, z / 8);
    if (i < 360) { const a = i * 2; ind.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const normals: number[] = []; VertexData.ComputeNormals(p, ind, normals);
  const mesh = new Mesh('frozen river', scene), data = new VertexData();
  data.positions = p; data.indices = ind; data.normals = normals; data.uvs = uv; data.applyToMesh(mesh);
  mesh.material = m.ice; mesh.receiveShadows = true;
}
function makeTracks(scene: Scene, m: Materials) {
  const rand = randomSource(1811), transforms: Matrix[] = [];
  for (let z = -12, step = 0; z < 390; z += .68, step++) {
    // Wind erases stretches of the expedition's tracks.
    if (Math.sin(z * .16) + Math.sin(z * .047 + 1) < -.30 || rand() < .09) continue;
    const x = trailX(z) + (step % 2 ? -.18 : .18) + (rand() - .5) * .10;
    const yaw = Math.atan2(trailX(z + .5) - trailX(z - .5), 1);
    const y = heightAt(x, z) + .028;
    const normal = new Vector3(heightAt(x - .2, z) - heightAt(x + .2, z), .4, heightAt(x, z - .2) - heightAt(x, z + .2)).normalize();
    const tilt = Quaternion.FromUnitVectorsToRef(Vector3.Up(), normal, new Quaternion());
    const rot = tilt.multiply(Quaternion.RotationYawPitchRoll(yaw + (rand() - .5) * .15, 0, 0));
    transforms.push(Matrix.Compose(new Vector3(.115, .025, .24), rot, new Vector3(x, y, z)));
  }
  const mesh = MeshBuilder.CreateSphere('wind worn footprints', { diameter: 2, segments: 5 }, scene);
  const mat = m.snow.clone('compacted snow')!;
  mat.albedoColor = new Color3(.67, .73, .77); mesh.material = mat;
  const data = new Float32Array(transforms.length * 16);
  transforms.forEach((t, i) => t.copyToArray(data, i * 16));
  mesh.thinInstanceSetBuffer('matrix', data, 16, true); mesh.thinInstanceRefreshBoundingInfo(true);
  mesh.receiveShadows = true;
}
