import { validateSave, type GameState } from './model';
const KEY = 'whiteout.save.v1';
export function saveGame(state: GameState): string {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return 'Progress saved on this browser.';
  } catch { return 'Save failed. Browser storage may be unavailable or full.'; }
}
export function loadGame(): GameState | null {
  try {
    const data = localStorage.getItem(KEY);
    return data ? validateSave(JSON.parse(data)) : null;
  } catch { return null; }
}
