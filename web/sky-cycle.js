import * as T from './vendor/three/three.module.js';
import {WORLD_LIGHTING} from './world-lighting.js';

const sun=new T.Color(WORLD_LIGHTING.sunColor),dusk=new T.Color('#ff9c58'),moon=new T.Color('#8bb8ff');
const zenith=new T.Color(WORLD_LIGHTING.sky),violet=new T.Color('#d5b5ce'),blue=new T.Color('#8aaaff');
const overcast=new T.Color('#bed3e2');
const curve=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const period=360;

// A presentation clock, never a turn or a wall clock. State channels:
// twilight, moonlight, cloud cover and precipitation (+rain, -snow).
export function skySample(out,fx,seconds,rainfall=50,cold=false){
  const altitude=fx.daylight===3?Math.cos(seconds*Math.PI*2/period):[1,0,-1][fx.daylight]??1;
  const twilight=1-curve(.025,.52,Math.abs(altitude)),night=1-curve(-.54,0,altitude);
  const front=Math.sin(seconds*.036-1.15)*.67+Math.sin(seconds*.077-1.56)*.33;
  const cover=fx.weather===1?curve(-.64,.88,front):fx.weather>1?.91:0;
  const amount=fx.weather===1?curve(.77,.99,cover)*(.35+.005*rainfall):fx.weather>1?1:0;
  return out.set(twilight,night,cover,amount*(fx.weather===3||fx.weather===1&&cold?-1:1));
}

export class SkyCycle{
  constructor(){
    this.state={value:new T.Vector4(0,0,0,0)};
    this.elapsed=0;
  }
  tick(r,paused){
    const now=r.time||0,dt=Math.max(0,Math.min(.25,now-(this.previous??now)));
    this.previous=now;
    if(r.reduced||paused)return;
    this.elapsed+=dt;
    const speed=Math.abs(this.state.value.w)>.01?18:r.mapFx.weather===1?4:r.mapFx.daylight===3?2:0;
    if(speed&&this.elapsed-(this.lastFrame||0)>=1/speed){
      this.lastFrame=this.elapsed;r.waterFrame=true;
    }
  }
  update(r){
    const fx=r.mapFx,v=this.state.value;
    const sec=r.reduced?0:this.elapsed;
    // Decide the front once per air mass, not on every camera pixel.
    if(fx.weather===1&&(v.w===0||this.previousWeather!==1)){
      const tile=r.tileAtWorld(r.cam.x,r.cam.y);
      this.cold=!!tile&&!tile.hidden&&['tundra','snow'].includes(tile.terrain);
    }
    this.previousWeather=fx.weather;
    skySample(v,fx,sec,r.game.climate?.rainfall,this.cold);
    const {x:t,y:n,z:c}=v;
    // Retain the baked azimuth. Only quantized elevation changes invalidate
    // the live shadow map, never the static terrain or lighting atlas.
    this.altitudeStep=Math.round(16-6*t-2*n);
    r.sun.color.copy(sun).lerp(dusk,t).lerp(moon,n).lerp(overcast,c*.41);
    r.sun.intensity=WORLD_LIGHTING.sunIntensity*(1-.35*t-.69*n)*(1-.58*c);
    r.skylight.color.copy(zenith).lerp(violet,t).lerp(blue,n).lerp(overcast,c*.25);
    r.skylight.intensity=WORLD_LIGHTING.skyIntensity*(1-.24*t-.38*n+.13*c);
    const u=r.contactPass.material.uniforms;
    u.skyState.value=v;u.skyTime.value=sec;
    if(r.groundMaterial){
      const m=r.groundMaterial.userData;
      m.skyState.value=v;m.skyTime.value=sec;
      const wind=!r.reduced&&fx.detail>0&&fx.blend>0?curve(1.05,1.42,r.zoom):0;
      m.meadowFx.value.set(wind,fx.weather===1?wind*(1-c)*(1-n):0);
      // The server may replace an unseen centre with the first visible
      // tile. Never set the hot flag unless the visible vent is confirmed.
      m.ventCount.value=0;
      if(r.game.climate?.enabled)for(const hazard of r.game.climate.disasters||[]){
        const t=r.game.map.tiles[hazard.center];
        if(hazard.type!=='eruption'||!t||t.hidden||t.visible===false||!hazard.tiles.includes(t.id)||!r.volcanoes.has(t.id))continue;
        const p=r.position(t);
        m.vents.value[m.ventCount.value++].set(p.x,p.y);
        if(m.ventCount.value===m.vents.value.length)break;
      }
    }
  }
  portLights(r){
    // Use only currently visible, loaded locations; one canonical position
    // supplies all wrapped copies of the same shore.
    if(!r.groundMaterial)return;
    const count=r.groundMaterial.userData.portCount;
    const lights=r.groundMaterial.userData.portLights.value;
    count.value=0;
    if(r.mapFx.water<2||this.state.value.x+this.state.value.y<.01)return;
    const seen=new Set();
    for(const key of ['lighthouse','statue_of_liberty','city-information','city-modern','city-industrial',
      'big_ben','empire_state','burj_khalifa','city-medieval','harbor','seaport','shipyard','city-classical']){
      for(const {id} of (r.riverlands?.sites??r.paintedLights)?.get(key)||[]){
        const tile=r.game.map.tiles[id];
        if(!tile||tile.hidden||tile.visible===false||seen.has(id))continue;
        seen.add(id);
        const p=r.position(tile);
        lights[count.value++].set(p.x,p.y,key==='lighthouse'?1.42:key.startsWith('city-')?1:.71);
        if(count.value===lights.length)return;
      }
    }
  }
}
