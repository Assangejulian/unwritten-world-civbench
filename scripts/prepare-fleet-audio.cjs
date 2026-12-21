'use strict';

// Offline mono stems. The map positions each event in the listener's stereo field.
// Field recordings: Kenney, Jan Schupke and rubberduck (CC0), see audio/CREDITS.md.
const {bank,layer,clip,lowpass,noise,drum,tau,rate,fade} = require('./foley-kit.cjs');
const {sin,cos,exp,tanh} = Math;

// Filter a continuous stream so an engine sweep never restarts its resonance.
function band(at, seconds, gain, hz, q, envelope, attack = .005, release = .08) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  layer(at, seconds, gain, t => {
    const w = tau * (typeof hz === 'function' ? hz(t) : hz) / rate;
    const a = sin(w) / (2 * q), x = noise();
    const y = (a * (x - x2) + 2 * cos(w) * y1 - (1 - a) * y2) / (1 + a);
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y * envelope(t);
  }, attack, release);
}

function rumble(at, seconds, gain, hz, decay, attack = .015) {
  const gust = lowpass(6), low = lowpass(hz), body = lowpass(hz * 1.6);
  layer(at, seconds, gain, t => {
    const wind = body(low(noise())) * (1 + 13 * gust(noise()));
    return tanh(7 * wind) * exp(-t / decay);
  }, attack, Math.min(seconds * .4, .48));
}

// Brief crack, pitching pressure pulse, and increasingly dark reflections.
function report(at, gain, hz, decay) {
  const snap = lowpass(5800), body = lowpass(850);
  layer(at, .16, gain, t => {
    const v = snap(noise());
    return tanh(3 * (v * exp(-130 * t) + body(v) * 2 * exp(-42 * t)));
  }, .0006);
  layer(at + .003, decay * 3, gain * .71, t => {
    const p = tau * hz * (t + .024 * (1 - exp(-100 * t)));
    return tanh(1.8 * sin(p) + .5 * sin(2.07 * p)) * exp(-3.6 * t / decay);
  });
  band(at + .006, decay * 2, gain, hz * 4.1, .75, t => exp(-3.4 * t / decay));
  rumble(at + .011, decay * 3, gain * .93, hz * 2, decay * .57);
  band(at + .063, decay * 2, gain * .49, hz * 7.3, .65, t => exp(-3 * t / decay));
}

function destroyer() {
  for (const [at, gain] of [[.004,1],[.145,.88],[.289,1],[.438,.9]]) {
    report(at, gain, 102 + noise() * 7, .128);
    clip('hit/impactMetal_heavy_000', at + .045, .46 * gain, .84 + .09 * noise());
  }
  clip('rpg/metalLatch', .55, .35, .78, .032);
  rumble(.19, .74, .4, 137, .36, .1);
}
function broadside() {
  for (const [at, hz, gain] of [[.003,55,1],[.093,63,.89],[.28,48,1.03]]) {
    report(at, gain, hz, .48);
    clip('hit/impactPlate_heavy_001', at + .041, .47, hz / 118);
  }
  rumble(.1, 1.57, 1, 82, .62, .16);
  band(.49, 1.09, .52, 275, 1, t => exp(-4 * t), .057, .33);
}
function frigate() {
  // Stagger the guns and let the rolling wooden carriage answer the volley.
  for (const [at, hz, gain] of [[.018,78,1],[.193,87,.78]]) {
    band(at - .016, .09, .41, 3300, .9, t => exp(-32 * t));
    report(at, gain, hz, .32);
    clip('hit/impactPlank_medium_001', at + .058, .71, .74);
  }
  clip('rpg/creak3', .245, .59, .53, .04);
  clip('mail/chain_02', .389, .41, .77);
  clip('hit/impactWood_heavy_001', .526, .67, .56);
  rumble(.26, .89, .51, 210, .34, .089);
}
function bridge() {
  // A quick pair of strikes on the same brass bell.
  for (const [at, gain, speed] of [[.004,.78,1.13],[.147,1,1.12]]) {
    clip('hit/impactBell_heavy_000', at, gain, speed);
    clip('hit/impactMetal_light_001', at, .32 * gain, .9);
  }
  clip('rpg/metalClick', .024, .25, .86);
}
function sonar() {
  for (const [at,gain,hz] of [[.003,1,976],[.132,.25,971],[.297,.15,963],[.421,.08,968]]) {
    layer(at, .58, gain, t => {
      const p = tau * hz * (t - .0011 * (1 - exp(-69 * t)));
      return (sin(p) + .16 * sin(2.01 * p) * exp(-40 * t)) * exp(-14 * t);
    }, .006, .13);
  }
  band(.018, .72, .31, 892, 23, t => exp(-5 * t), .08);
  rumble(0, .77, .18, 106, .37, .06);
}

// Broken foam over a slower sheet of water, with small rising bubble resonances.
function spray(at, seconds, gain) {
  const swell = t => 1 + .23 * sin(21 * t) + .12 * sin(45 * t + .6);
  band(at, seconds, gain, 650, .72, swell, seconds * .13, seconds * .62);
  band(at, seconds, gain * .64, 3120, .82, swell, seconds * .24, seconds * .68);
  clip('fantasy/water-vial-fill-01', at, gain * .8, .42, .34, seconds * .78);
}
function bubbles(at, seconds, gain, count) {
  for (let i = 0; i < count; i++) {
    const u = (i + .5 + .45 * noise()) / count;
    const hz = 330 * 2 ** (1.6 * noise());
    layer(at + seconds * u, .083, gain * (1 - .72 * u) * (.72 + .26 * noise()),
      t => sin(tau * hz * (t + 5 * t * t)) * exp(-68 * t), .002);
  }
}
function wake() {
  spray(0, 1.14, .81);
  spray(.39, .76, .55);
  const engine = lowpass(391);
  layer(0, 1.13, .68, t => {
    const p = tau * (20 * t + 2 * t * t);
    return .22 * sin(3 * p) + .11 * sin(6 * p) + engine(noise()) * (1.3 + .9 * cos(p));
  }, .09, .43);
  bubbles(.08, .86, .11, 32);
}
function oars() {
  for (const [at,gain,speed] of [[.01,1,.91],[.536,.85,1]]) {
    clip('hit/impactWood_light_001', at, .6 * gain, .7 * speed);
    clip('fantasy/water-pour-01', at + .03, gain, .64 * speed, .145, .38);
    clip('rpg/creak3', at + .102, .36 * gain, speed, .033);
    spray(at + .074, .43, .61 * gain);
    bubbles(at + .063, .32, .17 * gain, 14);
    clip('fantasy/water-drop-02', at + .335, .24, .84 * speed, .03);
  }
}
function ram() {
  clip('hit/impactWood_heavy_000', 0, .86, .63);
  clip('hit/impactPunch_heavy_001', 0, 1, .59, .016);
  drum(.011, .81, 54, .089);
  clip('fantasy/wood-twigs-break-01', .024, .82, .78, .075);
  clip('fantasy/wood-twigs-break-02', .121, .68, .67, .376);
  clip('fantasy/floor-creak-01', .167, .49, .56);
  rumble(.042, .74, .68, 172, .23);
  spray(.19, .87, .73);
  clip('hit/impactPlank_medium_000', .346, .55, .82);
}
function torpedo() {
  clip('rpg/metalLatch', 0, .65, .57, .035);
  drum(.043, .49, 88, .039);
  spray(.051, .48, .64);
  bubbles(.073, .81, .15, 36);
  band(.137, .86, .58, t => 880 - 510 * t, 3.6, t => 1 + .26 * sin(283 * t), .098, .44);
  const churn = lowpass(548);
  layer(.09, .93, .66, t => {
    const p = tau * (48 * t - 9 * t * t);
    return churn(noise()) * (1 + .76 * sin(p)) + .14 * sin(3 * p) + .08 * sin(6 * p);
  }, .085, .38);
}
function depth() {
  // Muffled first pulse and slower echoes, with bubbles rising into the tail.
  for (const [at,hz,gain] of [[.002,67,1],[.188,57,.52],[.443,51,.32]]) {
    drum(at, gain, hz, .095);
    band(at, .5, gain, t => hz * (2 + 4 * exp(-33 * t)), 1.9, t => exp(-9 * t));
  }
  rumble(.009, 1.31, .91, 95, .49);
  bubbles(.134, 1.03, .17, 59);
  band(.021, .94, .51, 578, 2, t => exp(-4 * t), .06, .32);
}
function sinking() {
  clip('hit/impactPlate_heavy_000', 0, .74, .47);
  clip('mail/chain_01', .047, .48, .61);
  clip('rpg/creak2', .068, .55, .52);
  for (const hz of [166,248,461]) {
    band(.026, 1.13, .36, t => hz * (1 - .38 * t), 46, t => 1 + .24 * sin(48 * t), .12, .57);
  }
  clip('fantasy/water-pour-01', .29, .82, .54, .133, 1.23);
  spray(.343, 1.05, .91);
  rumble(.145, 1.49, 1, 96, .63, .23);
  bubbles(.63, .94, .34, 52);
}

// Flybys: use a smooth change in travel time for both the engine and its harmonics.
const fly = (t, center, speed) => t - speed * Math.hypot(t - center, .105);
const pass = (t, center, width) => 1 / (1 + ((t - center) / width) ** 2);
function prop() {
  for (const hz of [37.3,38.1]) {
    const exhaust = lowpass(1010);
    layer(0, 1.12, .68, t => {
      const p = tau * hz * fly(t, .46, .148) + .11 * sin(29 * t);
      const beats = (.5 + .5 * cos(2 * p)) ** 4;
      const core = sin(2 * p) + .6 * sin(3 * p) + .36 * sin(5 * p) + .24 * sin(8 * p);
      return (tanh(core) + exhaust(noise()) * (1.2 + 4 * beats)) * pass(t, .47, .33);
    }, .106, .32);
  }
  band(0, 1.12, .59, 637, .62, t => pass(t, .55, .24), .16, .26);
}
function jet() {
  // The turbine whine passes first. The exhaust plume is brighter and later.
  for (const [hz,q,gain,center] of [[1040,28,.25,.33],[420,3,.6,.44],[190,1.4,.89,.56]]) {
    band(0, 1.19, gain, t => hz * (1.29 - .62 * fade((t - .27) / .37)), q,
      t => pass(t, center, .27), .12, .33);
  }
  layer(0, .83, .13, t => sin(tau * 722 * fly(t, .409, .27)) * pass(t, .314, .19), .1, .32);
  band(.078, 1.07, .95, 1610, .54, t => pass(t, .374, .17), .157, .37);
  rumble(.21, .98, .92, 159, .54, .37);
  clip('fantasy/tube-plastic-whoosh-02', .368, .43, .68, .022);
}
function carrier() {
  clip('rpg/metalLatch', 0, .73, .72, .026);
  clip('hit/impactMetal_heavy_001', .072, .91, .66);
  drum(.074, .48, 68, .062);
  band(.081, .47, .73, 3290, .63, t => exp(-3.1 * t), .012, .17);
  for (const hz of [413,651]) {
    band(0, 1.16, .37, t => hz * (1 + .74 * fade(t / .64) - .43 * fade((t - .61) / .31)),
      25, t => pass(t, .47, .32), .091, .35);
  }
  band(.126, 1.08, .98, 650, .59, t => pass(t, .43, .27), .12, .49);
  rumble(.061, 1.17, .88, 146, .82, .29);
  clip('hit/impactPlate_heavy_000', .6, .34, .68);
}
function rotor() {
  const blade = lowpass(1720), thump = lowpass(152);
  layer(0, 1.16, 1, t => {
    const p = tau * 13.4 * fly(t, .54, .067);
    const sweep = (.5 + .5 * cos(p)) ** 8, weight = 1 + .3 * cos(p / 2);
    const v = noise();
    const slap = (.53 * sin(6 * p) + thump(v) * 5.2 + blade(v)) * sweep * weight;
    return (slap + .14 * sin(7 * p) + .07 * sin(12 * p)) * pass(t, .48, .45);
  }, .071, .341);
  band(0, 1.14, .31, 925, 11, t => pass(t, .44, .29), .12, .35);
  rumble(0, 1.15, .53, 159, .83, .17);
}
function swarm() {
  // Small motors drift independently as the group accelerates past the camera.
  for (const [at,hz] of [[0,176],[.061,211],[.14,183],[.23,247],[.34,198]]) {
    const air = lowpass(2160);
    layer(at, .78, .46, t => {
      const p = tau * hz * fly(t, .314, .087) + 1.4 * sin(33 * t + hz);
      const motor = .58 * sin(p) + sin(2 * p) + .47 * sin(4 * p) + .25 * sin(7 * p);
      return (motor + 2.12 * air(noise()) * (1 + .56 * cos(p))) * pass(t, .31, .21);
    }, .084, .28);
  }
  band(0, 1.1, .67, 546, .8, t => pass(t, .59, .35), .18, .37);
}
function bomb() {
  // Flight only. Contact is a separate event at the target.
  clip('rpg/metalClick', 0, .39, .71);
  band(0, .91, .83, t => 1730 - 1310 * t, 1.2, t => pass(t, .51, .29), .078, .26);
  for (const hz of [1011,1030]) {
    layer(.021, .844, .19, t => {
      const p = tau * hz * (t - .34 * t * t - .089 * t ** 3) + .23 * sin(68 * t);
      return (sin(p) + .14 * sin(2 * p)) * pass(t, .42, .33);
    }, .121, .32);
  }
  clip('fantasy/tin-whistle-whoosh-01', .228, .54, .51, .045, .62);
  rumble(.001, .81, .42, 189, .44, .16);
}
function ignition() {
  drum(.011, .66, 68, .056);
  band(0, .33, .77, 1680, .62, t => exp(-16 * t), .004);
  band(.009, 1.04, .83, t => 168 + 217 * t, .87, t => 1 + .14 * sin(94 * t), .044, .42);
  band(.061, .97, .59, t => 850 + 1430 * t, .63, t => pass(t, .46, .4), .19, .36);
  band(.073, .89, .27, t => 353 + 548 * t, 16, t => pass(t, .44, .29), .12, .38);
  rumble(.012, 1.06, 1, 114, .84, .056);
}
function nuclear() {
  // Immediate flash, a broad rolling front, then distant low reflections.
  report(.002, 1, 54, .69);
  band(.006, .56, .77, 3310, .45, t => exp(-9 * t), .002, .18);
  band(.041, 1.86, .83, t => 195 + 760 * exp(-4.2 * t), .66, t => exp(-1.64 * t), .087, .53);
  rumble(.032, 2.72, 1.27, 112, 1.03, .092);
  layer(.012, 2.11, .63, t => {
    const p = tau * (36 * t + 15 * (1 - exp(-2.6 * t)));
    return tanh(1.38 * sin(p) + .39 * sin(2.03 * p)) * exp(-2.1 * t);
  }, .016, .59);
  for (const [at,gain,hz] of [[.327,.81,173],[.79,.59,125],[1.36,.46,96],[2.05,.33,73]]) {
    rumble(at, 3.52 - at, gain, hz, .69, .11);
    band(at, 1.03, gain * .63, hz * 2.5, .84, t => exp(-4 * t), .067, .38);
  }
}

bank('fleet', [
  [bridge,.64],[carrier,1.24],[destroyer,.95],[broadside,1.68],[frigate,1.16],
  [wake,1.15],[sonar,.81],[torpedo,1.02],[oars,1.07],[ram,1.06],
  [prop,1.12],[jet,1.19],[rotor,1.16],[swarm,1.12],[bomb,.91],
  [ignition,1.08],[nuclear,3.52],[depth,1.32],[sinking,1.65]
]);
