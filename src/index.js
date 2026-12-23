import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { beatAt, between, clamp, damp, easeInOut, easeOutBack, float, lerp, placesFor, poseFor, presence } from './math.js';
import { explode } from './objects.js';

export { model, custom, prepare } from './objects.js';
export { can } from './can.js';

const NARROW = 760;
const el = (tag, className, parent) => { const e = document.createElement(tag); e.className = className; parent?.append(e); return e; };

/**
 * Builds a scroll story inside `target`.
 * Returns { ready, goTo(index), refresh(), destroy() }. `ready` resolves once every object has loaded.
 */
export function createStory(target, { objects = {}, beats = [], scrollTo, onProgress, onBeat, autoplay = true } = {}) {
  const root = typeof target === 'string' ? document.querySelector(target) : target;
  if (!root) throw new Error(`floatstage: no element matches "${target}"`);
  if (!beats.length) throw new Error('floatstage: add at least one beat');
  for (const [i, b] of beats.entries()) for (const name of [b.object ?? [], b.satellites?.objects ?? []].flat())
    if (!objects[name]) throw new Error(`floatstage: beat ${i} uses "${name}", which is not in objects`);

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stop = new AbortController(), on = (t, type, fn, o) => t.addEventListener(type, fn, { signal: stop.signal, passive: true, ...o });

  // ---- page elements
  root.classList.add('fs');
  root.style.setProperty('--fs-beats', beats.length);
  const stage = el('div', 'fs-stage', root), wipe = el('div', 'fs-wipe', stage);
  el('div', 'fs-light', stage);
  const words = el('div', 'fs-words', stage), canvas = el('canvas', 'fs-canvas', stage);
  words.ariaHidden = canvas.ariaHidden = 'true';
  el('div', 'fs-grain', stage);
  const wordEls = beats.map(b => {
    const w = el('div', 'fs-word', words); w.style.color = b.wordColor ?? '#fff';
    [...(b.word ?? '')].forEach((ch, i) => { const s = el('span', '', w); s.textContent = ch === ' ' ? '\u00a0' : ch; s.style.transitionDelay = `${i * 50}ms`; });
    return w;
  });
  const captionEls = beats.map(({ caption: c = {} }) => {
    const box = el('div', 'fs-caption', stage); box.dataset.side = c.side ?? 'left';
    if (c.title) c.title.split(' ').forEach((word, i, all) => {
      const h = box.querySelector('h2') ?? el('h2', '', box), mask = el('span', 'fs-m', h), s = el('span', '', mask);
      s.textContent = word; s.style.transitionDelay = `${80 + i * 50}ms`; if (i < all.length - 1) h.append(' ');
    });
    if (c.text) el('p', '', box).textContent = c.text;
    if (c.html) el('div', 'fs-extra', box).innerHTML = c.html; // your own markup: never pass user input here
    return box;
  });
  const dots = el('nav', 'fs-dots', stage); dots.ariaLabel = 'Story scenes';
  const dotEls = beats.length < 2 ? [] : beats.map((b, i) => {
    const d = el('button', '', dots); d.type = 'button'; d.ariaLabel = b.caption?.title ?? b.word ?? `Scene ${i + 1}`; el('i', '', d);
    on(d, 'click', () => goTo(i)); return d;
  });

  // ---- three.js
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch { console.warn('floatstage: WebGL is not available, so only the words and captions are shown'); }
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, .01, 50);
  const key = new THREE.DirectionalLight(0xfff2e0, 2.4), rim = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(1.2, 1.6, 1.5); rim.position.set(-1.6, .5, -1.1); scene.add(key, rim);
  if (renderer) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, .03).texture; pmrem.dispose(); room.dispose?.();
  }
  const soft = softDot(), heroes = new Map(), satellites = [], dust = makeDust(soft); scene.add(dust);
  const looks = beats.map(b => ({ rim: new THREE.Color(b.rim ?? '#ffffff'), dust: new THREE.Color(b.dust ?? b.wordColor ?? '#ffffff'), exposure: b.exposure ?? 1 }));

  const manager = new THREE.LoadingManager();
  manager.onProgress = (_, done, total) => onProgress?.(done / total);
  const large = beats.flatMap(b => b.object ?? []), small = beats.flatMap(b => b.satellites?.objects ?? []);
  const tallest = i => Math.max(...[...places[i]].map(([n, p]) => heroes.get(n).object.fs.height * p.scale)); // a row of objects shares one floor
  const heroNames = new Set(Object.keys(objects).filter(n => large.includes(n) || !small.includes(n)));
  let readyAt = Infinity, gone = false;
  const ready = !renderer ? Promise.resolve() : Promise.all(Object.entries(objects).map(async ([name, make]) => [name, await make({ manager, renderer })])).then(list => {
    if (gone) return;
    const made = new Map(list);
    for (const name of heroNames) {
      const object = made.get(name), shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: soft, color: 0, transparent: true, depthWrite: false }));
      scene.add(object, shadow); heroes.set(name, { object, shadow, phase: heroes.size });
    }
    beats.forEach((b, beat) => {
      const s = b.satellites; if (!s) return;
      const names = [s.objects].flat(), count = s.count ?? 6;
      for (let i = 0; i < count; i++) {
        const name = names[i % names.length], object = new THREE.Group();
        object.add(made.get(name).clone());
        object.rotation.set(i * 1.3, i * 2.1, i * .7); scene.add(object);
        satellites.push({ object, beat, i, count, orbit: !!s.orbit, radius: s.radius ?? .24, size: s.size ?? 1, phase: i * 1.9 });
      }
    });
    // Draw everything once now, so shaders and textures are ready before the first scroll.
    camera.position.z ||= 1.2; renderer.render(scene, camera);
    onProgress?.(1);
    if (autoplay) start();
  });
  const start = () => { readyAt = performance.now() / 1000; };

  // ---- layout and scroll
  let W = 1, H = 1, narrow = false, places = [], poses = [], goal = 0, now = 0, active = -1, shown = -2, visible = true;
  function refresh() {
    W = stage.clientWidth; H = stage.clientHeight; narrow = W < NARROW && H > 480 || W / H < .9; // phones and upright tablets, but not a phone on its side
    places = beats.map(b => placesFor(b, narrow)); poses = beats.map(b => poseFor(b, narrow));
    renderer?.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
    wordEls.forEach(w => { // every word is as big as the screen allows, whatever its length
      w.style.fontSize = '100px';
      const wide = [...w.children].reduce((sum, s) => sum + s.offsetWidth, 0) || 1;
      w.style.fontSize = `${Math.min((W * (narrow ? .94 : .9)) / wide * 100, H * (narrow ? .4 : .62))}px`;
    });
    onScroll();
  }
  function onScroll() {
    const r = root.getBoundingClientRect();
    goal = beatAt(-r.top / Math.max(1, r.height - H), beats.length);
    const i = Math.round(goal), captionOn = Math.abs(goal - i) < .3 ? i : -1;
    if (captionOn !== shown) { shown = captionOn; captionEls.forEach((c, j) => c.classList.toggle('is-on', j === captionOn)); }
    if (i !== active) {
      active = i;
      wordEls.forEach((w, j) => { w.classList.toggle('is-on', j === i); w.classList.toggle('is-past', j < i); });
      dotEls.forEach((d, j) => { d.classList.toggle('is-on', j === i); d.ariaCurrent = j === i ? 'step' : null; });
      if (onBeat) queueMicrotask(() => gone || onBeat(i, beats[i])); // deferred, so the first call comes after createStory has returned
    }
  }
  function goTo(i) {
    const top = root.getBoundingClientRect().top + window.scrollY + (root.offsetHeight - H) * (clamp(i, 0, beats.length - 1) / Math.max(1, beats.length - 1));
    scrollTo ? scrollTo(top) : window.scrollTo({ top, behavior: still ? 'auto' : 'smooth' });
  }
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  on(window, 'scroll', onScroll);
  on(window, 'pointermove', e => { if (e.pointerType === 'mouse') { pointer.x = e.clientX / innerWidth - .5; pointer.y = e.clientY / innerHeight - .5; } });
  const sized = new ResizeObserver(refresh); sized.observe(stage);
  const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); seen.observe(root);
  document.fonts?.ready.then(() => gone || refresh());

  // ---- every frame
  const turns = beats.reduce((sum, b) => [...sum, sum.at(-1) + (b.spin ?? 1)], [0]);
  const point = new THREE.Vector3();
  let last = 0, frame = 0;
  function draw(ms) {
    frame = requestAnimationFrame(draw);
    const time = ms / 1000, dt = Math.min(time - last, .05); last = time;
    if (!visible || document.hidden) return;
    now = still ? goal : damp(now, goal, .1, dt);
    pointer.sx = damp(pointer.sx, pointer.x, .05, dt); pointer.sy = damp(pointer.sy, pointer.y, .05, dt);
    const { from, to, t } = between(now, beats.length), A = poses[from], Z = poses[to];
    const mix = k => lerp(A[k], Z[k], t), zoom = mix('zoom'), amount = still ? 0 : 1;
    const intro = readyAt === Infinity ? 0 : still ? 1 : easeOutBack(clamp((time - readyAt) / 1.4));

    camera.position.set(pointer.sx * .05, -pointer.sy * .035, (narrow ? 1.75 : 1.2) / zoom);
    camera.lookAt(camera.position.x * .4, camera.position.y * .4, 0);
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z, halfW = halfH * camera.aspect;
    const cx = mix('x') * halfW, cy = mix('y') * halfH, spin = (turns[from] + t * (beats[from].spin ?? 1)) * Math.PI * 2;

    for (const [name, h] of heroes) {
      const a = places[from].get(name), b = places[to].get(name), here = presence(!!a, !!b, t);
      h.object.visible = h.shadow.visible = here > .002; if (here <= .002) continue;
      const p = a && b ? { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), scale: lerp(a.scale, b.scale, t), roll: lerp(a.roll, b.roll, t), turn: lerp(a.turn, b.turn, t) } : a ?? b;
      const f = float(time, h.phase, amount), away = 1 - easeInOut(here), solo = a && b ? mix('explode') : (a ? A : Z).explode;
      const x = p.x * halfW + f.drift, y = p.y * halfH + (b ? -1 : 1) * away * .34 / zoom, s = p.scale * lerp(.35, 1, 1 - away);
      h.object.position.set(x, y + f.bob + (1 - intro) * .5, 0);
      h.object.rotation.set(mix('tilt') + pointer.sy * .25 + f.sway * .4, p.turn + spin + pointer.sx * .6 + f.sway * .8 + (1 - intro) * 5, p.roll + f.sway * .7);
      h.object.scale.setScalar(Math.max(s, .001));
      explode(h.object, solo * easeInOut(here), still ? 0 : time);
      // The shadow stays on the floor: it shrinks and fades as the object rises.
      const wide = h.object.fs.width * s * (1.25 - f.bob * 9);
      h.shadow.position.set(x, y - lerp(tallest(a ? from : to), tallest(b ? to : from), t) * .5 - .045, -.05); h.shadow.scale.set(wide, wide * .13, 1);
      h.shadow.material.opacity = (.55 - f.bob * 9) * (1 - away) * clamp(intro) * clamp((2 - zoom) * 2) * (1 - clamp(solo) * .7);
    }

    for (const s of satellites) {
      const w = easeInOut(clamp(1 - Math.abs(now - s.beat) * 1.7)) * clamp(intro); s.object.visible = w > .003; if (w <= .003) continue;
      const tight = narrow ? .72 : 1, out = (1 + (1 - w) * 2) * s.radius * tight, a = s.i / s.count * Math.PI * 2, wave = amount * Math.sin(time * .9 + s.phase) * .016;
      if (s.orbit) { const o = a + time * .35 * amount + now * 1.4; s.object.position.set(cx + Math.cos(o) * out, cy + Math.sin(o) * out * .3 + wave, Math.sin(o) * out * .9); }
      else { const r = out * (.82 + ((s.i * .618) % 1) * .36), o = a + .5; s.object.position.set(cx + Math.cos(o) * r, cy + Math.sin(o) * r * .82 + wave, Math.sin(s.i * 2.4) * .13); }
      s.object.rotation.x += dt * amount * .5 * Math.sin(s.phase + 1); s.object.rotation.y += dt * amount * .6; s.object.scale.setScalar(s.size * w);
    }

    const L = looks[from], M = looks[to];
    rim.color.lerpColors(L.rim, M.rim, t); dust.material.color.lerpColors(L.dust, M.dust, t);
    if (!still) dust.rotation.y = time * .03, dust.position.y = Math.sin(time * .2) * .02;

    // The next colour opens as a circle from the object itself.
    point.set(cx, cy, 0).project(camera);
    const px = (point.x * .5 + .5) * W, py = (-point.y * .5 + .5) * H, reach = Math.hypot(Math.max(px, W - px), Math.max(py, H - py));
    stage.style.setProperty('--fs-from', beats[from].background ?? '#111'); stage.style.setProperty('--fs-to', beats[to].background ?? '#111');
    wipe.style.clipPath = `circle(${from === to ? 0 : t * reach * 1.03}px at ${px}px ${py}px)`;
    root.style.setProperty('--fs-ink', beats[t < .5 ? from : to].ink ?? '#fff');
    if (renderer) { renderer.toneMappingExposure = lerp(L.exposure, M.exposure, t); renderer.render(scene, camera); }
  }
  refresh(); now = goal; frame = requestAnimationFrame(draw);

  function destroy() {
    gone = true; cancelAnimationFrame(frame); stop.abort(); sized.disconnect(); seen.disconnect();
    scene.traverse(o => { o.geometry?.dispose(); [o.material ?? []].flat().forEach(m => { Object.values(m).forEach(v => v?.isTexture && v.dispose()); m.dispose(); }); });
    scene.environment?.dispose(); renderer?.dispose(); stage.remove(); root.classList.remove('fs');
  }
  return { ready, start, goTo, refresh, destroy };
}

function softDot() {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}

function makeDust(map, count = 160) {
  const at = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) { at[i * 3] = (Math.random() - .5) * 1.1; at[i * 3 + 1] = (Math.random() - .5) * .7; at[i * 3 + 2] = (Math.random() - .5) * .6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ map, size: .006, transparent: true, opacity: .7, depthWrite: false }));
}
