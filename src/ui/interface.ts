import { OBJECTIVES, localMinutes, type GameState, type WeatherKind } from '../systems/model';
import { DEFAULT_KEYS, keyName, type Action, type Settings } from '../systems/settings';

export type Screen = 'preflight' | 'loading' | 'menu' | 'pause' | 'settings' | 'map' | 'inventory' | 'report' | 'journal' | 'complete' | 'dead' | 'error' | 'game';
const emblem = '<svg viewBox="0 0 48 40" fill="none" aria-hidden="true"><path d="M2 34 17 8l8 14 5-9 16 21H2Z" stroke="currentColor" stroke-width="2"/><path d="m10 24 7-5 5 5 5-5 10 15" stroke="currentColor" stroke-width="2"/></svg>';
const brand = '<div class="brand"><span class="brand-mark">' + emblem + '</span><span>ALPINE RESPONSE<small>FIELD OPERATIONS</small></span></div>';
const btn = (action: string, text: string, style = '') => '<button class="action ' + style + '" data-action="' + action + '">' + text + '</button>';
const labels: Record<Action, string> = {
  forward: 'Move forward', back: 'Move backward', left: 'Strafe left', right: 'Strafe right',
  sprint: 'Sprint', crouch: 'Crouch', jump: 'Jump', interact: 'Interact', map: 'Navigation map',
  inventory: 'Equipment', heal: 'Use medical kit', light: 'Headlamp'
};
export class Interface {
  private root = document.querySelector<HTMLDivElement>('#app')!;
  private overlay: HTMLDivElement;
  private hud: HTMLDivElement;
  private toastTimer = 0;
  private capture: Action | null = null;
  screen: Screen = 'preflight';
  settingsFrom: Screen = 'menu';
  onAction: (action: string) => void = () => {};
  onSettings: () => void = () => {};
  constructor(public settings: Settings) {
    this.root.innerHTML = '<div id="hud" hidden></div><div id="overlay"></div><div id="toast" role="status"></div>';
    this.overlay = this.root.querySelector('#overlay')!;
    this.hud = this.root.querySelector('#hud')!;
    this.hud.innerHTML =
      '<div class="hud-top"><div class="mission-box"><div class="eyebrow"><i></i> CURRENT OBJECTIVE</div><strong id="objective"></strong><span id="hint"></span></div>' +
      '<div class="compass"><div id="compass-ticks"></div><b id="heading"></b></div><div class="weather"><span id="weather"></span><small id="clock"></small></div></div>' +
      '<div class="reticle"></div><div id="prompt"></div>' +
      '<div class="hud-bottom"><div class="vitals"><div><span>HEALTH</span><b id="health-value"></b></div><em><i id="health-bar"></i></em>' +
      '<div><span>WARMTH</span><b id="warmth-value"></b></div><em><i id="warmth-bar"></i></em></div>' +
      '<div class="stamina"><div><span>STAMINA</span><b id="stamina-value"></b></div><em><i id="stamina-bar"></i></em></div></div>' +
      '<div class="key-hints" id="key-hints"></div>';
    this.root.addEventListener('click', e => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (!el || (el as HTMLButtonElement).disabled) return;
      const action = el.dataset.action!;
      if (action.startsWith('bind:')) {
        this.capture = action.slice(5) as Action; el.textContent = 'Press a key…'; return;
      }
      this.onAction(action);
    });
    this.root.addEventListener('input', e => {
      const el = e.target as HTMLInputElement;
      if (el.dataset.setting) {
        const key = el.dataset.setting as 'sensitivity' | 'volume' | 'ambience' | 'music';
        this.settings[key] = Number(el.value);
        const out = this.root.querySelector<HTMLElement>('[data-output="' + key + '"]');
        if (out) out.textContent = key === 'sensitivity' ? this.settings[key].toFixed(4) : Math.round(this.settings[key] * 100) + '%';
        this.onSettings();
      }
    });
    this.root.addEventListener('change', e => {
      const el = e.target as HTMLInputElement;
      if (el.id === 'quality') this.settings.quality = el.value === 'cinematic' ? 'cinematic' : 'high';
      else if (el.id === 'effects') this.settings.effects = el.checked;
      else if (el.id === 'hands') this.settings.hands = el.checked;
      else return;
      this.onSettings();
    });
    window.addEventListener('keydown', e => {
      if (!this.capture) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const a = this.capture; this.capture = null;
      if (e.code !== 'Escape' && /^[A-Za-z0-9]{1,24}$/.test(e.code)) {
        const other = (Object.keys(DEFAULT_KEYS) as Action[]).find(k => this.settings.keys[k] === e.code);
        if (other && other !== a) this.settings.keys[other] = this.settings.keys[a];
        this.settings.keys[a] = e.code; this.onSettings();
      }
      this.settingsPage();
    }, true);
    this.refreshKeys();
  }
  private show(screen: Screen, html: string) {
    this.screen = screen; this.capture = null;
    this.overlay.className = 'overlay ' + screen;
    this.overlay.innerHTML = html;
    this.overlay.hidden = screen === 'game'; this.hud.hidden = screen !== 'game';
    document.body.dataset.screen = screen;
  }
  preflight() {
    this.show('preflight', '<header>' + brand + '<span class="edition">SYSTEM CHECK / 01</span></header>' +
      '<main class="hero"><div class="eyebrow"><i></i> HIMALAYAN RESCUE OPERATION</div><h1>WHITEOUT</h1>' +
      '<p class="subtitle">HIMALAYAN RESCUE</p><p class="intro">A storm has cut off the northern valley. Enter the mountains and bring the missing expedition home.</p>' +
      '<div class="spec"><strong>RENDERING REQUIREMENTS</strong><span>WebGPU desktop browser · RTX 4080 class</span><span>16 GB VRAM · 64 GB RAM · 8-core CPU</span></div>' +
      btn('initialize', 'Initialize WebGPU <span>↗</span>', 'primary') + '</main>' +
      '<footer><span>FIELD SYSTEMS / WHITEOUT</span><span>LOCAL SIMULATION</span></footer>');
  }
  loading(text: string) { this.show('loading', '<div class="center-card"><div class="eyebrow"><i></i> FIELD SYSTEMS</div><h2>Preparing the valley</h2><p id="load-text">' + text + '</p><div class="loader"></div></div>'); }
  menu(canContinue: boolean) {
    this.show('menu', '<header>' + brand + '<span class="edition">OPERATION 01 / NORTH VALLEY</span></header>' +
      '<main class="hero"><div class="eyebrow"><i></i> RESCUE CAMPAIGN</div><h1>WHITEOUT</h1><p class="subtitle">HIMALAYAN RESCUE</p>' +
      '<p class="intro">The northern valley has fallen silent. Follow the expedition’s trail through the storm and restore the rescue link.</p>' +
      '<div class="menu-actions">' + btn('new', 'New operation <span>→</span>', 'primary') +
      '<button class="action" data-action="continue" ' + (canContinue ? '' : 'disabled') + '>Continue operation</button>' +
      btn('settings', 'Settings') + '</div></main><footer><span>FIELD SYSTEMS / WHITEOUT</span><span>WEBGPU · LOCAL SESSION</span></footer>');
  }
  pause() {
    this.show('pause', '<div class="center-card"><div class="eyebrow"><i></i> OPERATION PAUSED</div><h2>Field menu</h2><div class="menu-actions">' +
      btn('resume', 'Resume operation <span>→</span>', 'primary') + btn('save', 'Save progress') +
      btn('settings', 'Settings') + btn('main', 'Return to title') + '</div></div>');
  }
  settingsPage() {
    const s = this.settings;
    const slider = (key: 'sensitivity' | 'volume' | 'ambience' | 'music', name: string) => {
      const sens = key === 'sensitivity';
      return '<label class="setting-row"><span>' + name + '</span><input type="range" data-setting="' + key + '" min="' + (sens ? '.0005' : '0') +
        '" max="' + (sens ? '.008' : '1') + '" step="' + (sens ? '.0001' : '.01') + '" value="' + s[key] + '"><output data-output="' + key + '">' +
        (sens ? s[key].toFixed(4) : Math.round(s[key] * 100) + '%') + '</output></label>';
    };
    this.show('settings', '<div class="panel settings-panel"><div class="panel-heading"><div><div class="eyebrow"><i></i> FIELD SYSTEMS</div><h2>Settings</h2></div>' +
      btn('back', '← Back') + '</div><h3>Graphics</h3><label class="setting-row"><span>Rendering quality</span><select id="quality"><option value="high" ' +
      (s.quality === 'high' ? 'selected' : '') + '>High</option><option value="cinematic" ' + (s.quality === 'cinematic' ? 'selected' : '') +
      '>Cinematic supersampling</option></select></label><label class="check"><input id="effects" type="checkbox" ' + (s.effects ? 'checked' : '') +
      '> Post-processing</label><label class="check"><input id="hands" type="checkbox" ' + (s.hands ? 'checked' : '') + '> First-person equipment</label>' +
      '<h3>Controls & audio</h3>' + slider('sensitivity', 'Mouse sensitivity') + slider('volume', 'Master volume') +
      slider('ambience', 'Environment audio') + slider('music', 'Atmospheric score') +
      '<h3>Key configuration</h3><div class="bindings">' + (Object.keys(DEFAULT_KEYS) as Action[]).map(a =>
        '<div><span>' + labels[a] + '</span><button data-action="bind:' + a + '">' + keyName(s.keys[a]) + '</button></div>').join('') + '</div>' +
      btn('defaults', 'Restore default settings') + '</div>');
  }
  map(state: GameState, draw: (canvas: HTMLCanvasElement, state: GameState) => void) {
    this.show('map', '<div class="panel map-panel"><div class="panel-heading"><div><div class="eyebrow"><i></i> SURVEY / NORTH VALLEY</div><h2>Navigation map</h2></div>' +
      btn('close', '← Close') + '</div><canvas id="map-canvas" width="540" height="680"></canvas><p class="muted">N ↑ &nbsp; Contours show terrain elevation. Orange marker shows your position.</p></div>');
    draw(this.overlay.querySelector('canvas')!, state);
  }
  inventory(state: GameState) {
    this.show('inventory', '<div class="center-card"><div class="eyebrow"><i></i> FIELD EQUIPMENT</div><h2>Inventory</h2><ul class="inventory-list">' +
      (state.inventory.length ? state.inventory.map(i => '<li>' + ({ transmitter: 'Emergency transmitter', medkit: 'Medical kit', battery: 'Power cell', beacon: 'Relay authorization module' }[i]) + '</li>').join('') : '<li>Equipment pack empty</li>') +
      '</ul><p class="muted">Use ' + keyName(this.settings.keys.heal) + ' in the field to apply a medical kit.</p><div class="menu-actions">' +
      btn('journal', 'Operation log') + btn('close', '← Close') + '</div></div>');
  }
  report(title: string, message: string) {
    this.show('report', '<div class="center-card"><div class="eyebrow"><i></i> FIELD REPORT</div><h2 id="report-title"></h2><p id="report-message"></p>' +
      btn('close', 'Continue operation →', 'primary') + '</div>');
    this.overlay.querySelector('#report-title')!.textContent = title;
    this.overlay.querySelector('#report-message')!.textContent = message;
  }
  journal(state: GameState) {
    this.show('journal', '<div class="panel"><div class="panel-heading"><div><div class="eyebrow"><i></i> FIELD RECORD</div><h2>Operation log</h2></div>' +
      btn('close', '← Close') + '</div><div class="journal-entries">' +
      (state.mission ? OBJECTIVES.slice(0, state.mission).map((o, i) => '<article><small>ENTRY ' + String(i + 1).padStart(2, '0') +
        '</small><h3>' + o.title + '</h3><p>' + o.message + '</p></article>').join('') : '<p>No reports have been recorded yet.</p>') +
      '</div></div>');
  }
  ending(won: boolean) {
    this.show(won ? 'complete' : 'dead', '<div class="center-card"><div class="eyebrow"><i></i> ' + (won ? 'OPERATION COMPLETE' : 'SIGNAL LOST') +
      '</div><h2>' + (won ? 'Rescue confirmed' : 'Exposure critical') + '</h2><p>' +
      (won ? 'The ground team reached the climber. The northern valley rescue is complete.' : 'Your condition has deteriorated beyond the safe limit. Return to your last saved position or begin a new operation.') +
      '</p><div class="menu-actions">' + btn('main', 'Return to title', 'primary') + '</div></div>');
  }
  error(message: string) {
    this.show('error', '<div class="center-card"><div class="eyebrow"><i></i> COMPATIBILITY REPORT</div><h2>WebGPU unavailable</h2><p id="error-text"></p>' +
      '<p class="muted">Use a recent desktop Chrome or Edge with a supported dedicated GPU. WHITEOUT requires WebGPU.</p>' + btn('retry', 'Check again', 'primary') + '</div>');
    this.overlay.querySelector('#error-text')!.textContent = message;
  }
  game() { this.show('game', ''); }
  refreshKeys() {
    this.hud.querySelector('#key-hints')!.textContent = keyName(this.settings.keys.map) + '  MAP     ·     ' +
      keyName(this.settings.keys.inventory) + '  EQUIPMENT     ·     ' + keyName(this.settings.keys.light) + '  LIGHT     ·     ESC  PAUSE';
  }
  update(state: GameState, weather: WeatherKind, yaw: number, prompt: string) {
    const q = (id: string) => this.hud.querySelector<HTMLElement>('#' + id)!;
    const o = OBJECTIVES[state.mission];
    q('objective').textContent = o?.title || 'Rescue complete'; q('hint').textContent = o?.hint || '';
    q('weather').textContent = weather === 'blizzard' ? 'BLIZZARD' : weather === 'snow' ? 'SNOWFALL' : 'CLEAR';
    const minutes = Math.floor(localMinutes(state.elapsed));
    q('clock').textContent = String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0') + ' LOCAL';
    const deg = ((yaw * 180 / Math.PI) % 360 + 360) % 360;
    const cardinal = ['N','NE','E','SE','S','SW','W','NW'][Math.round(deg / 45) % 8];
    q('heading').textContent = cardinal + '  ' + String(Math.round(deg)).padStart(3, '0') + '°';
    for (const k of ['health', 'warmth', 'stamina'] as const) {
      q(k + '-value').textContent = Math.round(state.condition[k]) + '%';
      q(k + '-bar').style.width = state.condition[k] + '%';
    }
    q('prompt').textContent = prompt ? keyName(this.settings.keys.interact) + '  ·  ' + prompt : '';
    this.hud.classList.toggle('cold', state.condition.warmth < 30);
  }
  toast(message: string) {
    const el = this.root.querySelector<HTMLElement>('#toast')!;
    el.textContent = message; el.classList.add('visible');
    window.clearTimeout(this.toastTimer); this.toastTimer = window.setTimeout(() => el.classList.remove('visible'), 5500);
  }
}
