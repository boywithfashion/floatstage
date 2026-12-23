import '@fontsource-variable/anybody/wdth.css';
import '@fontsource-variable/instrument-sans';
import 'floatstage/style.css';
import Lenis from 'lenis';
import { createStory } from 'floatstage';
import { beats, objects, storyObjects } from './beats.js';

const REPO = 'https://github.com/boywithfashion/floatstage';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
$$('[data-repo]').forEach(a => { a.href = REPO; });

// ---- smooth scrolling
const lenis = still ? null : new Lenis({ duration: 1.2, easing: t => Math.min(1, 1.001 - 2 ** (-10 * t)), autoRaf: true });
const glide = to => (lenis ? lenis.scrollTo(to, { duration: 1.5 }) : typeof to === 'number' ? scrollTo(0, to) : to.scrollIntoView());
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'), goal = a && document.querySelector(a.hash || null);
  if (goal) { e.preventDefault(); glide(goal); history.replaceState(null, '', a.hash); }
});

// ---- the story
if (!location.hash) { history.scrollRestoration = 'manual'; scrollTo(0, 0); }
const ui = c => document.documentElement.style.setProperty('--ui', c);
let ink = beats[0].ink;
const story = createStory('#story', {
  objects: storyObjects, beats, scrollTo: glide, autoplay: false,
  onProgress: p => { $('#pct').textContent = Math.round(p * 100); },
  onBeat: (_, b) => { ink = b.ink; headerInk(); },
});
const open = () => { if (document.body.classList.contains('open')) return; document.body.classList.add('open'); story.start(); setTimeout(() => $('#loader').remove(), 1300); };
story.ready.then(open, err => { console.error(err); open(); });

// ---- header colour, horizontal steps
const how = $('#how'), track = $('.track'), zones = [['#story', () => ink], ['.ticker', () => '#fff'], ['#how', () => '#fff'], ['#playground', () => '#1c1611'], ['#code', () => '#fff'], ['footer', () => '#2a0c00']];
function headerInk() {
  for (const [s, c] of zones) { const r = $(s).getBoundingClientRect(); if (r.top <= 36 && r.bottom > 36) return ui(c()); }
}
let lastY = 0;
function onScroll() {
  headerInk();
  const past = $('#story').getBoundingClientRect().bottom < 80; // below the story the header steps aside while you read
  if (Math.abs(scrollY - lastY) > 6) { document.body.classList.toggle('reading', past && scrollY > lastY); lastY = scrollY; }
  const r = how.getBoundingClientRect(), p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
  track.style.transform = `translate3d(${-p * Math.max(0, track.scrollWidth - innerWidth)}px,0,0)`;
}
addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll();
$$('.ticker div').forEach(d => { d.innerHTML = ['Sneakers', 'Coffee', 'Headphones', 'Watches', 'Burgers', 'Bikes', 'Perfume', 'Chairs'].map(w => `<span>${w}</span><i></i>`).join(''); });

// ---- playground: one live scene, loaded only when it is close
const scene = { object: 'camera', background: '#e4dccb', ink: '#1c1611', dust: '#ffffff', pose: { zoom: 1, turn: -.45, tilt: .12, roll: 0, explode: 0 }, mobile: {} };
const limits = { zoom: [.6, 2.6], turn: [-3.14, 3.14], tilt: [-.8, .8], roll: [-.8, .8], explode: [0, 1] };
const starts = { can: { zoom: 1, turn: 0, tilt: .06, roll: .14, explode: 0 }, camera: { ...scene.pose }, boombox: { zoom: .95, turn: .35, tilt: .1, roll: .06, explode: 0 }, headset: { zoom: .9, turn: -.5, tilt: .14, roll: 0, explode: .5 } };
let play;
$('.picks').innerHTML = Object.keys(objects).map(k => `<button type="button" data-pick="${k}" aria-pressed="${k === scene.object}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('');
$('.sliders').innerHTML = Object.entries(limits).map(([k, [a, b]]) => `<label><span>${k}</span><input type="range" name="${k}" min="${a}" max="${b}" step="0.01"><output></output></label>`).join('');
function show() {
  Object.assign(scene.mobile, scene.pose, { y: 0 });
  for (const k in limits) { const i = $(`[name=${k}]`); i.value = scene.pose[k]; i.nextElementSibling.textContent = (+scene.pose[k]).toFixed(2); i.style.setProperty('--at', `${(scene.pose[k] - limits[k][0]) / (limits[k][1] - limits[k][0]) * 100}%`); }
  $('[name=explode]').closest('label').hidden = scene.object !== 'headset'; // the only model here with separate parts
  const pose = Object.entries(scene.pose).filter(([, v]) => +v).map(([k, v]) => `${k}: ${+(+v).toFixed(2)}`).join(', ');
  $('#out').textContent = `{\n  word: 'HELLO',\n  object: '${scene.object}',\n  background: '${scene.background}',\n  pose: { ${pose} },\n}`;
  play?.refresh();
}
$('.sliders').addEventListener('input', e => { scene.pose[e.target.name] = +e.target.value; show(); });
$('.picks').addEventListener('click', e => {
  const k = e.target.dataset.pick; if (!k) return;
  scene.object = k; Object.assign(scene.pose, starts[k]); $$('[data-pick]').forEach(b => { b.ariaPressed = b.dataset.pick === k; }); show(); play?.start();
});
show();
new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); play = createStory('#play', { objects, beats: [scene] }); } }, { rootMargin: '900px' }).observe($('#playground'));

// ---- code and copy buttons
$('#mini').textContent = `import { createStory, model } from 'floatstage';
import 'floatstage/style.css';

createStory('#story', {
  objects: {
    shoe: model('/shoe.glb'),
  },
  beats: [
    { word: 'HELLO', object: 'shoe', background: '#ff5a1f',
      caption: { title: 'Meet the shoe.' } },
    { word: 'CLOSE', object: 'shoe', background: '#101214',
      pose: { zoom: 2, turn: 0.6 } },
  ],
});`;
let timer;
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  let message = 'Copied';
  try { await navigator.clipboard.writeText($(`#${b.dataset.copy}`).textContent); } catch { message = 'Copying is blocked here. Select the code instead.'; }
  const t = $('#toast'); t.textContent = message; t.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 2000);
});
