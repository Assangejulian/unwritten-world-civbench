// Read-only model review: no match server, save directory, driver or API.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {sampleWorld} from './riverlands/sample.mjs';

const here=import.meta.dirname,root=path.resolve(here,'../..');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript',
  '.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.ttf':'font/ttf','.glb':'model/gltf-binary','.json':'application/json'};
const policy="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' blob:; object-src 'none'; base-uri 'self'";
let world,paintings;
const server=createServer(async(req,res)=>{
  try{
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
      const file=path.resolve(root,src);
      if(!/^(web\/assets|art-source)\/[\w./-]+\.(png|webp)$/.test(src)||src.includes('..')||!file.startsWith(root+path.sep))
        return res.writeHead(404).end();
      const data=await readFile(file);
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
    const studio=name==='/'||name==='/preview.js';
    const base=studio?here:path.join(root,name.endsWith('.mjs')?'src':'web');
    const file=path.resolve(base,name==='/'?'preview.html':'.'+name),type=types[path.extname(file)];
    if(!file.startsWith(base+path.sep)||!type)return res.writeHead(404).end();
    res.setHeader('Content-Type',type);
    res.end(await readFile(file));
  }catch{res.writeHead(404).end();}
});
server.listen(Number(process.argv[2]||43976),'127.0.0.1',()=>console.log(`http://127.0.0.1:${server.address().port}`));
