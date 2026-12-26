import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { clamp, type GameState } from '../systems/model';
import { type Action, type Settings } from '../systems/settings';
import { heightAt } from '../world/elevation';
import { canMove, type Barrier } from './physics';

export class Player {
  camera: FreeCamera;
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private vx = 0; private vz = 0; private vy = 0; private jumpHeight = 0;
  private bob = 0; private eyeHeight = 1.68;
  private hands: TransformNode;
  active = false;
  constructor(private scene: Scene, private settings: Settings) {
    this.camera = new FreeCamera('rescue specialist', new Vector3(0, 2, -32), scene);
    this.camera.minZ = .04; this.camera.maxZ = 6500; this.camera.fov = 1.13;
    this.camera.inputs.clear(); scene.activeCamera = this.camera;
    this.hands = this.makeHands();
    window.addEventListener('keydown', e => {
      if (!this.active || e.repeat) return;
      this.keys.add(e.code); this.pressed.add(e.code);
      if (Object.values(this.settings.keys).includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.clear());
    document.addEventListener('mousemove', e => {
      if (!this.active || (document.pointerLockElement !== scene.getEngine().getRenderingCanvas() && e.buttons !== 1)) return;
      this.look(e.movementX, e.movementY);
    });
  }
  private look(dx: number, dy: number) {
    this.yaw += dx * this.settings.sensitivity;
    this.pitch = clamp(this.pitch + dy * this.settings.sensitivity, -1.48, 1.48);
  }
  yaw = 0; pitch = 0;
  clear() { this.keys.clear(); this.pressed.clear(); this.vx = this.vz = 0; }
  down(a: Action) { return this.keys.has(this.settings.keys[a]); }
  consume(a: Action) {
    const k = this.settings.keys[a];
    if (!this.pressed.has(k)) return false;
    this.pressed.delete(k); return true;
  }
  sync(state: GameState) { this.yaw = state.yaw; this.pitch = state.pitch; this.jumpHeight = this.vy = 0; this.clear(); }
  update(dt: number, state: GameState, barriers: Barrier[]) {
    const forward = Number(this.down('forward')) - Number(this.down('back'));
    const strafe = Number(this.down('right')) - Number(this.down('left'));
    const length = Math.hypot(forward, strafe) || 1;
    const moving = forward !== 0 || strafe !== 0;
    const crouch = this.down('crouch');
    const sprint = moving && this.down('sprint') && !crouch && state.condition.stamina > 2;
    const speed = crouch ? 1.6 : sprint ? 6.4 : 3.35;
    const tx = (Math.sin(this.yaw) * forward + Math.cos(this.yaw) * strafe) / length * speed;
    const tz = (Math.cos(this.yaw) * forward - Math.sin(this.yaw) * strafe) / length * speed;
    const blend = 1 - Math.exp(-dt * (moving ? 10 : 14));
    this.vx += (tx - this.vx) * blend; this.vz += (tz - this.vz) * blend;
    const p = state.position;
    const nx = clamp(p.x + this.vx * dt, -145, 145);
    const nz = clamp(p.z + this.vz * dt, -72, 455);
    if (canMove(nx, p.z, p.x, p.z, state.opened, barriers)) p.x = nx;
    if (canMove(p.x, nz, p.x, p.z, state.opened, barriers)) p.z = nz;
    if (this.consume('jump') && this.jumpHeight <= 0 && !crouch && state.condition.stamina > 8) this.vy = 5.2;
    this.vy -= 15 * dt; this.jumpHeight = Math.max(0, this.jumpHeight + this.vy * dt);
    if (this.jumpHeight === 0 && this.vy < 0) this.vy = 0;
    p.y = heightAt(p.x, p.z);
    this.eyeHeight += ((crouch ? 1.06 : 1.68) - this.eyeHeight) * (1 - Math.exp(-dt * 12));
    if (moving && this.jumpHeight < .05) this.bob += dt * (sprint ? 12 : 8.3);
    const bob = moving ? Math.sin(this.bob) * (sprint ? .032 : .019) : 0;
    this.camera.position.set(p.x, p.y + this.eyeHeight + this.jumpHeight + bob, p.z);
    this.camera.rotation.set(this.pitch, this.yaw, moving ? Math.cos(this.bob * .5) * .006 : 0);
    this.hands.position.set(moving ? Math.cos(this.bob * .5) * .007 : 0, bob * .7, 0);
    this.hands.setEnabled(this.settings.hands && this.active);
    state.yaw = this.yaw; state.pitch = this.pitch;
    return { effort: sprint ? 1 : 0, moving, step: moving && this.jumpHeight < .05 ? this.bob : -1 };
  }
  preview(position: Vector3, target: Vector3) {
    this.camera.position.copyFrom(position); this.camera.setTarget(target); this.hands.setEnabled(false);
  }
  place(state: GameState) {
    this.yaw = state.yaw; this.pitch = state.pitch;
    this.camera.position.set(state.position.x, heightAt(state.position.x, state.position.z) + 1.68, state.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }
  private makeHands() {
    const root = new TransformNode('first person equipment', this.scene); root.parent = this.camera;
    const glove = new StandardMaterial('insulated gloves', this.scene); glove.diffuseColor = new Color3(.045, .055, .058);
    const sleeve = new StandardMaterial('shell fabric', this.scene); sleeve.diffuseColor = new Color3(.30, .075, .026);
    const casing = new StandardMaterial('radio casing', this.scene); casing.diffuseColor = new Color3(.065, .074, .077);
    const screen = new StandardMaterial('radio display', this.scene); screen.emissiveColor = new Color3(.13, .31, .28);
    const part = (name: string, x: number, y: number, z: number, w: number, h: number, d: number, mat: StandardMaterial) => {
      const b = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, this.scene);
      b.parent = root; b.position.set(x, y, z); b.material = mat; b.isPickable = false; b.renderingGroupId = 2; return b;
    };
    for (const s of [-1, 1]) {
      const arm = part('jacket sleeve', s * .43, -.43, .47, .19, .20, .45, sleeve);
      arm.rotation.x = -.25; arm.rotation.y = s * -.26;
      const hand = MeshBuilder.CreateSphere('gloved hand', { diameter: 1, segments: 10 }, this.scene);
      hand.parent = root; hand.position.set(s * .32, -.30, .64); hand.scaling.set(.15, .16, .22);
      hand.material = glove; hand.renderingGroupId = 2; hand.isPickable = false;
    }
    const radio = part('handheld radio', .27, -.24, .64, .13, .21, .07, casing);
    radio.rotation.x = -.20; radio.rotation.y = -.15;
    part('radio screen', .27, -.20, .598, .095, .064, .008, screen);
    part('radio aerial', .32, -.07, .64, .012, .17, .012, casing);
    for (let i = 0; i < 3; i++) part('radio key', .24 + i * .03, -.26, .595, .017, .018, .009, glove);
    this.scene.setRenderingAutoClearDepthStencil(2, true, true, true);
    root.setEnabled(false); return root;
  }
}
