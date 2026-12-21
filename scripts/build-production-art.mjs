// Offline contact sheet for the small city production ring. It has no runtime 3D dependency.
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import assert from 'node:assert/strict';
import runtime from './browser-runtime.cjs';
import {PRODUCTION,UNITS} from '../src/rules.mjs';
import {INVENTORY} from '../web/riverlands-catalog.js';
const web=resolve(import.meta.dirname,'../web');
const files=Object.fromEntries(INVENTORY.map(({id,key})=>[key,'/assets/map-3d/'+id+'-'+key+'.glb']));
const keys=Object.keys(PRODUCTION).sort(),units=Object.keys(UNITS);
const browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
  args:process.env.HCX_CHECK_GPU?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const origin='http://kiln.test';
try{
  const page=await browser.newPage();
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,230));});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url()),file=resolve(web,'.'+url.pathname);
    if(url.origin!==origin)return route.abort();
    if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'});
    return file.startsWith(web+sep)?route.fulfill({path:file}):route.abort();
  });
  await page.goto(origin);
  const {data,checks}=await page.evaluate(async({keys,files,units})=>{
    const T=await import('/vendor/three/three.module.js');
    const {loadMiniature}=await import('/miniature-loader.js');
    const {militaryDistrict}=await import('/fortification-models.js');
    const craft=await import('/spacecraft.js');
    const rr=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
    rr.setSize(372,372);
    const scene=new T.Scene(),v=(...a)=>new T.Vector3(...a);
    scene.add(new T.HemisphereLight(0xfff6de,0xc2d2df,1.83));
    for(const [tint,power,x,y,z] of [[0xffdfad,2.81,-40,53,47],[0xa0deff,1.1,23,18,39],[0xffefcc,2,19,52,-35]]){
      const lamp=new T.DirectionalLight(tint,power);lamp.position.set(x,y,z);scene.add(lamp);
    }
    const cell=96,columns=18,checks=[];
    const atlas=Object.assign(document.createElement('canvas'),{width:cell*columns,height:cell*Math.ceil(keys.length/columns)});
    const ctx=atlas.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingQuality='high';
    function special(key){
      if(['barracks','missilesilo'].includes(key)){
        const {geometry,material}=militaryDistrict(key,true);return new T.Mesh(geometry,material);
      }
      if(key==='moon')return craft.createLander(T);
      if(key==='mars_colony')return craft.createHabitat(T);
      if(key==='colony')return craft.createRover(T);
      if(key==='exoplanet')return craft.createProbe(T);
      const group=new T.Group(),blue=0x277899,amber=0xf6a52a,brass=0xe4832e,white=0xffedd0,dark=0x27344b;
      const mount=(geo,x,y,z,c)=>{
        const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:c,roughness:.63}));
        mesh.position.set(x,y,z);group.add(mesh);return mesh;
      };
      const box=(x,y,z,w,h,d,c)=>mount(new T.BoxGeometry(w,h,d),x,y,z,c);
      const rod=(x,y,z,r,h,c,n=12,t=r)=>mount(new T.CylinderGeometry(t,r,h,n),x,y,z,c);
      const ball=(x,y,z,r,c)=>mount(new T.SphereGeometry(r,20,12),x,y,z,c);
      if(key==='hangar'){
        box(0,.09,0,6.7,.18,5.7,0x596b71);
        box(0,1.28,0,5.6,2.56,4.4,0x8eacb5);
        for(const side of [-1,1]){
          const slab=box(side*1.49,3,0,3.26,.24,4.9,blue);
          slab.rotation.z=-side*.31;
          box(side*2.42,1.24,2.22,.59,2.43,.17,white);
          box(side*2.31,2.55,2.36,.37,.23,.19,amber);
        }
        box(0,1.19,2.23,4.24,2.37,.12,dark);
        for(let x=-2;x<=2;x++)box(x*.83,1.12,2.34,.76,2.13,.12,0x586675);
        box(0,.21,2.65,3.9,.1,.6,amber);
      }else if(key==='terminal'){
        box(0,.13,0,6.9,.26,4.2,0x596b71);
        for(const y of [.68,1.59]){
          box(0,y,0,6.4,.86,2.2,blue);box(0,y+.47,0,6.8,.17,2.68,white);
          for(let k=-3;k<=3;k++)box(k*.92,y,1.11,.095,.86,.11,brass);
        }
        for(const x of [-1.9,.42])box(x,.92,1.89,.65,.67,1.75,white);
        rod(2,2.1,-.1,.41,4,white);rod(2,4.1,-.1,.56,.66,blue,8,.93);
        rod(2,4.48,-.1,.99,.17,white,8);ball(2,4.75,-.1,.2,amber);
      }else if(['walls','medievalwalls','renaissancewalls','steelwalls','repair_outer_defenses'].includes(key)){
        const c=({walls:0xdbbb8e,medievalwalls:0x98a7af,renaissancewalls:0xb95638,steelwalls:0x517785})[key]||0xa98763;
        box(0,1,0,5,2,1.2,c);box(0,.7,.62,1.14,1.4,.17,dark);ball(0,1.4,.62,.57,dark);
        for(let i=-2;i<=2;i++)box(i,2,0,.52,.79,1.18,c);
        for(const s of [-1,1]){
          rod(2.04*s,1.51,0,1.03,3.05,c,8);rod(2.04*s,2.86,0,1.13,.34,white,8);
          box(2*s,1.9,.97,.23,.65,.15,dark);
          if(key==='medievalwalls')rod(2.04*s,3.62,0,1.18,1.2,0x345b89,8,.1);
          else for(let j=0;j<6;j++)box(2.04*s+Math.sin(j*1.047)*.79,3.18,Math.cos(j*1.047)*.79,.57,.47,.57,c);
        }
        if(key==='repair_outer_defenses'){
          box(.1,2.3,1.62,.44,4,.63,amber).rotation.z=-.52;box(1,3.8,1.62,2.3,.85,1.1,dark).rotation.z=-.52;
        }
      }else if(key==='sewer'){
        for(let i=-2;i<=2;i+=2)for(const [r,z,c] of [[1,0,0xb87446],[.8,1.49,white],[.63,1.56,dark]]){
          rod(i,0,z,r,z? .22:3,c).rotation.x=Math.PI/2;
        }
        box(0,1.08,0,6.2,.24,3,white);box(0,-1.03,1.58,6.2,.12,3,blue);
      }else if(key==='grove'||key==='carbonrecapture'){
        rod(0,0,0,3.1,.62,0x6a9133,8);
        for(const [x,z,h] of [[1,-1,3],[-1,-.4,2.4],[.1,1,1.7]]){
          rod(x,h*.48,z,.24,h,0x744529);rod(x,h,z,1.3,2.5,0x249857,10,.15);
        }
        if(key==='carbonrecapture'){rod(1.35,1.6,.58,.91,3.2,white,18,.63);rod(1.35,3.2,.58,.61,.15,dark);}
      }else if(key==='datacenter'||key==='cybercommand'||key==='mediahub'){
        for(const s of [-1,0,1]){
          const h=s===0?4:3;
          box(s*1.63,h/2,0,1.48,h,2.1,dark);box(s*1.63,h,0,1.56,.3,2.18,white);
          for(let j=.6;j<h-.2;j+=.56)box(s*1.63,j,1.07,1.19,.31,.12,key==='cybercommand'?amber:0x3ac4dd);
        }
        if(key==='mediahub'){rod(0,5,0,.17,2,white);ball(0,6,0,.41,0xd4351f);}
        if(key==='cybercommand'){box(0,1.3,1.46,2.13,1.76,.76,brass);mount(new T.TorusGeometry(.8,.2,8,22),0,2.1,1.4,white);}
      }else if(['satellite','orbital_laser','ground_laser'].includes(key)){
        rod(0,1,0,1.04,2.6,amber);
        for(const s of [-1,1]){box(2.55*s,1,0,3,.23,2.28,dark);for(let j=0;j<3;j++)box((1.55+j)*s,1.15,0,.82,.08,2,blue);}
        if(key==='satellite'){rod(0,2.54,0,.28,.88,white,20,1.47);rod(0,3.1,0,.15,1,brass);}
        else{rod(0,2.55,0,.53,1.12,white);rod(0,4.33,0,.19,3,0xf05025);if(key==='ground_laser')rod(0,-.8,0,2.34,.97,white,10,1.56);}
      }else if(['ivy','manhattan','research'].includes(key)){
        for(let j=0;j<3;j++){
          const orbit=mount(new T.TorusGeometry(2.1,.126,10,44),0,0,0,key==='research'?0x67c9fa:amber);
          orbit.rotation.order='ZXY';orbit.rotation.z=j*1.047;orbit.rotation.x=1.08;
        }
        ball(0,0,0,.76,key==='ivy'?0xe6341e:key==='research'?amber:0x407b93);
      }else if(key==='festival'||key==='prayer'){
        rod(0,0,0,2.25,.65,white,14);
        for(const x of [-1.2,0,1.2]){
          const h=x===0?3:1.7;
          rod(x,h/2,.1,.46,h,key==='festival'?0xd9372a:0xfdd764);
          ball(x,h+.4,0,.48,key==='festival'?amber:white);
        }
        if(key==='prayer')mount(new T.TorusGeometry(2.06,.19,8,26),0,2,-.65,amber);
      }else throw Error('Missing model: '+key);
      return group;
    }
    async function draw(key,x,y){
      if(units.includes(key)||key==='atomicbomb'||key==='hydrogenbomb'){
        const img=new Image();img.src=units.includes(key)?'/assets/unit-busts/'+key+'.webp':'/assets/air-warfare/'+key+'-medal.webp';
        await img.decode();ctx.drawImage(img,x,y,cell,cell);return;
      }
      const model=files[key]?await loadMiniature(files[key]):special(key);
      scene.add(model);model.updateMatrixWorld();
      const middle=new T.Box3().setFromObject(model,true).getCenter(v());
      const cam=new T.OrthographicCamera(-1,1,1,-1,.1,460);
      cam.position.copy(middle).addScaledVector(v(key==='exoplanet'?.88:-.32,.64,1),160);
      cam.lookAt(middle);cam.updateMatrixWorld();
      const area=new T.Box3(),p=v();
      model.traverse(o=>{
        if(!o.isMesh)return;
        const m=new T.Matrix4().multiplyMatrices(cam.matrixWorldInverse,o.matrixWorld),a=o.geometry.attributes.position;
        for(let i=0;i<a.count;i++)area.expandByPoint(p.fromBufferAttribute(a,i).applyMatrix4(m));
      });
      const sz=area.getSize(v()),mid=area.getCenter(v()),half=Math.max(sz.x,sz.y)*.483;
      Object.assign(cam,{left:mid.x-half,right:mid.x+half,top:mid.y+half,bottom:mid.y-half});cam.updateProjectionMatrix();
      rr.render(scene,cam);
      ctx.drawImage(rr.domElement,x,y,cell,cell);scene.remove(model);
      model.traverse(o=>{
        if(!o.isMesh)return;
        o.geometry.dispose();o.material.map?.image?.close?.();o.material.map?.dispose();o.material.dispose();
      });
    }
    for(const [i,key] of keys.entries()){
      const x=i%columns*cell,y=Math.floor(i/columns)*cell;
      await draw(key,x,y);
      const rgba=ctx.getImageData(x,y,cell,cell).data;
      let count=0;
      for(let j=3;j<rgba.length;j+=4)if(rgba[j]>160)count++;
      checks.push([key,count]);
      if(count<225)throw Error('Empty miniature: '+key+' '+count);
    }
    rr.dispose();rr.forceContextLoss();
    return {data:atlas.toDataURL('image/webp',.945).split(',')[1],checks};
  },{keys,files,units});
  assert.equal(checks.length,keys.length);
  const target=resolve(web,'assets/order-models');await mkdir(target,{recursive:true});
  await writeFile(resolve(target,'production.webp'),Buffer.from(data,'base64'));
  await writeFile(resolve(web,'production-slots.js'),'// Generated by scripts/build-production-art.mjs.\nexport const productionSlots='+JSON.stringify(keys)+'.reduce((map,key,index)=>map.set(key,index),new Map());\n');
  console.log('Baked',checks.length,'production models. Minimum coverage:',checks.sort((a,b)=>a[1]-b[1])[0]);
}finally{await browser.close();}
