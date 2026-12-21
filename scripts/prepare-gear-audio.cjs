// Run with Node and FFmpeg. All times in seconds. Optional args select cues.
// Kenney, Jan Schupke and rubberduck CC0 clips, see web/assets/audio/CREDITS.md.
const {bank,layer,clip,lowpass,noise,drum,chime,tau,rate,fade} = require('./foley-kit.cjs');

// Band-limited friction with irregular pressure along the stroke.
function scrape(at, length, level, lo, hi, attack = .015, release = .05) {
  const edge = lowpass(hi), body = lowpass(lo), pressure = lowpass(32);
  layer(at, length, level, () => {
    const v = edge(noise());
    return (v - body(v)) * (1 + pressure(noise()) * 7);
  }, attack, release);
}

function medkit() {
  clip('rpg/handleSmallLeather2', 0, .57, .96, .067);
  clip('mail/lock_02', .06, .73, 1.09, .031);
  clip('fantasy/bottle-pills-shake-01', .096, .67, 1.08, .05);
  clip('fantasy/bottle-pills-shake-02', .239, .5, .95, .013);
  clip('hit/impactTin_medium_000', .277, .27, .74);
}

function herbs() {
  clip('fantasy/cloth-pouch-shake-02', .001, .6, 1.24);
  clip('fantasy/wood-twigs-break-02', 0, .31, 1.14, .128, .262);
  clip('hit/impactGlass_light_000', .086, .31, .85);
  clip('fantasy/vial-glass-uncork-01', .143, .79, .91, .01);
  clip('fantasy/water-vial-fill-01', .218, .38, .95, .072, .236);
}

function radio() {
  clip('rpg/metalClick', 0, .93, .96, .063, .141);
  const speaker = lowpass(3100), bass = lowpass(665), hiss = lowpass(1700);
  layer(.027, .418, .57, t => {
    const n = hiss(noise());
    const gate = 1 - .68 * fade((t - .075) / .063) * fade((.34 - t) / .025);
    const v = speaker(Math.tanh(3 * n) * gate);
    return v - bass(v);
  }, .012, .058);
  // Tuning whistle falling into a pair of keyed pulses.
  layer(.034, .127, .128, t => Math.sin(tau * (1560 * t - 3360 * t * t)), .029, .067);
  for (const [at,len] of [[.159,.056],[.248,.119]]) {
    layer(at, len, .14, t => Math.tanh(1.5 * Math.sin(tau * 684 * t)) + .12 * noise(), .008, .014);
  }
  clip('rpg/metalClick', .39, .69, 1.03, .239);
}

function film() {
  // Spring shutter, then the intermittent pull of the film transport.
  clip('fantasy/scissors-close-01', 0, .89, 1.09, .014);
  clip('hit/impactPlate_light_001', .019, .53, 1.24, 0, .12);
  clip('fantasy/handcuffs-metal-lock-01', .066, .85, 1.23, .055, .11);
  clip('rpg/bookFlip3', .106, .37, .89);
  for (let i = 0; i < 7; i++) {
    const at = .119 + i * .037 + i ** 2 * .00068;
    clip('hit/impactTin_medium_001', at, .26 - .011 * i, 1.35 - .024 * i, 0, .037);
    scrape(at, .031, .16, 1100, 4600, .003, .012);
  }
  clip('rpg/metalLatch', .369, .63, 1.24, .029);
}

function harness() {
  clip('rpg/creak1', .005, .47, .81, .142);
  clip('rpg/beltHandle1', .013, .6, .9, .045);
  clip('mail/chain_03', .031, .48, .84);
  for (const [at,speed] of [[.043,.81],[.116,.94],[.322,.84],[.389,.98]]) {
    clip('hit/impactWood_medium_001', at, .63, speed);
    drum(at, .22, 94 * speed, .044);
  }
}

function scope() {
  clip('rpg/handleSmallLeather', 0, .48, 1.08, .078);
  clip('fantasy/keyhole-lockbox-remove-01', .037, .42, .93, .192, .209);
  scrape(.035, .226, .38, 440, 2440, .042, .085);
  clip('hit/impactMetal_light_000', .213, .84, .84);
  clip('hit/impactGlass_medium_001', .236, .43, .96);
}

function ratchet() {
  clip('fantasy/floor-creak-01', 0, .46, .88, .009);
  for (const [i,at] of [.017,.076,.124,.165,.203,.239,.279,.325].entries()) {
    clip('hit/impactWood_light_000', at, .58, 1 + i * .035, 0, .062);
    clip('hit/impactMetal_medium_001', at + .007, .29, 1 + i * .019, 0, .052);
  }
  clip('fantasy/handcuffs-metal-lock-01', .374, .9, .92, .067, .173);
  clip('hit/impactWood_heavy_001', .405, .58, 1.09);
  chime(.406, .145, 184, .043);
}

function whet() {
  clip('fantasy/seax-unsheathe-01', 0, .74, .87, .021);
  clip('rpg/drawKnife1', .041, .67, .86);
  clip('fantasy/metal-knife-scrape-02', .091, .46, 1.11, .348);
  clip('hit/impactPlate_light_000', .268, .25, .79);
  chime(.27, .087, 1322, .127);
}

function bolt() {
  clip('fantasy/handcuffs-metal-lock-02', 0, .83, .97, .018, .265);
  clip('fantasy/handsaw-knife-scrape-02', .039, .54, 1.18, .136, .176);
  clip('hit/impactMetal_heavy_001', .166, .49, 1.14);
  scrape(.221, .104, .41, 510, 3390, .026, .023);
  clip('mail/lock_01', .279, .92, 1.16, .022, .17);
  clip('rpg/metalLatch', .337, .74, .92, .02);
  clip('hit/impactWood_medium_000', .363, .54, .89);
}

function breech() {
  clip('fantasy/keyhole-lockbox-turn-01', 0, .68, .61, .446);
  clip('hit/impactMetal_heavy_000', .065, .82, .65);
  clip('fantasy/metal-fork-scrape-02', .081, .43, .73, .17, .305);
  clip('mail/chain_01', .093, .31, .69, .014, .31);
  clip('hit/impactPlate_heavy_001', .351, .81, .58);
  drum(.354, .43, 73, .058);
  clip('mail/lock_03', .385, .7, .82, .09);
}

function tracks() {
  const exhaust = lowpass(590);
  layer(0, .836, .58, t => {
    const p = tau * (41 * t + 4 * t * t + .014 * Math.sin(53 * t));
    return .36 * Math.sin(2 * p) + .18 * Math.sin(3 * p)
      + (1.6 + 4 * (.5 + .5 * Math.sin(p)) ** 3) * exhaust(noise());
  }, .087, .253);
  clip('mail/chain_03', .031, .41, .63);
  for (let i = 0; i < 9; i++) {
    const at = .027 + .086 * i - .0018 * i * i, gain = .65 + .3 * Math.sin(i * 2.1);
    clip('hit/impactPlate_heavy_00' + (i % 2), at, .51 * gain, .63 + .05 * noise(), 0, .155);
    clip('hit/impactMetal_heavy_000', at + .028, .45 * gain, .74 + .08 * noise());
    drum(at, .23 * gain, 97 + 11 * noise(), .038);
  }
}

function canvas() {
  clip('rpg/cloth1', 0, .63, .88, .075);
  clip('fantasy/lighter-light-01', .033, .93, .86, .012);
  clip('fantasy/compressed-air-spray-01', .076, .33, .74, .09);
  const flame = lowpass(515), turbulence = lowpass(23);
  layer(.104, .511, .81, () => flame(noise()) * (1 + 8 * turbulence(noise())), .067, .23);
  drum(.112, .28, 69, .086);
}

function chisel() {
  for (const [at,speed,gain] of [[.016,1.23,.76],[.161,1.16,.58],[.344,1.1,.91]]) {
    clip('fantasy/metal-hammer-hit-01', at, gain, speed, .02, .376);
    clip('mail/stones_04', at + .009, .72 * gain, speed, .014);
    drum(at, .29 * gain, 209 * speed, .025);
  }
  clip('mail/stones_01', .382, .34, 1.19);
}

function pick() {
  clip('fantasy/tube-plastic-whoosh-02', 0, .53, .56, .016);
  clip('hit/impactMining_003', .148, .78, .86);
  clip('fantasy/metal-hammer-hit-02', .142, .56, .78, .017);
  drum(.164, .56, 82, .079);
  clip('mail/stones_03', .219, .69, .91);
  clip('mail/stones_04', .536, .43, .8);
  scrape(.205, .46, .27, 276, 1370, .044, .344);
}

function hoe() {
  for (const [at,speed] of [[.002,1],[.335,.88]]) {
    clip('rpg/cloth4', at, .4, speed);
    clip('hit/impactWood_medium_000', at + .094, .73, .83 * speed);
    clip('fantasy/soil-steps-01', at + .082, .86, .86 * speed, .78, .333);
    clip('hit/footstep_snow_001', at + .119, .5, .72 * speed);
    scrape(at + .116, .281, .36, 320, 1980, .039, .14);
  }
}

function net() {
  clip('rpg/cloth2', 0, .51, .82, .045);
  clip('fantasy/tin-whistle-whoosh-01', .014, .36, .76, .068);
  clip('fantasy/water-vial-fill-01', .159, .74, .56, .012, .608);
  clip('fantasy/water-pour-01', .211, .43, .89, .244, .537);
  scrape(.154, .53, .5, 120, 980, .031, .4);
  // Short bubbles of different radii rise in pitch as the net sinks.
  for (let i = 0; i < 24; i++) {
    const hz = 318 + i * 43 + noise() * 138;
    layer(.177 + .604 * (i / 24) ** 2, .087, .21 - .006 * i,
      t => Math.sin(tau * hz * (t + 8 * t * t)) * Math.exp(-82 * t), .002);
  }
  clip('fantasy/water-drop-02', .652, .34, .83, .024);
}

function shovel() {
  clip('rpg/handleSmallLeather2', 0, .49, .84, .088);
  clip('hit/impactPlate_medium_001', .062, .52, .64);
  clip('fantasy/mud-steps-01', .058, .88, .87, .013, .391);
  drum(.067, .39, 91, .046);
  scrape(.163, .321, .44, 208, 1760, .097, .12);
  clip('fantasy/soil-steps-01', .413, .85, .84, .14, .322);
  clip('mail/stones_02', .45, .37, 1.16, .207);
}

function wrench() {
  clip('hit/impactMetal_medium_000', 0, .71, .94);
  clip('fantasy/keyhole-lockbox-turn-01', .042, .44, .8, .046, .257);
  for (const [i,at] of [.121,.157,.19,.219,.255,.304].entries()) {
    clip('hit/impactMetal_light_001', at, .47, 1.22 - .04 * i, 0, .053);
  }
  clip('fantasy/handcuffs-metal-open-01', .338, .78, .94, .193);
  clip('hit/impactPlate_medium_000', .428, .56, .88);
}

function drill() {
  clip('mail/lock_03', 0, .62, .86, .091);
  clip('fantasy/handsaw-sawing-wood-01', .065, .25, 1.24, .245, .687);
  const grit = lowpass(2240);
  layer(.051, .807, .71, t => {
    const p = tau * (39 * t + 36 * t ** 2 - 26 * t ** 3 + .013 * Math.sin(71 * t));
    const teeth = (.5 + .5 * Math.cos(3 * p)) ** 3;
    return .46 * Math.sin(2 * p) + .24 * Math.sin(5 * p) + .12 * Math.sin(12 * p)
      + grit(noise()) * (.8 + 2.3 * teeth);
  }, .124, .255);
  clip('mail/stones_03', .168, .37, .79);
  clip('hit/impactMetal_heavy_001', .696, .43, .71);
}

function mallet() {
  for (const [at,speed,gain] of [[0,1,.79],[.175,1.06,.57],[.438,.9,.95]]) {
    clip('hit/impactPlank_medium_002', at, gain, speed);
    clip('hit/impactWood_heavy_001', at + .008, .75 * gain, .78 * speed);
    drum(at + .007, .56 * gain, 113 * speed, .063);
    clip('mail/stones_04', at + .046, .35 * gain, .9 * speed);
  }
}

function saddle() {
  clip('rpg/creak3', 0, .46, .78, .051);
  clip('rpg/beltHandle2', .038, .65, .94, .049);
  clip('fantasy/cloth-pouch-shake-01', .141, .49, .93);
  for (const [at,hz,gain] of [[.038,982,.39],[.136,726,.28],[.309,989,.23]]) {
    layer(at, .43, gain, t => {
      const p = hz * tau * t, env = Math.exp(-9 * t);
      return env * (.57 * Math.sin(p) + .4 * Math.sin(1.007 * p)
        + env * (.57 * Math.sin(2.63 * p) + .25 * Math.sin(4.32 * p)));
    }, .002, .12);
  }
}

function relic() {
  clip('mail/chain_01', 0, .48, .92, .03);
  clip('hit/impactBell_heavy_001', .064, .41, .87);
  for (const [at,hz] of [[.063,440],[.109,659.26],[.181,880]]) chime(at, .15, hz, .17);
}

function crate() {
  clip('fantasy/drawer-open-01', 0, .56, 1.12, .142, .305);
  clip('fantasy/floor-creak-01', .078, .41, .72, .05, .28);
  clip('fantasy/drawer-close-01', .249, .69, .86, .061);
  clip('hit/impactPlank_medium_000', .349, .88, .77);
  drum(.355, .39, 79, .059);
  clip('rpg/metalLatch', .398, .47, .79);
}

function fuse() {
  clip('fantasy/match-light-01', 0, .94, .94, .024);
  scrape(.049, .711, .43, 1420, 4890, .091, .24);
  scrape(.056, .464, .33, 128, 741, .05, .26);
  for (let i = 0; i < 34; i++) {
    const spark = lowpass(3600 + noise() * 1650);
    layer(.084 + i * .019 + noise() * .013, .023, .24 + .11 * noise(),
      t => spark(noise()) * Math.exp(-329 * t), .0004, .004);
  }
}

function trumpet() {
  // A coarse low rumble under a bending, breath-driven trumpet call.
  const chest = lowpass(445), air = lowpass(2300), flutter = lowpass(39);
  layer(0, .86, .49, t => chest(noise()) * (1 + .46 * Math.sin(tau * 26 * t)), .059, .365);
  let p = 0;
  layer(.056, .758, .46, t => {
    const hz = 246 + 192 * fade(t / .146) - 227 * fade((t - .242) / .46)
      + 16 * Math.sin(43 * t) + 104 * flutter(noise());
    p += hz * tau / rate;
    const rough = .77 + .18 * Math.sin(.33 * p) + .12 * Math.sin(189 * t);
    const reed = Math.sin(p) + .63 * Math.sin(2 * p) + .37 * Math.sin(3 * p);
    return air(Math.tanh(1.53 * reed + .47 * noise()) * rough + .25 * Math.sin(.5 * p));
  }, .118, .377);
  clip('rpg/clothBelt2', .02, .67, .65, .023);
  clip('mail/chain_01', .02, .44, .75, .015);
}

function quill() {
  clip('fantasy/book-page-02', 0, .16, 1.07, .139, .46);
  for (const [at,len,hz] of [[.013,.094,3410],[.131,.055,4310],[.221,.117,2950],
    [.368,.047,3680],[.456,.146,3990]]) {
    scrape(at, len, .31, 1150, hz, .007, .021);
    scrape(at, len, .17, 341, 1150, .009, .026);
    clip('hit/impactWood_light_000', at, .29, 1.36, 0, .033);
  }
  clip('fantasy/arrow-feathers-01', .507, .18, 1.16);
  clip('hit/impactGlass_light_001', .612, .63, .79);
}

bank('gear', [[medkit,.46],[herbs,.504],[radio,.545],[film,.546],[harness,.626],
  [scope,.468],[ratchet,.601],[whet,.592],[bolt,.537],[breech,.639],[tracks,.856],[canvas,.646],
  [chisel,.76],[pick,.905],[hoe,.802],[net,.91],[shovel,.874],[wrench,.695],[drill,.916],
  [mallet,.784],[saddle,.649],[relic,.65],[crate,.637],[fuse,.793],[trumpet,.877],[quill,.691]]);
