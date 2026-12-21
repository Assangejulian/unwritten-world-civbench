// Refit a triangle hierarchy to each skinned pose in map units.
// The numerical test is two-sided edge vs triangle. Coplanar and touching
// surfaces require visual review; separate straps use the game's ray test.
import fs from 'node:fs';
import path from 'node:path';
import {GLTFLoader} from '../../../../web/vendor/three/addons/loaders/GLTFLoader.js';
const folder=path.resolve(process.env.RIDER_OUTPUT||'output/figures-r53/stage14/riders','poses');
const ids=process.argv.slice(2);
if(!ids.length)ids.push(...fs.readdirSync(folder).filter(s=>s.endsWith('-gallery.json')).map(s=>s.split('-')[0]));
const loader=new GLTFLoader();
function group(b){
  if(b.startsWith('digit'))return 'hand'+b.at(-1);
  if(/^(lid|brow|pupil|jaw)/.test(b))return 'head';
  if(/^(orbit|poll)/.test(b))return 'bridle';
  if(/^(pennon|tassel)/.test(b))return 'standard';
  if(/^(bit|rein|drape|root|tail)/.test(b))return '';
  if(/^(fore|hind)/.test(b))return 'limbs';
  return b;
}
function test(a,b){
  if(a>b)return test(b,a);
  if(a==='held'||b==='held')return !['handL','handR','standard'].includes(a==='held'?b:a);
  if(a==='standard'||b==='standard')return ['head','chest','bridle','mount'].includes(a==='standard'?b:a);
  const tack=/^(bridle|mount|limbs)/,rider=/^(hand|elbow|foot|arm|shin|head|chest)/;
  if(tack.test(a)||tack.test(b))return rider.test(a)||rider.test(b);
  if(b==='head')return /^(arm|elbow|hand|foot)/.test(a);
  if(a==='chest')return /^(hand|elbow|foot)/.test(b);
  if(/^(hand|elbow)/.test(a))return /^(hand|elbow|pelvis|thigh|shin|foot)/.test(b)&&b.at(-1)!==a.at(-1);
  return false;
}
function tree(inds,a,b){
  const n={x:0,y:0,z:0,X:0,Y:0,Z:0,a,b,inds,left:null,right:null};
  if(b-a>12){
    const mid=a+Math.floor((b-a)/6)*3;
    n.left=tree(inds,a,mid);n.right=tree(inds,mid,b);
  }
  return n;
}
function fit(n,p){
  const l=n.left,r=n.right;
  if(l){
    fit(l,p);fit(r,p);
    n.x=Math.min(l.x,r.x);n.y=Math.min(l.y,r.y);n.z=Math.min(l.z,r.z);
    n.X=Math.max(l.X,r.X);n.Y=Math.max(l.Y,r.Y);n.Z=Math.max(l.Z,r.Z);
  }else{
    let x=1e3,y=1e3,z=1e3,X=-1e3,Y=-1e3,Z=-1e3;
    for(let k=n.a;k<n.b;k++){
      const i=n.inds[k];
      x=Math.min(x,p[i]);y=Math.min(y,p[i+1]);z=Math.min(z,p[i+2]);
      X=Math.max(X,p[i]);Y=Math.max(Y,p[i+1]);Z=Math.max(Z,p[i+2]);
    }
    n.x=x;n.y=y;n.z=z;n.X=X;n.Y=Y;n.Z=Z;
  }
}
function hit(p,i,j,a,b,c){
  const x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2];
  const ax=p[b]-p[a],ay=p[b+1]-p[a+1],az=p[b+2]-p[a+2];
  const bx=p[c]-p[a],by=p[c+1]-p[a+1],bz=p[c+2]-p[a+2];
  const px=y*bz-z*by,py=z*bx-x*bz,pz=x*by-y*bx;
  const d=ax*px+ay*py+az*pz;
  if(Math.abs(d)<1e-11)return false;
  const sx=p[i]-p[a],sy=p[i+1]-p[a+1],sz=p[i+2]-p[a+2];
  const u=(sx*px+sy*py+sz*pz)/d;
  if(u<0||u>1)return false;
  const qx=sy*az-sz*ay,qy=sz*ax-sx*az,qz=sx*ay-sy*ax;
  const v=(x*qx+y*qy+z*qz)/d;
  if(v<0||u+v>1)return false;
  const t=(bx*qx+by*qy+bz*qz)/d;
  return t>1e-6&&t<.999999;
}
function intersect(a,b,p,res){
  if(a.x>b.X||b.x>a.X||a.y>b.Y||b.y>a.Y||a.z>b.Z||b.z>a.Z)return;
  if(a.left&&(!b.left||a.b-a.a>=b.b-b.a)){
    intersect(a.left,b,p,res);intersect(a.right,b,p,res);
  }else if(b.left){
    intersect(a,b.left,p,res);intersect(a,b.right,p,res);
  }else{
    for(let i=a.a;i<a.b;i+=3)for(let j=b.a;j<b.b;j+=3){
      const A=a.inds[i],B=a.inds[i+1],C=a.inds[i+2],D=b.inds[j],E=b.inds[j+1],F=b.inds[j+2];
      if(hit(p,A,B,D,E,F)||hit(p,B,C,D,E,F)||hit(p,C,A,D,E,F)||
         hit(p,D,E,A,B,C)||hit(p,E,F,A,B,C)||hit(p,F,D,A,B,C)){
        res[0]++;res[1]=A;res[2]=D;
      }
    }
  }
}
function skin(p,src,j,w,M){
  for(let n=0,i=0;n<p.length;n+=3,i+=4){
    const x=src[n],y=src[n+1],z=src[n+2];
    let tx=0,ty=0,tz=0;
    for(let k=i;k<i+2;k++){
      if(!w[k])continue;
      const b=j[k]*16,r=w[k]/255;
      tx+=(x*M[b]+y*M[b+4]+z*M[b+8]+M[b+12])*r;
      ty+=(x*M[b+1]+y*M[b+5]+z*M[b+9]+M[b+13])*r;
      tz+=(x*M[b+2]+y*M[b+6]+z*M[b+10]+M[b+14])*r;
    }
    p[n]=tx;p[n+1]=ty;p[n+2]=tz;
  }
}
for(const id of ids)for(const tier of ['field','gallery']){
  const base=path.join(folder,id+'-'+tier);
  const {source,names,labels}=JSON.parse(fs.readFileSync(base+'.json'));
  const buf=fs.readFileSync(source);
  const {scene}=await loader.parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength),'');
  const geo=scene.children[0].geometry;
  const {position,skinIndex,skinWeight}=geo.attributes;
  const ix=geo.index.array,own=names.map(group),map={};
  for(let k=0;k<ix.length;k+=3){
    const name=own[skinIndex.array[4*ix[k]]];
    if(name)(map[name]??=[]).push(3*ix[k],3*ix[k+1],3*ix[k+2]);
  }
  const nodes=Object.entries(map).map(([name,indices])=>[name,tree(indices,0,indices.length)]);
  const pairs=[];
  for(const [a,t] of nodes)for(const [b,u] of nodes)if(a<b&&test(a,b))pairs.push([a+'~'+b,t,u]);
  const mat=fs.readFileSync(base+'.mat');
  const poses=new Float32Array(mat.buffer,mat.byteOffset,mat.length/4);
  const p=new Float32Array(position.array.length);
  const result={id,tier,pairs:pairs.length,frames:labels.length,floor:99,contacts:{}};
  for(const [index,label] of labels.entries()){
    const m=poses.subarray(index*names.length*16);
    skin(p,position.array,skinIndex.array,skinWeight.array,m);
    for(let i=1;i<p.length;i+=3)if(p[i]<result.floor){result.floor=p[i];result.low=[label,names[skinIndex.array[(i-1)/3*4]]];}
    for(const [,n] of nodes)fit(n,p);
    for(const [key,a,b] of pairs){
      const res=[0,0,0];
      intersect(a,b,p,res);
      if(res[0]){
        const count=result.contacts[key]??={frames:0,peak:0};
        count.frames++;
        if(res[0]>count.peak){
          count.peak=res[0];count.at=label;
          count.bind=res.slice(1).map(i=>Array.from(position.array.slice(i,i+3)).map(x=>+x.toFixed(3)));
          count.posed=res.slice(1).map(i=>Array.from(p.slice(i,i+3)).map(x=>+x.toFixed(3)));
        }
      }
    }
  }
  fs.writeFileSync(base+'.intersections',JSON.stringify(result,null,2));
  console.log(id,tier,result.floor.toFixed(4),Object.entries(result.contacts).map(([k,v])=>k+':'+v.frames+'/'+v.peak).join(' '));
  geo.dispose();
}
