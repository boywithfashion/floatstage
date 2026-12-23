import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { explode, prepare } from '../src/objects.js';

const boxAt = (name, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)); m.name = name; m.position.set(x, y, z); return m; };
const group = (...o) => new THREE.Group().add(...o);
const bounds = o => { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); return { size: b.getSize(new THREE.Vector3()), centre: b.getCenter(new THREE.Vector3()) }; };

test('any model ends up centred, with its longest side at the size you asked for', () => {
  const { size, centre } = bounds(prepare(group(boxAt('a', 40, 7, 0), boxAt('b', 49, 7, 0)), { size: .3 }));
  assert.ok(Math.abs(size.x - .3) < 1e-6); assert.ok(centre.length() < 1e-6);
});
test('hidden parts are removed before measuring', () => {
  const o = prepare(group(boxAt('body', 0, 0, 0), boxAt('strap', 90, 0, 0)), { size: .3, hide: /strap/ });
  assert.ok(Math.abs(bounds(o).size.x - .3) < 1e-6);
});
test('parts fly apart and come back exactly where they were', () => {
  const o = prepare(group(boxAt('l', -1, 0, 0), boxAt('r', 1, 0, 0)), { size: .3 }), before = bounds(o).size.x;
  explode(o, 1, 2); assert.ok(bounds(o).size.x > before * 1.4);
  explode(o, 0, 2); assert.ok(Math.abs(bounds(o).size.x - before) < 1e-6);
});
test('a path decides where each part goes, and parts without one stay put', () => {
  const o = prepare(group(boxAt('lid', 0, 1, 0), boxAt('base', 0, 0, 0)), { explode: { tumble: 0, path: n => n === 'lid' && [0, 1, 0] } });
  assert.deepEqual(o.fs.parts.map(p => p.node.name), ['lid']);
  const y = o.fs.parts[0].node.position.y; explode(o, 1, 0); assert.ok(o.fs.parts[0].node.position.y > y + 1);
});
test('a model made of one piece simply has nothing to pull apart', () => {
  const o = prepare(group(boxAt('one', 0, 0, 0))); assert.equal(o.fs.parts.length, 0); explode(o, 1, 1);
});
