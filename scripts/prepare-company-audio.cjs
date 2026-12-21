// Run with Node and FFmpeg (libvorbis). All times are in seconds.
// CC0 field recordings from the existing archive, see web/assets/audio/CREDITS.md.
// All drum, motor, breath, string and bell parts are synthesized offline.
const {bank,layer,clip,lowpass,noise,drum,chime,tau,rate,fade}=require('./foley-kit.cjs');

function armor() {
  clip('rpg/clothBelt2', .002, .51, 1.08, .05, .32);
  clip('mail/chain_02', .029, .69, .83);
  clip('rpg/metalLatch', .147, .94, .85);
  clip('hit/impactPlate_heavy_000', .204, .38, .76);
}
function tack() {
  clip('rpg/handleSmallLeather', 0, .63, .89, .03);
  clip('rpg/handleCoins2', .033, .78, .74);
  clip('mail/chain_02', .184, .3, 1.07);
  const chest = lowpass(560), breath = lowpass(2850);
  layer(.095, .46, .49, t => {
    const wind = noise(), pulse = Math.sin(tau * (32 * t - 13 * t * t));
    return (chest(wind) * 3.4 + breath(wind)) * (.62 + .38 * pulse) * Math.exp(-3 * t);
  }, .057, .19);
}
function quiver() {
  clip('fantasy/arrow-grab-from-quiver-01', 0, .83, 1.14, .012);
  clip('hit/impactWood_light_000', .041, .49, .95);
  clip('hit/impactWood_light_001', .076, .4, 1.2);
  clip('fantasy/arrow-feathers-01', .109, .44, 1.13);
  chime(.177, .19, 181, .057);
}
function tools() {
  clip('rpg/handleSmallLeather2', 0, .8, .85, .055);
  clip('rpg/beltHandle1', .029, .58);
  clip('hit/impactWood_heavy_001', .162, .84, .89);
  clip('hit/impactMetal_medium_000', .193, .59, .86);
  clip('hit/impactMetal_medium_001', .249, .24, .93);
}
function book() {
  clip('rpg/bookFlip2', 0, .86, .98, .023);
  clip('rpg/bookFlip3', .123, .52, 1.06);
  chime(.091, .14, 587.33, .15);
  chime(.166, .106, 880, .131);
  chime(.24, .06, 1174.66, .095);
}
function engine() {
  clip('rpg/metalLatch', 0, .84, .65);
  clip('hit/impactMetal_medium_000', .109, .54, .62);
  const exhaust = lowpass(720);
  layer(.044, .521, .68, t => {
    const phase = tau * (38 * t + 36 * t * t + .018 * Math.sin(38 * t));
    const ignition = (.5 + .5 * Math.cos(phase)) ** 4;
    return .62 * Math.sin(phase) + .38 * Math.sin(2 * phase)
      + .24 * Math.sin(3.5 * phase) + exhaust(noise()) * (1.4 + 6 * ignition);
  }, .104, .176);
}
function rigging() {
  const wind = lowpass(1850);
  layer(0, .53, .24, t => wind(noise()) * (1 + .2 * Math.sin(t * 32)), .083, .29);
  clip('rpg/creak3', .002, .46, .67);
  clip('fantasy/cloth-pouch-shake-02', .041, .61, .93);
  clip('hit/impactWood_light_000', .079, .73, .68);
  clip('hit/impactWood_light_001', .208, .66, .62);
  clip('mail/chain_02', .217, .26, 1.05);
}
function orders() {
  // Alternating strokes with quieter rebounds and an accented final flam.
  for (const [at, gain] of [[.003,.66],[.04,.28],[.081,.49],[.111,.3],
    [.148,.58],[.176,.36],[.209,.64],[.235,.4],[.285,.36],[.303,1]]) {
    drum(at, gain * .56, 187 + 5 * noise(), .036);
    const box = lowpass(1200), snares = lowpass(7400);
    layer(at, .23, gain, t => {
      const v = snares(noise());
      return ((v - box(v)) * Math.exp(-t * 24) + v * Math.exp(-t * 310));
    });
  }
}
function charge() {
  clip('horse/ground', 0, .61, .96);
  clip('horse/ground', .399, .86, 1.03);
  clip('horse/ground', .771, .56, 1.06, 0, .248);
  clip('horse/grass', .075, .39, 1.11);
  clip('horse/grass', .484, .51, 1.18);
  clip('mail/chain_02', .218, .24, .88);
  clip('rpg/handleCoins2', .59, .31, .84);
  for (const t of [.019,.096,.184,.413,.487,.57,.79,.856,.934])
    drum(t, .25 + .12 * Math.sin(t * Math.PI), 73 + noise() * 8, .038);
}
function strike() {
  clip('fantasy/tube-plastic-whoosh-01', 0, .57, .82, .019);
  clip('fantasy/tin-whistle-whoosh-02', .034, .32, .83, .088);
  clip('fantasy/sword-clash-04', .138, 1, .95, .042);
  clip('hit/impactPunch_heavy_000', .129, .73, .93);
  clip('fantasy/sword-clash-02', .154, .64, .79, .031);
  drum(.145, .41, 64, .055);
  clip('mail/chain_02', .224, .2, .91);
}
function fall() {
  clip('rpg/dropLeather', .001, .53, .85);
  clip('mail/chain_01', .013, .43, .81);
  clip('hit/impactSoft_heavy_001', .179, .87, .81);
  drum(.184, .44, 58, .065);
  clip('hit/impactPlate_heavy_001', .204, .52, .72);
  clip('hit/impactMetal_medium_000', .352, .37, .81);
  clip('hit/impactMetal_medium_001', .427, .24, .8);
}
function found() {
  for (const [at, gain, speed] of [[.008, .69, .93], [.197, 1, 1.05]]) {
    clip('hit/impactWood_heavy_000', at, gain, speed);
    clip('fantasy/metal-hammer-hit-02', at, .41 * gain, speed, .016);
    drum(at, .28 * gain, 112 * speed, .045);
  }
  chime(.198, .25, 293.66, .265);
  chime(.304, .21, 440, .224);
  chime(.396, .19, 587.33, .216);
  chime(.501, .145, 739.99, .192);
  chime(.514, .113, 880, .18);
}

// Short, related motifs in D. Play one per action, never one per affected tile.
function breath(at, length, gain, hz, vibrato) {
  const wind = lowpass(hz * 2.8);
  layer(at, length, gain, t => {
    const p = tau * hz * t + vibrato * Math.sin(5.3 * tau * t);
    return (Math.sin(p) + .18 * Math.sin(2.01 * p) + .06 * wind(noise()))
      * Math.exp(-1.65 * t / length);
  }, .055, .19);
}
function inspire() {
  clip('rpg/bookFlip2', 0, .33, .87);
  for (const [at,hz] of [[.09,293.66],[.158,440],[.238,659.26],[.37,739.99],[.52,880]])
    chime(at, .33, hz, .245);
  breath(.33, .91, .15, 293.66, .24);
}
function hymn() {
  for (const [hz, delay] of [[220,0],[329.63,.052],[440,.12],[554.37,.21]]) {
    breath(delay, 1.15, .19, hz, .13);
    breath(delay + .08, 1.22, .12, hz * 1.003, .22);
  }
  chime(.16, .39, 880, .29);
}
function heal() {
  clip('rpg/clothBelt2', 0, .33, .72, 0, .36);
  for (const [at,hz] of [[.08,493.88],[.185,587.33],[.312,739.99]]) {
    chime(at, .19, hz, .18);
    breath(at, .48, .14, hz / 2, .13);
  }
}
function edict() {
  drum(.01, .56, 112, .078);
  drum(.174, .42, 89, .095);
  for (const [at,hz,len] of [[.038,220,.122],[.185,293.66,.68],[.19,146.83,.65]]) {
    for (const detune of [-.003,.003]) layer(at, len, .21, t => {
      const p = tau * hz * (1 + detune) * (t - .0007 * (1 - Math.exp(-45 * t)));
      return Math.tanh(1.3 * (Math.sin(p) + .44 * Math.sin(2 * p) + .23 * Math.sin(3 * p)))
        * Math.exp(-1.65 * t);
    }, .023, len * .4);
  }
}
function concert() {
  // Muted low strings open into a power chord with a ringing upper fifth.
  for (const [at,hz,len] of [[0,110,.125],[.155,130.81,.115],[.313,146.83,.79]]) {
    drum(at, .36, 84, .054);
    for (const ratio of [1,1.498,2.003]) {
      const cab = lowpass(2800);
      layer(at + ratio * .005, len, .18, t => {
        const p = tau * hz * ratio * (t + .00028 * (1 - Math.exp(-47 * t)));
        return cab(Math.tanh(2.9 * (Math.sin(p) + .41 * Math.sin(p * 2.004)
          + .22 * Math.sin(p * 3.005) + .11 * noise() * Math.exp(-145 * t)))) * Math.exp(-3.1 * t);
      }, .002, len * .2);
    }
  }
  const cymbal = lowpass(4700);
  layer(.31,.74,.23,t=>{const n=noise();return (n-cymbal(n))*Math.exp(-6*t);});
}
function dig() {
  for(const [at,hz] of [[0,2200],[.157,3100],[.384,2700]]) {
    const brush = lowpass(hz);
    layer(at,.21,.26,t=>brush(noise())*Math.exp(-10*t),.034);
    clip('hit/impactWood_light_001',at,.22,.74 + at);
  }
  chime(.457,.38,1174.66,.126);
  chime(.54,.16,1760,.097);
}
function timber() {
  clip('fantasy/tube-plastic-whoosh-01', 0, .36, .84, .016);
  clip('hit/impactWood_light_001',.169,.72,.58);
  drum(.17,.36,159,.052);
  for(let i=0;i<13;i++) {
    const splinter = lowpass(1750 + noise() * 850);
    layer(.19 + .46 * (i/13)**2,.065,.25-i*.012,t=>splinter(noise())*Math.exp(-87*t));
  }
  drum(.644,.48,71,.078);
}
function stomp() {
  for(const [at,weight] of [[.018,1],[.17,.45],[.545,.85],[.686,.39]]){
    const dust = lowpass(790);
    drum(at,.66*weight,63,.073);
    clip('hit/impactWood_light_001',at,.36*weight,.49);
    layer(at,.34,.39*weight,t=>dust(noise())*Math.exp(-13*t),.006);
  }
  clip('mail/chain_02',.225,.23,.67);
}
bank('company', [[armor,.43],[tack,.565],[quiver,.47],[tools,.396],
  [book,.59],[engine,.58],[rigging,.56],[orders,.54],[charge,1.064],[strike,.66],
  [fall,.76],[found,1.1],[inspire,1.34],[hymn,1.58],[heal,.95],[edict,1.02],
  [concert,1.2],[dig,1.04],[timber,1.03],[stomp,1.13]]);
