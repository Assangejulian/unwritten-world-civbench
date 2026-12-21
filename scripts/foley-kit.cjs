// Run with Node and FFmpeg (libvorbis). All times are in seconds.
// CC0 field recordings from the existing archive, see web/assets/audio/CREDITS.md.
// All drum, motor, breath, string and bell parts are synthesized offline.
const {execFileSync} = require('node:child_process');
const {writeFileSync,mkdirSync} = require('node:fs');
const path = require('node:path');

const rate = 32000, tau = 2 * Math.PI;
const samples = seconds => Math.round(rate * seconds);
const peak = data => data.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
const rms = data => Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length);
const db = v => 20 * Math.log10(v);
const root = path.resolve(__dirname, '..');
const recordings = {
  archery: 'archery/', // JoeDinesSound, Ali_6868 (CC0)
  rpg: 'rpg-audio/Audio/', hit: 'impact-sounds/Audio/', // Kenney
  fantasy: 'fantasy/sfx-cc0/', // Jan Schupke
  mail: 'rpg80/', // rubberduck
  shots:'shots/shots/', blast:'explosions/explosions/', // Michel Baradari, CC BY 3.0
  horse: 'horse/' // congusbongus, ground by D4XX and grass by StephenSaldanha
};

function ffmpeg(args, input) {
  return execFileSync('ffmpeg', ['-v', 'error', '-xerror', ...args, 'pipe:1'],
    {input, windowsHide: true, maxBuffer: 4 * 1024 * 1024});
}
function decode(source, input) {
  const bytes = ffmpeg(['-i', source, '-ac', '1', '-ar', String(rate), '-f', 'f32le'], input);
  return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
}

const cache = new Map();
function take(name) {
  if (!cache.has(name)) {
    const [pack, file] = name.split('/');
    const ext = {fantasy: '.wav', horse: '.mp3', archery: '.mp3', shots: '.wav', blast: '.wav'}[pack] || '.ogg';
    cache.set(name, decode(path.join(root, 'art-source/audio', recordings[pack], file + ext)));
  }
  return cache.get(name);
}

// A normalized layer can be a recording or a generator. Use short cosine
// crossfades on cut points, including cuts through sustained sounds.
const fade = u => u >= 1 ? 1 : .5 - .5 * Math.cos(Math.PI * Math.max(0, u));
function layer(at, duration, level, waveform, attack = .001, release = .025) {
  const start = samples(at);
  const n = Math.min(samples(duration), mix.length - start);
  const audio = Float32Array.from({length: n}, (_, i) => waveform(i / rate, i)
    * fade(i / (rate * attack)) * fade((n - 1 - i) / (rate * release)));
  const gain = level / peak(audio);
  if (!Number.isFinite(gain)) throw Error('Empty or invalid audio layer.');
  for (let i = 0; i < n; i++) mix[i + start] += gain * audio[i];
}
function clip(name, at, level, speed = 1, offset = 0, length = 2) {
  const src = take(name);
  layer(at, Math.min(length, ((src.length - 1) / rate - offset) / speed), level, (_, i) => {
    const pos = offset * rate + i * speed, k = Math.floor(pos);
    return src[k] + (src[k + 1] - src[k]) * (pos - k);
  });
}

let mix, seed;
function noise() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2147483648 - 1;
}
function lowpass(hz) {
  const a = 1 - Math.exp(-tau * hz / rate);
  let state = 0;
  return input => state += (input - state) * a;
}
function drum(at, gain, hz, decay) {
  layer(at, decay * 6, gain, t => {
    const phase = tau * hz * (t + .012 * (1 - Math.exp(-68 * t)));
    return (Math.sin(phase) + .35 * Math.sin(phase * 1.59)) * Math.exp(-t / decay);
  });
}
function chime(at, gain, hz, decay) {
  // Hammered strings with a slight split between the upper partials.
  layer(at, decay * 5, gain, t => {
    const phase = tau * t * hz, env = Math.exp(-t / decay);
    return env * (Math.sin(phase) + env * (.43 * Math.sin(2.003 * phase)
      + .21 * Math.sin(1.996 * phase) + .24 * Math.sin(3.015 * phase)
      + .14 * Math.sin(5.073 * phase) * env ** 3));
  }, .004, .1);
}

function master() {
  const rumble = lowpass(44), warmth = lowpass(8650);
  const dry = mix.map(v => warmth(v - rumble(v)));
  // A few quiet, non-periodic reflections to place the layers together.
  for (const [ms, gain] of [[13,.11],[21,-.08],[32,.066],[49,.045],[78,-.028]]) {
    const delay = samples(ms / 1000);
    for (let i = delay; i < mix.length; i++) dry[i] += dry[i - delay] * gain;
  }
  const drive = Math.min(.145 / rms(dry), 2.2 / peak(dry));
  return dry.map((v, i) => Math.tanh(v * drive) * fade(i / 64)
    * fade((dry.length - i - 1) / samples(.07)));
}

// Vorbis can change transient peaks. Set gain against a decoded copy, keeping
// the closest encode when quantization straddles the target.
function save(prefix, name, data) {
  let gain = 10 ** (-3 / 20) / peak(data), best, lower, upper;
  for (let attempt = 0; attempt < 7; attempt++) {
    const pcm = Buffer.from(data.map(v => v * gain).buffer);
    const encoded = ffmpeg(['-f','f32le','-ar',String(rate),'-ac','1','-i','pipe:0',
      '-c:a','libvorbis','-q:a','7','-bitexact','-f','ogg'], pcm);
    const decoded = decode('pipe:0', encoded);
    const level = db(peak(decoded)), error = Math.abs(level + 3);
    if (!best || error < best.error) best = {encoded, decoded, level, error};
    if (best.error < .06) break;
    if (level < -3) lower = gain;
    else upper = gain;
    gain = lower && upper ? (lower + upper) / 2 : gain * 10 ** ((-3 - level) / 20);
  }
  if (!(best.error <= .1 && Math.abs(best.decoded.length - data.length) < samples(.04)))
    throw Error(`${name} failed verification at ${best.level} dBFS`);
  writeFileSync(path.join(root, 'web/assets/audio/sfx', `${prefix}-${name}.ogg`), best.encoded);
  console.log(name, data.length / rate, 's, peak', best.level.toFixed(2),
    'dBFS, RMS', db(rms(best.decoded)).toFixed(1), 'dBFS,', best.encoded.length, 'bytes');
}

function bank(prefix, entries) {
  mkdirSync(path.join(root, 'web/assets/audio/sfx'), {recursive:true});
  for (const [render, duration] of entries) {
    if (process.argv.length>2 && !process.argv.includes(render.name)) continue;
    mix = new Float32Array(samples(duration));
    seed = 72491;
    render();
    save(prefix, render.name, master());
  }
}
module.exports = {bank,layer,clip,lowpass,noise,drum,chime,tau,rate,fade,take,samples};
