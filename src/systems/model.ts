export type Point = { x: number; z: number };
export type Position = Point & { y: number };
export type WeatherKind = 'clear' | 'snow' | 'blizzard';
export type Item = 'transmitter' | 'medkit' | 'battery' | 'beacon';
export type Objective = {
  id: string; title: string; hint: string; label: string; point: Point;
  range: number; grants?: Item; requires?: Item; message: string;
};
export const OBJECTIVES: Objective[] = [
  { id: 'brief', title: 'Assess the rescue briefing', hint: 'Read the board outside Base Camp.', label: 'Briefing board', point: { x: 0, z: -24 }, range: 3.5, message: 'Six climbers were last heard at the north shelter. Follow the river into the valley.' },
  { id: 'cache', title: 'Find the expedition cache', hint: 'Search the trail beside the frozen river.', label: 'Expedition pack', point: { x: -18, z: 52 }, range: 3.5, grants: 'battery', message: 'A spare power cell and a route note point toward the abandoned shelter.' },
  { id: 'shelter', title: 'Reach the abandoned shelter', hint: 'Look for a timber roof beyond the pines.', label: 'Shelter door', point: { x: -55, z: 125 }, range: 4, message: 'The door opens. The shelter offers warmth while you search.' },
  { id: 'log', title: 'Read the shelter log', hint: 'The log lies inside the shelter.', label: 'Expedition log', point: { x: -55, z: 131 }, range: 3.5, message: 'Five climbers made it to the lower trail. One went to the research station for help.' },
  { id: 'station', title: 'Enter the research station', hint: 'Find the station at the head of the valley.', label: 'Station door', point: { x: 26, z: 228 }, range: 4, message: 'The station has lost power. The auxiliary panel needs a cell.' },
  { id: 'power', title: 'Restore station power', hint: 'Install the cell at the auxiliary panel.', label: 'Auxiliary panel', point: { x: 26, z: 235 }, range: 3.5, requires: 'battery', grants: 'beacon', message: 'Power restored. The relay requires a manual uplink from the ridge.' },
  { id: 'relay', title: 'Reach the radio relay', hint: 'Follow the ridge toward the tall antenna.', label: 'Relay console', point: { x: 75, z: 327 }, range: 4.5, requires: 'beacon', message: 'Uplink established. A weak beacon answers from the upper basin.' },
  { id: 'find', title: 'Locate the missing climber', hint: 'Search the upper basin for a reflective marker.', label: 'Stranded climber', point: { x: 20, z: 388 }, range: 4, message: 'The climber is conscious and cold. Send the rescue signal from this position.' },
  { id: 'rescue', title: 'Signal the rescue team', hint: 'Activate your emergency transmitter beside the climber.', label: 'Send rescue signal', point: { x: 21, z: 388 }, range: 4, requires: 'transmitter', message: 'Signal received. The ground team is approaching. Rescue operation complete.' }
];
export interface Condition { health: number; warmth: number; stamina: number }
export interface GameState {
  version: 1; position: Position; yaw: number; pitch: number; mission: number;
  condition: Condition; inventory: Item[]; elapsed: number; opened: string[]; snowDepth: number;
}
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export const localMinutes = (t: number) => (525 + t * .8) % 1440;
export function initialState(): GameState {
  return { version: 1, position: { x: 0, y: 0, z: -32 }, yaw: 0, pitch: 0, mission: 0,
    condition: { health: 100, warmth: 100, stamina: 100 }, inventory: ['transmitter', 'medkit'], elapsed: 0, opened: [], snowDepth: 0 };
}
export function weatherAt(t: number): { kind: WeatherKind; wind: number; snow: number; visibility: number } {
  const wave = (Math.sin(t / 90 - 1.1) + 1) / 2;
  const snow = 0.12 + 0.88 * wave;
  return { kind: snow > 0.78 ? 'blizzard' : snow > 0.39 ? 'snow' : 'clear',
    wind: 0.18 + snow * 0.82, snow, visibility: 1100 - snow * 890 };
}
export function stepCondition(c: Condition, dt: number, effort: number, exposure: number, snow: number): Condition {
  const stamina = clamp(c.stamina + dt * (effort > 0 ? -effort * 8 : 5), 0, 100);
  const warmth = clamp(c.warmth + dt * (exposure > 0 ? -0.045 * (0.5 + snow) : 0.38), 0, 100);
  const health = clamp(c.health + (warmth < 18 ? -dt * 0.22 : 0), 0, 100);
  return { stamina, warmth, health };
}
export function advanceMission(state: GameState, id: string): string | null {
  const objective = OBJECTIVES[state.mission];
  if (!objective || objective.id !== id || (objective.requires && !state.inventory.includes(objective.requires))) return null;
  if (objective.requires) state.inventory = state.inventory.filter(i => i !== objective.requires);
  if (objective.grants && !state.inventory.includes(objective.grants)) state.inventory.push(objective.grants);
  state.opened.push(id);
  state.mission++;
  return objective.message;
}
export function validateSave(raw: unknown): GameState | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as GameState;
  if (s.snowDepth === undefined) s.snowDepth = 0;
  const finite = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
  if (s.version !== 1 || !s.position || !s.condition ||
    !finite(s.position.x, -1000, 1000) || !finite(s.position.z, -1000, 1000) || !finite(s.position.y, -100, 3000) ||
    !finite(s.yaw, -1e8, 1e8) || !finite(s.pitch, -1.6, 1.6) || !finite(s.elapsed, 0, 1e9) || !finite(s.snowDepth, 0, .18) ||
    !Number.isInteger(s.mission) || s.mission < 0 || s.mission > OBJECTIVES.length ||
    !finite(s.condition.health, 0, 100) || !finite(s.condition.warmth, 0, 100) || !finite(s.condition.stamina, 0, 100) ||
    !Array.isArray(s.inventory) || !s.inventory.every(i => ['transmitter', 'medkit', 'battery', 'beacon'].includes(i)) ||
    !Array.isArray(s.opened) || !s.opened.every(i => ['base-door', 'supplies', 'light-switch'].includes(i) || OBJECTIVES.some(o => o.id === i))) return null;
  return s;
}
