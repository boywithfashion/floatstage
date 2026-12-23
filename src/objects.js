import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** Centres an object, scales its longest side to `size`, and finds the parts that can fly apart. */
export function prepare(source, { size = 0.32, hide, rotate = [0, 0, 0], explode = {} } = {}) {
  // Straps, stands and cables have to go before measuring, or the object swings off-centre.
  if (hide) {
    const drop = [];
    source.traverse(o => { if (hide.test(o.name)) drop.push(o); });
    drop.forEach(o => o.removeFromParent());
  }
  source.rotation.set(...rotate);
  source.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(source);
  const centre = box.getCenter(new THREE.Vector3()), dims = box.getSize(new THREE.Vector3());
  const root = new THREE.Group(), inner = new THREE.Group();
  source.position.sub(centre);
  inner.add(source);
  inner.scale.setScalar(size / Math.max(dims.x, dims.y, dims.z));
  root.add(inner);
  root.fs = {}; // not userData: three.js would try to turn the parts into JSON when cloning
  root.fs.height = dims.y * inner.scale.x;
  root.fs.width = dims.x * inner.scale.x;
  root.fs.parts = findParts(source, dims, explode);
  return root;
}

function findParts(source, dims, { distance = 1, tumble = 1, path } = {}) {
  // Skip wrapper nodes until there is a level with more than one child.
  let level = source;
  while (level.children.length === 1) level = level.children[0];
  if (level.children.length < 2) return [];
  source.updateMatrixWorld(true);
  const reach = Math.max(dims.x, dims.y, dims.z) * distance;
  const toLocal = new THREE.Matrix3().setFromMatrix4(level.matrixWorld).invert();
  const centre = new THREE.Box3().setFromObject(source).getCenter(new THREE.Vector3());
  return level.children.map((o, i) => {
    const away = new THREE.Vector3(), chosen = path?.(o.name);
    if (path) { if (!chosen) return null; away.set(...chosen).multiplyScalar(reach); }
    else {
      new THREE.Box3().setFromObject(o).getCenter(away).sub(centre);
      // The golden angle gives parts that sit on the centre their own direction too.
      if (away.length() < 1e-4) away.set(Math.cos(i * 2.4), 0, Math.sin(i * 2.4));
      away.normalize().multiplyScalar(reach * (0.55 + ((i * 0.382) % 1) * 0.5));
    }
    return { node: o, home: o.position.clone(), turn: o.quaternion.clone(), away: away.applyMatrix3(toLocal), phase: i * 1.7, tumble };
  }).filter(Boolean);
}

// Changes materials by name, for example { shell: { color: '#fff', clearcoat: 1 } }.
function refinish(source, changes) {
  const done = new Map();
  source.traverse(o => {
    const change = o.isMesh && changes[o.material.name]; if (!change) return;
    if (!done.has(o.material)) {
      const m = new THREE.MeshPhysicalMaterial();
      THREE.MeshStandardMaterial.prototype.copy.call(m, o.material); m.defines = { STANDARD: '', PHYSICAL: '' };
      for (const [k, v] of Object.entries(change)) m[k]?.isColor ? m[k].set(v) : (m[k] = v);
      done.set(o.material, m);
    }
    o.material = done.get(o.material);
  });
}

const spin = new THREE.Quaternion(), euler = new THREE.Euler();
export function explode(root, amount, time) {
  for (const p of root.fs?.parts ?? []) {
    p.node.position.copy(p.home).addScaledVector(p.away, amount * (1 + Math.sin(time * 0.9 + p.phase) * 0.06));
    const a = amount * p.tumble;
    euler.set(Math.sin(time * 0.5 + p.phase) * 0.7 * a, Math.sin(time * 0.35 + p.phase) * 1.2 * a, Math.cos(time * 0.4 + p.phase) * 0.7 * a);
    p.node.quaternion.copy(p.turn).multiply(spin.setFromEuler(euler));
  }
}

/** A glTF or GLB file. Options: size, rotate, hide (RegExp of node names), materials, explode {distance, tumble, path}. */
export const model = (url, options = {}) => ({ manager }) =>
  new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).loadAsync(url).then(g => {
    if (options.materials) refinish(g.scene, options.materials);
    return prepare(g.scene, options);
  });

/** Any three.js object you built yourself. */
export const custom = (build, options) => async context => prepare(await build(context), options);
