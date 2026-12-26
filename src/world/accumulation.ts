import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { heightAt, randomSource, trailX } from './elevation';

export class SnowAccumulation {
  private mesh;
  private locations: { x: number; y: number; z: number; width: number; length: number; yaw: number }[] = [];
  private buffer: Float32Array;
  private previous = -1;
  constructor(scene: Scene, snow: PBRMaterial) {
    const rand = randomSource(718);
    for (let i = 0; i < 160; i++) {
      const z = -35 + rand() * 465, x = trailX(z) + (rand() < .5 ? -1 : 1) * (2 + rand() * 12);
      this.locations.push({ x, y: heightAt(x, z), z, width: .3 + rand() * 1.1, length: .8 + rand() * 2.4, yaw: rand() * .55 });
    }
    this.mesh = MeshBuilder.CreateSphere('new wind deposits', { diameter: 2, segments: 6 }, scene);
    this.mesh.material = snow; this.mesh.receiveShadows = true;
    this.buffer = new Float32Array(this.locations.length * 16);
    this.update(0);
    this.mesh.thinInstanceSetBuffer('matrix', this.buffer, 16, false);
  }
  update(depth: number) {
    if (Math.abs(depth - this.previous) < .005) return;
    this.previous = depth;
    this.locations.forEach((p, i) => {
      const m = Matrix.Compose(new Vector3(p.width, .008 + depth * .85, p.length),
        Quaternion.RotationYawPitchRoll(p.yaw, 0, 0), new Vector3(p.x, p.y - .025, p.z));
      m.copyToArray(this.buffer, i * 16);
    });
    if (this.mesh.thinInstanceCount > 0) {
      this.mesh.thinInstanceBufferUpdated('matrix'); this.mesh.thinInstanceRefreshBoundingInfo(true);
    }
  }
}
