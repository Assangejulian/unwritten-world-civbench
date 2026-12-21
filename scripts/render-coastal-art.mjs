// Offline bake. Use the game meshes, with a separate isometric camera for painted map cells.
import fs from 'node:fs/promises';
import path from 'node:path';
import runtime from './browser-runtime.cjs';
import {INVENTORY} from '../web/riverlands-catalog.js';
import {IMPROVEMENTS} from '../src/rules.mjs';
const web=path.resolve(import.meta.dirname,'../web'),out=path.join(web,'assets/order-models');
const origin='http://studio.test',browser=await runtime.load('playwright').chromium.launch({headless:true,
  executablePath:runtime.chromiumExecutable(),args:['--use-angle=d3d11','--enable-gpu','--disable-background-networking']});
const parks=['waterpark','ferriswheel','aquarium','aquaticscenter'];
const roster=[...Object.keys(IMPROVEMENTS),'horse-ranch','sericulture',...parks,...INVENTORY.filter(e=>e.key.startsWith('city-')).map(e=>e.key),
  'buildRoad','repair','harvestResource','chop','removeImprovement','excavate','establishPark','concert','religiousHeal','theologicalDuel','buyLand','citizens','plantForest','clearMarsh'];
const keys=process.argv.length>2?process.argv.slice(2):roster;
if(keys.some(k=>!roster.includes(k)))throw Error('Unknown subject');
try{
  await fs.mkdir(out,{recursive:true});
  const page=await browser.newPage();
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200));});
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.protocol==='blob:'||u.protocol==='data:')return route.continue();
    if(u.origin!==origin)return route.abort();
    if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
    const file=path.resolve(web,'.'+u.pathname);
    return file.startsWith(web+path.sep)?route.fulfill({path:file}):route.abort();
  });
  await page.goto(origin);
  await page.evaluate(async({files,parks})=>{
    const T=await import('/vendor/three/three.module.js');
    const {loadMiniature}=await import('/miniature-loader.js');
    const rr=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
    rr.setSize(768,768);rr.shadowMap.enabled=true;rr.shadowMap.type=T.PCFSoftShadowMap;
    const surface=size=>{const el=document.createElement('canvas');el.width=el.height=size;return el.getContext('2d');};
    const scene=new T.Scene(),v=(...a)=>new T.Vector3(...a),atlas=surface(768);
    const sun=(color,intensity,...xyz)=>{const l=new T.DirectionalLight(color,intensity);l.position.set(...xyz);scene.add(l);return l;};
    scene.add(new T.HemisphereLight(0xfff8ee,0xd7c5bb,1.55));
    const keyLight=sun(0xffe2ba,2.52,-30,58,35);sun(0xc2e4ff,1.08,42,18,24);sun(0xffe5ac,2.2,32,42,-23);
    keyLight.castShadow=true;keyLight.shadow.mapSize.set(1024,1024);keyLight.shadow.bias=-.0004;
    const brass=0xfca62f,wood=0xa35420,white=0xffedbd,teal=0x1b9da2,leaf=0x6ba71d,red=0xe44024;
    const body=(geo,c,x,y,z,g,metal=.06)=>{
      const part=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,metalness:metal,roughness:.43,side:T.DoubleSide}));
      part.position.set(x,y,z);g.add(part);return part;
    };
    const block=(g,x,y,z,w,h,d,c)=>body(new T.BoxGeometry(w,h,d),c,x,y,z,g);
    const orb=(g,x,y,z,r,c)=>body(new T.SphereGeometry(r,24,14),c,x,y,z,g);
    const rod=(g,a,b,r,c,r2=r,n=16)=>{
      const u=v(...a),w=v(...b),mid=u.clone().lerp(w,.5);
      const o=body(new T.CylinderGeometry(r2,r,u.distanceTo(w),n),c,...mid.toArray(),g);
      o.quaternion.setFromUnitVectors(v(0,1,0),w.sub(u).normalize());return o;
    };
    const plate=(g,points,c,z=0,d=.27)=>{
      const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));shape.closePath();
      return body(new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:true,bevelThickness:.055,bevelSize:.05,bevelSegments:3}),c,0,0,z,g,.3);
    };
    const tile=(g,c)=>{rod(g,[0,-.6,0],[0,0,0],2.1,0xa46231,2.2,6);rod(g,[0,0,0],[0,.24,0],2.24,c,2.26,6);};
    const token=(g,x,y,z,r)=>{
      rod(g,[x,y,z-.15],[x,y,z+.14],r,brass,r,36);
      body(new T.TorusGeometry(.89*r,.105*r,10,36),white,x,y,z+.14,g,.46);
      block(g,x,y,z+.2,r*.75,r*.75,.16,0xffe488).rotation.z=.785;
    };
    function bespoke(key){
      const g=new T.Group();
      const haft=()=>{rod(g,[-1.4,-1.7,0],[.9,1.28,0],.235,wood,.155);rod(g,[-1.3,-1.57,0],[-.6,-.68,0],.245,brass);};
      if(key==='buyLand'){
        tile(g,leaf);token(g,.22,1.37,.52,1.37);
        for(const a of [-1,1])rod(g,[1.69*a,0,.78],[1.69*a,.83,.78],.115,white);
      }else if(key==='citizens'){
        for(const i of [-1,1,0]){
          const z=i===0?.66:-.4,c=i===0?teal:i<0?0xc74923:0xed9c23,y=i===0?.26:0;
          orb(g,i*1.23,.64+y,z,.62,white);
          rod(g,[i*1.23,-1.3+y,z],[i*1.23,-.14+y,z],1,c,.51,18);
          rod(g,[i*1.23,-.27+y,z],[i*1.23,-.12+y,z],.59,brass,.51);
        }
      }else if(key==='buildRoad'||key==='clearMarsh'||key==='plantForest'){
        tile(g,key==='clearMarsh'?0x4c9f97:leaf);
        if(key==='buildRoad'){
          for(let j=-2;j<=2;j++)for(let i=0;i<3;i++)block(g,(i-1)*.59,.3,j*.69,.555,.17,.65,j%2?0x8b7762:0xb1a08e);
          for(const i of [-1,1])for(const j of [-1,1])rod(g,[i*1.2,.22,j],[i*1.2,.95,j],.13,white);
        }else if(key==='plantForest'){
          for(const x of [-1.08,1,0]){
            const y=x===0?1:.72,z=x===0?.7:-.5;
            rod(g,[x,.2,z],[x,1.89*y,z],.19,wood);
            for(let j=0;j<3;j++)rod(g,[x,(.8+j*.73)*y,z],[x,(2.57+j*.73)*y,z],(1.23-.22*j)*y,[0x146033,0x298441,0x8bc331][j],.06,11);
          }
        }else{
          for(let j=-2;j<=2;j++){
            const x=j*.54,y=1.56+.47*Math.cos(2*j);rod(g,[x,.28,0],[x+.21,y,0],.076,leaf);rod(g,[x+.21,y,0],[x+.26,y+.74,0],.145,wood);
          }
          block(g,0,1.48,.71,3.9,.39,.34,red).rotation.z=.66;
        }
      }else if(key==='chop'||key==='repair'){
        haft();
        if(key==='chop')plate(g,[[-.62,1.72],[1.1,1.93],[1.9,.4],[.85,-.23],[.18,.79]],0xd9e6ed);
        else {
          block(g,.79,1.12,0,2.28,.88,.75,0xa8bfd4).rotation.z=-.68;
          block(g,1.67,.44,0,.48,1.07,1.02,white).rotation.z=-.68;
          block(g,-.06,1.84,0,.38,1,.9,brass).rotation.z=-.68;
        }
      }else if(key==='harvestResource'){
        const edge=[];
        for(let i=0;i<=28;i++){const t=-.87+i*.17;edge.push([1.62*Math.cos(t),.45+1.62*Math.sin(t)]);}
        for(let i=28;i>=0;i--){const t=-.87+i*.17,r=1.05+.55*(i/28)**2;edge.push([r*Math.cos(t),.45+r*Math.sin(t)]);}
        plate(g,edge,white);rod(g,[.86,-.61,.12],[1.63,-2.34,.12],.29,wood);rod(g,[.86,-.61,.12],[1.05,-1.05,.12],.33,brass);
      }else if(key==='removeImprovement'){
        block(g,0,0,0,2.45,2,2.2,white);
        for(const i of [-1,1])block(g,.77*i,1.36,0,1.98,.33,2.6,wood).rotation.z=-i*.62;
        block(g,0,.29,1.53,5,.47,.35,red).rotation.z=.72;
      }else if(key==='concert'){
        for(const i of [-1,1]){
          const j=i*.33;
          orb(g,i-.33,j-1,0,.69,brass).scale.set(1.23,.85,1);
          rod(g,[i+.26,j-1,0],[i+.26,j+1.93,0],.19,white);
        }
        block(g,.24,1.57,0,2.47,.72,.34,brass).rotation.z=.32;
      }else if(key==='religiousHeal'){
        plate(g,[[-.58,1.91],[.58,1.91],[.58,.58],[1.91,.58],[1.91,-.58],[.58,-.58],[.58,-1.91],[-.58,-1.91],[-.58,-.58],[-1.91,-.58],[-1.91,.58],[-.58,.58]],0x4dc482,0,.58);
        orb(g,0,0,.64,.49,white);
      }else if(key==='theologicalDuel'){
        for(const s of [-1,1]){
          block(g,s*1.04,0,0,2.15,3.1,.62,wood).rotation.y=s*.23;
          block(g,s*.98,0,.28,1.9,2.79,.52,white).rotation.y=s*.23;
          for(let j=-1;j<=1;j++)block(g,s*.92,j*.57,.58,1.28,.15,.15,0x96571c).rotation.y=s*.23;
        }
      }else throw Error(key);
      return g;
    }
    window.draw=async(name,cell=false)=>{
      const target=({establishPark:'nationalpark',excavate:'archaeology'})[name]||name;
      const model=files[target]?await loadMiniature(files[target]):bespoke(name);
      const city=name.startsWith('city-'),park=parks.includes(name);
      const tilt=cell?.644:city?.50:files[target]?.56:name==='buildRoad'?.82:['buyLand','plantForest','clearMarsh'].includes(name)?.41:.15;
      const yaw=cell||park?0:city?.14:files[target]?-.17:-.25;
      model.traverse(o=>o.castShadow=o.receiveShadow=true);
      scene.add(model);model.updateMatrixWorld();
      const box=new T.Box3().setFromObject(model,true),center=box.getCenter(v()),r=box.getSize(v()).length();
      const cam=new T.OrthographicCamera(-1,1,1,-1,.1,320);
      cam.position.copy(center).addScaledVector(v(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt)),100);
      cam.lookAt(center);cam.updateMatrixWorld();
      const projected=new T.Box3();
      model.traverse(o=>{
        if(!o.isMesh)return;
        const f=new T.Matrix4().multiplyMatrices(cam.matrixWorldInverse,o.matrixWorld);
        const a=o.geometry.getAttribute('position'),p=v();
        for(let i=0;i<a.count;i++)projected.expandByPoint(p.fromBufferAttribute(a,i).applyMatrix4(f));
      });
      const size=projected.getSize(v()),mid=projected.getCenter(v()),half=Math.max(size.x,size.y)*(cell?.528:city?.462:.513);
      Object.assign(cam,{left:mid.x-half,right:mid.x+half,top:mid.y+half,bottom:mid.y-half});cam.updateProjectionMatrix();
      Object.assign(keyLight.shadow.camera,{left:-r,right:r,top:r,bottom:-r,far:160});keyLight.shadow.camera.updateProjectionMatrix();
      rr.render(scene,cam);scene.remove(model);
      const context=surface(cell?384:192);context.imageSmoothingQuality='high';context.drawImage(rr.domElement,0,0,context.canvas.width,context.canvas.height);
      if(cell){
        const i=parks.indexOf(name);atlas.drawImage(context.canvas,i%2*384,Math.floor(i/2)*384);
        const anchor=1-v(0,0,0).project(cam).y;
        return [name,anchor/2,size.y/size.x];
      }
      return context.canvas.toDataURL('image/webp',.95).split(',')[1];
    };
    window.plate=()=>atlas.canvas.toDataURL('image/webp',.96).split(',')[1];
  },{files:Object.fromEntries(INVENTORY.map(({id,key})=>[key,'/assets/map-3d/'+id+'-'+key+'.glb'])),parks});
  for(const key of keys){
    const data=await page.evaluate(key=>window.draw(key),key);
    await fs.writeFile(path.join(out,key+'.webp'),Buffer.from(data,'base64'));
  }
  if(keys.some(k=>parks.includes(k))){
    for(const k of parks)console.log(await page.evaluate(k=>window.draw(k,true),k));
    await fs.writeFile(path.join(web,'assets/modernization/waterpark.webp'),Buffer.from(await page.evaluate(()=>window.plate()),'base64'));
  }
  console.log('Baked',keys.length,'miniatures');
}finally{await browser.close();}
