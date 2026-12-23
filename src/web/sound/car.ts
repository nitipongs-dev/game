/*
 * A racing car made of WebAudio nodes. There are no sound files: every sound is worked out while it plays.
 * `npm run sounds` renders them all for listening and measuring.
 */

export type Sound =
  /** Three beeps, one for each starting light, and a driver who cannot wait. */
  | { name: 'lights' }
  /** The start of a round, with its first number. */
  | { name: 'launch' }
  /** A car passes with every other number, each time a slightly different one. */
  | { name: 'flyby'; car: number }
  /** A mark. */
  | { name: 'shift' }
  /** Revs that climb while the last seconds run out. */
  | { name: 'hurry'; left: number }
  /** The engine dies: time is up. */
  | { name: 'stall' }
  /** BINGO! is first gear. RUSH! changes up once for every further line. */
  | { name: 'gears'; from: number; to: number }
  /** YO! */
  | { name: 'yo' }
  /** The end of the game. */
  | { name: 'finish' };

/** Where a sound is made and where it goes. */
interface Studio {
  ctx: BaseAudioContext;
  out: AudioNode;
}

type Point = readonly [second: number, value: number];

/** Pitch is how many times a second a cylinder fires. A top gear of 1760 is a ten-cylinder engine at 21,000 rpm. */
const GEARS = [880, 988, 1109, 1319, 1480, 1760];
const CYLINDERS = 10;

/** Values glide by ratio, as the ear hears them, and a ratio cannot reach zero. */
const SILENT = 0.0001;

function glide(param: AudioParam, at: number, points: readonly Point[]): void {
  points.forEach(([second, value], index) => {
    if (index === 0) param.setValueAtTime(value, at + second);
    else param.exponentialRampToValueAtTime(value, at + second);
  });
}

function once<T>(make: (ctx: BaseAudioContext) => T): (ctx: BaseAudioContext) => T {
  const made = new WeakMap<BaseAudioContext, T>();
  return (ctx) => {
    if (!made.has(ctx)) made.set(ctx, make(ctx));
    return made.get(ctx)!;
  };
}

/** Two seconds of noise, the same every time. */
const noise = once((ctx) => {
  const buffer = new AudioBuffer({ length: ctx.sampleRate * 2, sampleRate: ctx.sampleRate });
  const samples = buffer.getChannelData(0);
  let state = 1;
  for (let i = 0; i < samples.length; i++) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    samples[i] = state / 2 ** 31;
  }
  return buffer;
});

/** One turn of the engine. The cylinders never fire quite alike, and that is what makes it rasp. */
const exhaust = (rasp: number) =>
  once((ctx) => {
    const waves = new Float32Array(121);
    for (let n = 3; n < waves.length; n++) {
      const share = n % CYLINDERS === 0 ? 1 : n % (CYLINDERS / 2) === 0 ? 0.55 : rasp * (0.11 + 0.07 * Math.sin(n * 7));
      waves[n] = share / Math.max(1, n / 5) ** 0.7;
    }
    return new PeriodicWave(ctx, { imag: waves });
  });
const racing = exhaust(1);
const singing = exhaust(0.3);

const overdrive = Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 2.6));

function hiss({ ctx }: Studio, at: number, end: number): AudioBufferSourceNode {
  const source = new AudioBufferSourceNode(ctx, { buffer: noise(ctx), loop: true });
  source.start(at);
  source.stop(end);
  return source;
}

/** A racing engine. The throttle, usually from 0 to 1, makes it louder and brighter. */
function engine(studio: Studio, at: number, pitch: readonly Point[], throttle: readonly Point[], voice = racing): void {
  const { ctx, out } = studio;
  const end = at + throttle.at(-1)![0];
  const run = <T extends AudioScheduledSourceNode>(source: T): T => {
    source.start(at);
    source.stop(end);
    return source;
  };
  const firing = run(new ConstantSourceNode(ctx, { offset: 0 }));
  const power = run(new ConstantSourceNode(ctx, { offset: 0 }));
  glide(firing.offset, at, pitch);
  glide(power.offset, at, throttle);

  const turning = firing.connect(new GainNode(ctx, { gain: 1 / CYLINDERS }));
  const air = hiss(studio, at, end);
  // Revs are never quite steady.
  const shiver = air
    .connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 24 }))
    .connect(new GainNode(ctx, { gain: 700 }));
  const block = new GainNode(ctx, { gain: 0.6 });
  for (const detune of [-8, 8]) {
    const bank = run(new OscillatorNode(ctx, { periodicWave: voice(ctx), frequency: 0, detune }));
    turning.connect(bank.frequency);
    shiver.connect(bank.detune);
    bank.connect(block);
  }

  // The exhaust: hot air that is torn up by every shot, in a pipe that rings.
  const blast = new GainNode(ctx, { gain: 0 });
  block.connect(blast.gain);
  air.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 3600, Q: 0.6 })).connect(blast);
  const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 900, Q: 0.4 });
  power.connect(new GainNode(ctx, { gain: 6500 })).connect(tone.frequency);
  const loud = new GainNode(ctx, { gain: 0 });
  power.connect(loud.gain);
  const pipe = new BiquadFilterNode(ctx, { type: 'peaking', frequency: 1150, Q: 0.9, gain: 5 });
  block.connect(new WaveShaperNode(ctx, { curve: overdrive })).connect(pipe);
  blast.connect(pipe);
  pipe
    .connect(new BiquadFilterNode(ctx, { type: 'peaking', frequency: 2700, Q: 1.1, gain: 6 }))
    .connect(new BiquadFilterNode(ctx, { type: 'highpass', frequency: 280 }))
    .connect(tone)
    .connect(loud)
    .connect(new GainNode(ctx, { gain: 0.26 }))
    .connect(out);
}

/** A short knock of noise: a gear that drops in, or fuel that burns in the exhaust. */
function knock(studio: Studio, at: number, frequency: number, seconds: number, level: number): void {
  const { ctx, out } = studio;
  const hit = new GainNode(ctx, { gain: 0 });
  glide(hit.gain, at, [[0, level], [seconds, SILENT]]);
  hiss(studio, at, at + seconds)
    .connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency, Q: 1.1 }))
    .connect(hit)
    .connect(out);
}

/** Tyres that slide: a few close notes that shiver. */
function screech(studio: Studio, at: number, seconds: number, level: number): void {
  const { ctx, out } = studio;
  const end = at + seconds;
  const grip = new GainNode(ctx, { gain: 0 });
  glide(grip.gain, at, [[0, SILENT], [0.05, level], [seconds * 0.6, level * 0.8], [seconds, SILENT]]);
  grip.connect(out);
  const air = hiss(studio, at, end);
  const shiver = air
    .connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 50 }))
    .connect(new GainNode(ctx, { gain: 1500 }));
  for (const frequency of [1010, 1290, 2130]) {
    const rubber = new OscillatorNode(ctx, { type: 'sawtooth', frequency });
    shiver.connect(rubber.detune);
    glide(rubber.frequency, at, [[0, frequency * 1.06], [seconds, frequency * 0.94]]);
    rubber.start(at);
    rubber.stop(end);
    rubber
      .connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: frequency * 1.3, Q: 1.4 }))
      .connect(new GainNode(ctx, { gain: 0.3 }))
      .connect(grip);
  }
  air
    .connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 2600, Q: 2.5 }))
    .connect(new GainNode(ctx, { gain: 0.5 }))
    .connect(grip);
}

function beep({ ctx, out }: Studio, at: number, frequency: number, seconds: number, level: number): void {
  const lamp = new OscillatorNode(ctx, { type: 'square', frequency });
  const gate = new GainNode(ctx, { gain: 0 });
  glide(gate.gain, at, [[0, SILENT], [0.006, level], [seconds - 0.03, level], [seconds, SILENT]]);
  lamp.connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2600 })).connect(gate).connect(out);
  lamp.start(at);
  lamp.stop(at + seconds);
}

/** Grandstands: whatever is loud comes back twice, softer and duller. */
function stands({ ctx, out }: Studio): Studio {
  const track = new GainNode(ctx);
  track.connect(out);
  for (const [delayTime, gain] of [[0.085, 0.26], [0.19, 0.15]]) {
    track
      .connect(new DelayNode(ctx, { delayTime }))
      .connect(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2300 }))
      .connect(new GainNode(ctx, { gain }))
      .connect(out);
  }
  return { ctx, out: track };
}

/** A driver who blips the throttle. */
function blip(studio: Studio, at: number, hz: number, throttle: number): void {
  engine(
    studio,
    at,
    [[0, hz], [0.15, hz * 1.65], [0.5, hz * 0.95]],
    [[0, SILENT], [0.04, throttle], [0.16, throttle], [0.5, SILENT]],
  );
}

/** A car that passes at 300 km/h: high as it comes, low as it goes, and loudest right here. */
function pass({ ctx, out }: Studio, at: number, hz: number, seconds: number, throttle: number, side: 1 | -1): void {
  const [speed, sound, metres] = [83, 343, 9];
  const steps = 40;
  const way = Array.from({ length: steps + 1 }, (_, step) => {
    const second = (seconds * step) / steps;
    const along = speed * (second - seconds * 0.4);
    const distance = Math.hypot(along, metres);
    return { second, near: metres / distance, along: along / distance };
  });
  const panner = new StereoPannerNode(ctx);
  way.forEach(({ second, along }) => panner.pan.linearRampToValueAtTime(along * side * 0.8, at + second));
  panner.connect(out);
  engine(
    { ctx, out: panner },
    at,
    way.map(({ second, along }) => [second, (hz * sound) / (sound + speed * along)]),
    way.map(({ second, near }, step) => [second, step % steps === 0 ? SILENT : throttle * near]),
  );
}

/** Pulls through the gears. Every gear ends on a higher note than the last, and a little louder. */
function gears(studio: Studio, at: number, from: number, to: number): number {
  const pitch: Point[] = [];
  const throttle: Point[] = [[0, SILENT]];
  let second = 0;
  for (let gear = from; gear <= to; gear++) {
    const top = GEARS[Math.min(gear, GEARS.length) - 1];
    const power = Math.min(1.1, 0.6 + 0.1 * gear);
    const last = gear === to;
    const pull = last ? 0.44 : 0.34;
    pitch.push([second, top * (gear === 1 ? 0.48 : 0.7)], [second + pull * 0.85, top]);
    throttle.push([second + 0.03, power], [second + pull, power]);
    second += pull;
    if (last) {
      pitch.push([second + 0.12, top]);
      throttle.push([second + 0.12, power * 0.9], [second + 0.43, SILENT]);
    } else {
      pitch.push([second, top]);
      throttle.push([second + 0.015, power * 0.2]);
      knock(studio, at + second, 1500, 0.05, 1);
      second += 0.02;
    }
  }
  engine(studio, at, pitch, throttle);
  return second + 0.43;
}

/** Schedules a sound and returns how many seconds it takes. */
export function perform(sound: Sound, ctx: BaseAudioContext, out: AudioNode, at: number): number {
  const close: Studio = { ctx, out };
  switch (sound.name) {
    case 'lights':
      [0, 1, 2].forEach((light) => {
        beep(close, at + light, 880, 0.16, 0.16);
        blip(close, at + light + 0.12, 330 * 1.22 ** light, 0.3 + 0.1 * light);
      });
      return 2.62;
    case 'launch':
      engine(
        stands(close),
        at,
        [[0, 520], [0.09, 1040], [0.17, 760], [0.55, 1109], [0.57, 800], [1, 1319], [1.4, 1050]],
        [[0, SILENT], [0.03, 1], [0.55, 1], [0.565, 0.2], [0.59, 1], [0.95, 0.75], [1.4, SILENT]],
      );
      screech(close, at, 0.4, 0.12);
      knock(close, at + 0.555, 1500, 0.05, 0.8);
      return 1.4;
    case 'flyby': {
      const { car } = sound;
      pass(stands(close), at, 1230 * [1, 0.94, 1.06, 0.97, 1.03][car % 5], 1.05, 0.46, car % 2 === 0 ? 1 : -1);
      return 1.05;
    }
    case 'shift':
      knock(close, at, 3400, 0.022, 1);
      knock(close, at + 0.036, 1900, 0.05, 1.3);
      engine(
        close,
        at + 0.03,
        [[0, 560], [0.07, 820], [0.17, 700]],
        [[0, SILENT], [0.02, 0.45], [0.07, 0.4], [0.17, SILENT]],
      );
      return 0.2;
    case 'hurry': {
      const { left } = sound;
      for (let second = Math.max(1, Math.round(left)); second >= 1; second--) {
        blip(close, at + Math.max(0, left - second), 330 * 1.2 ** (4 - second), 0.3 + 0.06 * (4 - second));
      }
      return left;
    }
    case 'stall':
      engine(
        close,
        at,
        [[0, 620], [0.5, 150], [0.75, 90]],
        [[0, SILENT], [0.03, 0.6], [0.12, 0.14], [0.17, 0.5], [0.27, 0.1], [0.34, 0.42], [0.45, 0.06], [0.53, 0.3], [0.75, SILENT]],
      );
      knock(close, at + 0.6, 700, 0.07, 0.9);
      knock(close, at + 0.78, 560, 0.09, 0.8);
      return 0.9;
    case 'gears':
      return gears(stands(close), at, sound.from, sound.to);
    case 'yo': {
      const track = stands(close);
      // Up to the limiter, where the revs flutter, and away.
      const limit = GEARS.at(-1)!;
      const flutter = [0, 1, 2, 3].flatMap((beat): Point[] => [
        [0.36 + beat * 0.06, limit],
        [0.39 + beat * 0.06, limit * 0.9],
      ]);
      const cut = [0, 1, 2, 3].flatMap((beat): Point[] => [
        [0.36 + beat * 0.06, 1.5],
        [0.385 + beat * 0.06, 0.5],
      ]);
      engine(
        track,
        at,
        [[0, 700], [0.33, limit], ...flutter, [0.62, limit * 0.72], [1, limit * 1.02], [1.3, limit * 0.78], [1.75, limit * 0.7]],
        [[0, SILENT], [0.03, 1.2], [0.33, 1.5], ...cut, [0.62, 1.5], [1.05, 1.5], [1.3, 0.7], [1.75, SILENT]],
      );
      screech(track, at + 0.3, 0.75, 0.34);
      knock(track, at + 0.6, 1300, 0.09, 1);
      return 1.75;
    }
    case 'finish': {
      const track = stands(close);
      pass(track, at, 1400, 1.1, 1, 1);
      pass(track, at + 0.3, 1280, 1.1, 0.8, 1);
      pass(track, at + 0.52, 1190, 1.1, 0.7, -1);
      // The winner's lap of honour: an engine that sings.
      const tune: Point[] = [[0.17, 880], [0.17, 1109], [0.17, 1319], [0.17, 1480], [0.17, 1319], [1.1, 1760]];
      let second = 1.15;
      for (const [length, hz] of tune) {
        const chord = length > 1 ? [1, 0.75, 0.63] : [1];
        for (const share of chord) {
          engine(
            track,
            at + second,
            [[0, hz * share * 0.8], [0.04, hz * share], [length, hz * share]],
            [[0, SILENT], [0.02, 1.1 / chord.length ** 0.5], [length * 0.6, 1 / chord.length ** 0.5], [length, SILENT]],
            singing,
          );
        }
        second += length;
      }
      return second;
    }
  }
}

/** The last stage before the loudspeaker. It keeps loud moments from crackling. */
export function limiter(ctx: BaseAudioContext): AudioNode {
  const desk = new DynamicsCompressorNode(ctx, { threshold: -9, knee: 6, ratio: 14, attack: 0.002, release: 0.12 });
  desk.connect(ctx.destination);
  return desk;
}
