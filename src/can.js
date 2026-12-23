import * as THREE from 'three';
import { prepare } from './objects.js';

const W = 2048, H = 1920;
// Half the outline of a can, in metres. It is resampled by length so the label wraps evenly.
const OUTLINE = [[0, 0], [.021, 0], [.026, .003], [.029, .012], [.029, .13], [.0255, .139], [.0238, .1445], [.0244, .146], [.0232, .1466], [.0222, .1436], [0, .1436]];

function outline() {
  const p = OUTLINE.map(([x, y]) => new THREE.Vector2(x, y - .073)), sum = [0], out = [];
  for (let i = 1; i < p.length; i++) sum.push(sum[i - 1] + p[i].distanceTo(p[i - 1]));
  const total = sum.at(-1);
  for (let k = 0, i = 1; k <= 220; k++) {
    const s = (k / 220) * total;
    while (sum[i] < s && i < p.length - 1) i++;
    out.push(p[i - 1].clone().lerp(p[i], (s - sum[i - 1]) / (sum[i] - sum[i - 1] || 1)));
  }
  return { points: out, bottom: sum[3] / total, top: sum[4] / total };
}

function paint({ name, lines, color, band, ink, font, draw }, top, bottom) {
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H }), c = canvas.getContext('2d');
  const y = (1 - top) * H, h = (top - bottom) * H;
  c.fillStyle = '#cfd3d8'; c.fillRect(0, 0, W, H);
  c.fillStyle = color; c.fillRect(0, y, W, h);
  if (draw) { draw(c, { x: 0, y, width: W, height: h }); return canvas; }
  c.fillStyle = band; c.beginPath(); c.moveTo(0, y + h);
  for (let u = 0; u <= W; u += 8) c.lineTo(u, y + h * .84 + Math.sin((u / W) * Math.PI * 6) * h * .03);
  c.lineTo(W, y + h); c.fill();
  c.fillStyle = ink; c.textBaseline = 'middle';
  for (const at of [.25, .75]) { // printed front and back, so a turning can always shows its name
    c.save(); c.translate(W * at, y + h * .43); c.rotate(-Math.PI / 2); c.textAlign = 'center';
    c.font = `900 ${W * .125}px ${font}`; c.fillText(name, 0, 0, h * .72); c.restore();
    c.textAlign = 'left'; c.font = `700 ${W * .02}px ${font}`;
    lines.forEach((s, i) => c.fillText(s, W * (at + .1), y + h * (.12 + i * .05)));
  }
  return canvas;
}

/** A photoreal 330 ml can with a printed label and condensation. No model file needed. */
export const can = (label = {}, options = {}) => async ({ renderer }) => {
  const spec = { name: 'FLOAT', lines: [], color: '#ff4b2b', band: '#7a1206', ink: '#fff6ea', font: 'Impact, sans-serif', drops: 600, ...label };
  await document.fonts?.load(`900 100px ${spec.font}`).catch(() => {});
  const { points, bottom, top } = outline(), group = new THREE.Group();
  const map = new THREE.CanvasTexture(paint(spec, top, bottom));
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const surface = Object.assign(document.createElement('canvas'), { width: 8, height: 256 }), s = surface.getContext('2d');
  s.fillStyle = 'rgb(0,60,255)'; s.fillRect(0, 0, 8, 256); // green is roughness, blue is metalness
  s.fillStyle = 'rgb(0,95,110)'; s.fillRect(0, (1 - top) * 256, 8, (top - bottom) * 256);
  const rough = new THREE.CanvasTexture(surface);
  group.add(new THREE.Mesh(new THREE.LatheGeometry(points, 128), new THREE.MeshPhysicalMaterial({ map, metalnessMap: rough, roughnessMap: rough, metalness: 1, roughness: 1, clearcoat: 1, clearcoatRoughness: .12, envMapIntensity: 1.2 })));
  const metal = new THREE.MeshStandardMaterial({ color: 0xd8dce1, metalness: 1, roughness: .22 });
  const tab = new THREE.Mesh(new THREE.TorusGeometry(.0065, .0016, 8, 24), metal);
  tab.rotation.x = Math.PI / 2; tab.scale.y = 1.5; tab.position.set(0, .0716, .008); group.add(tab);
  if (spec.drops) group.add(condensation(spec.drops));
  const lathe = group.children[0]; lathe.rotation.y = Math.PI / 2;
  const holder = new THREE.Group(); holder.add(group); // one child, so a can never "explodes"
  const root = prepare(holder, { size: .3, ...options });
  root.fs.parts = [];
  return root;
};

function condensation(count) {
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .03, transparent: true, opacity: .34, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false }), count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), front = new THREE.Vector3(0, 0, 1), out = new THREE.Vector3(), p = new THREE.Vector3(), s = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, r = .0003 + Math.random() ** 3 * .0016;
    out.set(Math.sin(a), 0, Math.cos(a)); p.copy(out).multiplyScalar(.0291); p.y = -.058 + Math.random() * .112;
    drops.setMatrixAt(i, m.compose(p, q.setFromUnitVectors(front, out), s.set(r, r * (1 + Math.random() * .5), r * .45)));
  }
  return drops;
}
