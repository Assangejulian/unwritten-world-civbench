// Read-only model review: no match server, save directory, driver or API.
import {createServer} from 'node:http';
import {readFile,realpath} from 'node:fs/promises';
import path from 'node:path';
import {sampleWorld} from './riverlands/sample.mjs';

const here=import.meta.dirname,root=path.resolve(here,'../..');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript',
  '.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.ttf':'font/ttf','.glb':'model/gltf-binary','.json':'application/json',
  '.svg':'image/svg+xml','.css':'text/css','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav'};
// Mirror the browser module allowlist in server.mjs. Never expose the rest of src.
const modules=new Set(['heritage-data','age-data','governor-data','rules','river-network','nations','congress',
  'victory-rules','leader-rework','unique-content','leader-badge','epoch-data','epoch-content','research-estimate'].map(name=>'/'+name+'.mjs'));
async function readBelow(base,name){
  const file=await realpath(path.join(base,name));
  if(!file.startsWith(base+path.sep))throw Error('Outside preview root');
  return readFile(file);
}
export async function sendClientAsset(res,name){
  const ext=path.extname(name);
  if(!/^\/[\w./ -]+$/.test(name)||name.includes('/.')||!Object.hasOwn(types,ext)||
    (ext==='.mjs'&&!modules.has(name)))return res.writeHead(404).end();
  const data=await readBelow(path.join(root,ext==='.mjs'?'src':'web'),name);
  res.setHeader('Content-Type',types[ext]);
  res.end(data);
}
const policy="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'";
let world,paintings;
async function preview(req,res){
  try{
    if(req.headers.host!=='127.0.0.1:'+req.socket.localPort)return res.writeHead(403).end();
    if(!['GET','HEAD'].includes(req.method))return res.writeHead(405).end();
    const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    res.setHeader('Content-Security-Policy',policy);
    res.setHeader('Cache-Control','no-cache');
    // Only the registered idle atlases can be read via this route. The
    // browser decodes a single cell, with no image tooling on the server.
    const match=/^\/paintings\/([a-z0-9_]+)$/.exec(name);
    if(match){
      paintings??=JSON.parse(await readFile(path.join(here,'companies/paintings.json'),'utf8'));
      if(!Object.hasOwn(paintings,match[1]))return res.writeHead(404).end();
      const [src,...bounds]=paintings[match[1]];
      const parts=/^(web\/assets|art-source)\/([\w./-]+\.(?:png|webp))$/.exec(src);
      if(!parts||src.includes('..'))return res.writeHead(404).end();
      const data=await readBelow(path.join(root,parts[1]),parts[2]);
      res.setHeader('Content-Type',types[path.extname(src)]);
      res.setHeader('X-Pose-Bounds',bounds.join(','));
      return res.end(data);
    }
    if(name==='/valley.json'){
      world??=JSON.stringify(sampleWorld());
      res.setHeader('Content-Type',types['.json']);
      return res.end(world);
    }
    if(name==='/favicon.ico')return res.writeHead(204).end();
    if(name==='/'||name==='/preview.js'){
      const file=name==='/'?'preview.html':'preview.js';
      const data=await readBelow(here,file);
      res.setHeader('Content-Type',types[path.extname(file)]);
      return res.end(data);
    }
    await sendClientAsset(res,name);
  }catch{res.writeHead(404).end();}
}
if(path.resolve(process.argv[1]||'')===import.meta.filename){
  const server=createServer(preview);
  server.listen(Number(process.argv[2]||43976),'127.0.0.1',()=>console.log(`http://127.0.0.1:${server.address().port}`));
}
