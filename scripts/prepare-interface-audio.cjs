// Original, sample-free UI Foley. Run with Node and FFmpeg (libvorbis).
// Times are in milliseconds. Each instrument has its own repeatable noise stream.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const dir = path.join(__dirname, '../web/assets/audio/sfx');
const rate = 32000, ms = rate / 1000, tau = 2 * Math.PI;
const db = x => 20 * Math.log10(x);
const peak = x => x.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
const rms = x => Math.sqrt(x.reduce((a, b) => a + b * b, 0) / x.length);
const ramp = t => Math.min(1, Math.max(0, t));

// Measured in relative frequency, strength and time to decay by 1/e.
const oak = [[214, .78, 26], [351, .61, 29], [581, .39, 18], [1134, .29, 12], [1970, .22, 8], [3204, .1, 6]];
const brass = [[540, .43, 12], [906, .48, 13], [1650, .29, 21], [2511, .17, 13], [4096, .1, 11]];
const shell = [[292, .6, 15], [458, .32, 15], [735, .36, 14], [1312, .24, 9], [2213, .19, 6]];
const slab = [[101, .7, 49], [156, .46, 42], [275, .44, 32], [471, .26, 25], [856, .11, 20]];

function render(name, length, room, perform) {
  if (process.argv.includes('--congress-only') && !name.startsWith('vote-')) return;
  const mix = new Float64Array(length * ms);
  let seed = [...name].reduce((n, c) => Math.imul(n, 31) + c.charCodeAt(0), 73);
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);

  function layer(at, span, sample) {
    const start = Math.round(at * ms), end = Math.min(mix.length, start + Math.round(span * ms));
    for (let i = start; i < end; i++) mix[i] += sample((i - start) / ms);
  }

  // Sliding resonances use an integrated exponential glide to keep phase continuous.
  function tone(at, frequency, level, decay, attack = .4, bend = 0, glide = 9) {
    const phase = random() * tau;
    layer(at, decay * 8, t => level * ramp(t / attack) * Math.exp(-t / decay) *
      Math.sin(phase + tau * (frequency * t + bend * glide * (1 - Math.exp(-t / glide))) / 1000));
  }

  // Two poles at each edge. Normalize the excitation before the amplitude envelope
  // so a low rumble and a narrow scrape have predictable relative energy.
  function brush(at, span, lo, hi, level, envelope) {
    const a = 1 - Math.exp(-tau * hi / rate), b = 1 - Math.exp(-tau * lo / rate);
    let l1 = 0, l2 = 0, h1 = 0, h2 = 0;
    const noise = Float64Array.from({ length: Math.ceil(span * ms) }, () => {
      l1 += a * (2 * random() - 1 - l1);
      l2 += a * (l1 - l2);
      h1 += b * (l2 - h1);
      h2 += b * (l2 - h1 - h2);
      return l2 - h1 - h2;
    });
    const gain = level / rms(noise);
    layer(at, span, t => gain * noise[Math.round(t * ms)] * envelope(t / span, t));
  }
  function burst(at, decay, lo, hi, level, attack = .35) {
    brush(at, 7 * decay, lo, hi, level, (_, t) => ramp(t / attack) * Math.exp(-t / decay));
  }
  function hit(at, material, pitch, gain, sustain = 1) {
    for (const [f, g, d] of material) {
      tone(at + random() * .55, f * pitch, gain * g, d * sustain, .25 + 260 / f, f * .028, 3);
    }
    burst(at, 3.6, 720 * pitch, 4720 * pitch, gain * .28);
    burst(at + .6, 7, 130 * pitch, 1020 * pitch, gain * .25);
  }
  function slide(at, span, lo, hi, level) {
    brush(at, span, lo, hi, level, (x, t) =>
      Math.sin(Math.PI * x) ** 1.45 * (1 + .17 * Math.sin(t * .19) + .13 * Math.sin(t * .41)));
  }
  function paper(at, span, level) {
    slide(at, span, 350, 1500, level);
    slide(at + span * .1, span * .77, 1900, 6200, level * .37);
    // Fibres crackle in bunches as the leading edge passes over the page.
    for (let t = 0; t < span; t += 1 + 7 * random()) {
      const edge = Math.sin(Math.PI * t / span);
      burst(at + t, .7 + 4 * random(), 900 + random() * 2100, 7000, level * edge * random() * 1.25, .14);
    }
  }

  perform({ hit, tone, burst, slide, paper });
  // Early reflections off wood and masonry, with treble absorption at each bounce.
  const dry = mix.slice();
  let filtered = 0;
  for (let i = 0; i < dry.length; i++) dry[i] = filtered += .39 * (dry[i] - filtered);
  for (let delay = 5; delay < 5 * room; delay += 2.7 + random() * 5) {
    const gain = (random() * 2 - 1) * .22 * Math.exp(-delay / room);
    const lag = Math.round(delay * ms);
    for (let i = lag; i < mix.length; i++) mix[i] += dry[i - lag] * gain;
  }
  let dc = 0;
  for (let i = 0; i < mix.length; i++) {
    dc += .009 * (mix[i] - dc);
    mix[i] = (mix[i] - dc) * ramp(i / (1.2 * ms)) * ramp((mix.length - i - 1) / (18 * ms));
  }
  // Balance the most audible 40 ms of each gesture while retaining the attack.
  const strongest = Math.max(...Array.from({ length: Math.floor((length - 40) / 2) + 1 },
    (_, i) => rms(mix.subarray(i * 2 * ms, (i * 2 + 40) * ms))));
  const drive = .24 / strongest;
  const master = mix.map(x => Math.tanh(x * drive));
  save(name, master);
}

function ffmpeg(input, ...args) {
  return execFileSync('ffmpeg', ['-loglevel', 'error', ...args, 'pipe:1'], { input, windowsHide: true });
}

// Calibrate after Vorbis reconstruction. Bitexact muxing fixes the Ogg serial number.
function save(name, master) {
  let gain = 10 ** (-3 / 20) / peak(master);
  for (let pass = 0; pass < 7; pass++) {
    const pcm = Float32Array.from(master, x => x * gain);
    const file = ffmpeg(Buffer.from(pcm.buffer), '-f', 'f32le', '-ar', String(rate), '-ac', '1',
      '-i', 'pipe:0', '-c:a', 'libvorbis', '-q:a', '7', '-bitexact', '-f', 'ogg');
    const decoded = ffmpeg(file, '-i', 'pipe:0', '-f', 'f32le');
    const samples = new Float32Array(decoded.buffer, decoded.byteOffset, decoded.length / 4);
    const level = db(peak(samples));
    if (Math.abs(level + 3) < .1) {
      // The pipe decoder can expose a padded half-block. The final Ogg granule
      // records the exact sample count even in this case.
      const granule = Number(file.readBigUInt64LE(file.lastIndexOf('OggS') + 6));
      if (granule !== master.length || Math.abs(samples.length - granule) > 1024 || peak(samples.slice(-64)) > .01) {
        throw new Error(`Unexpected duration or abrupt ending in ${name}`);
      }
      fs.writeFileSync(path.join(dir, `desk-${name}.ogg`), file);
      console.log(`${name.padEnd(8)} ${master.length / ms} ms  ${level.toFixed(2)} dBFS  ${db(rms(samples)).toFixed(1)} dB RMS`);
      return;
    }
    gain *= 10 ** ((-3 - level) / 20);
  }
  throw new Error(`Could not match decoded peak for ${name}`);
}

render('boot', 860, 32, ({ hit, tone, burst, slide }) => {
  hit(2, shell, .8, .86);
  hit(32, brass, .91, .49);
  hit(43, shell, .94, .38);
  // Degauss pulse, transformer overtones and a fading flyback whine.
  tone(39, 68, .39, 119, 8, 68, 47);
  for (const [f, g] of [[100, .18], [200, .088], [300, .045], [501, .029]]) tone(45, f, g, 280, 47);
  tone(66, 3900, .021, 143, 32, -2340, 61);
  burst(47, 64, 110, 540, .18, 7);
  slide(67, 318, 1090, 5000, .043);
  for (const [at, f] of [[357, 773], [391, 1158], [454, 1546]]) {
    tone(at, f, .107, 28, 3, -55, 7);
    tone(at, f * 3, .014, 14, 2);
    burst(at, 9, 1800, 5100, .031);
  }
  hit(548, brass, .75, .15);
});

render('off', 474, 31, ({ hit, tone, burst }) => {
  hit(2, brass, .8, .69);
  hit(20, shell, .71, .91);
  tone(5, 67, .43, 108, 3, 101, 44);
  tone(16, 362, .105, 72, 4, 1890, 50);
  burst(21, 64, 310, 2170, .131, 3);
  hit(147, shell, 1.03, .3);
});

render('data', 136, 13, ({ hit, tone }) => {
  hit(1, shell, 1.36, .92, .68);
  hit(11, brass, 1.33, .31, .56);
  tone(5, 1798, .089, 13, 1);
  hit(42, shell, 1.72, .37, .58);
});

render('wood', 489, 43, ({ hit, slide, tone }) => {
  hit(2, brass, .77, .43);
  slide(3, 112, 270, 1320, .108);
  for (const [at, pitch, gain] of [[54, .86, .89], [92, 1.12, .71], [118, .96, .54], [192, 1.08, .31], [256, .87, .13]]) {
    hit(at, oak, pitch, gain);
    tone(at + 4, 2820 * pitch, .072 * gain, 31, .5);
  }
});

render('glass', 542, 58, ({ hit, slide, tone }) => {
  hit(2, oak, .78, .53);
  slide(4, 126, 540, 2730, .071);
  hit(67, brass, 1.1, .41, .72);
  // Thick plate in a felt-lined frame, with a near-unison pair of flexural modes.
  for (const [f, g, d] of [[682, .13, 75], [1053, .11, 104], [1060, .08, 80], [2088, .048, 55], [3451, .03, 37]]) {
    tone(69, f, g, d, 1.5);
  }
  hit(119, oak, 1.24, .21, .72);
});

render('press', 425, 28, ({ hit, paper, slide }) => {
  hit(2, brass, .94, .6);
  slide(5, 106, 170, 861, .17);
  for (const at of [11, 32, 49, 64, 77]) hit(at, brass, .68, .16, .43);
  hit(88, slab, 1.39, .78, .59);
  hit(92, oak, .84, .68, .69);
  paper(101, 202, .124);
  hit(219, brass, .78, .4);
  hit(253, shell, .83, .19);
});

render('scroll', 468, 23, ({ hit, paper, burst }) => {
  burst(2, 14, 380, 2600, .27);
  paper(3, 164, .121);
  paper(112, 199, .094);
  for (const at of [32, 98, 151, 194, 229, 259]) burst(at, 12, 165, 643, .125, 2);
  hit(276, oak, 1.06, .54, .8);
  paper(266, 102, .052);
});

render('hall', 724, 111, ({ hit, slide, burst }) => {
  hit(2, brass, .6, .45);
  hit(22, slab, 1.18, .6);
  slide(15, 285, 89, 361, .16);
  slide(21, 223, 490, 1840, .065);
  for (const at of [65, 83, 111, 148, 195, 210]) burst(at, 14, 190, 1280, .092);
  hit(232, slab, .92, .71);
  hit(247, oak, .67, .23);
});

render('inlay', 172, 21, ({ hit, slide, tone }) => {
  slide(1, 28, 761, 3201, .118);
  hit(7, brass, .84, .61, .89);
  hit(14, oak, 1.39, .43, .5);
  tone(12, 2228, .064, 31, .8);
});

render('seal', 292, 37, ({ hit, burst }) => {
  hit(2, brass, .77, .48);
  burst(12, 14, 140, 1200, .13, 3);
  hit(37, slab, 1.47, .84, .68);
  hit(39, oak, 1.06, .63);
  hit(62, brass, .97, .28);
});

render('latch', 218, 29, ({ hit, slide }) => {
  hit(2, brass, 1.05, .53);
  slide(4, 69, 340, 1920, .121);
  hit(43, oak, .83, .81, .69);
  hit(53, brass, .69, .31, .79);
});

render('switch', 161, 16, ({ hit, burst }) => {
  hit(2, brass, 1.19, .54, .51);
  burst(12, 7, 460, 2400, .132);
  hit(25, shell, 1.05, .86, .72);
  hit(31, brass, .86, .36, .48);
});

/* A brass counter crosses the lip of a wooden voting tray. Keep the interval
   audible even at low volume or when alternating the two controls quickly. */
for (const [name, first, last, pitch] of [['up', 587.33, 880, 1.06], ['down', 659.25, 440, .82]]) {
  render('vote-' + name, 190, 18, ({ hit, tone, slide }) => {
    hit(1, brass, pitch, .36, .56);
    tone(2, first, .32, 18, 1.1);
    slide(4, 37, 390, 2250, .043);
    hit(38, oak, pitch * 1.38, .45, .59);
    hit(40, brass, pitch * .85, .21, .72);
    tone(39, last, .37, 32, 1.4);
    tone(40, last * 2.61, .064, 21, 1.9);
  });
}

// The folded paper lands, the seal strikes the desk, then the chamber rings.
render('vote-seal', 1030, 92, ({ hit, tone, paper, burst }) => {
  paper(0, 135, .14);
  hit(10, brass, .84, .27);
  hit(109, slab, 1.09, .97, 1.15);
  hit(111, oak, .95, .93, .89);
  burst(111, 17, 170, 1570, .28);
  hit(119, brass, .8, .39);
  hit(169, shell, .86, .22, .8);
  for (const [at, f, gain] of [[120, 293.66, .18], [168, 440, .14], [211, 587.33, .13]]) {
    tone(at, f, gain, 174, 5);
    tone(at, f * 2.01, gain * .32, 103, 3);
    tone(at, f * 3.77, gain * .17, 72, 2);
  }
});
