import * as T from './vendor/three/three.module.js';
import {GLTFLoader} from './vendor/three/addons/loaders/GLTFLoader.js';
import {loadMiniature} from './miniature-loader.js';
import {INVENTORY} from './riverlands-catalog.js';
import {figures} from './figure-profiles.js';
import {companies,visitors,passages} from './company-catalog.js';
import {militaryDistrict,fortStyle,fortificationModel,depotModel} from './fortification-models.js';
import {DIRECTIONS,cityEraStyle} from '/rules.mjs';
import {waterBodies,riverSystem} from './launch-waters.js';

const models=new Map(INVENTORY.map(({id,key})=>[key,'/assets/map-3d/'+id+'-'+key+'.glb']));
models.set('village','/assets/map-3d/016-village.glb');
const palette={grass:0x728d41,plains:0xad964d,desert:0xd8ad72,tundra:0x8c8867,snow:0xd8dad3,
  mountain:0x766c56,ocean:0x204454,coast:0xb8ae7d,marsh:0x446647,jungle:0x32522d,forest:0x475e30};
const radius=76,step=radius*Math.sqrt(3),tau=Math.PI*2;
const index=(q,r)=>(q+20)*64+r;
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const V=(...p)=>new T.Vector3(...p);

// The camera uses metres. Preserve the map's pointy-top axial basis while
// moving the completed district to the origin and levelling its launch apron.
export function launchTerrain(scene,site,field,next){
  const cells=new Map(),byId=new Map(),at=field.at;
  for(const tile of site.tiles){
    const {q,r}=tile;
    const cell={...tile,x:step*(q+r*.5),z:radius*1.5*r,d:Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r)),
      water:['ocean','coast','lake'].includes(tile.terrain),color:new T.Color(palette[tile.feature]??palette[tile.terrain]??0x8e895b)};
    cells.set(index(q,r),cell);byId.set(tile.id,cell);
  }
  const center=byId.get(site.tile),base=center.hill?12:0,sea=-5-base;
  const sand=new T.Color(0xd2b885),snow=new T.Color(0xe3e2d8);
  const rivers=riverSystem();
  function sample(x,z,color,fetch){
    const r=z/(radius*1.5),q=x/step-r*.5;
    const i=Math.round(q),j=Math.round(r),dist=Math.sqrt(x*x+z*z);
    const noise=at(x*.019,z*.019)-.5,detail=at(x*.068,z*.068)-.5;
    let sum=0,height=0,red=0,green=0,blue=0,open=0,wet=0;
    for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++){
      const cell=cells.get(index(u,v));
      if(!cell)continue;
      const dx=x-cell.x,dz=z-cell.z,d=Math.sqrt(dx*dx+dz*dz);
      if(d>=step)continue;
      const w=(1-smooth(10,step,d))**2;
      let h=cell.hill?12:0;
      if(cell.terrain==='mountain'){
        const ridge=Math.abs(Math.sin(Math.atan2(dx,dz)*3+noise*1.37+cell.id));
        const mass=Math.max(0,1-d/101);
        h=9+mass*(63+noise*62+detail*18+ridge*19)+mass**2*14;
      }
      if(cell.water){
        open+=cell.swell*w;wet+=w;
        h=-12.3-cell.swell*(cell.terrain==='ocean'?10:4.8)+noise*11+detail*6;
        h-=Math.max(0,h+9)*(1-smooth(14,38,d));
      }
      height+=w*h;red+=w*cell.color.r;green+=w*cell.color.g;blue+=w*cell.color.b;sum+=w;
    }
    if(fetch)fetch.push(wet>.00001?open/wet:0);
    const fraction=sum?wet/sum:0;
    const shore=fraction*(1-fraction)*4;
    const irregular=shore*(at(x*.039,z*.039)-.5)*6.5;
    const y=((sum?height/sum:0)-base+noise*2.3+detail*.9+irregular)*smooth(54,89,dist)-.02;
    if(color){
      if(sum)color.setRGB(red/sum,green/sum,blue/sum);else color.setHex(0x817d68);
      if(y<sea+3)color.lerp(sand,.86*(1-smooth(sea,sea+3,y)));
      if(y>42)color.lerp(snow,smooth(42,77,y+noise*27));
    }
    return y;
  }
  const ribbons=[],trees=[],stands={forest:[],jungle:[]},jobs=[],loaded=new Map(),stats={tile:site.tile,roads:0,rivers:0,models:[],units:[]};
  waterBodies([...cells.values()],stats);
  let closed=false;
  function strip(a,b,width,rgb,lift){
    const side=V(b.z-a.z,0,a.x-b.x).normalize(),steps=32;
    const points=[],indices=[],cols=[],c=new T.Color(rgb);
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=a.clone().lerp(b,t);
      for(const s of [-1,1]){
        const x=p.x+s*side.x*width,z=p.z+s*side.z*width;
        const h=sample(x,z);
        points.push(x,Math.max(sea,h)+lift,z);cols.push(c.r,c.g,c.b);
      }
      const n=i*2;
      if(i)indices.push(n-2,n-1,n,n-1,n+1,n);
    }
    ribbons.push({points,indices,cols});
  }
  function request(cell,key,x,z,size,unit=false){
    const figure=Object.hasOwn(figures,key);
    const path=unit?'/assets/'+(figure?'figures':'companies')+'/field/'+key+'.glb':models.get(key);
    const special=!unit&&['fort','depot','barracks','missilesilo'].includes(key)&&!path;
    if(!path&&!special)return;
    if(unit&&!figure&&![companies,visitors,passages].some(group=>Object.hasOwn(group,key)))return;
    const place=mesh=>{
      const box=new T.Box3().setFromObject(mesh),extent=box.getSize(V()),mid=box.getCenter(V());
      const k=size/Math.max(extent.x,extent.z,extent.y*(unit?1:.71),.1);
      const root=new T.Group();root.add(mesh);root.scale.setScalar(k);
      root.position.set(x-mid.x*k,Math.max(sea,sample(x,z))-box.min.y*k,z-mid.z*k);
      mesh.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});
      if(closed){
        mesh.traverse(o=>{o.geometry?.dispose();o.material?.map?.image?.close?.();o.material?.map?.dispose();o.material?.dispose();o.skeleton?.dispose();});
        return;
      }
      root.name=(unit?'unit:':'site:')+key+':'+cell.id;
      scene.add(root);stats[unit?'units':'models'].push([cell.id,key]);
    };
    if(special){
      const shape=key==='fort'?fortificationModel(fortStyle({style:cell.fortStyle},{}),true):
        key==='depot'?depotModel(true,cell.pillaged):militaryDistrict(key,true);
      place(new T.Mesh(shape.geometry,shape.material));
    }else if(unit){
      jobs.push(new GLTFLoader().loadAsync(path).then(({scene,animations})=>{
        const idle=animations.find(clip=>/idle/i.test(clip.name));
        if(idle){const mixer=new T.AnimationMixer(scene);mixer.clipAction(idle).play();mixer.update(.1);}
        place(scene);
      }));
    }else{
      if(!loaded.has(path))loaded.set(path,loadMiniature(path));
      jobs.push(loaded.get(path).then(mesh=>place(mesh.clone())));
    }
  }
  for(const t of [...cells.values()].sort((a,b)=>a.d-b.d)){
    const {x,z,q,r}=t;
    if(t.d>6)continue;
    for(let j=0;j<6;j++){
      const [dq,dr]=DIRECTIONS[j],n=cells.get(index(q+dq,r+dr));
      if(n&&n.id<t.id)continue;
      if(!t.water&&!n?.water&&(t.riverEdges.includes(j)||n?.riverEdges.includes((j+3)%6))){
        const corner=i=>V(x+radius*Math.cos(i),0,z+radius*Math.sin(i)),angle=-j*tau/6;
        const a=corner(angle-tau/12),b=corner(angle+tau/12);
        const outlet=dir=>{
          const [u,v]=DIRECTIONS[dir],bank=cells.get(index(q+u,r+v));
          return bank?.water?bank:null;
        };
        rivers.reach(a,b,outlet((j+1)%6),outlet((j+5)%6));stats.rivers++;
      }
      if(n&&(t.road||t.city)&&(n.road||n.city)){
        const a=V(x,0,z),b=V(n.x,0,n.z);
        if(!t.d)a.lerp(b,.25);
        if(!n.d)b.lerp(a,.25);
        strip(a,b,3.85,0x968773,1);strip(a,b,2.78,0x414341,1.18);
        strip(a,b,.18,t.road===2?0x918e87:0xd7c891,1.25);stats.roads++;
      }
    }
    if(!t.d)continue;
    const model=t.city?'city-'+cityEraStyle(t.city.era):t.naturalWonder||t.model;
    if(model&&t.d<=4)request(t,models.has(model)?model:t.district||model,x,z,t.city?83:t.district?67:56);
    if(!t.water&&!model&&['forest','jungle','marsh'].includes(t.feature)){
      const marsh=t.feature==='marsh';
      for(let i=0;i<52;i++){
        const angle=next()*tau,d=55*Math.sqrt(next());
        if(t.road&&Math.abs(Math.sin(3*angle)*d)<14)continue;
        const a=x+Math.cos(angle)*d,b=z+Math.sin(angle)*d,h=(marsh?1.7:8)*(.52+next());
        if(!marsh&&t.d<=3)stands[t.feature].push([a,sample(a,b),b,h*1.9,angle]);
        else trees.push([a,sample(a,b)+h*.32,b,h,t.feature==='forest'?0x355023:0x456429]);
      }
    }
  }
  for(const [species,group]of Object.entries(stands))if(group.length){
    jobs.push(loadMiniature(models.get(species)).then(({geometry,material})=>{
      if(closed){geometry.dispose();material.map.image.close();material.map.dispose();material.dispose();return;}
      const bounds=geometry.boundingBox,center=bounds.getCenter(V()),size=bounds.getSize(V());
      geometry.translate(-center.x,-bounds.min.y,-center.z);
      const grove=new T.InstancedMesh(geometry,material,group.length);
      group.forEach(([x,y,z,h,a],i)=>{
        const scale=h/size.y;
        grove.setMatrixAt(i,new T.Matrix4().makeRotationY(a).scale(V(scale,scale,scale)).setPosition(x,y-.62,z));
        grove.setColorAt(i,new T.Color().setScalar(.58+.23*Math.cos(i*1.74)));
      });
      grove.castShadow=true;grove.receiveShadow=true;scene.add(grove);
      stats[species]=group.length;
    }));
  }
  const counts=new Map();
  for(const u of site.units){
    const cell=byId.get(u.tile);
    if(!cell||cell.d>4)continue;
    const count=counts.get(u.tile)||0;counts.set(u.tile,count+1);
    const angle=.73+count*2.38,offset=!cell.d?51:cell.city||cell.model?39:count?22:0;
    request(cell,u.transport?'passage-'+u.transport:u.type,cell.x+offset*Math.sin(angle),cell.z+offset*Math.cos(angle),19,true);
  }
  if(trees.length){
    const wood=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({flatShading:true}),trees.length);
    trees.forEach(([x,y,z,h,c],i)=>{
      wood.setMatrixAt(i,new T.Matrix4().makeScale(h*.46,h*.8,h*.46).setPosition(x,y,z));
      wood.setColorAt(i,new T.Color(c).multiplyScalar(.56+next()*.92));
    });
    wood.receiveShadow=true;wood.castShadow=true;scene.add(wood);
  }
  if(ribbons.length){
    const points=[],indices=[],cols=[];
    for(const strip of ribbons){
      const offset=points.length/3;
      points.push(...strip.points);cols.push(...strip.cols);indices.push(...strip.indices.map(i=>i+offset));
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setAttribute('color',new T.Float32BufferAttribute(cols,3));
    geo.setIndex(indices);geo.computeVertexNormals();
    const roads=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}));
    roads.receiveShadow=true;scene.add(roads);
  }
  const waters=rivers.draw(scene,sample,sea,field,cells.values(),stats);
  return {sample,sea,stats,waters,update(t){waters.time.value=t;},ready:Promise.allSettled(jobs).then(results=>{
    for(const r of results)if(r.status==='rejected')console.warn('Launch model unavailable',r.reason);
  }),close(){closed=true;waters.close();}};
}
