import { OBJECTIVES, advanceMission, type GameState } from './model.ts';
import { heightAt } from '../world/elevation.ts';
export interface Target { id: string; label: string; x: number; z: number; range: number; y: number }
export function findTarget(state: GameState, eyeY: number, yaw: number, pitch: number): Target | null {
  const candidates: Target[] = [];
  for (const o of OBJECTIVES) {
    if (o.id !== OBJECTIVES[state.mission]?.id) continue;
    candidates.push({ ...o.point, id: o.id, label: o.label, range: o.range, y: heightAt(o.point.x, o.point.z) + (o.id === 'cache' ? .65 : 1.35) });
  }
  if (!state.opened.includes('supplies')) candidates.push({ id: 'supplies', label: 'Open supply case', x: 3, z: -29, range: 3, y: heightAt(3, -29) + .55 });
  candidates.push({ id: 'base-door', label: state.opened.includes('base-door') ? 'Close base door' : 'Open base door', x: -12, z: -34, range: 3.5, y: heightAt(-12, -34) + 1.4 });
  if (state.opened.includes('power')) candidates.push({ id: 'light-switch', label: 'Toggle station lights', x: 22, z: 232, range: 3, y: heightAt(22, 232) + 1.2 });
  const dir = { x: Math.sin(yaw) * Math.cos(pitch), y: -Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) };
  let best: Target | null = null, score = Infinity;
  for (const t of candidates) {
    const dx = t.x - state.position.x, dy = t.y - eyeY, dz = t.z - state.position.z;
    const distance = Math.hypot(dx, dy, dz);
    if (distance > t.range || distance < .01) continue;
    const dot = (dx * dir.x + dy * dir.y + dz * dir.z) / distance;
    if (dot < .40) continue;
    const s = distance / Math.max(.4, dot);
    if (s < score) { score = s; best = t; }
  }
  return best;
}
export function interact(state: GameState, target: Target): string {
  if (target.id === 'supplies') {
    state.opened.push('supplies');
    if (!state.inventory.includes('medkit')) state.inventory.push('medkit');
    return 'Supply case opened. Medical supplies checked.';
  }
  if (target.id === 'base-door' || target.id === 'light-switch') {
    if (state.opened.includes(target.id)) state.opened = state.opened.filter(x => x !== target.id);
    else state.opened.push(target.id);
    return target.id === 'base-door' ? 'Base door moved.' : 'Station lights switched.';
  }
  return advanceMission(state, target.id) || 'The equipment is missing the required component.';
}
