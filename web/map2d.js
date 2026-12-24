// The terrain, lighting, camera, route playback and picking are shared with the model view.
// This layer supplies only authored artwork in place of the building and company models.
import {MapRenderer as TerrainRenderer} from './map3d.js';
import {R,SQ,SY,DEFAULT_ZOOM,UNIT_ATLAS_TYPES,EXTRA_UNIT_TYPES} from './map.js';
import {UNITS,cityWallTier,isWater,unitTransport,veteranChoices} from '/rules.mjs';
import {UNIT_MOTIONS} from './visuals.js';
import {UnitSpriteLibrary,UNIT_RIGS,facingTransform,drawTravelEffects,aircraftAltitude} from './unit-animation.js';
import {PAINTED_UNITS} from './painted-actions.js';
import {meleeApproach} from './unit-combat.js';
import {drawSunShadow,relitFrame} from './sprite-relight.js';
import {drawCityWalls,drawAirport,drawMissileSilo,ensureWallArt} from './siege-art.js';
import {parkedAircraft} from './structure-bitmaps.js';
import {structureShadowCasterKind} from './structure-shadow.js';
import {airfield,airfieldWidth,deckAircraftSpan,runwayAircraftSpan,deckSpriteScale,structureDensity} from './structure-layout.js';
import {drawCityDam,drawDamWaterContact} from './climate-weather.js';
import {cityDams,projectDam} from './dam-placement.js';
import {requestTraderAtlas,traderPose,TRADER_POSES} from './trader-poses.js';
import {unitShadowCalibration} from './unit-shadow-calibration.js';
import {drawEncounterArt,drawCityStateLabel,encounterArtKind} from './encounter-art.js';
import {drawArchaeologyMark} from './archaeology-mark.js';
import {drawRuin} from './ruin-art.js';
import {drawNaturalWonder} from './natural-wonder-art.js';
import {drawWorldWonder,drawUniqueDistrictStructure,drawUniqueCityStructures,uniqueDistrictKey,UNIQUE_STRUCTURE_ART} from './unique-structures.js';
import {drawFortification} from './fortification-art.js';

const IDLE_MIN_ZOOM=.35;

const unitScaleAt=zoom=>1.29*Math.pow(Math.max(.01,zoom)/DEFAULT_ZOOM,.5);

export class MapRenderer extends TerrainRenderer {
  constructor(canvas,minimap,onSelect,onHover){
    super(canvas,minimap,onSelect,onHover,{painted:true});
    this.paintedLights=new Map();
    this.unitSprites=new UnitSpriteLibrary(!this.reduced);
    this.onUnitArt=()=>{
      if(!this.disposed){this.spriteRevision=(this.spriteRevision||0)+1;this.unitFrame=true;}
    };
    this.unitSprites.onReady=this.onUnitArt;
    this.atlas=this.loadAtlas('/assets/unit-atlas.png',UNIT_ATLAS_TYPES,5,4,'artReady');
    this.extraAtlas=this.loadAtlas('/assets/unit-extra-atlas.png',EXTRA_UNIT_TYPES,4,2,'extraArtReady');
  }

  loadAtlas(src,types,columns,rows,ready){
    const image=new Image(),options={signal:this.inputController.signal,once:true};
    image.addEventListener('load',()=>{
      this.unitSprites.register(image,types,columns,rows);
      if(ready)this[ready]=true;
      this.onUnitArt();
    },options);
    image.addEventListener('error',()=>{this.artError=true;},options);
    image.src=src;
    return image;
  }

  setState(game){
    super.setState(game);
    // A casualty can leave the unit list before its last pose becomes visible.
    if(!this.reduced)for(const event of this.effects){
      if(event.kind==='death')this.unitSprites.painted.prepareDeath(event.actor.type,this.onUnitArt);
    }
  }

  get diagnostics(){
    return {...super.diagnostics,painted:true,paintedSheets:this.unitSprites.painted.sheets.size};
  }

  dispose(){
    this.worldSprites.clear();
    super.dispose();
  }

  drawCityOverlay(c,city){
    this.drawCityPhysical(city);
    super.drawCityOverlay(c,city);
  }

  drawStaticOverlay(c,viewport){
    ensureWallArt(this);
    // The painted buildings share water reflections, including at night.
    for(const t of viewport)if(!t.hidden&&this.inView(t)){
      const p=this.screen(t),item=t.district?.item,city=t.district&&this.citiesById?.get(t.district.city),unique=uniqueDistrictKey(t,city);
      const light=t.cityId!=null?'city-classical':item;
      if(light&&t.visible!==false){
        if(!this.paintedLights.has(light))this.paintedLights.set(light,[]);
        this.paintedLights.get(light).push(t);
      }
      const painted=t.fort||t.depot||t.construction||unique||t.district?.kind==='wonder'||['barracks','airport','missilesilo'].includes(item);
      if(painted)this.worldSprites.draw('static','tile:'+t.id,this.position(t),{x:p.x-80*this.zoom,y:p.y-95*this.zoom,width:160*this.zoom,height:135*this.zoom},sc=>{drawFortification(this,sc,t);if((t.district||t.construction)&&!drawWorldWonder(this,sc,t))drawUniqueDistrictStructure(this,sc,t);drawAirport(this,sc,t);drawMissileSilo(this,sc,t);return {key:[t.id,structureDensity(this.index,t),t.visible===false?0:1,t.depot?.owner,t.roadPillaged,t.fort?.hp,t.fort?.owner,t.pillaged?1:0,t.district?.item,t.district?.stage,t.district?.variant,t.district?.kind,t.construction?.item,t.construction?.stage,t.construction?.variant,t.owner,city?.buildings?.join(','),city?.hp].join('|')};},{bottom:12,paintShadow:t.visible!==false&&(!this.structureShadowTrial||structureShadowCasterKind(t)!=='colosseum'),surfaceLight:this.mapSurfaceLight&&t.visible!==false&&item!=='colosseum'?.94:0});
      if(encounterArtKind(this,t))this.worldSprites.draw('static','encounter:'+t.id,this.position(t),{x:p.x-33*this.zoom,y:p.y-52*this.zoom,width:66*this.zoom,height:65*this.zoom},sc=>drawEncounterArt(this,sc,t),{bottom:10,paintShadow:t.visible!==false,surfaceLight:this.mapSurfaceLight&&t.visible!==false?.94:0});
      if(t.cityState)drawCityStateLabel(this,c,t);
      if(t.archaeology)this.worldSprites.draw('static','archaeology:'+t.id,this.position(t),{x:p.x-18*this.zoom,y:p.y-12*this.zoom,width:42*this.zoom,height:34*this.zoom},sc=>drawArchaeologyMark(sc,t,p,this.zoom),{bottom:12});
      if(t.ruin)this.worldSprites.draw('static','ruin:'+t.id,this.position(t),{x:p.x-26*this.zoom,y:p.y-42*this.zoom,width:52*this.zoom,height:54*this.zoom},sc=>drawRuin(this,sc,t,p),{bottom:8,surfaceLight:this.mapSurfaceLight&&t.visible!==false?.67:0});
      if(t.naturalWonder)this.worldSprites.draw('static','natural:'+t.id,this.position(t),{x:p.x-45*this.zoom,y:p.y-82*this.zoom,width:90*this.zoom,height:104*this.zoom},sc=>drawNaturalWonder(this,sc,t,p),{bottom:12,surfaceLight:this.mapSurfaceLight&&t.visible!==false?.66:0});
      if(t.pillaged&&t.district?.kind!=='wonder'||t.roadPillaged){c.fillStyle='#dca38b';c.font='12px sans-serif';c.fillText('×',p.x+18*this.zoom,p.y+5);}
      if(this.showResources&&t.resource&&this.zoom>.55)this.drawResource(c,t,p);
      if(this.showYields&&this.zoom>.5&&!t.cityId&&!t.district){c.font='10px Georgia';c.textAlign='center';c.fillStyle=t.visible===false?'#b9c2ae':'#f5e9c3';c.fillText(this.yieldLabel(t),p.x,p.y+25*this.zoom);}
      if(t.camp){c.fillStyle='#d5866f';c.font='15px Georgia';c.fillText('⚑',p.x+12,p.y-18*this.zoom);}
    }
    if(this.showBorders)this.drawCityBorders(this.groundCtx);
    for(const site of cityDams(this)){
      const p=projectDam(this,site),pad=(this.staticPaintingPad||0)+64,z=this.zoom;
      if(p.x<-pad||p.x>this.width+pad||p.y<-pad||p.y>this.height+pad)continue;
      drawDamWaterContact(this,this.groundCtx,site);
      this.worldSprites.draw('static','dam:'+site.city,{x:site.x,y:site.z},{x:p.x-18*z,y:p.y-30*z,width:36*z,height:38*z},
        sc=>drawCityDam(this,sc,site),{bottom:6,surfaceLight:this.mapSurfaceLight?.82:0});
    }
    for(const city of this.game.cities)if(this.inView(this.game.map.tiles[city.tile]))this.drawCityOverlay(c,city);
    for(const city of this.structureCities||[])if(city.remembered&&this.inView(this.game.map.tiles[city.tile]))this.drawCityPhysical(city);
    this.drawRememberedCities(c);
  }

  drawCityPhysical(city){
    const tile=this.game.map.tiles[city.tile];if(!tile||tile.hidden)return;const p=this.screen(tile);
    if((this.zoom<.35||!cityWallTier(city))&&!city.buildings.some(key=>UNIQUE_STRUCTURE_ART[key]))return;
    const worldWallShadow=this.structureShadowTrial&&this.zoom>=.35&&structureShadowCasterKind(tile,city)==='wall';
    const shadowPaint=worldWallShadow&&city.buildings.some(key=>UNIQUE_STRUCTURE_ART[key])?(sc=>drawUniqueCityStructures(this,sc,city)):null;
    this.worldSprites.draw('static','city:'+city.id,this.position(tile),{x:p.x-80*this.zoom,y:p.y-95*this.zoom,width:160*this.zoom,height:140*this.zoom},sc=>{sc.save();if(city.remembered)sc.globalAlpha=.65;drawUniqueCityStructures(this,sc,city);drawCityWalls(this,sc,city);sc.restore();return {key:[city.id,city.owner,city.tile,structureDensity(this.index,tile),city.remembered?1:0,city.population,city.hp,city.walls,city.wallLevel,city.wallMax,city.visualEra,city.buildings?.join(',')].join('|')};},{bottom:28,lift:1,paintShadow:!worldWallShadow,shadowPaint,surfaceLight:this.mapSurfaceLight&&!city.remembered&&tile.visible!==false?.88:0});
  }

  merchantImage(){
    return this._traderImage??=this.loadAtlas('/assets/civ6-districts/trader.png',['trader'],2,1);
  }
  drawTraders(c){
    const routes=[...(this.game?.routes||[]),...(this.game?.tradeRoutes||[]).filter(r=>r.foreign&&r.currentTile!=null)];if(!routes.length)return;
    const img=this.merchantImage(),loaded=img.complete&&img.naturalWidth;
    if(loaded&&!this.reduced&&!this._traderAtlasRequested){
      this._traderAtlasRequested=true;requestTraderAtlas(img).then(atlas=>{if(atlas&&!this.disposed){this._traderAtlas=atlas;this.unitFrame=true;}});
    }
    const atlas=!this.reduced&&this._traderAtlas,cell=atlas?atlas.width/TRADER_POSES:0;
    const clock=this.simulationClock?.autonomous?this.actionTime:this.time;
    const hw=img.naturalWidth/2,hh=img.naturalHeight,period=this.game.map.wrapX?R*SQ*this.game.map.width:0;
    const size=Math.max(18,Math.min(44,32*this.zoom));
    c.save();
    for(const r of routes){
      const fromC=this.citiesById?.get(r.from),toC=this.citiesById?.get(r.to);if(r.currentTile==null&&!(r.path?.length>1)&&(!fromC||!toC))continue;
      const path=r.currentTile!=null?[r.currentTile,r.currentTile]:Array.isArray(r.path)&&r.path.length>1?r.path:[fromC.tile,toC.tile];
      const len=path.length-1,speed=.24,targetStep=r.step||0;
      let step=this.reduced?targetStep:((clock*speed+(r.id*0.17))%(len*2));
      if(r.trader||r.currentTile!=null){
        this._merchantProgress??=new Map();
        if(this._merchantProgress.size>128)this._merchantProgress.clear();
        let previous=this._merchantProgress.get(r.id);
        if(!previous||previous.len!==len)previous={step:targetStep,from:targetStep,start:clock,len};
        else if(previous.step!==targetStep){previous={step:targetStep,from:(targetStep-previous.step+2*len)%(2*len)===1?previous.step:targetStep,start:clock,len};}
        this._merchantProgress.set(r.id,previous);
        const advance=previous.step===previous.from?0:1;

        step=this.reduced?targetStep:(previous.from+advance*Math.max(0,Math.min(1,(clock-previous.start)*2.5)))%(len*2);
      }
      const phase=step/len;
      const tPos=phase<=1?phase*len:(2-phase)*len,idx=Math.min(len-1,Math.max(0,Math.floor(tPos))),frac=tPos-idx;
      const tA=this.game.map.tiles[path[idx]],tB=this.game.map.tiles[path[idx+1]];
      if(!tA||!tB||tA.hidden||tB.hidden)continue;
      const pA=this.position(tA),pB=this.position(tB);
      if(period)pB.x+=Math.round((pA.x-pB.x)/period)*period;
      const wx=pA.x+(pB.x-pA.x)*frac,wy=pA.y+(pB.y-pA.y)*frac;
      const current=this.tileAtWorld(wx,wy);
      if(!current||current.hidden||current.visible===false)continue;
      const pose=traderPose(clock,r.id,this.reduced);
      for(const cycle of this.visibleCopies){
        const {x:sx,y:sy}=this.project(wx+cycle*(this.cameraBounds?.period||0),wy,this.surfaceHeight(wx,wy));
        if(sx<-48||sx>this.width+48||sy<-48||sy>this.height+48)continue;
        const naval=isWater(tA)||isWater(tB),flip=(pB.x-pA.x)*(phase<=1?1:-1)<0;
        if(!loaded)continue;
        c.fillStyle='rgba(16,14,10,.30)';c.beginPath();c.ellipse(sx,sy+size*.22,size*.36,size*.14,0,0,Math.PI*2);c.fill();
        c.save();c.translate(sx,sy);if(flip)c.scale(-1,1);
        if(atlas)c.drawImage(atlas,pose*cell,naval?cell:0,cell,cell,-size/2,-size*.62,size,size);
        else c.drawImage(img,naval?hw:0,0,hw,hh,-size/2,-size*.62,size,size);
        c.restore();
      }
    }
    c.restore();
  }

  drawUnits(c,tile,units,ghost=null,onlyIndex=null){
    const t=this.game.map.tiles[tile];if(!t||t.hidden)return;
    const names=!ghost&&this.showUnitNames&&this.zoom>.5,baseScale=Math.max(.12,unitScaleAt(this.zoom)),spread=56*unitScaleAt(this.zoom)/1.15;
    for(let index=0;index<units.length;index++){
      if(onlyIndex!==null&&onlyIndex!==index)continue;
      if(t.visible===false&&units[index].owner!==this.game.visuals?.view)continue;
      const u=units[index],spec=UNITS[u.type],profile=u.type==='giantdeathrobot'&&!u.ranged?UNIT_MOTIONS.warrior:UNIT_MOTIONS[u.type],color=this.game.players[u.owner]?.color||(u.cityState?'#adbdc1':'#de806c'),effects=this.effectsByUnit?.get(u.id)||this.effects.filter(e=>e.actor.id===u.id&&this.actionTime>=e.started),attack=effects.findLast(e=>e.kind==='attack'),hurt=effects.findLast(e=>e.kind==='hurt'),work=effects.findLast(e=>e.kind==='work'),pose=this.unitPose(u),ground=pose.position;
      if(u.type==='trader')this.merchantImage();
      const deckHost=!ghost&&!attack&&pose.stage!=='move'&&u.carrierId!==undefined?this.unitsById?.get(u.carrierId):null;
      const deckScale=baseScale*1.19;
      const parked=t.district?.item==='airport'&&spec.domain==='air'&&u.type!=='drone'&&!deckHost&&!ghost&&!attack&&pose.stage!=='move';
      const runway=parked?airfieldWidth(structureDensity(this.index,t))*this.zoom:0;
      const flightDeck=u.type==='aircraftcarrier'&&!attack&&!ghost;
      const resting=(parked||flightDeck||deckHost)&&parkedAircraft(this,u.type,!parked);
      const deckUnit=deckSpriteScale*deckScale;
      const scale=parked?runway/(44*3)*(runwayAircraftSpan(u.type)??airfield.span)/airfield.span:deckHost?(resting?deckUnit*deckAircraftSpan(u.type)/(airfield.span*3):deckScale*.446):spec.airCapacity?deckScale:baseScale;
      if(parked)pose.heading=0;
      if(u.type==='drone'&&attack){const target=this.position(this.game.map.tiles[attack.target.tile]);if(this.game.map.wrapX)target.x+=Math.round((ground.x-target.x)/(R*SQ*this.game.map.width))*R*SQ*this.game.map.width;pose.heading=Math.atan2(target.y-ground.y,target.x-ground.x);}
      let flightGround=ground;if(['bomber','stealthbomber','fighter','jetfighter','stealthfighter'].includes(u.type)&&attack&&!this.reduced){const f=Math.max(0,Math.min(1,(this.actionTime-attack.started)/1.1)),dest=this.position(this.game.map.tiles[attack.target.tile]);if(this.game.map.wrapX)dest.x+=Math.round((ground.x-dest.x)/(R*SQ*this.game.map.width))*R*SQ*this.game.map.width;pose.heading=Math.atan2(dest.y-ground.y,dest.x-ground.x)+(f>.70?Math.PI:0);const reach=f<.375?f/.375:f<.70?1:(1-f)/.30;flightGround={x:ground.x+(dest.x-ground.x)*reach,y:ground.y+(dest.y-ground.y)*reach};}if(spec.domain==='air'&&this.tileAtWorld(flightGround.x,flightGround.y)?.hidden)continue;
      const p=this.projectGround(flightGround.x,flightGround.y),transport=unitTransport(u,this.tileAtWorld(ground.x,ground.y)||t);
      const flightHeight=transport?0:aircraftAltitude(u.type,{time:this.actionTime,stage:pose.stage,attack,ghost,reduced:this.reduced});
      const altitude=flightHeight*scale;
      const companion=this.unitsById.get(u.linkedUnit),moving=u.activity?.action.type==='move'?u.activity:null,otherMove=companion?.activity?.action.type==='move'?companion.activity:null,progress=a=>Math.max(0,Math.min(1,(this.actionTime-a.started)/Math.max(.001,a.ends-a.started)));let pairing=companion?.tile===u.tile?1:0;if(moving?.action.detach&&pairing)pairing=1-progress(moving);else if(otherMove?.action.detach&&pairing)pairing=1-progress(otherMove);else if(moving&&companion?.tile===moving.to)pairing=progress(moving);else if(otherMove&&otherMove.to===u.tile)pairing=progress(otherMove);p.x+=companion?(u.id<companion.id?-1:1)*spread*.5*pairing:(index-(units.length-1)/2)*spread;const clearance=id=>{const n=this.game.map.tiles[id];return n&&(this.cityIndex.has(id)||n.district||n.improvement||n.fort)?22*scale:0;};const clearancePx=!flightHeight&&spec.domain!=='air'?(moving?clearance(moving.from)*(1-progress(moving))+clearance(moving.to)*progress(moving):clearance(tile)):0;if(clearancePx)p.y+=clearancePx;
      if(parked){
        const center=this.screen(t);
        // Projection of the same parking spot on the baked diagonal plate.
        p.x=center.x+runway*(resting?.111:.202);
        p.y=center.y+runway*(resting?.052:-.026);
      }
      if(spec.airCapacity||u.carrierId!==undefined){
        const center=this.projectGround(flightGround.x,flightGround.y);
        p.x=center.x;
        if(deckHost){
          const stern=units.some(v=>v.carrierId===deckHost.id&&v.id<u.id);
          const sign=Math.cos(pose.heading)<0?-1:1;
          // Project the 3D deck sockets into the second orthographic camera.
          p.x+=sign*(resting?(stern?-6.58:5.26)*deckUnit:(stern?-18:19)*deckScale);
          p.y=center.y-(resting?(stern?3.60:1.62)*deckUnit:(stern?15:12)*deckScale);
        }
      }
      if(p.x<-160||p.x>this.width+160||p.y<-160||p.y-altitude>this.height+160)continue;
      if(PAINTED_UNITS[u.type]&&!this.unitSprites.painted.sheets.has(u.type)&&!this.unitSprites.painted.pending.has(u.type))this.unitSprites.painted.ensure(u.type,()=>{if(!this.disposed)this.unitFrame=true;});
      const active=!ghost&&this.selected?.type==='unit'&&this.selected.id===u.id,ready=u.moves>0&&!u.acted,rig=UNIT_RIGS[u.type],naval=spec.domain==='sea'||!!transport;
      if(transport&&!this.transportLoad)this.transportLoad=this.unitSprites.transports.load(this.onUnitArt);
      const hasPainted=this.unitSprites.painted.sheets.has(u.type);let dx=0,dy=0,rotation=0,alpha=1;
      if(!this.reduced&&!ghost){
        const step=pose.phase;dy=-Math.abs(Math.sin(step))*profile.bob*scale*pose.weight;rotation=Math.sin(step)*Math.min(profile.swing,.08)*.3*pose.weight;
        if(pose.stage==='idle'&&this.zoom>=IDLE_MIN_ZOOM){const qIdle=Math.floor((((this.actionTime*(naval?1.8:2.3)+u.id)%(Math.PI*2))+Math.PI*2)%(Math.PI*2)/(Math.PI*.5))*(Math.PI*.5);dy+=Math.sin(qIdle)*scale*(naval?.65:.28);if(naval)rotation+=Math.sin(qIdle)*.015;}
        if(pose.stage==='stop')rotation+=(pose.settle||0)*(rig.kind==='tracked'?.035:.018);dy+=(pose.settle||0)*scale*.55;
      }
      if(hasPainted){dy=0;rotation=0;}
      if(attack){const attackF=Math.max(0,Math.min(1,(this.actionTime-attack.started)/attack.duration)),target=this.screenNear(this.game.map.tiles[attack.target.tile],p),direction=Math.sign(target.x-p.x)||1,pulse=Math.sin(attackF*Math.PI);if(['melee','cavalry','naval'].includes(profile.family)){const reach=meleeApproach(attackF)*.52;dx=(target.x-p.x)*reach;dy+=(target.y-p.y)*reach;rotation=hasPainted?0:direction*pulse*profile.swing*.35;}else {dx=-direction*pulse*(hasPainted?1.5:4)*scale;rotation=hasPainted?0:-direction*pulse*profile.swing;}}
      const jump=this.unitJourneys.get(u.id),jumpProgress=pose.jumpProgress??(jump?.jump?(this.actionTime-jump.started)/jump.duration:null);
      const leap=jumpProgress!==null&&!this.reduced?Math.sin(Math.max(0,Math.min(1,jumpProgress))*Math.PI)*48*scale:0;
      dy-=leap;
      if(work&&!hasPainted){const workF=Math.max(0,(this.actionTime-work.started)/work.duration);dy-=Math.abs(Math.sin(workF*Math.PI*4))*2*scale;rotation+=Math.sin(workF*Math.PI*4)*.08;}
      if(hurt){const hurtF=Math.max(0,(this.actionTime-hurt.started)/hurt.duration);dx+=Math.sin(hurtF*32)*3*(1-hurtF);}
      const paintedDeath=ghost?.kind==='death'&&!!this.unitSprites.painted.sheets.get(u.type)?.death;
      if(ghost){const fade=Math.max(0,Math.min(1,(this.actionTime-ghost.started)/ghost.duration));alpha=paintedDeath?Math.min(1,(1-fade)/.28):(1-fade)**1.5;if(!hasPainted){dy+=fade*12;rotation+=ghost.kind==='death'?fade*.85:0;}}
      // Arrived envoys periodically present their document while awaiting negotiations.
      const envoyPhase=u.type==='envoy'&&u.envoy?.state==='arrived'&&pose.stage==='idle'?Math.max(0,this.actionTime-(u.envoy.arrivedAt||0))%16/4.8:null;
      const action=paintedDeath&&!transport?'death':attack&&!transport?'attack':!transport&&(work||envoyPhase!==null&&envoyPhase<1)?'work':pose.stage==='move'&&pose.weight>.12?'move':'idle';
      const phase=action==='death'?Math.max(0,Math.min(.999,(this.actionTime-ghost.started)/ghost.duration)):action==='attack'?Math.max(0,Math.min(.999,(this.actionTime-attack.started)/attack.duration)):action==='work'?work?Math.max(0,Math.min(.999,(this.actionTime-work.started)/work.duration)):envoyPhase:action==='move'?pose.phase/(Math.PI*2):((this.actionTime*.24+u.id*.173)%1);
      const fc=this.unitSprites.frameCount,rawIndex=Math.floor(phase*fc)%fc,idleStride=Math.max(1,Math.floor(fc/4));
      const frameIndex=this.reduced||pose.cheap&&!attack&&!work||ghost&&!paintedDeath?-1:action==='idle'?Math.floor(rawIndex/idleStride)*idleStride:rawIndex;
      const promoAvailable=!ghost&&this.game.players[u.owner]?.manual&&this.game.visuals?.view===u.owner&&(u.upgradeOptions?.some(o=>o.available)||veteranChoices(u).length)?1:0;
      const hurtStep=hurt&&this.actionTime-hurt.started<.35?Math.round((this.actionTime-hurt.started)*20):0;
      // Project from the same interpolated pose/formation as the painted unit.
      // Planes parked aboard a carrier keep their local deck contact instead
      // of adding another shadow onto the water beneath their host.
      const shadowKind=spec.domain==='air'||flightHeight>0?(u.type==='drone'?'drone':'air'):transport?'transport':naval?'sea':'land';
      if(resting||parked){rotation=resting?0:-.58;dy=0;}
      const unitProjection=this.unitGroundShadowTrial&&!window.__noRelight&&this.zoom>.44&&!ghost&&!(deckHost&&!attack);
      if(onlyIndex===null){
        if(unitProjection){
          const anchor=transport?1:hasPainted?this.unitSprites.painted.sheets.get(u.type)?.spec.baseSign:rig.baseSign;
          const sign=(Math.cos(pose.heading)<0?-1:1)*(anchor??1);
          const calibration=this.shadowCalibration===false||flightHeight>0?null:unitShadowCalibration(u.type,transport,sign);
          const floor=this.surfaceHeight(flightGround.x,flightGround.y);
          const pos=this.world(p.x+dx,p.y+Math.max(0,dy),floor);
          const x=pos.x-(this.renderOffset||0)+(calibration?.x||0);
          const z=flightGround.y+Math.max(-16,Math.min(22,pos.y-flightGround.y))+(calibration?.z||0);
          const large=shadowKind==='land'?rig.kind==='tracked'||rig.kind==='wheeled'||profile.family==='cavalry'
            :transport==='cargo'||['aircraftcarrier','battleship','bomber','stealthbomber','assaultship'].includes(u.type);
          const alternate=shadowKind==='land'?null:{kind:shadowKind,height:flightHeight*.86,heading:pose.heading,hull:calibration?.hull||0};
          this.unitShadows.add(u.id,x,z,large,this.renderOffset||0,rig.kind==='tracked'&&shadowKind==='land',alternate,calibration?.contact||0);
        }
        const motionKey=resting?resting.resolution:pose.stage==='idle'||pose.cheap&&!attack&&!work?0:`${frameIndex}:${action}:${pose.stage==='move'?Math.floor(((pose.phase||0)/(Math.PI*2)%1)*8):0}`;
        const facingKey=hasPainted?(Math.cos(pose.heading)<0?-1:1):pose.heading.toFixed(2);
        const rasterScale=this.zoom>=1&&!ghost&&!altitude&&!dx&&!dy&&!active&&pose.stage==='idle'&&action==='idle'&&hasPainted?scale:0;
        const preKey=[this.spriteRevision||0,u.type,u.type==='builder'&&!u.linkedUnit?(u.charges??3):0,u.owner,this.game.players[u.owner]?.secondaryColor||'',u.greatPersonClass||'',u.greatPersonEra??'',rasterScale?'idle':scale.toFixed(4),color,ready?1:0,active?1:0,u.hp,u.maxHp,transport||'',Math.round(altitude),Math.round(dx*2)/2,Math.round(dy*2)/2,rotation.toFixed(3),alpha.toFixed(2),hurtStep,u.envoy?.protected?1:0,frameIndex,action,facingKey,hasPainted?1:0,paintedDeath?1:0,this.artReady?1:0,this.extraArtReady?1:0,this.unitSprites.transports.ready?1:0,window.__noRelight?1:0,this.mapSurfaceLight?1:0,unitProjection?1:0,motionKey].join(',');
        const left=Math.min(p.x,p.x+dx)-110*scale,top=Math.min(p.y,p.y+dy-altitude)-135*scale;
        const onHit=(meta,clipDepth)=>{
          if(!meta||ghost)return;
          const s=scale/meta.scale,a=meta.art;
          const hit={unit:u,kind:'sprite',x:p.x+meta.bx*s,y:p.y+meta.by*s,width:meta.bw*s,height:meta.bh*s,art:a?{...a,size:a.size*s,left:a.left*s,top:a.top*s,anchor:{x:p.x+a.adx*s,y:p.y+a.ady*s}}:null,ground:{x:p.x,y:p.y},altitude,pose:meta.pose,worldDepth:clipDepth};
          this.unitHits.push(hit);
          if(meta.shadow)this.unitHits.push({unit:u,kind:'shadow',x:p.x+meta.shadow.x*s,y:p.y+meta.shadow.y*s,width:meta.shadow.w*s,height:meta.shadow.h*s,worldDepth:clipDepth});
          this.unitBadges.push({unit:u,x:parked&&resting?p.x-runway*.21:p.x,y:p.y+meta.badgeOffset*s,scale,color,active,ready,promotion:promoAvailable});
          this.labelBlocks.push(hit);
          if((names||this.zoom>.5&&this.hoveredUnit===u.id)&&!deckHost)this.unitLabels.push({unit:u,screen:p,color,active,ready,transport});
        };
        const tileRelDepth=id=>{
          const n=this.game.map.tiles[id];if(!n||n.hidden)return 0;
          const tp=this.position(n),base=this.heightAt(n)*SY+tp.y*.8,off=this.renderOffset||0;let maxD=-Infinity;
          for(const k of [n.cityId!==null&&n.cityId!==undefined?`static:${off}:city:${n.cityId}`:null,`static:${off}:tile:${id}`,`static:${off}:encounter:${id}`,`static:${off}:ruin:${id}`,`static:${off}:archaeology:${id}`,`static:${off}:natural:${id}`]){
            const e=k&&this.worldSprites.entries.get(k);if(e?.mesh.visible&&Number.isFinite(e.worldDepth))maxD=Math.max(maxD,e.worldDepth);
          }
          for(const map of [this.tileStructureDepths,this.tileResourceDepths]){const d=map?.get(id);if(Number.isFinite(d))maxD=Math.max(maxD,d);}
          return Number.isFinite(maxD)?Math.max(0,maxD-base+2.5):0;
        };
        const relDepth=moving?tileRelDepth(moving.from)*(1-progress(moving))+tileRelDepth(moving.to)*progress(moving):tileRelDepth(tile);
        const minDepth=relDepth>0?this.surfaceHeight(flightGround.x,flightGround.y)*SY+flightGround.y*.8+relDepth:-Infinity;
        const unitBottom=Math.min(26,Math.max(15,(20*scale+clearancePx)/this.zoom));
        const unitLift=altitude/this.zoom*SY+2+(deckHost?10:0);
        this.worldSprites.draw('dynamic',(ghost?'ghost:'+ghost.kind+':':'unit:')+u.id,flightGround,{x:left,y:top,width:220*scale+Math.abs(dx),height:185*scale+Math.abs(dy)+altitude},sc=>this.drawUnits(sc,tile,units,ghost,index),{bottom:unitBottom,lift:unitLift,minDepth,preKey,onHit,rasterScale});
        continue;
      }
      c.save();c.globalAlpha=alpha;if(!ghost&&!pose.cheap)drawTravelEffects(c,p,u.type,pose,scale,naval||isWater(t),this.combatSprites);if(u.type==='drone'&&!unitProjection){c.fillStyle='#142f3575';c.beginPath();c.save();c.translate(p.x,p.y+4*scale);c.transform(Math.cos(pose.heading)*scale,Math.sin(pose.heading)*SY*scale,-Math.sin(pose.heading)*scale,Math.cos(pose.heading)*SY*scale,0,0);for(const [x,y]of [[-9,-9],[9,-9],[-9,9],[9,9]]){c.moveTo(x+5,y);c.arc(x,y,5,0,Math.PI*2);}c.rect(-4,-4,8,8);c.fill();c.restore();}else if(!unitProjection){c.save();c.translate(p.x,p.y+4*scale);c.scale(14*scale,4.6*scale);const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(14,24,26,0.34)');g.addColorStop(0.55,'rgba(14,24,26,0.16)');g.addColorStop(1,'rgba(14,24,26,0)');c.fillStyle=g;c.beginPath();c.arc(0,0,1,0,Math.PI*2);c.fill();c.restore();}if(active){c.strokeStyle='#ffe4a3';c.lineWidth=2;c.beginPath();c.ellipse(p.x,p.y+4*scale,20*scale,7*scale,0,0,Math.PI*2);c.stroke();}
      let art=null;
      const frame=resting||this.unitSprites.frame(u.type,frameIndex,u.type==='giantdeathrobot'&&!u.ranged&&action==='attack'?'move':action,transport,u);
      if(resting)c.imageSmoothingQuality='high';
      if(resting&&!flightDeck){
        // The opaque apron hides terrain shadows. Add a tight contact shadow
        // to the sprite while keeping the actual alpha mask for selection.
        c.shadowColor='rgba(8,16,23,.62)';
        c.shadowBlur=2.15*scale;
        c.shadowOffsetX=1.32*scale;
        c.shadowOffsetY=2.31*scale;
      }
      if(frame&&this.zoom>.25){const size=(transport==='cargo'?70:transport?57:frame.displaySize||frame.size||(naval?57:48))*scale,facing=frame.painted?{scaleX:(Math.cos(pose.heading)<0?-1:1)*frame.baseSign,shear:0}:facingTransform(u.type,pose.heading,transport?1:frame.baseSign??rig.baseSign),{scaleX,shear}=facing;art={frame,size,rotation,scaleX,shear,left:-size/2,top:frame.baseline?-size*frame.baseline:-size+11*scale,anchor:{x:p.x+dx,y:p.y+dy-altitude}};if(u.type==='builder'&&!u.linkedUnit&&!transport){
          const workers=Math.max(1,Math.min(9,u.charges??3)),stride=size*(workers>3?.245:.35);
          art.size=size*(workers>3?.54:.78);art.left=-art.size/2;art.top*=art.size/size;
          for(let i=workers-2;i>=0;i--){
            const offset=i<2?(i?1:-1):((i-2)%3-1);
            const line=i<2?1:2+Math.floor((i-2)/3);
            const a={...art,anchor:{x:art.anchor.x+offset*stride,y:art.anchor.y-line*stride*.49}};
            if(!window.__noRelight)drawSunShadow(c,frame.canvas,a,scale);
            c.save();c.translate(a.anchor.x,a.anchor.y);c.rotate(rotation);c.scale(scaleX,1);
            c.drawImage(window.__noRelight?frame.canvas:relitFrame(frame.canvas,scaleX<0,this.mapSurfaceLight),a.left,a.top,a.size,a.size);c.restore();
          }
        }
        if(!resting&&!unitProjection&&!window.__noRelight&&!altitude&&u.type!=='drone')drawSunShadow(c,frame.canvas,art,scale);c.save();c.translate(art.anchor.x,art.anchor.y);c.rotate(rotation);c.transform(scaleX,0,shear,1,0,0);if(hurt&&this.actionTime-hurt.started<.35)c.filter='brightness(1.7)';if(u.type==='envoy'&&u.envoy?.protected){c.shadowColor='#ffd35e';c.shadowBlur=20*scale;c.filter='brightness(1.25) sepia(.2)';}c.drawImage(window.__noRelight?frame.canvas:relitFrame(frame.canvas,scaleX<0,this.mapSurfaceLight),art.left,art.top,art.size,art.size);c.restore();}

      const badgeOffset=parked?-29*this.zoom:deckHost&&resting?29*deckScale:flightDeck&&resting?-56*deckScale:
        Math.min(-68*scale,art&&!altitude?art.top+(art.frame.topRatio??.12)*art.size-20*scale:0);
      if(u.hp<(u.maxHp||spec.maxHp||100)){c.fillStyle='#593d33';c.fillRect(p.x-15*scale,p.y+9*scale,30*scale,3);c.fillStyle='#bcdb91';c.fillRect(p.x-15*scale,p.y+9*scale,30*scale*Math.max(0,u.hp)/(u.maxHp||spec.maxHp||100),3);}c.restore();
      let bounds={x:p.x-34*scale,y:p.y-55*scale,width:68*scale,height:69*scale};
      if(!ghost){
        if(art){const corners=[];for(const x of [art.left,art.left+art.size])for(const y of [art.top,art.top+art.size]){const xx=art.scaleX*x+art.shear*y;corners.push({x:art.anchor.x+xx*Math.cos(rotation)-y*Math.sin(rotation),y:art.anchor.y+xx*Math.sin(rotation)+y*Math.cos(rotation)});}const xs=corners.map(v=>v.x),ys=corners.map(v=>v.y),left=Math.min(...xs)-1,top=Math.min(...ys)-1;bounds={x:left,y:top,width:Math.max(...xs)-left+1,height:Math.max(...ys)-top+1};}
      }
      if(onlyIndex!==null){
        const motionKey=pose.stage==='idle'||pose.cheap&&!attack&&!work?0:`${frameIndex}:${action}:${pose.stage==='move'?Math.floor(((pose.phase||0)/(Math.PI*2)%1)*8):0}`;
        const cropMotion=pose.stage==='idle'||pose.cheap&&!attack&&!work?0:`${frameIndex}:${action}`;
        const meta=ghost?null:{scale,bx:bounds.x-p.x,by:bounds.y-p.y,bw:bounds.width,bh:bounds.height,art:art?{frame:art.frame,size:art.size,rotation:art.rotation,scaleX:art.scaleX,shear:art.shear,left:art.left,top:art.top,adx:art.anchor.x-p.x,ady:art.anchor.y-p.y}:null,pose:{stage:pose.stage,heading:pose.heading,frame:frameIndex,action,transport},shadow:u.type==='drone'?{x:-18*scale,y:-3*scale,w:36*scale,h:14*scale}:null,badgeOffset};
        return {source:frame?.canvas,key:[scale,color,ready,active,u.type==='builder'&&!u.linkedUnit?(u.charges??3):0,u.hp,u.maxHp,transport,altitude,art?.scaleX,art?.shear,rotation,dx,dy,alpha,hurt?this.actionTime:0,u.envoy?.protected,this.mapSurfaceLight?1:0,unitProjection?1:0,motionKey].join(','),cropKey:[ready,active,u.type==='builder'&&!u.linkedUnit?(u.charges??3):0,u.hp<(u.maxHp||100),transport,Math.round(altitude/scale),art?.scaleX?.toFixed(2),art?.shear?.toFixed(2),rotation.toFixed(2),Math.round(dx/scale),Math.round(dy/scale),hurt?this.actionTime:0,u.envoy?.protected,cropMotion].join(','),meta};
      }
    }
  }
}
