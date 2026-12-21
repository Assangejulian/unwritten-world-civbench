import {marchHint} from './march-presentation.js';
export class PlayerPlanning{
 constructor(ctx){this.ctx=ctx;this.key='';this.hoverKey='';this.sequence=0;this.timer=null;this.route=null;}
 sync(){
  const {game,session,view,selection,renderer}=this.ctx.state(),u=selection?.type==='unit'?game?.units.find(u=>u.id===selection.id&&u.owner===view):null;
  const revision=session?.planningRevision??session?.revision;
  const active=u?.type==='settler'&&view>=0&&game.players[view]?.manual&&session.mode==='turns',key=active?[game.id,session.world,view,u.id,u.tile,game.turn,revision].join(':'):'';
  if(key===this.key)return;this.key=key;const request=this.lensRequest=(this.lensRequest||0)+1;
  const invalidate=()=>{renderer.planningLensRevision=(renderer.planningLensRevision||0)+1;if(renderer.markCameraDirty)renderer.markCameraDirty();else renderer.dirty=true;};
  renderer.settlementLens=null;invalidate();this.ctx.legend(false);
  if(!key)return;this.ctx.api('unit-plan?view='+view+'&unit='+u.id).then(data=>{
   if(this.key!==key||this.lensRequest!==request||data.game!==game.id||data.world!==session.world||data.unit!==u.id||(data.planningRevision??data.revision)!==revision)return;
   renderer.settlementLens=new Map(data.sites.map(s=>[s.tile,s]));this.ctx.legend(data.sites.length>0);invalidate();
  }).catch(()=>{});
 }
 siteText(tile){
  const s=tile&&!tile.hidden&&tile.visible!==false&&this.ctx.state().renderer.settlementLens?.get(tile.id);
  if(!s)return '';if(s.tier==='unscored')return '尚未评估 · '+s.reason;
  if(s.tier==='blocked')return '不可建城 · '+s.reason;
  return (s.tier==='recommended'?'推荐城址':'可建城')+' · 评分 '+s.score+(s.reason?' · '+s.reason:'');
 }
 // Accepted orders outlive the pointer preview. Only request the selected owner's current known route.
 syncMarch(){
  const {game,session,view,selection,renderer}=this.ctx.state(),u=selection?.type==='unit'&&game?.units.find(v=>v.id===selection.id&&v.owner===view),to=u?.moveOrder?.destination;
  const key=Number.isInteger(to)&&!u.moveOrder.explore&&game.players[view]?.manual&&session.mode==='turns'?[game.id,session.world,view,u.id,u.tile,to,u.moves,game.turn,session.revision].join(':'):'';
  if(key===this.marchKey)return;this.marchKey=key;this.marchSerial=(this.marchSerial||0)+1;const serial=this.marchSerial;
  if(renderer.marchOrder){renderer.marchOrder=null;renderer.dirty=true;}
  if(!key)return;
  this.ctx.api('unit-plan?view='+view+'&unit='+u.id+'&tile='+to).then(data=>{
   const s=this.ctx.state();if(this.marchSerial!==serial||s.view!==view||s.selection?.id!==u.id||s.game?.id!==game.id||s.session?.world!==session.world||s.session?.revision!==session.revision||data.world!==session.world||data.revision!==session.revision||data.route?.destination!==to)return;
   renderer.marchOrder=data.route;renderer.dirty=true;
  }).catch(()=>{});
 }
 preview(tile,mode){
  const {game,session,view,selection}=this.ctx.state();if(!tile||mode?.label!=='move'||selection?.type!=='unit'||view<0||session.mode!=='turns'){this.cancelPreview();return;}
  const immediate=mode.actions?.find(a=>a.type==='move'&&a.tile===tile.id);
  if(immediate?.hint?.path){this.cancelPreview();this.showRoute({path:immediate.hint.path,arrivals:immediate.hint.path.map(()=>1),turns:1,cost:immediate.hint.cost},tile);return;}
  if(immediate||tile.hidden){this.cancelPreview();this.ctx.hint(immediate?'本回合可到达 · 路段不全在视野内，不显示具体路线':'未探索的地块，不能规划连续行军');return;}
  const key=[game.id,session.world,view,game.turn,selection.id,tile.id,session.revision].join(':');if(key===this.hoverKey){if(this.route)this.showRoute(this.route,tile);return;}this.hoverKey=key;this.route=null;clearTimeout(this.timer);const serial=++this.sequence;
  this.timer=setTimeout(async()=>{try{const data=await this.ctx.api('unit-plan?view='+view+'&unit='+selection.id+'&tile='+tile.id);const s=this.ctx.state();if(serial!==this.sequence||this.hoverKey!==key||s.view!==view||s.selection?.id!==selection.id||s.game?.id!==game.id||s.session?.world!==session.world||s.session?.revision!==session.revision||data.world!==session.world||data.revision!==session.revision)return;if(data.route){this.route=data.route;this.showRoute(data.route,tile);}else this.ctx.hint('在已探索的地图上没有可通行路线');}catch{}},180);
 }
 showRoute(route,tile){const {renderer}=this.ctx.state();renderer.orderPreview=route;renderer.dirty=true;this.ctx.hint(marchHint(route)+(this.siteText(tile)?' · '+this.siteText(tile):''));}
 cancelPreview(){clearTimeout(this.timer);this.sequence++;this.hoverKey='';this.route=null;}
}
