import test from 'node:test';
import assert from 'node:assert/strict';
import { heightAt, trailX, riverX, randomSource } from '../src/world/elevation.ts';
import { canMove } from '../src/player/physics.ts';
import { findTarget, interact } from '../src/systems/interactions.ts';
import { initialState } from '../src/systems/model.ts';

test('terrain is deterministic and rises into the mountain walls', () => {
  assert.equal(heightAt(12, 30), heightAt(12, 30));
  assert.ok(heightAt(700, 200) > heightAt(0, 200) + 100);
  assert.ok(heightAt(0, 1100) > heightAt(0, 200) + 100);
  assert.equal(trailX(125), -55);
  assert.ok(Number.isFinite(riverX(200)));
});
test('seeded placement is repeatable', () => {
  const a = randomSource(7), b = randomSource(7);
  for (let i = 0; i < 10; i++) assert.equal(a(), b());
});
test('closed doors block movement and opened doors permit passage', () => {
  const barriers = [{ x: 0, z: 1, hx: 1, hz: .15, door: 'shelter' }];
  assert.equal(canMove(0, 1, 0, .5, [], barriers), false);
  assert.equal(canMove(0, 1, 0, .5, ['shelter'], barriers), true);
});
test('briefing interaction requires proximity and facing', () => {
  const s = initialState();
  assert.equal(findTarget(s, heightAt(s.position.x, s.position.z) + 1.68, 0, 0), null);
  s.position.z = -26;
  const target = findTarget(s, heightAt(0, -26) + 1.68, 0, 0);
  assert.equal(target?.id, 'brief');
  assert.equal(findTarget(s, heightAt(0, -26) + 1.68, Math.PI, 0), null);
  assert.ok(interact(s, target));
  assert.equal(s.mission, 1);
});
