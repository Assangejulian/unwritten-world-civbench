import {returnWarhead} from './rules.mjs';
import {honorPromises} from './court.mjs';
import {RealtimeSimulation,ECONOMY_PERIOD,developmentAIOrders} from './realtime.mjs';
import {assignController,isDecisionSeat,isInactiveSeat} from './environment/controllers.mjs';
import {atWar,applyAction,buildable,cityPurchases,unitDeployment,rebaseTargets,jumpTargets,healingTargets,fortReliefTargets,tradeQuote,operationalAirBase,attackOrderFailure,finishTurn,movementAllowance,linkedPartner,event,serialize,restore,reachable,moveFailureReason,linkFailureReason} from './engine.mjs';
import {movementBlocked} from './movement-rules.mjs';
import {maxUnitHp} from './air-warfare.mjs';
import {cityStateAttackOrderFailure} from './city-states.mjs';
import {UNITS,dist} from './rules.mjs';
import {unitDetected} from './movement-rules.mjs';
import {fieldActions,envoyDispatch} from './warfare.mjs';
import {religionTargets} from './religion.mjs';
import {stockShortfall} from './strategic-stock.mjs';
import {routeConflict,restingTrader,usesTraders} from './traders.mjs';
import {tradeContact,tradeDestination} from './trade-destinations.mjs';
import {unitRoute,advanceMoveOrder,advanceExploration} from './player-planning.mjs';

// One native response is chosen from one observation but applied order by order. An earlier order in
// the same response can kill the target, occupy the landing tile or spend a formation partner. Such an
// order is stale, not illegal: it is not submitted, the actor stays free and the next existing decision
// pass re-plans it from a fresh observation. Only cheap live-state checks run here; the engine still
// validates everything that is submitted.
export function staleOrder(g,p,a){
  if(!a||typeof a!=='object')return '';
  const u=a.unit!==undefined?g.units.find(x=>x.id===a.unit&&x.owner===p.id):null;
  if(a.unit!==undefined&&!u)return '单位已不存在。';
  if(a.type==='trade'&&routeConflict(g,g.routes.filter(r=>r.owner===p.id&&r.from===a.city),a.targetCity))return '同批先前指令已开通该商路。';
  if(a.type==='trade'&&a.targetCity<0&&!tradeContact(tradeDestination(g,a.targetCity),p))return '该城邦已无法通商。';
  if(a.type==='plunderTrade'&&!g.routes.some(r=>r.id===a.route))return '商路已中断。';
  if(a.type==='attack'||a.type==='cityAttack'){
    if(a.targetUnit!==undefined){const t=g.units.find(x=>x.id===a.targetUnit);if(!t||t.hp<=0)return `目标单位（#${a.targetUnit}）已被同批先前指令消灭。`;if(t.owner===p.id)return '目标单位已被本方俘获。';}
    if(a.targetCity!==undefined){const c=g.cities.find(x=>x.id===a.targetCity);if(!c)return '目标城市已不存在。';if(c.owner===p.id)return '目标城市已被本方占领。';}
    if(a.type==='cityAttack'&&g.cities.find(c=>c.id===a.city&&c.owner===p.id)?.attacked)return '该城市本回合已开火。';
    if(u&&(u.acted||u.moves<=0))return '单位本回合已行动。';
    return '';
  }
  // Strategic stock committed or spent by an earlier order of the same response.
  if(['produce','purchase','upgrade'].includes(a.type)&&typeof a.item==='string'){const c=a.city!==undefined?g.cities.find(x=>x.id===a.city&&x.owner===p.id):null;if(a.type!=='upgrade'&&!c)return '';const short=stockShortfall(g,p,a.item,a.type==='produce'?c:null);if(short)return short;}
  if(a.type==='linkUnits'&&u){const v=g.units.find(x=>x.id===a.targetUnit);return v?linkFailureReason(g,u,v):'编队伙伴已不存在。';}
  if(a.type==='move'&&u&&!a.detach&&!a.continueRoute&&!reachable(g,p,u,false,true).some(m=>m.tile===a.tile))return moveFailureReason(g,p,u,a.tile);
  return '';
}

// Recheck only orders that were possible before another actor spent the shared resource.
// A malformed or already illegal request still follows normal rejection and diagnostics.
const fieldOrders=new Set(['buildFort','buildRoad','buildDepot','buildRailroad','buildTunnel','repair','pillage','destroyRoad','destroyFort']);
const sharedOrders=new Set(['produce','purchase','rebase','jump','heal','fortRelief','trade','relocateTrader','sendEnvoy','spread',...fieldOrders]);
function sharedOrderAvailable(g,p,a){
  // Two traders can choose the same last civilian slot from one observation.
  if(a.type==='relocateTrader'){
    const trader=g.units.find(v=>v.id===a.unit&&v.owner===p.id);
    const dest=g.cities.find(c=>c.id===a.city&&c.owner===p.id);
    return usesTraders(g)&&restingTrader(trader)&&!movementBlocked(g,trader)&&
      (trader.cooldownUntil||0)<=(g.realtime?.time??g.turn*20)&&!!dest&&
      trader.tradeHome!==dest.id&&!!unitDeployment(g,p,dest,'trader');
  }
  // A preceding move may have filled the last launch tile of the capital.
  if(a.type==='sendEnvoy')return !envoyDispatch(g,p,a.player,a.enemy).reason;
  // Another missionary may already have converted this city in the same batch.
  // Re-evaluate the unit's own religion and remaining pressure, including inquisitors.
  if(a.type==='spread'){
    const u=g.units.find(v=>v.id===a.unit&&v.owner===p.id);
    return !!u&&u.hp>0&&!u.acted&&u.moves>0&&religionTargets(g,p,u).some(c=>c.id===a.targetCity);
  }
  if(a.type==='fortRelief'){
    const u=g.units.find(v=>v.id===a.unit&&v.owner===p.id);
    return fortReliefTargets(g,p,u).some(v=>v.targetUnit===a.targetUnit);
  }
  if(a.type==='heal'){
    const u=g.units.find(v=>v.id===a.unit&&v.owner===p.id);
    return !!u&&!u.acted&&u.moves>0&&healingTargets(g,p,u).some(v=>v.targetUnit===a.targetUnit);
  }
  if(fieldOrders.has(a.type)){
    const u=g.units.find(v=>v.id===a.unit&&v.owner===p.id);
    return !!u&&!u.acted&&u.moves>0&&fieldActions(g,p,u).some(option=>option.type===a.type);
  }
  if(a.type==='jump'||a.type==='rebase'){
    const u=g.units.find(u=>u.id===a.unit&&u.owner===p.id);
    if(a.type==='jump')return !!u&&jumpTargets(g,p,u).some(t=>t.tile===a.tile);
    return !!u&&rebaseTargets(g,p,u).some(t=>t.tile===a.tile&&t.carrier===a.carrier);
  }
  const c=g.cities.find(c=>c.id===a.city&&c.owner===p.id);
  if(!c)return false;
  if(a.type==='purchase')return a.fortress===undefined&&cityPurchases(g,p,c).some(r=>r.item===a.item&&r.currency==='gold'&&r.available);
  if(a.type==='trade')return !!tradeQuote(g,p,c,tradeDestination(g,a.targetCity));
  return a.type==='produce'&&typeof a.item==='string'&&buildable(g,p,c,a.item,a.tile);
}

// Legacy snapshots before turn mode have no cursor. Do not guess a new
// seat for a round that has already applied part of its economy.
export function validSavedTurnOrder(g){
  const t=g.turnOrder;
  return t==null||t.version===1&&t.round===g.turn&&Array.isArray(t.order)&&t.order.length>0&&
    new Set(t.order).size===t.order.length&&t.order.every(id=>Number.isInteger(id)&&!!g.players?.[id])&&
    Number.isInteger(t.index)&&t.index>=0&&t.index<t.order.length;
}

// Human games use discrete nation turns. Seconds remain an internal compatibility clock,
// advanced exactly once per completed round, never by wall time or presentation playback.
export class GameSimulation extends RealtimeSimulation {
  constructor(game,options={}){
    const saved=game.turnOrder?game.units.map(u=>({id:u.id,acted:u.acted,moves:u.moves})):null;
    super(game,options);
    this.onNative=options.onNative||null;
    this.replayNative=options.replayNative||null;
    this.preserveTurnMode=options.preserveTurnMode===true;
    this.nativeDeadlineMs=Math.max(1,options.nativeDeadlineMs??5000);
    this.observationIsolated=options.observationIsolated===true;
    Object.assign(this.stats,{stale:0,reselected:0});
    if(saved)for(const old of saved){const u=game.units.find(u=>u.id===old.id);if(u)Object.assign(u,old);}
    if(game.settings.playMode==='turns'||game.players.some(p=>p.alive&&p.manual))this.enterTurns();
  }
  get turnBased(){return this.game.settings.playMode==='turns';}
  get autonomousTurns(){return this.turnBased&&this.game.settings.nativeTurns===true&&!this.game.players.some(p=>p.alive&&isDecisionSeat(p));}
  get activePlayer(){return this.game.turnOrder?.order[this.game.turnOrder.index];}
  // Settlement advances the cursor past the last seat before updating the
  // economy. Never retry a partially applied round as a fresh turn.
  get roundInterrupted(){
    const t=this.game.turnOrder;
    return this.turnBased&&!this.game.winner&&(!t||t.round!==this.game.turn||!Number.isInteger(t.index)||!this.game.players[this.activePlayer]);
  }
  assertRoundReady(){
    if(this.roundInterrupted)throw Error('回合结算中断，请读取上一次正常存档。');
  }
  enterTurns(){
    this.pause();const g=this.game;
    if(!g.turnOrder){
      // Cancel uncommitted legacy realtime work; reserved nuclear ammunition is refunded once.
      for(const entity of [...g.units,...g.cities]){if(entity.activity?.nuclearReserved){const p=g.players[entity.owner];if(p)returnWarhead(p,entity.activity.action);}delete entity.activity;}
      g.realtime.queues={};g.settings.playMode='turns';
      const first=g.players.find(p=>p.alive&&isDecisionSeat(p))?.id??g.players.find(p=>p.alive)?.id;
      const order=g.players.filter(p=>p.alive).map(p=>p.id),i=order.indexOf(first);
      g.turnOrder={version:1,round:g.turn,order:[...order.slice(i),...order.slice(0,i)],index:0};
      for(const entity of [...g.units,...g.cities])for(const key of ['cooldownUntil','moveUntil','attackUntil','healUntil','supportUntil'])delete entity[key];
      this.beginPlayer();
    }else{
      if(!validSavedTurnOrder(g))throw Error('Invalid saved turn order.');
      if(!this.preserveTurnMode&&g.settings.nativeTurns!==true&&!g.players.some(x=>x.alive&&isDecisionSeat(x))){delete g.turnOrder;g.settings.playMode='realtime';this.phase=null;super.ready();this.onChange();return;}
      g.settings.playMode='turns';
    }
    this.phase='human';this.onChange();
  }
  setControl(player,manual){
    if(this.turnBased&&this.phase==='ai')throw Error('请等待当前文明完成回合。');
    if(manual&&this.turnBased&&this.activePlayer!==player.id)throw Error('请在该文明的回合接管。');
    this.pause();this.game.realtime.queues[player.id]=[];if(!manual)for(const u of this.game.units.filter(u=>u.owner===player.id)){delete u.moveOrder;delete u.stance;}
    assignController(player,manual?'human':'native',{bump:true});
    if(manual){
      if(!this.turnBased)this.enterTurns();
      else if(this.activePlayer!==player.id)throw Error('请在该文明的回合接管。');
    }else if(this.game.settings.nativeTurns!==true&&!this.game.players.some(p=>p.alive&&isDecisionSeat(p))){
      delete this.game.turnOrder;this.game.settings.playMode='realtime';this.phase=null;super.ready();
    }
    this.onChange();
  }
  beginPlayer(){
    const g=this.game;
    for(const u of g.units.filter(u=>u.owner===this.activePlayer)){if(u.zocUntil!==undefined&&u.zocUntil<=g.realtime.time)delete u.zocUntil;u.moves=movementAllowance(g,u);u.acted=(u.cooldownUntil||0)>g.realtime.time||!!UNITS[u.type].civilian&&movementBlocked(g,u);}
    // Sleep spends the issuing turn. Later turns reserve the fresh budget
    // behind the acted flag so waking cannot mint movement or healing.
    for(const u of g.units.filter(u=>u.owner===this.activePlayer&&u.stance==='sleep'))u.acted=true;
    // Fortified healing already runs at the economy boundary. Never pay it twice.
    for(const u of g.units.filter(u=>u.owner===this.activePlayer&&u.stance==='recover')){
      if(!u.fortified||u.hp>=maxUnitHp(u.type)||UNITS[u.type].domain==='air'&&!operationalAirBase(g,g.players[u.owner],u)){
        delete u.stance;
      }else{u.acted=true;u.moves=0;}
    }
    const alerts=g.units.filter(u=>u.owner===this.activePlayer&&u.stance==='alert');
    if(alerts.length){const ap=g.players[this.activePlayer],vis=new Set(ap.visible),hostiles=g.units.filter(e=>e.owner!==ap.id&&e.hp>0&&!UNITS[e.type].civilian&&atWar(g,ap.id,e.owner)&&vis.has(e.tile)&&unitDetected(g,e,ap.id));for(const u of alerts){const ut=g.map.tiles[u.tile],enemy=hostiles.some(e=>dist(ut,g.map.tiles[e.tile],g.map)<=3);if(enemy){delete u.stance;event(g,'military','警戒部队发现附近敌军，已唤醒等待命令。',ap.id,u.tile);}else u.acted=true;}}
    for(const c of g.cities.filter(c=>c.owner===this.activePlayer))c.attacked=false;
    const p=g.players[this.activePlayer];for(const u of g.units.filter(u=>u.owner===p.id&&u.moveOrder&&u.stance!=='explore'))advanceMoveOrder(g,p,u,a=>this.command(p,a));
    for(const u of g.units.filter(u=>u.owner===p.id&&u.stance==='explore'))advanceExploration(g,p,u,a=>this.command(p,a));
  }
  ready(){return this.turnBased?false:super.ready();}
  advance(seconds){if(!this.turnBased)return super.advance(seconds);}
  async plan(options){if(!this.turnBased)return super.plan(options);}
  pause(){if(this.running&&this.autonomousTurns)this.presentationPaused=true;super.pause();}
  play(){if(this.autonomousTurns){this.assertRoundReady();this.presentationPaused=false;this.running=true;this.onChange();return;}if(this.turnBased)throw Error('回合制对局请点击「结束回合」。');return super.play();}
  command(p,action){
    if(!this.turnBased)return this.enqueue(p,[action],{manual:true});
    if(p.id!==this.activePlayer||this.game.winner)throw Error('现在不是该文明的回合。');
    const g=this.game,u=g.units.find(u=>u.owner===p.id&&u.id===action?.unit),partner=u&&linkedPartner(g,u);
    if(u?.type==='trader'&&['route','explore'].includes(action.type))throw Error('商人只能更换驻地或建立商路。');
    if(action?.type==='recover'){
      if(!u||UNITS[u.type].civilian||u.hp<=0||u.hp>=maxUnitHp(u.type))throw Error('仅受伤的军事单位可以驻防至痊愈。');
      if(u.acted||u.moves<=0||u.activity||movementBlocked(g,u))throw Error('当前无法驻防。');
      applyAction(g,p,{type:'fortify',unit:u.id});
      delete u.moveOrder;u.stance='recover';
      this.onChange();return 0;
    }
    if(['alert','sleep','wake'].includes(action?.type)){
      if(!u)throw Error('单位不存在。');
      if(action.type==='wake'){
        const resting=u.stance==='sleep'||u.stance==='alert';
        if(resting&&u.moves>0&&!u.activity&&(u.cooldownUntil||0)<=g.realtime.time&&
            (u.moveUntil||0)<=g.realtime.time&&!movementBlocked(g,u))u.acted=false;
        if(u.moveOrder?.explore===true)delete u.moveOrder;
        delete u.stance;
      }else if(action.type==='sleep'){
        if(u.acted)throw Error('此单位不能进入休眠：本回合已行动。');
        const spec=UNITS[u.type];
        if(!spec.civilian&&u.moves>0&&(spec.domain!=='air'||g.map.tiles[u.tile]?.district?.item==='airport')){
          // Sleep remains available even where fortification is unavailable.
          try{applyAction(g,p,{type:'fortify',unit:u.id});}catch{}
        }
        u.stance='sleep';u.acted=true;u.moves=0;delete u.moveOrder;
      }else{
        if(UNITS[u.type].civilian)throw Error('此单位不能进入警戒：平民单位不可警戒。');
        if(u.acted)throw Error('此单位不能进入警戒：本回合已行动。');
        if(u.moves<=0)throw Error('此单位不能进入警戒：移动力已耗尽。');
        applyAction(g,p,{type:'fortify',unit:u.id});u.stance='alert';delete u.moveOrder;
      }
      this.onChange();return 0;
    }
    if(action?.type==='explore'){
      if(!u)throw Error('单位不存在。');const spec=UNITS[u.type];if(spec.domain==='air'||u.type==='envoy'||spec.religious)throw Error('此单位不能自动探索。');if(u.acted||u.moves<=0)throw Error('此单位本回合已行动，下回合开始自动探索。');
      delete u.moveOrder;u.stance='explore';advanceExploration(g,p,u,a=>this.command(p,a));this.stats.accepted++;this.onChange();return 0;
    }
    if(['route','cancelRoute'].includes(action?.type)){
      if(!u)throw Error('单位不存在。');if(action.type==='cancelRoute'){delete u.moveOrder;if(u.stance==='explore')delete u.stance;}
      else{const route=unitRoute(g,p,u,action.tile);if(!route||route.path.length<2)throw Error('已探索地图中没有可通行的路线。');delete u.stance;u.moveOrder={destination:action.tile,issuedTurn:g.turn};advanceMoveOrder(g,p,u,a=>this.command(p,a));}
      this.stats.accepted++;this.onChange();return 0;
    }
    // A separated partner may be asleep, cooling down or already spent.
    // Only a partner who actually moved can regain its remaining movement.
    const escort=action.type==='move'&&!action.detach&&partner&&partner.tile===u.tile?partner:null;
    applyAction(g,p,action);
    if(u&&!action.continueRoute){delete u.moveOrder;delete u.stance;}
    // Movement spends its actual budget; subsequent movement/attack is possible until exhausted.
    if(['move','separate'].includes(action.type))for(const unit of [u,escort])if(unit&&g.units.includes(unit))unit.acted=unit.moves<=0||!!UNITS[unit.type].civilian&&movementBlocked(g,unit);
    this.stats.accepted++;this.onChange();return 0;
  }
  enqueue(p,orders,options={}){
    if(!this.turnBased)return super.enqueue(p,orders,options);
    if(!Array.isArray(orders)||orders.length>128)throw Error('最多提交 128 条指令。');
    for(const action of orders)this.command(p,action);return 0;
  }
  async endTurn(player,{force=false,system=false}={}){
    const actor=this.game.players[player];
    const allowed=system?true:isDecisionSeat(actor);
    if(!this.turnBased||this.phase==='ai'||player!==this.activePlayer||!allowed)throw Error('无法结束当前回合。');
    const pending=this.game.cities.filter(c=>c.owner===player&&c.capturePending);if(pending.length&&!force)throw Error('请先决定保留或摧毁新占领的城市。');if(force)for(const c of pending)applyAction(this.game,this.game.players[player],{type:'keepCity',city:c.id});
    const g=this.game;this.phase='ai';this.onChange();
    try{
      let settled=0;
      for(let count=0;count<=g.players.length&&!g.winner;count++){
        if(this.advanceTurnCursor())settled++;
        if(g.winner||!g.turnOrder.order.length)break;
        const p=g.players[this.activePlayer];
        if(settled&&!g.players.some(x=>x.alive&&isDecisionSeat(x)))break;
        if(!p?.alive||isInactiveSeat(p))continue;
        if(isDecisionSeat(p))break;
        this.onChange();
        await this.runNativePlayer(p);
      }
    }finally{this.phase='human';this.onChange();}
  }
  advanceTurnCursor(){
    this.assertRoundReady();
    const g=this.game;
    const t=g.turnOrder;t.index++;
    if(t.index>=t.order.length){
      const before=g.players.map(p=>({id:p.id,gold:p.gold,faith:p.faith,science:p.scienceTotal,culture:p.cultureTotal,techs:[...p.techs],civics:[...p.civics],cities:g.cities.filter(c=>c.owner===p.id).length,population:g.cities.filter(c=>c.owner===p.id).reduce((n,c)=>n+c.population,0),units:g.units.filter(u=>u.owner===p.id).length}));
      g.realtime.time=Math.round((g.realtime.time+ECONOMY_PERIOD)*1000)/1000;g.realtime.nextEconomy=g.realtime.time+ECONOMY_PERIOD;
      finishTurn(g);t.round=g.turn;t.order=t.order.filter(id=>g.players[id].alive);t.index=0;
      // No unit orders after victory. Still deliver the final economy snapshot for autosave.
      if(!g.winner&&t.order.length)this.beginPlayer();
      this.onEconomy(before);this.onChange();
      return true;
    }
    this.beginPlayer();return false;
  }
  // Apply one decision pass. Returns whether another pass is worthwhile: something was accepted, or a
  // stale actor can still act and should be re-planned. Submitted rejections are logged but never retried
  // (a fresh observation would repeat them). An accepted order for an actor whose previous order went
  // stale counts as reselected.
  applyNativeBatch(p,orders,retry){
    const g=this.game,failed=new Set();let accepted=0;
    const readyToFortify=new Map(),legalAttacks=new Map(),borderRequests=new Set(),pendingStudy=new Set(),shared=new Set();
    const checkAttack=(unit,action)=>action.type==='attackCityState'
      ?cityStateAttackOrderFailure(g,p,unit,action):attackOrderFailure(g,p,unit,action);
    for(const action of orders){
      if(orders.length>1&&sharedOrders.has(action?.type)&&sharedOrderAvailable(g,p,action))shared.add(action);
      if((action?.type==='research'&&!p.techs.includes(action.item))||(action?.type==='civic'&&!p.civics.includes(action.item)))pendingStudy.add(action);
      if(action?.type==='openBorders'&&p.relations[action.player]?.status==='peace'&&!p.relations[action.player].openBorders)borderRequests.add(action);
      if(action?.type==='fortify'&&orders.length>1){
        const u=g.units.find(u=>u.id===action.unit&&u.owner===p.id&&u.hp>0&&!u.acted&&u.moves>0);
        if(u)readyToFortify.set(action,u);
      }
      if(action?.type!=='attack'&&action?.type!=='attackCityState')continue;
      const unit=g.units.find(u=>u.id===action.unit&&u.owner===p.id);
      if(unit&&!checkAttack(unit,action))legalAttacks.set(action,unit);
    }
    const report=(action,stage,reason,code)=>this.onRejected?.({stage,owner:p.id,type:action?.type,
      ...Object.fromEntries(['unit','city','targetUnit','targetCity','state','tile','player'].filter(key=>Number.isInteger(action?.[key])).map(key=>[key,action[key]])),
      ...(code?{code}:{}),reason,time:g.realtime.time});
    for(const action of orders){
      // Reaffirming a study with no path to clear cannot justify a new planning pass.
      // Keep explicit queue cancellations and preserve player-issued commands.
      if((action?.type==='research'||action?.type==='civic')&&action.item&&
        p[action.type]===action.item&&p[action.type+'Queue']===undefined)continue;
      const actor=action?.unit!==undefined?'u'+action.unit:action?.city!==undefined?'c'+action.city:null,stale=staleOrder(g,p,action);
      if(!stale&&accepted&&shared.has(action)&&!sharedOrderAvailable(g,p,action)){
        this.stats.stale++;
        if(actor)failed.add(actor);
        report(action,'stale','先前指令改变了行动条件，重新选择。','shared.conditionsChanged');
        continue;
      }
      // A linked move or an earlier formation order can consume a second unit's turn.
      const guard=readyToFortify.get(action);
      if(!stale&&accepted&&guard&&(guard.acted||guard.moves<=0)){
        this.stats.stale++;report(action,'stale','本批先前指令已用尽驻防单位的行动。','fortify.spent');continue;
      }
      const initialAttacker=legalAttacks.get(action);
      const changedAttack=!stale&&accepted&&initialAttacker?checkAttack(initialAttacker,action):null;
      if(stale||changedAttack){this.stats.stale++;if(actor)failed.add(actor);report(action,'stale',stale||changedAttack.reason,changedAttack?.code);continue;}
      // Great people, discoveries and conquest can finish research between orders in a single response.
      if(accepted&&pendingStudy.has(action)&&(action.type==='research'?p.techs:p.civics).includes(action.item)){
        this.stats.stale++;report(action,'stale','研究已在本批行动中完成。','research.completed');continue;
      }
      if(accepted&&borderRequests.has(action)&&p.relations[action.player]?.openBorders){
        this.stats.stale++;report(action,'stale','本批先前的外交行动已开放边境。','diplomacy.alreadyOpen');continue;
      }
      try{this.command(p,action);accepted++;if(actor&&retry.has(actor))this.stats.reselected++;}
      catch(error){this.stats.rejected++;report(action,'turn',error.message,error.code);}
    }
    retry.clear();for(const actor of failed)if(actor[0]==='c'||g.units.some(u=>'u'+u.id===actor&&!u.acted&&u.moves>0))retry.add(actor);
    return accepted>0||retry.size>0;
  }
  async runNativePlayer(p,canContinue=()=>true){
    const g=this.game,retry=new Set();
    // A nation finishes its own bounded decision passes before the next nation is observed.
    // One extra pass (four at most) re-plans actors whose orders went stale in the final pass.
    for(let pass=0;(pass<3||pass===3&&retry.size>0)&&!g.winner&&canContinue();pass++){
      if(!this.execute&&!this.replayNative)break;
      try{
        if(this.replayNative){
          const recorded=this.replayNative(p.id);
          if(!recorded)break;
          if(recorded.error)throw new Error(String(recorded.error));
          p.driver.calls++;p.driver.lastMs=0;p.driver.status='ready';p.driver.message='';
          p.memory=recorded.memory===undefined?null:recorded.memory;
          if(!this.applyNativeBatch(p,recorded.orders||[],retry))break;
          continue;
        }
        let timeout,expired=false;
        const decide=async()=>{
          // Yield projections can refresh worked-tile caches. A spectator
          // round must replay identically even when nobody requests a view.
          // The desktop worker already receives a detached world.
          const world=this.autonomousTurns&&!this.observationIsolated?restore(serialize(g)):g;
          const seat=world.players[p.id],obs=honorPromises(world,seat,await this.prepareObservation(world,seat));
          if(expired||this.disposed)throw Error('回合决策已取消。');
          const extra=developmentAIOrders(obs),committedFaith=extra.reduce((n,a)=>n+(a.hint?.faithCost||0),0);
          const response=await this.execute(p,{...obs,player:{...obs.player,committedFaith}});return {extra,response};};
        const {extra,response}=await (this.autonomousTurns?Promise.race([decide(),new Promise((_,reject)=>{
          timeout=setTimeout(()=>{expired=true;reject(new Error('原生 AI 回合决策超时。'));},this.nativeDeadlineMs);
        })]).finally(()=>clearTimeout(timeout)):decide());
        const combined=[...extra,...(response.orders||[])].slice(0,128);
        if(this.onNative){
          const orders=JSON.parse(JSON.stringify(combined));
          const memory=response.memory===undefined?null:JSON.parse(JSON.stringify(response.memory));
          this.onNative({seat:p.id,orders,memory,error:null});
          p.driver.calls++;p.driver.lastMs=response.ms;p.driver.status='ready';p.driver.message=response.stderr;p.memory=memory;
          if(!this.applyNativeBatch(p,orders,retry))break;
        }else{
          p.driver.calls++;p.driver.lastMs=response.ms;p.driver.status='ready';p.driver.message=response.stderr;p.memory=response.memory;
          if(!this.applyNativeBatch(p,combined,retry))break;
        }
      }catch(error){
        if(this.onNative&&!this.replayNative)this.onNative({seat:p.id,orders:[],memory:p.memory??null,error:String(error.message||error).slice(0,1500)});
        p.driver.calls++;p.driver.failures++;p.driver.status='error';p.driver.message=String(error.message||error).slice(0,1500);event(g,'driver',`${p.short} 驱动执行失败：${p.driver.message}`,p.id);break;
      }
    }
  }
  // Observe the active native seat before incrementing the cursor. This path
  // is only for explicit native spectator matches, never for human/agent seats.
  async stepNativeRound({continuous=false}={}){
    const g=this.game;
    if(!this.autonomousTurns||this.phase==='ai'||g.winner||this.disposed)throw Error('无法推进当前全 AI 回合。');
    this.assertRoundReady();
    if(!continuous)this.presentationPaused=false;
    const generation=this.generation,round=g.turn,visited=[];
    const canContinue=()=>!continuous||this.running&&this.generation===generation;
    this.phase='ai';this.onChange();
    try{
      for(let remaining=g.players.length;remaining>0&&!g.winner&&g.turn===round&&canContinue();remaining--){
        const p=g.players[this.activePlayer];
        if(p?.alive&&!isInactiveSeat(p)){
          visited.push(p.id);this.onChange();await this.runNativePlayer(p,canContinue);
          // Hold the published seat briefly at slow playback rates. No waiting
          // in single-step, benchmarks or replay. Keep pause and rate changes live.
          if(continuous&&!g.winner&&this.rate<1){
            this.onChange();
            let remainingMs=600,last=performance.now();
            while(remainingMs>0&&this.rate<1&&canContinue()){
              await new Promise(resolve=>setTimeout(resolve,Math.min(50,remainingMs/this.rate)));
              const now=performance.now();
              remainingMs-=(now-last)*this.rate;last=now;
            }
          }
        }
        if(!g.winner)this.advanceTurnCursor();
      }
      return {round,turn:g.turn,visited,winner:g.winner};
    }finally{this.phase='human';if(g.winner)this.pause();this.onChange();}
  }
  leaveTurns(){const g=this.game;if(!this.turnBased||g.settings.nativeTurns===true||this.phase==='ai'||g.winner||g.players.some(p=>p.alive&&isDecisionSeat(p)))return false;delete g.turnOrder;g.settings.playMode='realtime';this.phase=null;super.ready();this.onChange();return true;}
  get stalled(){const p=this.game.players[this.activePlayer];return this.turnBased&&!this.autonomousTurns&&this.phase!=='ai'&&!this.game.winner&&!(p?.alive&&isDecisionSeat(p));}
  async resume(){if(this.stalled)await this.endTurn(this.activePlayer,{force:true,system:true});}
  state(view=-1){
    if(!this.turnBased)return super.state(view);
    const autonomous=this.autonomousTurns;
    return {...super.state(view),mode:'turns',autonomous,roundInterrupted:this.roundInterrupted,running:autonomous&&this.running,presentationPaused:autonomous&&this.presentationPaused===true,turn:this.game.turn,activePlayer:this.activePlayer,phase:this.phase||'human',canEndTurn:view>=0&&view===this.activePlayer&&this.phase!=='ai'&&isDecisionSeat(this.game.players[view]),players:this.game.players.filter(p=>view<0||p.id===view).map(p=>({id:p.id,planning:this.phase==='ai'&&p.id===this.activePlayer,queued:0,active:0}))};
  }
}
