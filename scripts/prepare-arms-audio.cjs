// node scripts/prepare-arms-audio.cjs [bow longbow ...]
// CC0 foley and Michel Baradari's CC BY 3.0 shots, trimmed, retimed and
// layered with original synthesis. See web/assets/audio/CREDITS.md.
const {bank,layer,clip,lowpass,noise,drum,tau,rate,fade} = require('./foley-kit.cjs');

// Turbulent air with falling bandwidth and an asymmetric velocity envelope.
// No pitched whistle. Only the launch and receding flight live in this bank.
function rush(at, length, gain, hz, rise, flutter = 0) {
  const floor = lowpass(hz * .24), gust = lowpass(32);
  let a = 0, b = 0;
  layer(at, length, gain, t => {
    const drift = Math.max(0, (t - rise) / (length - rise));
    const k = 1 - Math.exp(-tau * hz * (1.4 - drift) / rate);
    a += k * (noise() - a);
    b += k * (a - b);
    const ripple = flutter * Math.sin(tau * flutter * (t - .43 * t * drift)) / 330;
    return (b - floor(b)) * (1 + ripple + gust(noise()) * 3) * Math.exp(-3 * drift);
  }, rise, length * .45);
}

// A lossy travelling wave excited at the nock. The second, inverted excitation
// is the reflection from the nearer limb. The period settles as tension falls.
function string(at, gain, hz, damping) {
  const period = rate / hz, line = new Float32Array(Math.ceil(period) + 2);
  const fibre = lowpass(5100), loss = lowpass(1830), body = lowpass(660);
  const start = Float32Array.from({length: Math.round(.004 * rate)}, (_, i) =>
    fibre(noise()) * Math.exp(-i / 43));
  const reflection = Math.round(period * .47);
  layer(at, .24, gain, (t, i) => {
    const p = i + line.length - period * (1 - .079 * Math.exp(-87 * t));
    const j = Math.floor(p), k = j % line.length;
    const v = line[k] + (p - j) * (line[(k + 1) % line.length] - line[k]);
    const impulse = (start[i] || 0) - .84 * (start[i - reflection] || 0);
    const wave = impulse + damping * loss(v);
    line[i % line.length] = wave;
    return .36 * wave + body(wave);
  }, .0003, .064);
}

function fletching(at, gain, speed) {
  clip('fantasy/arrow-feathers-01', at, gain, speed, .017, .142 / speed);
  rush(at - .006, .31 / speed, gain * 1.3, 3400 * speed, .033, 51);
  rush(at + .004, .34 / speed, gain * .82, 1080 * speed, .052);
}

// Animation release at 60 ms for both bows. The short leather strain leads
// the limb snap, then the vanes pass the grip as the string damps out.
// The outdoor longbow recording has a second transient at 520 ms (target).
// End the cut well before it. Contacts are mixed in the receiving tile.
function nock(at, gain, hz) {
  // A taut fibre has a short, inharmonic tail as it slips off the fingers.
  layer(at, .26, gain, t => {
    const phase = tau * hz * (t + .006 * (1 - Math.exp(-40*t)));
    return (Math.sin(phase) + .63*Math.sin(2.012*phase + .35) +
      .34*Math.sin(4.17*phase)*Math.exp(-30*t) + .24*Math.sin(7.08*phase)*Math.exp(-50*t))
      * Math.exp(-17*t);
  }, .004, .045);
}
function bow() {
  clip('fantasy/quiver-leather-squeeze-01', 0, .16, 1.12, .254, .077);
  clip('archery/534941', .049, 1, 1.08, .239, .19);
  clip('archery/384915', .055, .43, 1.04, .207, .13);
  string(.06, .48, 182, .96);
  nock(.067, .46, 186);
  fletching(.079, .145, 1.12);
}
function longbow() {
  clip('fantasy/quiver-leather-squeeze-02', 0, .18, .91, .702, .077);
  clip('archery/534941', .044, 1, .89, .236, .238);
  clip('archery/384915', .049, .46, .83, .207, .155);
  string(.06, .41, 131, .955);
  nock(.067, .40, 146);
  fletching(.088, .156, .93);
}

function bolt(at, gain, speed) {
  clip('rpg/metalLatch', at, .61 * gain, speed * .77, .039);
  clip('hit/impactWood_medium_000', at + .021, gain, speed * 1.16);
  string(at + .023, gain * .69, 228 * speed, .812);
  fletching(at + .032, .28 * gain, speed * 1.12);
}
function crossbow() {
  clip('fantasy/handcuffs-metal-lock-01', .002, .31, .75, .064, .12);
  bolt(.024, 1, 1);
}
function volley() {
  for (const [at, gain, speed] of [[.003,.59,.86],[.024,1,.94],[.038,.63,1.09],
    [.076,.87,.76],[.09,.59,.95],[.129,.49,.85],[.173,.43,.98]]) bolt(at, gain, speed);
  rush(.044, .52, .43, 1660, .112, 43);
}
function sling() {
  rush(0, .16, .4, 730, .042);
  rush(.12, .26, 1, 1020, .052);
  clip('rpg/handleSmallLeather', .069, .57, 1.1, .013, .184);
  clip('fantasy/wood-twigs-break-01', .163, .49, .65, .14, .054);
  rush(.172, .36, .44, 2650, .024, 27);
}

function hwacha() {
  clip('fantasy/match-light-01', 0, .46, .71, .039);
  for (let i = 0; i < 12; i++) {
    const t = .016 + .029 * i + noise() * .011, gain = .45 + .18 * noise();
    rush(t, .27, gain, 4000 + 1430 * noise(), .005, 74);
    clip('fantasy/wood-twigs-break-02', t, gain * .79, .71 + .22 * noise(), .49, .048);
    rush(t, .42, gain, 840 + 200 * noise(), .031);
  }
  clip('fantasy/compressed-air-spray-01', .07, .43, .65, .176);
}
function catapult() {
  clip('fantasy/floor-creak-01', 0, .51, .78, .04, .161);
  clip('hit/impactPlank_medium_000', .087, 1, .81);
  clip('hit/impactWood_heavy_000', .103, .86, .82);
  string(.101, .67, 92, .833);
  rush(.064, .5, .58, 750, .087);
  clip('mail/chain_02', .122, .37, .65);
}
function trebuchet() {
  clip('rpg/creak3', 0, .57, .55, .056);
  clip('mail/chain_03', .055, .49, .53, 0, .68);
  clip('hit/impactWood_heavy_001', .126, 1, .58);
  clip('hit/impactPlank_medium_000', .151, .87, .57);
  rush(.063, .65, .91, 476, .119);
  rush(.146, .52, .39, 1600, .06);
}
function spear() {
  clip('rpg/handleSmallLeather', 0, .56, 1.12, .062);
  clip('fantasy/arrow-grab-from-quiver-01', .012, .36, .61, .115, .195);
  rush(.018, .29, .96, 1280, .06);
  rush(.056, .24, .51, 3640, .028);
}
function axe() {
  clip('rpg/cloth2', 0, .34, .83, .047);
  clip('fantasy/tin-whistle-whoosh-02', .042, 1, .72, .108);
  rush(.015, .361, .92, 460, .112);
  rush(.066, .255, .53, 1460, .046);
}
function blade() {
  clip('fantasy/knife-unsheathe-02', 0, .65, 1.25, .123);
  clip('rpg/drawKnife1', 0, .57, .89, .074);
  clip('fantasy/seax-unsheathe-01', .021, .6, 1.18, .082, .174);
  rush(.073, .3, 1, 910, .059);
  rush(.114, .193, .66, 2530, .028);
}

// The direct crack and the outdoor reflections lose treble at different rates.
function report(at, gain, pitch, decay) {
  const body = lowpass(670 * pitch), air = lowpass(5800 * pitch);
  layer(at, decay * 4, gain, t => {
    const x = noise();
    return 2 * body(x) * Math.exp(-t / decay) + air(x) * Math.exp(-t * 4 / decay);
  }, .0003);
  for (const [dt, strength, hz] of [[.044,.25,1320],[.117,.16,720],[.201,.08,400]]) {
    rush(at + dt, decay * 5, gain * strength, hz * pitch, .009 + dt * .14);
  }
}
function musket() {
  clip('rpg/metalLatch', 0, .44, .81, .036);
  clip('fantasy/match-light-01', .024, .44, .75, .038);
  clip('shots/shotgun', .062, .73, .84, 0, .69);
  report(.061, 1, .76, .116);
  rush(.077, .66, .41, 330, .015);
}
function rifle() {
  clip('shots/rifle', .002, .78, 1.14, 0, .714);
  report(.003, 1, 1.24, .066);
  clip('fantasy/handcuffs-metal-lock-02', .18, .31, .75, .163, .36);
}
function burst() {
  for (const t of [.003,.086,.171]) {
    clip('shots/cg1', t, .83, 1.21 + noise() * .036);
    report(t, .89, 1.55, .042);
  }
  clip('rpg/metalClick', .151, .35, 1.1, .046);
}
function machinegun() {
  for (const t of [.004,.071,.137,.205,.273,.342,.409]) {
    clip('shots/cg1', t, .72, .96 + noise() * .047);
    clip('rpg/metalLatch', t + .024, .36, .8, .038);
    report(t, .92 + noise() * .12, .89, .037);
  }
}
function flak() {
  for (const t of [.003,.135,.271,.412]) {
    clip('shots/pistol', t, .79, .79 + noise() * .04, 0, .46);
    clip('hit/impactMetal_heavy_000', t + .046, .42, .6);
    drum(t, .59, 72 + noise() * 4, .031);
    report(t, .88, .76, .06);
  }
}
function cannon() {
  clip('fantasy/match-light-01', 0, .31, .81, .034);
  clip('shots/shotgun', .046, .72, .58, 0, .96);
  clip('hit/impactWood_heavy_000', .09, .48, .69);
  report(.044, 1, .58, .159);
  drum(.046, .76, 59, .081);
  rush(.047, .8, .67, 154, .023);
}
function howitzer() {
  clip('shots/rifle', .005, .85, .64, 0, 1.13);
  report(.003, 1, .97, .108);
  drum(.006, .77, 48, .097);
  rush(.018, 1.194, .94, 127, .041);
  rush(.124, .92, .45, 352, .074);
}
function tank() {
  clip('shots/cg1', .003, .82, .58);
  clip('shots/pistol', .01, .57, .86, 0, .742);
  report(.004, 1, .85, .089);
  drum(.006, .66, 69, .067);
  clip('hit/impactMetal_heavy_000', .138, .58, .53);
  clip('rpg/metalLatch', .194, .38, .52, .035);
  rush(.067, .61, .42, 228, .032);
}
function salvo() {
  for (const t of [.003,.166,.304,.467]) {
    report(t, .59, .47, .058);
    rush(t, .81, .89, 260 + noise() * 63, .041, 72);
    rush(t + .01, .67, .59, 1550, .083);
    clip('fantasy/compressed-air-spray-01', t, .32, .73, .237);
  }
}

function servo() {
  clip('rpg/metalLatch', 0, .84, .61, .035);
  clip('fantasy/compressed-air-spray-01', .018, .28, .64, .244);
  const gear = lowpass(2410);
  layer(.015, .428, .21, t => {
    const u = t / .428, rev = fade(u * 5) * fade((1 - u) * 3.1);
    const p = tau * (54 * t + 121 * t * t - 169 * t ** 3);
    return rev * gear(Math.tanh(Math.sin(4 * p) + .7 * Math.cos(9 * p)
      + .93 * noise() * (1 + .7 * Math.sin(p))));
  });
  clip('hit/impactMetal_heavy_000', .384, 1, .77);
  clip('rpg/metalClick', .408, .5, .85, .071, .113);
}
function rail() {
  clip('fantasy/paralyzer-discharge-01', 0, .32, 1.09, 0, .175);
  layer(0, .095, .36, t => Math.sin(tau * (251 * t + 6950 * t * t)), .073, .009);
  report(.085, .97, 1.67, .093);
  clip('shots/cg1', .086, .76, .73);
  drum(.091, .82, 57, .086);
  rush(.099, .71, .65, 2150, .03, 96);
  layer(.088, .394, .53, t => {
    const p = tau * (159 * t + 77 * (1 - Math.exp(-17 * t)));
    return (Math.sin(p) + .42 * Math.sin(p * 1.714)) * Math.exp(-13 * t);
  });
}

bank('arms', [[bow,.427],[longbow,.487],[crossbow,.417],[volley,.617],[sling,.56],
  [hwacha,.804],[catapult,.61],[trebuchet,.792],[spear,.34],[axe,.416],[blade,.406],
  [musket,.871],[rifle,.772],[burst,.672],[machinegun,1.024],[flak,.945],[cannon,1.082],
  [howitzer,1.24],[tank,.923],[salvo,1.31],[servo,.639],[rail,.89]]);
