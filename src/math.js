// Pure helpers: no DOM and no three.js, so they are easy to test and reuse.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOutBack = t => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

/** Smoothing that behaves the same at 60 and 144 frames a second. `rate` is the share covered per 1/60 s. */
export const damp = (from, to, rate, dt) => lerp(from, to, 1 - (1 - rate) ** (dt * 60));

export const POSE = { x: 0, y: 0, zoom: 1, tilt: 0.06, turn: 0, roll: 0, explode: 0 };

/** Scroll progress 0..1 to a fractional beat, for example 2.4 is 40% of the way from beat 2 to beat 3. */
export const beatAt = (progress, count) => clamp(progress) * Math.max(0, count - 1);

/** Splits a fractional beat into the two beats it sits between and the eased amount from one to the other. */
export function between(beat, count) {
  const from = clamp(Math.floor(beat), 0, Math.max(0, count - 2));
  return { from, to: Math.min(from + 1, count - 1), t: easeInOut(clamp(beat - from)) };
}

/** Fills in a beat's pose. On narrow screens the object is centred and `mobile` overrides apply. */
export function poseFor(beat, narrow = false) {
  const pose = { ...POSE, ...beat.pose };
  if (narrow) Object.assign(pose, { x: 0, y: 0.2, zoom: Math.min(pose.zoom, 1.6) }, beat.mobile);
  return pose;
}

/** Where each object of a beat stands. One object uses the pose as it is; several are spread in a row. */
export function placesFor(beat, narrow = false) {
  const names = [beat.object ?? []].flat();
  const pose = poseFor(beat, narrow), n = names.length;
  const own = narrow ? beat.mobile : null;
  const gap = own?.spread ?? beat.spread ?? 0.5, scale = n > 1 ? (own?.scale ?? beat.scale ?? 0.62) : 1;
  return new Map(names.map((name, i) => {
    const k = i - (n - 1) / 2;
    return [name, { x: pose.x + k * gap, y: pose.y, scale, roll: pose.roll - k * 0.06, turn: pose.turn + (n > 1 ? k * 0.35 : 0), order: i }];
  }));
}

/** How visible an object is between two beats. Leaving and arriving overlap a little, so the stage is never empty. */
export function presence(inFrom, inTo, t) {
  if (inFrom && inTo) return 1;
  if (inFrom) return 1 - clamp((t - 0.08) * 1.45);
  if (inTo) return clamp((t - 0.23) * 1.45);
  return 0;
}

/** The constant float: bob, sway and drift from sines that never line up, so it does not look like a loop. */
export function float(time, phase = 0, amount = 1) {
  const t = time + phase * 7.3;
  return {
    bob: (Math.sin(t * 1.25) * 0.02 + Math.sin(t * 0.53) * 0.008) * amount,
    sway: Math.sin(t * 0.9) * 0.06 * amount,
    drift: Math.sin(t * 0.37) * 0.012 * amount,
  };
}
