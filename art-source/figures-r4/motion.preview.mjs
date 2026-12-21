// Render a contact sheet with the game's skinned mesh and actual action sampler.
import runtime from '../../scripts/browser-runtime.cjs';
import fs from 'node:fs/promises';
import path from 'node:path';
const [source,output,...roles]=process.argv.slice(2);
const browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage();
  await page.route('**/*',route=>{
    const file=new URL(route.request().url()).pathname;
    if(file==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><canvas></canvas>'});
    if(file.endsWith('.glb'))return route.fulfill({contentType:'model/gltf-binary',path:path.join(source,file.slice('/assets/figures/'.length))});
    return route.fulfill({contentType:'text/javascript',path:path.join('web',file)});
  });
  await page.goto('http://motion.local/');
  const jpg=await page.evaluate(async({roles,side,detail,frames})=>{
    const T=await import('/vendor/three/three.module.js');
    const {loadCompany,castCompany,poseCompany}=await import('/company-models.js');
    const ctx=document.createElement('canvas').getContext('2d');
    const w=detail?310:160,h=detail?340:177;
    ctx.canvas.width=w*frames.length;ctx.canvas.height=h*roles.length;
    const render=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true});
    render.setSize(w,h);render.setClearColor(0xd7ded9);
    const s=new T.Scene(),cam=new T.OrthographicCamera(-8.5,8.5,9.4,-9.4,.1,200);
    const key=new T.DirectionalLight(0xffefce,2.8),fill=new T.DirectionalLight(0xc4d7ff,2.2);
    key.position.set(9,13,8);fill.position.set(-5,6,-10);
    s.add(new T.HemisphereLight(0xfff5ea,0xe4ccae,1.35),key,fill);
    for(const [row,desc] of roles.entries()){
      const [id,clip='attack',deg=side]=desc.split(':');
      const mesh=castCompany(id,await loadCompany(id));
      const a=deg*Math.PI/180;
      cam.position.set(45*Math.sin(a),14.35,45*Math.cos(a)+1.27);cam.lookAt(0,6.12,1.27);
      s.add(mesh);
      for(const [k,t] of frames.entries()){
        poseCompany(mesh,clip,t);render.render(s,cam);
        ctx.drawImage(render.domElement,k*w,row*h);
        ctx.fillStyle='#3c4d54';ctx.fillText(k?String(t):desc,3+k*w,row*h+12);
      }
      s.remove(mesh);
    }
    return ctx.canvas.toDataURL('image/jpeg',.91).split(',')[1];
  },{roles,side:55,detail:!!process.env.DETAIL,frames:(process.env.FRAMES||'0,.16,.32,.42,.5,.57,.68,.8,1').split(',').map(Number)});
  await fs.mkdir(path.dirname(output),{recursive:true});
  await fs.writeFile(output,Buffer.from(jpg,'base64'));
}finally{await browser.close();}
