import { SFX_NAMES, playSfx, renderSfx } from './sfx.js';

function draw(canvas, samples) {
  const g = canvas.getContext('2d');
  const mid = canvas.height / 2;
  g.strokeStyle = '#f2b544';
  g.beginPath();
  for (let x = 0; x < canvas.width; x++) {
    const i = Math.floor((x / canvas.width) * samples.length);
    g.lineTo(x, mid - samples[i] * mid * 0.95);
  }
  g.stroke();
}

const report = [];
let live;
for (const name of SFX_NAMES) {
  const buffer = await renderSfx(name);
  const samples = buffer.getChannelData(0);
  let peak = 0;
  let sum = 0;
  for (const s of samples) {
    peak = Math.max(peak, Math.abs(s));
    sum += s * s;
  }
  const row = {
    name,
    seconds: +buffer.duration.toFixed(3),
    sampleRate: buffer.sampleRate,
    peak: +peak.toFixed(3),
    rms: +Math.sqrt(sum / samples.length).toFixed(3),
  };
  report.push(row);

  const el = document.createElement('div');
  el.className = 'fx';
  el.innerHTML = `<button>${name}</button><canvas width="420" height="70"></canvas>
    <span><code>${row.seconds} s</code>, ${row.sampleRate} Hz, peak ${row.peak}, RMS ${row.rms}</span>`;
  el.querySelector('button').onclick = () => {
    live ??= new AudioContext();
    playSfx(live, live.destination, name);
  };
  draw(el.querySelector('canvas'), samples);
  document.getElementById('list').append(el);
}
window.__sfxReport = report;
