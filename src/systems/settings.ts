import { clamp } from './model';
export const DEFAULT_KEYS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', sprint: 'ShiftLeft',
  crouch: 'ControlLeft', jump: 'Space', interact: 'KeyE', map: 'KeyM',
  inventory: 'KeyI', heal: 'KeyH', light: 'KeyF'
};
export type Action = keyof typeof DEFAULT_KEYS;
export interface Settings {
  sensitivity: number; volume: number; ambience: number; music: number;
  quality: 'high' | 'cinematic'; effects: boolean; hands: boolean; keys: typeof DEFAULT_KEYS;
}
export const defaults = (): Settings => ({
  sensitivity: .0022, volume: .7, ambience: .8, music: .3,
  quality: 'high', effects: true, hands: true, keys: { ...DEFAULT_KEYS }
});
export function readSettings(): Settings {
  const d = defaults();
  try {
    const raw = JSON.parse(localStorage.getItem('whiteout.settings.v1') || '{}');
    for (const key of ['sensitivity', 'volume', 'ambience', 'music'] as const) {
      if (typeof raw[key] === 'number' && Number.isFinite(raw[key]))
        d[key] = clamp(raw[key], key === 'sensitivity' ? .0005 : 0, key === 'sensitivity' ? .008 : 1);
    }
    if (raw.quality === 'cinematic') d.quality = 'cinematic';
    if (typeof raw.effects === 'boolean') d.effects = raw.effects;
    if (typeof raw.hands === 'boolean') d.hands = raw.hands;
    for (const a of Object.keys(DEFAULT_KEYS) as Action[]) {
      if (typeof raw.keys?.[a] === 'string' && /^[A-Za-z0-9]{1,24}$/.test(raw.keys[a])) d.keys[a] = raw.keys[a];
    }
  } catch { /* Defaults remain available when storage is inaccessible. */ }
  return d;
}
export function writeSettings(s: Settings): boolean {
  try { localStorage.setItem('whiteout.settings.v1', JSON.stringify(s)); return true; } catch { return false; }
}
export function keyName(code: string) {
  return code.replace(/^Key/, '').replace(/^Digit/, '').replace('Left', ' L').replace('Right', ' R').replace('Control', 'Ctrl');
}
