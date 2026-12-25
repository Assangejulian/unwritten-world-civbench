// Line engravings extend the existing brass-and-parchment interface.
import {controlGlyph} from './ui-b/ui-b-icons.js';
const paths={
 alert:'M12 2l9 5v7c0 5-9 9-9 9S3 19 3 14V7z M12 7v8 M12 18v1',
 recover:'M12 2l9 5v7c0 5-9 9-9 9S3 19 3 14V7z M12 8v8 M8 12h8',
 sleep:'M19 14A7.5 7.5 0 0 1 10 5a7.5 7.5 0 1 0 9 9z M14 4h4l-4 4h4',
 explore:'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20 M15.5 8.5l-2 5-5 2 2-5z M12 2v2 M12 20v2 M2 12h2 M20 12h2',
 unit:'M12 2l2.1 7.9L22 12l-7.9 2.1L12 22l-2.1-7.9L2 12l7.9-2.1z M12 8.5v7 M8.5 12h7',
 pantheon:'M7 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0 M7 10L1 4v5l5 5 M17 10l6-6v5l-5 5 M2 10l4 7 M22 10l-4 7 M9 19l3 3 3-3',
 capture:'M2 22h20 M4 22V10l8-6 8 6v12 M8 22v-7h8v7 M3 10h18 M7 10v3 M17 10v3 M12 4V1h7l-2 2-5 1',
 defense:'M3 22C2 9 8 3 20 4 M15 1l6 3-4 6 M3 22l7-7',
 upgrade:'M4 17l8-9 8 9 M4 10l8-9 8 9 M12 10v13',
 promotion:'M12 1l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z',
 work:'M3 22L20 3 M15 2l7 7 M3 3l18 18 M1 7l6-6 M17 23l6-6',
 jump:'M2 21Q12-14 22 21 M16 16l6 5 1-8',
 research:'M8 2h8 M10 2v8L3 22h18l-7-12V2 M7 16h10',
 congress:'M2 21h20 M4 10h16 M5 10v9 M12 10v9 M19 10v9 M2 7l10-5 10 5',
 age:'M6 21V8a6 6 0 0 1 12 0v13z M6 7l-5 2 4 12 M18 7l5 2-4 12 M12 7l1 3 3 1-3 1-1 3-1-3-3-1 3-1z',
 governor:'M6 13V4Q12 0 18 4V13M3 10H5L7 15H17L19 10H21M5 15H19M6 15L17 22M18 15L7 22M9 7Q9 10 12 11Q15 10 15 7',
 envoy:'M2 5H22V18H16M8 18H2ZM2 5L10 12M22 5L14 12M12 11a3 3 0 1 1 0 6a3 3 0 1 1 0-6M10 17L9 22L12 20L15 22L14 17',
 trade:'M2 4H5L8 16H19L22 8H6M10 21a2 2 0 1 1 0-4a2 2 0 1 1 0 4M18 21a2 2 0 1 1 0-4a2 2 0 1 1 0 4M10 5H19L16 2M11 11V14M16 11V14',
 civic:'M3 8l9-6 9 6 M3 10h18 M5 10v11 M12 10v11 M19 10v11 M2 22h20',
 end:'M6 2h12 M6 22h12 M7 2c0 5 5 6 5 10s-5 5-5 10 M17 2c0 5-5 6-5 10s5 5 5 10 M9.5 19h5',
 battle:'M3 3l18 18 M4 1l-3 3 5 5 3-3 M21 3L3 21 M20 1l3 3-5 5-3-3'
};
export const taskIcon=kind=>kind==='production'?controlGlyph(kind):`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[kind]||paths.unit}"/></svg>`;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

export function incomingBattles(previous,game,view){
 if(!previous||previous.id!==game.id||previous.visuals?.epoch!==game.visuals?.epoch||previous.visuals?.view!==game.visuals?.view)return [];
 const last=previous.visuals?.sequence||0,alerts=new Map();
 for(const e of game.visuals?.events||[]){if(e.id<=last)continue;let victim;
  if(['hurt','death'].includes(e.kind)&&e.actor.owner===view)victim=e.actor;
  else if(e.kind==='attack'&&e.target?.owner===view&&e.actor.owner!==view)victim=e.target;
  if(!victim)continue;const key=(victim.type==='city'?'c:':'u:')+victim.id,old=alerts.get(key);alerts.set(key,{id:e.id,tile:victim.tile,unit:victim.id,name:victim.name||victim.type,dead:e.kind==='death'||old?.dead,damage:(old?.damage||0)+(e.kind==='hurt'?e.damage||0:0)});
 }
 const eventId=Math.max(0,...(previous.events||[]).map(e=>e.id||0));for(const e of game.events||[])if(e.id>eventId&&e.type==='capture'&&e.player===view)alerts.set('capture:'+e.id,{id:e.id,tile:e.tile,name:'平民单位',captured:true});
 return [...alerts.values()].slice(-12).map(a=>({...a,turn:game.turn}));
}

// The first task may introduce the view. After that, an automatic unit task never
// moves the camera: finishing a move, a new turn, or the orb advancing to another
// unit leaves the player where they are. Capture, production and defense still focus.
// Cycle buttons and the task button pass manual=true.
export function shouldMoveCameraToTask(previous,task,manual){
 if(manual||!previous)return true;
 return task.kind!=='unit'&&task.kind!=='trade';
}
// End-turn summary of unresolved decisions, most important first (the player may still end the turn).
const TASK_RANK={capture:0,defense:1,age:2,pantheon:3,production:4,research:5,civic:6,congress:7,governor:8,envoy:9,trade:10,unit:11},TASK_NAMES={capture:'城市处置',defense:'城防威胁',age:'时代献礼',pantheon:'万神殿',production:'城市生产',research:'选择科技',civic:'选择市政',congress:'大会投票',governor:'总督',envoy:'派遣使节',trade:'贸易路线',unit:'单位待命'};
export function pendingSummary(tasks){const counts=new Map();for(const t of tasks)counts.set(t.kind,(counts.get(t.kind)||0)+1);return '结束回合 · 未处理：'+[...counts].sort((a,b)=>(TASK_RANK[a[0]]??99)-(TASK_RANK[b[0]]??99)).map(([k,n])=>(TASK_NAMES[k]||k)+(n>1?' ×'+n:'')).join('、');}
export class PlayerTaskDock{
 constructor(root,ctx){this.ctx=ctx;this.root=root;this.data=null;this.key='';this.loading=null;this.index=0;this.stamp='';this.battles=[];root.className='pt-dock';root.id='player-task-dock';root.hidden=true;}
 sync(){
  const {game,session,view,menuShown}=this.ctx.state(),human=session?.role!=='observer'&&session?.role!=='host'&&view>=0&&game?.players[view]?.manual&&session?.mode==='turns';
  document.getElementById('app').classList.toggle('player-controls',human);this.root.hidden=!human||menuShown;
  const identity=[game?.id,session?.world,view,game?.visuals?.epoch].join(':');if(this.identity!==identity){this.identity=identity;this.seenEnvoys=null;this.seenTrades=new Map();this.data=null;this.key='';this.index=0;this.battles=[];this.focusStamp='';this.focusTask=null;this.stamp='';}
  if(!human){this.data=null;this.key='';return;}
  // The dock is hidden at the title and disabled while AI seats resolve.
  // Fetch the final revision once control returns to the player.
  if(menuShown)return;
  if(session.busy){this.render();return;}
  const key=[game.id,session.world,session.revision,view].join(':');if(this.key!==key&&!this.loading){this.key=key;this.loading=this.ctx.api('tasks?view='+view).then(data=>{const now=this.ctx.state();if(this.key===key&&data.game===now.game.id&&data.world===now.session.world&&data.player===now.view){this.filterEnvoys(data,now);this.filterTrades(data);const currentTask=this.data?.tasks[this.index],current=currentTask?.id,newTurn=this.taskTurn!==now.game.turn,rank=t=>TASK_RANK[t?.kind]??99,urgent=data.tasks.findIndex(t=>(t.kind==='capture'||rank(t)<rank(currentTask))&&!this.data?.tasks.some(old=>old.id===t.id)),same=data.tasks.findIndex(t=>t.id===current);this.taskTurn=now.game.turn;this.data=data;
    // A new turn starts at the most important decision; a newly appeared, more important task takes over the orb.
    this.index=newTurn?0:urgent>=0?urgent:same>=0?same:Math.min(this.index,Math.max(0,data.tasks.length-1));this.render();this.focusCurrent();}}).catch(()=>{this.key='';}).finally(()=>{this.loading=null;if(key!==[this.ctx.state().game.id,this.ctx.state().session.world,this.ctx.state().session.revision,this.ctx.state().view].join(':'))this.sync();});}
  this.render();this.focusCurrent();
 }
 // The engine owns eligibility. The dock remembers the reserve and recipients
 // already reviewed, independent of the current turn and unrelated revisions.
 filterEnvoys(data,{game,view},review=false){
  const cs=game.cityStates,reserve=cs?.reserves?.find(r=>r.player===view)?.envoys||0;
  const eligible=new Set((cs?.states||[]).filter(s=>s.capturedBy===null&&!s.razed&&!this.ctx.cityStateEnvoyBlock(s,view,reserve)).map(s=>s.id));
  const prior=this.seenEnvoys;
  const seen=review||!!prior&&reserve<=prior.reserve&&[...eligible].every(id=>prior.eligible.has(id));
  this.seenEnvoys=seen?{reserve,eligible}:null;
  if(data)data.tasks=data.tasks.filter(t=>t.kind!=='envoy'||!seen&&eligible.has(t.state));
 }
 // Dismiss a reviewed opportunity until a new merchant, route or slot appears.
 filterTrades(data){
  if(!data.active)return;
  const pending=new Set(data.tasks.filter(t=>t.kind==='trade').map(t=>t.id));
  for(const id of this.seenTrades.keys())if(!pending.has(id))this.seenTrades.delete(id);
  data.tasks=data.tasks.filter(t=>{
   if(t.kind!=='trade')return true;
   const prior=this.seenTrades.get(t.id);
   if(!prior)return true;
   if(prior.title===t.title&&prior.tile===t.tile&&(t.vacancies||0)<=(prior.vacancies||0))return false;
   this.seenTrades.delete(t.id);return true;
  });
 }
 reviewedEnvoys(){
  this.filterEnvoys(this.data,this.ctx.state(),true);
  this.index=Math.min(this.index,Math.max(0,(this.data?.tasks.length||0)-1));
  this.render();
 }
 focusCurrent(manual=false){
  const {game,session,menuShown}=this.ctx.state();if(menuShown||!this.data?.active||session.busy||document.querySelector("dialog[open]"))return;
  const tasks=this.data.tasks,current=tasks[this.index];
  if(['age','governor','envoy'].includes(current?.kind))return;
  const task=current?.tile!==undefined?current:tasks.find(t=>t.tile!==undefined);if(!task)return;const stamp=[game.id,game.turn,task.id].join(":");
  if(!shouldMoveCameraToTask(this.focusTask,task,manual)){this.focusStamp=stamp;this.focusTask={id:task.id,kind:task.kind};return;}
  if(this.focusStamp===stamp&&!manual)return;this.focusStamp=stamp;this.focusTask={id:task.id,kind:task.kind};this.ctx.focusTask(task);
 }
 render(){
  const {game,session,view,selection}=this.ctx.state(),data=this.data,tasks=data?.tasks||[],task=tasks[this.index],unit=selection?.type==='unit'?game.units.find(u=>u.id===selection.id&&u.owner===view):null;
  this.battles=this.battles.filter(a=>a.turn<=game.turn&&game.turn-a.turn<3);
  const quick=unit?(data?.unitActions?.[unit.id]||[]).filter(a=>['alert','sleep','recover','explore','wake','cancelRoute'].includes(a.action?.type)||a.command==='trainVeteran').filter((a,i,all)=>a.command!=='trainVeteran'||all.findIndex(v=>v.command==='trainVeteran')===i):[];
  // Transport revisions alone do not change the task UI or justify replacing focused controls.
  const {revision:transportRevision,...taskState}=data||{};
  const stamp=JSON.stringify([taskState,unit?.id,session.busy,session.canEndTurn,this.index,this.battles.at(-1)]);if(this.stamp===stamp)return;this.stamp=stamp;
  const disabled=session.busy||!session.canEndTurn,endDisabled=disabled||tasks.some(t=>t.kind==='capture'),icon=task?.kind||'end';
  this.root.innerHTML=`${this.battles.length?`<button class="pt-battle" title="定位最近受袭地点">${taskIcon('battle')}<span>${this.battles.at(-1).captured?'单位被俘':this.battles.at(-1).dead?'单位阵亡':'部队受袭'}</span></button>`:''}<div class="pt-quick">${quick.map((a,i)=>`<button data-pt-quick="${i}" ${a.command==='trainVeteran'?'data-unit-panel="trainVeteran"':''} aria-label="${esc(a.label)}" ${disabled?'disabled':''}>${taskIcon(a.icon)}</button>`).join('')}</div><div class="pt-mainrow">${tasks.length>1?'<button class="pt-cycle" data-pt-cycle="-1" aria-label="上一个待办">'+controlGlyph('prev')+'</button>':''}<button class="pt-main k-${icon}" ${disabled?'disabled':''} aria-label="${esc(task?.title||'结束回合')}">${taskIcon(icon)}<span>${esc(task?.title||'结束回合')}<small>${tasks.length?(this.index+1)+' / '+tasks.length:''}</small></span></button>${tasks.length>1?'<button class="pt-cycle" data-pt-cycle="1" aria-label="下一个待办">'+controlGlyph('next')+'</button>':''}</div>${tasks.length?`<button class="pt-end" title="${esc(pendingSummary(tasks))}" aria-label="${esc(pendingSummary(tasks))}" ${endDisabled?'disabled':''}>${taskIcon('end')}<b class="pt-end-count">${tasks.length}</b></button>`:''}<div class="pt-choices"></div>`;
  this.root.querySelector('.pt-main').onclick=()=>task?this.open(task):this.ctx.endTurn();this.root.querySelector('.pt-end')?.addEventListener('click',()=>this.ctx.endTurn());
  this.root.querySelectorAll('[data-pt-cycle]').forEach(b=>b.onclick=()=>{this.index=(this.index+Number(b.dataset.ptCycle)+tasks.length)%tasks.length;this.render();this.focusCurrent(true);});
  this.root.querySelectorAll('[data-pt-quick]').forEach(b=>b.onclick=()=>this.perform(unit,quick[Number(b.dataset.ptQuick)]));
  this.root.querySelector('.pt-battle')?.addEventListener('click',()=>this.ctx.focusBattle(this.battles.at(-1)));
 }
 async perform(unit,item){this.ctx.selectUnit(unit.id);if(item.action)await this.ctx.act(item.action);else if(item.command==='trainVeteran')this.ctx.promote(unit);else await this.ctx.command(unit,item.command,item.item);}
 open(task){
  if(task.modal){this.ctx.modal(task.modal,task);return;}
  if(task.city)this.ctx.selectCity(task.city);else if(task.unit)this.ctx.selectUnit(task.unit);
  if(task.kind==='trade'){
   const identity=this.identity;
   return Promise.resolve(this.ctx.trade(task)).then(opened=>{
    if(opened!==true||identity!==this.identity||!this.data)return;
    this.seenTrades.set(task.id,task);
    this.filterTrades(this.data);
    this.index=Math.min(this.index,Math.max(0,this.data.tasks.length-1));
    this.render();
   });
  }
  else if(task.kind==='production')this.ctx.workshop(task.city);
  else if(task.kind==='defense')this.ctx.cityAttack(task.city);
  else if(task.kind==='unit'){
   const unit=this.ctx.state().game.units.find(u=>u.id===task.unit);if(!unit)return;
   const special=task.actions.find(a=>a.action?.type==='found');if(special)this.render();else this.ctx.command(unit,'move');
  }else if(task.kind==='capture'){
   const area=this.root.querySelector('.pt-choices');area.innerHTML=task.choices.map((c,i)=>`<button data-pt-choice="${i}" ${c.disabled?'disabled':''} title="${esc(c.reason)}">${esc(c.label)}</button>`).join('');
   area.querySelectorAll('[data-pt-choice]').forEach(b=>b.onclick=()=>this.ctx.act(task.choices[Number(b.dataset.ptChoice)].action));
  }
 }
 notify(alerts){if(!alerts.length)return;this.battles=[...this.battles,...alerts].slice(-16);this.stamp='';this.render();}
}
