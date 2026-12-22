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

const bank={id:1,q:1,r:0,terrain:'grass',owner:0,visible:true};
t.owner=0;t.riverEdges=[0];
renderer.riverContact=()=>({x:30,z:0,halfWidth:4});
renderer.tileAtWorld=()=>bank;
renderer.index.set('1,0',bank);
for(const key of ['watermill','reservoir']){
  city.buildings=[key];
  assert.deepEqual(dress(),[key]);
  const m=side.sites.get(key)[0].matrix.elements;
  assert(m[8]<0&&m[12]-Math.abs(m[8])*(key==='watermill'?2.64:7.57)>30.31);
}
for(const blocked of [{owner:1},{owner:null},{visible:false},{hidden:true},{hill:true},{road:true},{resource:'iron'},{district:{item:'campus'}}]){
  renderer.index.set('1,0',{...bank,...blocked});
  assert.deepEqual(dress(),[]);
}
console.log('PASS walled riverbank clearances, territory and visibility');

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

// Test the full projected envelope, including roof ornaments and standards.
renderer.zoom=1.98;
const annexes=new Map([
  ['ancestralhall',125],['warlords_throne',126],['foreignministry',127],
  ['consulate',129],['chancery',130],['woodland-path',132],['sanctuary',133]
]);
for(const name of annexes.keys())models.set(name,models.get('quay'));
for(const [item,buildings] of [
  ['govplaza',['ancestralhall','warlords_throne','foreignministry']],
  ['diplomatic_quarter',['consulate','chancery']],
  ['preserve',['grove','sanctuary']]
]){
  const plot={id:1,q:0,r:0,terrain:'grass',district:{item}};
  for(let mask=1;mask<1<<buildings.length;mask++){
    const owned=buildings.filter((_,i)=>mask&(1<<i));
    side.sites.clear();
    side.dress(plot,item,{...city,buildings:owned});
    assert.deepEqual([...attachments.get(plot.id)],owned);
    let last=-Infinity;
    for(const [key,sites] of side.sites){
      assert.equal(sites.length,1);
      const matrix=sites[0].matrix.elements,box=shape('map-3d/'+annexes.get(key)+'-'+key+'.glb');
      const left=matrix[12]+box.min[0]*matrix[0],right=matrix[12]+box.max[0]*matrix[0];
      assert(left>last,key+' overlaps its neighbor');
      last=right;
      const front=matrix[14]+box.max[2]*matrix[10];
      assert(front+Math.max(Math.abs(left),Math.abs(right))/Math.sqrt(3)<35,key+' crosses the front edge');
    }
    side.sites.clear();
    side.dress({...plot,visible:false},item,{...city,buildings:owned});
    assert.equal(side.sites.size,0);
  }
}
console.log('PASS annex combinations, plot boundaries and fog');
