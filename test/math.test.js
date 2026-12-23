import test from 'node:test';
import assert from 'node:assert/strict';
import { beatAt, between, damp, easeInOut, easeOutBack, float, placesFor, poseFor, presence } from '../src/math.js';

test('scroll progress maps onto beats and never leaves the story', () => {
  assert.equal(beatAt(0, 5), 0); assert.equal(beatAt(1, 5), 4); assert.equal(beatAt(.5, 5), 2);
  assert.equal(beatAt(-3, 5), 0); assert.equal(beatAt(9, 5), 4); assert.equal(beatAt(.5, 1), 0);
});
test('between always returns real beats, even at both ends', () => {
  assert.deepEqual(between(0, 4), { from: 0, to: 1, t: 0 });
  assert.deepEqual(between(3, 4), { from: 2, to: 3, t: 1 });
  assert.deepEqual(between(0, 1), { from: 0, to: 0, t: 0 });
});
test('easing starts at 0 and ends at 1', () => {
  for (const f of [easeInOut, easeOutBack]) { assert.ok(Math.abs(f(0)) < 1e-9); assert.ok(Math.abs(f(1) - 1) < 1e-9); }
});
test('smoothing covers the same distance at 60 and 120 frames a second', () => {
  let a = 0, b = 0;
  for (let i = 0; i < 60; i++) a = damp(a, 1, .1, 1 / 60);
  for (let i = 0; i < 120; i++) b = damp(b, 1, .1, 1 / 120);
  assert.ok(Math.abs(a - b) < 1e-9);
});
test('narrow screens centre the object, and mobile settings win', () => {
  const beat = { pose: { x: .4, zoom: 3 }, mobile: { y: .1 } };
  assert.equal(poseFor(beat).x, .4);
  const m = poseFor(beat, true); assert.equal(m.x, 0); assert.equal(m.y, .1); assert.equal(m.zoom, 1.6);
});
test('several objects are spread evenly around the pose', () => {
  const p = placesFor({ object: ['a', 'b', 'c'], pose: { x: .1 }, spread: .5 });
  assert.deepEqual([...p.values()].map(v => +v.x.toFixed(3)), [-.4, .1, .6]);
  assert.equal(placesFor({ object: 'a' }).get('a').scale, 1); assert.equal(placesFor({}).size, 0);
});
test('objects are fully there on their own beat and gone on the other', () => {
  assert.equal(presence(true, false, 0), 1); assert.equal(presence(true, false, 1), 0);
  assert.equal(presence(false, true, 0), 0); assert.equal(presence(false, true, 1), 1);
  assert.equal(presence(true, true, .5), 1); assert.equal(presence(false, false, .5), 0);
  for (let t = 0; t <= 1; t += .05) assert.ok(presence(true, false, t) + presence(false, true, t) > 0, `empty stage at ${t}`);
});
test('the float keeps moving, stays small, and stops when asked', () => {
  const seen = Array.from({ length: 200 }, (_, i) => float(i / 10).bob);
  assert.ok(Math.max(...seen) > .015 && Math.max(...seen) < .03); assert.equal(Math.abs(float(3, 1, 0).bob), 0);
});
