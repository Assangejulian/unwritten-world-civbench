// Low-detail meshes for distant plots and for the short interval before
// a detailed building arrives. All parts share one instanced draw per kind.
import * as T from './vendor/three/three.module.js';
import {DEFAULT_LEADER_KEYS} from '/rules.mjs';
import {fortStyle,fortificationModel,depotModel} from './fortification-models.js';

function blocks(kind){
  const pos=[],colors=[];
  function band(x,z,y,w,d,h,color,taper=1,n=4){
    const c=new T.Color(color),lo=[],hi=[];
    for(let i=0;i<n;i++){
      const a=(i+.5)*Math.PI*2/n,b=n===4?.7071:.5;
      const dx=w*b*Math.cos(a),dz=d*b*Math.sin(a);
      lo.push([x+dx,y,z+dz]);hi.push([x+dx*taper,y+h,z+dz*taper]);
    }
    const triangle=(a,b,d)=>{pos.push(...a,...b,...d);for(let i=0;i<3;i++)colors.push(c.r,c.g,c.b);};
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      triangle(lo[i],hi[i],lo[j]);triangle(lo[j],hi[i],hi[j]);
      if(i>0&&i<n-1)triangle(hi[0],hi[j],hi[i]);
    }
  }
  function house(x,z,w,h,roof='#96452e'){
    band(x,z,0,w,w*.81,h,'#dec29a');
    band(x,z,h,w*1.18,w*.98,w*.35,roof,.19);
  }
  if(kind==='city'||kind==='town'){
    band(0,0,-.8,39,35,2,'#ad9063',.92,8);
    house(0,-4,13,kind==='city'?15:10,'#385c70');
    house(-10,3,8,8);house(9,5,8,6,'#8d4b34');
    if(kind!=='town'){
      for(const i of [-1,1]){
        band(i*15,0,0,2,26,5,'#ae9169');
        band(0,i*13,0,30,2,5,'#c5a679');
        for(const j of [-1,1])house(i*15,j*13,4.4,8,'#405367');
      }
    }
  }else if(kind==='farm'){
    for(let i=-2;i<=2;i++)band(0,i*5,0,30,3.9,1.6,i%2?'#b88d37':'#e5b857',.92);
    house(-8,-7,7,5);
  }else if(kind==='ore'||kind==='ruins'||kind==='peak'){
    const scale=kind==='peak'?2:1;
    for(const [x,z,y] of [[-7,1,6],[2,-3,9],[6,4,4]])band(x*scale,z*scale,0,13*scale,11*scale,y*scale,kind==='ore'?'#746d62':'#aa9475',.4,5);
  }else if(kind==='dam'){
    band(0,0,-1,28,5,8,'#8b8172');band(0,0,7,30,6,1.6,'#ddceb2');
  }else if(kind==='camp'){
    // Keep the outpost legible even while the detailed mesh is loading.
    band(0,0,-.7,29,25,1.7,'#8f6948',.96,10);
    for(let i=0;i<19;i++){
      const a=i*Math.PI/10+.31;
      if(Math.sin(a)>.92)continue;
      band(12.2*Math.cos(a),10.6*Math.sin(a),.4,2.6,2.7,3.5+i%3*.32,i%2?'#795038':'#5a3829',.72,5);
    }
    house(-3,-2,10,6,'#853632');
    band(-3,2.1,1,3,.6,3.8,'#412721');
    house(6,2,5.8,4.3,'#8a6247');
    band(3,-4,.5,1,1,14,'#492e23');
    band(6.3,-4,10,6.3,.5,4.4,'#b73528',1.1);
  }else if(kind==='construction'){
    band(0,0,-.8,25,19,1.8,'#ac9370');
    for(const x of [-10,0,10])for(const z of [-7,6])band(x,z,1,1.2,1.2,8,'#724c2e');
    for(const z of [-7,6])for(const y of [4,8])band(0,z,y,23,1.1,1,'#ab7643');
    for(const x of [-10,0,10])band(x,-.5,8,1,15,1,'#bc8c58');
    for(const x of [-6,5])band(x,0,1,7,7,3,'#a89a7b');
  }else if(kind==='grove'){
    for(const [x,z] of [[-7,1],[3,-4],[6,5]])band(x,z,0,9,9,8,'#728045',.5,5);
  }else{
    band(0,0,-.4,32,25,1.7,'#ad976f',.92);
    house(-6,-1,11,7,'#99502d');house(6,2,9,10,'#405b64');
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  return {geometry:g,material:new T.MeshLambertMaterial({vertexColors:true})};
}
export function distantPlot(land,t){
  const r=land.renderer;
  if(t.hidden||t.village||land.depths.has(t.id))return;
  const entry=land.structures.get(t.id);
  let kind;
  if(t.cityId!=null||t.cityState)kind=t.cityState||r.citiesById.get(t.cityId)?.walls?'city':'town';
  else if(t.depot){
    const near=t.visible!==false&&r.zoom>=1.35;
    const key=(near?'fort:':'distant:fort:')+(t.roadPillaged?'depot-damaged':'depot');
    if(!land.models.has(key))land.models.set(key,depotModel(near,!!t.roadPillaged));
    const p=r.position(t);
    return place(land,key,t.id,p.x,p.y,r.heightAt(t),t.visible===false?.82:1);
  }
  else if(t.fort){
    const style=fortStyle(t.fort,DEFAULT_LEADER_KEYS);
    const near=t.visible!==false&&r.zoom>=1.35;
    const key=(near?'fort:':'distant:fort:')+style;
    if(!land.models.has(key))land.models.set(key,fortificationModel(style,near));
    const p=r.position(t);
    return place(land,key,t.id,p.x,p.y,r.heightAt(t),t.visible===false?.76:1);
  }
  else if(t.ruin||t.pillaged||t.archaeology)kind='ruins';
  else if(t.camp)kind='camp';
  else if(t.construction)kind='construction';
  else if(t.naturalWonder)kind='peak';
  else if(entry||t.district||t.improvement)kind=t.improvement==='farm'?'farm':t.improvement==='mine'?'ore':'district';
  else if(r.showResources&&land.resources.has(t.id))kind=['iron','uranium','niter','coal','copper','stone'].includes(t.resource)?'ore':'grove';
  if(!kind)return;
  const p=r.position(t),h=r.heightAt(t);
  return simpleSite(land,kind,t.id,p.x,p.y,h,t.visible===false?.76:1);
}
export function simpleSite(land,kind,id,x,z,y,scale=1){
  const key='distant:'+kind;
  if(!land.models.has(key))land.models.set(key,blocks(kind));
  return place(land,key,id,x,z,y,scale);
}
function place(land,key,id,x,z,y,scale){
  if(!land.sites.has(key))land.sites.set(key,[]);
  const matrix=new T.Matrix4().makeScale(scale,scale,scale).setPosition(x+(land.renderer.renderOffset||0),y+.09,z);
  land.sites.get(key).push({id,matrix});
  return key;
}
