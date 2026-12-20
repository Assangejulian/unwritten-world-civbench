// Run a deterministic native AI game. Example: node scripts/gameplay-audit-run.mjs islands 8 160 HOPE-PLAY-SEA /tmp/sea
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createGame,score,victoryProgress,serialize,restore} from '../src/engine.mjs';
import {GameSimulation} from '../src/turns.mjs';
import {NativeDriverPool} from '../src/driver-pool.mjs';
import {ObservationPool} from '../src/observation-pool.mjs';
import {VICTORY_TYPES} from '../src/victory-rules.mjs';
const [mapType,n,m,seed,out,mode]=process.argv.slice(2);
if(mode!==undefined&&mode!=='--natural')throw Error('Expected --natural or no mode');
const natural=mode==='--natural';
if(!out)throw Error('Expected mapType players rounds seed outputPrefix [--natural]');
const config={seed,players:Number(n),mapType,size:'small',maxTurns:Number(m),gameSpeed:'blitz',playMode:'turns',nativeTurns:true,autosaveEnabled:false};
// Keep the configured planning horizon, but never award a score victory or stop at it.
if(natural)config.victories=VICTORY_TYPES.filter(type=>type!=='score');
const g=createGame(config),pool=new NativeDriverPool(),obs=new ObservationPool(2);
const trace={config,actions:{},rejected:[],staleSpreads:[],contacts:{},meetings:[],rounds:[]};
const sim=new GameSimulation(g,{
  execute:(player,observation)=>pool.execute(player,observation),
  prepareObservation:(game,p)=>obs.prepare(game,p),observationIsolated:true,
  onRejected:e=>{if(e.stage!=='stale')trace.rejected.push({round:g.turn,...e});
    else if(e.type==='spread')trace.staleSpreads.push({round:g.turn,...e});}
});
const command=sim.command.bind(sim);
sim.command=function(p,a){
  const r=command(p,a);
  trace.actions[a.type]=(trace.actions[a.type]||0)+1;
  return r;
};
try{
  while(!g.winner&&(natural||g.turn<=config.maxTurns)){
    await sim.stepNativeRound();
    for(const p of g.players){
      assert.equal(p.driver.failures,0,p.driver.message);
      for(const id of p.met)if(p.id<id)trace.contacts[p.id+':'+id]??=g.turn-1;
    }
    const meeting=g.congress.history[0];
    if(meeting&&meeting.finishedTurn===g.turn)trace.meetings.push([meeting.openedTurn,meeting.finishedTurn-1,meeting.agenda.length]);
    const round={turn:g.turn-1,contactPairs:Object.keys(trace.contacts).length,stats:{...sim.stats},winner:g.winner,
      players:g.players.map(p=>({name:p.name,alive:p.alive,met:p.met.length,explored:p.explored.length,goal:p.aiState?.goal,calls:p.driver.calls,score:score(g,p),tech:p.techs.length,
        cities:g.cities.filter(c=>c.owner===p.id).length,spaceportsKnown:Object.values(p.knownTiles).filter(t=>t.owner!==p.id&&t.district?.item==='spaceport').length,
        victory:victoryProgress(g,p)}))};
    trace.rounds.push(round);
    if(round.turn%10===0||g.winner){
      console.log(round.turn,round.contactPairs,trace.meetings.length,round.stats.accepted,round.stats.rejected,JSON.stringify(round.winner));
      fs.writeFileSync(out+'.json',JSON.stringify(trace));
    }
  }
  assert(g.winner);
  if(natural)assert(config.victories.includes(g.winner.type));
  const save=serialize(g);
  assert.deepEqual(restore(save).winner,g.winner);
  fs.writeFileSync(out+'-end.json',save);
}finally{sim.dispose();obs.dispose();pool.dispose()}
