// Exercise the installed near and distant meshes without opening a match.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {MODEL_ZOOM,miniatureScaleLimit,miniatureWidth} from '../web/structure-layout.js';
registerHooks({resolve(id,ctx,next){
  return next(id==='/rules.mjs'?new URL('../src/rules.mjs',import.meta.url).href:id,ctx);
}});
const {Wayside}=await import('../web/wayside.js');

function shape(file,key){
  const data=readFileSync(new URL('../web/assets/'+file,import.meta.url));
  const glb=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
  const node=key?glb.nodes.find(n=>n.name===key):glb.nodes[0];
  const prim=glb.meshes[node.mesh].primitives[0];
  const box=glb.accessors[prim.attributes.POSITION];
  return {min:box.min,max:box.max,width:node.extras?.span?.[0]??box.max[0]-box.min[0],faces:glb.accessors[prim.indices].count/3};
}
const key='statue_of_liberty',near=shape('map-3d/211-'+key+'.glb'),far=shape('relief-miniatures.glb',key);
for(const density of [0,1,2]){
  const rise=model=>model.max[1]*Math.min(miniatureScaleLimit(key),miniatureWidth(key,56,density)/model.width);
  assert(rise(near)>48&&rise(near)<53);
  assert(Math.abs(rise(near)-rise(far))<1.5,'The torch must survive the district LOD transition');
}
assert(far.faces<840);
console.log('PASS island skyline and distant torch budget');

const t={id:0,q:0,r:0,cityId:1,terrain:'grass'},shore={id:1,q:1,r:0,terrain:'coast'};
const city={id:1,wallLevel:3,visualEra:7,buildings:['floodbarrier','watermill','reservoir','monument']};
const renderer={game:{map:{tiles:[t,shore]}},zoom:1.98,index:new Map([['1,0',shore]]),
  citiesById:new Map([[city.id,city]]),position:()=>({x:0,y:0}),surfaceHeight:()=>0};
const models=new Map(['floodbarrier','quay','watermill','reservoir','monument'].map(k=>[k,{geometry:{hasAttribute:()=>false}}]));
const attachments=new Map(),requested=[];
const side=new Wayside({renderer,models,attachments,request:k=>requested.push(k)});
function dress(){
  side.sites.clear();
  side.dress(t,'city-information');
  return [...side.sites.keys()];
}
for(const annex of [false,true]){
  if(annex)attachments.set(t.id,new Set(['obelisk']));
  assert.deepEqual(dress(),['floodbarrier']);
  const mat=side.sites.get('floodbarrier')[0].matrix.elements,wall=shape('map-3d/114-floodbarrier.glb');
  assert(mat[12]+mat[8]*wall.min[2]>27.83,'Sea defence must clear the curtain wall');
  assert(Math.abs(mat[2])*wall.max[0]<11,'Sea defence must clear corner towers');
  if(annex)assert.deepEqual([...attachments.get(t.id)],['obelisk']);
}
for(const blocked of [{hidden:true},{visible:false},{resource:'fish'},{district:{item:'harbor'}},{improvement:'fishery'}]){
  renderer.index.set('1,0',{...shore,...blocked});
  assert.deepEqual(dress(),[]);
}
renderer.index.set('1,0',shore);
renderer.riverContact=()=>({x:30,z:0,halfWidth:4});
assert.deepEqual(dress(),[]);
renderer.riverContact=null;
city.buildings=[];
assert.deepEqual(dress(),['quay']);
console.log('PASS coastal rampart clearance, annex retention and fog');

const site={tile:0,x:30,z:0,width:22,contact:{tx:1,tz:0,halfWidth:4}};
renderer.zoom=MODEL_ZOOM-.01;
assert.equal(side.dam(site),false);
assert.deepEqual(requested,[]);
renderer.zoom=MODEL_ZOOM;
assert.equal(side.dam(site),false);
assert.deepEqual(requested,['dam']);
models.set('dam',models.get('quay'));
assert.equal(side.dam({...site,contact:null}),false);
assert.equal(side.dam(site),true);
assert.equal(side.sites.get('dam').length,1);
console.log('PASS dam threshold, pending fallback and single placement');
