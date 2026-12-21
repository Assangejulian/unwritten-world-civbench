// Bake the live gallery skins into small transparent portraits. Nothing here runs during a match.
import fs from 'node:fs/promises';
import path from 'node:path';
import runtime from './browser-runtime.cjs';
import {UNITS} from '../src/rules.mjs';
import {visitors} from '../web/company-catalog.js';

const web=path.resolve(import.meta.dirname,'../web'),target=path.join(web,'assets/unit-busts');
const roster=[...Object.keys(UNITS),...Object.keys(visitors)];
const keys=process.argv.length>2?process.argv.slice(2):roster;
if(keys.some(k=>!roster.includes(k)))throw Error('Unknown unit');
await fs.mkdir(target,{recursive:true});
const browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
  args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--disable-background-networking']});
const origin='http://local.test';
let bytes=0;
try{
  // Recycle the scene and decoded model cache in batches to bound peak memory.
  for(let i=0;i<keys.length;i+=12){
    const page=await browser.newPage();
    page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,200));});
    await page.route('**/*',async route=>{
      const u=new URL(route.request().url());
      if(u.protocol==='blob:'||u.protocol==='data:')return route.continue();
      if(u.origin!==origin)return route.abort();
      if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'});
      const file=path.resolve(web,'.'+u.pathname);
      if(!file.startsWith(web+path.sep))return route.abort();
      await route.fulfill({path:file}).catch(async error=>{console.error(error.message);await route.abort();});
    });
    await page.goto(origin);
    await page.evaluate(async()=>{
      const T=await import('/vendor/three/three.module.js');
      const {loadCompany,castCompany,hasCompany}=await import('/company-models.js');
      const {civilianFigure}=await import('/civilian-motion.js');
      const {companies}=await import('/company-catalog.js');
      const rr=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
      rr.setSize(576,576);
      const dst=document.createElement('canvas');dst.width=dst.height=192;
      const ctx=dst.getContext('2d');ctx.imageSmoothingQuality='high';
      const scene=new T.Scene(),v=(...a)=>new T.Vector3(...a);
      const sun=(color,intensity,...xyz)=>{const l=new T.DirectionalLight(color,intensity);l.position.set(...xyz);scene.add(l);};
      scene.add(new T.HemisphereLight(0xfff4e5,0xb1a5a9,1.42));
      sun(0xffe1b7,2.3,-4,6,5);sun(0xb5dfff,1.1,4,1,3);sun(0xffdc9a,3,2,4,-3);
      window.bake=async key=>{
        const actor=hasCompany(key)?castCompany(key,await loadCompany(key,false,{solo:true})):civilianFigure(key);
        scene.add(actor);actor.updateMatrixWorld(true);
        const family=key==='galley'?'fleet':companies[key]?.family||'foot';
        const head=actor.joints?.head?.getWorldPosition(v());
        const bounds=new T.Box3().setFromObject(actor,true),size=bounds.getSize(v());
        const person=family==='foot'&&head&&key!=='giantdeathrobot';
        const naval=family==='fleet',air=family==='air';
        const yaw=({archer:-.19,zulu_impi:-.24,trader:-.34,great_admiral:-.97})[key]??(person?-.46:naval?-1.01:-.79);
        const tilt=person?.075:air?.49:naval?.29:.2;
        const ray=v(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt));
        const center=bounds.getCenter(v());
        let width=Math.max(size.y,Math.hypot(size.x*Math.cos(yaw),size.z*Math.sin(yaw)))*1.02;
        if(person){center.copy(head);center.y-=.93;width=key==='trader'?5.65:4.92;}
        if(['zulu_impi','warrior','visitor_general','praetorian_guard','pikeman','warriormonk','wuju_guard'].includes(key)){center.y+=.36;width=5.55;}
        if(['journalist','inquisitor','fieldmedic','infantry','naturalist','surgeon'].includes(key)){center.y+=.1;width=4.38;}
        if(naval)width*=.85;
        if(key==='great_admiral'){center.y+=2.15;width=10;}
        if(['artillery','catapult','balloon'].includes(key))width*=.86;
        if(family==='ride'&&head){center.copy(head);center.y-=2.25;center.z+=1.18;width=9.25;}
        const camera=new T.OrthographicCamera(-width/2,width/2,width/2,-width/2,.1,160);
        camera.position.copy(center).addScaledVector(ray,50);
        camera.lookAt(center);camera.updateMatrixWorld();
        rr.render(scene,camera);
        ctx.clearRect(0,0,192,192);ctx.drawImage(rr.domElement,0,0,192,192);
        scene.remove(actor);
        let opaque=0;
        const data=ctx.getImageData(0,0,192,192).data;
        for(let i=3;i<data.length;i+=4)if(data[i]>128)opaque++;
        return {webp:dst.toDataURL('image/webp',.93).split(',')[1],opaque,info:[family,head?.toArray(),size.toArray(),center.toArray(),width]};
      };
    });
    for(const k of keys.slice(i,i+12)){
      const {webp,opaque,info}=await page.evaluate(key=>window.bake(key),k);
      if(opaque<1000)throw Error('Empty render '+k+' '+opaque);
      const data=Buffer.from(webp,'base64');bytes+=data.length;
      await fs.writeFile(path.join(target,k+'.webp'),data);
      console.log(k,opaque,JSON.stringify(info,(_,v)=>typeof v==='number'?+v.toFixed(2):v));
    }
    await page.close();
  }
  console.log(keys.length,'portraits',bytes,'bytes');
}finally{await browser.close();}
