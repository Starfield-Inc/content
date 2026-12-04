// Sound effects made in the browser with the Web Audio API. No audio files.
// Each effect is a recipe: a sound source, a pitch move and a volume envelope.

const RECIPES = {
  jump: { wave: 'square', from: 260, to: 720, seconds: 0.16, volume: 0.25 },
  pickup: { wave: 'sine', notes: [880, 1320], seconds: 0.09, volume: 0.35 },
  land: { noise: true, cutoff: 900, seconds: 0.12, volume: 0.6 },
  fall: { wave: 'sawtooth', from: 420, to: 70, seconds: 0.45, volume: 0.2 },
};

export const SFX_NAMES = Object.keys(RECIPES);

function envelope(ctx, out, start, seconds, volume) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  gain.connect(out);
  return gain;
}

function sweep(ctx, out, r, start) {
  const osc = ctx.createOscillator();
  osc.type = r.wave;
  osc.frequency.setValueAtTime(r.from, start);
  osc.frequency.exponentialRampToValueAtTime(r.to, start + r.seconds);
  osc.connect(envelope(ctx, out, start, r.seconds, r.volume));
  osc.start(start);
  osc.stop(start + r.seconds);
  return { node: osc, end: start + r.seconds };
}

function notes(ctx, out, r, start) {
  let node;
  r.notes.forEach((hz, i) => {
    const t = start + i * r.seconds;
    node = ctx.createOscillator();
    node.type = r.wave;
    node.frequency.setValueAtTime(hz, t);
    node.connect(envelope(ctx, out, t, r.seconds, r.volume));
    node.start(t);
    node.stop(t + r.seconds);
  });
  return { node, end: start + r.notes.length * r.seconds };
}

function noise(ctx, out, r, start) {
  const frames = Math.ceil(ctx.sampleRate * r.seconds);
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 7;
  for (let i = 0; i < frames; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = r.cutoff;
  src.connect(filter);
  filter.connect(envelope(ctx, out, start, r.seconds, r.volume));
  src.start(start);
  return { node: src, end: start + r.seconds };
}

// Schedules one effect and returns the node that ends last and the end time.
export function playSfx(ctx, out, name, start = ctx.currentTime) {
  const r = RECIPES[name];
  if (!r) throw new Error(`unknown sound effect "${name}", try one of ${SFX_NAMES.join(', ')}`);
  if (r.noise) return noise(ctx, out, r, start);
  if (r.notes) return notes(ctx, out, r, start);
  return sweep(ctx, out, r, start);
}

// Renders one effect offline so its samples can be measured or drawn.
export async function renderSfx(name, sampleRate = 44100) {
  const r = RECIPES[name];
  const seconds = (r.notes ? r.notes.length : 1) * r.seconds + 0.05;
  const ctx = new OfflineAudioContext(1, Math.ceil(sampleRate * seconds), sampleRate);
  playSfx(ctx, ctx.destination, name, 0);
  return ctx.startRendering();
}
