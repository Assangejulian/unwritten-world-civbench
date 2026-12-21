'use strict';

// node scripts/prepare-alert-audio.cjs [launch atomic fusion]
// Original offline synthesis. All three cues share the foley kit's seeded
// noise, soft limiter and decoded Vorbis peak check.
const {bank, layer, noise, rate, tau} = require('./foley-kit.cjs');
const {sin, exp, tanh} = Math;

// Sweep a band of noise without restarting the filter. Compensate for the
// narrowing bandwidth so a descending roar retains its low end.
function air(at, length, gain, hz, q, attack, decay) {
  let low = 0, band = 0;
  layer(at, length, gain, t => {
    const f = typeof hz === 'function' ? hz(t) : hz;
    const g = Math.tan(Math.PI * f / rate);
    const v = (band + g * (noise() - low)) / (1 + g * (g + 1 / q));
    low += 2 * g * v;
    band = 2 * v - band;
    return v * exp(-t / decay) / Math.sqrt(g);
  }, attack, length * .32);
}

// A short metallic double catch, then a hollow resonance in the housing.
function latch(at, gain, hz) {
  air(at, .086, gain, 3080, .75, .0008, .009);
  air(at + .012, .14, gain * .8, 510, 1.2, .002, .035);
  layer(at, .34, gain * .67, t => {
    const p = tau * hz * t;
    return (sin(p) + .74 * sin(2.53 * p) + .4 * sin(6.83 * p) * exp(-24 * t)) * exp(-17 * t);
  });
}

function launch() {
  latch(.003, .78, 303);
  latch(.076, .45, 245);
  // Continuous motor spin-up, two slightly detuned horns and a slow beat.
  // Integrate pitch so there is no phase jump at the sustained note.
  layer(.035, 2.22, .43, t => {
    const p = tau * (203 * t - 15.8 * (1 - exp(-4.7 * t)) + .093 * sin(14 * t));
    const reed = tanh(1.82 * sin(p) + .42 * sin(2 * p));
    return (.91 + .09 * sin(7 * t)) * (reed + .58 * sin(1.016 * p) +
      .39 * sin(.5 * p) + .23 * sin(2.996 * p));
  }, .14, .32);
  air(.08, 2.17, .12, 602, 4, .28, 2.6);
  latch(1.98, .67, 192);
  // A dry double crack at release, low pressure hit and continuous jet.
  // The tail overlaps the blast crossfade, even after Vorbis lookahead.
  air(2, .16, 1.95, 2960, .63, .001, .028);
  air(2.002, .45, 1.91, 595, .74, .003, .118);
  thump(2.002, 1.7, 72, .21);
  air(2.053, .24, 1.29, 1290, .82, .002, .05);
  thump(2.061, 1.13, 49, .36);
  air(2.004, .84, 1.31, t => 98 + 203 * t, 1, .019, .43);
  air(2.018, .83, 1.27, t => 270 + 1940 * t, .83, .073, .54);
  // Keep the supersonic noise bed at pressure right up to contact.
  function rush(level,hz,q,attack){
    let low=0,band=0;
    layer(2.022,3.69,level,t=>{
      const g=Math.tan(Math.PI*hz(t)/rate);
      const v=(band+g*(noise()-low))/(1+g*(g+1/q));
      low+=2*g*v;band=2*v-band;
      const flutter=.92+.045*sin(35*t+sin(19*t))+.035*sin(102*t);
      return tanh(1.12*v/Math.sqrt(g))*flutter*(.87+.13*Math.cos(1.78*t));
    },attack,.073);
  }
  rush(.53,t=>113+62*exp(-t*1.72)+23*sin(9*t),1.44,.028);
  rush(.51,t=>440+195*t+215*sin(1.4*t),.84,.09);
  rush(.28,t=>840+1740*(1-exp(-t*3))+240*sin(3*t),1.02,.27);
  layer(2.16,3.55,.146,t=>{
    const p=tau*(810*t+126*t*t-39*t*t*t+.28*sin(12*t));
    return (sin(p)+.39*sin(.503*p))*(.49+.46*t/3.55);
  },.46,.08);
}

// A falling, harmonically rich pulse keeps the impact audible on speakers
// that roll off the fundamental. Let noise replace the tonal part quickly.
function thump(at, gain, hz, decay) {
  layer(at, decay * 5, gain, t => {
    const p = tau * hz * (t + .046 * (1 - exp(-41 * t)));
    return tanh(1.7 * sin(p) + .58 * sin(2.09 * p)) * exp(-t / decay);
  }, .004);
}

function impact(hz) {
  air(0, .07, .32, t => 600 + 59000 * t, 1, .026, .055);
  air(.024, .17, 1.51, 3150, .64, .001, .017);
  air(.025, .31, 1.36, 729, .72, .002, .049);
  thump(.026, 1.38, hz, .145);
  air(.03, .94, .83, t => 120 + 400 * exp(-9 * t), 1, .021, .26);
}

function atomic() {
  impact(56);
  air(.046, 2.36, 1.95, 83, 1.75, .096, .85);
  air(.073, 2.14, .77, t => 260 + 1500 * exp(-3 * t), .64, .053, .57);
  // Brittle fragments scatter across the first rolling echo.
  for (let i = 0; i < 51; i++) {
    const at = .19 + 1.64 * noise() ** 2;
    air(at, .14, (.21 + .12 * noise()) * exp(-at), 2240 + 1730 * noise(), 1.8, .001, .019);
  }
  air(.39, 1.37, .68, 159, 1, .042, .38);
  air(.9, 1.94, .63, 113, 1.6, .15, .71);
  air(1.47, 1.84, .55, 68, 1.7, .24, .52);
}

function fusion() {
  impact(43);
  // A second, wider front opens out of the first. A high, distant
  // whine hangs over the turbulent low end before the final aftershock.
  air(.043, 2.91, 1.84, 60, 2, .084, 1.25);
  air(.065, 2.58, .72, t => 183 + 820 * exp(-2.8 * t), 1, .092, 1.08);
  air(.18, 2.7, .164, t => 890 + 450 * exp(-1.7 * t), 73, .24, .93);
  thump(.362, 1.03, 39, .23);
  air(.36, 1.81, 1.18, t => 216 + 2140 * exp(-4 * t), .77, .035, .53);
  air(.423, 2.72, 1.6, 92, 1.72, .15, .86);
  air(1.49, 2.34, .85, 63, 1.7, .24, .98);
  air(1.94, 1.81, .47, t => 82 + 250 * exp(-3 * t), 1.1, .09, .52);
  air(2.39, 1.44, .64, 88, 1.42, .098, .52);
}

// Allow for 0.97x playback at the slow end of the game's pitch variation.
bank('alert', [[launch, 5.72], [atomic, 3.31], [fusion, 3.83]]);

// Keep the offline catalogue valid even when only the launch cue is rebuilt.
const {readFileSync,writeFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {join}=require('node:path');
const root=join(__dirname,'../web/assets/audio');
const manifest=join(root,'manifest.json'),catalogue=JSON.parse(readFileSync(manifest,'utf8'));
for(const record of catalogue.records){
  if(record.original!=='scripts/prepare-alert-audio.cjs')continue;
  if(process.argv.length>2&&!process.argv.slice(2).includes(record.category.slice(6)))continue;
  const data=readFileSync(join(root,record.file));
  record.bytes=data.length;
  record.sha256=createHash('sha256').update(data).digest('hex');
}
writeFileSync(manifest,JSON.stringify(catalogue,null,2)+'\n');
