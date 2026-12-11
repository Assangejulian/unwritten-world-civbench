import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createGame,finishTurn,restore,serialize,snapshot,empireYields} from '../src/engine.mjs';
import {matchHistoryView,extraReviewDue,recordExtraReview,BASE_REVIEW_KEYS,EXTRA_REVIEW_KEYS} from '../src/match-history.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import {projectSeat} from '../src/environment/projection.mjs';
import {StateTransport} from '../src/state-transport.mjs';
import {hitTimeline,metricScale,timelineSeries,REVIEW_METRICS,availableReviewMetrics} from '../web/match-history.js';

const options={size:'small',seed:'TIMELINE-REVIEW',players:2,playMode:'turns',barbarians:false,naturalWondersEnabled:false,victories:['score'],maxTurns:40};
test('ordinary rounds stay private, terminal history uses the victory round and round-trips exactly',()=>{
  const g=createGame(options);
  for(let i=0;i<39;i++)finishTurn(g,{actions:false});
  assert.equal(g.turn,40);assert.equal(g.winner,null);
  const before=serialize(g),lim=new StateTransport(3);
  const publish=(revision,base)=>lim.response(g.id,revision,0,base,g.id,()=>snapshot(g,0));
  assert.equal(publish(1,0).game.reviewTimeline,null);
  const live=projectSeat(g,0);
  assert.equal(live.reviewTimeline,null);
  assert(live.history.every(row=>row.players.every(p=>p.id===0&&EXTRA_REVIEW_KEYS.every(k=>!Object.hasOwn(p,k)))));
  assert.equal(live.reviewMetrics,undefined);
  finishTurn(g,{actions:false});
  const last=publish(2,1).delta.fields.reviewTimeline;
  assert.equal(g.turn,41);assert.equal(g.winner.turn,40);
  assert.equal(last.total,41);
  assert.deepEqual(last.rows.map(o=>o.turn),Array.from({length:41},(_,i)=>i));
  assert(last.rows.every(row=>row.players.length===2));
  assert.equal(last.rows.at(-1).players.find(p=>p.id===g.winner.player).score,g.winner.score);
  assert.deepEqual(projectSeat(g,0).reviewTimeline,last);
  assert.deepEqual(new Set(Object.keys(REVIEW_METRICS)),new Set([...BASE_REVIEW_KEYS,...EXTRA_REVIEW_KEYS]));
  assert.equal(availableReviewMetrics(last.rows).size,28);
  const finalSeat=last.rows.at(-1).players[0],y=empireYields(g,g.players[0]);
  assert.equal(finalSeat.production,y.production);
  assert.equal(finalSeat.faithRate,y.faith);
  assert.equal(finalSeat.techs,g.players[0].techs.length);
  assert.equal(finalSeat.space,g.players[0].spaceStage);
  const saved=serialize(g);
  assert.deepEqual(snapshot(restore(saved),0).reviewTimeline,last);
  assert.equal(serialize(g),saved,'review projection must not modify replay or save state');
  const rollBack=lim.response(g.id,3,0,2,g.id,()=>snapshot(restore(before),0));
  assert.equal(rollBack.delta.fields.reviewTimeline,null,'a same-id restore removes the old terminal data');
});
test('long and partial legacy timelines preserve genuine endpoints and numbers only',()=>{
  const players=[{id:0,name:'甲'},{id:1,name:'乙'},{id:2,name:'丙'}];
  const history=Array.from({length:1901},(_,i)=>({turn:101+i,players:[{id:0,science:i/10,private:7},{id:1,...(i%20===0?{science:2}:{})},{id:100,science:1}]}));
  let g={players,history,winner:{turn:2000}};
  const result=matchHistoryView(g);
  assert.equal(result.total,1901);
  assert.equal(result.rows.length,241);
  assert.equal(result.rows[0].turn,100);
  assert.equal(result.rows.at(-1).turn,2000);
  assert.deepEqual(result.rows[0].players,[{id:0,science:0},{id:1,science:2}]);
  const points=timelineSeries(result,players,'science');
  assert.deepEqual(points.map(o=>o.id),[0,1]);
  assert(points[1].values.some(v=>v===null));
  assert.deepEqual(matchHistoryView({...g,history:[]}).rows,[]);
  const malformed=matchHistoryView({...g,history:[{turn:20,players:[{id:1,gold:NaN,science:2},null]},null,{turn:3000,players:[{id:0,gold:42}]}]});
  assert.deepEqual(malformed.rows,[{turn:19,players:[{id:1,science:2}]}]);
});
test('chart ticks retain integer metrics, negative balances and a non-zero range',()=>{
  assert.deepEqual(metricScale([0,0],true),{min:0,max:1,ticks:[0,1]});
  const balance=metricScale([0,-22,300],true);
  assert(balance.min<=-22&&balance.max>=300&&balance.ticks.includes(0));
  assert(balance.ticks.every(Number.isInteger));
  const science=metricScale([0,0.03,0.07],false);
  assert(science.max>=0.07&&science.min===0);
});

test('line hover selects the correct recorded point, not a blended value or a hidden series',()=>{
  const rows=[{turn:0},{turn:3},{turn:8}],series=[
    {id:0,values:[70,30,20]},{id:1,values:[10,80,null]}
  ], x=t=>t*20,y=v=>100-v;
  assert.deepEqual(hitTimeline(rows,series,3,20,x,y),{id:1,index:1});
  assert.deepEqual(hitTimeline(rows,series,1.2,62,x,y),{id:1,index:0});
  assert.deepEqual(hitTimeline(rows,series,6,76,x,y),{id:0,index:2});
  assert.equal(hitTimeline(rows,[series[0]],3,20,x,y),null);
  assert.equal(hitTimeline(rows,[series[1]],6,20,x,y),null);
  assert.equal(hitTimeline(rows,[],3,20,x,y),null);
});

test('upgraded archives do not invent measurements and stripped gameplay witnesses stay identical',()=>{
  const world=createGame(options);
  for(let i=0;i<35;i++)finishTurn(world,{actions:false});
  const prior=serialize(world,{omitReviewMetrics:true});
  const upgraded=restore(prior);
  assert.equal(upgraded.reviewMetrics,undefined);
  const runtime=new MatchRuntime();runtime.game=world;
  const originalHash=runtime.gameplayHash();runtime.game=upgraded;
  assert.equal(runtime.gameplayHash(),originalHash);
  for(let i=0;i<5;i++)finishTurn(upgraded,{actions:false});
  assert.equal(upgraded.winner.turn,40);
  const rows=matchHistoryView(upgraded).rows;
  assert.equal(rows[0].turn,0);
  assert.equal(rows[35].players[0].production,undefined);
  assert.equal(rows[36].players[0].production,0);
  assert.equal(rows[40].players[0].production,0);
  assert.equal(availableReviewMetrics(rows).size,28);
  delete upgraded.reviewMetrics;
  assert.equal(availableReviewMetrics(matchHistoryView(upgraded).rows).size,7);
  const invalid=JSON.parse(serialize(upgraded));invalid.reviewMetrics={version:1,stride:1,rows:[[1,[false],[false]]]};
  assert.equal(serialize(restore(JSON.stringify(invalid))),serialize(upgraded));
});
test('the added ledger is bounded at every configured length without fabricated points',()=>{
  for(const maxTurns of [40,479,480,500,1437,2000]){
    const players=Array.from({length:16},(_,id)=>({id}));
    const values=players.map(({id})=>EXTRA_REVIEW_KEYS.map((_,k)=>(id+1)*k+.25));
    const g={turn:1,maxTurns,players,winner:null,history:[]};
    for(let turn=1;turn<=maxTurns+1;turn++){
      g.turn=turn;
      if(turn===maxTurns+1)g.winner={turn:maxTurns};
      if(extraReviewDue(g))recordExtraReview(g,values);
    }
    assert(g.reviewMetrics.rows.length<=241);
    assert.equal(g.reviewMetrics.rows[0][0],1);
    assert.equal(g.reviewMetrics.rows.at(-1)[0],maxTurns+1);
    const out=matchHistoryView(g).rows;
    assert(out.length<=241);
    assert.equal(out.at(-1).players[15].production,16.25);
    assert.equal(out.at(-1).turn,maxTurns);
  }
});
