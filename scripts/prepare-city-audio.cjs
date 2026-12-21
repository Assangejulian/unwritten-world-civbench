'use strict';

// Offline mono cues. Rebuild with node scripts/prepare-city-audio.cjs [cue ...].
// CC0 recordings: Kenney, Jan Schupke and rubberduck (web/assets/audio/CREDITS.md).
const {bank,layer,clip,noise,lowpass,rate,tau,drum,take} = require('./foley-kit.cjs');
const {sin,cos,exp} = Math;

// A band of air, grit or foam. Let the high end decay first after a collision.
function wash(at, seconds, gain, hz, q, attack, decay, release) {
  const w = tau * hz / rate, a = sin(w) / (2 * q), b = 2 * cos(w);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  layer(at, seconds, gain, t => {
    const x = noise(), y = (a * (x - x2) + b * y1 - (1 - a) * y2) / (1 + a);
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y * exp(-t / decay);
  }, attack, release);
}

// The stone face, crossbeams and ground make contact a few milliseconds apart.
// Shorter overtones carry the weight through speakers that roll off the bass.
function slab(at, gain, hz, decay) {
  clip('mail/item_stone_01', at, gain, hz / 94, .145);
  clip('mail/wood_03', at + .012, .83 * gain, hz / 89, .004);
  clip('hit/impactMining_002', at + .019, .88 * gain, hz / 69, 0, .42);
  layer(at + .006, decay * 5, gain, t => {
    const p = tau * hz * (t + .009 * (1 - exp(-89 * t))), e = exp(-t / decay);
    return e * (sin(p) + .58 * e * sin(2.08 * p) + .44 * e ** 3 * sin(3.47 * p));
  }, .003, .19);
  wash(at, decay * 2, .9 * gain, 350, .78, .002, decay * .43, .12);
  wash(at + .023, decay * 5, 1.17 * gain, hz * 1.66, 1.34, .035, decay * 1.64, .38);
}

// A few stones bounce distinctly above the sliding gravel. Successive bounces
// of the same fragment retain the pitch and lose both height and energy.
function gravel(at, span, gain, speed, count) {
  clip('mail/stones_03', at, gain, speed, .022, span);
  clip('mail/stones_02', at + span * .28, gain * .78, speed * 1.31, .108, span * .68);
  wash(at, span, gain * .64, 960 * speed, .81, span * .11, span * .56, span * .55);
  for (let i = 0; i < count; i++) {
    const u = (i + .5 + .45 * noise()) / count;
    const pitch = speed * (1.43 + .72 * noise()), gap = .085 + .044 * noise();
    const level = gain * (.69 - .42 * u) * (1 + .34 * noise());
    for (const [delay, scale] of [[0,1],[gap,.52],[gap * 1.57,.23]]) {
      clip('mail/item_stone_04', at + span * .78 * u + delay, level * scale, pitch, .009, .108);
    }
  }
}

// A town bell with a low hum, a tierce and a slightly split nominal.
function bell(at, gain, hz, decay) {
  layer(at, decay * 5, gain, t => {
    const p = tau * hz * t, e = exp(-t / decay);
    return e * (.46 * sin(.501 * p) + sin(p) + .26 * e * sin(1.193 * p)
      + .32 * e * (sin(2.001 * p) + sin(2.008 * p)) + .24 * e ** 4 * sin(3.14 * p));
  }, .006, .2);
}

function found() {
  // One fast drop. Hold the landing together, then let the courtyard ring out.
  wash(0, .13, .76, 422, .71, .065, 1, .066);
  clip('rpg/cloth3', 0, .46, .81, .091, .17);
  slab(.061, 1.38, 52, .26);
  clip('mail/stones_04', .059, 1.1, .39, .018);
  clip('hit/impactWood_heavy_002', .091, 1.06, 1.05);
  clip('mail/item_wood_01', .122, .77, .52, .007);
  wash(.085, 1.38, .85, 196, 1.26, .072, .41, .52);
  gravel(.132, .92, .58, .61, 6);
  bell(.159, .58, 293.66, .48);
  bell(.218, .32, 440, .39);
}

function collapse() {
  // The frame buckles, floors pancake, then a last section drops through the dust.
  clip('fantasy/floor-creak-01', 0, .67, .31, .018, .67);
  clip('fantasy/wood-twigs-break-02', .019, .96, .29, .442);
  clip('mail/item_wood_01', .093, .88, .49);
  wash(.013, .91, 1.06, 108, 1.18, .168, .53, .38);
  gravel(.114, .85, .84, .61, 6);
  clip('fantasy/wood-twigs-break-01', .317, 1.1, .36, .073);
  slab(.468, 1.04, 62, .168);
  slab(.689, 1.44, 47, .294);
  clip('hit/impactPlank_medium_003', .801, .92, .56);
  clip('mail/wood_05', .965, .83, .41, .018);
  wash(.364, 2.82, 1.52, 83, 1.27, .406, 1.14, .82);
  wash(.518, 2.35, .95, 266, .85, .22, .78, .96);
  gravel(.564, 1.56, 1.08, .38, 17);
  clip('fantasy/wood-twigs-break-02', 1.163, .72, .48, .421);
  slab(1.397, .84, 56, .21);
  gravel(1.49, 1.34, .72, .76, 12);
  clip('mail/stones_01', 2.364, .28, .87, .016);
}

function districtfall() {
  clip('mail/stones_01', 0, .87, .52, .019);
  clip('fantasy/wood-twigs-break-02', .04, .83, .46, .466);
  clip('mail/wood_03', .073, .92, .55);
  slab(.205, 1, 68, .146);
  gravel(.229, 1.21, 1, .57, 11);
  clip('hit/impactMining_003', .516, .93, .74);
  clip('mail/item_wood_03', .56, .92, .59);
  wash(.284, 1.45, 1.06, 137, .86, .249, .56, .58);
  clip('mail/stones_04', 1.18, .47, .87, .018);
}

function rubble() {
  // A single timber gives way and roof tiles skitter across the ground.
  clip('fantasy/wood-twigs-break-01', 0, .94, .6, .08);
  clip('mail/wood_05', .013, .87, .72, .015);
  clip('hit/impactPlank_medium_001', .128, .9, .92);
  clip('mail/item_wood_01', .152, .76, .83);
  gravel(.137, .753, 1.14, .87, 7);
  clip('mail/stones_04', .597, .51, .85, .016);
}

function building() {
  // A tenon slides home, then a locking pin and a bright ring.
  clip('mail/item_wood_03', 0, .78, .83, .01);
  clip('mail/wood_03', .128, .97, .86);
  clip('hit/impactWood_heavy_004', .135, .89, 1.08);
  clip('rpg/metalLatch', .237, .59, .82, .036);
  clip('fantasy/metal-hammer-hit-01', .257, .61, .996, .017);
  bell(.264, .28, 587.33, .212);
}

function district() {
  // Row of masonry piers. The last one is answered by two larger bells.
  for (const [at, gain, speed] of [[0,.68,.67],[.119,.83,.84],[.241,1,.97]]) {
    clip('mail/item_stone_01', at, gain, speed, .147);
    clip('mail/stones_04', at, gain * .68, speed, .017);
    clip('hit/impactPlank_medium_003', at + .011, .84 * gain, speed);
  }
  wash(.233, .845, .94, 144, 1.26, .037, .216, .37);
  bell(.286, .33, 369.99, .295);
  bell(.452, .26, 554.37, .256);
}

function recruit() {
  // Kit shifting, boots coming to attention in loose unison, then a buckle.
  clip('rpg/cloth4', 0, .72, 1.04, .018);
  clip('rpg/beltHandle1', .009, .62, 1.02, .011);
  for (const [at, gain, speed] of [[.046,.83,.94],[.334,1,.81]]) {
    clip('fantasy/boots-leather-jump-01', at, .95 * gain, speed, .028);
    clip('fantasy/boots-leather-step-01', at + .016, .76 * gain, speed, .025);
    clip('hit/footstep_concrete_002', at + .045, .54 * gain, speed);
    clip('mail/chain_01', at + .041, .23 * gain, .59 * speed, .072, .266);
    drum(at + .01, .49 * gain, 147, .062);
    wash(at + .01, .214, .54 * gain, 3120, .69, .002, .048, .08);
  }
  clip('rpg/metalLatch', .416, .65, .89, .041);
}

function work() {
  // A dry saw stroke and two blows of a framing hammer.
  clip('fantasy/handsaw-sawing-wood-01', 0, .8, 1.02, 1.929, .327);
  clip('mail/item_wood_02', .035, .46, .97);
  for (const [at, gain, speed] of [[.335,.86,.94],[.536,1,1.02]]) {
    clip('mail/wood_02', at, gain, speed);
    clip('hit/impactWood_medium_001', at + .004, .91 * gain, speed);
    clip('fantasy/metal-hammer-hit-02', at, .42 * gain, speed, .013, .31);
  }
}

// The water at the bow rolls under first, then the crest breaks into foam.
function bowWave(at, span, gain, speed) {
  // Taper the entire swell, even when the source recording is cut mid-flow.
  const water = take('fantasy/water-vial-fill-01');
  layer(at, span, .83 * gain, (_, i) => {
    const pos = .157 * rate + i * .79 * speed, k = Math.floor(pos);
    return water[k] + (water[k + 1] - water[k]) * (pos - k);
  }, span * .09, span * .57);
  clip('fantasy/water-pour-01', at + span * .09, .82 * gain, .69 * speed, .166, span * .83);
  wash(at, span, gain, 482, .74, span * .19, span * 1.43, span * .68);
  const foam = lowpass(5560), body = lowpass(1750), ripple = lowpass(16);
  layer(at, span, .68 * gain, () => {
    const x = foam(noise());
    return (x - body(x)) * (1 + 14 * ripple(noise()));
  }, span * .32, span * .66);
  for (let i = 0; i < 34; i++) {
    const u = (i + .5 + .47 * noise()) / 34, hz = speed * 713 * 2 ** (1.44 * noise());
    layer(at + span * u * .86, .052, .129 * gain * (1 - .71 * u),
      t => sin(tau * hz * t * (1 + 3.9 * t)) * exp(-117 * t), .001, .014);
  }
}

function keel() {
  // Launch cradle released, rollers accelerating, hull meeting water.
  clip('rpg/metalLatch', 0, .92, .68, .04);
  clip('mail/chain_01', .018, .49, .54, .03);
  clip('fantasy/floor-creak-01', .068, .66, .58, .018, .415);
  for (const at of [.034,.157,.246,.319]) {
    clip('mail/wood_03', at, .77, .76 + noise() * .115);
    clip('hit/impactWood_medium_001', at + .008, .73, .82 + noise() * .12);
  }
  clip('hit/impactPunch_heavy_000', .374, .94, .79, .018);
  bowWave(.369, 1.12, 1.19, .79);
  wash(.398, .961, .83, 142, 1.09, .065, .33, .46);
  clip('fantasy/water-drop-02', .721, .39, .85, .036);
  bell(.531, .25, 739.99, .253);
}

function sail() {
  // Canvas luffs twice, the block knocks against the mast and the sail fills.
  clip('rpg/cloth3', 0, .94, .69, .031);
  clip('rpg/bookFlip2', .004, .68, .62, .029);
  clip('rpg/creak3', .065, .39, .55, .048);
  clip('mail/wood_02', .149, .86, .77);
  clip('mail/wood_02', .237, .49, .69);
  clip('rpg/cloth4', .294, .72, .72, .022);
  clip('rpg/bookFlip3', .335, .62, .64, .026);
  wash(.018, 1.29, .53, 687, 1.07, .402, 1.71, .78);
  bowWave(.106, .832, .87, 1.02);
  bowWave(.594, .847, .71, .89);
  clip('fantasy/floor-creak-01', .782, .39, .68, .021, .298);
}

bank('city', [
  [found,1.81],[collapse,3.19],[districtfall,1.74],[rubble,.98],
  [building,1.19],[district,1.56],[recruit,.77],[keel,1.54],[sail,1.45],[work,.89]
]);
