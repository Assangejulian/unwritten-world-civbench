// Measure the actual compressed game assets, then play them in an isolated page.
import {spawnSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {listen} from '../src/environment/http.mjs';
import {MatchRuntime} from '../src/environment/match.mjs';
import runtime from './browser-runtime.cjs';

const dir=new URL('../output/playwright/anthem/',import.meta.url);
await mkdir(dir,{recursive:true});
const cues=['satellite',...['science','culture','domination','score','diplomacy','religion'].map(type=>'victory-'+type)];
const data=[];
for(const cue of cues){
  const file=fileURLToPath(new URL('../web/assets/film-score/'+cue+'.ogg',import.meta.url));
  const wav=fileURLToPath(new URL(cue+'.wav',dir));
  const probe=spawnSync('ffmpeg',['-hide_banner','-y','-i',file,'-c:a','pcm_s16le',wav,
    '-af','loudnorm=print_format=json','-f','null','-'],{encoding:'utf8'});
  assert.equal(probe.status,0,probe.stderr);
  const raw=probe.stderr;
  const info=JSON.parse(raw.slice(raw.lastIndexOf('{'),raw.lastIndexOf('}')+1));
  const pcm=spawnSync('ffmpeg',['-v','error','-i',file,'-f','f32le','-'],{maxBuffer:8*1024*1024}).stdout;
  const frames=pcm.length/8;
  let l=0,r=0,lr=0;
  const segments=[];
  for(let i=0;i<frames;i++){
    const a=pcm.readFloatLE(i*8),b=pcm.readFloatLE(i*8+4);
    l+=a*a;r+=b*b;lr+=a*b;
    const bin=Math.floor(i/24000);
    segments[bin]=(segments[bin]||0)+(a*a+b*b)*.5;
  }
  data.push({cue,duration:frames/48000,lufs:+info.input_i,dbtp:+info.input_tp,lra:+info.input_lra,
    stereoCorrelation:+(lr/Math.sqrt(l*r)).toFixed(3),halfSecondDb:segments.map((v,i)=>+(10*Math.log10(v/Math.min(24000,frames-i*24000))).toFixed(1))});
}
console.table(data.map(({halfSecondDb,...metrics})=>metrics));
await writeFile(new URL('loudness.json',dir),JSON.stringify(data,null,2));
for(const row of data){
  assert(Math.abs(row.duration-(row.cue==='satellite'?11.6:10))<.02);
  assert(row.lufs>-19&&row.lufs<-12&&row.dbtp<-.8);
  assert(row.stereoCorrelation>.1&&row.stereoCorrelation<.995);
}
const bins=data[0].halfSecondDb;
assert(bins[8]>bins[3]+9&&bins[8]>bins[20]+6);
const match=await MatchRuntime.create({players:2,size:'small',autosaveEnabled:false});
const server=await listen(match,{port:0});
let browser;
try{
  browser=await runtime.load('playwright').chromium.launch({headless:true,executablePath:runtime.chromiumExecutable(),
    args:['--autoplay-policy=no-user-gesture-required']});
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/sound-test.html',route=>route.fulfill({contentType:'text/html',body:'<!DOCTYPE html><title>Film sound test</title>'}));
  await page.goto(server.url+'/sound-test.html');
  const result=await page.evaluate(async cues=>{
    const {GameAudio}=await import('/audio.js');
    const audio=new GameAudio(),sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    const check=(ok,label)=>{if(!ok)throw Error(label);};
    const wait=async pred=>{for(let i=0;i<100;i++){if(pred())return;await sleep(25);}throw Error('Audio callback timeout');};
    await audio.unlock();
    const starts=[];
    const cancel=audio.startFilm('satellite',11.6);
    cancel();cancel();await sleep(80);
    check(!audio.film,'Skip while decoding');
    for(const cue of cues){
      const duration=cue==='satellite'?11.6:10;
      const stop=audio.startFilm(cue,duration);
      check(audio.startFilm(cue,duration)===stop,'Duplicate film');
      await wait(()=>audio.film?.source);
      const film=audio.film;
      check(film.source.buffer.numberOfChannels===2,'Stereo decode');
      starts.push({cue,duration:film.source.buffer.duration,tag:film.music?'music':'effects'});
      audio.setPreferences(film.music?{music:.46}:{effects:.46});await sleep(160);
      const level=(film.music?film.gain:audio.effectsBus).gain.value;
      check(Math.abs(level-.46)<.015,'Live level '+cue+' '+level+' '+audio.context.state);
      stop();stop();
      check(!audio.film,'Release after skip');
    }
    audio.setPreferences({muted:true});
    audio.startFilm('satellite',11.6)();check(!audio.film,'Muted');
    audio.setPreferences({muted:false,effects:0,music:.33});
    await audio.unlock();
    audio.startFilm('victory-science',10);
    await wait(()=>audio.film?.source);
    audio.setPreferences({music:0});check(!audio.film,'Music disabled');
    audio.setPreferences({effects:.5});await audio.unlock();
    check(await audio.play('launch'),'Non-film launch');
    const stop=audio.startFilm('satellite',11.6);
    await wait(()=>audio.film?.source&&!audio.eventLaunch);
    audio.setPreferences({muted:true});check(!audio.film,'Mute during launch');stop();
    await audio.context.close();
    return starts;
  },cues);
  assert.deepEqual(errors,[]);
  await writeFile(new URL('browser.json',dir),JSON.stringify(result,null,2));
  console.log('PASS stereo, volume routing, skip, duplicate prevention, normal launch, mute and cleanup');
}finally{await browser?.close();server.server.closeAllConnections();await new Promise(done=>server.server.close(done));match.simulation.dispose();}
