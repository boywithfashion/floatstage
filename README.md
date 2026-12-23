# floatstage

Scroll-driven 3D product stories for the web. Photoreal objects float, turn and fly apart in front of giant type.

**[Open the live demo](https://boywithfashion.github.io/floatstage/)**

![Four scenes from the demo: a floating can, a camera close-up, a boombox and a headset in pieces](docs/preview.jpg)

You describe the page as a list of scenes. floatstage handles the 3D, the scrolling, the lighting, the floating motion, the colour changes and the phone layout.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
git clone https://github.com/boywithfashion/floatstage.git
cd floatstage
npm install
npm run dev
```

The demo has a playground where you can pose an object with sliders and copy the code.

## Use it in your project

floatstage is not on npm yet, so install it from GitHub. It needs a bundler such as Vite.

```sh
npm install three github:boywithfashion/floatstage
```

```html
<div id="story"></div>
```

```js
import { createStory, model } from 'floatstage';
import 'floatstage/style.css';

createStory('#story', {
  objects: {
    shoe: model('/shoe.glb'),
  },
  beats: [
    { word: 'HELLO', object: 'shoe', background: '#ff5a1f', caption: { title: 'Meet the shoe.' } },
    { word: 'CLOSE', object: 'shoe', background: '#101214', pose: { zoom: 2, turn: 0.6 } },
  ],
});
```

No parent of `#story` may use `overflow: hidden`, because that stops the stage from sticking while you scroll. Use `overflow: clip` instead.

## Scenes

Each item in `beats` is one scene.

| Option | What it does |
|---|---|
| `word` | The giant word behind the object. It is sized to fit the screen. |
| `object` | A name from `objects`, or a list of names to show in a row. |
| `background`, `ink`, `wordColor` | Colours for the scene, the text and the giant word. |
| `pose` | Where the object sits. See below. |
| `mobile` | The same settings as `pose`, plus `spread` and `scale`, for phones and upright tablets. |
| `caption` | `{ side, title, text, html }`. `side` is `left`, `right` or `center`. |
| `satellites` | `{ objects, count, radius, size, orbit }`. Small objects around the main one. |
| `spin` | Full turns made on the way to the next scene. The default is 1. Use whole numbers. |
| `rim`, `exposure`, `dust` | Edge light colour, brightness and dust colour. |
| `spread`, `scale` | The gap between objects in a row, and their size. |

`caption.html` is added to the page as it is. Never put text from your visitors in it.

### Pose

| Setting | Default | Meaning |
|---|---|---|
| `x`, `y` | `0` | Position. `1` is the right or top edge of the screen. |
| `zoom` | `1` | `2` is twice as close. |
| `turn`, `tilt`, `roll` | `0`, `0.06`, `0` | Rotation in radians. |
| `explode` | `0` | `1` moves every part all the way out. |

## Objects

```js
import { can, custom, model } from 'floatstage';

const objects = {
  // A GLB or glTF file. Meshopt compression works. Draco does not.
  camera: model('/camera.glb', { size: 0.3, hide: /strap/i }),

  // Change materials by the names used in the file.
  headset: model('/headset.glb', { materials: { shell: { color: '#fff', clearcoat: 1 } } }),

  // A photoreal drinks can with your own label. It needs no file.
  drink: can({ name: 'FIZZ', color: '#6b2bff', band: '#24007a', ink: '#fff' }),

  // Anything you build in three.js.
  ring: custom(() => new THREE.Mesh(new THREE.TorusGeometry(), new THREE.MeshStandardMaterial())),
};
```

`size` is the length of the longest side. At `zoom: 1` the screen is about `0.55` tall.

### Making a model come apart

Any model made of separate parts can explode. By default each part moves away from the centre. To choose the directions yourself, return `[right, up, forward]` for each part name:

```js
model('/headset.glb', {
  explode: {
    tumble: 0.1, // how much the parts rotate
    path: name => (name === 'band' ? [0, 0.3, 0] : null), // null keeps a part in place
  },
});
```

## Options and methods

```js
const story = createStory('#story', {
  objects,
  beats,
  scrollTo: y => lenis.scrollTo(y),           // use your own smooth scrolling
  onProgress: p => console.log(p),            // loading, from 0 to 1
  onBeat: (index, beat) => console.log(index),
  autoplay: false,                            // wait for story.start(), for example after a loader
});

await story.ready;  // every object has loaded
story.start();      // play the entrance
story.goTo(2);      // scroll to a scene
story.refresh();    // apply changes you made to beats
story.destroy();    // remove it and free the memory
```

## Good to know

- Rendering pauses when the story is off screen or the tab is hidden.
- With "reduce motion" turned on, the floating and the scroll easing stop.
- Without WebGL, visitors still get the words, the colours and the captions.
- The giant word uses the `--fs-display` CSS variable for its font.

## Where it comes from

floatstage grew out of 3D sites built by [Avonyx Studio](https://www.avonyxstudio.com/), including [Sunpress](https://www.avonyxstudio.com/showcase/sunpress/index.html).

## Contributing and license

See [CONTRIBUTING.md](CONTRIBUTING.md). The code is [MIT](LICENSE), so you can use it in client work. The demo models are listed in [CREDITS.md](CREDITS.md).
