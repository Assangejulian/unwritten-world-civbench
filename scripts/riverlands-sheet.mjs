// Contact sheets use the shipping GLBs and browser loader, not a DCC render.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import runtime from './browser-runtime.cjs';

const root=path.resolve(import.meta.dirname,'..'),dir=process.env.RIVERLANDS_REVIEW||path.join(root,'web/assets/map-3d');
const out=path.join(root,process.env.HCX_CHECK_OUTPUT||'output/playwright/riverlands');
const files=(await readdir(dir)).filter(n=>/^\d{3}-.+\.glb$/.test(n)&&!n.startsWith('016-')).sort();
const report=[],seen=new Set();
const animationTags={
  '024':[8,22],'026':[18,19,20],'044':[23],
  '036':[1,24],'037':[2],'038':[3],'042':[4],'043':[10,11,12],'045':[3],'047':[1],
  '048':[3],'049':[3],'054':[3],'116':[5,6,7],
  '080':[8],'081':[8,22],'096':[22],'099':[21],'100':[18,19,20],'101':[13],
  '109':[18,19,20],'110':[18,19,20],'111':[18,19,20],
  '119':[14,...Array.from({length:12},(_,i)=>30+i)],'210':[18,19,20],
  '229':[8,9],'234':[8,9],'242':[8,9],'243':[8,9],'244':[8,9],'249':[8,9],
  '267':[17],'272':[1],'273':[1,24],'274':[1,24],'279':[17],'280':[16],
  // Each upgraded water park retains the wheel and its twelve independent gondolas.
  ...Object.fromEntries([286,287,288].map(id=>[id,[14,...Array.from({length:12},(_,j)=>30+j)]]))
};
await mkdir(out,{recursive:true});
for(const file of files){
  const b=await readFile(path.join(dir,file));
  assert.equal(b.toString('ascii',0,4),'glTF');
  const size=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+size)),primitive=g.meshes[0].primitives[0];
  const v=g.bufferViews[g.accessors[primitive.attributes.POSITION].bufferView],start=28+size+(v.byteOffset||0);
  const hash=createHash('sha256').update(b.subarray(start,start+v.byteLength)).digest('hex');
  assert(!seen.has(hash),'Duplicate vertex positions: '+file);
  seen.add(hash);
  assert.equal(g.materials.length,1);
  assert.equal(g.meshes.length,1);
  assert.equal(g.meshes[0].primitives.length,1);
  const finish=g.accessors[primitive.attributes._FINISH];
  if(['209','211','226'].includes(file.slice(0,3)))assert(finish,file);
  if(finish){
    assert.equal(finish.type,'SCALAR');
    assert.equal(finish.componentType,5126);
    assert.equal(finish.count,g.accessors[primitive.attributes.POSITION].count,file);
    const view=g.bufferViews[finish.bufferView],offset=28+size+(view.byteOffset||0)+(finish.byteOffset||0);
    const surfaces=new Set();
    for(let i=0;i<finish.count;i++)surfaces.add(b.readFloatLE(offset+i*(view.byteStride||4)));
    assert(surfaces.size>1&&[...surfaces].every(i=>Number.isInteger(i)&&i>=0&&i<=4),file);
    if(file.startsWith('211'))assert(surfaces.has(3)&&surfaces.has(4),'gilded torch and patinated copper');
  }
  const lights=g.accessors[primitive.attributes._LAMP];
  if(lights){
    assert.equal(lights.type,'SCALAR');
    assert.equal(lights.componentType,5126);
    assert.equal(lights.count,g.accessors[primitive.attributes.POSITION].count,file);
    const view=g.bufferViews[lights.bufferView],offset=28+size+(view.byteOffset||0)+(lights.byteOffset||0);
    let lit=0;
    for(let i=0;i<lights.count;i++){
      const strength=b.readFloatLE(offset+i*(view.byteStride||4));
      assert(strength>=0&&strength<=3,file);
      if(strength>0)lit++;
    }
    assert(lit>0&&lit<lights.count,file);
  }
  // A second UV set is not decorative: a stray value makes part of a
  // building move with the grain, or spin around a wind turbine hub.
  const tags=animationTags[file.slice(0,3)];
  const motion=g.accessors[primitive.attributes.TEXCOORD_1];
  assert.equal(!!motion,!!tags,file);
  if(motion){
    const view=g.bufferViews[motion.bufferView];
    assert.equal(motion.type,'VEC2');
    assert.equal(motion.componentType,5126);
    const values=new Set(),offset=28+size+(view.byteOffset||0)+(motion.byteOffset||0);
    for(let i=0;i<motion.count;i++)values.add(b.readFloatLE(offset+i*(view.byteStride||8)));
    const rigid=['267','279','280'].includes(file.slice(0,3));
    assert.deepEqual(values,new Set(rigid?tags:[0,...tags]),file);
  }
  report.push({file,bytes:b.length,triangles:g.accessors[primitive.indices].count/3});
}
if(!process.argv.includes('--draft')){
  const {INVENTORY,RIVERLANDS}=await import('../web/riverlands-catalog.js');
  assert.equal(RIVERLANDS.length,224);
  assert.equal(new Set(INVENTORY.map(e=>e.key)).size,INVENTORY.length);
  assert.deepEqual(files,INVENTORY.map(e=>`${e.id}-${e.key}.glb`));
}
const browser=await runtime.load('playwright').chromium.launch({executablePath:runtime.chromiumExecutable(),args:['--use-angle=swiftshader']});
try{
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',route=>{
    const name=new URL(route.request().url()).pathname;
    if(name.startsWith('/assets/map-3d/'))return route.fulfill({path:path.join(dir,path.basename(name))});
    if(name==='/')return route.fulfill({contentType:'text/html',body:'<body></body>',
      headers:{'Content-Security-Policy':"default-src 'self'"}});
    return route.fulfill({path:path.join(root,'web',name)});
  });
  await page.goto('http://localhost/');
  await page.evaluate(async()=>{
    const T=await import('/vendor/three/three.module.js'),{loadMiniature}=await import('/miniature-loader.js');
    const gpu=new T.WebGLRenderer({antialias:true,alpha:true}),scene=new T.Scene();
    gpu.setSize(320,232);gpu.toneMapping=T.ACESFilmicToneMapping;
    const camera=new T.OrthographicCamera(-24,24,17.4,-17.4,.1,190);
    const light=new T.DirectionalLight(0xffe5ae,3.1),rim=new T.DirectionalLight(0xffdf9e,2.5);
    light.position.set(-33,50,21);rim.position.set(11,30,-37);
    scene.add(light,rim,new T.HemisphereLight(0xedf4ff,0x95816d,1.58));
    window.sheet=async names=>{
      const paper=document.createElement('canvas'),c=paper.getContext('2d');
      paper.width=1600;paper.height=1040;
      c.fillStyle='#142729';c.fillRect(0,0,paper.width,paper.height);
      for(const [i,name] of names.entries()){
        const mesh=await loadMiniature('/assets/map-3d/'+name);
        const bounds=mesh.geometry.boundingBox,sz=bounds.getSize(new T.Vector3());
        if(!Number.isFinite(sz.length())||Math.min(sz.x,sz.y,sz.z)<=0||
          Math.max(sz.x,sz.z)>54||bounds.max.y>36||bounds.min.y>1)throw Error('Out of bounds: '+name);
        const scale=Math.min(42/sz.x,30/(.8*bounds.max.y+.61*sz.z),1.64);
        mesh.scale.setScalar(scale);
        const h=bounds.max.y*.41*scale;
        camera.position.set(0,h+60,80);camera.lookAt(0,h,0);
        const x=i%5*320,y=Math.floor(i/5)*260;
        scene.add(mesh);gpu.render(scene,camera);
        c.drawImage(gpu.domElement,x,y);
        c.font='18px Georgia';c.fillStyle='#efd298';c.textAlign='center';c.fillText(name.slice(0,-4),x+160,y+249);
        scene.remove(mesh);mesh.geometry.dispose();mesh.material.map.image.close();mesh.material.map.dispose();mesh.material.dispose();
      }
      return paper.toDataURL('image/png').split(',')[1];
    };
  });
  for(let i=0;i<files.length;i+=20){
    const pixels=await page.evaluate(batch=>window.sheet(batch),files.slice(i,i+20));
    await writeFile(path.join(out,`sheet-${i/20+1}.png`),Buffer.from(pixels,'base64'));
  }
  assert.deepEqual(errors,[]);
  await writeFile(path.join(out,'inventory.json'),JSON.stringify(report,null,2)+'\n');
  console.log('PASS',report.length,'unique meshes,',report.reduce((n,e)=>n+e.bytes,0),'bytes;',report.sort((a,b)=>b.triangles-a.triangles).slice(0,3));
}finally{await browser.close();}
