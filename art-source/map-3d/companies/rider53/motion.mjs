// Exercise the shipped evaluator against an uninstalled two-level set.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {companies} from '../../../../web/company-catalog.js';
import {GLTFLoader} from '../../../../web/vendor/three/addons/loaders/GLTFLoader.js';
const d=path.resolve(process.env.RIDER_OUTPUT||'output/figures-r53/stage14/riders');
const cards=JSON.parse(await readFile(path.join(d,'roster.json'),'utf8'));
Object.assign(companies,cards);
const {castCompany,poseCompany}=await import('../../../../web/company-models.js');
const loader=new GLTFLoader(),actors=process.argv.slice(2);
if(!actors.length)actors.push(...Object.keys(cards));
const check=path.join(d,'poses');
await mkdir(check,{recursive:true});
for(const id of actors){
  for(const tier of ['field','gallery']){
    const source=path.join(d,tier,id+'.glb');
    const raw=await readFile(source);
    const {scene}=await loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
    const m=castCompany(id,scene.children[0]),j=m.joints;
    const names=m.skeleton.bones.map(b=>b.name);
    const base=path.join(check,id+'-'+tier);
    const matrices=[],labels=[];
    for(const [action,phases] of Object.entries({idle:[0,.5],move:[.13,.42,.76],attack:[.18,.39,.62],hurt:[.37],work:[.52],death:[.48,.89]})){
      for(const phase of phases){
        for(const sign of [1,-1]){
          m.scale.x=sign;
          poseCompany(m,action,phase);
          m.updateMatrixWorld(true);
          m.skeleton.update();
          labels.push([action,phase,sign]);
          matrices.push(Buffer.from(m.skeleton.boneMatrices.buffer.slice(0)));
        }
      }
    }
    await writeFile(base+'.json',JSON.stringify({names,labels,source}));
    await writeFile(base+'.mat',Buffer.concat(matrices));
    m.skeleton.dispose();m.material.dispose();m.geometry.dispose();
  }
}
if(!process.env.POSES_ONLY){
  process.env.COMPANY_OUTPUT=d;
  process.argv.splice(2,Infinity,...actors);
  // Map just the isolated gallery directory and the original relative imports.
  const href=pathToFileURL(path.resolve('web')+path.sep).href;
  const src=(await readFile('scripts/company-motion-check.mjs','utf8')).replaceAll('../web/',href)
     .replace("field?'field':''","field?'field':'gallery'");
  try{await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'))}
  catch(e){console.error(e.message);process.exitCode=1;}
}
