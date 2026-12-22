// Local-only model providers, real seat workers, MCP subprocesses and game rules.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {AgentLauncher} from '../src/environment/agent-launcher.mjs';
import {Lobby} from '../src/environment/lobby.mjs';
import {ModelConversation, ModelApiError, checkModelApi, normalizeModelApi} from '../src/environment/model-api.mjs';
import {ModelContextStore} from '../src/environment/model-context-store.mjs';
import {ModelRouter} from '../src/environment/model-routing.mjs';

const dir = await mkdtemp(path.join(tmpdir(), 'hex-routing-'));
const api = {model:'same',baseUrl:'http://localhost:32199/v1',contextTokens:4096};
const other = {...api,protocol:'responses',apiKey:'other-key'};
const config = normalizeModelApi({...api,alternates:[other]});
assert.throws(() => normalizeModelApi({...api,alternates:[api]}), /重复/);
assert.throws(() => normalizeModelApi({...api,alternates:[other,other,other,other]}), /四条/);
assert.throws(() => normalizeModelApi({...api,maxOutputTokens:4000}), /输入/);
let time = 0;
const r = new ModelRouter(config, 0, {now:()=>time,random:()=>0});
assert.equal(r.select(1).index,0);
const busy = Object.assign(new ModelApiError('api_http_429','busy'),{retryAfterMs:7000});
assert.equal(r.fail(busy).next.index,1);
r.success();
time=3500;
assert.equal(r.select(2).index,1);
time=7100;
assert.equal(r.select(2).index,1);
assert.equal(r.select(3).index,0);
const denied = new ModelApiError('api_http_403','denied');
assert.equal(r.fail(denied).next.index,1);
assert.throws(()=>r.fail(denied), /denied/);
const single = new ModelRouter(normalizeModelApi(api),0,{now:()=>0,random:()=>0});
single.select(1);
assert.equal(single.fail(busy).wait,7000);
let attempts=1;
assert.throws(()=>{while (++attempts<30) single.fail(busy);},/busy/);
assert.equal(attempts,7);
const store = new ModelContextStore(path.join(dir,'scoped.sqlite'));
for (const seat of [0,1]) for (const scope of ['a','b']) {
  for(let i=0;i<5;i++) store.appendMessage({seat,scope,turn:i,role:'dialogue',text:`private-${seat}-${scope}-${i}`});
  store.compress(seat,{scope,minTokens:1,reserveTokens:3});
}
for(const seat of [0,1])for(const scope of ['a','b']) {
  const memory=JSON.stringify(store.workingSet(seat,scope));
  assert(memory.includes(`private-${seat}-${scope}-0`));
  assert(!memory.includes(`private-${seat}-${scope==='a'?'b':'a'}`));
  assert(!memory.includes('private-'+(1-seat)));
}
store.close();
const conv = new ModelConversation(config,[],'game',JSON.stringify({session:{seat:1},observation_token:'stale',summary:{tasks:[]},choices:{actions:[{type:'stale_action'}]}}));
conv.result({id:'a'},{result:{next_observation_token:'fresh',status:'rejected',error:'blocked',large:'x'.repeat(20000)}});
conv.compact();
const opening = JSON.parse(conv.messages[0].content);
assert.equal(opening.observation_token,'fresh');
assert.equal(opening.lastResult.error,'blocked');
assert(!conv.messages[0].content.includes('stale_action'));
assert(conv.tokenBreakdown().total<=3072);
conv.result({name:'game_options', id:'page'},{result:{observation_token:'fresh',cursor:10,total:150,
  actions:Array.from({length:100},(_,i)=>({type:'move', unit:i+10, tile:250+i, preview:{turns:1}}))}});
conv.compact(true);
const page=JSON.parse(conv.messages[0].content).lastRead;
assert.equal(page.actions[0].unit,10);
assert.equal(page.next,10+page.actions.length);
assert(conv.tokenBreakdown().total<=3072);
const batchConv = new ModelConversation(config,[],'game','{}');
const submitted = {name:'game_batch',arguments:JSON.stringify({commands:['found','move','research'].map(type=>({action:{type}}))})};
batchConv.messages.push({role:'assistant',tool_calls:[{id:'batch',function:submitted}]});
batchConv.result({name:'game_batch',id:'batch'},{result:{next_observation_token:'next',results:[{status:'applied'},{status:'rejected'}]}});
batchConv.compact(true);
const memory = JSON.parse(batchConv.messages[0].content);
assert.equal(memory.observation_token,'next');
assert.match(memory.contextMemory.recentActions.join(' '),/found applied.*move rejected.*research not_executed/);
for (const [baseUrl,maxOutputTokens,effort] of [['https://api.deepseek.com/v1',2048,'low'],['https://api.deepseek.com/v1',null,undefined],[api.baseUrl,2048,undefined]]) {
  const capped = new ModelConversation(normalizeModelApi({baseUrl,model:'deepseek-flash',maxOutputTokens}),[],'game','{}');
  await assert.rejects(capped.complete({fetcher:async(url,options)=>{
    assert.equal(JSON.parse(options.body).reasoning_effort,effort);
    return Response.json({choices:[{finish_reason:'length'}],usage:{prompt_tokens:32,completion_tokens:16}});
  }}),error=>error.code==='api_output_limit' && error.usage.output===16);
  assert.equal(capped.messages.length,1);
}
console.log('PASS scoped archives, fresh references, sticky routing, bounded retries and Retry-After');

const native = normalizeModelApi({...api,baseUrl:api.baseUrl+'/messages',apiKey:'TEST_LOCAL'});
assert.equal(native.protocol,'messages');
const messages = new ModelConversation(native,[{name:'game_options', inputSchema:{type:'object',properties:{}}}], 'game','start');
let rounds=0;
const transport = async (url,options) => {
  assert(url.endsWith('/v1/messages'));
  assert.equal(options.headers['x-api-key'],'TEST_LOCAL');
  assert(!options.headers.Authorization);
  const payload=JSON.parse(options.body);
  assert.equal(payload.max_tokens,1024);
  assert(payload.tools[0].input_schema);
  assert(!payload.tool_choice);
  if(!rounds++) return Response.json({role:'assistant',content:['c1','c2'].map(id=>({type:'tool_use',id,name:'game_options',input:{}}))});
  assert.deepEqual(payload.messages.at(-1).content.map(block=>block.tool_use_id),['c1','c2']);
  assert.equal(payload.messages.at(-2).content[0].type,'tool_use');
  return Response.json({role:'assistant',content:[{type:'text',text:'ok'}],usage:{input_tokens:5,cache_read_input_tokens:8,output_tokens:3}});
};
const toolStep=await messages.complete({fetcher:transport});
for(const call of toolStep.calls) messages.result(call,{result:{actions:[]}});
const nativeReply=await messages.complete({fetcher:transport});
assert.equal(nativeReply.usage.input,13);
assert.equal(nativeReply.usage.cachedInput,8);
assert.equal(nativeReply.text,'ok');
console.log('PASS native Messages structured tool blocks, grouped receipts and usage');
const requests=[],errors=[];
let failedOnce=false, truncated=false;
const host=createServer(async(req,res)=>{
  try {
    const chunks=[];
    for await (const chunk of req) chunks.push(chunk);
    const raw=Buffer.concat(chunks).toString(),body=JSON.parse(raw);
    const [seat,lane] = req.url.split('/').slice(1,3).map(Number);
    const id=seat+'-'+lane;
    assert.equal(req.headers.authorization,'Bearer FAKE_KEY_'+id);
    assert.equal(body.model,'same');
    assert(!raw.includes('FAKE_KEY_'));
    assert(req.url.endsWith(lane ? '/responses' : '/chat/completions'));
    const check=body.tools.some(tool=>(tool.function?.name || tool.name)==='connection_ready');
    const history=body.input||body.messages;
    const send=(status,object,headers={})=>{res.writeHead(status,{'content-type':'application/json',...headers});res.end(JSON.stringify(object));};
    if(check && !lane && body.max_tokens) {
      send(400,{error:'Unsupported parameter max_tokens. Use max_completion_tokens instead.'});
      return;
    }
    if(check && !lane) assert.equal(body.max_completion_tokens,512);
    const state=check?null:JSON.parse(history.find(item=>item.role==='user').content);
    let name='connection_ready', args={},text='';
    if(!check) {
      assert.equal(state.session.seat,seat);
      assert(state.observation_token.startsWith('oref_'));
      for(const [marker] of raw.matchAll(/PRIVATE_\d-\d/g)) assert.equal(marker,'PRIVATE_'+id);
      requests.push({seat,lane,turn:state.session.turn,bytes:Buffer.byteLength(raw)});
      if(seat===1 && lane===0 && !truncated){
        truncated=true;
        assert.equal(body.max_tokens,512);
        send(200,{usage:{prompt_tokens:17,completion_tokens:512},choices:[{finish_reason:'length',message:{role:'assistant',content:'PARTIAL_DO_NOT_RUN',tool_calls:[{id:'partial',type:'function',function:{name:'game_end_turn',arguments:'{'}}]}}]});
        return;
      }
      assert(!raw.includes('PARTIAL_DO_NOT_RUN'));
      if(seat===0 && lane===0 && !failedOnce){
        if(history.some(row=>row.role==='tool')) {
          failedOnce=true;
          send(429,{error:'rate limited'},{'retry-after':'120'});
          return;
        }
        name='game_options';args={limit:1};
      } else {
        name='game_end_turn';args={force:true,observation_token:state.observation_token};
      }
      text='PRIVATE_'+id;
    }
    const call={name,arguments:JSON.stringify(args)};
    const callId='call_'+requests.length;
    send(200,lane?{status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]},{type:'function_call',call_id:callId,...call}]}:{choices:[{message:{role:'assistant',content:text,reasoning_content:text,tool_calls:[{id:callId,type:'function',function:call}]}}]});
  } catch(error) {
    errors.push(error);
    res.writeHead(400);res.end('{}');
  }
});
await new Promise(resolve=>host.listen(0,'127.0.0.1',resolve));
const model = (seat,lane) => ({...api,contextTokens:seat ? 4096 : 32768,apiKey:'FAKE_KEY_'+seat+'-'+lane,
  protocol:lane?'responses':'chat-completions',baseUrl:`http://127.0.0.1:${host.address().port}/${seat}/${lane}/v1`});
const launcher=new AgentLauncher({outputRoot:dir});
const lobby=new Lobby({stub:true,launcher});
async function waitFor(test) {
  for(let i=0;i<400;i++){
    if(errors.length) throw errors[0];
    for(const seat of [0,1]) if(launcher.status(seat)?.state==='failed') throw Error(launcher.status(seat).error);
    if(test())return;
    await sleep(75);
  }
  throw Error('Timed out waiting for game workers');
}
try {
  const probe=await checkModelApi({...model(0,0),maxOutputTokens:512,alternates:[model(0,1)]});
  assert.equal(probe.checked,2);
  await lobby.prepare({players:2,size:'small',seed:'route-qa',barbarians:false,seats:[0,1].map(seat=>({seat,kind:'agent',displayName:'seat'+seat}))});
  for(const seat of [0,1]) {
    const input={...model(seat,0),...(seat?{maxOutputTokens:512}:{}),alternates:[model(seat,1)],routing:seat?'round-robin':'failover'};
    await launcher.start(lobby,{seat,rounds:4,provider:'api',api:input});
    const profile=launcher.apiProfile(lobby,seat);
    assert(!JSON.stringify(profile).includes('FAKE_KEY'));
    assert.equal(profile.api.alternates.length,1);
    const edited=structuredClone(profile.api);
    edited.alternates[0].baseUrl+='/changed';
    assert.throws(()=>launcher.apiInput(lobby,seat,edited,true),error=>error.code==='api_key_scope');
    const kept=launcher.apiInput(lobby,seat,profile.api,true);
    assert.equal(kept.alternates[0].apiKey,input.alternates[0].apiKey);
  }
  await waitFor(()=>lobby.status().externalConnected===2);
  assert.equal(requests.length,0);
  await lobby.start({observer:true});
  await waitFor(()=>[0,1].every(seat=>launcher.status(seat).state==='completed'));
  assert(failedOnce);
  assert.deepEqual(requests.filter(r=>r.seat===0).map(r=>r.lane),[0,0,1,1,1,1]);
  assert.deepEqual(requests.filter(r=>r.seat===1).map(r=>r.lane),[1,0,0,1,0]);
  assert(truncated);
  assert.equal(launcher.status(1).outputTokens,512);
  assert(!JSON.stringify(lobby.status()).includes('FAKE_KEY'));
  for(const seat of [0,1]) assert.equal(lobby.runtime.managedPlayProgress(seat).completed,4);
  console.log('PASS two equal model names, four keys, two protocols, mid-turn 429 recovery, turn rotation, no private crossover');
  console.log('Wire bytes per request',requests.map(item=>item.bytes));
} finally {
  lobby.dispose();
  host.closeAllConnections();
  host.close();
}
