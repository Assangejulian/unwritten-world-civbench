// Dispatch the real server handler without a listening socket or live-save writes.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {Readable} from 'node:stream';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createGame,serialize} from '../src/engine.mjs';

const root=path.resolve(import.meta.dirname,'..'),checks=[];
const liveSave=()=>readFile(path.join(root,'saves','autosave.json')).catch(error=>{
  if(error.code!=='ENOENT')throw error;
  return null;
});
const before=await liveSave();
const fixture=await mkdtemp(path.join(tmpdir(),'civbench-world-api-'));
const serverUrl=new URL('../server.mjs',import.meta.url).href;
let server,handler;
globalThis.__worldFakeServer=fn=>{handler=fn;return {on(){},listen(){}};};
try{
 const seed=createGame({size:'small',players:2,seed:'ISOLATED-API-INITIAL',barbarians:false});
 await writeFile(path.join(fixture,'autosave.json'),serialize(seed));
 const hooks=registerHooks({load(url,context,next){
   const result=next(url,context);
   if(url!==serverUrl)return result;
   let source=result.source.toString().replaceAll('\r\n','\n');
   function replaceOnce(from,to){
     assert.equal(source.split(from).length,2,'Unexpected server fixture anchor '+from);
     source=source.replace(from,()=>to);
   }
   replaceOnce("const saveDir=path.join(ROOT,'saves')",'const saveDir='+JSON.stringify(fixture));
   replaceOnce('http.createServer(', 'globalThis.__worldFakeServer(');
   // Keep the callback syntactically intact when its body spans multiple lines.
   replaceOnce('const timer=setInterval(', 'const timer=(()=>undefined)(');
   replaceOnce("for(const signal of ['SIGINT','SIGTERM'])","for(const signal of [])");
   source+='\nexport function disposeFixture(){simulation.dispose();pool.dispose();observations.dispose();setupLobby.dispose();}';
   return {...result,source};
 }});
 try{server=await import(serverUrl);}finally{hooks.deregister();}
async function request(route,data){const req=Readable.from(data===undefined?[]:[Buffer.from(JSON.stringify(data))]);Object.assign(req,{url:route,method:data===undefined?'GET':'POST',headers:{host:'127.0.0.1:'+(Number(process.env.PORT)||43821),...(data===undefined?{}:{'content-type':'application/json'})}});let status,body;await handler(req,{writeHead(code){status=code;},end(bytes){body=String(bytes);}});return {status,body:JSON.parse(body)};}
 const created=await request('/api/new',{size:'massive',seed:'ISOLATED-API-SIXTEEN',barbarians:false});assert.equal(created.status,200);
 const state=await request('/api/state');assert.equal(state.status,200);assert.equal(state.body.game.players.length,16);assert.equal(new Set(state.body.game.players.map(p=>p.leaderKey)).size,16);assert(state.body.game.players.every(p=>p.driver.file&&p.driver.status==='ready'));checks.push('The real new-game handler defaults a massive world to sixteen unique leaders and verified native driver files');
 const saved=await readFile(path.join(fixture,'autosave.json'));assert.equal(JSON.parse(saved).players.length,16);assert.equal(JSON.parse(saved).maxTurns,650);checks.push('The real handler saves the new world exclusively into its redirected fixture directory');
 const rejected=await request('/api/new',{size:'massive',players:2,leaders:['qin','qin']});assert.equal(rejected.status,400);assert((await readFile(path.join(fixture,'autosave.json'))).equals(saved));checks.push('An invalid duplicate leader request fails without replacing the fixture world or save');
 assert.deepEqual(await liveSave(),before);
 checks.push('The active autosave is unchanged or still absent');
 await mkdir(path.join(root,'output'),{recursive:true});
 await writeFile(path.join(root,'output','world-api-checks.json'),JSON.stringify({passed:true,checks,listeningSocket:false,activeSaveWritten:false,gameLaunched:false},null,2)+'\n');for(const name of checks)console.log('PASS '+name);
}finally{
 delete globalThis.__worldFakeServer;
 try{server?.disposeFixture();}finally{await rm(fixture,{recursive:true,force:true});}
}
