import {setupOpponents} from './opponent-picker.js';
import {PATRON_SITES,patronSiteAllowed,canShareUnitTile,DISTRICT_VARIANTS,districtVariant,FORT_RELIEF} from '/rules.mjs';
import {t as localizedText} from './i18n.js';
import {mountVictoryNotice,victoryIcon} from './victory-notice.js';
import {loadMapFx,MAP_FX_STORAGE} from './map-effects.js';
import {mountMenuSettings} from './menu-settings.js';
import {cityOwnerView,unitFactionName} from './city-owner-view.js';
import {ruleHelp} from './rule-help.js';
import {congressOpeningLabel} from '/congress.mjs';
import {createSpaceRaceWarnings} from '/space-race.js';
import {createMissionTheater} from './space-missions.js';
import {confirmConstructionClearance,dismissConstructionConsent} from './construction-consent.js';
import {mountTrackLibrary,updateTrackLibrary} from './audio-library.js';
import {mountModelApiSetup} from './model-api-setup.js';
import {createStrikeLens,aimStrike} from './strike-lens.js';
import {VICTORY_NAMES} from '/victory-rules.mjs';
import {mountMatchHistory,mountMatchHistoryButton,showResultShortcut} from './match-history.js';
import {estimateResearch} from '/research-estimate.mjs';
import {landButton,orderArt} from './order-art.js';
import {updateUnitDock,openRankings,refreshRankings,mountRankingsButton} from './civ-hud.js';
import {combatPanel,warDeclaration,unitCare} from './unit-orders.js';
import {markMarchStop,marchHint} from './march-presentation.js';
import {PlayerPlanning} from './player-planning.js';
import {mountMapTacks} from './map-tacks.js';
import {PlayerTaskDock,incomingBattles} from './player-tasks.js';
import {engineerButtons} from './engineer-actions.js';
import {controlGlyph} from './ui-b/ui-b-icons.js';
import {installGameTimeLabels} from './game-time.js';
import {mountCityWorkshop,workshopIcon,DISTRICT_YIELD} from './city-workshop.js';
import {mountHarnessSetup} from './harness-setup.js';
import {leaderInsignia} from './leader-insignia.js';
import {mountCourt,mountGovernors} from './imperial-council.js';
import {mountWorldSystems} from './world-archive.js';
import {mountReligionCouncil} from './religion-council.js';
import {GREAT_PEOPLE} from '/heritage-data.mjs';
import {createDesk,abacus,wireBeads} from './dispatch.js';
import {restoreWreck} from './cabinet.js';
import {mountHeritage,focusGreatPerson,focusCabinet} from './heritage-panel.js';
import {hasBuilding} from '/unique-content.mjs';
import {nuclearOrigin,traditionIndex,WORLD_RAINFALL,RESOURCE_ABUNDANCE} from '/rules.mjs';
import {religionMarkup,cityReligionMarkup} from './religion-panel.js';
import {mountCongress} from './congress-panel.js';
import {cityStateEnvoyBlock,movementStepLimit,unitUpkeep,cityDamageMultiplier,MAX_CIVILIZATIONS,civilizationTemplate,selectLeaderKeys,purchaseCost,cityDefense,WALL_TIERS,districtStatus,civilizationEra,improvementName,AGE_BONUSES,AGE_TIERS} from '/rules.mjs';
import {CIVS,MAP_SIZES,ERAS,TECHS,CIVICS,UNITS,BUILDINGS,WONDERS,PROJECTS,PRODUCTION,TERRAINS,RESOURCES,resourceImprovement,IMPROVEMENTS,POLICIES,GOVERNMENTS,RELIGIONS,NATURAL_WONDERS,YIELD_LABELS,YIELD_KEYS,isWater,dist,GAME_SPEEDS,AGE_BASE_PERIODS,productionCost,calendarYear,improvementFor,canChop,harvestSpec,canRemoveImprovement,chopTechnology,featureWork,cityGrowth,NATIONAL_POLICIES,NATIONAL_STRATEGIES,LEADERS,DEFAULT_LEADER_KEYS,leaderFor} from '/rules.mjs';
import {UNIT_SYMBOLS,unitGlyph,R,SQ,DEFAULT_ZOOM} from './map.js';
import {cityBannerGrowth} from './city-label.js';
import {actionReceipt,markCommandPending} from './action-feedback.js';
import {formatLeaderIdentity,leaderBadgeHtml} from '/leader-badge.mjs';
import {LazyMapRenderer} from './lazy-map.js';
import {historicalNation,NATIONAL_TRADITIONS} from '/nations.mjs';
import {GameAudio,TRACKS} from './audio.js';
import {bindSoundControls} from './sound-controls.js';
import {diplomacyMarkup,wireDiplomacy} from './diplomacy-panel.js';
import {PeaceNegotiation} from './peace-negotiation.js';
import {createUnitPanels} from './unit-panels.js';
import {veteranMarkup} from './veterans.js';
import {AGENDAS,agendaIcon} from './national-agendas.js';
import {VETERAN_TRAITS,VETERAN_RANK_XP} from '/rules.mjs';
import {ForcePanel} from './force-panel.js';
import {rememberedCityLines} from './city-memory.js';
import {mergeStateDelta} from './state-sync.js';
import {createModelObserver} from './model-observer.js';
import {tileYieldPerspective} from './tile-yields.js';
import {createClimatePanel} from './climate-panel.js';
import {createSpectatorReplay} from './spectator-replay.js';
import {mountUpdaterPanel} from './updater-panel.js';
import {yieldAmounts,yieldArt} from './yield-art.js';
import {marketCrest,tradeProgress,bindLedger,missionPortrait,missionMark} from './field-panels.js';
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),safeColor=c=>/^#[0-9a-f]{3,8}$/i.test(String(c||''))?c:'#b78b3a',icon=name=>`<svg aria-hidden="true"><use href="#i-${name}"/></svg>`,fmt=n=>Number(n||0).toLocaleString('zh-CN',{maximumFractionDigits:1});
let diplomacySecond=-1,courtTarget=null,imperialStamp='',imperialView=null,modelApiSeat=null;
let game=null,session=null,selectedPlayer=0,selection=null,view=-1,drivers=[],activeModal=null,orderMode=null,polling=false,actionBusy=false,shownWinner=null,started=false,modalTab='relations',toastTimer,orderRequest=0,menuShown=false,setupLobbyTimer=null,setupStarting=false,envMatchUnsaved=false,activeSetupDispose=null,activeUpdateDispose=null;
const isOperator=()=>!!sessionStorage.getItem('hex-civ-host');
function downloadJson(filename,text){const blob=new Blob([text],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
const startupQuery=new URLSearchParams(location.search),startupAccess=startupQuery.get('access');
// Old shared links may carry a retired style choice; it never changes the only presentation.
if(startupQuery.has('ui')){startupQuery.delete('ui');history.replaceState(null,'',location.pathname+(startupQuery.toString()?'?'+startupQuery.toString():'')+location.hash);}
if(startupAccess){sessionStorage.setItem('hex-civ-access',startupAccess);startupQuery.delete('access');history.replaceState(null,'',location.pathname+(startupQuery.toString()?'?'+startupQuery.toString():'')+location.hash);}
const setupHash=new URLSearchParams((location.hash||'').replace(/^#/,''));
const setupCap=setupHash.get('setup');
if(setupCap&&/^[A-Fa-f0-9]{16,128}$/.test(setupCap)){sessionStorage.setItem('hex-civ-host',setupCap);setupHash.delete('setup');const rest=setupHash.toString();history.replaceState(null,'',location.pathname+location.search+(rest?'#'+rest:''));}
if(/^-?\d+$/.test(startupQuery.get('view')??''))view=Number(startupQuery.get('view'));
let refreshWaiter=Promise.resolve(),pollTimer,mutationDone=Promise.resolve();
let commandTrigger=null;
const pendingCommands=new Map();
const gameTimeLabels=installGameTimeLabels(()=>session);
const syncVictoryThreat=mountVictoryNotice($('victory-threat'));
const renderer=new LazyMapRenderer($('map'),$('minimap'),selectTile,hoverTile);
renderer.onFrameDelay=recordDelay;
const mapTacks=mountMapTacks({root:$('app'),canvas:$('map'),renderer,context:()=>({game,session,view,menuShown}),cancelOrder});
const movementReplay=createSpectatorReplay({root:$('movement-replay'),renderer,describe:({turn,actor})=>{
  const player=game.players.find(p=>p.id===actor.owner),name=actor.greatPersonName||UNITS[actor.type]?.name||'单位';
  return {color:safeColor(player?.color),label:`R${turn} · ${player?.short||'单位'} ${name} #${actor.id}`};
}});
let viewGeneration=0,spectatorVisibilityGeneration=0;
function setGameView(next){
  if(view!==next)missions.reset();
  if(view!==next){dismissHover();setUnitDetails(false);syncVictoryThreat(null);mapTacks.suspend();view=next;viewGeneration++;renderer.marchOrder=null;renderer.orderPreview=null;movementReplay.invalidate();renderer.clearMovementPresentation(next);}
  return viewGeneration;
}
function canWatchLeaders(){
  if(!game||!session||session.role==='seat'||game.visuals?.view!==view)return false;
  if(session.role==='observer'||session.role==='host')return true;
  return session.mode==='turns'?session.autonomous===true:!game.players.some(p=>p.alive&&p.manual);
}
function watchLeader(id){
  if(!canWatchLeaders()||menuShown||activeModal||!Number.isInteger(id))return;
  if(id!==-1&&(!game.players[id]?.alive||!identityKnown(game.players[id])))return;
  return changePerspective(id===view?-1:id,true);
}
async function changePerspective(next,portrait=false){
  if(session?.role==='seat')return;
  const previous=view,selected=selectedPlayer,world=game.id;
  cancelOrder();
  const transition=setGameView(next);
  selection=null;
  if(next>=0)selectedPlayer=next;
  // Fetch an authorized full snapshot before recentering or drawing the new POV.
  await refresh(true);
  if(transition!==viewGeneration||game.id!==world)return;
  if(game.visuals?.view!==view){
    selectedPlayer=selected;
    setGameView(previous);
    renderAll();
    return;
  }
  if(!portrait){if(view>=0)focusPlayer(view);else renderer.fit();return;}
  if(view>=0){
    const home=game.cities.find(c=>c.owner===view&&c.isCapital)||game.cities.find(c=>c.owner===view)||game.units.find(u=>u.owner===view);
    if(home)renderer.focus(home.tile);
  }else toast('已返回全知视角');
}
const audio=new GameAudio(recordDelay);
const missions=createMissionTheater(renderer,audio);
const playArchiveTab=bindSoundControls(audio);
function onArchiveTab(tab,previous){
  if(tab==='states'&&view>=0&&selectedPlayer===view)taskDock.reviewedEnvoys();
  playArchiveTab?.(tab,previous);
}
const desk=createDesk($('app'),{audio,renderer,locate:tile=>{cancelOrder();renderer.focus(tile);},
 canInterrupt:()=>!activeModal&&!menuShown&&!orderMode&&!actionBusy&&!game?.winner&&!document.documentElement.classList.contains('b4-codex-open'),
 openTrade:async({home,unit,route,index})=>{
  if(!canControl(selectedPlayer)&&!route)return toast('当前文明由 AI 管理');
  if(!home&&!unit&&game.settings?.traderRules)return toast('商路尚有空位，需要一名待命商人');
  await tradeDialog(home||null,unit||null,{route,index});
 }});
const climatePanel=createClimatePanel({getSnapshot:()=>game,focusTile:tile=>{cancelOrder();renderer.focus(tile);},artBase:'/assets/climate/',canAct:()=>canControl(view),sendRelief:action=>act(action,view)});
const taskRoot=document.createElement('section');$('app').append(taskRoot);
const unitPanels=createUnitPanels({
  state:()=>{
    if(menuShown||game?.winner||selection?.type!=='unit'||document.querySelector('dialog[open]'))return null;
    const unit=game.units.find(v=>v.id===selection.id);
    if(!unit||!canControl(unit.owner))return null;
    return {unit,game,world:game.id+':'+session.world+':'+game.turn,player:game.players[unit.owner],tile:game.map.tiles[unit.tile],units:game.units,turns:session.mode==='turns',esc};
  },
  prepare:()=>{cancelOrder();setUnitDetails(false);},
  submit:(a,owner)=>act(a,owner,{rethrow:true}),
  sound:kind=>void audio.openUnitPanel(kind)
});
const taskDock=new PlayerTaskDock(taskRoot,{cityStateEnvoyBlock,state:()=>({game,session,view,selection,menuShown}),api,act:a=>act(a,view),command:unitCommand,promote:u=>{selectTaskUnit(u.id);unitPanels.open('trainVeteran');},focusTask:t=>{if(t.city)selectTaskCity(t.city);else if(t.unit)selectTaskUnit(t.unit);},selectUnit:selectTaskUnit,selectCity:selectTaskCity,workshop:openCityWorkshop,modal:(n,task)=>{selectedPlayer=view;openModal(n,{task});},
 trade:task=>{
   selectedPlayer=view;
   if(task.command==='trainTrader')return openCityWorkshop(task.city,'production','trader');
   return tradeDialog(game.cities.find(c=>c.id===task.city),game.units.find(u=>u.id===task.unit));
 },cityAttack:id=>cityAttackMode(game.cities.find(c=>c.id===id)),endTurn:()=>mutate('end-turn',turnEnvelope({player:view,view})),focusBattle});
const planningLegend=document.createElement('div');planningLegend.id='settlement-legend';planningLegend.hidden=true;
planningLegend.innerHTML='<span data-site-tier="legal">可建城</span><span data-site-tier="unscored">待确认</span><span data-site-tier="blocked">不可建城</span><span data-site-tier="recommended">推荐城址</span>';$('app').append(planningLegend);
const planner=new PlayerPlanning({state:()=>({game,session,view,selection,renderer}),api,hint:text=>{$('order-hint').textContent=text;},legend:active=>{planningLegend.hidden=!active;}});
let battleTimer=null,battleQueue=[];
function selectTaskUnit(id){const u=game.units.find(u=>u.id===id);if(!u)return;cancelOrder();selectTile(game.map.tiles[u.tile],null,u);renderer.focus(u.tile);}
function selectTaskCity(id){const c=game.cities.find(c=>c.id===id);if(!c)return;cancelOrder();selection={type:'city',id:c.id,tile:c.tile};selectedPlayer=c.owner;renderer.focus(c.tile);renderAll();}
function focusBattle(alert){if(!alert||menuShown||view<0||!game.players[view]?.manual)return;renderer.focus(alert.tile);toast((UNITS[alert.name]?.name||alert.name||'己方单位')+(alert.captured?' 已被俘虏':alert.dead?' 已阵亡':' 遭到攻击')+(alert.damage?' · 损失 '+Math.round(alert.damage)+' 生命':''),true);}
function followBattles(previous,current){
  if(view<0||!current.players[view]?.manual||menuShown||previous?.id!==current.id||previous?.visuals?.epoch!==current.visuals?.epoch||previous?.visuals?.view!==current.visuals?.view||previous.turn>current.turn){
    clearTimeout(battleTimer);battleTimer=null;battleQueue=[];return;
  }
  const alerts=incomingBattles(previous,current,view);if(!alerts.length)return;
  taskDock.notify(alerts);battleQueue.push(...alerts);battleQueue=battleQueue.slice(-12);
  if(battleTimer)return;
  const next=()=>{
    while(battleQueue.length&&(battleQueue[0].turn>game.turn||game.turn-battleQueue[0].turn>=3))battleQueue.shift();
    const a=battleQueue.shift();if(a)focusBattle(a);
    battleTimer=battleQueue.length?setTimeout(next,1100):null;
  };
  next();
}

const forcePanel=new ForcePanel($('force-panel'),{api:(...a)=>api(...a),toast:(...a)=>toast(...a),refresh:()=>refresh(true),context:()=>({game,session,selectedPlayer,view,selection,canControl})});
const audience=new PeaceNegotiation({onSend:(from,to,terms,enemy)=>act({type:'sendEnvoy',player:to,terms,...(enemy!==undefined?{enemy}:{})},from,{rethrow:true}),onAnswer:(player,proposal,type)=>act({type,proposal},player,{rethrow:true}),onPause:()=>mutate('pause'),onControl:async player=>{if(!await mutate('control',{player,manual:true}))throw Error('接管失败。');focusPlayer(player);}});
const portrait=(leader,small=false)=>LEADERS.some(l=>l.key===leader.key)?`<img class="leader-${small?'avatar':'portrait'}" src="/assets/leaders/${leader.key}${small?'-small':''}.webp" alt="${esc(leader.name)}" width="${small?128:640}" height="${small?128:800}" decoding="async" ${small?'':'loading="lazy"'}>`:'';
function identityKnown(player){if(!player||!game)return false;if(view<0||player.id===view)return true;return !!game.players[view]?.met?.includes(player.id);}
function controllerOf(player){const found=(session?.controllers||game?.controllers||[]).find(item=>item.seat===player.id);return !found||found.known===false?null:found;}
function leaderLabel(player){return identityKnown(player)?formatLeaderIdentity(player.leader||'',controllerOf(player),{reveal:true}):'';}
function leaderMarkup(player){return identityKnown(player)?leaderBadgeHtml(player.leader||'',controllerOf(player),{reveal:true,esc}):'';}
function seedLabel(){return game?.settings?.seedHidden||game?.seed==null?'种子已隐藏':game.seed;}
function turnEnvelope(extra={}){return {...extra,...(session?.observationToken?{observation_token:session.observationToken,request_id:crypto.randomUUID()}:{})};}
const syncAudio=()=>{if(game)audio.sync(game,session,selectedPlayer,menuShown,renderer.instance,view);else audio.setMenuScene(menuShown);};
const spaceRaceWarning=createSpaceRaceWarnings();
let panels={left:innerWidth>760,right:innerWidth>760},phaseKey='';
try{const saved=JSON.parse(localStorage.getItem('hex-civilizations-panels'));if(typeof saved?.left==='boolean'&&typeof saved?.right==='boolean')panels=saved;}catch{}
function setPanel(side,open){panels[side]=open;renderPanels();try{localStorage.setItem('hex-civilizations-panels',JSON.stringify(panels));}catch{}}
function togglePanels(){const open=!(panels.left||panels.right);panels={left:open,right:open};setPanel('left',open);}
function renderPanels(){
  const council=$('council');
  council.classList.toggle('panel-hidden',!panels.left);council.setAttribute('aria-hidden',String(!panels.left));council.inert=!panels.left;
  if(!panels.right)setUnitDetails(false);
  else syncInspectorVisibility();
  const tab=$('left-panel-tab');
  tab.innerHTML=panels.left?controlGlyph('prev'):'文明'+controlGlyph('next');
  tab.setAttribute('aria-expanded',String(panels.left));tab.setAttribute('aria-label',(panels.left?'隐藏':'展开')+'文明面板');
  $('app').classList.toggle('panels-hidden',!panels.left&&!panels.right);$('app').classList.toggle('left-hidden',!panels.left);$('app').classList.toggle('right-hidden',!panels.right);$('council-toggle').setAttribute('aria-expanded',String(panels.left));$('toggle-panels').setAttribute('aria-pressed',String(!panels.left&&!panels.right));$('toggle-panels').setAttribute('aria-label',panels.left||panels.right?'隐藏两侧面板':'展开两侧面板');
}
function syncInspectorVisibility(){
  const panel=$('inspector'),visible=panels.right&&!!selection&&
    (selection.type!=='unit'||$('app').classList.contains('unit-details-open'));
  panel.classList.toggle('panel-hidden',!visible);
  panel.setAttribute('aria-hidden',String(!visible));panel.inert=!visible;
}
function setUnitDetails(open){
  if(open)unitPanels.close();
  if(open&&!panels.right)setPanel('right',true);
  $('app').classList.toggle('unit-details-open',open);
  $('civ-unit-dock')?.querySelector('[data-cud-details]')?.setAttribute('aria-expanded',String(open));
  if(!open)$('inspector').classList.remove('b-expanded');
  syncInspectorVisibility();
}
function clearSelection(){
  cancelOrder();dismissHover();selection=null;renderer.selected=null;renderAll();
}
function closeInspector(){
  if(selection?.type==='unit')setUnitDetails(false);
  else if(selection)clearSelection();
  else setPanel('right',false);
}
function addInspectorClose(){const head=$('inspector');if(!head)return;head.querySelector('[data-battlefield]')?.remove();head.querySelector('.climate-tile-notice')?.remove();head.querySelector('.natural-wonder-notice')?.remove();const climateTile=game?.map?.tiles[selection?.tile];if(climateTile&&!climateTile.hidden)head.querySelector('.inspector-body')?.insertAdjacentHTML('afterbegin',battlefieldMarkup(climateTile)+tileNaturalMarkup(climateTile)+tileClimateMarkup(climateTile));const close=document.createElement('button');close.className='selection-close inspector-close';close.setAttribute('aria-label','收起详情面板');close.title='收起详情面板';close.innerHTML=icon('close');close.onclick=closeInspector;head.append(close);}
// Local, bounded timings only. Never retain URLs, arguments, or player data.
const slowOperations=[];
function recordDelay(kind,start,duration,frame){
  if(duration<250||document.hidden)return;
  const sample={kind,turn:game?.turn,scene:menuShown?'menu':'map',busy:!!session?.busy,start:Math.round(start),ms:Math.round(duration)};
  if(frame){
    // Store only numeric timings, never URLs or script attribution.
    sample.scriptMs=Math.round((frame.scripts||[]).reduce((sum,s)=>sum+s.duration,0));
    if(frame.renderStart>0)sample.renderMs=Math.max(0,Math.round(start+duration-frame.renderStart));
    sample.blockingMs=Math.round(frame.blockingDuration);
  }
  slowOperations.push(sample);
  if(slowOperations.length>32)slowOperations.shift();
}
if(globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){
  new PerformanceObserver(list=>{for(const task of list.getEntries())recordDelay('main-thread',task.startTime,task.duration);}).observe({type:'longtask'});
}
if(globalThis.PerformanceObserver?.supportedEntryTypes?.includes('long-animation-frame')){
  new PerformanceObserver(list=>{for(const frame of list.getEntries())recordDelay('animation-frame',frame.startTime,frame.duration,frame);}).observe({type:'long-animation-frame'});
}
async function api(route,data){
  const start=performance.now();
  try{return await requestApi(route,data);}
  finally{recordDelay(route.split(/[/?]/,1)[0],start,performance.now()-start);}
}
async function requestApi(route,data){const headers={};const lobbyRoute=route==='lobby'||route.startsWith('lobby/')||route.startsWith('update/')||['compile','import-driver','set-driver'].includes(route);const access=sessionStorage.getItem(lobbyRoute?'hex-civ-host':'hex-civ-access');if(access)headers.Authorization='Bearer '+access;if(data!==undefined)headers['Content-Type']='application/json';const response=await fetch('/api/'+route,{headers,...(data===undefined?{}:{method:'POST',body:JSON.stringify(data)})});const result=await response.json();if(!response.ok)throw new Error(result.error||'操作失败。');if(route==='lobby/save-local'&&session?.match_id&&session.match_id===result.match_id)envMatchUnsaved=result.unsaved!==false;return result;}
function isolatedSaveMessage({turn,file,unsaved}){return `已保存第 ${turn} 回合：${file}${unsaved?'（仍有未保存的新进度）':''}`;}
function toast(message,error=false){clearTimeout(toastTimer);const el=$('toast');el.hidden=false;el.textContent=message;el.style.borderColor=error?'#cf8570':'#b9a16d';el.dataset.tone=error?'alert':'edict';el.setAttribute('aria-live',error?'assertive':'polite');if(el.showPopover){el.setAttribute('popover','manual');if(!el.matches(':popover-open'))el.showPopover();}if(error)void audio.feedback('error');toastTimer=setTimeout(()=>{if(el.hidePopover&&el.matches(':popover-open'))el.hidePopover();el.hidden=true;},error?7000:3500);}
function currentPlayer(){return game?.players.find(p=>p.id===selectedPlayer)||game?.players[0];}
const modelObserver=createModelObserver({onOpen:()=>setPanel('right',false),api,configure:seat=>{modelApiSeat=seat;void openModal('modelApi');},refresh,toast});
function renderManagedPlay(){modelObserver.update({game,session,view});}
function canControl(owner){return session?.role!=='observer'&&session?.role!=='host'&&view>=0&&owner===view&&owner===selectedPlayer&&currentPlayer()?.manual&&!session?.busy&&(session?.mode!=='turns'||session.activePlayer===owner&&session.phase!=='ai');}
let endgameViewKey=null,disposeMatchHistory=null;
const isEndgameModal=name=>name==='victory'||name==='matchHistory';
// A loaded save can share the game ID of a previous result. Changing
// spectator seats, on the other hand, must not announce it a second time.
function resultKey(g,s){
  const w=g?.winner;
  return w?JSON.stringify([g.id,s?.world_epoch??s?.world,w.player,w.type,w.turn,w.score]):null;
}
function resultViewKey(g,s){
  return g?.winner?JSON.stringify([resultKey(g,s),g.visuals?.view]):null;
}
function disposeEndgameModal(){
  disposeMatchHistory?.();disposeMatchHistory=null;endgameViewKey=null;
  if(isEndgameModal(activeModal))$('modal-body').replaceChildren();
}
async function refresh(force=false,freshRevision=false){
  const resumeSpectator=renderer.liveSpectatorSuspended&&!document.hidden&&!menuShown;
  if(polling){if(force||resumeSpectator){await refreshWaiter;return refresh(force,freshRevision);}return refreshWaiter;}
  const requestView=view,generation=viewGeneration,currentRequest=()=>generation===viewGeneration&&requestView===view;
  const visibilityGeneration=spectatorVisibilityGeneration;
  polling=true;let finishRefresh;refreshWaiter=new Promise(resolve=>{finishRefresh=resolve;});
  try{
    // The local host can deliver a fresh action or round as a delta. The
    // same seat and revision checks still apply if a poll got there first.
    const fresh=freshRevision&&!window.__matchHost;
    const route='state?view='+requestView+(requestView===-1?'&visualAppend=1':'')+(fresh?'&fresh=1':'');
    const deltaOk=(!force||fresh)&&!resumeSpectator&&game?.visuals?.view===requestView&&session;
    let response=await api(route+(deltaOk?'&since='+session.revision+'&game='+encodeURIComponent(game.id):''));
    if(!currentRequest())return;
    const oldGame=game,wasBusy=session?.busy,wasInterrupted=session?.roundInterrupted,oldClock=session?.time||0;
    if(response.delta){try{response.game=mergeStateDelta(game,response.delta,session?.revision,requestView);}catch{
      response=await api(route);if(!currentRequest())return;
    }}
    const servedView=response.session?.role==='seat'&&Number.isInteger(response.session.seat)?response.session.seat:requestView;
    if(response.game?.visuals&&response.game.visuals.view!==servedView)return;
    if(response.idle)missions.reset();
    if(response.idle){if(isEndgameModal(activeModal))closeModal();showResultShortcut($('app'),false);if(!menuShown&&!sessionStorage.getItem('hex-civ-access')){movementReplay.pausePlayback();menuShown=true;renderer.menuOpen=true;$('start-menu').hidden=false;$('app').classList.add('menu-open');}audio.setMenuScene(menuShown);if(new URLSearchParams(location.search).get('lobby')==='1'&&!window.__lobbyOpened){window.__lobbyOpened=true;openModal('setup');}return;}
    const changed=!!response.game&&(!response.delta||Object.keys(response.delta.fields).length>0||response.delta.tiles.length>0||!!response.delta.visualAppend);if(response.game)game=response.game;if(oldGame&&(oldGame.id!==game.id||oldGame.visuals?.view!==game.visuals?.view))cancelOrder();session=response.session;if(session?.role==='seat'&&Number.isInteger(session.seat)&&view!==session.seat){setGameView(session.seat);selectedPlayer=session.seat;}if(isEndgameModal(activeModal)&&endgameViewKey!==resultViewKey(game,session))closeModal();renderer.setSimulationState(session);movementReplay.sync(game,session,view);renderManagedPlay();if(selectedPlayer>=game.players.length)selectedPlayer=0;forcePanel.sync();
    if(changed){if(window.__matchHost&&session?.role&&isOperator())envMatchUnsaved=true;
      const start=performance.now();renderer.setState(game);recordDelay('map-update',start,performance.now()-start);
      // A foreground snapshot is a new live baseline, not a catch-up reel.
      // Earlier polls or a second hide/show cannot re-enable stale playback.
      if(resumeSpectator&&!response.delta&&visibilityGeneration===spectatorVisibilityGeneration&&!document.hidden&&!menuShown)renderer.setLiveSpectatorSuspended(false);
      climatePanel.update(game);followBattles(oldGame,game);if(selection?.type==='city'&&!game.cities.some(c=>c.id===selection.id)){const memory=(game.rememberedCities||[]).find(c=>c.id===selection.id);selection=memory?{type:'rememberedCity',id:memory.id,tile:memory.tile}:null;}if(selection?.type==='unit'){const unit=game.units.find(u=>u.id===selection.id);selection=unit?{type:'unit',id:unit.id,tile:unit.tile}:null;}if(!oldGame||oldGame.id!==game.id||force){renderAll();if(force&&['greatpeople','wonders'].includes(activeModal))renderModal();}else renderUpdatedPanels(oldGame,wasBusy);}else if(wasBusy!==session.busy)renderAll();refreshMemoryHover();
    const fort=game.map.tiles[selection?.tile]?.fort;
    if(fort&&reliefWait(fort,oldClock)!==reliefWait(fort))renderInspector();
    else if(selection?.type==='unit'){const unit=game.units.find(u=>u.id===selection.id);if(unit&&[unit.cooldownUntil,unit.moveUntil,unit.attackUntil,unit.supportUntil,['trainVeteran','heal','upgrade'].includes(unit.activity?.action.type)?unit.activity.ends:0].some(end=>end>oldClock&&Math.ceil(Math.max(0,end-oldClock))!==Math.ceil(Math.max(0,end-(session.time||0)))))renderInspector();}
    if(changed)desk.sync(game,currentPlayer(),view,oldGame,!menuShown&&view>=0);
    if(changed&&!menuShown){const stopped=markMarchStop(oldGame,game,view);if(stopped)toast(stopped.text,true);}
    if(oldGame&&oldGame.id===game.id&&game.congress?.current&&oldGame.congress?.current?.id!==game.congress.current.id&&!menuShown)toast('国际大会召开，点击顶部「大会」查看议题和投票。');
    if((changed||!oldGame)&&activeModal==='congress'&&(oldGame?.turn!==game.turn||oldGame?.players[view]?.diplomaticFavor!==game.players[view]?.diplomaticFavor||JSON.stringify(oldGame?.congress)!==JSON.stringify(game.congress)))renderCongress();
    if((changed||!oldGame)&&activeModal==='diplomacy'&&modalTab==='victories'&&(!oldGame||JSON.stringify(oldGame.players.map(o=>[o.id,o.victory,o.score,o.diplomaticFavor,o.diplomaticFavorIncome,o.diplomaticLedger]))!==JSON.stringify(game.players.map(o=>[o.id,o.victory,o.score,o.diplomaticFavor,o.diplomaticFavorIncome,o.diplomaticLedger]))))renderDiplomacy();
    if(changed||!oldGame)refreshRankings(rankingsContext());
    if(['audience','governors','worldsystems'].includes(activeModal)&&(changed||!oldGame||imperialView!==view)&&!$('modal-body').contains(document.activeElement)&&currentImperialStamp()!==imperialStamp)renderImperial();
    if(!menuShown){const warning=spaceRaceWarning(game,view,session);if(warning)toast(warning.text,warning.urgent);}
    if(session.roundInterrupted&&!wasInterrupted)toast('回合结算中断，请读取上一次正常存档。',true);
    missions.sync(game,session,view,menuShown);
    syncAudio();renderTransport();audience.update(game,session,{menuShown,activeModal,view,suppressAuto:true});
    if(!game.winner)shownWinner=null;
    else if(shownWinner!==resultKey(game,session)&&started&&!activeModal&&!menuShown&&
      !document.hidden&&!document.querySelector('dialog[open]')&&!missions.busy)await openModal('victory');
  }catch(e){if(currentRequest()){console.error('State refresh failed:',e.stack);toast(e.message,true);}}finally{polling=false;finishRefresh();}}
function act(action,player=selectedPlayer,options={}){
  const key=player+':'+JSON.stringify(action);if(pendingCommands.has(key))return pendingCommands.get(key);
  const request=performAction(action,player,options);pendingCommands.set(key,request);void request.finally(()=>pendingCommands.delete(key)).catch(()=>{});return request;
}
async function performAction(action,player,{rethrow=false,keepOrder=false}={}){
  if(!canControl(player)){toast('观察者无法下达国家命令。',true);if(rethrow)throw Error('Observer actions are disabled.');return;}
  const trigger=commandTrigger;commandTrigger=null;const finishFeedback=markCommandPending(trigger?.at>performance.now()-1500?trigger.button:null);let succeeded=false;
  while(actionBusy)await mutationDone;actionBusy=true;let finishMutation;mutationDone=new Promise(resolve=>finishMutation=resolve);
  try{
    const before=game,response=await api('action',turnEnvelope({player,action,view}));
    if(!keepOrder)cancelOrder();
    const lastRender=imperialRender;
    await refresh(true,true);
    if(lastRender===imperialRender&&['audience','governors','worldsystems'].includes(activeModal))renderImperial();
    if(activeModal==='religion'||activeModal==='tech'||activeModal==='civic'||activeModal==='congress'||activeModal==='diplomacy'||activeModal==='leaders'||activeModal==='greatpeople'||activeModal==='wonders')renderModal();const receipt=actionReceipt(action,before,game,player,!response.immediate?(session.running?'running':'paused'):false);if(!response.immediate||action.type!=='nuke'&&(!keepOrder||!['setCityWorkTile','setCityWorkFocus'].includes(action.type)))toast(receipt.message);void audio.receipt(action,receipt.tone,response.immediate);succeeded=true;return response;}catch(e){toast(e.message,true);if(rethrow)throw e;}finally{finishFeedback(succeeded);actionBusy=false;finishMutation();}}
async function mutate(route,data={}){while(actionBusy)await mutationDone;actionBusy=true;let finishMutation;mutationDone=new Promise(resolve=>finishMutation=resolve);renderTransport();schedulePoll(70);try{const result=await api(route,data);await refresh(true,route==='end-turn');return result;}catch(e){toast(e.message,true);}finally{actionBusy=false;finishMutation();renderTransport();schedulePoll(0);}}
async function pauseAutonomousTurns(){
  const world=session.world;
  try{
    await api('pause',{});
    if(session?.autonomous&&session.world===world){
      session={...session,running:false,presentationPaused:true};
      renderer.setSimulationState(session);renderTransport();
    }
  }catch(e){toast(e.message,true);}finally{schedulePoll(0);}
}
// Publish the current client snapshot for the Universe presentation.
// Shared command bridge: all presentation actions use existing legal entry points.
window.__hexUi={canWatchLeaders,watchLeader,act:(action,player)=>act(action,player),mutate:(r,d)=>mutate(r,d),api:(r,d)=>api(r,d),openModal:(n,opts)=>openModal(n,opts),openLeader:id=>openLeader(id),closeModal:()=>closeModal(),showStartMenu:()=>showStartMenu(),focusTile:t=>renderer.focus(t),selectTile:(t,unitId)=>{const tile=typeof t==='number'?game?.map.tiles[t]:t;if(!tile)return;const unit=Number.isInteger(unitId)?game.units.find(u=>u.id===unitId&&u.tile===tile.id):null;cancelOrder();selectTile(tile,null,unit||undefined);},toast:(m,e)=>toast(m,e),openOffer:id=>openAudience(id),canControl:o=>canControl(o),openWorkshop:(id,mode)=>openCityWorkshop(id,['production','gold','faith'].includes(mode)?mode:'production'),modal:()=>activeModal};
function emitRendered(){syncVictoryThreat(game.visuals?.view===view?game.victoryThreat:null);planner.sync();planner.syncMarch();taskDock.sync();syncWorkshopLauncher();if(activeModal==='cityWorkshop')renderCityWorkshop();window.__hexUiState={game,view,selectedPlayer,selection,session};window.dispatchEvent(new CustomEvent('hex:rendered',{detail:window.__hexUiState}));if(orderMode?.land)syncLandPurchase();}
function renderAll(){mapTacks.sync();renderer.setYieldPlayer(view>=0?game.players[view]:currentPlayer(),view);renderHeader();renderPlayers();renderInspector();renderResearch();renderEvents();renderer.selected=selection;renderer.dirty=true;emitRendered();}
function renderUpdatedPanels(previous,wasBusy){
  renderer.setYieldPlayer(view>=0?game.players[view]:currentPlayer(),view);
  if(renderer.strikeLens){
    const lens=renderer.strikeLens;
    if(game.turn!==orderMode.turn||(orderMode.city!==undefined&&!game.cities.some(c=>c.id===orderMode.city&&c.owner===selectedPlayer&&nuclearOrigin(game,c)===lens.origin))
      ||[...lens.targets.keys()].some(id=>game.map.tiles[id]?.visible===false||game.map.tiles[id]?.hidden))cancelOrder();
  }
  if(orderMode?.unit){const u=game.units.find(u=>u.id===orderMode.unit);if(!u||u.acted||u.tile!==orderMode.from)cancelOrder();}
  if(orderMode?.label==='fortRelief'&&orderMode.actions.some(a=>!game.units.some(u=>u.id===a.targetUnit&&u.tile===a.tile)))cancelOrder();
  const differs=read=>JSON.stringify(read(previous))!==JSON.stringify(read(game)),player=g=>g.players.find(p=>p.id===selectedPlayer)||g.players[0],yieldResearch=g=>{if(selection?.type!=='tile')return null;const p=tileYieldPerspective(g,g.map.tiles[selection.tile],view,player(g)).player;return [p.id,p.techs,p.civics];};
  if(differs(g=>{const p=player(g);return [g.turn,p.techs,p.civics,p.gold,p.faith,p.yields,p.resources,p.strategicStock,p.finance];}))renderHeader();
  if(wasBusy!==session.busy||differs(g=>[g.players.map(p=>[p.id,p.alive,p.manual,p.score,p.driver?.status]),g.cities.map(c=>c.owner),(g.rememberedCities||[]).map(c=>[c.id,c.owner])]))renderPlayers();
  if(differs(g=>{const p=player(g);return [g.turn,g.settings,p.research,p.civic,p.researchProgress,p.civicProgress,p.researchQueue,p.civicQueue,p.scienceBank,p.cultureBank,p.techs,p.civics,p.boosts,p.inspirations,p.yields];}))renderResearch();
  if(differs(g=>g.events))renderEvents();
  if(activeModal==='greatpeople'&&differs(g=>[player(g).greatPeople,g.greatPeople?.candidates])){
    const input=document.activeElement?.matches('[data-heritage-search]')?document.activeElement:null,caret=input?.selectionStart;
    if(!document.activeElement?.matches('.heritage-filters select')){renderModal();if(input){const next=document.querySelector('[data-heritage-search]');next?.focus();if(next&&caret!==null)next.setSelectionRange(caret,caret);}}
  }
  if(activeModal==='age'&&differs(g=>[player(g).age?.pending,player(g).age?.bonuses,player(g).manual]))renderModal();
  if(activeModal==='wonders'&&differs(g=>[g.wonders,Object.values(g.wonders||{}).map(w=>g.map.tiles[w.tile]?.pillaged)]))renderModal();
  if(wasBusy!==session.busy||differs(g=>[selection,selection?.type==='unit'?g.units.find(u=>u.id===selection.id):selection?.type==='city'?g.cities.find(c=>c.id===selection.id):selection?.type==='rememberedCity'?(g.rememberedCities||[]).find(c=>c.id===selection.id):g.map.tiles[selection?.tile],selection?.type==='unit'?g.map.tiles[g.units.find(u=>u.id===selection.id)?.tile]:null,selection?.type==='tile'?g.cities.find(c=>c.id===g.map.tiles[selection?.tile]?.territoryCity):null,player(g).manual,player(g).gold,player(g).faith,player(g).finance,yieldResearch(g),selection?.type==='rememberedCity'||g.map.tiles[selection?.tile]?.fort?g.turn:null]))renderInspector();
  const prevSel=renderer.selected?`${renderer.selected.type}:${renderer.selected.id??''}:${renderer.selected.tile??''}`:'';
  const nextSel=selection?`${selection.type}:${selection.id??''}:${selection.tile??''}`:'';
  renderer.selected=selection;
  if(prevSel!==nextSel||!renderer.gpu)renderer.dirty=true;else renderer.unitFrame=true;
  emitRendered();
}
function signed(n){return Number(n)<0?'−'+fmt(Math.abs(n)):'+'+fmt(n);}
function financeMarkup(p){const f=p.finance;if(!f)return '';return '<section class="military-finance"><div>金币收入 <b>'+fmt(f.grossGold)+'</b> / 周期</div><div>军饷 <b>'+fmt(f.salary)+'</b> ＋ 装备维护 <b>'+fmt(f.maintenance)+'</b> ＝ 军费 <b>'+fmt(f.upkeep)+'</b></div><div>在役及待造部队预计军费 <b>'+fmt(f.projectedUpkeep)+'</b> / 周期</div><p>'+(f.arrears>0?'欠饷 '+fmt(f.arrears)+' 金币 · 连续欠饷 '+f.unpaidPeriods+' 周期。持续欠饷 2 周期开始逐步遣散，4 周期起可能叛变。':'军费已计入净收入；国库为零且收入足够支付军费时，不会欠饷。')+'</p></section>';}
function mobileFinanceMarkup(p){return '<div class="mobile-finance">'+financeMarkup(p)+'</div>';}
function renderHeader(){
  const suppliesOpen=document.querySelector('.empire-supplies')?.open;
  const conference=document.querySelector('[data-modal=congress]');if(conference){conference.querySelector('span').textContent=game.congress?.current?'大会 •':'大会';conference.title=game.congress?.current?'国际大会正在投票':'国际大会与有效决议';}

  const p=currentPlayer(),era=Math.max(0,...(p.techs||[]).map(k=>TECHS[k]?.era||0),...(p.civics||[]).map(k=>CIVICS[k]?.era||0));$('era').textContent=ERAS[era];$('turn').textContent=String(game.turn).padStart(3,'0');const year=calendarYear(game);$('year').textContent=year<0?`公元前 ${Math.abs(year)} 年`:`公元 ${year} 年`;
  $('empire-yields').setAttribute('aria-label',p.name+' · 全文明总产出');
  $('empire-yields').innerHTML=['science','culture','gold','faith'].map(k=>`<div class="empire-yield" title="${esc(p.name)} · ${YIELD_LABELS[k]}${k==='gold'&&p.finance?' · 军饷 '+fmt(p.finance.salary)+' ＋ 维护 '+fmt(p.finance.maintenance)+' · 欠饷 '+fmt(p.finance.arrears):''}">${yieldArt(k)}<strong>${p.yields?`${k==='gold'?fmt(p.gold):k==='faith'?fmt(p.faith):'+'+fmt(p.yields[k])}`:'—'}</strong><small>${!p.yields?'情报未知':k==='gold'||k==='faith'?`每周期 ${signed(p.yields[k])}`:`${YIELD_LABELS[k]} / 周期`}</small></div>`).join('')+`<details class="empire-supplies"><summary>${esc(p.short)} · 资源与军费 ${p.resources?'▾':'情报未知'}<small>${Object.entries(RESOURCES).filter(([,r])=>r.category==='strategic').map(([key,r])=>r.icon+' '+(p.strategicStock?.items?.[key]?fmt(p.strategicStock.items[key].stock):p.resources?fmt(p.resources[key]||0):'—')).join(' · ')}</small></summary><div class="resource-popover">${financeMarkup(p)}${p.yields?'<div>食物 +'+fmt(p.yields.food)+' · 生产 +'+fmt(p.yields.production)+' / 周期</div>':''}<div class="strategic-supplies">${Object.entries(RESOURCES).filter(([,r])=>r.category==='strategic').map(([key,r])=>'<span>'+r.icon+' '+r.name+' <b>'+(p.strategicStock?.items?.[key]?fmt(p.strategicStock.items[key].stock):p.resources?fmt(p.resources[key]||0):'—')+'</b></span>').join('')}</div><p>${p.strategicStock?'战略储备：每处有效供应每周期累积，训练、购买、升级消耗储备。':'有效供应：已改良且未被掠夺的资源，加上外交进口，扣除出口承诺。非每周期累积库存。'}</p>${p.resources?'<div>奢侈资源：'+Object.entries(p.resources).filter(([key])=>RESOURCES[key]?.category==='luxury').map(([key,n])=>RESOURCES[key].name+' '+n).join(' · ')+'</div>':''}</div></details>`;
  if(suppliesOpen)document.querySelector('.empire-supplies').open=true;
}
function rosterCityLabel(p){
  if(!p.alive)return '已覆灭';
  if(view>=0&&p.id!==view&&!game.players[view].met?.includes(p.id))return '尚未相遇';
  const cities=[...game.cities,...(game.rememberedCities||[])].filter(c=>c.owner===p.id).length;
  return (view>=0&&p.id!==view?'已知 ':'')+cities+' 座城市';
}
function renderPlayers(){
  const sorted=game.players.filter(identityKnown).sort((a,b)=>(b.score||0)-(a.score||0)||a.id-b.id);$('civilization-count').textContent=`${game.players.filter(p=>p.alive).length} 个文明`;
  $('players').innerHTML=sorted.map(p=>`<button class="player-row ${p.id===selectedPlayer?'active':''} ${p.alive?'':'eliminated'}" style="--civ:${safeColor(p.color)}" data-player="${p.id}" title="${esc(identityKnown(p)?p.description:p.name)}"><span class="player-sigil">${identityKnown(p)?portrait(leaderFor(p),true)||`<span>${esc(p.symbol)}</span>`:`<span>${esc(p.symbol)}</span>`}</span><span><strong>${esc(p.name)}</strong>${leaderMarkup(p)}<small><i class="driver-indicator ${p.driver?.status==='error'?'error':''}"></i>${p.manual&&(view<0||p.id===view)?'由你指挥':rosterCityLabel(p)}</small></span><span class="score">${p.score??'—'}<small>分数</small></span></button>`).join('');
  $('players').querySelectorAll('[data-player]').forEach(b=>b.onclick=()=>focusPlayer(Number(b.dataset.player)));
  const old=$('perspective').value;$('perspective').innerHTML='<option value="-1">全知观战</option>'+game.players.map(p=>`<option value="${p.id}">${identityKnown(p)?esc(p.short):'未相遇文明 '+(p.id+1)}视野</option>`).join('');$('perspective').value=String(view);$('perspective').disabled=session?.role==='seat';
  $('takeover').querySelector('span').textContent=currentPlayer().manual?'交还电脑':'接管所选文明';$('takeover').disabled=!currentPlayer().alive||session.busy||!!session.role;
}
function focusPlayer(id){selectedPlayer=id;desk.sync(game,currentPlayer(),view,null,false);syncAudio();cancelOrder();const city=game.cities.find(c=>c.owner===id&&c.isCapital)||game.cities.find(c=>c.owner===id),unit=game.units.find(u=>u.owner===id),memory=(game.rememberedCities||[]).find(c=>c.owner===id&&c.isCapital)||(game.rememberedCities||[]).find(c=>c.owner===id);if(city){selection={type:'city',id:city.id,tile:city.tile};renderer.focus(city.tile);}else if(memory){selection={type:'rememberedCity',id:memory.id,tile:memory.tile};renderer.focus(memory.tile);}else if(unit){selection={type:'unit',id:unit.id,tile:unit.tile};renderer.focus(unit.tile);}else selection=null;renderAll();}
function acknowledgeUnit(unit){
  if(unit)void audio.selectUnit(unit,()=>selection?.type==='unit'&&selection.id===unit.id);
}
function selectTile(tile,event,hitUnit,inspect=false){
  dismissHover();
  if(orderMode?.land){
    if(!event)cancelOrder();
    else {
      if((event.button===0||event.pointerType==='touch')&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&!event.shiftKey)void purchaseLand(tile);
      return;
    }
  }
  if(event&&mapTacks.pick(event))return;
  // Touch keeps tap targeting. Mouse orders use the secondary button.
  const isLeftClick=event?.button===0&&event.pointerType!=='touch';
  if(orderMode?.placement){
    const active=orderMode.placement,other=event&&game.cities.find(c=>c.tile===tile.id&&c.owner===active.owner&&c.id!==active.city);
    if(!event||other)cancelOrder(); // Search, unit switches, and another friendly city leave the placement mode.
    else if(event.button===0||event.pointerType==='touch'){submitCityPlacement(tile);return;}
  }
  if(orderMode&&event&&(isLeftClick||event.pointerType==='touch')&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.shiftKey){
    const order=targetOrder(tile,hitUnit);
    if(isStrike(order)){strike(order.command);return;}
  }
  if(isLeftClick)cancelOrder();
  if(orderMode){const choices=orderMode.actions.filter(a=>a.tile===tile.id);if(choices.length){const picked=choices[0],{hint,...command}=picked.command||picked;if(isStrike(command))return;if(command.type==='nuke'&&hint?.neutral){toast('涉及中立方');return;}if(command.type==='nuke'&&((hint?.friendlyUnits||0)+(hint?.friendlyCities||0)+(hint?.friendlyFacilities||0)>0)&&!confirm('此次核打击将波及己方 '+hint.friendlyUnits+' 支部队和 '+hint.friendlyCities+' 座城市及 '+(hint.friendlyFacilities||0)+' 处设施，仍然发射？'))return;const reopen=orderMode.reopenWorkshop;void Promise.resolve(act(command)).then(()=>{if(reopen!==undefined&&!activeModal)openCityWorkshop(reopen);});return;}toast('请选择高亮的可用地块。');return;}
  if(event&&(event.ctrlKey||event.metaKey)&&forcePanel.toggleAt(tile,hitUnit))return;
  const remembered=(game.rememberedCities||[]).find(c=>c.tile===tile.id),city=tile.hidden?null:game.cities.find(c=>c.tile===tile.id),units=tile.hidden?[]:game.units.filter(u=>u.tile===tile.id);
  // One click away dismisses a command. Once inspecting ground, clicking
  // a different hex goes straight to that hex, and a second click closes it.
  const plain=!hitUnit&&!units.length&&!city&&!remembered;
  if(isLeftClick&&selection&&plain&&(selection.type!=='tile'||selection.tile===tile.id)){clearSelection();return;}
  if(tile.hidden&&!remembered){if(selection)clearSelection();return;}
  if(isLeftClick&&hitUnit&&hitUnit.owner===view&&selection?.type==='unit'&&selection.tile===tile.id&&(tile.district?.item==='airport'||hitUnit.carrierId!==undefined)&&UNITS[hitUnit.type].domain==='air'){
    const planes=units.filter(v=>v.owner===view&&v.carrierId===hitUnit.carrierId&&UNITS[v.type].domain==='air');
    const index=planes.findIndex(v=>v.id===selection.id);
    if(index>=0&&planes.length>1)hitUnit=planes[(index+1)%planes.length];
  }
  if(isLeftClick&&renderer.settlementLens&&selection?.type==='unit'&&(hitUnit?.id===selection.id||!hitUnit&&units.length===1&&units[0].id===selection.id)){
    clearSelection();return;
  }
  if(hitUnit)selection={type:'unit',id:hitUnit.id,tile:hitUnit.tile};
  else if(units.length&&(!city||event?.shiftKey)){const index=selection?.type==='unit'&&selection.tile===tile.id?(units.findIndex(u=>u.id===selection.id)+1)%units.length:0,u=units[index];selection={type:'unit',id:u.id,tile:tile.id};}
  else if(city)selection={type:'city',id:city.id,tile:tile.id};else if(remembered)selection={type:'rememberedCity',id:remembered.id,tile:remembered.tile};else selection={type:'tile',tile:tile.id};
  const owner=hitUnit?.owner??city?.owner??remembered?.owner??units[0]?.owner??tile.owner;if(owner>=0&&!forcePanel.ids.size&&(view<0||owner===view)&&(!currentPlayer().manual||!session.running||view<0))selectedPlayer=owner;
  modelObserver.close(false);setPanel('right',true);renderAll();
  if(event&&selection?.type==='city')void audio.accent('desk-hall',.72);
  if((event||inspect)&&selection?.type==='tile')void audio.selectPlot(tile,()=>selection?.type==='tile'&&selection.tile===tile.id);
  if(selection?.type==='unit'){
    const unit=game.units.find(v=>v.id===selection.id);
    acknowledgeUnit(unit);
    if((isLeftClick||event?.pointerType==='touch')&&unit&&unit.owner===view&&canControl(view)){
      const canMarch=session.mode==='turns'&&UNITS[unit.type].domain!=='air'&&unit.type!=='trader';
      const canAim=!UNITS[unit.type].civilian&&!unit.acted&&unit.moves>0;
      if(canMarch||canAim)void unitCommand(unit,'move');
    }
  }
}
function unitStateLabel(u){if(u.stance==='recover')return '驻防至痊愈';if(u.stance==='sleep')return '休眠待命 · 跳过回合待办';if(u.stance==='explore')return '自动探索 · 每回合走向未探索区域';if(u.stance==='alert')return '警戒待命 · 发现附近敌军时唤醒';if(u.moveOrder){const t=game.map.tiles[u.moveOrder.destination];return '连续行军 · 目的地 '+(t&&!t.hidden?t.q+', '+t.r:'已知地块')+' · 己方回合自动续走';}if(u.activity?.action.type==='upgrade')return `装备整备 · ${fmt(Math.max(0,u.activity.ends-(session.time||0)))} 秒`;if(u.receivingTreatment)return '接受治疗中 · 请停留';if(u.activity?.action.type==='heal')return `施术中 · ${fmt(Math.max(0,u.activity.ends-(session.time||0)))} 秒`;if(UNITS[u.type].medical)return `医疗支援 · ${(u.supportUntil||0)>(session.time||0)?'治疗冷却 '+Math.ceil(u.supportUntil-session.time)+' 秒':'治疗就绪'}`;if(u.activity?.action.type==='trainVeteran')return `${VETERAN_TRAITS[u.activity.action.item]?.name||'专长训练'} · ${fmt(Math.max(0,u.activity.ends-(session.time||0)))} 秒`;if(UNITS[u.type].domain==='air')return u.activity?.action.type==='rebase'?'飞往新机场':u.airPatrolCity!==undefined?'城市上空巡逻':UNITS[u.type].consumable?'一次性攻击 · 投弹后自爆':'机场驻扎 · 空中任务';if(u.type==='envoy')return u.envoy?.protected?'金光保护 · 前往首都':'保护结束 · 谈判来使';return u.transport==='cargo'?'重型运输船':u.transport==='wood'?'小木船运输':UNITS[u.type].domain==='sea'?'海军舰艇':'陆地行军';}
function orderName(owner,item){return districtVariant(game.players[owner],item,game)?.name||PRODUCTION[item]?.name||item;}
function districtTitle(tile){const d=tile.district;if(!d)return '';const c=game.cities.find(c=>c.id===d.city),status=districtStatus(d.item,c,d),base=DISTRICT_VARIANTS[d.variant]?.name||PRODUCTION[d.item]?.name||d.item;return base+(status.chain.length?' · 第 '+status.level+' 级'+(status.name!==base?'：'+status.name:''):'');}
function cityDistrictMarkup(c){const tiles=game.map.tiles.filter(t=>!t.hidden&&t.district?.city===c.id&&BUILDINGS[t.district.item]?.kind==='district');return tiles.length?'<h3>区域等级</h3><div class="building-tags district-levels">'+tiles.map(t=>{const status=districtStatus(t.district.item,c,t.district);return '<span title="'+esc(status.chain.join(' → '))+'">'+esc(districtTitle(t))+(t.pillaged?' · 被掠夺':'')+'</span>';}).join('')+'</div>':'';}
function battlefieldMarkup(tile,help=''){
  const b=tile?.battlefield;if(tile?.hidden||!b)return '';
  const place=game.map.tiles[b.impact],origin=place&&!place.hidden&&place.id!==tile.id?' ('+place.q+', '+place.r+')':'';
  const sides=b.participants.map(id=>game.players.find(p=>p.id===id)?.short).filter(Boolean);
  const kind={battle:'古战场',capital:'首都攻防',shipwreck:'海战沉船',nuclear:'核爆遗留物'}[b.kind];
  const tag=help?'h3':'p';
  return '<'+tag+(help?'':' class="inspector-note"')+' data-battlefield>'+esc(kind+origin+' · 第 '+b.turn+' 回合 · '+ERAS[b.era])+' '+help+'<br>'+esc(sides.join(' / ')||'来源未明')+'</'+tag+'>';
}
function excavationLabel(a){
  const h=a.hint,verb=h?.site==='shipwreck'?'打捞':'发掘';
  const source=game.players.find(p=>p.id===a.provenance)?.short;
  const museum=game.cities.find(c=>c.id===h?.museum)?.name;
  const theme=h?.themeProgress===3?' · 达成主题 ×2':h?.themeProgress===2?' · 主题 2/3':'';
  return esc(verb+(source?' · '+source:'文物')+(museum?' → '+museum:'')+theme);
}
function tileNaturalMarkup(tile){
  if(tile.hidden)return '';
  const spec=NATURAL_WONDERS[tile.naturalWonder];
  if(spec)return `<div class="natural-wonder-notice">${spec.flavor?`<em class="natural-wonder-flavor">“${esc(spec.flavor)}”</em>`:''}<p>${esc(spec.description)}</p></div>`;
  const bonus=Object.entries(tile.naturalYield||{}).filter(([,value])=>value>0).map(([key,value])=>'+'+value+' '+YIELD_LABELS[key]).join('、');
  return bonus?'<p class="natural-wonder-notice">奇观影响：'+esc(bonus)+'</p>':'';
}
// Climate information comes only from the same projected state available to a seat.
function tileClimateMarkup(tile){
  const climate=game?.climate;if(!climate?.enabled||tile.hidden)return '';
  const risk=climate.risks?.find(row=>row.tile===tile.id),bits=[],active=tile.visible===false?[]:(climate.disasters||[]).filter(row=>row.tiles.includes(tile.id));
  if(risk?.flood&&!active.some(row=>row.type==='flood'))bits.push('洪水风险');if(risk?.coastalLevel)bits.push(tile.weather?.inundated?'海岸受淹':'低洼海岸 '+risk.coastalLevel+' m');if(risk?.volcano&&!active.some(row=>row.type==='eruption'))bits.push('火山');
  for(const disaster of active)bits.push(disaster.name+' '+disaster.severity+'级 · '+disaster.remaining+'回合');
  const city=climate.own?.cities.find(city=>city.id===tile.territoryCity||city.tile===tile.id||city.id===tile.district?.city);
  if(city?.protections.includes('dam')&&risk?.flood)bits.push('水坝防护');if(city?.protections.includes('floodbarrier')&&risk?.coastalLevel)bits.push('屏障防护');
  if(city?.tile===tile.id&&city.emissions>0)bits.push('排放 '+fmt(city.emissions)+' / 回合');
  return bits.length?'<p class="climate-tile-notice">'+bits.map(esc).join(' · ')+'</p>':'';
}
const featureName=t=>t.feature==='forest'?(t.plantedForest?'人工林':'森林'):t.feature==='jungle'?'雨林':({marsh:'沼泽',reef:'珊瑚礁',geothermal:'地热裂缝',oasis:'绿洲'})[t.feature]||'';
function featureWorkButton(owner,tile,inactive){
  const type=featureWork(owner,tile);
  if(!type||!game.cities.some(c=>c.id===tile.territoryCity&&c.owner===owner.id&&!c.capturePending&&dist(tile,game.map.tiles[c.tile],game.map)<=3))return '';
  return `<button class="wide" data-unit-action="${type}" ${inactive?'disabled':''}>${type==='plantForest'?'人工植林':'清除沼泽'}</button>`;
}
function tileTitle(tile){const landmark=!tile.hidden&&NATURAL_WONDERS[tile.naturalWonder];if(landmark)return landmark.name;const city=game.cities.find(c=>c.tile===tile.id),remembered=(game.rememberedCities||[]).find(c=>c.tile===tile.id),building=city?.name||remembered?.name||districtTitle(tile)||(tile.depot?'前线补给站':tile.fort?'堡垒':tile.fortRuin?'堡垒遗址':improvementName(tile));const terrain=TERRAINS[renderer.terrainType(tile)]?.name||'未知地块',feature=featureName(tile)||(tile.hill?'丘陵（'+terrain+'）':tile.river?'河流 · '+terrain:terrain);return (building||feature)+(tile.pillaged?' · 被掠夺':'');}
function combatModifierLabels(){
  return {protectorate:'城邦卫戍',cityState:'宗主特权',alcazar:'阿尔卡萨堡',consumable:'自毁攻击',religionBelief:'信仰',religiousWar:'宗教战争',natural:'自然奇观',heritage:'文化遗产',militaryAlliance:'军事同盟',governor:'总督',unique:'特色能力',epoch:'时代加成',congress:'军种条约',formation:'合编',combinedLimit:'叠加递减',infantryCounter:'步兵克反骑',promotion:'兵种晋升',foreignMinistry:'外交部征军',carrierGroup:'航母战斗群',training:'训练',experience:'老兵',wounded:'受伤',supplyShortage:'战略资源短缺',fieldSupply:'野战断供',embarked:'海运',assault:'进攻专长',bastion:'防守专长',terrainTraining:'地形专长',leader:'领袖',national:'议题',civilization:'文明',government:'政体',homeland:'本土防卫',homePolicy:'国土政策',nationalism:'民族主义',advances:'科技与市政',antiCavalry:'反骑兵',siegeVsUnit:'攻城对部队',antiSubmarine:'反潜',antiNaval:'对舰',fort:'堡垒',hill:'丘陵',woods:'树林',marsh:'沼泽',fortified:'驻防',river:'渡河',flanking:'夹击',support:'友军支援',intelligence:'情报优势',discipline:'纪律',population:'人口',cityAdvances:'城防发展',cityScreen:'驻军与纵深防御',walls:'城墙',dedication:'时代献礼'};
}
const modifierLabels=combatModifierLabels();
const isStrike=action=>action?.type==='attack'||action?.type==='attackCityState';
function targetOrder(tile,unit){
  if(!tile||!orderMode)return;
  // Badges can extend outside their hex. Prefer the actual unit to a move
  // (including a civilian capture) or another unit occupying the same tile.
  let fallback;
  for(const order of orderMode.actions){
    if(order.tile!==tile.id||unit&&order.targetUnit!==undefined&&order.targetUnit!==unit.id)continue;
    if(isStrike(order)&&(!unit||order.targetUnit===unit.id))return order;
    if(!fallback||isStrike(order))fallback=order;
  }
  return fallback;
}
let combatHover=null,warPrompt=null;
function clearCombatHover(){
  if(!combatHover)return;
  combatHover.panel.remove();combatHover=null;
  renderer.combatAim=null;renderer.dirty=true;
  $('combat-arrow').hidden=true;
  $('order-hint').classList.remove('combat-preview');
}
function combatContext(action){
  const {hint}=action,state=action.type==='attackCityState',city=state||action.targetCity!==undefined;
  const attacker=()=>game.units.find(u=>u.id===action.unit);
  const defender=()=>state?game.cityStates?.states.find(s=>s.id===action.state):city?game.cities.find(c=>c.id===action.targetCity):game.units.find(u=>u.id===action.targetUnit);
  const a=attacker(),b=defender();
  if(!a||!b||!hint||!Number.isFinite(hint.strength)||!Number.isFinite(hint.defense)||!canControl(a.owner)||selection?.type!=='unit'||selection.id!==a.id||!showsUnits(game.map.tiles[b.tile]))return;
  const mapped=orderMode?.actions.find(o=>o.command===action);
  if(mapped&&(mapped.tile!==b.tile||orderMode.from!==a.tile))return;
  if(action.declareAgainst!==undefined&&(b.owner!==action.declareAgainst||b.tile!==action.tile))return;
  const allegiance=y=>state?'城邦':unitFactionName(game,y,view);
  const stateKey=()=>{
    const x=attacker(),y=defender();
    return [game.id,session.world,game.turn,view,selection?.type,selection?.id,x?.owner,x?.tile,x?.type,x?.hp,x?.moves,x?.acted,y?.owner,y?.tile,y?.type,y?.hp,y?.walls,y?.fortified,y?.capturedBy,game.players[view]?.relations?.[y?.owner]?.status,y&&allegiance(y),y&&showsUnits(game.map.tiles[y.tile])].join(':');
  };
  const mode=orderMode,key=stateKey();
  const valid=()=>mode===orderMode&&key===stateKey()&&canControl(a.owner)&&!menuShown&&!activeModal;
  return {a,b,city,hint,units:UNITS,labels:modifierLabels,attackerFaction:unitFactionName(game,a,view),defenderFaction:allegiance(b),defense:city?cityDefense(b):null,esc,fmt,valid,action};
}
function hoverCombat(action,event){
  if(!event||event.buttons||event.pointerType==='touch'||menuShown||activeModal||actionBusy)return false;
  if(combatHover?.action!==action||!combatHover.valid()||!combatHover.panel.isConnected){
    clearCombatHover();
    const context=combatContext(action);
    if(!context)return false;
    const panel=combatPanel(context),hint=$('order-hint');
    combatHover={action,valid:context.valid,panel};
    hint.classList.add('combat-preview');
    hint.replaceChildren(panel);
    renderer.combatAim=UNITS[context.a.type].domain==='air'?null:{from:context.a.tile,to:context.b.tile,ranged:!!action.hint.ranged,neutral:action.declareAgainst!==undefined,x:event.clientX,y:event.clientY};
    renderer.dirty=true;
  }
  combatHover.panel.classList.toggle('duel-above',event.clientY>innerHeight*.57);
  return true;
}
function strike(action){
  if(actionBusy||menuShown||activeModal||warPrompt)return;
  const context=combatContext(action);
  if(!context||combatHover&&(combatHover.action!==action||!combatHover.valid())){
    cancelOrder();return;
  }
  const {hint,...command}=action;
  const commit=()=>{
    cancelOrder();
    renderer.setHover(null);
    void act(command,context.a.owner);
  };
  // Hostiles, including barbarians, have an ordinary attack order.
  if(action.declareAgainst===undefined){commit();return;}
  clearCombatHover();dismissHover();
  $('order-hint').hidden=true;
  const opponent=game.players.find(p=>p.id===action.declareAgainst);
  const dialog=warDeclaration(opponent?.name||context.defenderFaction);
  warPrompt={dialog,valid:context.valid};
  dialog.addEventListener('close',()=>{
    dialog.remove();
    if(warPrompt?.dialog!==dialog)return;
    warPrompt=null;
    if(!context.valid()||actionBusy){cancelOrder();return;}
    if(dialog.returnValue==='declare'){commit();return;}
    $('order-hint').hidden=false;
    $('order-hint').textContent=orderMode.prompt;
  },{once:true});
  document.body.append(dialog);
  dialog.showModal();
}
window.addEventListener('hex:rendered',()=>{
  if(warPrompt&&!warPrompt.valid())cancelOrder();
  if(combatHover&&(!combatHover.valid()||!combatHover.panel.isConnected))clearCombatHover();
});
// P2 remembered-city hover: re-evaluated in place on refresh (period/record changes), cleared on perspective/world change.
let memoryHover=null;
function memoryHoverKey(){return [view,game?.id,session?.world].join(':');}
function placeTooltip(el,x,y,gap=18){
  el.style.left='0px';el.style.top='0px';
  const w=el.offsetWidth,h=el.offsetHeight,m=8;
  const above=(el.dataset.rebase||el.querySelector('[data-unit-faction]'))&&y-h-16>80;
  const left=x+gap+w>innerWidth-m?x-gap-w:x+gap;
  const top=above||y+16+h>innerHeight-m?y-16-h:y+16;
  el.style.left=Math.max(m,Math.min(left,innerWidth-w-m))+'px';
  el.style.top=Math.max(m,Math.min(top,innerHeight-h-m))+'px';
}
function renderMemoryHover(record,tile){const view=rememberedCityLines(game,record,esc),el=$('hover');el.innerHTML='<strong>'+esc(record.name)+'</strong><span>'+(record.isCapital?'首都 · ':'')+view.title+'</span>'+view.lines.map(l=>'<br><span>'+l+'</span>').join('')+'<br><span>坐标 '+tile.q+', '+tile.r+'</span>';el.dataset.memory=view.kind;el.hidden=false;placeTooltip(el,memoryHover.x,memoryHover.y);}
function refreshMemoryHover(){
  if(unitHover){
    const tile=game.map.tiles[unitHover.tile],units=visibleOccupants(tile);
    const unit=unitHover.id==null?null:units.find(u=>u.id===unitHover.id);
    if($('hover').hidden||unitHover.key!==memoryHoverKey()||menuShown||activeModal||!units.length||unitHover.id!=null&&!unit){dismissHover();return;}
    if(unitHover.game!==game)tileReadout(tile,hoverAt,unit);
    return;
  }
  if(!memoryHover)return;
  const el=$('hover');if(el.hidden||memoryHover.key!==memoryHoverKey()){memoryHover=null;el.hidden=true;return;}
  const tile=game.map.tiles[memoryHover.tile],record=(game.rememberedCities||[]).find(c=>c.tile===memoryHover.tile);
  if(!tile||!record){memoryHover=null;el.hidden=true;return;}
  renderMemoryHover(record,tile);
}
// Civ VI-style readout: nothing pops up while the pointer travels; the tile note appears after a short dwell.
const HOVER_DWELL=500;let hoverDwell=0,hoverKey='',hoverAt=null,unitHover=null;
function dismissHover(){
  clearTimeout(hoverDwell);hoverDwell=0;hoverKey='';hoverAt=null;memoryHover=null;unitHover=null;
  $('hover').hidden=true;delete $('hover').dataset.memory;delete $('hover').dataset.rebase;
}
// Show only information specific to the pointed plot. The ground overlay already marks legal sites.
function placementReadout(placement,tile){
  if(placement.submitting)return;
  const id=tile&&!tile.hidden&&tile.visible!==false?tile.id:null;
  if(placement.hovered===id)return;
  placement.hovered=id;
  clearTimeout(hoverDwell);
  const el=$('order-hint'),choice=placement.legal.get(id),reason=placement.blocked.get(id);
  el.hidden=true;
  if(!choice&&!reason)return;
  hoverDwell=setTimeout(()=>{
    hoverDwell=0;
    if(orderMode?.placement!==placement||placement.submitting||placement.hovered!==id)return;
    if(choice){
      const h=choice.hint;
      const gains=h.yieldKey?yieldAmounts({[h.yieldKey]:h.adjacency},fmt):'';
      const losses=yieldAmounts({food:-h.foodLost,production:-h.productionLost},fmt);
      const name=orderName(placement.owner,placement.item)+(placement.queue?'（加入队列）':'');
      const parts=[esc(name),gains,esc(h.covered),losses,h.shelved?'已存进度 '+fmt(h.shelved):''];
      el.innerHTML=parts.filter(Boolean).join(' · ');
    }else el.textContent=reason;
    el.hidden=false;
  },180);
}
function showsUnits(tile){return tile&&!tile.hidden&&tile.visible!==false&&!tile.surveyed;}
function visibleOccupants(tile){
  if(!showsUnits(tile))return [];
  return game.units.filter(u=>u.tile===tile.id&&u.hp>0);
}
function occupantsMarkup(units,standalone=false){
  const groups=new Map();
  for(const u of units){
    const name=unitFactionName(game,u,view);
    if(!groups.has(name))groups.set(name,[]);
    groups.get(name).push(u.greatPersonName||UNITS[u.type].name);
  }
  return [...groups].map(([name,types],i)=>(i||!standalone?'<br>':'')+'<span data-unit-faction>'+esc(name)+' · '+esc(types.join('、'))+'</span>').join('');
}
function hoveredUnitMarkup(unit,units){
  const headline='<strong data-unit-faction>'+unitGlyph(unit.type)+esc(unitFactionName(game,unit,view))+' · '+esc(unit.greatPersonName||UNITS[unit.type].name)+'</strong>';
  const hp='生命 '+Math.round(unit.hp)+' / '+(unit.maxHp||100);
  const status=unit.activity?'执行命令中':unit.acted?(session.mode==='turns'?'本回合已行动':'冷却中'):'可行动';
  const extra=orderMode?'':'<span>'+UNIT_SYMBOLS[unit.type].role+' · '+unitStateLabel(unit)+(unit.embarked?' · 登陆后恢复作战':'')+'</span><br>';
  return headline+extra+'<span>'+hp+' · '+status+' · #'+unit.id+'</span>'+occupantsMarkup(units.filter(u=>u.id!==unit.id));
}
function hoverAirBase(choice,event){
  const el=$('hover'),key=String(choice.tile);
  if(el.dataset.rebase!==key){
    dismissHover();
    const t=game.map.tiles[choice.tile],h=choice.hint;
    const city=game.cities.find(c=>c.id===(t.cityId??t.district?.city));
    const label=choice.carrier!==undefined?'航空母舰':(city?city.name+' · ':'')+(t.cityId!=null?'市中心':'机场');
    el.dataset.rebase=key;
    el.innerHTML=`<strong>${esc(label)}</strong><span>剩余机位 <b>${h.slots}/${h.capacity}</b></span><span>距离 <b>${h.distance}</b> 格</span>`;
    el.hidden=false;
  }
  const center=renderer.screenNear(game.map.tiles[choice.tile],{x:event.clientX});
  placeTooltip(el,center.x,event.clientY,Math.max(18,renderer.zoom*R*SQ/2+12));
}
function hoverTile(tile,event,unit){
  if(warPrompt)return;
  if(orderMode?.placement){placementReadout(orderMode.placement,tile);return;}
  if(orderMode){
    if(orderMode.label==='nuke'){
      const lens=renderer.strikeLens,last=lens.focus?.id;
      const text=aimStrike(game,lens,tile);
      if($('order-hint').textContent!==text)$('order-hint').textContent=text;
      if(lens.focus?.id!==last)renderer.dirty=true;
      $('hover').hidden=true;return;
    }
    if(orderMode.land){
      if(orderMode.land.citizens)citizenReadout(tile,event);
      else landReadout(orderMode,tile?.id);
      return;
    }
    const choice=targetOrder(tile,unit),nextPreview=choice?.type==='nuke'?{nuclear:choice.hint?.footprint}:['move','fortRelief'].includes(choice?.type)&&choice.hint?.path?choice.hint:null,previewKey=p=>p?.nuclear?`n:${p.nuclear.join(',')}`:p?.path?`m:${p.path.join(',')}|${p.arrivals?.join(',')||''}`:'';if(previewKey(renderer.orderPreview)!==previewKey(nextPreview)){renderer.orderPreview=nextPreview;renderer.markCameraDirty?renderer.markCameraDirty():(renderer.dirty=true);}
    if(isStrike(choice)&&hoverCombat(choice.command,event)){
      planner.cancelPreview();dismissHover();return;
    }
    clearCombatHover();
    if(choice?.type==='rebase'||renderer.targetZone?.kind==='rebase'){
      planner.cancelPreview();$('order-hint').textContent='';
      if(choice?.type==='rebase'&&event&&!event.buttons&&!menuShown&&!activeModal)hoverAirBase(choice,event);
      else dismissHover();
      return;
    }
    if($('hover').dataset.rebase)dismissHover();
    if(renderer.targetZone?.kind==='drop'){planner.cancelPreview();dismissHover();return;}
    if(orderMode.label==='fortRelief'){
      planner.cancelPreview();dismissHover();
      const target=choice&&game.units.find(u=>u.id===choice.targetUnit);
      $('order-hint').textContent=target
        ?`右键换防 · ${UNITS[target.type].name} ${Math.ceil(target.hp)}/${target.maxHp||100} · 道路 ${choice.hint.path.length-1} 格 · 双方行动结束`
        :orderMode.prompt;
      return;
    }
    const detail=choice?.type==='swap'?'Shift + 右键互换位置 · 各消耗 1 移动力':choice?.type==='heal'?`恢复 ${choice.hint?.healing} 生命 · 施术 2 秒`:choice?.type==='rebase'?`机场 / 航母转场约 ${fmt(choice.hint?.seconds)} 游戏秒`:choice?.type==='move'?`行动消耗 ${fmt(choice.hint?.cost)}${choice.hint?.seconds!==undefined?' · 行军约 '+fmt(choice.hint.seconds)+' 游戏秒':' · 路径受迷雾保护'}`:'';
    const site=orderMode.label==='move'?planner.siteText(tile):'';
    $('order-hint').textContent=[detail||orderMode.prompt,site].filter(Boolean).join(' · ');
    const occupied=unit||visibleOccupants(tile).length;
    if(occupied||choice&&choice.type!=='move')planner.cancelPreview();else planner.preview(tile,orderMode);
    if(!occupied){dismissHover();return;}
  }
  const known=tile&&event&&(!tile.hidden||!unit&&(game.rememberedCities||[]).some(c=>c.tile===tile.id)),key=known?[tile.id,unit?.id??'',renderer.hitCityLabel?.(event.clientX,event.clientY,'growth')?.id??''].join(':'):'';
  if(!key||menuShown||activeModal||event.pointerType==='touch'||event.buttons){dismissHover();return;}
  const at={clientX:event.clientX,clientY:event.clientY};
  // Measure from the start of the dwell, not the last pointer event. This
  // tolerates slight hand tremor without opening a tooltip mid-sweep.
  if(key===hoverKey&&hoverAt&&Math.hypot(at.clientX-hoverAt.clientX,at.clientY-hoverAt.clientY)<7)return;
  dismissHover();hoverAt=at;hoverKey=key;
  const world=memoryHoverKey();
  hoverDwell=setTimeout(()=>{
    hoverDwell=0;
    if(hoverKey!==key||orderMode?.placement||orderMode?.land||orderMode?.label==='nuke'||menuShown||activeModal||!game||memoryHoverKey()!==world)return;
    const current=game.map.tiles[tile.id],units=visibleOccupants(current),target=unit&&units.find(u=>u.id===unit.id);
    if(!current||unit&&!target||orderMode&&!units.length){dismissHover();return;}
    tileReadout(current,at,target);
  },HOVER_DWELL);
}
function tileYieldReadout(tile){
  if(tile.surveyed||tile.hidden||tile.district||tile.cityId!=null)return '';
  const values=renderer.tileYields(tile);
  const row=YIELD_KEYS.filter(key=>values[key]).map(key=>
    '<span>'+yieldArt(key)+'<b>'+fmt(values[key])+'</b></span>').join('');
  return row?'<div class="tile-yields">'+row+'</div>':'';
}
function tileReadout(tile,event,unit){
  const remembered=(game.rememberedCities||[]).find(c=>c.tile===tile?.id);
  if(remembered&&event&&!unit){memoryHover={tile:tile.id,x:event.clientX,y:event.clientY,key:memoryHoverKey()};renderMemoryHover(remembered,tile);return;}
  memoryHover=null;
  if(!tile||tile.hidden||!event){memoryHover=null;$('hover').hidden=true;return;}
  const city=game.cities.find(c=>c.tile===tile.id),r=RESOURCES[tile.resource],units=visibleOccupants(tile);
  const growth=city&&cityBannerGrowth(city);
  if(growth&&renderer.hitCityLabel(event.clientX,event.clientY,'growth')?.id===tile.id){$('hover').innerHTML=growthReadout(city,growth);$('hover').hidden=false;placeTooltip($('hover'),event.clientX,event.clientY);return;}
  unitHover=units.length?{tile:tile.id,id:unit?.id,key:memoryHoverKey(),game}:null;
  const title=tileTitle(tile);
  const details=[tile.hill&&'丘陵',featureName(tile),tile.river&&'河流',r?.name,tile.improvement&&improvementName(tile)].filter(v=>v&&!title.includes(v));
  const bodyMarkup=unit?hoveredUnitMarkup(unit,units):orderMode&&units.length?occupantsMarkup(units,true):`<strong>${esc(title)}</strong>${details.length?'<span>'+esc(details.join(' · '))+'</span><br>':''}<span>${identityKnown(game.players[tile.owner])?esc(game.players[tile.owner].name)+' · ':''}坐标 ${tile.q}, ${tile.r}</span>${!city?tileYieldReadout(tile):''}${tile.village?'<br><span>部落村庄 · 首次进入可获得随机奖励</span>':''}${tile.camp?'<br><span>蛮族营寨 · 驻军守卫，间隔派出增援；清除驻军即可摧毁</span>':''}${tile.ruin?'<br><span>古代遗迹 · 单位进入后可获得探索奖励</span>':''}${tile.surveyed?'<br><span>仅测绘地形</span>':tile.visible===false?'<br><span>上次探索记录，当前不在视野内</span>':''}${occupantsMarkup(units)}`;
  const build=tile.construction,constructionLine=build?'<br><span data-construction-readout>施工中 · '+esc(PRODUCTION[build.item]?.name||'项目')+' · '+(build.stage==='started'?'地基':'搭建中')+'</span>':'';
  const home=tile.district&&!tile.hidden&&tile.visible!==false&&identityKnown(game.players[tile.owner])&&game.cities.find(c=>c.id===tile.district.city&&c.owner===tile.owner);
  const districtLine=home?'<br><span data-district-home>所属城市 · '+esc(home.name)+'</span>':'';
  const site=planner.siteText(tile);$('hover').innerHTML=bodyMarkup+districtLine+constructionLine+(site?'<br><span data-settlement-readout>'+esc(site)+'</span>':'')+battlefieldMarkup(tile)+tileNaturalMarkup(tile)+tileClimateMarkup(tile);for(const line of $('hover').querySelectorAll(':scope>span'))if(!line.children.length)line.textContent=line.textContent.replace(/\s*·\s*$/,'');$('hover').hidden=false;placeTooltip($('hover'),event.clientX,event.clientY);
}
// Population medallion tooltip: the exact ETA first, then the food stock, net food and housing that drive it.
function growthReadout(city,growth){
  const st=city.growthStatus||{},y=city.yields||{},rows=[`<strong>${esc(city.name)} · 人口 ${city.population}</strong>`,`<span class="an-grow-eta ${growth.change>0?'up':growth.change<0?'down':''}">${growth.text}</span>`];
  if(Number.isFinite(city.food)&&st.capacity>0)rows.push(`<span>储粮 ${fmt(city.food)} / ${fmt(st.capacity)}${Number.isFinite(y.netFood)?' · 净食物 '+(y.netFood>0?'+':'')+fmt(y.netFood)+' / 回合':''}</span>`);
  if(st.multiplier<1&&Number.isFinite(y.housing))rows.push(`<span>住房 ${fmt(y.housing)} · 增长速度 ${Math.round(st.multiplier*100)}%</span>`);
  return rows.join('');
}
function economyEstimate(cycles){return `<span data-economy-cycles="${cycles}">${economyTime(cycles)}</span>`;}
function economyTime(cycles){
  if(session.mode==='turns')return Number.isFinite(Number(cycles))?'约 '+Math.max(1,Math.ceil(Number(cycles)))+' 回合':'暂无预计时间';
  if(!Number.isFinite(Number(cycles)))return '暂无预计时间';
  const period=game.realtime?.period||20,seconds=Math.max(0,Math.ceil((session.nextEconomy??period)-(session.time||0)+Math.max(0,Number(cycles)-1)*period));
  return `约 ${seconds} 游戏秒${session.running?'':'（暂停中）'}`;
}
function updateEconomyEstimates(){for(const node of document.querySelectorAll('[data-economy-cycles]')){const label=economyTime(node.dataset.economyCycles);if(node.textContent!==label)node.textContent=label;}}
function cityDevelopment(c,y){
  if(!c.yields)return '';
  const growth=cityGrowth(game,c,y),alerts=[];
  if(growth.rate<0)alerts.push(`食物不足：每周期净食物 ${fmt(y.netFood)}${growth.starvationTurns?'，'+economyEstimate(growth.starvationTurns)+'后人口减少':''}。`);
  else if(growth.rate===0)alerts.push('食物收支持平，人口暂不增长。');
  if(growth.multiplier<1)alerts.push(`住房${c.population>=y.housing?'不足':'即将不足'}：人口增长速度为 ${Math.round(growth.multiplier*100)}%，可修建增加住房的建筑。`);
  if(y.amenities<0)alerts.push(`宜居度不足（${fmt(y.amenities)}），城市产出受影响。`);
  if(c.loyalty<40)alerts.push('忠诚度偏低，存在城市叛离风险。');
  return `<section class="city-development"><div class="progress-heading"><span>人口增长</span><small>${fmt(c.food)} / ${fmt(growth.capacity)}</small></div><div class="progress-track"><span style="width:${Math.max(0,Math.min(100,c.food/growth.capacity*100))}%"></span></div><p class="inspector-note">净食物 ${fmt(y.netFood)} / 周期${growth.turns?' · '+economyEstimate(growth.turns)+'后增长':''}<br>${Array.isArray(c.worked)?c.worked.length+' 块土地由居民工作，地图以小圆点标出':'居民工作地块信息待刷新'}；区域相邻加成计入城市产出。</p>${alerts.length?'<p class="city-alert">'+alerts.join('<br>')+'</p>':''}</section>`;
}
function yieldGrid(y){return `<div class="yield-grid">${YIELD_KEYS.map(k=>`<div title="${YIELD_LABELS[k]}">${yieldArt(k)||icon(k)}<b>${fmt(y[k])}</b></div>`).join('')}</div>`;}
function payloadButtons(owner,inactive,city){
  const buttons=[];
  for(const [item,count] of [['atomicbomb',owner.nuclearStockpile],['hydrogenbomb',owner.thermonuclearStockpile]]){
    if(!count)continue;
    const b=document.createElement('button');
    b.dataset.device=item;
    b.innerHTML=orderArt(item)+' '+PROJECTS[item].name+' × '+count;
    b.disabled=inactive;
    if(city){
      b.id=item==='atomicbomb'?'city-nuke':'city-fusion';b.className='quiet-button';
      b.onclick=()=>cityNukeMode(city,item);
    }else b.dataset.unitAction='nuke';
    buttons.push(b);
  }
  return buttons;
}
function productionIcon(item){if(['atomicbomb','hydrogenbomb','ivy','manhattan'].includes(item))return orderArt(item==='manhattan'||item==='atomicbomb'?'atomicbomb':'hydrogenbomb');if(item==='missilesilo')return `<span class="unit-art" role="img" aria-label="${PRODUCTION[item].name}" style="background-image:url(/assets/air-warfare/${item}-icon.webp);background-size:contain;background-position:center"></span>`;return (UNITS[item]?unitGlyph(item):null)||(WONDERS[item]?'♜':BUILDINGS[item]?.kind==='district'?'⬡':PROJECTS[item]?'✦':'▥');}
function loyaltyMarkup(c){
  const l=c.loyaltyStatus;if(!l)return '';
  const gov=l.governance,rate=(l.change>0?'+':'')+l.change;
  const pressure='人口压力 '+l.population+' · 国内因素 '+l.domestic+(l.source?'<br>主要外部压力城市：'+esc(l.source.name):'');
  if(!gov){
 const sign=n=>(n>0?'+':'')+fmt(n),sources=l.bonuses;
 const add=sources?[['奇观',sources.natural],['时代',sources.epoch],['伟人',sources.heritage]].filter(([,n])=>n).map(([title,n])=>title+' '+sign(n)):[];
 if(sources?.floor>0)add.push('锁定下限 '+fmt(sources.floor));
 return '<p class="inspector-note">忠诚度 '+Math.round(c.loyalty)+' · 下周期预计 '+sign(l.change)+'<br>人口压力 '+sign(l.population)+' · 国内因素 '+sign(l.domestic)+(add.length?' · '+add.join(' · '):'')+(l.source?'<br>主要外部压力城市：'+esc(l.source.name):'')+'</p>';
  }
  const guard=gov.guard==null?'缺驻军，陆军入城 +':'驻军 +';
  const production=c.occupation>0?' · 占领减产 '+(c.occupationPlan.policy==='rebuild'?'10':'45')+'%（'+c.occupation+' 周期）':'';
  const policy=gov.policy?' · '+esc(gov.policy)+' +'+gov.loyalty:'';
  const buttons=canControl(c.owner)&&gov.options.length?'<div class="action-grid">'+gov.options.map(o=>{
    const poor=game.players[c.owner].gold<o.goldCost;
    const effect=o.immediate?'忠诚立即 +'+o.immediate:'减产降至 '+Math.round((1-o.yieldRate)*100)+'%';
    return '<button data-govern="'+o.item+'" data-cost="'+o.goldCost+'"'+(poor?' disabled title="金币不足"':'')+'>'+esc(o.name)+' · '+o.goldCost+' 金<br>'+effect+'<br>忠诚 +'+o.loyalty+' / 周期</button>';
  }).join('')+'</div>':'';
  return '<p class="inspector-note" data-occupation style="display:block;max-height:none;-webkit-line-clamp:unset">忠诚 '+rate+' / 周期'+production+'<br>治理余 '+gov.remaining+' 周期 · '+guard+gov.guardBonus+policy+(buttons&&gov.options.length>1?' · 可择一':'')+'<br>'+pressure+'</p>'+buttons;
}
function fortressSelector(c){const forts=c.fortressRecruitment||[];return forts.length?'<label class="field"><span>陆军征兵位置（共用城市队列）</span><select id="fortress-deployment"><option value="">城市部署</option>'+forts.map(f=>'<option value="'+f.tile+'" '+(c.production?.fortress===f.tile?'selected':'')+'>堡垒 '+game.map.tiles[f.tile].q+', '+game.map.tiles[f.tile].r+' · 加速 +'+f.bonus+'%</option>').join('')+'</select></label>':'';}
function fortressProductionMarkup(city,tile,fort){
 const work=city.production,status=city.productionStatus;
 if(!work)return '所属城市：'+esc(city.name)+' · 征兵加速 +'+fort.bonus+'%<br>当前生产项目：空闲（共用城市队列）';
 const cost=status?.cost??work.cost??productionCost(game,work.item),progress=Math.min(100,work.progress/cost*100),target=work.fortress===tile.id?'在此堡垒训练':work.fortress!==undefined?'在另一座堡垒训练':'在所属城市生产';
 return '所属城市：'+esc(city.name)+' · 征兵加速 +'+fort.bonus+'%<br>当前生产项目：'+esc(orderName(city.owner,work.item))+' · '+target+'<div class="progress-heading"><span>'+esc(work.funded?'金币资助':'生产进度')+'</span><small>'+Math.floor(work.progress)+' / '+cost+'</small></div><div class="progress-track"><span style="width:'+progress+'%"></span></div><br>每周期生产 +'+fmt(status?.rate||city.yields?.production||0)+' · '+economyEstimate(status?.turns??0)+'完成（'+(status?.turns??'—')+' 周期）';
}
function reliefWait(fort,time=session.time??game.realtime?.time??0){
  // Switching control modes keeps the original deadline on the tile.
  const period=game.realtime?.period||20,turns=(fort.reliefUntilTurn||0)-game.turn;
  if(session.mode==='turns')return Math.max(0,turns,Math.ceil(((fort.reliefUntilTime||0)-time)/period));
  const left=turns>0?(turns-1)*period+(session.nextEconomy??game.realtime?.nextEconomy??time+period)-time:(fort.reliefUntilTime||0)-time;
  return Math.max(0,Math.ceil(left));
}
function reliefDuration(left){
  return session.mode==='turns'?(left??FORT_RELIEF.turns)+' 回合':(left??FORT_RELIEF.seconds)+' 秒';
}
let inspectedUnit=null;
function renderInspector(){
  const p=currentPlayer(),unit=selection?.type==='unit'?selection.id:null;
  if(unit!==inspectedUnit){unitPanels.close();setUnitDetails(false);inspectedUnit=unit;}
  else syncInspectorVisibility();
  if(!selection||selection.type==='rememberedCity')syncUnitDock();
  if(!selection){$('inspector').replaceChildren();return;}
  const tile=game.map.tiles[selection.tile];if(!tile){selection=null;renderInspector();return;}
  if(selection.type==='rememberedCity'){
    const live=game.cities.find(c=>c.id===selection.id);if(live)selection.type='city';
    else {const memory=(game.rememberedCities||[]).find(c=>c.id===selection.id),mv=memory?rememberedCityLines(game,memory,esc):null;$('inspector').innerHTML='<div class="inspector-head"><span class="eyebrow">MAP RECORD</span><h2>'+esc(memory?.name||'已知城市位置')+'</h2><p>'+(memory?.isCapital?'首都 · ':'')+(mv?.title||'地图记录')+'</p></div><div class="inspector-body" data-memory="'+(mv?.kind||'none')+'">'+(mv?mv.lines.map(l=>'<p class="inspector-note">'+l+'</p>').join(''):'<p class="inspector-note">当前不在视野内。</p>')+'<p class="inspector-note">坐标 '+tile.q+', '+tile.r+'</p></div>';addInspectorClose();return;}
  }
  if(selection.type==='city'){
    const c=game.cities.find(x=>x.id===selection.id);if(!c){selection=null;renderInspector();return;}selection.tile=c.tile;const owner=cityOwnerView(game,c.owner),y=c.yields||{},control=canControl(c.owner),privateCity=view<0||c.owner===view,work=c.production,spec=work?{...PRODUCTION[work.item],name:orderName(c.owner,work.item),cost:c.productionStatus?.cost??work.cost??productionCost(game,work.item)}:null,progress=work?Math.min(100,work.progress/spec.cost*100):0;
    if(c.freeCity){
      const f=c.freeCity,toward=game.players[f.claimant]?.short,detail='独立经营，不向旧领主上缴产出。可被军事占领；具备持续民意优势的文明也可和平吸纳。';
      const summary=toward&&f.progress!==undefined?toward+' '+f.progress+'%':f.minimumTurnsRemaining?'至少还将独立 '+f.minimumTurnsRemaining+' 回合':'暂无明确归属';
      $('inspector').innerHTML=`<div class="inspector-head"><span class="eyebrow">FREE CITY</span><h2>${esc(c.name)}</h2><p>◇ 自由城市</p></div><div class="inspector-body"><div class="stat-pairs"><div class="stat-pair">人口<b>${c.population}</b></div><div class="stat-pair">城防<b>${Math.round(c.hp)} / 200</b></div></div><p class="inspector-note">${esc(summary)} ${ruleHelp('自由城市规则',detail)}</p></div>`;
      addInspectorClose();return;
    }
    const options=c.options||[],groups=[['基础设施',options.filter(o=>BUILDINGS[o.item]?.kind==='building')],['区域规划',options.filter(o=>BUILDINGS[o.item]?.kind==='district')],['单位训练',options.filter(o=>UNITS[o.item])],['奇观与项目',options.filter(o=>WONDERS[o.item]||PROJECTS[o.item])]];
    $('inspector').innerHTML=`<div class="inspector-head"><span class="eyebrow">${c.isCapital?'CAPITAL CITY':'CITY OF '+esc(owner.short.toUpperCase())}</span><h2>${esc(c.name)}</h2><p style="color:${safeColor(owner.color)}">${esc(owner.name)} · ${c.isCapital?'原始首都':'城市'} · ${ERAS[c.visualEra??civilizationEra(owner)]}</p></div><div class="inspector-body">${owner.id===p.id?mobileFinanceMarkup(owner):''}${c.isCapital&&privateCity?'<div class="action-grid"><button id="city-national-policy" class="wide">查看本文明国家议题</button></div>':''}<div class="stat-pairs"><div class="stat-pair">人口<b>${c.population}</b></div><div class="stat-pair">住房<b>${y.housing??'—'}</b></div><div class="stat-pair">宜居度<b>${y.amenities??'—'}</b></div><div class="stat-pair">忠诚度<b>${Math.round(c.loyalty)}%</b></div><div class="stat-pair">${c.underSiege?'围城中 · 停止恢复':'城市血量'}<b>${Math.round(c.hp)} / 200</b></div>${cityDefense(c).hasWalls?`<div class="stat-pair" style="grid-column:1/-1">${cityDefense(c).tier?.name||'城墙'}血量${c.wallRepair?' · '+(c.wallRepair.ready?'可修复':esc(c.wallRepair.reason)):''}<b>${Math.round(c.walls)} / ${cityDefense(c).maxWalls}</b></div>`:''}</div>${loyaltyMarkup(c)}${c.yields?yieldGrid(y):''}<div class="progress-heading"><span>${work?'正在生产 · '+esc(spec.name):privateCity?'当前空闲':'生产情报受迷雾保护'}</span><small>${work?`${Math.floor(work.progress)} / ${spec.cost}`:privateCity?'空闲':'—'}</small></div><div class="progress-track"><span style="width:${progress}%"></span></div><p class="inspector-note">${c.productionStatus?.paused?'停工 · '+esc(c.wallRepair?.reason||'城墙已完好'):work?`${work.fortress!==undefined?'堡垒征兵 · ':''}${work.funded?'金币资助 · ':''}每周期生产 +${fmt(c.productionStatus?.rate||y.production)} · ${economyEstimate(c.productionStatus?.turns??Math.max(1,Math.ceil((spec.cost-work.progress)/Math.max(.01,y.production))))}完成（${c.productionStatus?.turns??'—'} 周期）`:privateCity?'等待下一项城市生产计划。':'本国视野无法查看外国城市的生产和产出。'}${!control&&privateCity?'<br>接管此文明后可修改生产。':''}</p>${privateCity?cityDevelopment(c,y):''}${cityReligionMarkup(game,c)}${cityDistrictMarkup(c)}${c.buildings.length?'<h3>已建成</h3><div class="building-tags">'+c.buildings.map(k=>`<span>${esc(PRODUCTION[k]?.name||k)}</span>`).join('')+'</div>':''}${game.units.some(u=>u.tile===c.tile)?'<h3>驻守部队</h3><div class="action-grid">'+game.units.filter(u=>u.tile===c.tile).map(u=>`<button data-select-unit="${u.id}">${unitGlyph(u.type)} ${UNITS[u.type].name}</button>`).join('')+'</div>':''}${control?`<h3>城市生产</h3>${fortressSelector(c)}<div class="production-list">${groups.map(([name,list])=>{const unique=list.filter((v,i,a)=>a.findIndex(o=>o.item===v.item)===i);return unique.length?`<h3>${name}</h3>${unique.map(o=>`<button class="production-option" data-produce="${o.item}" data-tile="${o.tile??''}" title="${esc(PRODUCTION[o.item].description||'训练 '+orderName(c.owner,o.item))}"><span class="item-icon">${productionIcon(o.item)}</span><span>${esc(orderName(c.owner,o.item))}</span><small>${o.adjacency?'相邻 +'+o.adjacency+' · ':''}${o.turns} 周期${UNITS[o.item]&&unitUpkeep(o.item,owner).total>0?' · 军费 '+fmt(unitUpkeep(o.item,owner).total)+'/周期':''}</small></button>`).join('')}`:'';}).join('')}</div><div class="action-grid"><button id="trade-action">${game.settings?.traderRules?'商路':'建立贸易'}</button><button id="city-fire">城墙攻击</button></div>`:''}</div>`;
    if(control&&nuclearOrigin(game,c)!=null)$('inspector').querySelector('.inspector-body').append(...payloadButtons(owner,false,c));
    if($('city-national-policy'))$('city-national-policy').onclick=()=>{selectedPlayer=c.owner;openModal('leaders');};
    $('inspector').querySelectorAll('[data-govern]').forEach(b=>b.onclick=()=>act({type:'governCity',city:c.id,item:b.dataset.govern,expectedCost:Number(b.dataset.cost)},c.owner));
    $('inspector').querySelectorAll('[data-produce]').forEach(b=>{if(work?.item===b.dataset.produce&&(work.tile??null)===(b.dataset.tile?Number(b.dataset.tile):null)){b.disabled=true;b.classList.add('current-production');b.setAttribute('aria-pressed','true');b.title='当前生产项目';}});
    $('inspector').querySelectorAll('[data-produce]').forEach(b=>b.onclick=()=>{const item=b.dataset.produce,target=b.dataset.tile;if(BUILDINGS[item]?.kind==='district'||WONDERS[item])beginCityPlacement(c,item);else {const fort=$('fortress-deployment')?.value,spec=UNITS[item];act({type:'produce',city:c.id,item,...(target?{tile:Number(target)}:{}),...(fort&&spec&&!spec.civilian&&(spec.domain||'land')==='land'?{fortress:Number(fort)}:{})});}});
    $('inspector').querySelectorAll('[data-select-unit]').forEach(b=>b.onclick=()=>{const u=game.units.find(x=>x.id===Number(b.dataset.selectUnit));selection={type:'unit',id:u.id,tile:u.tile};renderAll();acknowledgeUnit(u);});
    if($('trade-action'))$('trade-action').onclick=()=>tradeDialog(c);if($('city-fire'))$('city-fire').onclick=()=>cityAttackMode(c);
    if(control){const buy=document.createElement('button');buy.className='quiet-button';buy.style.width='100%';buy.style.margin='12px 0 0';buy.textContent='⚙ 城市生产 · 金币 · 信仰';buy.onclick=()=>openCityWorkshop(c.id);$('inspector').querySelector('.inspector-body').append(buy);
      $('inspector').querySelector('.inspector-head').insertAdjacentHTML('beforeend',landButton(false,c.id)+landButton(true,c.id));
    }
  }else if(selection.type==='unit'){
    const u=game.units.find(x=>x.id===selection.id);if(!u){selection=null;renderInspector();return;}selection.tile=u.tile;const spec=UNITS[u.type],owner=game.players[u.owner],state=game.cityStates?.states.find(s=>-s.id-1===u.owner),control=owner&&canControl(u.owner),inactive=u.acted||u.moves<=0||u.receivingTreatment;
    const formation=[];
    if(!['sea','air'].includes(spec.domain)&&u.type!=='envoy'){
      if(u.linkedUnit===undefined)formation.push(['linkUnits','链接支援 / 陆军']);
      else{
        if(game.units.find(v=>v.id===u.linkedUnit)?.tile===u.tile)formation.push(['separate','分离移动']);
        formation.push(['unlinkUnits','解除链接']);
      }
    }
    $('inspector').innerHTML=`<div class="inspector-head"><span class="eyebrow">${spec.civilian?'CIVILIAN UNIT':'MILITARY UNIT'}</span><h2>${unitGlyph(u.type)} ${spec.name}</h2><p style="color:${owner?.color?safeColor(owner.color):(state?'#adbdc1':'#d58c73')}">${esc(unitFactionName(game,u,view))} · ${u.level?'晋升 '+u.level+' 级':'新兵'}</p></div><div class="inspector-body">${owner?.id===p.id?mobileFinanceMarkup(owner):''}${unitFacts(u,spec,owner,control)}<details class="unit-manual"><summary>作战与移动</summary><p class="inspector-note unit-movement">${spec.domain==='air'?'转场范围：'+spec.rebaseRange+' 格':'单次移动上限：'+(u.movementAllowance??movementStepLimit(u.type))+' 格'}<br>控制区内停步，仍可攻击。海军进入敌方领海额外消耗 1 点移动力。<br>${spec.navalOnly?esc(spec.description)+'<br>':spec.airOnly?'只能攻击空中单位；不能攻击地面部队或城市。<br>':spec.siege?`攻城特攻：${WALL_TIERS[spec.siegeTier].name} ${fmt(175*cityDamageMultiplier(u.type))}% 破墙倍率，其他等级 ${fmt(87.5*cityDamageMultiplier(u.type))}%。<br>`:!spec.civilian?'无破墙特长或攻城支援时，每次仅造成 1 点墙伤。<br>':''}${spec.ranged&&cityDamageMultiplier(u.type)<1?'早期远程：对城伤害为普通伤害的 '+fmt(cityDamageMultiplier(u.type)*100)+'%。<br>':''}${owner&&(owner.era??civilizationEra(owner))<=3?'本土防卫：己方领土上攻防 +5，工业时代起取消。<br>':''}${spec.domain==='air'?`攻击范围 ${u.range||spec.range} 格 · 转场 ${spec.rebaseRange} 格`+' · 市中心 1 架 · 机场 4 至 8 架 · 航母 2 至 5 架<br>':''}${spec.antiSubmarine?'对潜艇防守 +'+spec.antiSubmarine+' 战斗力；可用反潜武器攻击已探测潜艇。<br>':''}${spec.antiCavalry?'反骑兵：对骑兵攻防 +'+spec.antiCavalry+' 战斗力。<br>':''}${u.embarked?'登陆后恢复原兵种战力。':''}${spec.medical?'相邻陆军恢复 '+spec.medical+' 生命。'+(session.mode==='turns'?'':'施术 2 秒，冷却 12 秒。'):''}</p></details>${u.linkedUnit!==undefined?`<p class="inspector-note">链接编队：${UNITS[game.units.find(v=>v.id===u.linkedUnit)?.type]?.name||'队友'} · 最多 2 人。同格后同步行军，采用较慢成员速度。</p>`:''}${carrierMarkup(u,control)}${veteranMarkup(u,control)}${control?upgradeMarkup(u):''}${control?`<div class="action-grid">${session.mode!=='turns'&&(u.activity||u.acted)?'<button class="wide" id="cancel-unit-order">取消排队 / 停止移动</button>':''}${formation.map(([type,label])=>`<button class="wide" data-unit-action="${type}" ${inactive?'disabled':''}>${label}</button>`).join('')}<button data-unit-action="${spec.domain==='air'?'rebase':'move'}" ${inactive||(u.moveUntil||0)>(session.time||0)?'disabled':''}>⌖ ${spec.domain==='air'?'转场 · 右键选择基地':'移动'}</button><button data-unit-action="fortify" ${inactive?'disabled':''}>♧ ${spec.domain==='air'?'基地维修':u.embarked?'停泊休整':'驻防恢复'}</button>${u.type==='giantdeathrobot'?`<button class="wide" data-unit-action="jump" ${inactive||!(owner?.techs||[]).includes('futuretech')||u.moves<2?'disabled':''}>动力跳跃${(owner?.techs||[]).includes('futuretech')?' · 2 移动力':' · 未来科技解锁'}</button><p class="inspector-note wide">${u.ranged?'远程火炮已解锁 · 射程 3 格':'近战模式 · 未来科技解锁远程火炮与跳跃'}</p>`:''}${!spec.civilian?`<button data-unit-action="attackCityState" ${inactive?'disabled':''}>⚔ 攻击城邦</button><button data-unit-action="attack" ${inactive||u.embarked||(u.attackUntil||0)>(session.time||0)?'disabled':''}>⚔ 发动攻击</button>${spec.domain!=='air'?`<button data-unit-action="plunderTrade" ${inactive?'disabled':''}>掠夺商路</button><button data-unit-action="pillage" ${inactive?'disabled':''}>掠夺物资</button><button data-unit-action="destroyRoad" ${inactive?'disabled':''}>摧毁道路</button><button data-unit-action="destroyFort" ${inactive?'disabled':''}>摧毁堡垒</button>`:''}`:''}${u.type==='envoy'?'<button class="wide" data-unit-action="recallEnvoy">撤回使团</button>':''}${u.type==='settler'?`<button class="wide" data-unit-action="found" ${inactive||u.embarked?'disabled':''}>⚑ 在此建立城市</button>`:''}${u.type==='builder'?`<p class="inspector-note wide">堡垒 ${owner.fortresses?.used||0} / ${owner.fortresses?.limit||5} · ${owner.fortresses?.goldCost||45} 金币 ${session.mode==='turns'?'':'· '+(owner.fortresses?.seconds||12)+' 秒'}</p><button class="wide" data-unit-action="buildFort" ${inactive?'disabled':''}>建造堡垒</button><button data-unit-action="buildRoad" ${inactive?'disabled':''}>铺设道路</button><button data-unit-action="repair" ${inactive?'disabled':''}>修复设施</button><button class="wide" data-unit-action="improve" ${tile.resource==='horses'?'data-horse-site':tile.resource==='silk'?'data-silk-site':''} ${inactive||tile.owner!==u.owner||!improvementFor(owner,tile)?'disabled':''}>⚒ ${tile.owner!==u.owner?'需在己方领土内':tile.resource==='horses'&&tile.improvement==='pasture'?(tile.pillaged?'养马场待修复':'已有养马场'):tile.resource==='horses'&&inactive&&improvementFor(owner,tile)?'养马场 · 行动力不足':improvementFor(owner,tile)?'建造'+improvementName(tile,improvementFor(owner,tile)):tile.improvement?'此地已有改良':'改良尚未解锁'}</button>${canRemoveImprovement(owner,tile)?`<button class="wide" data-unit-action="removeImprovement" ${inactive?'disabled':''}>拆除${IMPROVEMENTS[tile.improvement].name}</button>`:''}${harvestSpec(owner,tile)&&game.cities.some(c=>c.id===tile.territoryCity&&c.owner===owner.id&&dist(tile,game.map.tiles[c.tile],game.map)<=3)?`<button class="wide" data-unit-action="harvestResource" ${inactive?'disabled':''}>收获${RESOURCES[tile.resource].name}</button>`:''}${featureWorkButton(owner,tile,inactive||!u.charges)}${chopTechnology(tile)?`<button class="wide" data-unit-action="chop" ${inactive||tile.owner!==u.owner||!canChop(owner,tile)||!game.cities.some(c=>c.owner===u.owner&&dist(game.map.tiles[c.tile],tile,game.map)<=3)?'disabled':''}>♧ ${tile.plantedForest?'清除人工林':tile.feature==='forest'?'砍伐森林':'清理雨林'}</button>`:''}`:''}${spec.medical?`<button class="wide" data-unit-action="heal" ${inactive||(u.supportUntil||0)>(session.time||0)?'disabled':''}>❧ 治疗伤员</button>`:''}${spec.religious&&!spec.religiousHealer?`<button class="wide" data-unit-action="spread" ${inactive?'disabled':''}>☼ ${u.type==='inquisitor'?'清除异教':'传播信条'}</button>`:''}</div>`:'<p class="inspector-note">接管此文明，即可指挥这支单位。</p>'}${u.type==='builder'&&tile.feature&&tile.resource!=='horses'?`<p class="inspector-note">${tile.feature==='marsh'?'沼泽提供 1 食物，解锁「灌溉」后可清除。':tile.plantedForest?'人工林可建伐木场，砍伐不提供生产力。':tile.feature==='forest'?'森林伐木场需要「机械」；砍伐需要「采矿业」。':'雨林伐木场需要「机械」和「批量生产」；清理需要「青铜铸造」。'}${tile.resource&&resourceImprovement(tile)!=='camp'?'资源设施需要先清理树木。':''}<br>砍伐消耗 1 次建造次数，为附近城市增加生产力；地块清空后，需另一次行动建造设施。</p>`:''}<h3>所在地块</h3><p class="inspector-note">${TERRAINS[renderer.terrainType(tile)]?.name||'未知'}${tile.hill?'丘陵':''}${featureName(tile)?' · '+featureName(tile):''}${tile.resource?' · '+RESOURCES[tile.resource].name:''}<br>坐标 ${tile.q}, ${tile.r}</p></div>`;
    if((view===u.owner||view<0)&&u.supplyShortage){const badge=document.createElement('span');badge.className='quiet-button';badge.tabIndex=0;badge.textContent='⚠ 缺补给';badge.title=(RESOURCES[spec.resource]?.name||'战略资源')+'不足，本周期战斗力 −8。';badge.setAttribute('aria-label',badge.title);$('inspector').querySelector('.inspector-body').prepend(badge);}
    if(control&&['archaeologist','naturalist','rockband','guru','apostle','inquisitor','journalist'].includes(u.type)){const b=document.createElement('button');b.dataset.civilianMission='';b.className='quiet-button';b.textContent={journalist:'采访报道',archaeologist:'发掘文物',naturalist:'建立国家公园',rockband:'举办巡演',guru:'治疗宗教单位',apostle:'神学辩论',inquisitor:'神学辩论'}[u.type];b.onclick=()=>unitMissionDialog(u);$('inspector').querySelector('.inspector-body').append(b);}
    if(control&&u.type==='builder'&&patronSiteAllowed(owner,tile)){
      const anchor=$('inspector').querySelector('[data-unit-action="improve"]');
      for(const [id,site] of Object.entries(PATRON_SITES)){
        if(!game.cityStates?.states?.some(s=>s.name===site.state&&s.suzerain===owner.id&&s.capturedBy===null&&!s.wars.includes(owner.id)))continue;
        const b=document.createElement('button');
        b.dataset.unitAction='improve';b.dataset.site=id;b.className='wide';b.disabled=inactive;
        b.textContent='建造'+site.name;b.title=site.state+' · '+site.description;
        anchor?.after(b);
      }
    }
    if(control&&u.type==='trader'){const b=document.createElement('button');b.className='quiet-button';b.textContent='商路与驻地';b.dataset.traderOrder='';b.dataset.unitAction='trade';b.disabled=inactive;$('inspector').querySelector('.inspector-body').prepend(b);}
    if(control&&spec.engineer)engineerButtons($('inspector').querySelector('.inspector-body'),game,u,inactive,unitCommand);
    if(u.greatPerson){
      const person=GREAT_PEOPLE.find(v=>v.key===u.greatPerson);
      if(person){
        $('inspector').querySelector('.inspector-head h2').textContent=person.name;
        const info=document.createElement('div');info.className='great-person-inspector';
        info.innerHTML='<h3>人物能力 · 剩余 '+u.charges+' 次</h3><p class="inspector-note">'+esc(person.effectDescription)+'</p>'+(control?'<button class="wide" data-open-great-person>查看档案与激活</button>':'');
        $('inspector').querySelector('.inspector-body').prepend(info);
        info.querySelector('[data-open-great-person]')?.addEventListener('click',()=>{focusGreatPerson(person.key);openModal('greatpeople',{archive:true});});
      }
    }
    $('inspector').querySelectorAll('[data-unit-panel]').forEach(b=>b.onclick=()=>unitPanels.open(b.dataset.unitPanel));
    if(control){const grid=$('inspector').querySelector('.action-grid');if(grid){
      if(tile.fort?.owner===u.owner&&!spec.civilian&&!['sea','air'].includes(spec.domain)&&spec.strength>0){
        const wait=reliefWait(tile.fort),button=document.createElement('button');
        const reason=wait?'冷却 '+reliefDuration(wait):tile.fort.hp!==160||tile.pillaged?'需修复堡垒':
          !tile.road?'需铺设道路':tile.roadPillaged?'需修复道路':u.linkedUnit!==undefined?'需解除编队':'';
        button.dataset.unitAction='fortRelief';button.className='wide';
        button.disabled=inactive||!!reason;
        button.textContent='烽火换防'+(reason?' · '+reason:'');
        if(wait)button.dataset.reliefWait=reliefDuration(wait);
        else if(!reason)button.title=`烽火换防 · 与伤兵换位 · 己方道路 ${FORT_RELIEF.range} 格内 · 冷却 ${reliefDuration()}`;
        grid.append(button);
      }
      if(spec.dropRange){
        const button=document.createElement('button');
        button.dataset.unitAction='jump';button.textContent='右键空投 · 2 移动力';
        button.disabled=inactive||u.moves<2;grid.append(button);
      }
      if(spec.airOnly&&spec.domain==='air'){const button=document.createElement('button');button.textContent=u.airPatrolCity!==undefined?'取消城市巡逻':'部署城市上空巡逻';button.dataset.unitAction=u.airPatrolCity!==undefined?'cancelPatrol':'patrol';grid.append(button);}
      if(nuclearOrigin(game,u)!=null)grid.append(...payloadButtons(owner,inactive));
    }}
    if($('cancel-unit-order'))$('cancel-unit-order').onclick=()=>mutate('cancel-order',{player:u.owner,unit:u.id});$('inspector').querySelectorAll('[data-unit-action]').forEach(b=>b.onclick=()=>unitCommand(u,b.dataset.unitAction,b.dataset.site||b.dataset.device));
  }else{
    const owner=cityOwnerView(game,tile.owner),state=game.cityStates?.states.find(s=>s.id===tile.cityState||s.id===tile.cityStateTerritory),r=RESOURCES[tile.resource];$('inspector').innerHTML=`<div class="inspector-head"><span class="eyebrow">TILE · ${tile.q}, ${tile.r}</span><h2>${tile.hidden?'未知的土地':esc(tileTitle(tile))}</h2><p>${tile.hidden?'派出侦察兵，揭开战争迷雾。':tile.surveyed?'仅测绘地形':owner?esc(owner.name)+' 的领土':state?esc(state.name)+' · 城邦领地':'尚未属于任何文明'}</p></div><div class="inspector-body"><p class="inspector-note">${tile.hidden?'探索才能获知地形与资源。':`${featureName(tile)?featureName(tile)+'<br>':''}${tile.river?'河流：建城可增加住房。<br>':''}${r?`${r.icon} ${r.name} · ${{bonus:'加成',luxury:'奢侈',strategic:'战略'}[r.category]}资源<br>`:''}${tile.improvement?'已建 '+improvementName(tile)+'<br>':''}${tile.construction?'施工中：'+esc(PRODUCTION[tile.construction.item]?.name||'项目')+' · '+(tile.construction.stage==='started'?'地基':'搭建中')+'<br>':''}${tile.district?'已建 '+esc(districtTitle(tile))+'<br>':''}${tile.depot?'前线补给站 · '+(tile.roadPillaged?'待抢修':tile.depotOnline===true?'运转中':tile.depotOnline===false?'补给中断':'仓库')+'<br>':''}${tile.fort?'堡垒：'+Math.round(tile.fort.hp)+' / 160 生命 · 周围 3×3 恢复生命<br>':''}${tile.road?'道路：'+(tile.roadPillaged?'已被摧毁':'可加速行军')+'<br>':''}${tile.pillaged?'设施已被掠夺，需要建筑工修复。<br>':''}${tile.village?'部落村庄：首次进入可获得金币、信仰、尤里卡、灵感、晋升、治疗、单位、人口或战略物资。<br>':''}${tile.archaeology?(tile.archaeology==='shipwreck'?'沉船遗址':'考古遗址')+' '+ruleHelp('考古','用考古学家发掘，文物需要考古博物馆空槽。')+'<br>':''}${tile.ruin?'古代遗迹：单位进入后获得奖励。<br>':''}${tile.camp?'蛮族营寨：间隔派出增援，格内无蛮族时立即清除。<br>':''}${tile.terrain==='mountain'?'山脉不可通行，为学院和圣地提供相邻加成。':''}`}</p>${!tile.hidden&&!tile.surveyed?'<h3>地块产出 · '+esc(tileYieldPerspective(game,tile,view,currentPlayer()).label)+'</h3>'+yieldGrid(renderer.tileYields(tile))+'<p class="inspector-note">包含地形、丘陵、植被、河流、资源、改良及所示视角的科技加成。'+(tile.visible===false?'使用上次探索记录。':'')+'只有居民工作的普通地块计入城市收入；城市、区域和政策加成另计。</p>':''}</div>`;
  }
    if(selection?.type==='tile'&&tile.visible&&!tile.hidden&&canControl(selectedPlayer)){
      if(tile.fort?.owner===selectedPlayer&&reliefWait(tile.fort)){
        const note=document.createElement('p');note.className='inspector-note';
        note.textContent='烽火换防 · 冷却 '+reliefDuration(reliefWait(tile.fort));
        $('inspector').querySelector('.inspector-body')?.append(note);
      }
      const buyer=game.players[selectedPlayer];
      const offer=c=>c.tilePurchases?.find(q=>q.tile===tile.id)??c.tilePurchaseRoutes?.find(q=>q.tile===tile.id);
      const nearCity=game.cities.filter(c=>c.owner===buyer.id&&offer(c)).sort((a,b)=>offer(a).cost-offer(b).cost||a.id-b.id)[0];
      if(nearCity){
        const {cost,via}=offer(nearCity);
        const btn=document.createElement('button');btn.className='quiet-button';btn.style.width='100%';btn.style.margin='8px 0 0';btn.dataset.buyTile=String(tile.id);
        btn.innerHTML=`${via===undefined?'购入':'连买两格'} <img src="/assets/ui/annals/ic-gold.webp" alt="金币" width="18" height="18" style="vertical-align:middle"> ${cost} · ${esc(nearCity.name)}`;btn.disabled=buyer.gold<cost;
        btn.onclick=via!==undefined?()=>toggleLandPurchase(nearCity.id,offer(nearCity)):()=>act({type:'buyTile',city:nearCity.id,tile:tile.id,expectedCost:cost},buyer.id);
        $('inspector').querySelector('.inspector-body')?.append(btn);
      }
    }
    if(selection?.type==='tile'&&tile.fort&&tile.visible!==false){const city=game.cities.find(c=>(c.fortressRecruitment||[]).some(f=>f.tile===tile.id));if(city){const fort=city.fortressRecruitment.find(f=>f.tile===tile.id),panel=$('inspector').querySelector('.inspector-body'),note=document.createElement('div');note.className='inspector-note';note.innerHTML=fortressProductionMarkup(city,tile,fort);panel.append(note);const button=document.createElement('button');button.textContent=canControl(city.owner)?'选择堡垒兵种':'查看所属城市生产';button.onclick=()=>{selection={type:'city',id:city.id,tile:city.tile};renderInspector();if($('fortress-deployment'))$('fortress-deployment').value=String(tile.id);};panel.append(button);}}
  if(selection?.type==='unit'){const u=game.units.find(x=>x.id===selection.id);if(u){$('inspector').querySelector('h2').innerHTML=`${unitGlyph(u.type)} ${UNITS[u.type].name}`;$('inspector').querySelector('.inspector-head p').append(' · '+UNIT_SYMBOLS[u.type].role+' · #'+u.id);}}
  $('inspector').querySelectorAll('[data-deck-unit]').forEach(button=>button.onclick=()=>{const plane=game.units.find(v=>v.id===Number(button.dataset.deckUnit));if(plane){selection={type:'unit',id:plane.id,tile:plane.tile};renderInspector();acknowledgeUnit(plane);}});
  addInspectorClose();
  syncUnitDock();
}
function syncUnitDock(){const u=selection?.type==='unit'?game?.units.find(x=>x.id===selection.id):null,spec=u&&UNITS[u.type],owner=u&&game.players[u.owner];
  const map=renderer.instance||renderer;
  if(!u?.supply||map.supplyUnit!==u.id)map.supplyUnit=null;
  const onSupply=()=>{
    if(selection?.type!=='unit'||selection.id!==u?.id)return;
    map.supplyUnit=map.supplyUnit===u.id?null:u.id;
    renderer.dirty=true;syncUnitDock();
  };
  const care=u&&canControl(u.owner)?unitCare({u,spec,units:UNITS,esc,turns:session.mode==='turns',territory:game.map.tiles[u.tile].owner===u.owner}):'';
  updateUnitDock(u,{care,onPanel:unitPanels.open,syncPanel:unitPanels.sync,onCare:type=>{
    if(selection?.type!=='unit'||selection.id!==u?.id||!canControl(u.owner))return;
    if(type==='upgrade')unitPanels.open('upgrade');
    else if(type==='fortify')void unitCommand(u,type);
    else if(type==='recover'||type==='wake')void act({type,unit:u.id},u.owner);
  },onDetails:()=>setUnitDetails(!$('app').classList.contains('unit-details-open')),supplyVisible:()=>map.supplyUnit===u?.id,onSupply,hubName:u?.supply&&game.cities.find(c=>c.id===u.supply.hub)?.name,spec,glyph:u?unitGlyph(u.type):'',name:u?(u.greatPerson&&GREAT_PEOPLE.find(v=>v.key===u.greatPerson)?.name)||spec.name:'',control:!!(u&&owner&&canControl(u.owner)),esc,ownerColor:owner?.color,loadActions:()=>unitObservation(u),actionKey:u?`${game.id}:${session.world}:${session.revision}:${game.turn}:${u.id}:${u.tile}:${u.hp}:${u.moves}:${u.acted}:${u.stance||''}:${u.activity?.to??''}:${u.type}:${u.level}:${owner?.gold??''}`:'',allowance:u?(spec.domain==='air'?spec.rebaseRange:(u.movementAllowance||movementStepLimit(u.type))):null});}
function rankingsContext(){return {g:game,p:currentPlayer(),esc,bar,observer:view<0,openCongress:()=>openModal('congress')};}
function carrierMarkup(u,control){
 const spec=UNITS[u.type],deck=u.deck||[],fleet=u.fleet;
 if(!spec.airCapacity&&!fleet&&u.carrierId===undefined&&!spec.submarine)return '';
 return '<section class="carrier-panel">'+(spec.airCapacity?'<h3>舰载机 '+deck.length+' / '+(u.airCapacity??spec.airCapacity)+'</h3>'+deck.map(id=>{const plane=game.units.find(v=>v.id===id);return plane?'<button class="quiet-button" data-deck-unit="'+id+'">'+esc(UNITS[plane.type].name)+' · #'+id+'</button>':'';}).join('')+'<p class="inspector-note">选中飞机，使用「转场」登舰。甲板满员或航母行进时不能降落。</p>':'')+(u.carrierId!==undefined?'<p class="inspector-note">舰载机 · 随航母 #'+u.carrierId+' 移动</p>':'')+(fleet?'<h3>航母战斗群 · 已组成</h3><p class="inspector-note">攻防 +20 · 射程 +2 · 重叠射程共享 · 视野共享<br>航母 #'+fleet.carrier+' · '+fleet.members.length+' 个单位，三格编队范围。<br>远距离火力不会占城；仍需近距离接触占领。</p>':spec.airCapacity?'<h3>航母战斗群 · 尚未组成</h3><p class="inspector-note">三格内需要战舰 / 导弹巡洋舰、驱逐舰 / 两栖突击舰、潜艇 / 核潜艇，以及至少一架舰载飞机。</p>':'')+(spec.submarine?'<p class="inspector-note">只能被潜艇或能对海攻击的飞机直接攻击。</p>':'')+'</section>';
}
function unitFacts(u,spec,owner,control){
  const turns=session.mode==='turns',time=session.time||0;
  const upkeep=unitUpkeep(u.type,owner||{},game);
  const remaining=end=>fmt(Math.max(0,(end||0)-time))+' 秒';
  const status=u.activity?'执行中':u.acted?(turns?'已行动':'冷却 '+remaining(u.cooldownUntil)):'就绪';
  const rows=[
    ['行动',status],['生命',Math.round(u.hp)+' / '+(u.maxHp||spec.maxHp||100)],
    [spec.domain==='air'?'转场':'移动',spec.domain==='air'?spec.rebaseRange+' 格':fmt(u.moves)+' / '+(u.movementAllowance??movementStepLimit(u.type))],
    !spec.civilian&&['基础战力',spec.strength],
    spec.ranged&&u.ranged!==false&&['远程',spec.ranged],
    spec.ranged&&u.ranged!==false&&['射程',(u.range||spec.range)+' 格'],
    !spec.civilian&&Number.isFinite(u.xp)&&['经验',u.xp+' / '+((u.level||0)+1)*VETERAN_RANK_XP],
    u.charges&&['剩余次数',u.charges],
    !turns&&Math.max(u.moveUntil||0,u.zocUntil||0)>time&&['移动冷却',remaining(Math.max(u.moveUntil||0,u.zocUntil||0))],
    !turns&&u.attackUntil>time&&['攻击冷却',remaining(u.attackUntil)],
    u.owner>=0&&!control&&['标准军费',fmt(upkeep.total)+' 金 / '+(turns?'回合':'周期')]
  ].filter(Boolean);
  return '<div class="unit-facts">'+rows.map(([label,value])=>'<div><span>'+label+'</span><b>'+esc(String(value))+'</b></div>').join('')+'</div>'+
    (control&&u.owner>=0?'<p class="inspector-note unit-upkeep">军饷 '+fmt(upkeep.salary)+' ＋ 装备维护 '+fmt(upkeep.maintenance)+' ＝ '+fmt(upkeep.total)+' 金 / '+(turns?'回合':'周期')+'</p>':'')+
    '<p class="inspector-note unit-state">'+unitStateLabel(u)+'</p>';
}
function upgradeMarkup(u){
  const options=u.upgradeOptions||[];
  return options.map(op=>'<button type="button" class="inspection-link" data-unit-panel="upgrade" data-unit-upgrade="'+op.item+'">升级为'+esc(UNITS[op.item].name)+'<span>'+op.goldCost+' 金　›</span></button>').join('');
}
// A selection may request the same action list for the toolbar and the map.
// Share only in-flight work. A later click must see fresh legal targets.
let pendingUnitActions=null;
function unitObservation(u){
  const key=[game.id,session.world,session.revision,game.turn,view,u.owner,u.id].join(':');
  if(pendingUnitActions?.key===key)return pendingUnitActions.request;
  const request=api('observation?player='+u.owner+'&unit='+u.id+'&scope=unit&assault=1');
  pendingUnitActions={key,request};
  const done=()=>{if(pendingUnitActions?.request===request)pendingUnitActions=null;};
  request.then(done,done);
  return request;
}
// Range cells explain reach. Only the server's orders are clickable targets.
function setTargetZone(kind,origin,cells,orders){
  renderer.orderPreview=null;
  $('combat-arrow').hidden=true;
  if(!kind){renderer.targetZone=null;return;}
  const tiles=new Set(cells);
  for(const o of orders)if(o.type==='nuke'||isStrike(o)||o.type==='jump')tiles.add(o.tile);
  renderer.targetZone={kind,origin,tiles,orders};
}
function setLaunchZone(origin,orders){
  const radius=orders[0]?.hint?.launchRange;
  const cells=radius?game.map.tiles.filter(t=>dist(game.map.tiles[origin],t,game.map)<=radius).map(t=>t.id):[];
  setTargetZone('nuke',origin,cells,orders);
}
async function unitCommand(u,type,item){
  clearCombatHover();
  if(renderer.strikeLens||type==='fortRelief')cancelOrder();
  if(u.type==='trader')return tradeDialog(null,u);
  dismissHover();
  const combined=type==='move';
  if(combined&&UNITS[u.type].domain==='air')type='rebase';
  const targeted=['jump','nuke','patrol','move','separate','linkUnits','rebase','attack','attackCityState','spread','heal','fortRelief'].includes(type),request=targeted?++orderRequest:orderRequest,world=game.id,owner=selectedPlayer;
  try{
    const combat=combined||type==='attack'||type==='attackCityState';
    const obs=await unitObservation(u);
    if(targeted&&request!==orderRequest||game.id!==world||selectedPlayer!==owner||selection?.id!==u.id)return;
    const current=game.units.find(v=>v.id===u.id);
    if(targeted&&(!current||current.acted&&!(type==='move'&&session.mode==='turns')||current.tile!==u.tile))return;
    const actions=obs.legalActions.filter(a=>a.unit===u.id&&(!item||a.item===item||type==='nuke'&&item==='atomicbomb'&&!a.item)&&(
      a.type===type||combined&&a.type==='swap'||(combined||type==='attack')&&isStrike(a)
    ));
    if(type==='nuke'){beginStrike(current,item,actions,true);return;}
    if(type==='fortRelief'&&!actions.length){toast(`需要 ${FORT_RELIEF.range} 格内由己方完好道路相连、尚未行动的受伤陆军。`);return;}
    const aircraft=combat&&UNITS[u.type].domain==='air';
    if(!actions.length&&!(aircraft&&obs.airCells?.length)&&!(combined&&session.mode==='turns')){toast({found:'城市之间需要至少四格距离，且不能在水面或山脉建城。',improve:'此地块不可改良，或所需科技尚未解锁。',harvestResource:'请检查建造次数、科技及地块上的建设计划。',removeImprovement:'当前地块没有可拆除的改良设施，或已安排建设。',clearMarsh:'清除沼泽需要灌溉、可用建造次数和三格内的所属城市。',plantForest:'人工植林需要自然保护、可用建造次数和三格内的所属城市。',chop:'砍伐需要对应科技、剩余建造次数，以及三格内的己方城市。',attack:'射程内没有可攻击的目标。',upgrade:'尚无可用升级，或金币、战略资源不足。',spread:'附近没有可传播的城市。',heal:'附近没有空闲的己方陆军伤员，或治疗间隔尚未结束。'}[type]||'当前没有可用目标。');return;}
    if(targeted){
      const mapped=actions.map(a=>({...a,tile:a.tile??game.units.find(u=>u.id===a.targetUnit)?.tile??game.cities.find(c=>c.id===a.targetCity)?.tile??game.cityStates?.states.find(s=>s.id===a.state)?.tile,command:a}));
      const prompt={
        fortRelief:`烽火换防 · 右键选择伤兵 · 双方行动结束 · 冷却 ${reliefDuration()}`,
        patrol:'选择长期巡逻保护的城市 · Esc 取消',
        linkUnits:'点击同格或相邻己方支援 / 陆军建立编队 · Esc 取消',
        separate:'点击目标地块分离移动 · Esc 取消',
        jump:'动力跳跃 · 2 移动力'
      }[type]||'';
      orderMode={actions:mapped,label:type,unit:u.id,from:u.tile,prompt:session.mode==='turns'?prompt.replace('点击','右键'):prompt};
      renderer.orders=mapped;renderer.dirty=true;$('map').classList.add('order-mode');
      $('order-hint').hidden=false;$('order-hint').textContent=orderMode.prompt;
      if(type==='attack'||type==='attackCityState')$('order-hint').textContent='左键攻击 · Esc 取消';
      if(type==='nuke')setLaunchZone(u.tile,mapped);
      else if(type==='jump'&&UNITS[u.type].dropRange)setTargetZone('drop',u.tile,[],mapped);
      else if(type==='rebase'&&!combined)setTargetZone('rebase',u.tile,mapped.map(o=>o.tile),mapped);
      else if(aircraft){
        const cells=obs.airCells??game.map.tiles.filter(t=>dist(game.map.tiles[u.tile],t,game.map)<=UNITS[u.type].range).map(t=>t.id);
        setTargetZone('air',u.tile,cells,mapped);
      }else setTargetZone(null);
      if(renderer.targetZone||combined&&mapped.some(isStrike))$('order-hint').textContent='';
      orderMode.prompt=$('order-hint').textContent;
      if(combat||renderer.targetZone)renderer.refreshOrderHover?.();
    }else {const action={...actions[0]};
      if(type==='plunderTrade'&&actions.length>1){
        activeModal='trade';$('modal').dataset.page=activeModal;$('modal').classList.remove('research-modal');delete $('modal').dataset.workshop;$('modal-title').textContent='掠夺商路';$('modal-kicker').textContent='THE GOLDEN ROAD';
        $('modal-body').innerHTML=actions.map((a,i)=>{
          const route=game.tradeRoutes?.find(r=>r.id===a.route);
          return `<button class="production-option" data-raid="${i}"><span>${esc(game.players[route?.owner]?.short||'商队')} · #${a.route}</span><small>+${a.hint.gold}${yieldArt('gold')}</small></button>`;
        }).join('');
        $('modal-body').querySelectorAll('[data-raid]').forEach(b=>b.onclick=async()=>{
          if(game.id!==world||owner!==selectedPlayer)return closeModal();
          const {hint,...order}=actions[+b.dataset.raid];
          try{await act(order,owner,{rethrow:true});closeModal();}catch{}
        });
        if(!$('modal').open)$('modal').showModal();return;
      }
      if(type==='plantForest'||type==='clearMarsh'){
        const city=game.cities.find(c=>c.id===action.city),plant=type==='plantForest';
        const matches=()=>{
          const actor=game.units.find(v=>v.id===u.id),t=game.map.tiles[action.tile],p=game.players[owner];
          return city&&game.id===world&&selectedPlayer===owner&&selection?.id===u.id&&!actionBusy&&
            actor?.tile===action.tile&&!actor.acted&&actor.moves>0&&actor.charges>0&&t?.territoryCity===action.city&&
            featureWork(p,t)===type&&(action.turn===undefined||game.turn===action.turn);
        };
        if(!matches())return;
        const message=plant?'植林？消耗一次建造机会。人工林可建伐木场，砍伐不提供生产力。':
          `清除沼泽？消耗一次建造机会。${city.name} 获得 ${action.amount} 食物，地块每回合少产 1 食物。`;
        if(!await confirmConstructionClearance({message,accept:plant?'植林':'清除',icon:plant?'♧':'≈'})||!matches())return;
      }
      if(type==='removeImprovement'){
        const matches=()=>{
          const actor=game.units.find(v=>v.id===u.id),t=game.map.tiles[action.tile];
          return game.id===world&&selectedPlayer===owner&&selection?.id===u.id&&!actionBusy&&
            actor?.tile===action.tile&&!actor.acted&&actor.moves>0&&t?.owner===owner&&t.territoryCity===action.city&&
            t.improvement===action.item&&!!t.pillaged===action.pillaged&&(action.turn===undefined||game.turn===action.turn);
        };
        if(!matches()||!await confirmConstructionClearance({removal:IMPROVEMENTS[action.item].name,icon:'×'})||!matches())return;
      }
      if(type==='harvestResource'){
        const city=game.cities.find(c=>c.id===action.city),resource=RESOURCES[action.item];
        if(!city||!resource||current?.tile!==action.tile||actionBusy)return;
        const gain=(action.hint.yield==='gold'?'国库':city.name)+' +'+action.amount+' '+YIELD_LABELS[action.hint.yield];
        if(!await confirmConstructionClearance({resource:resource.name,icon:resource.icon,harvest:gain})||
          game.id!==world||selectedPlayer!==owner||selection?.id!==u.id||actionBusy||game.units.find(v=>v.id===u.id)?.tile!==action.tile)return;
      }
      if(type==='upgrade')action.expectedCost=u.upgradeOptions?.find(op=>op.item===item)?.goldCost??action.hint.goldCost;delete action.hint;act(action);}
  }catch(e){toast(e.message,true);}
}
function placementCovered(t){const parts=[TERRAINS[t.terrain]?.name||t.terrain];if(t.hill)parts.push('丘陵');if(t.feature)parts.push({forest:'树林',jungle:'雨林',marsh:'沼泽',floodplain:'泛滥平原',oasis:'绿洲',geothermal:'地热裂缝',reef:'珊瑚礁',ice:'冰川'}[t.feature]||t.feature);if(t.resource&&RESOURCES[t.resource])parts.push(RESOURCES[t.resource].name);if(t.improvement)parts.push((IMPROVEMENTS[t.improvement]?.name||t.improvement)+(t.pillaged?'（已掠夺）':''));return parts.join(' · ');}
// Player-visible reasons a plot in the city's reach cannot take this district or wonder (own territory is always visible).
function placementBlockReason(city,item,t){const spec=PRODUCTION[item];if(t.owner!==city.owner)return t.owner==null?'不在本国领土内':'不属于本国';if(t.cityId!=null)return '城市中心';if(t.district)return '已有'+(PRODUCTION[t.district.item]?.name||'区域');if(t.fort)return '已有堡垒';if(t.naturalWonder)return '自然奇观所在地';const deposit=RESOURCES[t.resource];if(deposit&&deposit.category!=='bonus')return '不能移除'+(deposit.category==='luxury'?'奢侈':'战略')+'资源：'+deposit.name;if(t.terrain==='mountain'&&!WONDERS[item])return '山脉不能建造区域';if(!WONDERS[item]&&Boolean(spec?.water)!==isWater(t))return spec?.water?'只能建在近海水域':'不能建在水域';if(item==='canal'&&(t.hill||!game.map.tiles.some(n=>!n.hidden&&isWater(n)&&dist(n,t,game.map)===1)))return '运河需要邻接水域的平地';if(item==='preserve'&&t.improvement)return '保护区需要无改良设施的地块';if(game.cities.some(o=>o.id!==city.id&&o.owner===city.owner&&o.production?.tile===t.id))return '另一座城市正在此处建设';return WONDERS[item]?'不满足此奇观的地形或位置要求':'当前不可建造';}
$('inspector').addEventListener('click',event=>{
  const button=event.target.closest('[data-buy-land],[data-citizens]');
  if(button)toggleLandPurchase(Number(button.dataset.buyLand??button.dataset.citizens),null,button.hasAttribute('data-citizens'));
});
function toggleLandPurchase(id,pending=null,citizens=false){
  const stop=orderMode?.land?.city===id&&orderMode.land.citizens===citizens;
  cancelOrder();
  if(stop)return;
  const city=game.cities.find(c=>c.id===id);
  if(!city||!canControl(city.owner)||game.winner)return;
  if(!citizens&&!city.tilePurchases?.length&&!city.tileGrowth){toast('本城暂无可购买的地块。');return;}
  if(activeModal==='cityWorkshop')closeModal();
  selection={type:'city',id,tile:city.tile};
  orderMode={label:citizens?'setCityWorkTile':'buyTile',actions:[],land:{citizens,city:id,owner:city.owner,seat:view,world:game.id,pending}};
  setPanel('right',true);
  renderAll();
  // Keep citizen markers legible on narrow screens, even if the outer ring needs panning.
  const fit=Math.max(.65,Math.min((renderer.width-104)/(6*R*SQ),(renderer.height-230)/(9*R*.6)));
  renderer.focus(city.tile,Math.min(DEFAULT_ZOOM,citizens?Math.max(1,fit):fit));
  $('map').focus({preventScroll:true});
}
function citizenReadout(tile,event){
  const label=event&&tile&&renderer.placementLabels?.find(l=>l.tile===tile.id);
  if(!label?.worker||tile.hidden||!tile.visible){$('hover').hidden=true;return;}
  const prior=label.worker==='swap'&&game.cities.find(c=>c.id===tile.territoryCity);
  const status=label.chosen||prior?.workLocks?.includes(tile.id)?'已锁定':label.working||prior?.worked?.includes(tile.id)?'工作中':'空闲';
  const title=prior?esc(prior.name)+' · '+status:status;
  const action=label.chosen?'解锁':prior?'划归本城':'锁定市民';
  const el=$('hover');
  el.innerHTML='<strong>'+title+'</strong><span>点击'+action+'</span>'+tileYieldReadout(tile);
  el.hidden=false;placeTooltip(el,event.clientX,event.clientY);
}
function citizenLabels(city){
  const map=game.map,center=map.tiles[city.tile],locks=new Set(city.workLocks||[]),worked=new Set(city.worked||[]);
  const towns=new Set(game.cities.filter(c=>c.owner===city.owner).map(c=>c.id));
  return map.tiles.filter(t=>t.visible&&!t.hidden&&t.owner===city.owner&&t.cityId==null&&!t.district&&!t.fort&&
    t.terrain!=='mountain'&&towns.has(t.territoryCity)&&dist(t,center,map)<=3).map(t=>({
    tile:t.id,buyTile:true,worker:locks.has(t.id)?'unlock':t.territoryCity===city.id?'lock':'swap',
    working:worked.has(t.id),chosen:locks.has(t.id)
  }));
}
function syncLandPurchase(){
  const mode=orderMode,land=mode.land;
  const city=game.cities.find(c=>c.id===land.city&&c.owner===land.owner);
  if(!city||!finishPlacementContext(land)||!canControl(land.owner)||game.winner||selection?.type!=='city'||selection.id!==land.city){cancelOrder();return;}
  if(land.citizens){
    const labels=citizenLabels(city);
    if(!labels.length){cancelOrder();toast('暂无可分配的地块');return;}
    mode.prompt='';
    showPlotLabels(mode,labels);return;
  }
  const gold=game.players[land.owner].gold;
  const seen=id=>game.map.tiles[id]?.visible&&!game.map.tiles[id].hidden;
  const quotes=[...(city.tilePurchases||[]),...(city.tilePurchaseRoutes||[])].filter(q=>seen(q.tile)&&(q.via===undefined||seen(q.via)));
  const growth=city.tileGrowth;
  if(!quotes.length&&!growth){cancelOrder();return;}
  const pending=land.pending;
  if(pending&&!quotes.some(q=>q.tile===pending.tile&&q.via===pending.via&&q.cost===pending.cost&&gold>=q.cost))land.pending=null;
  const labels=quotes.map(({tile,cost,via})=>({tile,buyTile:true,text:String(cost),via,best:gold>=cost,unaffordable:gold<cost,
    chosen:land.pending?.tile===tile,bridge:land.pending?.via===tile}));
  if(growth&&seen(growth.tile)){
    const mark=labels.find(l=>l.tile===growth.tile);
    if(mark)mark.turns=growth.turns;
    else labels.push({tile:growth.tile,buyTile:true,growthOnly:true,turns:growth.turns});
  }
  mode.prompt=land.pending?'再次点击确认连买两格':!quotes.length?'文化扩张 · '+growth.turns+' 回合':
    !labels.some(l=>l.best)?'金币不足':'';
  showPlotLabels(mode,labels);
}
function landReadout(mode,id){
  const hint=$('order-hint');
  const linked=renderer.placementLabels?.some(l=>l.tile===id&&l.via!==undefined);
  const text=mode.prompt||(linked?'虚线标价含沿途地块':'');
  if(hint.textContent!==text)hint.textContent=text;
  hint.hidden=!text;
}
function showPlotLabels(mode,labels){
  const land=mode.land,stamp=JSON.stringify(labels);
  if(stamp!==land.stamp){
    land.stamp=stamp;
    renderer.placementLabels=labels;
    renderer.planningLensRevision=(renderer.planningLensRevision||0)+1;
    renderer.dirty=true;
  }
  $('map').classList.add('order-mode');
  const hint=$('order-hint');
  if(land.citizens){hint.hidden=false;showCitizenFocus(hint,mode);}
  else landReadout(mode,renderer.hovered);
  for(const b of $('inspector').querySelectorAll(land.citizens?'[data-citizens]':'[data-buy-land]'))b.setAttribute('aria-pressed','true');
}
function showCitizenFocus(hint,mode){
  const land=mode.land,city=game.cities.find(c=>c.id===land.city);
  const focus=city.workFocus,values=typeof focus==='string'?{[focus]:1}:focus||{};
  const working=city.worked?.length||0,locked=city.workLocks?.length||0;
  const specialists=Object.values(city.specialistsAssigned||{}).reduce((n,x)=>n+x,0);
  const workforce='工作地块 '+working+(specialists?' · 专家 '+specialists:'/'+city.population);
  const stamp=JSON.stringify([city.id,city.name,workforce,locked,city.yields,values]);
  if(hint.firstElementChild?.dataset.focusStamp===stamp)return;
  const bar=document.createElement('div');
  bar.className='citizen-bar';bar.dataset.focusStamp=stamp;
  bar.innerHTML='<div class="citizen-title"><strong>'+esc(city.name)+'</strong><span>'+workforce+'</span><span>锁定 '+locked+'</span><button type="button">完成</button></div>';
  bar.querySelector('button').onclick=()=>{
    if(orderMode!==mode)return;
    cancelOrder();$('map').focus({preventScroll:true});
  };
  const group=document.createElement('div');
  group.className='citizen-priorities';
  group.setAttribute('role','group');group.setAttribute('aria-label','市民产出偏好');
  for(const key of ['food','production','gold','science','culture','faith','auto']){
    const button=document.createElement('button'),current=values[key]||0;
    const name=key==='auto'?'自动':YIELD_LABELS[key];
    const state=current>0?'优先':current<0?'减少':'平衡';
    button.type='button';button.dataset.yield=key;button.dataset.preference=String(current);
    button.innerHTML=key==='auto'?'自动':yieldArt(key)+'<b>'+fmt(city.yields?.[key]||0)+'</b>';
    if(current)button.insertAdjacentHTML('beforeend','<i aria-hidden="true">'+(current>0?'↑':'↓')+'</i>');
    button.title=key==='auto'?'恢复自动平衡':name+' · '+state+'（点击依次切换优先、减少、平衡）';
    button.setAttribute('aria-label',button.title);
    button.setAttribute('aria-pressed',String(key==='auto'?!focus:!!current));
    button.onclick=async()=>{
      if(orderMode!==mode||actionBusy||land.submitting||!finishPlacementContext(land)||!canControl(land.owner))return;
      const next={...values};
      if(current<0)delete next[key];else next[key]=current? -1:1;
      const choice=key==='auto'||!Object.keys(next).length?'auto':next;
      land.submitting=true;
      try{
        await act({type:'setCityWorkFocus',city:land.city,focus:choice},land.owner,{keepOrder:true,rethrow:true});
        if(orderMode===mode&&document.activeElement===document.body)
          hint.querySelector('[data-yield="'+key+'"]')?.focus({preventScroll:true});
      }catch{if(orderMode===mode)await refresh(true);}
      finally{land.submitting=false;}
    };
    group.append(button);
  }
  bar.append(group);
  hint.replaceChildren(bar);
}
async function purchaseLand(tile){
  const mode=orderMode,p=mode.land;
  if(p.submitting||actionBusy)return;
  if(!finishPlacementContext(p)||!canControl(p.owner)||selection?.id!==p.city||game.winner){cancelOrder();return;}
  const city=game.cities.find(c=>c.id===p.city);
  if(p.citizens){
    const entry=city&&citizenLabels(city).find(l=>l.tile===tile?.id);
    if(!entry)return;
    p.submitting=true;
    try{
      dismissHover();
      await act({type:'setCityWorkTile',city:p.city,tile:entry.tile,mode:entry.worker},p.owner,{keepOrder:true,rethrow:true});
    }catch{
      if(orderMode===mode)await refresh(true);
    }finally{p.submitting=false;}
    return;
  }
  const quote=city?.tilePurchases?.find(q=>q.tile===tile?.id)??city?.tilePurchaseRoutes?.find(q=>q.tile===tile?.id);
  if(!quote||tile.hidden||!tile.visible){p.pending=null;syncLandPurchase();return;}
  if(game.players[p.owner].gold<quote.cost){toast('金币不足',true);return;}
  if(quote.via!==undefined&&(p.pending?.tile!==tile.id||p.pending.via!==quote.via||p.pending.cost!==quote.cost)){
    p.pending=quote;syncLandPurchase();return;
  }
  p.submitting=true;p.pending=null;
  try{
    await act({type:'buyTile',city:p.city,tile:tile.id,via:quote.via,expectedCost:quote.cost},p.owner,{keepOrder:true,rethrow:true});
  }catch{
    if(orderMode===mode)await refresh(true);
  }finally{p.submitting=false;}
}
function beginCityPlacement(city,item,{queue=false,reopen=false}={}){
  const current=game.cities.find(c=>c.id===city.id&&c.owner===city.owner);
  if(!current||!PRODUCTION[item]||!canControl(current.owner)){toast('现在不能安排这座城市的生产。',true);return false;}
  const yieldKey=DISTRICT_YIELD[PRODUCTION[item]?.replaces||item],quoted=(current.options||[]).filter(a=>a.item===item&&Number.isInteger(a.tile)),queueBlocked=new Map();
  const actions=quoted.flatMap(a=>{
    const t=game.map.tiles[a.tile];if(!t||t.hidden)return [];
    if(queue&&a.queueBlocked){queueBlocked.set(a.tile,typeof a.queueBlocked==='string'?a.queueBlocked:'此地块已被当前生产或队列占用');return [];}
    const y=renderer.tileYields(t);
    return [{type:'produce',city:current.id,item,tile:a.tile,...(queue?{queue:true}:{}),hint:{clearResource:a.clearResource,adjacency:a.adjacency||0,yieldKey,foodLost:y.food,productionLost:y.production,covered:placementCovered(t),shelved:a.shelved||0}}];
  }).sort((a,b)=>b.hint.adjacency-a.hint.adjacency);
  if(!actions.length){toast(queueBlocked.size?'可用地块都已被在建或排队项目占用。':'这座城市没有可以建造'+orderName(current.owner,item)+'的地块。',true);return false;}
  cancelOrder();
  const home=game.map.tiles[current.tile],legal=new Map(actions.map(a=>[a.tile,a])),blocked=new Map(queueBlocked);
  for(const t of game.map.tiles)if(!t.hidden&&t.visible!==false&&!legal.has(t.id)&&!blocked.has(t.id)&&dist(t,home,game.map)<=2)blocked.set(t.id,placementBlockReason(current,item,t));
  const best=actions[0].hint.adjacency,placement={city:current.id,item,queue,reopen,owner:current.owner,world:game.id,seat:view,legal,blocked,submitting:false};
  orderMode={actions,label:'produce',placement};
  // One shared bonus needs only its yield icon. Show figures when the values differ.
  const compare=yieldKey&&actions.some(a=>a.hint.adjacency!==best);
  const symbolOnly=compare&&best>0&&actions.every(a=>!a.hint.adjacency||a.hint.adjacency===best);
  renderer.orders=actions;
  renderer.placementLabels=[
    ...actions.map(a=>({tile:a.tile,adjacency:a.hint.adjacency,yieldKey:compare?yieldKey:null,symbolOnly,best:a.hint.adjacency===best&&best>0})),
    ...[...blocked.keys()].map(tile=>({tile,blocked:true}))
  ];
  dismissHover();
  renderer.dirty=true;$('map').classList.add('order-mode','production-placement');
  renderer.focus(home.id);
  return true;
}
function finishPlacementContext(p){
  return !menuShown&&game?.id===p.world&&view===p.seat&&selectedPlayer===p.owner&&game.cities.some(c=>c.id===p.city&&c.owner===p.owner);
}
function cancelCityPlacement(){
  const p=orderMode?.placement;if(!p)return;
  cancelOrder();if(p.reopen&&!activeModal&&finishPlacementContext(p))openCityWorkshop(p.city);
}
async function submitCityPlacement(tile){
  const p=orderMode?.placement;if(!p||p.submitting)return;
  if(!finishPlacementContext(p)||!canControl(p.owner)){cancelOrder();return;}
  const choice=p.legal.get(tile.id);
  if(!choice){toast(p.blocked.has(tile.id)?'此处不能建造：'+p.blocked.get(tile.id):'请选择能建造的绿色地块。',true);return;}
  if(actionBusy){toast('上一项操作尚未完成，请稍后点绿格。');return;}
  const {hint,...action}=choice,request=orderRequest;
  p.submitting=true;
  if(hint.clearResource){
    const deposit=RESOURCES[hint.clearResource],city=game.cities.find(c=>c.id===p.city);
    if(!deposit||!city){p.submitting=false;return;}
    const queuedWhenAsked=p.queue&&!!city.production;
    const accepted=await confirmConstructionClearance({item:orderName(p.owner,p.item),resource:deposit.name,icon:deposit.icon,city:city.name,tile:tile.id,queued:queuedWhenAsked});
    if(orderMode?.placement!==p||request!==orderRequest)return;
    p.submitting=false;if(!accepted)return;
    if(!finishPlacementContext(p)||!canControl(p.owner)){cancelOrder();return;}
    const current=game.cities.find(c=>c.id===p.city&&c.owner===p.owner),fresh=current?.options?.find(o=>o.item===p.item&&o.tile===tile.id);
    if(!fresh||fresh.clearResource!==hint.clearResource||actionBusy||p.queue&&(fresh.queueBlocked||!!current.production!==queuedWhenAsked)){
      toast('施工条件已变化，请重新选址。',true);if(!current||!beginCityPlacement(current,p.item,{queue:p.queue,reopen:p.reopen}))cancelOrder();return;
    }
    action.clearResource=hint.clearResource;if(p.queue&&!queuedWhenAsked)delete action.queue;p.submitting=true;
  }
  $('order-hint').hidden=false;
  $('order-hint').textContent=p.queue?'正在加入生产队列…':'正在安排当前生产…';
  void act(action,p.owner,{rethrow:true}).then(()=>{
    if(p.queue&&p.reopen&&orderRequest===request+1&&!activeModal&&finishPlacementContext(p))openCityWorkshop(p.city);
  }).catch(async()=>{
    // A state change between the quote and the click is rechecked by the engine.
    if(orderMode?.placement!==p)return;
    await refresh(true);if(orderMode?.placement!==p)return;
    const city=game.cities.find(c=>c.id===p.city&&c.owner===p.owner);
    if(!city||!beginCityPlacement(city,p.item,{queue:p.queue,reopen:p.reopen}))cancelCityPlacement();
  });
}
function beginStrike(carrier,item,actions,isUnit){
  cancelOrder();dismissHover();
  const lens=renderer.strikeLens=createStrikeLens(game,carrier,item,actions);
  if(!lens)return;
  // Decode while the player is aiming so a cold cache cannot delay ignition.
  audio.prime('alert-launch');
  audio.prime(item==='hydrogenbomb'?'alert-fusion':'alert-atomic');
  const prompt=aimStrike(game,lens,null);
  orderMode={actions,label:'nuke',turn:game.turn,from:lens.origin,prompt,
    ...(isUnit?{unit:carrier.id}:{city:carrier.id})};
  renderer.orders=actions;renderer.dirty=true;renderer.miniDrawKey=null;
  $('map').classList.add('order-mode');
  $('order-hint').hidden=false;$('order-hint').textContent=prompt;
}
async function cityNukeMode(c,item){
  const ticket=++orderRequest,owner=selectedPlayer,world=game.id;
  try{
    const obs=await api('observation?player='+owner);
    const city=game.cities.find(v=>v.id===c.id&&v.owner===owner);
    if(ticket!==orderRequest||world!==game.id||owner!==selectedPlayer||!city)return;
    const actions=obs.legalActions.filter(a=>a.type==='nuke'&&a.city===c.id&&(a.item||'atomicbomb')===item);
    beginStrike(city,item,actions,false);
  }catch(e){toast(e.message,true);}
}
async function cityAttackMode(c){if(renderer.strikeLens)cancelOrder();try{const obs=await api('observation?player='+selectedPlayer),actions=obs.legalActions.filter(a=>a.type==='cityAttack'&&a.city===c.id).map(a=>({...a,tile:game.units.find(u=>u.id===a.targetUnit)?.tile,command:a}));if(!actions.length){toast('当前没有可攻击的目标。');return;}orderMode={actions,label:'attack',prompt:''};renderer.orders=actions;renderer.dirty=true;}catch(e){toast(e.message,true);}}
function cancelOrder(){
  if(warPrompt){warPrompt.dialog.close();warPrompt=null;}
  clearCombatHover();dismissHover();
  if(orderMode?.placement){clearTimeout(hoverDwell);hoverDwell=0;}
  renderer.targetZone=null;$('combat-arrow').hidden=true;
  if(orderMode?.land?.citizens)dismissHover();
  if(orderMode?.land)for(const b of $('inspector').querySelectorAll('[data-buy-land],[data-citizens]'))b.setAttribute('aria-pressed','false');
  dismissConstructionConsent();planner.cancelPreview();orderRequest++;orderMode=null;renderer.strikeLens=null;renderer.orders=[];renderer.placementLabels=null;renderer.workshopPreview=null;renderer.orderPreview=null;renderer.dirty=true;$('map').classList.remove('order-mode','production-placement');$('order-hint').hidden=true;$('order-hint').classList.remove('combat-preview');$('order-hint').replaceChildren();}
let tradeRequest=0;
async function tradeDialog(c,u=null,bead=null,national=false){try{
 const seat=()=>national&&view>=0?view:selectedPlayer;
 const owner=seat(),world=game.id,prior=activeModal,request=++tradeRequest;
 const current=()=>request===tradeRequest&&owner===seat()&&world===game.id;
 const obs=canControl(owner)?await api('observation?player='+owner):null;
 if(!current()||prior!==activeModal)return;
 const editable=!!obs&&canControl(owner);
 const p=editable?obs.player:game.players[owner],states=obs?.cityStates||game.cityStates;
 if(!p)return;
 const available=editable?obs.legalActions.filter(a=>a.type==='trade'||a.type==='relocateTrader'):[];
 if(national&&game.settings?.traderRules&&!u&&!bead?.route){
   const first=available.find(a=>a.type==='trade')||available[0];
   if(first)u=game.units.find(v=>v.owner===owner&&v.id===first.unit);
 }
 const origin=u?.tradeHome??available.find(a=>a.type==='trade')?.city;
 const home=c||game.cities.find(v=>v.id===origin&&v.owner===owner);
 if(!national&&!home)return toast('暂无可通达的新目的地');
 const name=id=>{
   if(id<0){
     const s=states?.states.find(v=>-v.id-1===id);
     return s?s.name+' · '+states.types[s.type].name+'城邦':'城邦';
   }
   return (game.cities.find(v=>v.id===id)||game.rememberedCities?.find(v=>v.id===id))?.name||'目标城市';
 };
 const routes=(p.routes||game.routes||game.tradeRoutes||[]).filter(r=>r.owner===owner);
 const occupied=national?routes:routes.filter(r=>r.from===home.id),routeCount=routes.length;
 const amount=y=>Object.entries(y||{}).filter(([,v])=>v).map(([key,v])=>(v>0?'+':'')+fmt(v)+YIELD_LABELS[key]).join(' ');
 const details=(quote,heading)=>[heading,...quote.sources.map(s=>s.label+'  '+amount(s.yields)),
   '每回合合计  '+amount(quote.yields),'按已知设施估算，城市修正另计。'].join('\n');
 const local=available.filter(a=>a.type==='trade'&&a.city===home?.id);
 // Older saves dispatch by city. In the national ledger each such offer identifies its origin.
 const byCity=national&&!game.settings?.traderRules;
 const actions=byCity?available.filter(a=>a.type==='trade'):u?available.filter(a=>a.unit===u.id):
   national?[]:local.filter(a=>a.unit===local[0].unit);
 const empty=!editable?'仅供查看':routeCount>=p.tradeCapacity&&p.tradeCapacity>0?'商路容量已满':
   !game.settings?.traderRules?'需要对外贸易和已知线路':!u&&national?'暂无可调度的商人':
   !u&&!game.units.some(v=>v.tradeHome===home?.id&&!v.acted&&v.moves>0)?'需要驻在本城的空闲商人':'暂无可通达的新目的地';
 if(!national&&!actions.length&&!occupied.length){toast(empty);return;}
 activeModal='trade';$('modal').dataset.page='trade';$('modal').classList.remove('research-modal');delete $('modal').dataset.workshop;
 $('modal-title').textContent=national?'贸易路线':home.name+' · '+(u?'商路与驻地':'商路');
 $('modal-kicker').textContent='THE GOLDEN ROAD';
 const help=game.settings?.traderRules?'每名商人经营一条线。同城可通往多个城市，同向起讫不可重复。完整往返结束后建立贸易站，改驻后下回合行动。商人名额含待命、在途、返程及生产队列。':'每城可开通一条商路。';
 const counts='全国商路 '+routeCount+'/'+(p.tradeCapacity??'未知')+(p.traderSlots!=null?' · 商人 '+p.traderSlots:'');
 const markets=game.settings?.tradeStates?' 可与已探明、未交战的城邦通商。贸易站延长可达距离，再次运往该地每回合多得 1 金币。':'';
 const body=$('modal-body'),groups={trade:[],relocateTrader:[]};
  const badge=(text,cls='')=>`<em${cls?` class="${cls}"`:''}>${text}</em>`;
  const group=(key,label,lines,link='')=>`<section class="market-group ${key}" ${link?`data-link="${link}"`:''}>
   <h3>${label}<small>${lines.length}</small></h3>${lines.join('')||`<p class="inspector-note">${key==='offers'?empty:'暂无在途商路'}</p>`}</section>`;
  const onRoad=occupied.map(r=>{
   const title=(!national&&r.from===home?.id?'':name(r.from)+' → ')+name(r.to);
   const leg=!r.routing?'单程':(r.step||0)>=r.path.length-1?'往返 · 返程':'往返 · 去程';
   return `<div class="workshop-controls market-line in-transit" data-link="route-${r.id}">
    <div class="trade-running market-body">${marketCrest(r.to,states)}
     <span class="market-name">${esc(title)}<small>${badge(leg,'badge-post')}剩余 ${r.remaining} 回合</small>${tradeProgress(game,r)}</span>
     <span class="market-income">${yieldAmounts(r.yields,fmt)}</span></div>
    ${r.sources?ruleHelp('查看在途收益',details(r,name(r.from)+' → '+name(r.to))):''}</div>`;
  });
  actions.forEach((a,i)=>{
   const move=a.type==='relocateTrader',id=move?a.city:a.targetCity;
   const title=(move?'迁往 · ':byCity?name(a.city)+' → ':'')+name(id),h=a.hint||{};
   const kind=id<0?'城邦':h.foreign?'国际':'国内';
   const post=h.newPost===false||p.tradingPosts?.includes(id)?['✓ 贸易站','badge-post']:h.newPost?['★ 可建站','badge-newpost']:null;
   const summary=move?(h.tradeOpportunity?'有可用线路':'暂无可用线路'):
     [badge(h.domain==='sea'?'海路':'陆路',h.domain==='sea'?'badge-sea':'badge-land'),badge(kind),badge((h.turns||25)+' 回合'),post?badge(post[0],post[1]):''].filter(Boolean).join('');
   const heading=kind+'贸易'+(h.distance?' · 单程 '+h.distance+' 格':'');
   const detail=move?'转移至本国城市，下回合可从新驻地出发。':h.sources?details(h,heading):heading+'。显示每回合基础收益，含已知铁路，不含额外地貌、运河及城市修正。';
   groups[a.type].push(`<div class="workshop-controls market-line${move?' is-move':h.domain==='sea'?' is-sea':' is-land'}"><button class="market-body" data-trade="${i}">
     ${marketCrest(id,states)}<span class="market-name">${esc(title)}<small>${summary}</small></span>
     <span class="market-income">${yieldAmounts(h.yields,fmt)}</span></button>${ruleHelp('查看'+title,detail)}</div>`);
  });
  const member=u?.id??local[0]?.unit;
  const pocket=!national&&bead&&!bead.inLedger;
  body.innerHTML=`<section class="ledger-rack${pocket?' pocket':''}">
   <div class="trade-overview"><img src="/assets/ui/annals/ic-route.webp" alt="">${counts}${national&&u?`<span data-current-merchant="${u.id}"> · ${esc(name(u.tradeHome))} #${u.id}</span>`:''}</div>
   <span class="bead-legend" aria-hidden="true"><span><i class="dot-work"></i>在途</span><span><i class="dot-ready"></i>待命</span></span>
   ${abacus(game,p)}${ruleHelp('商路说明',help+markets)}</section>`+
   group('active-routes','运行中商路',onRoad)+group('offers','可派遣路线',groups.trade,member!=null?'unit-'+member:'')+
   (groups.relocateTrader.length?group('relocations','迁往驻地',groups.relocateTrader):'');
 // Measure the real container width before choosing the drop order.
 if(!$('modal').open)$('modal').showModal();
 const rack=body.querySelector('.ledger-rack');
 const reveal=bindLedger(body);
 if(national&&u)rack.querySelector('[data-merchant="'+u.id+'"]')?.classList.add('preview');
 else if(bead&&!bead.route)rack.querySelectorAll('[data-bead]')[bead.index]?.classList.add('preview');
 if(!editable)rack.querySelectorAll('button').forEach(b=>b.disabled=true);
 wireBeads(rack,game,p,async next=>{
   if(dispatching||!current()||!editable||!canControl(owner))return;
   if(!next.home&&!next.unit&&game.settings?.traderRules){toast('需要一名待命商人');return;}
   if(typeof audio!=='undefined')void audio.feedback('bead');
   if(next.route||next.unit?.id===member){
     if(next.route){
       body.querySelector('.picked-route')?.classList.remove('picked-route');
       body.querySelector('.in-transit[data-link="route-'+next.route.id+'"]')?.classList.add('picked-route');
     }
     reveal(next.index);return;
   }
   await tradeDialog(next.home||null,next.unit||null,{...next,inLedger:!pocket},national);
 });
 if(bead)requestAnimationFrame(()=>{if(rack.isConnected)reveal(bead.index);});
 let dispatching=false;
 $('modal-body').querySelectorAll('[data-trade]').forEach(b=>b.onclick=async()=>{
   if(dispatching)return;
   if(!current()||!canControl(owner))return closeModal();
   const {hint,...order}=actions[+b.dataset.trade];
   dispatching=true;b.disabled=true;
   try{
     await act(order,owner,{rethrow:true});
     if(!current()||!b.isConnected)return;
     if(national)await tradeDialog(null,null,null,true);
     else closeModal();
   }catch{dispatching=false;b.disabled=false;}
 });
 return true;
}catch(e){toast(e.message,true);}}
async function faithRecruitDialog(){try{const obs=await api('observation?player='+selectedPlayer),actions=obs.legalActions.filter(a=>a.type==='recruitFaith');activeModal='faithRecruit';$('modal').dataset.page=activeModal;delete $('modal').dataset.workshop;$('modal').classList.remove('research-modal');$('modal-title').textContent='信仰招募';$('modal-kicker').textContent='RELIGIOUS MISSION';$('modal-body').innerHTML='<p class="modal-intro">传教士需要神社，使徒和审判官需要寺庙及对应市政。</p>'+actions.map((a,i)=>'<button class="production-option" data-faith-order="'+i+'"><span>'+unitGlyph(a.item)+UNITS[a.item].name+' · '+esc(game.cities.find(c=>c.id===a.city)?.name)+'</span><small>'+a.hint.faithCost+yieldArt('faith')+' · '+esc(AGE_BONUSES[a.hint.dedication]?.name||RELIGIONS[game.players[a.hint.religionOwner]?.religion]?.name||'城市主流宗教')+'</small></button>').join('')+(actions.length?'':'<p>需要城市主流宗教、神社或寺庙、对应市政、足够信仰和空闲部署空间。</p>');$('modal-body').querySelectorAll('[data-faith-order]').forEach(b=>b.onclick=async()=>{await act(actions[Number(b.dataset.faithOrder)]);closeModal();});}catch(e){toast(e.message,true);}}
let workshopCity=null,workshopMode='production',workshopStamp='';
function workshopTarget(){return game?.cities.find(c=>c.id===workshopCity&&c.owner===selectedPlayer)||game?.cities.find(c=>selection?.type==='city'&&c.id===selection.id&&c.owner===selectedPlayer)||game?.cities.find(c=>c.owner===selectedPlayer);}
function syncWorkshopLauncher(){
  if(!game)return;let b=$('city-workshop-launcher');if(!b){b=document.createElement('button');b.id='city-workshop-launcher';b.className='cw-launcher';b.setAttribute('aria-label','打开城市生产与购买');b.innerHTML=controlGlyph('production')+'<span>城市生产<small></small></span>';b.onclick=()=>openCityWorkshop();$('app').append(b);}
  const c=game.cities.find(c=>selection?.type==='city'&&c.id===selection.id&&c.owner===selectedPlayer)||workshopTarget();b.hidden=!c;if(c)b.querySelector('small').textContent=c.name+(canControl(c.owner)?'':' · 只读');
}
function openCityWorkshop(id,mode='production',initialItem=null){
  if(orderMode?.placement||orderMode?.land)cancelOrder();
  if(id!==undefined)workshopCity=id;else if(selection?.type==='city')workshopCity=selection.id;
  const c=workshopTarget();if(!c){toast('先选择一座本国城市。');return;}
  workshopCity=c.id;workshopMode=mode;workshopStamp='';activeModal='cityWorkshop';$('modal-title').textContent=c.name+' · 城市生产';$('modal').dataset.workshop='';renderCityWorkshop(true,initialItem);if(!$('modal').open)$('modal').showModal();
  return true;
}
function renderCityWorkshop(force=false,initialItem){const c=workshopTarget();if(!c){closeModal();return;}const owner=game.players[c.owner],stamp=JSON.stringify([c,owner.gold,owner.faith,owner.manual,view,selectedPlayer,workshopMode]);if(!force&&stamp===workshopStamp)return;workshopStamp=stamp;mountCityWorkshop($('modal-body'),{game,initialItem,player:game.players[c.owner],city:c,control:canControl(c.owner),mode:workshopMode,buyLand:()=>toggleLandPurchase(c.id),manageCitizens:()=>toggleLandPurchase(c.id,null,true),place:(item,options={})=>{if(beginCityPlacement(c,item,{...options,reopen:true})){closeModal();$('map').focus({preventScroll:true});}},onMode:mode=>{workshopMode=mode;renderCityWorkshop(true);},act,redraw:()=>renderCityWorkshop(true),close:closeModal,takeControl:async()=>{const result=await mutate('control',{player:c.owner,manual:true});if(!result)throw Error('接管未完成，请重试。');view=c.owner;selectedPlayer=c.owner;selection={type:'city',id:c.id,tile:c.tile};await refresh(true);renderAll();renderCityWorkshop(true);}});}
async function unitMissionDialog(u){
  try{const actions=(await unitObservation(u)).legalActions.filter(a=>a.unit===u.id&&['excavate','establishPark','concert','theologicalDuel','religiousHeal','report'].includes(a.type));activeModal='unitMission';$('modal').dataset.page='unitMission';$('modal').classList.remove('research-modal');delete $('modal').dataset.workshop;$('modal-title').textContent=UNITS[u.type].name;$('modal-kicker').textContent='FIELD MISSION';const help=ruleHelp('任务说明',UNITS[u.type].description),history=u.type==='archaeologist'?battlefieldMarkup(game.map.tiles[u.tile],help):'';
  const marker=a=>{
    const side=a.type==='excavate'&&game.players.find(p=>p.id===a.provenance);
    if(side&&identityKnown(side)){
      const face=portrait(leaderFor(side),true);
      if(face)return `<i class="mission-origin" style="--ink:${safeColor(side.color)}" aria-hidden="true">${face}${missionMark(a)}</i>`;
    }
    return missionMark(a);
  };
  $('modal-body').innerHTML='<section class="mission-sheet"><header>'+(history?missionPortrait(u.type)+history:help)+'</header>'+
    actions.map((a,i)=>'<div class="mission-line"><button class="field-mission" data-mission="'+i+'">'+marker(a)+'<span>'+
    ({report:'采访报道 · '+esc(game.cities.find(c=>c.id===a.targetCity)?.name||'邻近城市'),excavate:excavationLabel(a),establishPark:'在此建立国家公园',concert:'巡演 · +'+(a.hint?.tourism||0)+' 旅游',theologicalDuel:'神学辩论 · '+(UNITS[game.units.find(v=>v.id===a.targetUnit)?.type]?.name||'宗教单位'),religiousHeal:'治疗 '+(UNITS[game.units.find(v=>v.id===a.targetUnit)?.type]?.name||'宗教单位')}[a.type])+'</span></button>'+ (a.type==='concert'?ruleHelp(a.hint?.venue||'场地','演出后解散风险 '+(a.hint?.risk||0)+'%；同一乐队不可在同一地点重复巡演。'):a.type==='theologicalDuel'?ruleHelp('辩论预估','对手 −'+a.hint?.expectedDamage+' 生命；反击 −'+a.hint?.retaliation+' 生命，不会引发军事战争。'):'')+'</div>').join('')+(actions.length?'':'<p>暂无可用目标 '+ruleHelp('不可用原因','检查地点、设施空位、剩余次数和行动冷却。')+'</p>')+'</section>';
  let pending=false;
  $('modal-body').querySelectorAll('[data-mission]').forEach(b=>b.onclick=async()=>{
    if(pending)return;
    const chosen=actions[+b.dataset.mission];
    if(chosen.type==='excavate'&&chosen.hint?.site==='shipwreck'&&!b.dataset.assembled){
      restoreWreck($('modal-body'),()=>{b.dataset.assembled='1';b.click();});
      return;
    }
    pending=true;b.disabled=true;
    try{await act(actions[+b.dataset.mission],u.owner,{rethrow:true});if(b.isConnected)closeModal();}
    catch{pending=false;b.disabled=false;}
  });
  if(!$('modal').open)$('modal').showModal();
 }catch(e){toast(e.message,true);}
}
function purchaseDialog(c){openCityWorkshop(c.id,'gold');}
function renderResearch(){
  const p=currentPlayer();
  $('research-status').innerHTML=[['research',TECHS,'science','科技'],['civic',CIVICS,'culture','市政']].map(([key,catalog,ico,label])=>{
    const civic=key==='civic', {spec:item,progress=0,boosted,cost=1,income,turns}=estimateResearch(game,p,p[key],civic);
    const tail=p[key+'Queue']?.length?` · 路线→${esc(catalog[p[key+'Queue'].at(-1)]?.name||'')}`:'';
    return `<div class="research-item" data-research-modal="${civic?'civic':'tech'}">${icon(ico)}<div class="progress-heading"><span>${item?esc(item.name):'选择'+label}</span><small>${item?Math.min(100,Math.floor(progress/cost*100))+'%':''}</small></div><small>${item?`${boosted?'灵感加速 · ':''}每周期 +${fmt(income)}${turns!=null?' · 约 '+turns+' 周期':''}${tail}`:p.manual?'等待你的决策':'电脑决策中'}</small><div class="progress-track"><span style="width:${Math.min(100,progress/cost*100)}%"></span></div></div>`;
  }).join('');
  $('research-status').querySelectorAll('[data-research-modal]').forEach(b=>b.onclick=()=>openModal(b.dataset.researchModal));
}
const label=(id,value)=>{const node=$(id);if(node.textContent!==value)node.textContent=value;};
let playMarkup='';
function renderTransport(){
  if(!session)return;gameTimeLabels.refresh();updateMenu();if(activeModal==='audience')updateLeaderClock();if(activeModal==='diplomacy'&&modalTab==='relations'&&Math.floor(session.time||0)!==diplomacySecond){diplomacySecond=Math.floor(session.time||0);renderDiplomacy();}updateEconomyEstimates();const playing=session.running,turns=session.mode==='turns',native=turns&&session.autonomous===true,manualTurns=turns&&!native;
  $('play').classList.toggle('running',playing);const play=icon(manualTurns?'arrow':playing?'pause':'play')+`<span>${manualTurns?session.phase==='ai'?'AI 行动中…':'结束回合':playing?'暂停对局':'继续模拟'}</span>`;
  if(play!==playMarkup){playMarkup=play;$('play').innerHTML=play;}
  $('play').disabled=!!session.roundInterrupted||!(native&&playing)&&(actionBusy||session.busy)||!!game.winner||manualTurns&&!session.canEndTurn;
  showResultShortcut($('app'),!!game.winner,()=>openModal('victory'));
  $('app').classList.toggle('turn-based',turns);$('app').classList.toggle('native-turn-spectator',native);$('step').hidden=manualTurns;$('speed').hidden=manualTurns;
  $('step').disabled=!!session.roundInterrupted||actionBusy||session.busy||!!game.winner||playing;const step=$('step').querySelector('span'),stepLabel=native?'推进一轮':turns?'推进 1 回合':'推进 1 秒';
  if(step.textContent!==stepLabel)step.textContent=stepLabel;
  label('run-status',game.winner?'历史已写下结局':session.roundInterrupted?'结算中断 · 请读取存档':native?playing?'串行观战 · 各文明依次行动':session.busy?(session.presentationPaused?'已暂停 · 当前决策收尾':'正在完成当前轮'):'串行观战 · 已暂停':turns?session.phase==='ai'?'AI 依次行动中':session.canEndTurn?'你的回合 · 等待命令':'等待当前文明行动':session.busy?'正在准备世界':playing?'所有文明实时并行':canWatchLeaders()?'实时观战 · 已暂停':'已暂停 · 可下达命令');$('run-status').parentElement.classList.toggle('active',playing);
  if(document.activeElement!==$('speed'))$('speed').value=String(session.rate||1);renderPhase();
}
function renderPhase(){
  const statuses=session.players||[],round=session.lastRound,elapsed=Math.floor(session.time||0),remaining=Math.max(0,Math.ceil((session.nextEconomy||20)-(session.time||0)));
  $('turn-phase').classList.toggle('resolving',!!session.running);$('round-report').disabled=!round||session.busy;
  if(session.mode==='turns'){const active=game.players[session.activePlayer],activeName=active&&leaderLabel(active)?leaderLabel(active):'当前文明';$('turn-phase').classList.toggle('resolving',session.phase==='ai');$('phase-title').textContent='第 '+game.turn+' 回合 · '+(session.roundInterrupted?'结算中断':session.phase==='ai'?activeName+' 行动中':session.canEndTurn?'你的回合':'等待 '+activeName);$('phase-detail').textContent='各文明依次行动 · 完成一轮后结算生产、研究与收入';$('phase-players').innerHTML=game.players.filter(p=>p.alive&&identityKnown(p)).map(p=>`<span class="phase-player ${p.id===session.activePlayer?'current':''}" style="--civ:${safeColor(p.color)}">${esc(p.short)}</span>`).join('');renderer.activePlayer=session.activePlayer;taskDock.sync();return;}
  $('phase-title').textContent=`实时 ${String(Math.floor(elapsed/60)).padStart(2,'0')}:${String(elapsed%60).padStart(2,'0')} · 经济周期 ${game.turn}`;
  const key=JSON.stringify([game.id,statuses,session.running,selectedPlayer,view,game.players[view]?.met]);
  if(key!==phaseKey){phaseKey=key;$('phase-players').innerHTML=game.players.filter(p=>p.alive&&identityKnown(p)).map(p=>{const status=statuses.find(s=>s.id===p.id);return `<button class="phase-player ${session.running&&(status?.active||status?.planning)?'current':''} ${selectedPlayer===p.id?'selected':''}" data-turn-player="${p.id}" style="--civ:${safeColor(p.color)}" title="${esc(p.name)} · ${status?'排队 '+status.queued+' · 行动 '+status.active:'此文明状态受战争迷雾保护'}" aria-label="定位 ${esc(p.name)}"><i></i><span>${esc(p.short)}</span></button>`;}).join('');$('phase-players').querySelectorAll('[data-turn-player]').forEach(b=>b.onclick=()=>focusPlayer(Number(b.dataset.turnPlayer)));}
  const selected=statuses.find(s=>s.id===selectedPlayer);
  label('phase-detail',`${remaining} 秒后结算生产、研究和收入 · ${currentPlayer().short} ${selected?'排队 '+selected.queued+' · 行动 '+selected.active:'视野受限'}${session.running?'':' · 暂停中可安排命令'}`);
  renderer.activePlayer=null;document.querySelectorAll('[data-player]').forEach(b=>{const status=statuses.find(s=>s.id===Number(b.dataset.player));b.classList.toggle('taking-turn',!!session.running&&!!status?.active);});
}
function renderRound(){
  const round=session.lastRound;if(!round){$('modal-body').innerHTML='<p class="modal-intro">完成一轮后，可以查看结算报告。</p>';return;}
  const signed=n=>(n>=0?'+':'')+fmt(n);
  $('modal-body').innerHTML=`<p class="modal-intro">第 ${round.turn} 周期已完成。${session.mode==='turns'?'各文明依次行动，完成一轮后结算城市生产、人口、科技与收入；':'每 20 秒模拟时间结算城市生产、人口、科技与收入；战斗与移动持续进行；'}现在是第 ${game.turn} 周期。</p><div class="round-results">${round.players.map(delta=>{const p=game.players[delta.id];return `<article class="round-result" style="--civ:${safeColor(p.color)}"><h3>${esc(p.symbol)} ${esc(p.name)}</h3><div class="round-yields"><span>科技 <b>+${fmt(delta.science)}</b></span><span>文化 <b>+${fmt(delta.culture)}</b></span><span>信仰 <b>+${fmt(delta.faith)}</b></span><span>国库变化 <b>${signed(delta.gold)}</b></span></div><p>城市 ${signed(delta.cities)} · 人口 ${signed(delta.population)} · 单位 ${signed(delta.units)}</p>${delta.techs.length?'<p>研究完成：'+delta.techs.map(k=>TECHS[k].name).join('、')+'</p>':''}${delta.civics.length?'<p>市政完成：'+delta.civics.map(k=>CIVICS[k].name).join('、')+'</p>':''}</article>`;}).join('')}</div><h3 class="section-label">本周期纪事</h3>${game.events.filter(e=>e.turn===round.turn).slice(0,20).map(e=>'<p class="round-event">'+esc(e.text)+'</p>').join('')||'<p class="modal-intro">城市生产和研究继续推进。</p>'}`;
}
function renderEvents(){const events=game.events;$('latest-event').textContent=events[0]?.text||'文明的故事即将开始';$('events').innerHTML=events.slice(0,36).map(e=>`<div class="event-row ${e.type}" data-event="${e.id}"><time>${String(e.turn).padStart(3,'0')}</time><span>${esc(e.text)}</span></div>`).join('');$('events').querySelectorAll('[data-event]').forEach(b=>b.onclick=()=>{const e=events.find(e=>e.id===Number(b.dataset.event));if(e.tile!==null)renderer.focus(e.tile);});}

function openLeader(id){
  if(!identityKnown(game?.players[id]))return;
  return openModal('audience',{leader:id});
}
let imperialRender=0;
function currentImperialStamp(){
  if(activeModal==='audience')return JSON.stringify([game.turn,view,game.court?.agendas,game.court?.offers,game.court?.dialogues?.[0]?.id,game.court?.relations]);
  return JSON.stringify([game.turn,game.court?.offers,game.court?.dialogues?.[0]?.id,game.governors,game.cityStates,game.espionage?.reports?.[0]?.id,game.espionage?.rocketryTargets,view]);
}
function renderImperial(task){
  imperialRender++;
  imperialView=view;imperialStamp=currentImperialStamp();
  const p=activeModal==='audience'&&view>=0?game.players[view]:currentPlayer(),options={task,control:canControl(p.id),act,redraw:renderImperial,openLeader,focus:tile=>{closeModal();renderer.focus(tile);},peace:id=>{closeModal();audience.openCompose(p.id,id);}};if(activeModal==='audience')mountCourt($('modal-body'),game,p,{...options,target:courtTarget,replacementStats,homeControls,bindHomeControls});if(activeModal==='governors')mountGovernors($('modal-body'),game,p,options);if(activeModal==='worldsystems')mountWorldSystems($('modal-body'),game,p,{...options,onArchiveTab});}
async function openModal(name,opts){
  dismissHover();
  if(game&&name==='leaders'&&!opts?.archive)name='audience';
  if(view>=0&&['congress','worldsystems'].includes(name))selectedPlayer=view;
  if(name==='audience'){
    delete $('modal-body').dataset.leaderPane;
    courtTarget=opts?.leader??(view>=0?view:selectedPlayer);
    if(!identityKnown(game?.players[courtTarget]))return;
    if(view>=0)selectedPlayer=view;
    hideReplacementTip();
  }
  if(name==='greatpeople'&&opts?.cabinet)focusCabinet();
  if(isEndgameModal(name)&&!game?.winner)return;
  mapTacks.close();
  if(name==='climate'){const opener=document.querySelector('[data-b-menu]')||document.activeElement;closeModal();cancelOrder();climatePanel.open(opener);void audio.accent('desk-scroll');return;}
  climatePanel.close();
  if(name!=='audio')audio.stopPreview();
  // Let the active presentation own a page regardless of which task or shortcut opened it.
  cancelOrder();
  if(!document.dispatchEvent(new CustomEvent('hex:open-panel',{cancelable:true,detail:{name,archive:!!opts?.archive}})))return;
  disposeEndgameModal();
  activeUpdateDispose?.();activeUpdateDispose=null;
  if(activeModal==='setup'&&name!=='setup')cancelPendingLobby();
  if(isEndgameModal(name))endgameViewKey=resultViewKey(game,session);
  if(name==='tradeCenter')return tradeDialog(null,null,null,true);
  delete $('modal').dataset.workshop;
  activeModal=name;$('modal').dataset.page=name;$('modal').scrollTop=0;$('modal').classList.toggle('research-modal',['tech','civic'].includes(name));if(name==='diplomacy')modalTab='relations';
  if(['setup','drivers','saves','round'].includes(name)&&session?.running)await api('pause');
  $('modal-title').textContent={modelApi:'API 玩家设置',audience:'外交会晤',governors:'行省总督',worldsystems:'诸国档案',setup:'创建游戏',leaders:'历代领袖',wonders:'世界奇观',greatpeople:'伟人名录',religion:'信仰议会',tech:'科技树',civic:'市政与政策',age:'时代加成',congress:'国际大会',diplomacy:'世界议会',drivers:'C++ 玩家驱动',saves:'保存世界',help:'文明的第一步',victory:'历史铭记此刻',update:'检查更新'}[name]||'';
  if(name==='round')$('modal-title').textContent='经济结算报告';
  if(name==='matchHistory')$('modal-title').textContent='赛后复盘';
  if(name==='settings')$('modal-title').textContent='设置';
  $('modal-kicker').textContent={modelApi:'外部智囊',audience:'使节庭对',governors:'封疆治政',worldsystems:'万国实录',setup:'',leaders:'御前议政',wonders:'千秋奇观',greatpeople:'群星列传',religion:'圣坛教典',tech:'格物致知',civic:'礼法社稷',age:'纪元铭文',congress:'万国公议',diplomacy:'邦交万国',drivers:'演武机枢',saves:'编年书库',help:'制图手记',victory:'青史留名',audio:'王家乐坊',round:'岁计总账',update:'星历校订'}[name]||'帝国枢机';
  if(name==='matchHistory')$('modal-kicker').textContent='终局复盘';
  if(name==='settings')$('modal-kicker').textContent='诸文明';
  $('modal-body').innerHTML=`<div class="modal-busy">${{saves:'正在开启编年书库…',religion:'正在展阅宗教典籍…',drivers:'正在检视演武机枢…',audio:'正在调音试弦…',setup:'正在铺展创世星图…',update:'正在探测更新源…'}[name]||'正在展卷…'}</div>`;if(!$('modal').open)$('modal').showModal();
  try{if(name==='setup'||name==='drivers')drivers=(await api('drivers')).drivers;await renderModal(opts);}catch(e){$('modal-body').innerHTML=`<p class="driver-error">${esc(e.message)}</p>`;}
}
function stopSetupLobby(){clearInterval(setupLobbyTimer);setupLobbyTimer=null;}
function cancelPendingLobby(){activeSetupDispose?.();activeSetupDispose=null;if(setupStarting)return;stopSetupLobby();api('lobby').then(status=>{if(status.prepared&&!status.started)return api('lobby/cancel',{});}).catch(()=>{});}
$('modal').addEventListener('click',event=>{
  if(event.target!==$('modal')||activeModal!=='audience')return;
  const {left,top,right,bottom}=$('modal').getBoundingClientRect();
  if(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom)closeModal();
});
function closeModal(){renderer.workshopPreview=null;renderer.dirty=true;climatePanel.close();document.dispatchEvent(new CustomEvent('hex:close-panel'));audio.stopPreview();const page=activeModal;disposeEndgameModal();activeUpdateDispose?.();activeUpdateDispose=null;delete $('modal').dataset.workshop;hideReplacementTip();activeModal=null;$('modal').close();if(page==='setup')cancelPendingLobby();}
async function renderModal(opts){
  if(activeModal==='settings'){
    mountMenuSettings($('modal-body'),{
      audio,renderer,mapOptions,setMapOption,setBorders,setRendererMode,
      fxRows:MAP_FX_ROWS,fxLevels:MAP_FX_LEVELS,fx:mapFxNow(),setMapFx,
      openLibrary:()=>openModal('audio')
    });
    return;
  }
  if(activeModal==='modelApi'){await renderModelApi();return;}
  if(activeModal==='cityWorkshop'){renderCityWorkshop();return;}

  if(['audience','governors','worldsystems'].includes(activeModal)){renderImperial(opts?.task);return;}
  if(activeModal==='update'){activeUpdateDispose?.();activeUpdateDispose=mountUpdaterPanel($('modal-body'),{api,toast,esc,onBadgeChange:has=>$('menu-update')?.classList.toggle('has-update',has)});return;}
  if(activeModal==='religion')await mountReligionCouncil($('modal-body'),game,currentPlayer(),{control:canControl(selectedPlayer),loadActions:async()=>(await api('observation?player='+selectedPlayer)).legalActions,act});else if(activeModal==='wonders'||activeModal==='greatpeople')mountHeritage($('modal-body'),game,currentPlayer(),{kind:activeModal,control:canControl(selectedPlayer),act,loadActions:async()=>(await api('observation?player='+selectedPlayer)).legalActions,focus:tile=>{closeModal();renderer.focus(tile);}});else if(activeModal==='audio')renderAudio();else if(activeModal==='leaders')renderLeaders();else if(activeModal==='setup')renderSetup();else if(activeModal==='congress')renderCongress();else if(activeModal==='diplomacy')renderDiplomacy();else if(activeModal==='drivers')renderDrivers();else if(activeModal==='saves')await renderSaves();else if(activeModal==='help')renderHelp();else if(activeModal==='victory'){renderVictory();mountMatchHistoryButton($('modal-body'),game,()=>openModal('matchHistory'));shownWinner=resultKey(game,session);}else if(activeModal==='matchHistory'&&game?.winner)disposeMatchHistory=mountMatchHistory($('modal-body'),game,{theme:victoryTheme(game.winner),back:async()=>{await openModal('victory');$('victory-replay')?.focus({preventScroll:true});}});else if(activeModal==='round')renderRound();
}
function driverOptions(selected){return drivers.map(d=>`<option value="${esc(d.file)}" ${d.file===selected?'selected':''}>${esc(d.file)}${d.status==='ready'?'':' · 需编译'}</option>`).join('');}
async function renderModelApi(){
  const seat=modelApiSeat,profile=await api('lobby/agent/profile',{seat});
  if(activeModal!=='modelApi'||modelApiSeat!==seat)return;
  $('modal-body').innerHTML='<p class="modal-intro">更新连接后继续当前对局，已完成的回合保持不变。留空密钥可沿用当前内存中的密钥。</p><div id="live-model-api"></div>';
  const form=mountModelApiSetup($('live-model-api'),{
    seat:()=>seat,isApi:id=>id===seat,available:()=>!!window.__modelApiAvailable,api,toast,
    initialProfile:profile.api,keepKey:profile.hasKey,started:true,launchLabel:'保存并重新接入',
    rounds:()=>profile.rounds,name:()=>{},prepare:async()=>{},refresh:()=>refresh(true),
    launch:async request=>{await api('lobby/agent/update',request);closeModal();}
  });form.sync();
}
function renderSetup(){
  activeSetupDispose?.();activeSetupDispose=null;
  $('modal-body').dataset.setupTab='world';
  $('modal-body').innerHTML=`
    <div class="setup-mobile-tabs" role="tablist" aria-label="新游戏设置"><button data-setup-tab="world" role="tab" aria-selected="true">世界设置</button><button data-setup-tab="leaders" role="tab" aria-selected="false">玩家席位</button></div>
    <div class="setup-layout seat-studio">
      <section class="setup-roster-panel">
        <div class="setup-roster-heading"><h3 class="setup-section-title">玩家席位</h3><button id="setup-random-all" class="button-secondary">随机领袖</button></div>
        <div id="setup-roster" class="setup-roster"></div>
        <div class="setup-pages"><button id="setup-prev" aria-label="上一页文明">${controlGlyph('prev')}</button><span id="setup-page" role="status"></span><button id="setup-next" aria-label="下一页文明">${controlGlyph('next')}</button></div>
        <section class="setup-mcp" aria-label="AI 接入"><header class="setup-connect-header"><h4>外部接入</h4><button type="button" id="setup-prepare" class="button-secondary">连接方式</button></header><div id="setup-client-list" class="setup-client-list" role="list"></div><div id="setup-connection-details" hidden><div class="setup-connect-heading"><strong id="setup-client-title"></strong><button type="button" id="setup-details-close" aria-label="收起连接设置">×</button></div><div id="setup-model-api"></div><div id="setup-mcp-manual"><p class="setup-connect-steps">复制配置，在支持本地 MCP 的客户端中添加，然后启用连接。</p><div class="setup-config-actions"><select id="setup-mcp-format" aria-label="MCP 配置格式"><option value="json">JSON · mcpServers</option><option value="toml">TOML · mcp_servers</option></select><button type="button" id="setup-copy" class="button-primary">复制 MCP 配置</button><button type="button" id="setup-bind-file" class="button-secondary" hidden>生成持久绑定（配一次复用）</button></div><pre id="setup-mcp-export" hidden></pre></div><p id="setup-mcp-readiness" role="status" aria-live="polite"></p></div></section>
      </section>
      <section class="setup-world">
        <h3 class="setup-section-title">世界设置</h3>
        <div class="setup-fields">
          <label class="field"><span>文明数量</span><select id="setup-count">${Array.from({length:MAX_CIVILIZATIONS},(_,i)=>`<option value="${i+1}" ${i===11?'selected':''}>${i+1} 个文明${i===0?' · 沙盒':''}</option>`).join('')}</select></label>
          <label class="field"><span>地图形态</span><select id="setup-map"><option value="random">随机世界</option><option value="continents">大陆与海洋</option><option value="pangaea">盘古大陆</option><option value="islands">群岛</option></select></label>
          <label class="field"><span>地图大小</span><select id="setup-size">${Object.entries(MAP_SIZES).map(([key,v])=>`<option value="${key}" ${key==='huge'?'selected':''}>${v.name.split(' · ')[0]} · ${v.width} × ${v.height}</option>`).join('')}</select></label>
          <label class="field"><span>游戏节奏</span><select id="setup-game-speed" title="调整研发、建造和城市成长等费用及默认回合上限。单位每回合移动力不变。">${Object.entries(GAME_SPEEDS).map(([key,s])=>`<option value="${key}" ${key==='standard'?'selected':''}>${s.name} · ${s.opening?Number((AGE_BASE_PERIODS/s.opening[0]).toFixed(2))+'× → ':''}${Number((1/s.factor).toFixed(2))}×</option>`).join('')}</select></label>
          <fieldset class="field wide setup-mode-field"><legend>对局方式</legend><div id="setup-mode-switch" class="setup-mode-switch" data-mode="turns" role="radiogroup" aria-label="对局方式" aria-describedby="setup-mode-detail"><input type="radio" id="setup-mode-realtime" name="setup-turn-mode" value="realtime"><label for="setup-mode-realtime">实时并行</label><input type="radio" id="setup-mode-turns" name="setup-turn-mode" value="turns" checked><label for="setup-mode-turns">串行回合</label></div><div class="setup-mode-caption"><span id="setup-mode-detail" role="status"></span><button id="setup-all-native" type="button" class="setup-mode-link">全部设为人机</button></div><select id="setup-play-mode" hidden aria-hidden="true" tabindex="-1"><option value="turns" selected>串行回合</option><option value="realtime">实时并行</option></select></fieldset>
          <details class="world-advanced">
            <summary>高级设置</summary>
            <div class="advanced-list">
              <label class="field wide"><span>世界种子</span><input id="setup-seed" placeholder="留空则随机生成地图" maxlength="70"></label>
              <label class="field"><span>降水量</span><select id="setup-rainfall">${Object.entries(WORLD_RAINFALL).map(([key,value])=>`<option value="${key}" ${key==='standard'?'selected':''}>${value.name}</option>`).join('')}</select></label>
          <label class="field"><span>资源丰富度</span><select id="setup-resources">${Object.entries(RESOURCE_ABUNDANCE).map(([key,value])=>`<option value="${key}" ${key==='standard'?'selected':''}>${value.name}</option>`).join('')}</select></label>
          <label class="field"><span>自然奇观</span><select id="setup-natural-wonders"><option value="on" selected>开启</option><option value="off">关闭</option></select></label>
          <label class="field"><span>灾害强度</span><select id="setup-disasters"><option value="off">关闭气候</option><option value="0">无自然灾害</option><option value="1">低</option><option value="2" selected>常规</option><option value="3">高</option><option value="4">极端</option></select></label>
          <label class="field wide"><span>分数结算周期</span><select id="setup-turns">${[...new Set([200,...Object.values(GAME_SPEEDS).map(speed=>speed.maxTurns),160,240,400,500,650,975,1950,640,750,1500])].sort((a,b)=>a-b).map(n=>`<option value="${n}" ${n===650?'selected':''}>${n} 周期</option>`).join('')}</select></label><div class="setup-save-options field wide"><label><input id="setup-autosave" type="checkbox" checked> 自动保存</label><select id="setup-autosave-every" aria-label="新游戏自动保存频率">${[3,5,10].map(n=>`<option value="${n}">每 ${n} 个经济周期</option>`).join('')}</select></div><fieldset class="setup-victories field wide"><legend>胜利条件</legend>${Object.entries(VICTORY_NAMES).map(([key,name])=>`<label><input type="checkbox" data-setup-victory="${key}" checked>${name}</label>`).join('')}</fieldset><label class="field checkbox wide"><input id="setup-barbarians" type="checkbox" checked><span>蛮族</span></label>
          <label class="field checkbox wide"><input id="setup-strategic-stock" type="checkbox" checked><span>战略资源累积制</span></label>
          <label class="field checkbox wide"><input id="setup-civ6-rules" type="checkbox" checked><span>文明 6 规则</span></label>
              <label class="setup-observer-field"><input id="setup-observer" type="checkbox">只读观战</label>
            </div>
          </details>
        </div>
      </section>
      <div class="setup-bottom"><button type="button" id="setup-back" class="button-secondary">返回</button><small id="setup-roster-status"></small><button id="create-world" class="button-primary">开启纪元 ${icon('arrow')}</button></div></div>`;
  const draft=Array.from({length:MAX_CIVILIZATIONS},(_,i)=>({leader:'random',driver:civilizationTemplate(i).file,doctrine:'balanced',strategy:'adaptive',controller:i===0?'human':'native',aiName:''}));
  let page=0,selectedClient=null,lobbyStatus=null,preparedDraft=null;
  const opponents=setupOpponents($('modal-body'),drivers,i=>civilizationTemplate(i).file,esc);
  const advanced=$('modal-body').querySelector('.world-advanced');
  advanced.ontoggle=()=>{
    if(advanced.open)advanced.scrollIntoView({block:'nearest'});
    else advanced.closest('.setup-world').scrollTop=0;
  };
  let wasAllNative=false;
  const matchHost=window.__matchHost===true,createWorld=$('create-world');
  const localNativeRequired='请从本地游戏的新游戏入口创建全内置 AI 对局。';
  const allNativeSeats=()=>draft.slice(0,Number($('setup-count').value)).every(seat=>seat.controller==='native');
  function setPlayMode(mode){
    const allNative=allNativeSeats(),canChooseMode=allNative&&!matchHost;
    const choice=canChooseMode&&mode==='realtime'?'realtime':'turns';
    $('setup-play-mode').value=choice;
    $('setup-mode-switch').dataset.mode=choice;
    $('setup-mode-realtime').disabled=!canChooseMode;
    $('setup-mode-realtime').checked=choice==='realtime';
    $('setup-mode-turns').checked=choice==='turns';
    $('setup-mode-detail').textContent=canChooseMode
      ?choice==='realtime'?'内置 AI 同时规划，世界持续推进。':'内置 AI 依次行动，整轮结束后结算。'
      :allNative?'':'有人类、MCP 或 API 席位时，只能串行回合。';
    $('setup-mode-switch').title=$('setup-mode-detail').textContent;
    $('setup-all-native').hidden=matchHost||allNative;
    $('setup-observer').closest('label').hidden=canChooseMode;
  }
  function syncPlayMode(){
    const allNative=allNativeSeats();
    setPlayMode(allNative&&!wasAllNative?'realtime':$('setup-play-mode').value);
    wasAllNative=allNative;
  }
  $('setup-mode-switch').onchange=event=>{if(event.target.checked)setPlayMode(event.target.value);};
  $('setup-play-mode').onchange=()=>setPlayMode($('setup-play-mode').value);

  const modelSetup=mountModelApiSetup($('setup-model-api'),{
    seat:()=>selectedClient,isApi:seat=>draft[seat]?.controller==='api',available:()=>!!window.__modelApiAvailable&&!!window.__unboundedApiAvailable,api,toast,
    rounds:()=>null,refresh:()=>refreshSetupLobby(),
    name:()=>{},
    prepare:async()=>{setPlayMode('turns');await prepareConnection();}
  });
  const harnessRoot=document.createElement('div');$('setup-mcp-manual').before(harnessRoot);
  const harnessSetup=mountHarnessSetup(harnessRoot,{
    seat:()=>selectedClient,isMcp:seat=>draft[seat]?.controller==='agent',api,toast,
    manual:$('setup-mcp-manual'),readiness:$('setup-mcp-readiness'),bindFileBtn:$('setup-bind-file'),format:$('setup-mcp-format'),exportBox:$('setup-mcp-export'),prepare:()=>prepareConnection(),refresh:()=>refreshSetupLobby(),
    connection:()=>{const cur=preparedDraft===draftFingerprint();const row=cur?lobbyStatus?.seats?.find(item=>item.seat===selectedClient):null;return row?{row,state:row.connection?.state,client:row.connection?.client}:null;},
    name:()=>{}
  });
  // Give the full-screen setup its own skin, including native popovers.
  const theme=document.documentElement.dataset,previousUi=theme.ui;
  theme.ui='founding';
  activeSetupDispose=()=>{
    if(previousUi===undefined)delete theme.ui;
    else theme.ui=previousUi;
    opponents.dispose();harnessSetup.dispose();
  };
  const liveBanner=document.createElement('div');liveBanner.id='setup-live-banner';liveBanner.className='setup-live-banner';liveBanner.hidden=true;liveBanner.setAttribute('data-operator-only','');
  $('setup-client-list').before(liveBanner);
  const remember=()=>{for(const select of $('setup-roster').querySelectorAll('[data-setup-leader]')){const id=Number(select.dataset.setupLeader);draft[id]={leader:select.value,driver:$('setup-roster').querySelector(`[data-roster="${id}"]`).value,doctrine:$('setup-roster').querySelector(`[data-doctrine="${id}"]`).value,strategy:$('setup-roster').querySelector(`[data-strategy="${id}"]`).value,controller:$('setup-roster').querySelector(`[data-controller="${id}"]`).value,aiName:$('setup-roster').querySelector(`[data-controller="${id}"]`).value==='agent'?'待识别':$('setup-roster').querySelector(`[data-ai-name="${id}"]`).value};}};
  const roster=()=>{
    const count=Number($('setup-count').value),used=new Set();for(let i=0;i<count;i++){if(draft[i].leader!=='random'){if(used.has(draft[i].leader))draft[i].leader='random';else used.add(draft[i].leader);}}
    page=Math.min(page,Math.ceil(count/8)-1);
    $('setup-roster').innerHTML=Array.from({length:count},(_,i)=>{const p=civilizationTemplate(i),d=draft[i],leader=d.leader==='random'?null:leaderFor({id:i,leaderKey:d.leader,leaderRulesVersion:2});return `<div class="setup-roster-row" data-kind="${d.controller}" ${Math.floor(i/8)!==page?'hidden':''} style="--civ:${p.color}">
      <span class="seat-no">${i+1}</span><span class="symbol">${leader?portrait(leader,true):'<span class="random-leader" aria-hidden="true">?</span>'}</span>
      <label class="setup-leader-field"><select data-setup-leader="${i}" aria-label="文明 ${i+1}的历史领袖"><option value="random" ${!leader?'selected':''}>随机领袖</option>${LEADERS.map(l=>`<option value="${l.key}" ${l.key===d.leader?'selected':''} ${used.has(l.key)&&l.key!==d.leader?'disabled':''}>${esc(l.name)} · ${esc(l.origin)}</option>`).join('')}</select></label>
      <label class="setup-control-field"><select data-controller="${i}" aria-label="文明 ${i+1}的控制者"><option value="native" ${d.controller==='native'?'selected':''}>人机</option><option value="agent" ${d.controller==='agent'?'selected':''}>MCP</option><option value="api" ${d.controller==='api'?'selected':''}>API</option><option value="human" ${d.controller==='human'?'selected':''}>人类</option></select></label>
      ${d.controller==='native'?`<button type="button" class="seat-bot" aria-haspopup="menu" aria-expanded="false" aria-controls="seat-opponents" data-bot-seat="${i}" aria-label="文明 ${i+1}的人机对手">${opponents.label(i,d.driver)}</button>`:''}
      <label class="setup-ai-field" ${['agent','api'].includes(d.controller)?'':'hidden'}><input data-ai-name="${i}" maxlength="24" value="${esc(d.aiName)}" placeholder="${d.controller==='agent'?'自动识别模型':d.controller==='api'?'AI 名称':'--'}" aria-label="文明 ${i+1}的外部 AI 名称" autocomplete="off" ${d.controller==='agent'?'readonly':d.controller==='api'?'':'disabled'}></label>
      <details class="setup-extra"><summary aria-label="文明 ${i+1}的进阶设置" title="进阶设置">•••</summary><div class="setup-extra-fields">
        <div class="setup-editor-heading"><strong>文明 ${i+1} · ${leader?esc(leader.name):'随机领袖'}</strong><button type="button" data-close-extra aria-label="关闭文明进阶设置">×</button></div><label>C++ 驱动<select data-roster="${i}">${driverOptions(d.driver)}</select></label><label>开局议题<select data-doctrine="${i}">${Object.entries(NATIONAL_POLICIES).map(([key,v])=>`<option value="${key}" ${key===d.doctrine?'selected':''}>${AGENDAS[key]?.name||v.name}</option>`).join('')}</select></label><label>战略<select data-strategy="${i}">${Object.entries(NATIONAL_STRATEGIES).map(([key,v])=>`<option value="${key}" ${key===d.strategy?'selected':''}>${v.name}</option>`).join('')}</select></label><p class="setup-note">${leader?esc(leader.passiveName)+' · '+esc(leader.passiveDescription):'开局时从未被选择的领袖中随机抽取。'}</p></div></details></div>`;}).join('');
    opponents.bind();
    for(const select of $('setup-roster').querySelectorAll('[data-roster]'))select.onchange=()=>{
      remember();
      const i=select.dataset.roster,button=$('setup-roster').querySelector(`[data-bot-seat="${i}"]`);
      if(button)button.innerHTML=opponents.label(i,select.value);
      syncMcpSeat();
    };
    $('setup-page').textContent=`${page+1} / ${Math.ceil(count/8)}`;$('setup-prev').disabled=page===0;$('setup-next').disabled=page===Math.ceil(count/8)-1;
    const requiresLocalGame=matchHost&&allNativeSeats();
    $('setup-roster-status').textContent=requiresLocalGame?localNativeRequired:`${count} 个文明 · ${used.size} 位自选 · ${count-used.size} 位随机`;
    createWorld.disabled=requiresLocalGame||createWorld.getAttribute('aria-busy')==='true';
    for(const select of $('setup-roster').querySelectorAll('[data-setup-leader]'))select.onchange=()=>{remember();roster();$('setup-roster').querySelector(`[data-setup-leader="${select.dataset.setupLeader}"]`).focus({preventScroll:true});};
    for(const details of $('setup-roster').querySelectorAll('.setup-extra')){details.querySelector('summary').onclick=()=>{for(const other of $('setup-roster').querySelectorAll('.setup-extra'))if(other!==details)other.open=false;};details.querySelector('[data-close-extra]').onclick=()=>details.open=false;}
    for(const select of $('setup-roster').querySelectorAll('[data-controller]'))select.onchange=()=>{
      remember();
      const id=Number(select.dataset.controller),row=draft[id];
      if(row.controller==='agent')row.aiName='待识别';
      else if(row.controller==='api'&&(!row.aiName.trim()||row.aiName==='待识别'))row.aiName='API '+(id+1);
      if(['agent','api'].includes(row.controller))selectedClient=id;
      roster();
      if(row.controller==='native')opponents.show(id);
      else if(['agent','api'].includes(row.controller)){
        $('setup-roster').querySelector(`[data-controller="${id}"]`)?.focus({preventScroll:true});
        $('setup-client-list').querySelector(`[data-setup-client="${id}"]`)?.click();
        $('setup-connection-details').scrollIntoView({block:'nearest'});
      }
      else $('setup-roster').querySelector(`[data-controller="${id}"]`)?.focus({preventScroll:true});
    };
    for(const input of $('setup-roster').querySelectorAll('[data-ai-name]'))input.oninput=()=>{remember();syncMcpSeat();};
    syncPlayMode();syncMcpSeat();
  };
  roster();$('setup-prev').onclick=()=>{remember();page--;roster();};$('setup-next').onclick=()=>{remember();page++;roster();};
  $('setup-all-native').onclick=()=>{
    remember();const count=Number($('setup-count').value);
    for(const d of draft.slice(0,count))d.controller='native';
    roster();$('setup-mode-realtime').focus();
  };
  $('setup-random-all').onclick=()=>{remember();for(const d of draft)d.leader='random';roster();};
  // An explicit player count survives a later map-size change (the size only supplies the default).
  let countChosen=false;$('setup-size').onchange=()=>{remember();const fallback=MAP_SIZES[$('setup-size').value].players;if(!countChosen)$('setup-count').value=String(fallback);else if(Number($('setup-count').value)!==fallback)toast('已保留你选择的 '+$('setup-count').value+' 个文明（该地图尺寸默认 '+fallback+' 个）。');page=0;roster();};$('setup-count').onchange=()=>{countChosen=true;remember();page=0;roster();};
  $('setup-game-speed').onchange=()=>{$('setup-turns').value=String(GAME_SPEEDS[$('setup-game-speed').value].maxTurns);};
  $('setup-autosave').onchange=()=>$('setup-autosave-every').disabled=!$('setup-autosave').checked;
  for(const tab of $('modal-body').querySelectorAll('[data-setup-tab]'))tab.onclick=()=>{$('modal-body').dataset.setupTab=tab.dataset.setupTab;for(const t of $('modal-body').querySelectorAll('[data-setup-tab]'))t.setAttribute('aria-selected',String(t===tab));};
  function draftFingerprint(){return JSON.stringify({count:$('setup-count').value,rows:draft.slice(0,Number($('setup-count').value)),world:[...document.querySelectorAll('.setup-world input,.setup-world select')].map(el=>el.type==='checkbox'?el.checked:el.value)});}
  function syncMcpSeat(){
    const ids=draft.slice(0,Number($('setup-count').value)).flatMap((row,id)=>['agent','api'].includes(row.controller)?[id]:[]);
    if(!ids.includes(selectedClient))selectedClient=ids[0]??null;
    const current=preparedDraft===draftFingerprint();
    for(const id of ids)if(draft[id].controller==='agent'){
      const row=current?lobbyStatus?.seats?.find(item=>item.seat===id):null,input=$('setup-roster').querySelector('[data-ai-name="'+id+'"]');
      if(input)input.value=row?.displayName||'待识别';
    }
    const html=ids.map(id=>{const row=current?lobbyStatus?.seats?.find(item=>item.seat===id):null,entry=draft[id],connected=row?.connection?.state==='connected',apiPlayer=entry.controller==='api',name=apiPlayer?'模型 API':row?.connection?.client?.name||'MCP',label=row?.managed?.state==='failed'?'接入失败':connected?'已连接':row?.connection?.state==='disconnected'?'已断开':'等待连接',title=apiPlayer?row?.managed?.model||entry.aiName:row?.connection?.client?.version||entry.aiName;return '<button type="button" role="listitem" class="setup-client" data-setup-client="'+id+'" aria-pressed="'+(id===selectedClient)+'"><i class="setup-client-dot '+(connected?'online':'')+'" aria-hidden="true"></i><span><strong>'+esc(name)+'</strong><small>文明 '+(id+1)+' · '+esc(apiPlayer?entry.aiName||'未命名':row?.displayName||'待识别')+'</small></span><span class="setup-client-state" title="'+esc(row?.managed?.error||title)+'">'+label+'</span></button>';}).join('')||'<p class="setup-connect-empty">将文明的控制者设为 MCP 或模型 API 后连接。</p>';
    const list=$('setup-client-list');
    list.closest('.setup-mcp').hidden=!ids.length&&!lobbyStatus?.started;
    if(list.dataset.content!==html){
      // Preserve row elements during input blur and heartbeat updates so a click is not lost.
      const order=ids.join(',');
      if(list.dataset.order===order&&ids.length){
        const template=document.createElement('template');template.innerHTML=html;
        for(const next of template.content.querySelectorAll('[data-setup-client]')){
          const button=list.querySelector('[data-setup-client="'+next.dataset.setupClient+'"]');button.setAttribute('aria-pressed',next.getAttribute('aria-pressed'));
          for(const selector of ['strong','small','.setup-client-state']){const from=next.querySelector(selector),to=button.querySelector(selector);if(to.textContent!==from.textContent)to.textContent=from.textContent;if(from.hasAttribute('title'))to.title=from.title;}
          button.querySelector('i').className=next.querySelector('i').className;
        }
      }else{list.innerHTML=html;list.dataset.order=order;for(const button of list.querySelectorAll('[data-setup-client]'))button.onclick=()=>{modelSetup.capture();selectedClient=Number(button.dataset.setupClient);syncMcpSeat();$('setup-connection-details').hidden=false;$('setup-mcp-export').textContent='';$('setup-mcp-export').hidden=true;harnessSetup.onShow();};}
      list.dataset.content=html;
    }
    $('setup-prepare').disabled=!ids.length;
    const apiPlayer=draft[selectedClient]?.controller==='api';
    const selectedRow=current?lobbyStatus?.seats?.find(item=>item.seat===selectedClient):null;
    $('setup-client-title').textContent=selectedClient===null?'':'文明 '+(selectedClient+1)+' · '+(selectedRow?.displayName||draft[selectedClient].aiName||'MCP');
    $('setup-mcp-manual').hidden=apiPlayer;modelSetup.sync();harnessSetup.sync();
    if(!ids.length)$('setup-connection-details').hidden=true;
    if(lobbyStatus?.started&&isOperator()){
      const wantHtml=`<span>当前已有进行中的隔离对局（第 ${lobbyStatus.turn||1} 回合）。需先结束该对局才能新建或重新配置。</span><div class="setup-live-actions">${lobbyStatus.canSaveLocal?'<button type="button" id="setup-save-end" class="button-primary">保存并结束当前对局</button>':''}<button type="button" id="setup-end-only" class="button-secondary">直接结束当前对局</button></div>`;
      if(liveBanner.dataset.key!==`${lobbyStatus.match_id}:${lobbyStatus.turn}:${lobbyStatus.canSaveLocal}`){
        liveBanner.innerHTML=wantHtml;liveBanner.dataset.key=`${lobbyStatus.match_id}:${lobbyStatus.turn}:${lobbyStatus.canSaveLocal}`;
        const endRun=async saveFirst=>{const match_id=lobbyStatus.match_id;try{if(saveFirst)await api('lobby/save-local',{match_id,label:'结束前保存'});await api('lobby/end',{match_id,requireSaved:saveFirst});envMatchUnsaved=false;preparedDraft=null;toast(saveFirst?'已保存并结束旧对局。':'已结束旧对局。');await refreshSetupLobby();}catch(err){toast(err.message,true);}};
        if($('setup-save-end'))$('setup-save-end').onclick=()=>endRun(true);
        $('setup-end-only').onclick=()=>endRun(false);
      }
      liveBanner.hidden=false;
    }else liveBanner.hidden=true;
  }
  async function prepareConnection(precomputed){const settings=precomputed||collectSettings();const status=await api('lobby/prepare',settings);preparedDraft=draftFingerprint();lobbyStatus=status;syncMcpSeat();return status;}
  $('setup-details-close').onclick=()=>{$('setup-connection-details').hidden=true;$('setup-mcp-export').textContent='';$('setup-mcp-export').hidden=true;};
  function collectSettings(){
    remember();
    let count=Number($('setup-count').value);
    const slice=()=>draft.slice(0,count);
    if(slice().some(seat=>['agent','api'].includes(seat.controller))&&count<2){count=2;$('setup-count').value='2';}
    if(matchHost&&allNativeSeats())throw new Error(localNativeRequired);
    setPlayMode($('setup-play-mode').value);
    for(const seat of slice()){
      if(seat.controller!=='api')continue;
      const name=seat.aiName.trim();
      if(!name||[...name].length>24||/[\u0000-\u001f【】]/.test(name))throw new Error('外部 AI 需要 1 到 24 个字符的名称，且不能包含换行或中文方括号。');
    }
    const fixed=slice().filter(seat=>seat.leader!=='random').map(seat=>seat.leader);
    const pool=LEADERS.map(leader=>leader.key).filter(key=>!fixed.includes(key));
    const random=new Uint32Array(Math.max(1,pool.length));crypto.getRandomValues(random);
    for(let i=pool.length-1;i>0;i--){const j=Math.floor(random[i]/2**32*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
    for(let i=0;i<count;i++)if(draft[i].leader==='random')draft[i].leader=pool.pop();
    const leaders=selectLeaderKeys(count,slice().map(seat=>seat.leader));
    leaders.forEach((key,index)=>{draft[index].leader=key;});
    roster();
    const chosen=draft.slice(0,count),playMode=$('setup-play-mode').value;
    return {nativeTurns:playMode==='turns'&&chosen.every(seat=>seat.controller==='native'),victories:[...document.querySelectorAll('[data-setup-victory]:checked')].map(node=>node.dataset.setupVictory),playMode,seed:$('setup-seed').value.trim(),players:count,mapType:$('setup-map').value,size:$('setup-size').value,maxTurns:Number($('setup-turns').value),gameSpeed:$('setup-game-speed').value,rainfall:$('setup-rainfall').value,resourceAbundance:$('setup-resources').value,naturalWondersEnabled:$('setup-natural-wonders').value==='on',climateEnabled:$('setup-disasters').value!=='off',disasterIntensity:$('setup-disasters').value==='off'?0:Number($('setup-disasters').value),barbarians:$('setup-barbarians').checked,strategicStock:$('setup-strategic-stock')?$('setup-strategic-stock').checked:true,civ6Rules:$('setup-civ6-rules')?$('setup-civ6-rules').checked:true,wrapX:true,autosaveEnabled:$('setup-autosave').checked,autosaveEvery:Number($('setup-autosave-every').value),leaders,doctrines:chosen.map(seat=>seat.doctrine),strategies:chosen.map(seat=>seat.strategy),drivers:chosen.map(seat=>seat.driver),seats:chosen.map((seat,index)=>({seat:index,kind:seat.controller==='api'?'agent':seat.controller,...(['agent','api'].includes(seat.controller)?{displayName:seat.controller==='agent'?'待识别':seat.aiName.trim(),autoName:seat.controller==='agent',agentId:`seat-${index}`}:{})}))};
  }
  async function refreshSetupLobby(){
    if(activeModal!=='setup'||!$('setup-client-list')){stopSetupLobby();activeSetupDispose?.();activeSetupDispose=null;return;}
    try{lobbyStatus=await api('lobby');syncMcpSeat();}catch{}
  }
  function startSetupPoll(){stopSetupLobby();setupLobbyTimer=setInterval(refreshSetupLobby,1000);void refreshSetupLobby();}
  $('setup-prepare').onclick=async()=>{try{if(selectedClient===null)return;$('setup-connection-details').hidden=false;harnessSetup.onShow();if(draft[selectedClient].controller==='api'){modelSetup.sync();return;}if(draft.slice(0,Number($('setup-count').value)).some(row=>row.controller==='api'&&!row.aiName.trim())){$('setup-mcp-readiness').textContent='';return;}$('setup-mcp-readiness').textContent='正在准备连接…';await prepareConnection();$('setup-mcp-readiness').textContent='配置已就绪。';}catch(e){$('setup-mcp-readiness').textContent=e.message;toast(e.message,true);}};
  $('setup-copy').onclick=async()=>{const button=$('setup-copy');button.disabled=true;try{if(selectedClient===null)throw Error('请选择一个 MCP 文明。');await prepareConnection();const card=await api('lobby/copy',{seat:selectedClient}),text=$('setup-mcp-format').value==='toml'?card.toml:card.json;let copied=false;try{await navigator.clipboard.writeText(text);copied=true;}catch{}const box=$('setup-mcp-export');box.textContent=copied?'':text;box.hidden=copied;$('setup-mcp-readiness').textContent=copied?'配置已复制，等待客户端连接。':'请复制下方配置。';}catch(e){$('setup-mcp-readiness').textContent=e.message;toast(e.message,true);}finally{button.disabled=false;}};
  $('setup-back').onclick=()=>closeModal();
  $('setup-observer').onchange=()=>{if($('setup-observer').checked)toast('只读观察者不改变任何 AI 的视野或控制。');};
  createWorld.onclick=async()=>{createWorld.disabled=true;createWorld.setAttribute('aria-busy','true');const previous=createWorld.innerHTML;createWorld.textContent='正在开辟世界…';try{
    const settings=collectSettings();
    const agents=settings.seats.filter(seat=>seat.kind==='agent');
    const observer=$('setup-observer').checked;
    const allNative=settings.seats.every(seat=>seat.kind==='native');
    if(allNative&&lobbyStatus?.started)throw new Error('请先保存并结束当前独立对局，再创建内置 AI 观战。');
    const people=settings.seats.filter(seat=>seat.kind==='human');
    const useLobby=matchHost||!allNative&&(agents.length>0||observer||people.length!==1||people[0].seat!==0);
    if(!useLobby){
      const {seats,...classic}=settings;
      const humanTurns=settings.playMode==='turns'&&!settings.nativeTurns;
      await api('new',classic);if(humanTurns)await api('control',{player:0,manual:true});
      selectedPlayer=0;selection=null;setGameView(humanTurns?0:-1);started=true;shownWinner=null;setupStarting=true;closeModal();setupStarting=false;await refresh(true);await hideStartMenu();
      if(settings.playMode==='realtime')await mutate('step',{seconds:2});
      const capital=game.cities.find(c=>c.owner===0);if(capital){selection={type:'city',id:capital.id,tile:capital.tile};renderAll();}focusPlayer(0);
      toast(humanTurns?'你的回合已开始。选择开拓者建城，完成命令后点击结束回合。':settings.nativeTurns?'串行观战已就绪。可推进一轮，或继续模拟。':'镜头已定位首都。点击继续模拟开始实时观战。');
      return;
    }
    await prepareConnection(settings);
    const startedMatch=await api('lobby/start',{waitPolicy:'refuse',observer});
    setupStarting=true;
    sessionStorage.setItem('hex-civ-access',startedMatch.access);
    const target=new URL(startedMatch.url||location.origin);
    const operator=sessionStorage.getItem('hex-civ-host');const bootstrap=operator?'#setup='+encodeURIComponent(operator):'';
    const destination=new URL(target.origin===location.origin?location.pathname:startedMatch.url+'/',location.href);
    destination.searchParams.set('access',startedMatch.access);
    destination.hash=bootstrap;
    location.assign(destination.href);
  }catch(e){setupStarting=false;toast(e.message,true);createWorld.removeAttribute('aria-busy');createWorld.disabled=matchHost&&allNativeSeats();createWorld.innerHTML=previous;}};
  startSetupPoll();
}
function renderCongress(){const p=view>=0?game.players[view]:currentPlayer();mountCongress($('modal-body'),game,p,{control:canControl(p.id),act,esc,portrait});}
function renderDiplomacy(){
  if(modalTab==='victories'){modalTab='relations';closeModal();openRankings(rankingsContext());return;}
  const dialog=$('modal'),scroll=dialog.scrollTop,focused=$('modal-body').contains(document.activeElement)?{...document.activeElement.dataset}:null;
  const p=currentPlayer(),control=canControl(p.id);$('modal-body').innerHTML=`<div class="tabbar"><button data-dip-tab="relations" class="${modalTab==='relations'?'active':''}">外交关系</button><button data-dip-tab="victories" class="${modalTab==='victories'?'active':''}">世界排名</button><button data-dip-tab="history" class="${modalTab==='history'?'active':''}">文明走势</button></div><div id="dip-content"></div>`;
  if(modalTab==='relations'){$('dip-content').innerHTML=diplomacyMarkup(game,p,session,control);wireDiplomacy($('dip-content'));}
  else{$('dip-content').innerHTML=`<p class="modal-intro">每周期记录文明分数。分数来自城市、人口、科技、市政、奇观、首都与旅游。</p><canvas id="history-chart" class="history-chart"></canvas><div class="modal-actions">${game.players.filter(o=>view<0||o.id===view).map(o=>`<span style="color:${safeColor(o.color)}">${esc(o.symbol)} ${esc(o.short)}</span>`).join('')}</div>`;requestAnimationFrame(drawHistory);}
  $('modal-body').querySelectorAll('[data-capital-tile]').forEach(b=>b.onclick=()=>{const tile=Number(b.dataset.capitalTile);closeModal();renderer.focus(tile);});
  $('modal-body').querySelectorAll('[data-meeting]').forEach(b=>b.onclick=()=>openLeader(+b.dataset.meeting));$('modal-body').querySelectorAll('[data-audience]').forEach(b=>b.onclick=()=>openAudience(Number(b.dataset.audience)));$('modal-body').querySelectorAll('[data-dip-tab]').forEach(b=>b.onclick=()=>{if(b.dataset.dipTab==='victories'){$('rankings').click();return;}modalTab=b.dataset.dipTab;renderDiplomacy();});$('modal-body').querySelectorAll('[data-proposal]').forEach(b=>b.onclick=()=>act({type:b.dataset.response,proposal:Number(b.dataset.proposal)}));$('modal-body').querySelectorAll('[data-agenda]').forEach(b=>b.onclick=()=>act({type:'voteAid',agenda:Number(b.dataset.agenda),choice:b.dataset.choice}));$('modal-body').querySelectorAll('[data-diplomacy]').forEach(b=>b.onclick=()=>{if(['alliance','war'].includes(b.dataset.diplomacy)){openLeader(+b.dataset.other);return;}if(['sendEnvoy','peace'].includes(b.dataset.diplomacy)){closeModal();audience.openCompose(p.id,Number(b.dataset.other));}else act({type:b.dataset.diplomacy,player:Number(b.dataset.other)});});
  $('modal-body').querySelectorAll('[data-request-aid]').forEach(b=>b.onclick=()=>{closeModal();audience.openCompose(p.id,Number(b.dataset.other),Number(b.dataset.enemy));});
  if(focused&&Object.keys(focused).length){const replacement=[...$('modal-body').querySelectorAll('button')].find(b=>Object.entries(focused).every(([key,value])=>b.dataset[key]===value));(replacement&&!replacement.disabled?replacement:$('close-modal')).focus({preventScroll:true});}
  const congressLink=document.createElement('button');congressLink.className='congress-shortcut';congressLink.textContent=game.congress?.current?'国际大会正在投票 · 查看议题':'国际大会 · '+congressOpeningLabel(game.congress);congressLink.onclick=()=>openModal('congress');$('modal-body').prepend(congressLink);
  dialog.scrollTop=scroll;
}
function openAudience(id){const offer=game.diplomacy?.proposals.find(o=>o.id===id);if(offer){closeModal();audience.openOffer(offer);}}
function bar(v){return `<div class="bar"><span style="width:${Math.min(100,v*100)}%"></span></div>`;}
function drawHistory(){const canvas=$('history-chart');if(!canvas)return;const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio,2);canvas.width=rect.width*dpr;canvas.height=190*dpr;const c=canvas.getContext('2d');c.scale(dpr,dpr);const w=rect.width,h=190,max=Math.max(50,...game.history.flatMap(t=>t.players.map(p=>p.score))),margin=30;
  c.font='9px Georgia';c.fillStyle='#98aaa0';for(let i=0;i<5;i++){const y=15+i*35;c.strokeStyle='#a9bea11c';c.beginPath();c.moveTo(margin,y);c.lineTo(w,y);c.stroke();c.fillText(String(Math.round(max*(1-i/4))),0,y+3);}
  for(const p of game.players){c.beginPath();let first=true;for(const frame of game.history){const value=frame.players.find(o=>o.id===p.id);if(!value)continue;const x=margin+(frame.turn-1)/Math.max(1,game.turn-1)*(w-margin-5),y=155-value.score/max*140;(first?c.moveTo:c.lineTo).call(c,x,y);first=false;}c.strokeStyle=p.color;c.lineWidth=p.id===selectedPlayer?2:1.1;c.stroke();}c.fillText(localizedText('第 1 周期'),margin,180);c.fillText(localizedText('第 '+game.turn+' 周期'),w-75,180);
}
function renderDrivers(){
  $('modal-body').innerHTML=`<p class="modal-intro">每份 .cpp 是一个玩家。独立定时接收自己的视野和合法行动，输出 JSON 指令。你可以导入新源码、切换驱动、重新编译，或直接查看运行日志。</p><table class="driver-table"><thead><tr><th>文明</th><th>C++ 驱动文件</th><th>执行次数 / 用时</th><th>状态</th><th>操作</th></tr></thead><tbody>${game.players.map(p=>!p.driver?.file?`<tr><td style="color:${safeColor(p.color)}">${esc(p.symbol)} ${esc(p.short)}</td><td colspan="4">此视角不提供驱动文件。</td></tr>`:`<tr><td style="color:${safeColor(p.color)}">${esc(p.symbol)} ${esc(p.short)}</td><td><select data-driver-player="${p.id}" aria-label="${esc(p.name)}的驱动">${driverOptions(p.driver.file)}</select></td><td>${p.driver.calls} 次 · ${p.driver.lastMs} ms</td><td style="color:${p.driver.status==='error'?'#db967d':'#a9c39b'}">${p.manual?'手动':p.driver.status==='ready'?'已编译':'异常'}</td><td><button data-compile="${esc(p.driver.file)}">编译</button> <button data-source="${esc(p.driver.file)}">源码</button></td></tr>`).join('')}</tbody></table>${game.players.filter(p=>p.driver?.message).map(p=>`<div class="driver-error">${esc(p.name)}: ${esc(p.driver.message)}</div>`).join('')}<div class="modal-actions"><button id="import-driver" class="button-primary">${icon('code')} 导入 .cpp 玩家</button><button id="view-template" class="button-secondary">查看示例模板</button><span>2 秒决策限制 · 128 条指令上限 · 非法指令逐条拒绝</span></div><div id="source-area"></div>`;
  $('modal-body').querySelectorAll('[data-driver-player]').forEach(s=>s.onchange=async()=>{const result=await mutate('set-driver',{player:Number(s.dataset.driverPlayer),file:s.value});if(result){drivers=(await api('drivers')).drivers;renderDrivers();toast('已切换并编译该玩家驱动。');}});
  $('modal-body').querySelectorAll('[data-compile]').forEach(b=>b.onclick=async()=>{b.disabled=true;b.textContent='编译中…';const result=await mutate('compile',{file:b.dataset.compile});drivers=(await api('drivers')).drivers;renderDrivers();if(result)toast(`编译完成：${result.file}，耗时 ${fmt(result.ms/1000)} 秒。`);});
  const source=async file=>{try{const result=await api('source?file='+encodeURIComponent(file));$('source-area').innerHTML=`<h3 class="section-label">${esc(file)}</h3><pre class="code-preview">${esc(result.source)}</pre>`;$('source-area').scrollIntoView({behavior:'smooth',block:'nearest'});}catch(e){toast(e.message,true);}};
  $('modal-body').querySelectorAll('[data-source]').forEach(b=>b.onclick=()=>source(b.dataset.source));$('view-template').onclick=()=>source('template.cpp');$('import-driver').onclick=()=>$('cpp-file').click();
}
function autosaveForm(prefix){return `<div class="autosave-settings"><label><input id="${prefix}-enabled" type="checkbox" ${game.settings.autosaveEnabled!==false?'checked':''}> 自动保存</label><select id="${prefix}-every" aria-label="自动保存频率">${[3,5,10].map(n=>`<option value="${n}" ${n===(game.settings.autosaveEvery||3)?'selected':''}>每 ${n} 个经济周期</option>`).join('')}</select><small>自动存档与手动存档独立保留</small></div>`;}
function bindAutosave(prefix){for(const id of [prefix+'-enabled',prefix+'-every'])$(id).onchange=()=>mutate('settings',{autosaveEnabled:$(prefix+'-enabled').checked,autosaveEvery:Number($(prefix+'-every').value)});}
async function renderSaves(){
  if(session.role&&!isOperator()){$('modal-body').innerHTML='<p class="modal-intro">独立对局的记录由主机管理。本地存档请在桌面游戏中查看。</p>';return;}
  if(session.role&&isOperator()){
    const st=await api('lobby').catch(()=>null);
    if(st?.match_id===session?.match_id&&st?.match_id)envMatchUnsaved=st.unsaved!==false;
    const saved=st?.lastSaved?`最近保存：第 ${st.lastSaved.turn} 回合${st.lastSaved.file?'（'+esc(st.lastSaved.file)+'）':''} · ${esc(new Date(st.lastSaved.at).toLocaleString('zh-CN'))}${st.unsaved?' · 有新进度尚未保存':''}`:st?'当前隔离对局尚未保存。':'暂时无法确认存档状态。';
    $('modal-body').innerHTML=`<div class="env-save-panel" data-operator-only><p class="modal-intro">当前正在运行隔离对局（第 ${st?.turn||game?.turn||1} 回合${st?.seed?' · 种子 '+esc(st.seed):''}）。你可以将对局保存到本地存档（供日后在桌面端载入继续），或直接导出存档与完整回放 JSON。</p><p class="inspector-note">${saved}</p><div class="save-name-row"><label>存档名称<input id="env-save-label" maxlength="80" placeholder="留空则按当前回合命名"></label>${st?.canSaveLocal?'<button id="env-save-local" class="button-primary">保存到本地存档</button>':''}</div><div class="modal-actions"><button id="env-download-save" class="button-secondary">导出对局存档 JSON</button><button id="env-download-replay" class="button-secondary">导出完整回放 JSON</button></div></div>`;
    if($('env-save-local'))$('env-save-local').onclick=async()=>{try{const r=await api('lobby/save-local',{match_id:session.match_id,label:$('env-save-label').value});toast(isolatedSaveMessage(r));await renderSaves();}catch(e){toast(e.message,true);}};
    $('env-download-save').onclick=async()=>{try{const r=await api('lobby/save',{match_id:session.match_id,label:$('env-save-label').value});downloadJson(r.filename,r.save);toast('已发起下载，请确认文件已保存。');}catch(e){toast(e.message,true);}};
    $('env-download-replay').onclick=async()=>{try{const r=await api('lobby/replay',{});downloadJson(r.filename,JSON.stringify(r.replay,null,2));toast('已导出完整回放。');}catch(e){toast(e.message,true);}};
    return;
  }
  const result=await api('saves'),entries=result.entries||result.files.map(file=>({file,label:file==='autosave.json'?'自动存档':'手动存档',valid:true}));
  $('modal-body').innerHTML=`<p class="modal-intro">卷宗录存山河舆图、实时行动、领袖策论与列国邦交；启卷后从暂停时刻续行。</p>${autosaveForm('save-auto')}<div class="save-name-row"><label>案卷题签<input id="save-label" maxlength="80" placeholder="留空则按当前周期题名"></label><button id="save-now" class="button-primary">封缄归档</button></div><div class="modal-actions"><button id="download-save" class="button-secondary">导出 JSON 存档</button><button id="upload-save" class="button-secondary">导入存档</button></div><h3 class="section-label">典藏书目</h3><div class="save-list">${entries.map(e=>{const kind=e.file==='autosave.json'?'auto':'manual';return `<div class="save-row" data-save-kind="${kind}"><span class="r6-volume-spine"><i>${e.turn?'第 '+e.turn+' 期':'案'}</i></span><span><strong>${esc(e.label)}</strong><small>${e.turn?'第 '+e.turn+' 周期 · ':''}${esc(e.seed||e.file)}${e.updatedAt?' · '+esc(new Date(e.updatedAt).toLocaleString('zh-CN')):''}</small></span><button data-load="${esc(e.file)}" ${e.valid===false?'disabled':''}>启卷</button></div>`;}).join('')||'<p class="modal-intro">书架尚空。</p>'}</div>`;
  const options=document.createElement('details');options.className='save-options';options.innerHTML='<summary>自动保存设置</summary>';options.append($('modal-body').querySelector('.autosave-settings'));$('modal-body').querySelector('.modal-intro').after(options);
  bindAutosave('save-auto');$('save-now').onclick=async()=>{const saved=await mutate('save',{label:$('save-label').value});if(saved){toast('存档已保存。');await renderSaves();}};
  $('download-save').onclick=()=>{const a=document.createElement('a');a.href='/api/save';a.download='civilization.json';a.click();};$('upload-save').onclick=()=>$('save-file').click();
  $('modal-body').querySelectorAll('[data-load]').forEach(b=>b.onclick=async()=>{const result=await mutate('load',{file:b.dataset.load});if(result){started=true;shownWinner=null;selection=null;setGameView(-1);await refresh(true);closeModal();await hideStartMenu();focusPlayer(0);toast('存档已载入，镜头已定位首都。');}});
}
function replacementStats(spec,kind){return kind==='unit'?[['移动',spec.moves],['近战战力',spec.strength],...(spec.ranged?[['远程战力',spec.ranged],['射程',spec.range]]:[]),...(spec.antiCavalry?[['反骑兵加成','+'+spec.antiCavalry]]:[])]:[...Object.entries(spec.yields||{}).map(([key,n])=>[YIELD_LABELS[key]||key,'+'+n]),...(spec.housing?[['住房','+'+spec.housing]]:[]),...(spec.amenities?[['宜居度','+'+spec.amenities]]:[]),...(spec.defense?[['城墙生命','+'+spec.defense]]:[])];}
function replacementProfile(key,kind){const spec=(kind==='unit'?UNITS:BUILDINGS)[key],base=(kind==='unit'?UNITS:BUILDINGS)[spec.replaces];return `<h4>特色${kind==='unit'?'单位':'建筑'} · ${esc(spec.name)}</h4><p class="replacement-origin">替代${esc(base.name)} <button type="button" class="replacement-info" data-base-kind="${kind}" data-base-key="${esc(spec.replaces)}" aria-label="查看原版${esc(base.name)}的属性">i</button></p><p class="replacement-stats">${replacementStats(spec,kind).map(([label,n])=>esc(label)+' '+esc(n)).join(' · ')} · 造价 ${spec.cost}</p><p class="replacement-abilities">${esc(spec.abilityDescription||'保留原版能力。')}</p>`;}
function leaderProfile(leader){return `${leader.origin?`<p class="leader-origin">${esc(leader.origin)}</p><h4>常驻 · ${esc(leader.passiveName)}</h4><p>${esc(leader.passiveDescription)}</p>`:''}<h4>主动 · ${esc(leader.skill)}</h4><p>${esc(leader.description)}<br>持续 ${leader.duration||40} 游戏秒；发动后 ${leader.cooldown||120} 游戏秒可再次使用。</p>${leader.signature?`<h4>标志 · ${esc(leader.signature.name)}</h4><p>${esc(leader.signature.description)}</p>`:''}${leader.uniqueUnit?replacementProfile(leader.uniqueUnit,'unit')+replacementProfile(leader.uniqueBuilding,'building'):''}`;}
// Popover top-layer placement avoids native dialog backdrops and scroll clipping.
let replacementTip=null,replacementTrigger=null,replacementHideTimer=null;
function hideReplacementTip(){clearTimeout(replacementHideTimer);replacementTrigger?.removeAttribute('aria-describedby');replacementTrigger=null;if(replacementTip){if(replacementTip.matches(':popover-open'))replacementTip.hidePopover();replacementTip.hidden=true;}}
function showReplacementTip(trigger){clearTimeout(replacementHideTimer);const kind=trigger.dataset.baseKind,spec=(kind==='unit'?UNITS:BUILDINGS)[trigger.dataset.baseKey];if(!spec)return;replacementTrigger?.removeAttribute('aria-describedby');replacementTrigger=trigger;if(!replacementTip){replacementTip=document.createElement('div');replacementTip.id='leader-base-tooltip';replacementTip.className='leader-base-tooltip';replacementTip.setAttribute('role','tooltip');replacementTip.setAttribute('popover','manual');$('modal').append(replacementTip);}const stats=[...replacementStats(spec,kind),['造价',spec.cost],...(kind==='unit'?[['视野',spec.vision||2],['资源',RESOURCES[spec.resource]?.name||'无']]:[]),...(spec.tech?[['科技',TECHS[spec.tech]?.name||spec.tech]]:[]),...(spec.civic?[['市政',CIVICS[spec.civic]?.name||spec.civic]]:[]),...(spec.building?[['前置',BUILDINGS[spec.building]?.name||spec.building]]:[])];replacementTip.innerHTML=`<strong>原版 · ${esc(spec.name)}</strong><dl>${stats.map(([label,n])=>`<div><dt>${esc(label)}</dt><dd>${esc(n)}</dd></div>`).join('')}</dl>${spec.description?'<p>'+esc(spec.description)+'</p>':''}`;replacementTip.hidden=false;if(!replacementTip.matches(':popover-open'))replacementTip.showPopover();trigger.setAttribute('aria-describedby',replacementTip.id);const r=trigger.getBoundingClientRect(),tip=replacementTip.getBoundingClientRect();replacementTip.style.left=Math.max(8,Math.min(innerWidth-tip.width-8,r.left+r.width/2-tip.width/2))+'px';replacementTip.style.top=Math.max(8,r.top-tip.height-8>=8?r.top-tip.height-8:Math.min(innerHeight-tip.height-8,r.bottom+8))+'px';}
function deferReplacementTipHide(){clearTimeout(replacementHideTimer);replacementHideTimer=setTimeout(()=>{if(document.activeElement!==replacementTrigger&&!replacementTip?.matches(':hover'))hideReplacementTip();},120);}
document.addEventListener('pointerover',e=>{const trigger=e.target.closest('.replacement-info');if(trigger)showReplacementTip(trigger);else if(e.target.closest('.leader-base-tooltip'))clearTimeout(replacementHideTimer);});
document.addEventListener('pointerout',e=>{if(e.target.closest('.replacement-info,.leader-base-tooltip'))deferReplacementTipHide();});
document.addEventListener('focusin',e=>{if(e.target.matches('.replacement-info'))showReplacementTip(e.target);});
document.addEventListener('focusout',e=>{if(e.target.matches('.replacement-info'))hideReplacementTip();});
document.addEventListener('click',e=>{const trigger=e.target.closest('.replacement-info');if(trigger)showReplacementTip(trigger);else if(!e.target.closest('.leader-base-tooltip'))hideReplacementTip();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&replacementTip&&!replacementTip.hidden){e.preventDefault();hideReplacementTip();}});
window.addEventListener('resize',hideReplacementTip);document.addEventListener('scroll',()=>{if(replacementTip&&!replacementTip.hidden&&replacementTrigger?.isConnected&&(replacementTrigger===document.activeElement||replacementTrigger.matches(':hover')))showReplacementTip(replacementTrigger);else hideReplacementTip();},true);

// Council page: one card per ability (icon medallion, short label, generated text) and the national
// agenda picker. The agenda is the player-facing doctrine; the steward strategy rides along unseen.
function leaderCards(leader){
  const card=(kind,icon,label,name,body)=>`<section class="leader-effect r2-fx" data-fx="${kind}"><h4><i class="r2-medal">${agendaIcon(icon)}</i><span><small>${label}</small>${esc(name)}</span></h4>${body}</section>`;
  const text=t=>`<p class="r2-fx-text">${esc(t)}</p>`;
  const unique=(key,kind)=>{const spec=(kind==='unit'?UNITS:BUILDINGS)[key],base=(kind==='unit'?UNITS:BUILDINGS)[spec.replaces];return card(kind,kind,kind==='unit'?'特色单位':'特色建筑',spec.name,`<p class="replacement-origin">替代${esc(base.name)} <button type="button" class="replacement-info" data-base-kind="${kind}" data-base-key="${esc(spec.replaces)}" aria-label="查看原版${esc(base.name)}的属性">i</button></p><p class="replacement-stats">${[...replacementStats(spec,kind),['造价',spec.cost]].map(([label,n])=>`<span><small>${esc(label)}</small><b>${esc(n)}</b></span>`).join('')}</p><p class="replacement-abilities">${esc(spec.abilityDescription||'保留原版能力。')}</p>`);};
  return [leader.origin?card('passive','passive','常驻',leader.passiveName,text(leader.passiveDescription)):'',
    card('active','active','主动',leader.skill,text(leader.description)+`<p class="r2-fx-meta">持续 ${leader.duration||40} 游戏秒 · 冷却 ${leader.cooldown||120} 游戏秒</p>`),
    leader.signature?card('signature','signature','标志',leader.signature.name,text(leader.signature.description)):'',
    leader.uniqueUnit?unique(leader.uniqueUnit,'unit')+unique(leader.uniqueBuilding,'building'):''].join('');
}
let historyKey=null;
const ROMAN=n=>[[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']].reduce((s,[v,t])=>{while(n>=v){s+=t;n-=v;}return s;},'');
function leaderToc(){
  const book=`<h4 class="r4-chap"><small>LIBER I</small><span>卷一 · 历代领袖</span><b>${LEADERS.length}</b></h4>${LEADERS.map((l,i)=>{const on=l.key===historyKey;return `<button data-history-pick="${l.key}" class="${on?'active':''}" aria-current="${on?'page':'false'}"><span>${portrait(l,true)}</span><strong>${esc(l.name)}</strong><small>${esc(historicalNation(l.key).name)}</small><em>${i+1}</em></button>`;}).join('')}`;
  return `<nav class="leader-list r4-toc" aria-label="目录"><header class="r4-toc-head"><small>INDEX</small><b>目 录</b></header>${book}</nav>`;
}
const historicalPage=()=>`<section class="historical-catalogue" hidden data-runhead="卷一 · 历代领袖" data-folio="${LEADERS.findIndex(l=>l.key===historyKey)+1}"><label class="field r4-jump"><span>历史领袖 · ${LEADERS.length} 位 · 翻至</span><select id="historical-preview">${LEADERS.map(l=>`<option value="${l.key}" ${l.key===historyKey?'selected':''}>${esc(l.name)} · ${esc(l.origin)}</option>`).join('')}</select></label><div class="historical-view-tabs"><button data-history-pane="abilities" aria-pressed="true">领袖能力</button><button data-history-pane="uniques" aria-pressed="false">特色兵种与建筑</button></div><div id="historical-profile" data-history-pane="abilities"></div><p class="inspector-note">${game?'在新游戏中选择；本局领袖保持固定。':'开始新游戏时，可在世界设置中为每个文明指定领袖。'}</p></section>`;
// Shared catalogue wiring (in-world and lobby): the select, the TOC entries and the page-turn flourish.
function wireCatalogue(body,p,onPick){
  const turn=el=>{if(!el||matchMedia('(prefers-reduced-motion: reduce)').matches)return;el.classList.remove('r4-turn');void el.offsetWidth;el.classList.add('r4-turn');};
  const mark=()=>{const cat=body.dataset.leaderPane==='catalog';for(const b of body.querySelectorAll('[data-history-pick]')){const on=cat&&b.dataset.historyPick===historyKey;b.classList.toggle('active',on);b.setAttribute('aria-current',on?'page':'false');}for(const b of body.querySelectorAll('[data-leader]')){const on=!cat&&Number(b.dataset.leader)===p?.id;b.classList.toggle('active',on);b.setAttribute('aria-current',on?'page':'false');}};
  const preview=()=>{const l=leaderFor({id:p?.id??0,leaderKey:$('historical-preview').value,leaderRulesVersion:p?.leaderRulesVersion??2});historyKey=l.key;$('historical-profile').innerHTML=`${portrait(l)}<div><h3>${esc(l.name)}</h3><p class="leader-origin">${esc(historicalNation(l.key).name)}</p><div class="leader-effects">${leaderCards(l)}</div></div>`;$('historical-profile').dataset.historyPane='abilities';body.querySelector('.historical-catalogue').dataset.folio=String(LEADERS.findIndex(x=>x.key===l.key)+1);for(const b of body.querySelectorAll('[data-history-pane]'))if(b.tagName==='BUTTON'){b.disabled=b.dataset.historyPane==='uniques'&&!l.uniqueUnit;b.setAttribute('aria-pressed',String(b.dataset.historyPane==='abilities'));}mark();};
  $('historical-preview').onchange=()=>{preview();turn($('historical-profile'));};preview();
  for(const b of body.querySelectorAll('button[data-history-pane]'))b.onclick=()=>{$('historical-profile').dataset.historyPane=b.dataset.historyPane;for(const t of body.querySelectorAll('button[data-history-pane]'))t.setAttribute('aria-pressed',String(t===b));};
  for(const b of body.querySelectorAll('[data-history-pick]'))b.onclick=()=>{$('historical-preview').value=b.dataset.historyPick;onPick?.();preview();turn(body.querySelector('.historical-catalogue'));};
  return {mark,turn};
}
function renderLeaders(){
  hideReplacementTip();
  const body=$('modal-body');
  if(!LEADERS.some(l=>l.key===historyKey))historyKey=LEADERS[0].key;
  body.dataset.leaderPane='catalog';
  body.innerHTML=`<div class="leaders-layout r2-council r4-book r4-lobby">${leaderToc()}${historicalPage()}</div>`;
  body.querySelector('.historical-catalogue').hidden=false;
  wireCatalogue(body,null).mark();
}
function homeControls(p,control){
  const leader=leaderFor(p),turns=session.mode==='turns';
  const length=s=>turns?Math.ceil(s/(session.period||20))+' 回合':s+' 秒';
  return `<section class="lm-home">
    <div class="lm-action-row">${leaderInsignia(p,'active')}<div><strong>${esc(leader.skill)}</strong><span id="leader-cooldown"></span></div><button type="button" id="leader-activate" ${control?'':'disabled'}>发动领袖技能</button></div>
    <p class="lm-ability">${esc(leader.description)}</p>
    <small>持续 ${length(leader.duration||40)} · 冷却 ${length(leader.cooldown||120)}</small>
  </section>`;
}
function bindHomeControls(p,control){
  $('leader-activate').onclick=()=>control&&act({type:'leaderAbility'},p.id);
  updateLeaderClock();
}
function updateLeaderClock(){
  if(!$('leader-cooldown'))return;const p=view>=0?game.players[view]:currentPlayer(),time=session.time||0,active=Math.max(0,Math.ceil((p.leaderAbility?.activeUntil||0)-time)),remaining=Math.max(0,Math.ceil((p.leaderAbility?.readyAt||0)-time));
  const span=seconds=>session.mode==='turns'?Math.ceil(seconds/(session.period||20))+' 回合':seconds+' 秒';
  const label=p.leaderAbility===undefined&&view>=0&&p.id!==view?'技能状态受迷雾保护':active?'持续 '+span(active):remaining?'冷却 '+span(remaining):p.manual?'技能就绪':'自动决策 · 技能就绪';
  if($('leader-cooldown').textContent!==label)$('leader-cooldown').textContent=label;
  $('leader-activate').disabled=!p.alive||!canControl(p.id)||remaining>0||!!game.winner;
}
// A double click, keyboard repetition or HUD shortcut must not queue a second
// pause/snapshot, or begin another renderer handover while one is in progress.
let menuOpenRequest=null,menuCloseRequest=null;
function showStartMenu(){
  dismissHover();
  if(menuOpenRequest)return menuOpenRequest;
  if(!game||menuShown&&!session?.running)return;
  menuOpenRequest=(async()=>{
    // A manual turn has no running clock. Let an in-flight AI round finish in
    // the background instead of waiting for it and fetching the whole map.
    if(!window.__matchHost&&(session?.mode!=='turns'||session.autonomous)){
      const world=session?.world;
      try{await api('pause',{});}catch(error){toast(error.message,true);return;}
      if(session?.world!==world)return;
      session={...session,running:false,...(session.autonomous&&session.running?{presentationPaused:true}:{})};
      renderer.setSimulationState(session);renderTransport();
    }
    missions.reset();movementReplay.pausePlayback();menuShown=true;renderer.menuOpen=true;renderer.dirty=true;
    $('start-menu').hidden=false;$('app').classList.add('menu-open');
    cancelOrder();updateMenu();syncAudio();taskDock.sync();$('menu-continue').focus();
  })().finally(()=>{menuOpenRequest=null;});
  return menuOpenRequest;
}
function hideStartMenu(){
  if(menuCloseRequest)return menuCloseRequest;
  if(!game||!session)return;
  const button=$('menu-continue');button.disabled=true;$('menu-loading').hidden=false;
  menuCloseRequest=(async()=>{
    try{
      if(session.mode==='turns'&&view<0){
        const human=game.players.find(p=>p.id===session.activePlayer&&p.manual)||game.players.find(p=>p.manual&&p.alive);
        if(human){setGameView(human.id);selectedPlayer=human.id;await refresh(true);}
      }
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const map=await renderer.ensure();
      await map.prepareTerrain?.();
      menuShown=false;renderer.menuOpen=false;renderer.keys.clear();renderer.dirty=true;
      $('start-menu').hidden=true;$('app').classList.remove('menu-open');
      if(renderer.liveSpectatorSuspended)schedulePoll(0);syncAudio();taskDock.sync();
    }catch(error){toast('地图载入失败：'+error.message,true);}
  })().finally(()=>{menuCloseRequest=null;button.disabled=false;$('menu-loading').hidden=true;});
  return menuCloseRequest;
}
function updateMenu(){if(!game||!menuShown)return;label('menu-turn','第 '+game.turn+(session?.mode==='turns'?' 回合':' 周期'));label('menu-world',seedLabel()+' · '+worldScaleLabel()+' · '+game.cities.length+' 座城市');}
// Player views with fog reveal only the discovered-tile count; observers (or fully revealed maps) keep full dimensions.
function worldScaleLabel(){const tiles=game.map.tiles,known=view>=0?tiles.filter(t=>!t.hidden).length:tiles.length;return known<tiles.length?`已探索 ${fmt(known)} 格`:`${game.map.width} × ${game.map.height} · ${fmt(tiles.length)} 格`;}
$('menu-audio').onclick=()=>openModal('audio');
$('menu-settings').onclick=()=>openModal('settings');
$('menu-update').onclick=()=>openModal('update');
$('menu-exit').onclick=async()=>{
  if(window.desktopGame?.quit){
    const btn=$('menu-exit');btn.disabled=true;
    try{const ok=await window.desktopGame.quit();if(!ok)btn.disabled=false;}
    catch(error){btn.disabled=false;toast('退出失败：'+error.message,true);}
    return;
  }
  window.close();
  setTimeout(()=>{if(!window.closed)toast('网页模式下请直接关闭浏览器标签页；如需停止后台服务可运行 Stop.cmd。');},150);
};
$('menu-continue').onclick=hideStartMenu;$('menu-new').onclick=()=>openModal('setup');$('menu-load').onclick=()=>openModal('saves');$('menu-leaders').onclick=()=>openModal('leaders',{archive:true});
$('menu-save').onclick=async()=>{if(session?.role){if(!isOperator()){toast('仅主机操作者可保存独立对局。',true);return;}try{const r=await api('lobby/save-local',{label:'',match_id:session.match_id});toast(isolatedSaveMessage(r));}catch(e){if(/不支持直接写入本地存档/.test(e.message))void openModal('saves');else toast(e.message,true);}return;}const result=await mutate('save',{label:''});if(result)toast('当前游戏已保存。');};
function renderAudio(){
  $('modal-title').textContent='音乐与声音';$('modal-kicker').textContent='王家乐坊';
  const prefs=audio.preferences;
  $('modal-body').innerHTML=`<section class="audio-settings"><p class="modal-intro">${menuShown?'主菜单静候时循环奏响《Lake Aria》，下方乐架可自由试听全部典藏曲目。':'配乐随本国与已遇文明的乐谱流转：休养生息奏柔和，兴盛奏壮阔，战端开则转激昂。'}</p>${[['music','音乐'],['effects','音效']].map(([key,label])=>`<label class="audio-control"><span>${label}音量</span><input id="audio-${key}" type="range" min="0" max="100" value="${Math.round(prefs[key]*100)}" aria-label="${label}音量"><output id="audio-${key}-value">${Math.round(prefs[key]*100)}%</output></label>`).join('')}<div class="audio-mode"><label>乐曲气韵 <select id="audio-mood">${[['auto','自动'],['soft','柔和'],['majestic','壮阔'],['heroic','激昂']].map(([key,label])=>`<option value="${key}" ${key===prefs.mood?'selected':''}>${label}</option>`).join('')}</select></label><label><input id="audio-muted" type="checkbox" ${prefs.muted?'checked':''}> 全部静音</label><button id="audio-next" class="button-secondary">下一首</button><button id="audio-preview" class="button-secondary">试听音效</button></div><p class="inspector-note">已遇见文明随机轮播；新文明初遇后于下一曲优先登台，全知观战轮播全图存续诸邦。</p><p id="audio-now" class="audio-now"></p><div id="audio-library"></div><details class="audio-credits"><summary>乐谱出处与授权许可 · ${TRACKS.length} 首</summary><p>曲库收录地域风貌器乐与管弦创作，伴随音效均经平衡处理，原作者未对本作品作额外背书。</p><p>Kenney：界面、脚步与碰撞（CC0）。Vehicle：器物、水声与兵器（CC0）。rubberduck：仪式提示（CC0）。congusbongus：骑兵蹄声（CC0）。Michel Baradari：火器与爆炸（CC BY 3.0）。copyc4t（Paolo DEmilio）：弓箭鸣镝（CC BY 3.0）。</p><ul>${TRACKS.map(t=>`<li>${esc(t.title)} — ${esc(t.artist)} · ${esc(t.license)}<br><span>${esc(t.source)}</span><br><span>${esc(t.licenseUrl)}</span></li>`).join('')}</ul><a href="/assets/audio/CREDITS.md" download="HexCivilizations-Audio-Credits.md">下载完整音频来源与许可</a></details></section>`;
  for(const key of ['music','effects'])$('audio-'+key).oninput=event=>{const value=Number(event.target.value)/100;audio.setPreferences({[key]:value});$('audio-'+key+'-value').value=Math.round(value*100)+'%';};
  $('audio-mood').onchange=event=>audio.setPreferences({mood:event.target.value});$('audio-muted').onchange=event=>{audio.setPreferences({muted:event.target.checked});void audio.unlock();};
  $('audio-next').onclick=()=>audio.nextTrack();$('audio-preview').onclick=()=>audio.feedback('confirm');
  mountTrackLibrary($('audio-library'),audio);
  audio.onChange=()=>{updateTrackLibrary($('audio-library'),audio);if($('audio-next'))$('audio-next').disabled=!!audio.desired?.menu;if($('audio-now'))$('audio-now').textContent=audio.preferences.muted?'全部声音已静音':audio.track?(audio.preview?'正在试听：':'正在播放：')+audio.track.title+' · '+(audio.track.nationName?audio.track.nationName+' · ':'')+audio.track.artist:'点击按钮后播放音乐。';};audio.onChange();
}
function renderHelp(){
  $('modal-body').innerHTML=`<div class="help-columns"><div><h3 class="r6-chapter"><em>I</em>御驾亲征与诸国观演</h3><p>亲自统御采回合制：于己方回合号令城邦与三军，按 <kbd>Space</kbd> / <kbd>Enter</kbd> 结束回合后各邦依序行动。移动消耗真实移动力（受单次移动上限约束），攻城或工役则完结本回合行动。切换「接管所选文明」可在真人执政与内置 AI 间无缝交接；观演实时推演时，每 20 秒结算一次财政、科技与产能。</p><h3 class="r6-chapter"><em>II</em>拓土开疆与舆图行军</h3><p>拖动或用 <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 平移视野，滚轮缩放，<kbd>Q</kbd> / <kbd>E</kbd> 旋转地图，按住中键拖动调整方向和俯角，<kbd>0</kbd> 复位，<kbd>F</kbd> 纵览全图，<kbd>Home</kbd> 归返京畿。开拓者立城须彼此相距四格以上，选中后以深浅绿域标示良址。右键选中部队，再右键地块移动或右键敌军预览战斗。左键取消选择，Shift + 右键与邻近友军换位。右键远方已探明格可预设连续行军；建造者耗费使用次数筑田开矿，伐林与整地各耗 1 次。</p><h3 class="r6-chapter"><em>III</em>舆图徽记与地形标识</h3><p>圆徽标示资源品类，粗外环者为战略物资（未研对应科技时暂隐）。城境平时淡勾，选中则流金高亮；部队移动、涉水、齐射、受创与折损皆有实景演武反馈。</p><h3 class="r6-chapter"><em>IV</em>城邑生计与营造工坊</h3><p>每名市民每周期耗粮 2 点，余粮催生新丁；住房与宜居度调节增速与全产。开坊选定区域或奇观后，镜头直入六角堪舆模式：左键绿格落成基址，右键或 <kbd>Esc</kbd> 退回。</p></div><div><h3 class="r6-chapter"><em>V</em>纪元节奏与时代律典</h3><p>标准、史诗（×1.5）、马拉松（×3）同比例舒展研发、生产与人口增长节奏；推演倍速则直接调节实时行军与战局流逝。</p><h3 class="r6-chapter"><em>VI</em>格物市政与工役前置</h3><p>学院毗邻山峦与地热、商业中心临河设港、工业区伴矿山采石场皆得丰厚相邻加成。伐木场待《机械》、清雨林待《青铜铸造》、伐林待《采矿业》方能施作。</p><h3 class="r6-chapter"><em>VII</em>邦交折冲与兵戎交锋</h3><p>初遇之后方能缔盟或兴兵。近战可破城入主，远程与攻城器长于消磨与摧垣；驻守原地回血，攒足战功可晋升兵种专长并出资换装。</p><h3 class="r6-chapter"><em>VIII</em>青史垂名之途</h3><p>征服一统诸都、科技放飞外星远征、文化以游观倾倒万邦、宗教以信条归化苍生，或待周期终局凭积分居首，皆可立鼎胜席。</p></div></div><p class="modal-intro r6-kbd-bar">手边捷径：<kbd>Space</kbd> / <kbd>Enter</kbd> 结束回合或启停 · <kbd>Shift</kbd>+<kbd>Enter</kbd> 跳过待办 · <kbd>N</kbd> 推进 1 秒 · <kbd>Tab</kbd> 收展侧栏 · <kbd>F</kbd> 全览 · <kbd>Home</kbd> 回都 · <kbd>Esc</kbd> 撤令。右键单位徽标选中，右键地块进军接战，左下／右下印记承揽城务与待办。</p><div class="modal-actions"><button id="help-saves" class="button-secondary">编年书库</button><button id="help-new" class="button-primary">开辟新纪元</button></div>`;$('help-saves').onclick=()=>openModal('saves');$('help-new').onclick=()=>openModal('setup');$('modal-body').insertAdjacentHTML('beforeend',`<h3 class="section-label">铜版兵谱 · ${Object.keys(UNITS).length} 类军旅徽记</h3><p class="modal-intro">旗色即所属国祚，绿点示待命可动，灰点示行役或冷却中；悬停可见残血与属国。</p><div class="unit-guide">${Object.entries(UNITS).map(([type,spec])=>`<div>${unitGlyph(type)}<span><strong>${spec.name}</strong><small>${UNIT_SYMBOLS[type].role} · ${spec.moves} 移动力</small></span></div>`).join('')}</div>`);
}
// The result and its review share one route, regardless of which graph is selected.
function victoryTheme(winner){
  const key=typeof winner.type==='string'&&Object.hasOwn(VICTORY_NAMES,winner.type)?winner.type:'legacy';
  return {key,label:VICTORY_NAMES[key]||'对局结束'};
}
const VICTORY_EPIGRAPHS={
  science:'To the Stars',culture:'An Age of Art',domination:'The Last Standard',
  religion:'A World of Faith',diplomacy:'An Accord of Nations',score:'The Measure of an Age'
};
function renderVictory(){
  const winner=game.winner,p=game.players.find(c=>c.id===winner.player),result=game.victoryOutcome;
  const {key,label}=victoryTheme(winner);
  const byline=[leaderMarkup(p),Number.isFinite(winner.turn)?`第 ${winner.turn} 回合`:''].filter(Boolean).join(' · ');
  const metrics=result?[result.primary,result.comparison].filter(Boolean):
    Number.isFinite(winner.score)?[{label:'最终分数',value:winner.score}]:[];
  // Both sides of the laurel are drawn around the existing, route-specific game emblem.
  const laurel=`<svg class="victory-laurel" viewBox="0 0 30 56" aria-hidden="true">
    <path d="M29 54Q3 39 9 12" fill="none" stroke="currentColor"/>
    <path d="M9 16Q8 8 16 2Q16 11 9 16M8 23Q1 17 3 9Q9 14 8 23M9 27Q9 18 17 15Q15 23 9 27M11 34Q2 31 1 23Q8 26 11 34M14 38Q12 29 18 25Q20 31 14 38M18 44Q8 44 5 36Q13 37 18 44M23 48Q17 41 22 34Q26 39 23 48M28 53Q18 55 13 48Q21 47 28 53"/>
  </svg>`;
  $('modal-body').innerHTML=`<section class="victory-folio" data-victory-key="${key}">
    <div class="victory-banner victory-result">
      <div class="victory-emblem" aria-hidden="true">${laurel}${icon(victoryIcon(key))}${laurel}</div>
      ${VICTORY_EPIGRAPHS[key]? `<div class="victory-epigraph endgame-italic" lang="en" aria-hidden="true">${VICTORY_EPIGRAPHS[key]}</div>` : ''}
      <h3><span>${esc(label)}</span>${esc(p?.name)}</h3>
      ${byline?`<p class="victory-result-round">${byline}</p>`:''}
      ${metrics.length?`<dl class="victory-result-metrics">${metrics.map(m=>`<div><dt>${esc(m.label)}</dt><dd>${esc(m.value)}</dd></div>`).join('')}</dl>`:''}
      ${result?.note?`<p class="victory-result-note">${esc(result.note)}</p>`:''}
    </div>
    <div class="modal-actions victory-result-actions">
      <button id="victory-inspect" class="button-secondary">${icon('world')} 查看世界</button>
      <span id="victory-replay-slot"></span>
      <button id="victory-new" class="button-primary">开启新的纪元 ${icon('arrow')}</button>
    </div>
  </section>`;
  $('victory-inspect').onclick=closeModal;$('victory-new').onclick=()=>openModal('setup');
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const replay=document.createElement('button');
    replay.id='victory-film';replay.className='button-secondary';
    replay.textContent=document.documentElement.lang.startsWith('en')?'Watch finale':'重看终章';
    replay.onclick=()=>{closeModal();shownWinner=null;missions.replay(game,view);};
    $('victory-inspect').after(replay);
  }
}

$('brand').onclick=()=>showStartMenu();document.querySelectorAll('[data-modal]').forEach(b=>b.onclick=()=>openModal(b.dataset.modal));$('close-modal').onclick=closeModal;$('modal').addEventListener('click',e=>{if(e.target===$('modal')){const rect=$('modal').getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)closeModal();}});$('modal').addEventListener('cancel',event=>{if(event.defaultPrevented||activeModal==='audience'&&$('modal-body').querySelector('.lm[data-view="deal"]'))return;if(isEndgameModal(activeModal)){event.preventDefault();closeModal();return;}const page=activeModal;activeModal=null;if(page==='setup')cancelPendingLobby();});$('modal').addEventListener('close',()=>audio.stopPreview());
$('play').onclick=async()=>{if(session.mode==='turns'&&!session.autonomous){await mutate('end-turn',turnEnvelope({player:view,view}));return;}if(session.autonomous&&session.running)await pauseAutonomousTurns();else if(session.running)await mutate('pause');else await mutate('play');};$('step').onclick=()=>mutate('step',{seconds:1});$('speed').onchange=()=>mutate('speed',{rate:Number($('speed').value)});
$('takeover').onclick=async()=>{const p=currentPlayer(),result=await mutate('control',{player:p.id,manual:!p.manual});if(result){if(currentPlayer().manual){setGameView(p.id);await refresh(true);toast('已接管'+p.name);}else{toast('已交还电脑');}focusPlayer(p.id);}};
$('rankings').onclick=()=>{if($('modal').open)closeModal();openRankings(rankingsContext());};mountRankingsButton(()=>openRankings(rankingsContext()));$('perspective').onchange=()=>changePerspective(Number($('perspective').value));
$('north-map').onclick=()=>renderer.setViewAngle?.();
$('zoom-in').onclick=()=>renderer.zoomAt(innerWidth/2,innerHeight/2,1.25);$('zoom-out').onclick=()=>renderer.zoomAt(innerWidth/2,innerHeight/2,.8);$('fit-map').onclick=()=>renderer.fit();const borderLabels={soft:'虚线',hidden:'隐藏'};
function updateBorderButton(){const button=$('toggle-borders');button.textContent=borderLabels[renderer.borderStyle];button.title='国家边界：'+(renderer.borderStyle==='hidden'?'隐藏':'粗虚线')+' · 点击显示 / 隐藏';button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(renderer.showBorders));button.dataset.mode=renderer.borderStyle;button.classList.toggle('active',renderer.showBorders);}
function setBorders(visible){
  renderer.setBorderStyle(visible?'soft':'hidden');
  try{localStorage.setItem('hex-civilizations-border-style',renderer.borderStyle);}catch{}
  updateBorderButton();
}
$('toggle-borders').onclick=()=>setBorders(!renderer.showBorders);updateBorderButton();

$('home-map').onclick=()=>focusPlayer(selectedPlayer);
// Map visual effects (water, terrain blending, grounding): independent 关/中/高 levels, presentation only.
const MAP_FX_ROWS=[['water','水体与海岸'],['blend','地形融合'],['contact','森林与阴影'],['lighting','世界光照'],['panScale','拖图顺滑',['关','中','高','自动']]],MAP_FX_LEVELS=['关','中','高'],MAP_LENSES=[['none','正常'],['loyalty','忠诚'],['opinion','舆论']];
MAP_FX_ROWS.push(['detail','单位细节',['轻量','自动','精细']],['daylight','昼夜',['白昼','黄昏','夜晚','循环']],['weather','天气',['晴朗','自动','细雨','飘雪']]);
const mapFxNow=()=>renderer.mapFx||loadMapFx();
function setMapFx(key,level){
  if(renderer.setMapFx)renderer.setMapFx(key,level);
  else try{localStorage.setItem(MAP_FX_STORAGE,JSON.stringify({...mapFxNow(),[key]:level}));}catch{}
}
function syncRendererControls(){
  const flat=renderer.mode==='2d',button=$('toggle-map-fx');
  document.documentElement.dataset.renderer=renderer.mode;
  button.hidden=false;
  if(flat)$('unit-gallery')?.close();
  button.setAttribute('aria-expanded','false');
  if($('map-fx-pop'))$('map-fx-pop').hidden=true;
}
async function setRendererMode(mode){
  try{await renderer.setMode(mode);}
  catch(error){toast('地图模式切换失败：'+error.message,true);}
  syncRendererControls();
}
syncRendererControls();
function renderMapFx(){let pop=$('map-fx-pop');if(!pop){pop=document.createElement('div');pop.id='map-fx-pop';pop.className='map-fx-pop';pop.hidden=true;pop.setAttribute('role','dialog');pop.setAttribute('aria-label','地图画质');document.body.append(pop);
  pop.onclick=e=>{const lb=e.target.closest('[data-lens]');if(lb){renderer.setMapLens?.(lb.dataset.lens);renderMapFx();return;}const b=e.target.closest('[data-fx]');if(!b)return;setMapFx(b.dataset.fx,+b.dataset.level);renderMapFx();};}
  const fx=mapFxNow(),lens=renderer.mapLens||'none';
  pop.innerHTML='<b>地图画质</b>'+MAP_FX_ROWS.filter(([key])=>key!=='detail'||renderer.mode!=='2d').map(([k,l,labels=MAP_FX_LEVELS])=>`<div class="mfx-row"><span>${l}</span><span class="mfx-seg">${labels.map((t,i)=>`<button type="button" data-fx="${k}" data-level="${i}" aria-pressed="${fx[k]===i}">${t}</button>`).join('')}</span></div>`).join('')+`<div class="mfx-row"><span>滤镜</span><span class="mfx-seg">${MAP_LENSES.map(([k,t])=>`<button type="button" data-lens="${k}" aria-pressed="${lens===k}">${t}</button>`).join('')}</span></div>`;
  return pop;
}
if($('toggle-map-fx')){$('toggle-map-fx').onclick=e=>{
    const pop=renderMapFx(),r=e.currentTarget.getBoundingClientRect();
    pop.hidden=!pop.hidden;e.currentTarget.setAttribute('aria-expanded',String(!pop.hidden));
    if(!pop.hidden){
      pop.style.left=Math.max(8,Math.min(r.left,innerWidth-pop.offsetWidth-8))+'px';
      pop.style.bottom=Math.max(8,Math.min(innerHeight-r.top+8,innerHeight-pop.offsetHeight-8))+'px';
    }
  };
  document.addEventListener('pointerdown',e=>{const pop=$('map-fx-pop');if(pop&&!pop.hidden&&!e.target.closest('#map-fx-pop,#toggle-map-fx')){pop.hidden=true;$('toggle-map-fx').setAttribute('aria-expanded','false');}});}
const mapOptions=[['toggle-grid','showGrid','六角网格'],['toggle-unit-names','showUnitNames','单位名称'],['toggle-yields','showYields','地块产出'],['toggle-resources','showResources','资源标识']];
try{const saved=JSON.parse(localStorage.getItem('hex-civilizations-map-options'));for(const [,flag]of mapOptions)if(typeof saved?.[flag]==='boolean'&&(flag!=='showUnitNames'||saved.unitNamesV2))renderer[flag]=saved[flag];}catch{}
function syncMapOption(id,flag){
  const button=$(id);
  button.classList.toggle('active',renderer[flag]);
  button.setAttribute('aria-pressed',String(renderer[flag]));
}
function setMapOption(id,flag,value){
  renderer[flag]=value;
  syncMapOption(id,flag);
  renderer.dirty=true;
  try{localStorage.setItem('hex-civilizations-map-options',JSON.stringify({...Object.fromEntries(mapOptions.map(([,key])=>[key,renderer[key]])),unitNamesV2:true}));}catch{}
}
for(const [id,flag]of mapOptions){
  syncMapOption(id,flag);
  $(id).onclick=()=>setMapOption(id,flag,!renderer[flag]);
}
$('left-panel-tab').onclick=()=>setPanel('left',!panels.left);
$('toggle-panels').onclick=togglePanels;$('round-report').onclick=()=>openModal('round');
$('chronicle-toggle').onclick=()=>{const open=$('chronicle').classList.toggle('open');$('chronicle-toggle').setAttribute('aria-expanded',String(open));};
$('council-toggle').onclick=()=>setPanel('left',false);
$('cpp-file').onchange=async()=>{const file=$('cpp-file').files[0];if(!file)return;if(file.size>512*1024){toast('C++ 文件不得超过 512 KB。',true);return;}toast('正在编译导入的 C++ 玩家…');const result=await mutate('import-driver',{name:file.name,source:await file.text()});if(result){drivers=(await api('drivers')).drivers;renderDrivers();toast('驱动已导入并编译，可从玩家下拉框选择。');}$('cpp-file').value='';};
$('save-file').onchange=async()=>{const file=$('save-file').files[0];if(!file)return;try{const save=JSON.parse(await file.text()),result=await mutate('load',{save});if(result){started=true;selection=null;setGameView(-1);await refresh(true);closeModal();await hideStartMenu();focusPlayer(0);toast('存档已载入，镜头已定位首都。');}}catch(e){toast(e.message,true);}$('save-file').value='';};
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)||menuShown)return;if(e.key==='Escape'){
  if(e.defaultPrevented||e.repeat||document.querySelector('dialog[open]'))return;
  if(unitPanels.visible){e.preventDefault();unitPanels.close(true);return;}
  dismissHover();
  if($('map-fx-pop')&&!$('map-fx-pop').hidden){
    $('map-fx-pop').hidden=true;$('toggle-map-fx').setAttribute('aria-expanded','false');$('toggle-map-fx').focus();
  }
  else if(e.target.closest?.('.map-tools:not(.b-collapsed),#b4-mmsearch'))document.querySelector('[data-b-maptools][aria-expanded="true"]')?.click();
  else if(orderMode?.placement){e.preventDefault();cancelCityPlacement();}
  else if($('app').classList.contains('unit-details-open'))setUnitDetails(false);
  else if($('inspector').classList.contains('b-expanded'))$('inspector').classList.remove('b-expanded');
  else if(orderMode)cancelOrder();
  else if(selection)clearSelection();
  else document.querySelector('.map-tools [data-b-maptools][aria-expanded="true"]')?.click();
  return;
}
if(unitPanels.visible)return;
if(!e.repeat&&e.shiftKey&&e.code==='Enter'&&view>=0&&session.mode==='turns'&&session.canEndTurn&&!session.busy){e.preventDefault();cancelOrder();closeModal();mutate('end-turn',turnEnvelope({player:view,view,force:true}));return;}if($('modal').open||e.repeat)return;if((e.code==='Space'||e.code==='Enter')&&e.target.closest('button,a'))return;if(e.code==='Tab'){if(e.shiftKey||e.target.closest?.('button,a,summary,[tabindex]:not(canvas)'))return;e.preventDefault();togglePanels();}else if(e.repeat)return;else if(e.code==='Space'||e.code==='Enter'){e.preventDefault();if(!$('play').disabled)$('play').click();}else if(e.key.toLowerCase()==='n'&&!$('step').disabled)$('step').click();else if(e.key.toLowerCase()==='f')renderer.fit();else if(e.code==='Home'){e.preventDefault();focusPlayer(selectedPlayer);}});
$('map').addEventListener('contextmenu',async e=>{
 e.preventDefault();if(menuShown||$('modal').open||!renderer.initialized)return;if(orderMode?.land){cancelOrder();return;}if(orderMode?.placement){cancelCityPlacement();return;}const selectedBeforeWait=selection?.id;while(actionBusy)await mutationDone;if(selectedBeforeWait!==selection?.id||menuShown||$('modal').open)return;
 // The reticle and the command must use the same ground cell, even under a neighbouring badge.
 const painted=renderer.strikeLens?null:renderer.hitUnit(e.clientX,e.clientY,true),hit=painted&&game.units.find(u=>u.id===painted.id),tile=hit?game.map.tiles[hit.tile]:renderer.hitCityLabel(e.clientX,e.clientY)||renderer.pick(e.clientX,e.clientY);if(!tile)return;
 const target=targetOrder(tile,hit);
 if(isStrike(target)){
  // The context click may arrive before the coalesced pointer-move frame.
  if(hoverCombat(target.command,{clientX:e.clientX,clientY:e.clientY,pointerType:e.pointerType})){
   planner.cancelPreview();dismissHover();
  }
  return;
 }
 clearCombatHover();
 if(view<0||!game.players[view]?.manual){selectTile(tile,null,hit,true);return;}
 // Explicit work/placement modes retain their own targeting. Normal unit orders
 // resolve the whole destination cell, including enemies outside painted pixels.
 if(orderMode&&orderMode.label!=='move'){
  const choice=targetOrder(tile,hit);
  if(choice){orderMode.actions=[choice,...orderMode.actions.filter(a=>a!==choice)];selectTile(tile,null,hit);return;}
  if(orderMode.label==='fortRelief'||!hit||hit.owner!==view){toast('此地块不是当前命令的可用目标；左键或 Esc 取消。');return;}
 }
 if(orderMode?.label==='move'&&e.shiftKey){
  const swapChoice=orderMode.actions.find(a=>a.type==='swap'&&a.tile===tile.id&&(!hit||a.targetUnit===hit.id));
  if(swapChoice){const {hint,...command}=swapChoice.command||swapChoice;await act(command,view);return;}
 }
 const unit=selection?.type==='unit'?game.units.find(u=>u.id===selection.id&&u.owner===view):null;
 const allies=game.units.filter(u=>u.tile===tile.id&&u.owner===view&&u.hp>0);
 let friendly=hit?.owner===view?hit:!hit?allies[0]:null;
 // Repeated clicks must reach both pieces, including when their badges overlap.
 if(unit?.tile===tile.id&&friendly&&(!hit||friendly===unit)){
  friendly=allies[(allies.indexOf(unit)+1)%allies.length];
 }
 const alongside=unit&&canControl(view)&&unit.tile!==tile.id&&canShareUnitTile(unit,friendly)&&
  (!orderMode||orderMode.label==='move')&&!unit.acted&&unit.moves>0&&unit.type!=='trader'&&
  !allies.some(v=>UNITS[v.type].domain!=='air'&&!canShareUnitTile(unit,v))&&
  !game.units.some(v=>v.id===unit.linkedUnit&&v.tile===unit.tile);
 if(friendly&&!alongside){
  cancelOrder();selectTile(tile,null,friendly);
  if(canControl(view)&&friendly.type!=='trader'&&UNITS[friendly.type].domain!=='air'&&(session.mode==='turns'||!friendly.acted&&friendly.moves>0))await unitCommand(friendly,'move');
  return;
 }
 if(!unit){selectTile(tile,null,hit,true);return;}if(!canControl(view))return;if(tile.id===unit.tile){if(!unit.acted&&unit.moves>0||session.mode==='turns'&&UNITS[unit.type].domain!=='air')await unitCommand(unit,'move');return;}
 const world=game.id,id=unit.id,request=++orderRequest;
 try{
  const obs=await unitObservation(unit);
  if(game.id!==world||selection?.id!==id||request!==orderRequest)return;
  const targets=obs.legalActions.filter(a=>a.unit===id),enemyCity=game.cities.find(c=>c.tile===tile.id&&c.owner!==view),state=game.cityStates?.states.find(s=>s.tile===tile.id&&s.capturedBy===null),occupants=game.units.filter(u=>u.tile===tile.id&&u.owner!==view&&u.hp>0);
  const chosenEnemy=(!friendly&&hit)||occupants.find(u=>!UNITS[u.type]?.civilian&&UNITS[u.type]?.domain!=='air')||occupants[0];
  const attack=chosenEnemy&&targets.find(a=>a.type==='attack'&&a.targetUnit===chosenEnemy.id);
  const action=attack&&hit?attack:enemyCity?targets.find(a=>a.type==='attack'&&a.targetCity===enemyCity.id)||targets.find(a=>a.type==='move'&&a.tile===tile.id):state?targets.find(a=>a.type==='attackCityState'&&a.state===state.id):chosenEnemy?targets.find(a=>a.type==='move'&&a.tile===tile.id&&a.hint?.captureCivilian)||attack:targets.find(a=>['move','rebase'].includes(a.type)&&a.tile===tile.id);
  if(action){
   if(isStrike(action)){await unitCommand(unit,'move');return;}
   const {hint,...command}=action;await act(command,view,{rethrow:true});
   const current=game.units.find(u=>u.id===id);if(orderRequest===request+1&&selection?.id===id&&current&&!current.acted&&current.moves>0)await unitCommand(current,'move');
  }else if(!chosenEnemy&&!enemyCity&&!state&&session.mode==='turns'){
   const data=await api('unit-plan?view='+view+'&unit='+id+'&tile='+tile.id);if(game.id!==world||selection?.id!==id||request!==orderRequest)return;
   if(data.route){const eta=marchHint(data.route);await act({type:'route',unit:id,tile:tile.id},view,{rethrow:true});if(game.id===world&&game.units.some(u=>u.id===id&&u.owner===view&&u.moveOrder?.destination===tile.id))toast('已安排连续行军'+(eta?' · '+eta:'')+'；己方回合自动续走。');}
   else toast('没有可通行的已探索路线，请检查地形、边境和占用。');
  }else{
   const owner=enemyCity?.owner??chosenEnemy?.owner,peace=owner>=0&&game.players[view].relations[owner]?.status!=='war'||state&&!state.wars.includes(view);
   toast(unit.acted||unit.moves<=0?'本回合行动已用尽；下回合可继续。':peace?'尚未与目标交战，请先在外交中宣战。':UNITS[unit.type]?.civilian?'此单位不能发动攻击。':'目标不在当前有效射程内，或被地形／城防保护阻挡。');
  }
 }catch(error){toast(error.message,true);}
});


async function toggleFullscreen(){try{if(window.desktopGame)await window.desktopGame.toggleFullscreen();else if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch(error){toast(error.message,true);}}
$('fullscreen').onclick=toggleFullscreen;
addEventListener('keydown',event=>{if(window.desktopGame&&!event.repeat&&(event.key==='F11'||event.key==='Enter'&&event.altKey)){event.preventDefault();toggleFullscreen();}});
const updateFullscreen=full=>{$('fullscreen').classList.toggle('active',full);$('fullscreen').setAttribute('aria-pressed',String(full));$('fullscreen').querySelector('span:last-child').textContent=full?'窗口':'全屏';};
if(window.desktopGame){window.desktopGame.onFullscreen(updateFullscreen);window.desktopGame.state().then(state=>updateFullscreen(state.fullscreen));document.body.classList.add('desktop-game');}
else document.addEventListener('fullscreenchange',()=>updateFullscreen(!!document.fullscreenElement));
window.__civ={get slowOperations(){return slowOperations.map(row=>({...row}));},climatePanel,force:forcePanel,get memoryHover(){return memoryHover;},get game(){return game;},get session(){return session;},get selection(){return selection;},get panels(){return {...panels};},get renderer(){return renderer.instance||renderer;},audio,refresh,api,focusPlayer,openModal,selectTile,showStartMenu,hideStartMenu,audience,get menuShown(){return menuShown;}};
function collectUiControls(){
  const nodes=climatePanel.isOpen?[...climatePanel.element.querySelectorAll('button')]:[...document.querySelectorAll('#modal[open] button, #modal[open] [data-tree-item], #modal[open] [data-b4-item], #modal[open] [data-b4-research], #player-task-dock button, #start-menu button, #civ-rankings-btn, #civ-rankings.open button, #civ-rankings.open summary, [data-b-vic], [data-modal]')];
  const seen=new Set(),controls=[];
  for(const el of nodes){
    if(el.closest('#modal:is([data-page="setup"],[data-page="modelApi"]), #model-observer, [data-operator-only]'))continue;
    if(controls.length>=200)break;
    const base=el.id||(el.dataset.treeItem&&`tree-${el.dataset.treeItem}`)||(el.dataset.b4Item&&`b4-${el.dataset.b4Item}`)||(el.hasAttribute('data-b4-research')?'b4-research':null)||(el.dataset.modal&&`open-${el.dataset.modal}`)||(el.dataset.setupTab&&`setup-tab-${el.dataset.setupTab}`)||`ctl-${(el.getAttribute('aria-label')||el.textContent||'item').trim().slice(0,40)}`;
    let id=base,n=2;while(seen.has(id))id=`${base}-${n++}`;seen.add(id);el.dataset.uiId=id;
    controls.push({id,label:(el.getAttribute('aria-label')||el.textContent||'').trim().slice(0,80),disabled:!!el.disabled});
  }
  return controls;
}
function installUiBridge(){
  if(window.__uiBridge)return;
  let pageInstance=sessionStorage.getItem('hex-civ-page');
  if(!pageInstance||!/^[A-Za-z0-9_-]{8,80}$/.test(pageInstance)){pageInstance=crypto.randomUUID();sessionStorage.setItem('hex-civ-page',pageInstance);}
  let bridgeBusy=false;
  window.__uiBridge=setInterval(async()=>{
    if(document.hidden||bridgeBusy)return;
    bridgeBusy=true;
    try{
      const access=sessionStorage.getItem('hex-civ-access');
      if(!access)return;
      const response=await fetch('/api/ui-bridge',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+access},body:JSON.stringify({pageInstance,page:climatePanel.isOpen?'climate':$('modal')?.open?($('modal').dataset.page||null):null,controls:collectUiControls()})});
      const data=await response.json();
      if(!response.ok||!data?.ok)return;
      const id=data?.click?.id;if(!id)return;
      const target=document.querySelector(`[data-ui-id="${CSS.escape(id)}"]`);
      if(target&&!target.disabled&&!target.closest('#modal:is([data-page="setup"],[data-page="modelApi"]), #model-observer, [data-operator-only]'))target.click();
    }catch{}finally{bridgeBusy=false;}
  },400);
}
try{const health=await (await fetch('/health')).json();window.__matchHost=health.service==='match-host';window.__modelApiAvailable=!!health.features?.modelApi;window.__unboundedApiAvailable=!!health.features?.unboundedAgents;window.__modelObserverAvailable=!!health.features?.modelObserver;}catch{window.__matchHost=false;window.__modelApiAvailable=false;window.__unboundedApiAvailable=false;}
if(window.__matchHost)installUiBridge();
addEventListener('beforeunload',e=>{if(!window.desktopGame&&window.__matchHost&&session?.role&&isOperator()&&envMatchUnsaved){e.preventDefault();e.returnValue='';}});
const seated=!!sessionStorage.getItem('hex-civ-access');
menuShown=!seated;$('start-menu').hidden=seated;$('app').classList.toggle('menu-open',!seated);renderer.menuOpen=!seated;syncAudio();
renderPanels();await refresh(true);if(game){started=!!game.cities.length;focusPlayer(view>=0?view:0);if(seated){try{const map=await renderer.ensure();await map.prepareTerrain?.();}catch(error){toast('地图载入失败：'+error.message,true);}menuShown=false;renderer.menuOpen=false;renderer.dirty=true;$('start-menu').hidden=true;$('app').classList.remove('menu-open');}else await showStartMenu();}
window.__appBooted=true;
if(window.__earlyMenuAction){const id=window.__earlyMenuAction;window.__earlyMenuAction=null;const loading=$('menu-loading');if(loading)loading.hidden=true;const btn=$(id);if(btn&&!btn.disabled&&menuShown&&!(id==='menu-continue'&&!game))btn.click();}
if(window.desktopGame){setTimeout(()=>{if(menuShown)void api('update/check',{}).then(r=>$('menu-update')?.classList.toggle('has-update',!!r?.updateAvailable)).catch(()=>{});},3000);}
function schedulePoll(ms){clearTimeout(pollTimer);pollTimer=setTimeout(poll,ms);}
async function poll(){
  if(renderer.instance?.isDragging){schedulePoll(140);return;}
  await refresh();
  const active=session?.busy||session?.running;
  const interval=active?(session?.autonomous?400:160):800;
  schedulePoll(document.hidden?2000:interval);
}
schedulePoll(800);
document.addEventListener('visibilitychange',()=>{
  spectatorVisibilityGeneration++;
  if(session?.autonomous)renderer.setLiveSpectatorSuspended(true);
  if(!document.hidden)schedulePoll(0);
});
document.addEventListener('pointerdown',event=>{
  if(!event.target.closest('button'))commandTrigger=null;
  void audio.unlock();
  if(event.target===$('map')&&event.button!==1){
    // Decode likely badge sounds during the press without a GPU depth read.
    // The real selection still owns playback and checks the latest target.
    const {clientX:x,clientY:y}=event;
    const badge=renderer.instance?.unitHits?.findLast(h=>h.kind==='badge'&&x>=h.x&&x<=h.x+h.width&&y>=h.y&&y<=h.y+h.height);
    if(badge)audio.primeUnit(badge.unit);
  }
},{capture:true});
document.addEventListener('keydown',event=>{if(!event.repeat)audio.unlock();},{capture:true});
document.addEventListener('click',event=>{const button=event.target.closest('button:not(:disabled)');if(button&&button.getClientRects().length){commandTrigger={button,at:performance.now()};}},{capture:true});
