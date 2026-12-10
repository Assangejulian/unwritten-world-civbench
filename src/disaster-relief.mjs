// Competition records have no map coordinates and are gated by contact at issue.
import {gamePace} from './rules.mjs';

const VERSION=1, LIMIT=24, MAX_OPEN=6, CAP=500, STEPS=Object.freeze([25,50,100]);
const REWARDS=Object.freeze([30,15,5]);
const dict=o=>o&&typeof o==='object'&&!Array.isArray(o);
const inBounds=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
const alive=(g,id)=>g.players[id]?.alive===true;
const available=(g,entry,p)=>g.players[p.id]===p&&p.alive&&p.id!==entry.victim&&alive(g,entry.victim)&&entry.invited.includes(p.id)&&p.relations[entry.victim]?.status!=='war'&&!g.winner&&entry.result===null&&g.turn<entry.ends;
const ledgerOf=g=>g.climate?.relief;
const race=(entry)=>Object.entries(entry.donations).filter(([,d])=>d.amount>0).sort((a,b)=>b[1].amount-a[1].amount||a[1].last-b[1].last||+a[0]-+b[0]);
const goalMet=entry=>entry.total>=entry.target;

export function reportDisasterDamage(g,disaster,losses,emit){
 if(!g.climate?.enabled||g.winner)return;
 for(const [victim,damage] of losses){
  if(damage<24||!alive(g,victim))continue;
  const p=g.players[victim],invited=g.players.filter(q=>q.id!==victim&&q.alive&&q.met.includes(victim)&&p.met.includes(q.id)&&q.relations[victim]?.status!=='war').map(q=>q.id);
  if(!invited.length)continue;
  let ledger=ledgerOf(g);
  const cooldown=Math.max(8,Math.round(15*gamePace(g).factor));
  if(ledger?.entries.some(e=>e.victim===victim&&(e.source===disaster.id||!e.result||g.turn-e.ends<cooldown)))continue;
  if(ledger?.entries.filter(e=>!e.result).length>=MAX_OPEN)continue;
  ledger=g.climate.relief??={version:VERSION,nextId:1,entries:[]};
  const target=Math.min(250,Math.max(50,Math.ceil(damage/3)*5));
  const entry={id:ledger.nextId++,source:disaster.id,victim,invited,start:g.turn,ends:g.turn+Math.max(6,Math.round(15*gamePace(g).factor)),target,total:0,choices:{},donations:{},result:null};
  ledger.entries.push(entry);
  if(ledger.entries.length>LIMIT)ledger.entries.splice(ledger.entries.findIndex(row=>row.result),1);
  emit?.(g,'disasterRelief',`${p.short} 发起灾后援助委托。`,victim,null,invited);
 }
}

export function settleDisasterRelief(g,emit){
 for(const entry of ledgerOf(g)?.entries||[]){
  if(entry.result||alive(g,entry.victim)&&g.turn<entry.ends)continue;
  const funded=alive(g,entry.victim)&&goalMet(entry),ranks=race(entry).filter(([id])=>alive(g,+id));
  const award=funded?ranks.slice(0,REWARDS.length).map(([id],i)=>({player:+id,favor:REWARDS[i]})):[];
  entry.result={status:funded?'funded':alive(g,entry.victim)?'shortfall':'closed',turn:g.turn,award};
  for(const {player,favor} of award){const p=g.players[player];p.diplomaticFavor=Math.min(1e7,(p.diplomaticFavor||0)+favor);}
  emit?.(g,'disasterRelief',funded?'灾后援助已达目标，外交支持已发放。':'灾后援助已结束。',entry.victim,null,entry.invited);
 }
}

export function disasterReliefActions(g,p,{native=false}={}){
 const actions=[];
 for(const entry of ledgerOf(g)?.entries||[]){
  if(!available(g,entry,p))continue;
  const {id}=entry,relief=id,choice=entry.choices[p.id],donated=entry.donations[p.id];
  if(!choice){
   if(!native||p.gold>=130)actions.push({type:'joinDisasterRelief',relief,choice:'join',hint:{utility:94}});
   if(!native)actions.push({type:'joinDisasterRelief',relief,choice:'decline'});
  }else if(choice==='join'&&donated?.last!==g.turn){
   const steps=STEPS.filter(amount=>amount+(donated?.amount||0)<=CAP&&p.gold-(native?100:0)>=amount);
   if(native){const amount=steps.findLast(n=>n<=Math.max(25,entry.target-entry.total));if(amount)actions.push({type:'donateDisasterRelief',relief,amount,hint:{goldCost:amount,utility:Math.min(136,80+amount/2)}});}
   else for(const amount of steps)actions.push({type:'donateDisasterRelief',relief,amount,hint:{goldCost:amount}});
  }
 }
 return native?actions.sort((a,b)=>(b.hint?.utility||0)-(a.hint?.utility||0)).slice(0,1):actions;
}

export function applyDisasterRelief(g,p,a,emit){
 if(!['joinDisasterRelief','donateDisasterRelief'].includes(a.type))return false;
 const entry=Number.isSafeInteger(a.relief)&&ledgerOf(g)?.entries.find(e=>e.id===a.relief);
 if(!entry||!available(g,entry,p))throw Error('灾后援助委托不可用。');
 if(a.type==='joinDisasterRelief'){
  if(!['join','decline'].includes(a.choice)||entry.choices[p.id])throw Error('不能重复选择是否参加。');
  entry.choices[p.id]=a.choice;
 }else{
  const r=entry.donations[p.id];
  if(entry.choices[p.id]!=='join'||!STEPS.includes(a.amount)||r?.last===g.turn||p.gold<a.amount||(r?.amount||0)+a.amount>CAP)throw Error('募捐金额、余额或操作状态无效。');
  const victim=g.players[entry.victim];
  p.gold-=a.amount;victim.gold+=a.amount;
  entry.donations[p.id]={amount:(r?.amount||0)+a.amount,last:g.turn};entry.total+=a.amount;
  emit?.(g,'disasterRelief',`${p.short} 提供了 ${a.amount} 金币的灾后援助。`,p.id,null,[entry.victim]);
 }
 return true;
}

export function disasterReliefView(g,view){
 const p=g.players[view],options=p?disasterReliefActions(g,p):[];
 return (ledgerOf(g)?.entries||[]).filter(e=>!p||e.victim===view||e.invited.includes(view)).slice(-LIMIT).reverse().map(e=>{
  const donors=race(e).map(([id,d],i)=>({id:+id,amount:d.amount,rank:i+1}));
  const known=id=>!p||id===p.id||p.met.includes(id);
  return {id:e.id,recipient:e.victim,recipientName:g.players[e.victim].short,start:e.start,ends:e.ends,remaining:Math.max(0,e.ends-g.turn),target:e.target,total:e.total,
   choice:p?e.choices[view]??null:null,donated:p?e.donations[view]?.amount||0:0,rank:p?donors.find(d=>d.id===view)?.rank??null:null,
   ...(p?{options:options.filter(a=>a.relief===e.id).map(({hint,...a})=>a)}:{}),
   result:e.result?{status:e.result.status,turn:e.result.turn,award:e.result.award.filter(a=>known(a.player))}:null,
   ...(e.result||!p?{ranks:donors.filter(d=>known(d.id))}:{})};
 });
}

export function validateDisasterRelief(g){
 const ledger=ledgerOf(g);if(ledger===undefined)return;
 const invalid=()=>{throw Error('Invalid disaster relief ledger.');};
 const player=id=>inBounds(id,0,g.players.length-1);
 if(!dict(ledger)||ledger.version!==VERSION||!inBounds(ledger.nextId,1,Number.MAX_SAFE_INTEGER)||!Array.isArray(ledger.entries)||ledger.entries.length>LIMIT)invalid();
 let last=0,active=0;
 for(const e of ledger.entries){
  if(!dict(e)||!inBounds(e.id,last+1,ledger.nextId-1)||!inBounds(e.source,1,g.climate.nextId-1)||!player(e.victim)||!inBounds(e.start,1,g.turn)||!inBounds(e.ends,e.start+6,e.start+45)||!inBounds(e.target,50,250)||e.target%5||!Array.isArray(e.invited)||!e.invited.length||e.invited.some(id=>!player(id)||id===e.victim)||new Set(e.invited).size!==e.invited.length||!dict(e.choices)||!dict(e.donations))invalid();
  last=e.id;
  const invitationKey=id=>String(+id)===id&&e.invited.includes(+id);
  if(Object.entries(e.choices).some(([id,choice])=>!invitationKey(id)||!['join','decline'].includes(choice)))invalid();
  if(Object.entries(e.donations).some(([id,d])=>!invitationKey(id)||e.choices[id]!=='join'||!dict(d)||!inBounds(d.amount,25,CAP)||d.amount%25||!inBounds(d.last,e.start,Math.min(g.turn,e.ends-1))))invalid();
  if(e.total!==Object.values(e.donations).reduce((sum,d)=>sum+d.amount,0))invalid();
  if(e.result===null){active++;continue;}
  const r=e.result;
  if(!dict(r)||!['funded','shortfall','closed'].includes(r.status)||!inBounds(r.turn,e.start,g.turn)||(r.status!=='closed'&&r.turn<e.ends)||!Array.isArray(r.award)||r.award.length>REWARDS.length||r.status!=='funded'&&r.award.length>0||r.status==='funded'&&!goalMet(e)||new Set(r.award.map(a=>a?.player)).size!==r.award.length||r.award.some((a,i)=>!dict(a)||!e.invited.includes(a.player)||!e.donations[a.player]||a.favor!==REWARDS[i]))invalid();
 }
 if(active>MAX_OPEN)invalid();
}
