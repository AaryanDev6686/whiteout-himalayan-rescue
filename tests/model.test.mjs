import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, OBJECTIVES, advanceMission, weatherAt, stepCondition, validateSave } from '../src/systems/model.ts';

test('new operation starts with field equipment and valid state', () => {
  const s = initialState();
  assert.equal(s.mission, 0);
  assert.ok(s.inventory.includes('transmitter'));
  assert.equal(validateSave(s), s);
});
test('objectives must be completed in order', () => {
  const s = initialState();
  assert.equal(advanceMission(s, 'relay'), null);
  assert.equal(s.mission, 0);
  for (const objective of OBJECTIVES) assert.ok(advanceMission(s, objective.id));
  assert.equal(s.mission, OBJECTIVES.length);
  assert.equal(s.opened.length, OBJECTIVES.length);
  assert.ok(!s.inventory.includes('transmitter'));
  assert.ok(!s.inventory.includes('battery'));
  assert.ok(!s.inventory.includes('beacon'));
});
test('power requires the recovered cell', () => {
  const s = initialState(); s.mission = 5;
  assert.equal(advanceMission(s, 'power'), null);
  assert.equal(s.mission, 5);
});
test('weather varies and visibility falls with snowfall', () => {
  const clear = weatherAt(0), storm = weatherAt(220);
  assert.ok(storm.snow > clear.snow);
  assert.ok(storm.visibility < clear.visibility);
  assert.equal(storm.kind, 'blizzard');
});
test('exposure cools and shelter warms', () => {
  const c = { health: 100, warmth: 50, stamina: 50 };
  const cold = stepCondition(c, 10, 1, 1, 1);
  const warm = stepCondition(c, 10, 0, 0, 1);
  assert.ok(cold.warmth < 50 && cold.stamina < 50);
  assert.ok(warm.warmth > 50 && warm.stamina > 50);
});
test('extreme cold damages health and values stay bounded', () => {
  const c = stepCondition({ health: 1, warmth: 0, stamina: 1 }, 100, 1, 1, 1);
  assert.deepEqual(c, { health: 0, warmth: 0, stamina: 0 });
});
test('invalid and corrupt saves are rejected', () => {
  for (const data of [null, {}, { ...initialState(), version: 2 },
    { ...initialState(), mission: -1 }, { ...initialState(), inventory: ['unknown'] },
    { ...initialState(), position: { x: NaN, y: 0, z: 0 } },
    { ...initialState(), condition: { health: 101, warmth: 1, stamina: 1 } }])
    assert.equal(validateSave(data), null);
});
test('completed campaign survives JSON round trip', () => {
  const s = initialState();
  for (const o of OBJECTIVES) advanceMission(s, o.id);
  assert.deepEqual(validateSave(JSON.parse(JSON.stringify(s))), s);
});
