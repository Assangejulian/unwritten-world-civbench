import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(spec,ctx,next){return next(spec==='/rules.mjs'?new URL('../src/rules.mjs',import.meta.url).href:spec,ctx);}});
const {cityDams,projectDam}=await import('../web/dam-placement.js');
const make=(opts={})=>{
  const width=12,host={q:0,r:0,id:0,owner:0,cityId:1,terrain:'grass',riverEdges:[],visible:true};
  const cells=[host],index=new Map([['0,0',host]]),dam={id:1,tile:0,owner:0,buildings:['dam']};
  const renderer={index,game:{map:{tiles:cells,width,wrapX:opts.wrap??false},cities:[dam],climate:{enabled:true}},
    position:t=>({x:75+35*Math.sqrt(3)*(t.q+t.r/2),y:90+52.5*t.r}),cam:{x:0,y:0},width:1280,height:720,zoom:1.98};
  const add=(q,r,p={})=>{
    const t={q,r,id:cells.length,owner:0,terrain:'grass',visible:true,...p};
    cells.push(t);index.set(q+','+r,t);
    if(renderer.game.map.wrapX){index.set((q-width)+','+r,t);index.set((q+width)+','+r,t);}
    return t;
  };
  return {renderer,host,cells,dam,add};
};
{
  const {renderer,host,add}=make();
  host.riverEdges=[0];add(1,0,{district:{item:'aqueduct'}});add(0,-1,{id:2,riverEdges:[3]});add(-1,-1);
  const next=cityDams(renderer);
  assert.equal(next.length,1);
  assert.equal(next[0].tile,2,'choose an open river reach instead of between a city and aqueduct');
  assert.equal(next[0].z,37.5);
  assert.equal(next[0].x,(renderer.position(renderer.game.map.tiles[2]).x+renderer.position(renderer.game.map.tiles[3]).x)/2);
  assert.equal(cityDams(renderer),next,'reuse layout across camera zoom/pan');
  for(const zoom of [.45,1.98,2.8]){
    renderer.zoom=zoom;renderer.cam.x=next[0].x;renderer.cam.y=next[0].z;
    assert.deepEqual(projectDam(renderer,next[0]),{x:640,y:360});
  }
  renderer.projectGround=(x,z)=>({x:x+42,y:z-36});
  assert.deepEqual(projectDam(renderer,next[0]),{x:next[0].x+42,y:next[0].z-36});
}
{
  const {renderer,host,add}=make({wrap:true});host.riverEdges=[3];
  const across=add(11,0);const site=cityDams(renderer)[0],p=renderer.position(host);
  assert.equal(site.neighbor,across.id);
  assert(site.x<p.x&&p.x-site.x<38,'use the seam-adjacent copy, not the globe midpoint');
}
{
  const {renderer,host,cells,add}=make();host.riverEdges=[0];
  const shore=add(1,0,{terrain:'coast'});
  const p=cityDams(renderer)[0],home=renderer.position(host),center=renderer.position(shore);
  assert.equal(p.width,22);
  assert(p.x>home.x+18&&p.x<(home.x+center.x)/2,'estuary art sits on the land bank, not the sea');
  renderer.game.map={...renderer.game.map,tiles:cells.map(t=>t.id===shore.id?{...t,visible:false}:t)};
  renderer.index.set('1,0',renderer.game.map.tiles[shore.id]);
  assert.equal(cityDams(renderer).length,0,'no dam appears using a fogged river bank');
  renderer.game.climate.enabled=false;assert.equal(cityDams(renderer).length,0);
}
{
  const {renderer,host,add}=make();host.riverEdges=[0];host.visible=false;add(1,0);
  assert.equal(cityDams(renderer).length,0,'no dam can disclose a remembered city building');
}
{
  const {renderer,host,dam,add}=make();host.riverEdges=[0];
  const t=add(1,0,{riverEdges:[3],cityId:2});renderer.game.cities=[{...dam,id:2,tile:t.id},dam];
  assert.deepEqual(cityDams(renderer).map(p=>p.city),[1],'one painting per shared river edge');
}
{
  const {renderer,host,add}=make();host.riverEdges=[0];host.road=true;
  add(1,0,{road:true});
  const site=cityDams(renderer)[0];
  assert.equal(site.width,22);assert.equal(site.z,98,'when both banks have a road, leave space at the crossing');
}
{
  const {renderer,host,add}=make();host.riverEdges=[0];add(1,0);
  const x=renderer.position(host).x+35*Math.sqrt(3)/2;
  renderer.tileAtWorld=()=>host;
  renderer.riverContact=(a,b,tx,tz)=>{assert.equal(a,x);assert.equal(b,90);assert.equal(tx===0,true);assert.equal(tz,1);return {x:x-3,z:88,tx:.23,tz:.97,halfWidth:4.8};};
  const p=cityDams(renderer)[0];
  assert.equal(p.x,x-3);assert.equal(p.z,88);
  assert.equal(p.edge,'0:1','contact does not change which tile edge hosts the structure');
  assert.equal(p.contact.halfWidth,4.8);
  renderer.tileAtWorld=()=>({...host,visible:false});
  renderer.riverContact=()=>({x:x-3,z:88,tx:.23,tz:.97,halfWidth:4.8});
  const hidden=cityDams(renderer)[0];
  assert.equal(hidden.contact,null,'sampling must not move visible art onto remembered ground');
  assert(Math.abs(hidden.x-(renderer.position(host).x+35*Math.sqrt(3)*.56))<1e-9);
}
{
  const {renderer,host,dam,add}=make();
  host.riverEdges=[3];add(-1,0); // legacy cosmetic placement would choose here
  const fixed=add(1,0,{riverEdges:[0,1],district:{item:'dam',damEdges:[0,1]},pillaged:true});
  add(2,0);add(2,-1);dam.districts=[{item:'dam',tile:fixed.id}];
  const site=cityDams(renderer)[0];
  assert.equal(site.tile,fixed.id,'actual district placement takes precedence over cosmetic river search');
  assert(site.pillaged);
  assert(fixed.riverEdges.includes(site.dir));
}
console.log('PASS: deterministic occupied-bank and shared-edge choices; seam wrap, canonical water edge, visible fog, 3 zooms, 2D/3D projection');
