import { heightAt } from '../world/elevation.ts';
export interface Barrier { x: number; z: number; hx: number; hz: number; door?: string }
export function canMove(x: number, z: number, fromX: number, fromZ: number, opened: string[], barriers: Barrier[]) {
  if (barriers.some(b => (!b.door || !opened.includes(b.door)) &&
    Math.abs(x - b.x) < b.hx + .32 && Math.abs(z - b.z) < b.hz + .32)) return false;
  return Math.abs(heightAt(x, z) - heightAt(fromX, fromZ)) < .55;
}
