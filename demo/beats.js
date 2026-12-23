import { can, model } from 'floatstage';

const file = name => `./models/${name}.glb`;
const FONT = '"Anybody Variable"';

// Where each headset part goes when it comes apart, as a share of the headset's size: [right, up, forward].
const FLIGHT = { plate: [.66, 0, 0], rgb: [.52, 0, 0], cup: [.36, 0, 0], yoke: [.36, .06, 0], pcb: [.24, 0, 0], battery: [.24, 0, 0], driver: [.13, 0, 0], baffle: [.03, 0, 0], cushion: [-.1, 0, 0], slider: [.2, .2, 0], pad: [0, .16, 0], band: [0, .25, 0], spine: [0, .34, 0], mic: [.1, -.06, .22] };
function flight(name) {
  const [part, side] = name.split('_'), [x, y, z] = FLIGHT[part] ?? [0, 0, 0];
  return [side === 'L' ? -x : x, y, z];
}

export const objects = {
  can: can({ name: 'FLOAT', font: FONT, color: '#fff1dc', band: '#ff5a1f', ink: '#e23f08', lines: ['SPARKLING CITRUS', 'NOTHING ADDED', '330 ML', 'SERVE COLD'] }),
  camera: model(file('camera'), { size: .3, hide: /strap/i }),
  boombox: model(file('boombox'), { size: .4 }),
  headset: model(file('headset'), { size: .34, explode: { tumble: .1, path: flight }, materials: {
    shell: { color: '#e9edf2', roughness: .42, clearcoat: .35, clearcoatRoughness: .4 },
    leather: { color: '#26343a', roughness: .62, sheen: .5, sheenColor: '#8fb5b0' },
    fabric: { color: '#1b272b', roughness: .95 },
    plate: { color: '#101a1c', roughness: .2, clearcoat: 1 },
    gunmetal: { color: '#8d979c', roughness: .3 },
    rgb: { color: '#0b2a22', emissive: '#4dffc0', emissiveIntensity: 1.6 },
    pcb: { color: '#0b7a4b' },
    battery: { color: '#ff5a1f', roughness: .4 },
  } }),
};
const fruit = { lemon: model(file('lemon'), { size: .085 }), lime: model(file('lime'), { size: .07 }), pomegranate: model(file('pomegranate'), { size: .1 }) };
export const storyObjects = { ...objects, ...fruit };

export const beats = [
  { word: 'FLOAT', object: 'can', background: '#ff5a1f', ink: '#fff', pose: { y: .1, zoom: .98, roll: .14 },
    caption: { side: 'center', title: 'Make any product float.', text: 'An open-source starter for 3D product pages. Keep scrolling.' } },
  { word: 'FRESH', object: 'can', background: '#ffb800', ink: '#2b1d00', pose: { x: .2, y: .04, zoom: 1.02, roll: -.2 },
    satellites: { objects: ['lemon', 'lime', 'pomegranate'], count: 5, radius: .21 },
    caption: { title: 'Drinks, with fruit in orbit.', text: 'Small objects circle the big one, each at its own pace.' } },
  { word: 'FOCUS', object: 'camera', background: '#aeb6bd', ink: '#14181b', pose: { x: -.18, y: .06, zoom: 1.15, tilt: .12, turn: -.45 }, mobile: { zoom: .95 },
    caption: { side: 'right', title: 'Cameras, in studio light.', text: 'Real reflections, a warm key light and a cool edge.' }, spin: 0 },
  { word: 'CLOSER', object: 'camera', background: '#0e1216', ink: '#e8f1f8', wordColor: '#26323c', dust: '#8fd0ff', rim: '#58b6ff', exposure: 1.15, pose: { x: .36, y: .1, zoom: 1.75, tilt: .1, turn: .5 },
    caption: { title: 'Close enough to touch.', text: 'Zoom right in on the detail that sells it.' } },
  { word: 'LOUD', object: 'boombox', background: '#2b3cff', ink: '#fff', rim: '#ff6ad5', pose: { x: -.14, y: .06, zoom: .98, tilt: .1, turn: .35, roll: .06 }, mobile: { zoom: .72 },
    caption: { side: 'right', title: 'Speakers with some swagger.', text: 'Every scene opens as a circle from the object itself.' } },
  { word: 'WHOLE', object: 'headset', background: '#0f7a5a', ink: '#eafff6', pose: { x: .16, y: .04, zoom: 1.1, tilt: .1, turn: -.55, roll: -.08 }, mobile: { zoom: .95 }, spin: 0,
    caption: { title: 'Start with it in one piece.', text: 'Then scroll once more.' } },
  { word: 'APART', object: 'headset', background: '#07261d', ink: '#d9fff0', wordColor: '#12b886', dust: '#7dffd0', rim: '#7dffd0', pose: { x: .08, y: 0, zoom: .84, tilt: .16, turn: -.4, explode: 1 }, mobile: { x: -.03, y: .16, zoom: .48 },
    caption: { title: 'Then pull it to pieces.', text: 'If your model has separate parts, they can fly.' } },
  { word: 'YOURS', object: ['headset', 'can', 'camera'], background: '#f4eee2', ink: '#1c1611', wordColor: '#ff5a1f', pose: { y: .1, zoom: .9 }, spread: .54, scale: .78, mobile: { x: .04, y: .14, zoom: .86, spread: .64, scale: .5 },
    caption: { side: 'center', title: 'Now put yours here.', html: '<div class="row"><a class="pill solid" href="#playground">Try the playground</a><a class="pill" href="#code">See the code</a></div>' } },
];
