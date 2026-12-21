// Keep title-screen startup independent of WebGL and world artwork.
import {tileYield} from '/rules.mjs';
import {tileYieldPerspective} from './tile-yields.js';
const MODE_KEY='hex-civilizations-renderer';
export class LazyMapRenderer {
  constructor(...args) {
    this._mode=localStorage.getItem(MODE_KEY)==='2d'?'2d':'3d';
    this.instance=null;this.loading=null;this.args=args;this.game=null;this.session=null;this.yieldPlayer=null;this.cameraIntent=null;this.liveSpectatorSuspended=false;
    this.options={menuOpen:true,keys:new Set(),dirty:true,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,showGrid:false,showYields:false,showResources:true,showUnitNames:false,borderStyle:'soft',selected:null,orders:[],orderPreview:null,strikeLens:null};
    this.setBorderStyle(localStorage.getItem('hex-civilizations-border-style')||'soft');
    return new Proxy(this,{get:(target,key)=>key in target?typeof target[key]==='function'?target[key].bind(target):target[key]:target.instance?typeof target.instance[key]==='function'?target.instance[key].bind(target.instance):target.instance[key]:target.options[key],set:(target,key,value)=>{if(key in target)target[key]=value;else{target.options[key]=value;if(target.instance)target.instance[key]=value;}return true;}});
  }
  get mode(){return this._mode;}
  async setMode(mode){
    if(mode!=='2d'&&mode!=='3d')throw new RangeError('Expected 2d or 3d');
    localStorage.setItem(MODE_KEY,mode);
    if(mode===this.mode)return mode;
    const previous=this.instance;
    this._mode=mode;
    if(previous){
      if(previous.game)this.cameraSnapshot={id:previous.game.id,world:this.session?.world,view:previous.game.visuals?.view,cam:{...previous.cam},zoom:previous.zoom,angle:previous.viewAngle};
      this.instance=null;
      previous.dispose();
    }
    this.options.dirty=true;
    if(!this.options.menuOpen)await this.ensure();
    return this.mode;
  }
  get initialized(){return !!this.instance;}
  async ensure(){
    if(this.instance)return this.instance;
    if(this.loading)return this.loading;
    this.loading=(async()=>{
      // A second choice may arrive while the first module is being fetched.
      // Construct only the final renderer, with the most recent live state.
      let mode,MapRenderer;
      do{
        mode=this.mode;
        ({MapRenderer}=await (mode==='2d'?import('./map2d.js'):import('./map3d.js')));
      }while(mode!==this.mode);
      const real=new MapRenderer(...this.args);
      try{
        Object.assign(real,this.options,{mode});
        if(this.session)real.setSimulationState(this.session);
        if(this.liveSpectatorSuspended)real.setLiveSpectatorSuspended(true);
        if(this.game)real.setState(this.game);
        if(this.movementReplay)real.setMovementReplay(this.movementReplay);
        if(this.waitingMovementView!==undefined)real.clearMovementPresentation(this.waitingMovementView);
        if(this.yieldPlayer)real.setYieldPlayer(this.yieldPlayer,this.yieldView);
        const snapshot=this.cameraSnapshot;
        if(snapshot&&snapshot.id===this.game?.id&&snapshot.world===this.session?.world&&snapshot.view===this.game?.visuals?.view){
          if(snapshot.angle)real.setViewAngle?.(snapshot.angle.yaw,snapshot.angle.pitch);
          real.cam=snapshot.cam;real.zoom=snapshot.zoom;real.targetCam=null;real.applyCameraBounds();
        }
        if(this.cameraIntent)real[this.cameraIntent.method](...this.cameraIntent.args);
        this.cameraSnapshot=null;this.cameraIntent=null;this.instance=real;return real;
      }catch(error){real.dispose();throw error;}
    })();
    try{return await this.loading;}finally{this.loading=null;}
  }
  setState(game){this.game=game;if(game.visuals?.view===this.waitingMovementView)this.waitingMovementView=undefined;this.instance?.setState(game);}
  setMovementReplay(replay){this.movementReplay=replay;this.instance?.setMovementReplay(replay);}
  setLiveSpectatorSuspended(value){this.liveSpectatorSuspended=value;this.instance?.setLiveSpectatorSuspended(value);}
  clearMovementPresentation(expectedView){this.movementReplay=null;this.waitingMovementView=expectedView;this.instance?.clearMovementPresentation(expectedView);}
  setSimulationState(session){this.session=session;this.instance?.setSimulationState(session);}
  setYieldPlayer(player,view=player?.id??-1){this.yieldPlayer=player;this.yieldView=view;this.instance?.setYieldPlayer(player,view);}
  tileYields(tile){return this.instance?.tileYields(tile)??tileYield(tile,tileYieldPerspective(this.game,tile,this.yieldView??-1,this.yieldPlayer).player,this.game);}
  terrainType(tile){return this.instance?.terrainType(tile)??tile.terrain;}
  focus(...args){if(this.instance)this.instance.focus(...args);else this.cameraIntent={method:'focus',args};}
  fit(...args){if(this.instance)this.instance.fit(...args);else this.cameraIntent={method:'fit',args};}
  zoomAt(...args){this.instance?.zoomAt(...args);}
  pick(...args){return this.instance?.pick(...args);}
  setBorderStyle(style){this.options.borderStyle=style==='hidden'?'hidden':'soft';this.options.showBorders=this.options.borderStyle!=='hidden';this.instance?.setBorderStyle(this.options.borderStyle);}
}
