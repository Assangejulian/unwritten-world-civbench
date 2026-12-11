// Save/replay and close-path regressions, with test worlds and temp files only.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {cp, mkdir, mkdtemp, readFile, rename, rm, writeFile} from 'node:fs/promises';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {restore} from '../src/engine.mjs';
import {Lobby} from '../src/environment/lobby.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {listen} from '../src/environment/http.mjs';
import quit from '../desktop/isolated-quit.cjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const work = await mkdtemp(path.join(tmpdir(), 'civ-save-transaction-'));
const empty = async () => ({orders: [], memory: null, ms: 0, stderr: ''});
const releases = [];
const gate = () => {
  const {promise, resolve} = Promise.withResolvers();
  releases.push(resolve);
  return {promise, resolve};
};
function timed(promise, label, ms = 5000) {
  let timer;
  const limit = new Promise((_, reject) => {timer = setTimeout(() => reject(Error(label+' timed out')), ms);});
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}
function caller(url) {
  return async (route, token, body) => {
    const response = await fetch(url+route,{
      method:body===undefined?'GET':'POST',
      headers:{...(token?{Authorization:'Bearer '+token}:{}), 'Content-Type':'application/json'},
      body:body===undefined?undefined:JSON.stringify(body),
      signal:AbortSignal.timeout(12000)
    });
    return {status:response.status, data:await response.json()};
  };
}
const ok = ({status, data}) => {assert.equal(status, 200, data.error); return data;};
const writerBlockers = new Map();
const writeEntered = name => {
  const blocker = {started:gate(), proceed:gate()};
  writerBlockers.set(name,blocker);
  return blocker;
};
const nativeEntered = gate(), nativeContinue = gate();
const makeMatch = (seed, execute = empty) => MatchRuntime.create({
  players:2, size:'small', seed, barbarians:false, seats:[{seat:0,kind:'human'}], execute
});
const lobby = new Lobby({stub:true, harnesses:{releaseMatch:async()=>{}}, saveLocal:async({contents,label})=>{
  if (label==='fail') throw Object.assign(new Error('Injected disk full'),{code:'ENOSPC'});
  if (label==='no-ack') return undefined;
  const blocker = writerBlockers.get(label);
  if (blocker) {
    blocker.started.resolve();
    await blocker.proceed.promise;
  }
  const file = label+'.json', dst = path.join(work,file);
  await writeFile(dst+'.pending', contents);
  await rename(dst+'.pending', dst);
  return file;
}});
const match = lobby.runtime = await makeMatch('SAVE-TRANSACTION', async()=>{
  nativeEntered.resolve();
  await nativeContinue.promise;
  return empty();
});
const host = await listen(null,{lobby});
lobby.server = host.server;
lobby.url = host.url;
const call = caller(host.url);
const op = lobby.hostCapability, seat = match.seatTokens.get(0), id = match.id;
const status = async()=>ok(await call('/api/lobby',op));
const save = (label, match_id=id)=>call('/api/lobby/save-local',op,{label,match_id});
const end = (match_id=id)=>call('/api/lobby/end',op,{requireSaved:true,match_id});
async function research(runtime, item, request_id) {
  const player = runtime.seatTokens.get(0);
  const obs = ok(await call('/v1/observe',player,{section:'summary'}));
  return ok(await call('/api/action',player,{observation_token:obs.observation_token, request_id, action:{type:'research',item}}));
}
async function replayMatches(record) {
  const replayed = await MatchRuntime.replay(record,empty);
  try {assert.equal(replayed.gameplayHash(),record.gameplayHash);}
  finally {replayed.simulation.dispose();}
}

try {
  assert.equal((await status()).unsaved,true);
  const exported = ok(await call('/api/lobby/save',op,{label:'downloaded'}));
  assert.equal(restore(exported.save).saveLabel,'downloaded');
  assert.equal((await status()).lastSaved,null);
  assert.equal((await status()).unsaved,true);
  assert.equal((await save('fail')).data.code,'ENOSPC');
  assert.equal((await save('no-ack')).data.code,'save_failed');
  assert.equal((await status()).lastSaved,null);
  assert.equal((await end()).data.code,'unsaved_match');
  assert.equal((await status()).started,true);
  assert.equal((await call('/api/lobby/replay',seat,{})).status,401);
  assert.equal((await call('/v1/replay',seat)).status,403);
  assert.equal((await call('/v1/replay',match.observerToken)).status,403);
  const firstSave = ok(await save('before-native'));
  assert.equal(firstSave.unsaved,false);
  assert.equal(restore(await readFile(path.join(work,firstSave.file),'utf8')).turn,1);
  assert.equal((await save('fail')).data.code,'ENOSPC');
  assert.equal((await status()).lastSaved.file,firstSave.file);
  assert.equal((await status()).unsaved,false);
  console.log('PASS download/no ack/ENOSPC cannot fabricate or overwrite a successful disk receipt');

  const before = ok(await call('/api/lobby/replay',op,{})).replay;
  await replayMatches(before);
  const fresh = ok(await call('/v1/observe',seat,{section:'summary'}));
  const turning = call('/api/end-turn',seat,{request_id:'save-turn',observation_token:fresh.observation_token,force:true});
  await timed(nativeEntered.promise,'native turn');
  assert.equal((await status()).unsaved,true,'in-flight mutations are visibly unsaved');
  const entered = [gate(),gate(),gate()];
  for (const [i, [target,name]] of [[lobby,'exportSave'],[lobby,'exportReplay'],[match,'hostReplay']].entries()) {
    const old = target[name];
    target[name] = function(...args){entered[i].resolve();return old.apply(this,args);};
  }
  const snapshot = call('/api/lobby/save',op,{});
  const lobbyReplay = call('/api/lobby/replay',op,{});
  const apiReplay = call('/v1/replay',match.hostToken);
  await timed(Promise.all(entered.map(x=>x.promise)),'all exports admitted mid-turn');
  nativeContinue.resolve();
  const turn = ok(await turning).turn;
  const snap = ok(await snapshot), view = ok(await lobbyReplay), api = ok(await apiReplay);
  assert.equal(turn,2);
  assert.equal(snap.turn,turn);
  assert.equal(restore(snap.save).turn,turn);
  assert.ok(snap.filename.endsWith('-turn-2.json'));
  assert.equal(view.turn,turn);
  assert.equal(view.replay.commands.filter(x=>x.kind==='end-turn').length,1);
  assert.deepEqual(view.replay,api);
  await replayMatches(view.replay);
  assert.equal((await status()).lastSaved.file,firstSave.file);
  assert.equal((await status()).unsaved,true);
  console.log('PASS /api/end-turn, /api/lobby/save, /api/lobby/replay and /v1/replay share the completed world point');

  const older = writeEntered('older');
  const olderPending = save('older');
  await timed(older.started.promise,'older write');
  // Same turn, different authoritative state; disk must not hold the match queue.
  await research(match,'mining','same-turn-mining');
  const guarded = await end();
  assert.equal(guarded.status,409);
  const later = ok(await save('newer'));
  assert.equal(later.unsaved,false);
  assert.equal(restore(await readFile(path.join(work,later.file),'utf8')).players[0].research,'mining');
  older.proceed.resolve();
  assert.ok(ok(await olderPending).file==='older.json');
  assert.equal((await status()).lastSaved.file,'newer.json','older ack must not replace latest capture');
  const stale = writeEntered('stale-progress');
  const stalePending = save('stale-progress');
  await timed(stale.started.promise,'stale progress write');
  await research(match,'pottery','same-turn-pottery');
  stale.proceed.resolve();
  assert.equal(ok(await stalePending).unsaved,true);
  assert.equal((await status()).unsaved,true,'old revision not current merely because its disk write succeeded');
  assert.equal((await end()).data.code,'unsaved_match');
  console.log('PASS same-turn mutation, late/out-of-order writes and save-and-end conflicts preserve progress');

  const staleWorld = writeEntered('pre-load');
  const preLoad = save('pre-load');
  await timed(staleWorld.started.promise,'pre-load write');
  const initial = (await match.hostSave(match.hostToken)).save;
  await match.hostLoad(match.hostToken,initial);
  const reloaded = ok(await save('reloaded'));
  staleWorld.proceed.resolve();
  assert.equal(ok(await preLoad).unsaved,true);
  assert.equal((await status()).lastSaved.file,reloaded.file);
  const staleMatch = writeEntered('old-match');
  const oldMatch = save('old-match');
  await timed(staleMatch.started.promise,'old match write');
  const closingFence = gate(), fenceEntered = gate();
  const hold = match.read(async()=>{fenceEntered.resolve();await closingFence.promise;});
  await timed(fenceEntered.promise,'match fence');
  const admitted = gate(), closeWhen = match.closeWhen.bind(match);
  match.closeWhen = check => {admitted.resolve(); return closeWhen(check);};
  const guard = end();
  await timed(admitted.promise,'guard admitted');
  const rejectedLate = assert.rejects(match.act(match.seatTokens.get(0),{}),{code:'match_closed'});
  closingFence.resolve();
  await hold;
  assert.equal(ok(await guard).ended,true);
  await rejectedLate;
  const successor = lobby.runtime = await makeMatch('SUCCESSOR');
  ok(await save('successor',successor.id));
  staleMatch.proceed.resolve();
  assert.equal(ok(await oldMatch).unsaved,true);
  assert.equal((await status()).lastSaved.file,'successor.json');
  assert.equal((await end()).data.code,'stale_match');
  console.log('PASS reloaded world/new match reject old receipts and a queue fence blocks later mutations');

  const prompts=[], errors=[];
  let choice = 0;
  const dialog = {
    async showMessageBox(_window,prompt){prompts.push(prompt.title);return {response:choice};},
    showErrorBox(_title,message){errors.push(message);}
  };
  const quitOptions = {url:host.url+'/',operatorLink:host.url+'/#setup='+op,stopsServer:true,dialog};
  const desktopMatch = lobby.runtime = await makeMatch('DESKTOP-QUIT');
  const writeLocal = lobby.saveLocal;
  let nextWriteFails=true;
  lobby.saveLocal = async args=>{if(nextWriteFails)throw Error('Injected desktop local write failure');return writeLocal(args);};
  assert.equal(await quit.confirmIsolatedQuit(quitOptions),false);
  assert.equal((await status()).unsaved,true);
  assert.equal(errors.length,1);
  choice=2;
  assert.equal(await quit.confirmIsolatedQuit(quitOptions),false);
  assert.deepEqual(prompts,['未保存的隔离对局','未保存的隔离对局']);
  choice=1;
  assert.equal(await quit.confirmIsolatedQuit({...quitOptions,fetch:async()=>{throw Error('status temporarily unavailable');}}),false);
  assert.equal(prompts.at(-1),'无法确认保存状态');
  assert.equal(await quit.confirmIsolatedQuit({...quitOptions,stopsServer:false,fetch:async()=>{throw Error('must not contact an attached service');}}),true);
  assert.equal((await status()).match_id,desktopMatch.id);
  nextWriteFails=false;
  choice=0;
  lobby.saveLocal=async args=>{const file=await writeLocal(args);await research(desktopMatch,'mining','desktop-race');return file;};
  assert.equal(await quit.confirmIsolatedQuit(quitOptions),false);
  assert.match(errors.at(-1),/新的未保存进度/);
  assert.equal((await status()).unsaved,true);
  lobby.saveLocal=writeLocal;
  assert.equal(await quit.confirmIsolatedQuit(quitOptions),true);
  assert.equal((await status()).prepared,false);
  console.log('PASS Electron quit handler: error/cancel/retry, unknown status, newer state and confirmed safe exit');

  const fixture = path.join(work,'desktop-server');
  await mkdir(fixture);
  await Promise.all(['src','package.json','server.mjs'].map(file=>cp(path.join(ROOT,file),path.join(fixture,file),{recursive:true})));
  await cp(path.join(ROOT,'web'),path.join(fixture,'web'),{recursive:true,filter:file=>file!==path.join(ROOT,'web','assets')});
  const reserve = createServer();
  await new Promise(resolve=>reserve.listen(0,'127.0.0.1',resolve));
  const port = reserve.address().port;
  await new Promise(resolve=>reserve.close(resolve));
  const child = spawn(process.execPath,['server.mjs'],{cwd:fixture, env:{...process.env,PORT:String(port)},stdio:['ignore','ignore','pipe','ipc'],windowsHide:true});
  let stderr = '';
  child.stderr.on('data',chunk=>{stderr = (stderr+chunk).slice(-4000);});
  const childExit = once(child,'exit');
  try {
    const [ready] = await timed(Promise.race([once(child,'message'),childExit.then(([code,signal])=>{
      throw Error(`desktop server exited before startup (${code??signal}): ${stderr}`);
    })]),'desktop server socket',15000);
    assert.equal(ready.type,'desktop-setup');
    const url = new URL(ready.url), operator=url.hash.slice('#setup='.length), main = caller(url.origin);
    const live = ok(await main('/api/lobby/prepare',operator,{
      players:2,size:'small',seed:'REAL-SERVER-SAVE',seats:[{seat:0,kind:'human'},{seat:1,kind:'human'}]
    }));
    ok(await main('/api/lobby/start',operator,{}));
    const copied = ok(await main('/api/lobby/save',operator,{match_id:live.match_id}));
    assert.equal(restore(copied.save).seed,'REAL-SERVER-SAVE');
    assert.equal(ok(await main('/api/lobby',operator)).unsaved,true);
    const receipt = ok(await main('/api/lobby/save-local',operator,{match_id:live.match_id}));
    assert.equal(receipt.unsaved,false);
    assert.equal(restore(await readFile(path.join(fixture,'saves',receipt.file),'utf8')).seed,'REAL-SERVER-SAVE');
    const replay = ok(await main('/api/lobby/replay',operator,{}));
    assert.equal(replay.match_id,live.match_id);
    await replayMatches(replay.replay);
    assert.equal(ok(await main('/api/lobby/end',operator,{match_id:live.match_id,requireSaved:true})).ended,true);
    const ordinary = ok(await main('/api/save',null,{name:'autosave'}));
    const normal = ok(await main('/api/save?name='+ordinary.file,null));
    assert.equal(restore(JSON.stringify(normal)).seed,'FIRST-HORIZON');
    console.log('PASS real desktop main-server HTTP dispatcher, local file rename/readback and ordinary autosave');
  } finally {
    child.kill();
    await timed(childExit,'desktop server cleanup').catch(()=>{child.kill('SIGKILL');});
  }
} finally {
  releases.forEach(release=>release());
  lobby.dispose();
  match.simulation.dispose();
  await rm(work,{recursive:true,force:true});
}
