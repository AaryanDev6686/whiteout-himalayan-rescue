import './ui/style.css';
import { Interface } from './ui/interface';
import { checkGPU } from './engine/compatibility';
import { readSettings, writeSettings, defaults } from './systems/settings';
import { initialState, OBJECTIVES, stepCondition, type GameState } from './systems/model';
import { loadGame, saveGame } from './systems/storage';
import { Soundscape } from './audio/soundscape';
import type { Renderer } from './engine/renderer';

const settings = readSettings();
const ui = new Interface(settings);
const sound = new Soundscape(settings);
const canvas = document.querySelector<HTMLCanvasElement>('#world')!;
let renderer: Renderer | null = null;
let state: GameState = initialState();
let mapDrawer: ((canvas: HTMLCanvasElement, state: GameState) => void) | null = null;
let lastStep = -1, uiClock = 0, saveClock = 0, previewClock = 0, lamp = false;
let debug = false, diag: HTMLDivElement | null = null, started = false;

function release() {
  if (renderer) { renderer.player.active = false; renderer.player.clear(); }
  if (document.pointerLockElement) document.exitPointerLock();
}
function pause() { ui.pause(); release(); }
function resume() {
  if (!renderer) return;
  ui.game(); renderer.player.active = true; renderer.player.sync(state);
  renderer.player.place(state);
  void sound.start().catch(() => ui.toast('Audio could not be started in this browser.'));
  try {
    const request = canvas.requestPointerLock();
    if (request && typeof request.catch === 'function') request.catch(() => ui.toast('Mouse lock unavailable. Hold the left mouse button to look.'));
  } catch { ui.toast('Mouse lock unavailable. Hold the left mouse button to look.'); }
}
function title() { release(); ui.menu(!!loadGame()); }
function save() { ui.toast(saveGame(state)); }
async function initialize() {
  if (renderer) { title(); return; }
  ui.loading('Checking WebGPU adapter');
  const check = await checkGPU();
  if (!check.ok) { ui.error(check.detail); return; }
  try {
    const stage = document.querySelector('#load-text');
    if (stage) stage.textContent = 'Loading field systems';
    await bindInteractions();
    const [{ Renderer }, { drawMap }] = await Promise.all([import('./engine/renderer'), import('./ui/map')]);
    mapDrawer = drawMap;
    const progress = (s: string) => { const el = document.querySelector('#load-text'); if (el) el.textContent = s; };
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    renderer = await Renderer.create(canvas, settings, progress);
    const r = renderer;
    r.preview(0);
    let elapsed = 0;
    r.engine.onContextLostObservable.add(() => {
      release(); ui.error('The WebGPU device was lost. Reload the page to reinitialize the renderer.');
    });
    r.engine.runRenderLoop(() => {
      try {
        const rawDt = Math.max(.001, r.engine.getDeltaTime() / 1000);
        const dt = Math.min(.05, rawDt);
        elapsed += dt; previewClock += dt;
        if (ui.screen === 'menu') r.preview(previewClock);
        if (ui.screen === 'game') {
          const player = r.player;
          if (player.consume('map')) { openMap(); }
          else if (player.consume('inventory')) { ui.inventory(state); release(); }
          else {
            const motion = player.update(dt, state, r.landscape.barriers);
            const indoor = r.landscape.warmZones.some(b => Math.abs(state.position.x - b.x) < b.hx && Math.abs(state.position.z - b.z) < b.hz);
            state.elapsed += dt;
            const weather = r.atmosphere.update(state.elapsed, player.camera.position, true);
            state.snowDepth = Math.min(.18, state.snowDepth + dt * weather.snow * weather.snow * .00035);
            r.accumulation.update(state.snowDepth);
            state.condition = stepCondition(state.condition, dt, motion.effort, indoor ? 0 : 1, weather.snow);
            r.updateObjects(state.opened, dt);
            const target = findInteraction(r);
            if (player.consume('interact') && target) {
              const message = performInteraction(target);
              sound.radio(); saveGame(state);
              if (state.mission >= OBJECTIVES.length) { ui.ending(true); release(); }
              else if (state.mission > 0 && target.id === OBJECTIVES[state.mission - 1]?.id) {
                ui.report(OBJECTIVES[state.mission - 1].title, message); release();
              } else ui.toast(message);
            }
            if (player.consume('heal')) {
              if (state.inventory.includes('medkit') && state.condition.health < 100) {
                state.inventory = state.inventory.filter(i => i !== 'medkit');
                state.condition.health = Math.min(100, state.condition.health + 35); ui.toast('Medical kit applied.');
              } else ui.toast('No medical treatment needed or no kit available.');
            }
            if (player.consume('light')) { lamp = !lamp; r.headlamp.setEnabled(lamp); ui.toast('Headlamp ' + (lamp ? 'on.' : 'off.')); }
            const step = motion.step < 0 ? -1 : Math.floor(motion.step / Math.PI);
            if (step >= 0 && step !== lastStep) { sound.footstep(); lastStep = step; }
            if (step < 0) lastStep = -1;
            sound.update(weather.snow, indoor, true);
            sound.fieldAudio(dt, motion.effort, state.condition.warmth, state.position.x, player.camera.position.y,
              state.position.z, player.yaw, state.opened.includes('power'));
            uiClock += dt; saveClock += dt;
            if (uiClock > .12) { ui.update(state, weather.kind, player.yaw, target?.label || ''); uiClock = 0; }
            if (saveClock > 30) { saveGame(state); saveClock = 0; }
            if (state.condition.health <= 0) { ui.ending(false); release(); }
          }
        } else {
          r.atmosphere.update(state.elapsed + elapsed * .3, r.player.camera.position, false);
          sound.update(.4, false, false);
        }
        if (debug && diag && Math.floor(elapsed * 4) !== Math.floor((elapsed - dt) * 4)) {
          diag.textContent = 'WebGPU  |  ' + r.metrics.report() + '  |  ' + r.scene.getActiveMeshes().length +
            ' active meshes  |  ' + Math.round(r.engine.getRenderWidth()) + ' × ' + Math.round(r.engine.getRenderHeight());
        }
        const renderStart = performance.now();
        r.scene.render();
        r.metrics.record(rawDt, performance.now() - renderStart);
      } catch (e) {
        console.error(e); release(); ui.error('Rendering stopped. ' + String(e)); r.engine.stopRenderLoop();
      }
    });
    // The menu can display as shaders compile. Babylon draws only ready materials.
    started = true; title();
  } catch (e) { console.error(e); ui.error('WebGPU initialization failed. ' + String(e)); }
}

// Lazy references are populated with the renderer to keep preflight lightweight.
let findInteraction: (r: Renderer) => import('./systems/interactions').Target | null;
let performInteraction: (t: import('./systems/interactions').Target) => string;
async function bindInteractions() {
  const m = await import('./systems/interactions');
  findInteraction = r => m.findTarget(state, r.player.camera.position.y, r.player.yaw, r.player.pitch);
  performInteraction = t => m.interact(state, t);
}
function openMap() { if (mapDrawer) { ui.map(state, mapDrawer); release(); } }
function back() {
  if (ui.screen === 'settings') {
    if (ui.settingsFrom === 'pause') ui.pause(); else title();
  } else if (['map', 'inventory', 'report', 'journal'].includes(ui.screen)) resume();
}
ui.onSettings = () => {
  if (!writeSettings(settings)) ui.toast('Settings could not be saved in browser storage.');
  renderer?.applySettings(settings); ui.refreshKeys();
};
ui.onAction = action => {
  switch (action) {
    case 'initialize': case 'retry':
      if (!started) void initialize().catch(e => ui.error(String(e)));
      else location.reload();
      break;
    case 'new':
      state = initialState(); lamp = false; renderer?.headlamp.setEnabled(false); saveClock = 0; resume(); break;
    case 'continue': {
      const loaded = loadGame();
      if (!loaded) { ui.toast('No valid save is available.'); title(); break; }
      state = loaded; lamp = false; renderer?.headlamp.setEnabled(false); resume(); break;
    }
    case 'resume': case 'close': if (action === 'close') back(); else resume(); break;
    case 'journal': ui.journal(state); break;
    case 'save': save(); break;
    case 'main': title(); break;
    case 'settings': ui.settingsFrom = ui.screen; ui.settingsPage(); break;
    case 'back': back(); break;
    case 'defaults': Object.assign(settings, defaults()); ui.onSettings(); ui.settingsPage(); break;
  }
};
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && ui.screen === 'game') pause();
});
window.addEventListener('keydown', e => {
  if (e.code === 'F3' && renderer) {
    e.preventDefault(); debug = !debug;
    if (!diag) { diag = document.createElement('div'); diag.className = 'diagnostics'; document.body.append(diag); }
    diag.hidden = !debug; return;
  }
  if (e.code === 'Escape' && ui.screen === 'game') { e.preventDefault(); pause(); }
  else if (e.code === 'Escape' && ['settings','map','inventory','report','journal'].includes(ui.screen)) back();
  else if ((ui.screen === 'map' && e.code === settings.keys.map) ||
    (ui.screen === 'inventory' && e.code === settings.keys.inventory)) back();
});
window.addEventListener('error', e => { console.error('WHITEOUT:', e.message); });
window.addEventListener('whiteout-gpu-error', e => {
  release(); ui.error('WebGPU rendering error. ' + (e as CustomEvent<string>).detail);
});
ui.preflight();
