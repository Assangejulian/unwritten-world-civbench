'use strict';

// Original offline synthesis. Run with Node and FFmpeg (libvorbis) on PATH.
// No samples, intermediate files, or game state are needed.
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const output = path.resolve(__dirname, '../web/assets/audio/sfx');
const rate = 32000, tau = Math.PI * 2;
const frames = seconds => Math.round(seconds * rate);
let seed, mix;

function random(min = 0, max = 1) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return min + (max - min) * seed / 4294967296;
}

function smooth(x) {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
}

// Independent smooth control signals for gust speed, buffeting and pitch drift.
function drift(hz) {
  const points = Array.from({length: Math.ceil(mix.length * hz / rate) + 2}, () => random(-1, 1));
  return t => {
    const x = t * hz, i = Math.floor(x);
    return points[i] + (points[i + 1] - points[i]) * smooth(x - i);
  };
}

function swell(t, peak, rise, fall) {
  const x = (t - peak) / (t < peak ? rise : fall);
  return Math.exp(-x * x);
}

function layer(start, seconds, sample) {
  const offset = frames(start), n = Math.min(frames(seconds), mix.length - offset);
  for (let i = 0; i < n; i++) mix[offset + i] += sample(i / rate);
}

// Resonant bandpass with unit noise power across bandwidths. Keep both filter
// states alive while the centre frequency changes to avoid retriggering a howl.
function band(start, seconds, hz, q, envelope) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  let b, a1, a2;
  function tune(f) {
    const angle = tau * f / rate, alpha = Math.sin(angle) / (2 * q);
    b = Math.sqrt(3 * alpha / (1 + alpha));
    a1 = 2 * Math.cos(angle) / (1 + alpha);
    a2 = (alpha - 1) / (1 + alpha);
  }
  if (typeof hz === 'number') tune(hz);
  layer(start, seconds, t => {
    if (typeof hz === 'function') tune(hz(t));
    const x = random(-1, 1), y = b * (x - x2) + a1 * y1 + a2 * y2;
    x2 = x1; x1 = x;
    y2 = y1; y1 = y;
    return y * envelope(t);
  });
}

function air(hz, q, gain, motion) {
  band(0, mix.length / rate, hz, q, t => gain * motion(t));
}

function burst(start, hz, q, gain, decay, attack = .001) {
  band(start, decay * 7, hz, q, t => gain * smooth(t / attack) * Math.exp(-t / decay));
}

// A damped mode with an exponential pitch trajectory. The analytic phase
// integral keeps even a rapid change in bubble radius or impact pitch smooth.
function mode(start, from, to, gain, decay, glide = decay * .4) {
  layer(start, decay * 7, t => {
    const phase = to * t + (from - to) * glide * (1 - Math.exp(-t / glide));
    return gain * smooth(t / .0006) * Math.exp(-t / decay) * Math.sin(tau * phase);
  });
}

function eruption() {
  // Pressure builds beneath the first rupture. A second vent opens inside
  // the ash column, followed by incandescent rocks tumbling down the slope.
  const churn = drift(16), turbulence = drift(4.3);
  const plume = t => (.2 * swell(t, .19, .14, .12) + swell(t, .36, .075, .73)
    + .61 * swell(t, 1.27, .23, .77)) * (1 + .21 * churn(t) + .17 * turbulence(t));
  air(81, 1.55, .34, plume);
  air(t => 221 + 73 * turbulence(t), .81, .21, plume);
  air(t => 470 + 560 * plume(t), .96, .095, plume);
  for (const [at, power] of [[.229, .48], [.294, 1], [.437, .46], [1.084, .59]]) {
    burst(at, 590, .71, .79 * power, .083);
    burst(at, 2020, .85, .42 * power, .042);
    burst(at + .018, 107, 1.2, .52 * power, .28, .013);
    mode(at + .009, 148, 46, 1.16 * power, .24, .04);
  }
  for (let i = 0; i < 67; i++) {
    const at = random(.63, 3.04), size = random(.2, 1);
    const gain = size ** 2 * (.11 + .24 * swell(at, 1.83, .5, .6));
    burst(at, 330 / size, 1.45, gain, .049 * size);
    burst(at + .005, 1530 / size, .78, gain * .6, .013);
    mode(at + .003, 203 / size, 131 / size, gain, .036 * size);
    burst(at + random(.045, .119), 620 / size, 1.3, gain * .37, .019);
  }
}

function flood() {
  // Two breakers, a tumbling low current, then isolated bubbles in the runoff.
  const eddy = drift(6.4), foam = drift(29);
  const current = t => swell(t, .51, .32, .55) + .81 * swell(t, 1.46, .27, .72);
  air(t => 157 + 51 * eddy(t), 1.17, .24, t => current(t) * (1 + .37 * eddy(t)));
  air(t => 430 + 235 * eddy(t), 1.9, .13, current);
  for (const [at, power] of [[.26, 1], [.58, .61], [1.24, .83], [1.68, .42]]) {
    burst(at, 246, 1.2, .52 * power, .26, .043);
    burst(at + .05, 1300, .74, .23 * power, .23, .071);
    burst(at + .071, 4400, .83, .115 * power, .24, .096);
  }
  air(2840, .63, .061, t => current(t) * (1 + .45 * foam(t)));
  for (let i = 0; i < 850; i++) {
    const at = random(.065, 2.84), f = 360 * 13 ** random();
    const amp = random(.02, .23) * (.24 + current(at)) * (1 + .47 * foam(at));
    const decay = random(4, 14) / f;
    mode(at, f, f * random(1.07, 1.43), amp, decay);
    burst(at, f * 1.61, 1.5, amp * .54, .006);
  }
  // A close splash and the air pocket immediately below it.
  burst(.352, 731, .97, .84, .026, .003);
  mode(.362, 216, 347, .65, .032);
}

function blizzard() {
  // A high singing crosswind bends in and out of tune over drifting snow.
  const wind = drift(3.7), flutter = drift(18), spindrift = drift(35);
  const gust = t => swell(t, .64, .37, .46) + .78 * swell(t, 1.92, .58, .61);
  const pitch = t => 441 + 265 * gust(t) + 57 * wind(t) + 9 * flutter(t);
  air(t => pitch(t) * .49, 3.8, .205, t => gust(t) * (1 + .38 * wind(t)));
  air(pitch, 39, .17, gust);
  air(t => pitch(t) * 1.97 + 31 * wind(t), 52, .062, t => gust(t) ** 2);
  air(t => 1730 + 2700 * gust(t), .95, .088, t => gust(t) * (1 + .33 * flutter(t)));
  air(6620, 1.7, .044, t => swell(t, 1.23, .46, .82) * (1 + .57 * spindrift(t)));
  for (let i = 0; i < 109; i++) {
    const at = random(.16, 2.72), f = random(1810, 4980);
    const gain = random(.09, .52) * (swell(at, .41, .1, .2) + .72 * swell(at, 1.72, .18, .31));
    burst(at, f * 1.4, .9, gain, .0038);
    mode(at, f * 1.042, f, gain * .85, .012);
    mode(at, f * 1.64, f * 1.62, gain * .42, .007);
  }
  for (const [at, power] of [[.328, 1], [.347, .52], [1.62, .63]]) {
    burst(at, 1680, 1.08, .6 * power, .008);
    mode(at, 1830, 1746, .78 * power, .023);
    mode(at, 3020, 2835, .43 * power, .015);
  }
}

function drought() {
  // Quiet heat wind. Brittle clay splits branch out in rapid uneven chains,
  // with resonances falling in pitch as larger slabs pull away.
  const heat = drift(3.1), grit = drift(21);
  const wind = t => swell(t, .4, .35, .43) + .68 * swell(t, 1.68, .5, .62);
  air(t => 317 + 84 * heat(t), 3.5, .078, wind);
  air(t => 890 + 130 * heat(t), 11, .036, wind);
  air(2460, .74, .033, t => wind(t) * (1 + .44 * grit(t)));
  for (const [at, power, f] of [[.118, .6, 477], [.412, 1, 273], [.72, .41, 357],
    [1.08, .81, 189], [1.31, .49, 302], [1.87, .37, 529]]) {
    burst(at, f * .76, 1.4, .4 * power, .095, .004);
    mode(at, f, f * .55, .53 * power, .061);
    let next = at;
    for (let i = 0; i < 13; i++) {
      const gain = power * random(.26, .81) * Math.exp(-i / 6);
      const key = random(.77, 1.44) * f;
      burst(next, key * 5.3, 1.19, gain, .009);
      burst(next, 4350, .73, gain * .51, .004);
      mode(next, key * 2.47, key * 2.32, gain * .87, .019);
      mode(next, key * 4.2, key * 4.08, gain * .41, .009);
      next += random(.003, .019) * (1 + i * .071);
    }
  }
}

function duststorm() {
  // The front passes in one sweep. Fine sand scours in sheets, then the
  // heavier grit patters against a hollow surface as the gust retreats.
  const rasp = drift(28), buffeting = drift(8.6);
  const sweep = t => swell(t, .82, .49, .66) + .51 * swell(t, 1.89, .36, .49);
  const gust = t => sweep(t) * (1 + .43 * buffeting(t));
  air(t => 108 + 81 * sweep(t), 1.17, .23, gust);
  air(t => 430 + 817 * sweep(t) + 105 * buffeting(t), 3.4, .148, gust);
  air(t => 970 + 2600 * sweep(t), 1.61, .1, t => gust(t) * (1 + .55 * rasp(t)));
  for (let i = 0; i < 1800; i++) {
    const at = random(.064, 2.6), size = random();
    const gain = (.023 + size ** 7 * .59) * (.17 + sweep(at)) * (1 + .53 * rasp(at));
    burst(at, random(3720, 8210), 1.14, gain, random(.0009, .0034), .00013);
    if (size > .89) {
      const key = random(623, 845);
      mode(at, key, key * .97, gain * .66, .008);
      mode(at, key * 2.71, key * 2.67, gain * .34, .005);
    }
  }
}

function hurricane() {
  // Rotating squall, distant rain, one forked crack and rolling thunder.
  const pressure = drift(5.1), rain = drift(18);
  const gale = t => .72 * swell(t, .39, .26, .49) + swell(t, 1.71, .54, .82);
  const buffeting = t => gale(t) * (1 + .24 * pressure(t) + .16 * Math.cos(tau * (t * 1.4 + .6 * t * t)));
  air(t => 96 + 37 * pressure(t), 1.65, .232, buffeting);
  air(t => 226 + 179 * gale(t) + 40 * pressure(t), 5.7, .147, buffeting);
  air(1870, .91, .068, buffeting);
  air(5570, .78, .055, t => (.16 + gale(t)) * (1 + .22 * rain(t)));
  for (const [at, power] of [[.539, .54], [.592, 1], [.621, .68], [.75, .54], [.96, .32]]) {
    burst(at, 1820, .87, .64 * power, .046);
    burst(at + .007, 455, 1.35, .48 * power, .089);
    burst(at + .04, 127, 1.06, .51 * power, .26, .024);
  }
  for (let i = 0; i < 19; i++) {
    const at = random(.73, 2.43);
    burst(at, random(51, 134), random(1.3, 2.51), .19 * Math.exp(.7 - at), .33, .069);
  }
  for (let i = 0; i < 420; i++) {
    const at = random(.04, 3.23);
    burst(at, random(1560, 7500), 1.6, random(.034, .21) * (.41 + gale(at)), .005);
  }
}

// Short outdoor reflections with progressively less treble. Suppress DC,
// soften only the highest transients and leave headroom for codec overshoot.
function master(drive, reflections, peakDb) {
  const dry = mix.slice();
  for (const delay of [.027, .043, .072, .113, .157, .211, .321]) {
    let low = 0;
    const offset = frames(delay), gain = reflections * Math.exp(-delay * 9);
    for (let i = offset; i < mix.length; i++) {
      low += (dry[i - offset] - low) * .35 / (1 + 12 * delay);
      mix[i] += low * gain;
    }
  }
  let dc = 0, peak = 0;
  for (let i = 0; i < mix.length; i++) {
    dc += (mix[i] - dc) * .006;
    const fade = smooth(i / frames(.025)) * smooth((mix.length - i) / frames(.39));
    mix[i] = Math.tanh((mix[i] - dc) * drive) * fade;
    peak = Math.max(peak, Math.abs(mix[i]));
  }
  const gain = 10 ** (peakDb / 20) / peak;
  return Float32Array.from(mix, x => x * gain);
}

function ffmpeg(args, input) {
  const result = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', '-xerror', ...args],
    {input, windowsHide: true});
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(result.stderr.toString());
  return result;
}

function render(scene, id, duration, drive, reflections, peakDb) {
  seed = id;
  mix = new Float64Array(frames(duration));
  scene();
  const pcm = master(drive, reflections, peakDb);
  const ogg = ffmpeg(['-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', 'pipe:0',
    '-fflags', '+bitexact', '-flags:a', '+bitexact', '-c:a', 'libvorbis', '-q:a', '6',
    '-f', 'ogg', 'pipe:1'], Buffer.from(pcm.buffer)).stdout;
  const report = ffmpeg(['-i', 'pipe:0', '-af', 'ebur128=peak=true', '-f', 'null', '-'], ogg)
    .stderr.toString().split('Summary:').pop();
  const lufs = Number(report.match(/I:\s+([-\d.]+) LUFS/)?.[1]);
  const peak = Number(report.match(/Peak:\s+([-\d.]+) dBFS/)?.[1]);
  const name = `field-${scene.name}.ogg`;
  console.log(`${name}  ${duration}s  ${ogg.length} bytes  ${lufs} LUFS  ${peak} dBTP`);
  if (!(peak >= -4.5 && peak <= -1.8 && lufs >= -21 && lufs <= -18)) {
    throw Error(`Check audio levels for ${name}`);
  }
  fs.writeFileSync(path.join(output, name), ogg);
}

render(eruption, 0x3a727c, 3.28, .36, .29, -3.4);
render(flood, 0x919a47, 3.02, .37, .14, -3.3);
render(blizzard, 0x5e328e, 3.12, .51, .17, -3.3);
render(drought, 0x7b161b, 2.48, .85, .12, -3.35);
render(duststorm, 0x291197, 2.81, .42, .09, -3.51);
render(hurricane, 0x8120fa, 3.49, .28, .3, -3.45);
