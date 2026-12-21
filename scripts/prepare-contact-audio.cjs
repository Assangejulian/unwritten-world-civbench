// Foley at the receiver. No launch transient is baked into a contact sound.
const {bank,layer,clip,lowpass,noise,drum,tau}=require('./foley-kit.cjs');

// An impact is a pressure pulse followed by the resonances of the receiving
// surface. Fragments and the rolling tail each decay on a different clock.
function transient(at,gain,hz,decay,high=40){
  const top=lowpass(hz),bottom=lowpass(high);
  layer(at,decay*6,gain,t=>{
    const x=top(noise());
    return (x-bottom(x))*Math.exp(-t/decay);
  },.0006,.012);
}
function mode(at,hz,gain,decay,drift=0){
  layer(at,5*decay,gain,t=>Math.sin(tau*hz*t*(1+drift*Math.exp(-20*t)))*Math.exp(-t/decay),.0007,.022);
}
function shards(at,count,gain,hz,span){
  for(let i=0;i<count;i++){
    const start=at+span*((i+.45*noise())/count)**2;
    const level=gain*(1-i/count*.73)*(.85+.15*noise());
    transient(start,level,hz*(1+.38*noise()),.008+.006*noise(),hz/5);
    mode(start,hz*(.45+.25*noise()),level*.36,.012+.005*noise());
  }
}
function boards(speed){
  clip('hit/impactWood_heavy_002',0,.77,speed);
  clip('hit/impactPlank_medium_001',.007,.39,1.22*speed);
  mode(.003,210*speed,.38,.045);
  mode(.006,428*speed,.17,.038);
}
function shield(){
  boards(.96);
  clip('rpg/clothBelt2',.023,.27,1.18,.034,.22);
  clip('mail/chain_01',.062,.17,1.06,0,.295);
  drum(.001,.53,115,.044);
}
function mail(){
  clip('hit/impactMetal_heavy_002',0,.68,1.13);
  clip('mail/chain_02',.019,.58,1.14);
  clip('rpg/dropLeather',.045,.39,.78);
  drum(0,.43,123,.039);
}
function plate(){
  clip('fantasy/sword-clash-03',0,.69,.79,0,.59);
  clip('hit/impactPlate_medium_000',0,.4,.84);
  mode(.004,1022,.17,.105);mode(.01,1642,.115,.073);
  clip('mail/chain_02',.089,.24,.79);
  drum(.002,.36,116,.035);
}
function cloth(){
  clip('hit/impactPunch_heavy_000',0,.75,.88);
  clip('rpg/cloth3',.009,.46,1.1,0,.34);
  drum(.003,.64,102,.054);transient(.004,.45,1590,.029);
}
function leather(){
  clip('hit/impactSoft_heavy_002',0,.72,1.08);
  clip('rpg/handleSmallLeather2',.012,.66,.89,0,.3);
  clip('rpg/beltHandle1',.065,.26,.9,0,.21);
  transient(0,.33,1700,.032);
}
function lance(){
  clip('hit/impactWood_heavy_001',0,.65,.68);
  clip('fantasy/wood-twigs-break-01',.01,.56,.73,0,.42);
  drum(.001,.82,88,.065);
  clip('mail/chain_01',.062,.32,.86);
  shards(.035,12,.2,2450,.37);
}
function shaft(weight){
  // Short oscillation of an embedded shaft, quickly damped by the target.
  for(const [hz,g] of [[107,.32],[287,.18],[621,.086]])
    mode(.013,hz*weight,g,.049/weight,.19);
  transient(.002,.5,5000,.009,1100);
}
function embed(){
  clip('archery/534941', 0, .96, 1.05, .518, .30);
  clip('hit/impactPlank_medium_001', .005, .38, 1.21);shaft(1);
  clip('fantasy/wood-twigs-break-01',.012,.23,1.51,.007,.18);
}
function pierce(){
  clip('archery/534941', 0, .64, .89, .518, .25);
  clip('hit/impactSoft_medium_002',0,.41,.94);
  clip('rpg/cloth1',.004,.46,1.28,0,.23);
  drum(0,.45,139,.034);shaft(.8);
}
function deflect(){
  clip('hit/impactMetal_light_001',.001,.46,.92);
  clip('mail/chain_03',.018,.3,1.16,0,.24);
  transient(0,.61,6200,.009);mode(.006,2190,.24,.039,-.011);
  clip('hit/impactPlate_light_002',.013,.46,.82);
}
function stone(){
  clip('hit/impactMining_001',0,.74,.76);
  clip('hit/impactWood_medium_002',.006,.27,.6);
  drum(.002,.38,137,.044);
  shards(.033,23,.33,3780,.47);
}
function crush(){
  clip('hit/impactMining_002',0,.82,.55);
  clip('hit/impactMining_000',.102,.52,.65);
  drum(0,.69,73,.1);transient(.029,.69,720,.17);
  shards(.021,50,.43,1680,.86);
}
function spall(){
  clip('hit/impactMetal_medium_002',0,.82,.79);
  clip('hit/impactPlate_heavy_001',.015,.57,.65);
  drum(.004,.55,98,.062);shards(.044,18,.3,4760,.42);
}
function ricochet(){
  clip('hit/impactMetal_light_002',0,.73,1.46);
  transient(0,.86,9100,.006,1740);
  layer(.005,.28,.32,t=>Math.sin(tau*(1250*t+58*(1-Math.exp(-23*t)))+.91*Math.sin(323*t))*Math.exp(-10*t),.004);
  shards(.029,9,.23,6800,.26);
}
function rounds(){
  for(const [at,g] of [[0,.82],[.084,.53],[.138,.36]]){
    transient(at,g,4850,.01,1140);drum(at+.002,.6*g,143,.027);
    clip('hit/impactSoft_medium_000',at+.005,g*.45,1.42);
  }
  clip('rpg/cloth4',.04,.35,1.15,0,.24);
}
function hull(){
  boards(.63);
  clip('fantasy/wood-twigs-break-02',.024,.64,.73);
  clip('hit/impactPlank_medium_001',.098,.43,.56);
  drum(.003,.73,75,.081);shards(.051,19,.36,2310,.62);
}
function splash(){
  drum(.002,.64,77,.06);transient(.002,.71,1140,.073);
  const bubble=lowpass(2200);
  layer(.024,.77,.85,t=>bubble(noise())*(.68+.24*Math.sin(t*29)+.08*Math.cos(t*58))*Math.exp(-3.6*t),.046);
  for(let i=0;i<48;i++){
    const at=.07+.53*(.5+.5*noise()),hz=760+noise()*530;
    mode(at,hz,.085,.019,-.33);
  }
  clip('fantasy/water-drop-02',.24,.21,.73);
}
function detonate(size){
  // Very short crack, displaced air, scattered reflections and low tail.
  transient(0,.82,8900,.009);
  transient(.004,.82,1340,.061*size);
  transient(.01,.79,370,.21*size);
  transient(.046,.51,158,.38*size,32);
  drum(.002,.76,72/size,.092*size);
  for(const [at,level] of [[.084,.37],[.192,.27],[.25,.17],[.357,.18]])
    transient(at*size,level,690,.085*size);
}
function breach(){
  detonate(.98);clip('hit/impactMining_000',.038,.43,.62);
  clip('hit/impactMining_002',.185,.35,.5);
  shards(.073,66,.35,2640,1.03);
}
function shatter(){
  detonate(.82);clip('hit/impactPlate_heavy_002',.002,.61,.72);
  clip('hit/impactMetal_heavy_000',.09,.47,.61);
  clip('hit/impactGlass_medium_000',.13,.28,.77);
  shards(.09,42,.25,5140,.87);
}
function shell(){
  detonate(1.09);
  shards(.048,30,.28,1420,.81);
}
function wreck(){
  detonate(.89);hull();
  clip('hit/impactWood_heavy_000',.212,.41,.54);
  transient(.19,.41,2650,.19);
}
function sea(){
  detonate(1);splash();
  transient(.21,.58,3900,.25,760);
  clip('hit/impactMetal_heavy_001',.067,.23,.61);
}
function arc(){
  transient(0,.92,8600,.019);drum(.001,.84,81,.09);
  for(let i=0;i<38;i++)transient(.02+Math.abs(noise())*.38,.2,5900,.003);
  mode(.01,162,.24,.13,1.12);
  clip('hit/impactGlass_light_001',.075,.21,1.7);
}
function wreckage(){
  clip('hit/impactPlate_heavy_001',0,.6,.61);
  clip('hit/impactMetal_heavy_001',.103,.55,.63);
  clip('hit/impactMetal_medium_002',.238,.41,.69);
  clip('hit/impactGlass_heavy_000',.24,.3,.68);
  drum(.012,.74,62,.095);transient(.006,.53,320,.26);
  shards(.07,34,.26,3200,.97);
}
function pebble(){
  clip('hit/impactWood_medium_002',0,.7,1.32);
  clip('hit/impactSoft_heavy_000',.007,.42,1.18);
  drum(.001,.49,159,.023);shards(.012,5,.31,1740,.185);
}
bank('hit',[[shield,.48],[mail,.48],[plate,.67],[cloth,.4],[leather,.43],[lance,.59],
  [embed,.35],[pierce,.32],[deflect,.39],[stone,.6],[crush,1.17],[spall,.61],
  [ricochet,.39],[rounds,.42],[hull,.85],[splash,.88],[breach,1.43],[shatter,1.26],
  [shell,1.57],[wreck,1.25],[sea,1.56],[arc,.72],[wreckage,1.3],[pebble,.33]]);
