// Stereo stingers synthesized from notes and seeded noise. Regenerate with Node and FFmpeg.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const index=new URL('../web/assets/audio/manifest.json',import.meta.url);
const catalogue=JSON.parse(readFileSync(index,'utf8'));
const rate=44100,tau=2*Math.PI,sin=Math.sin;
function render(name,duration,score){
  const frames=Math.round(duration*rate),pcm=new Float32Array(frames*2);
  let seed=120703;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function add(at,length,pan,fn){
    const start=Math.round(rate*at),end=Math.min(frames,start+Math.round(rate*length));
    const a=Math.sqrt((1-pan)/2),b=Math.sqrt((1+pan)/2);
    for(let i=start;i<end;i++){
      const v=fn((i-start)/rate);
      pcm[i*2]+=v*a;pcm[i*2+1]+=v*b;
    }
  }
  function bell(at,hz,amplitude,decay,pan,attack=.006){
    add(at,decay*6,pan,t=>{
      const f=hz*t*tau;
      return amplitude*(1-Math.exp(-t/attack))*Math.exp(-t/decay)*
        (sin(f)+.34*sin(f*2.007+.4)+.15*sin(f*3.982)*Math.exp(-t*6)+.075*sin(f*5.42)*Math.exp(-t*13));
    });
  }
  score(add,bell,rand);
  // Unequal cross-channel reflections put the bells further away than the escapement.
  for(const [gap,gain] of (name==='stars'?[[.073,.21],[.139,.18],[.207,.14],[.257,.12]]:[[.017,.14],[.049,.08]])){
    const off=2*Math.round(rate*gap);
    for(let i=off;i<pcm.length;i++)pcm[i]+=gain*pcm[(i-off)^1];
  }
  const peak=pcm.reduce((n,v)=>Math.max(n,Math.abs(v)),0);
  for(let i=0;i<pcm.length;i++)pcm[i]*=.82/peak*Math.min(1,(pcm.length-i)/(.22*rate));
  const out=fileURLToPath(new URL(`../web/assets/audio/sfx/era-${name}.ogg`,import.meta.url));
  const r=spawnSync('ffmpeg',['-v','error','-y','-f','f32le','-ar',String(rate),'-ac','2','-i','pipe:0','-c:a','libvorbis','-q:a','6',out],{input:Buffer.from(pcm.buffer)});
  if(r.status!==0)throw Error(r.stderr?.toString()||'Install FFmpeg first');
  const bytes=readFileSync(out),category='era-'+name,file='sfx/'+category+'.ogg';
  catalogue.records=catalogue.records.filter(x=>x.file!==file);
  catalogue.records.push({kind:'sfx',category,file,original:'scripts/build-era-sounds.mjs',
    sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length});

}

render('stars',3.65,(add,bell,rand)=>{
  for(const [at,hz,pan] of [[0,293.665,-.55],[.13,369.994,.55],[.26,440,0]]){
    bell(at,hz,.36,.61,pan,.024);
    bell(at+.045,hz/2,.32,.76,-pan,.11);
    bell(at+.08,hz*2,.16,.49,pan);
  }
  for(const [i,hz] of [587.33,880,1108.73,1479.98,1760,2217.46,2637,3520].entries())
    bell(1.04+.074*i,hz,.14-i*.012,.45,Math.sin(i*1.4)*.8);
  for(let i=0;i<18;i++)bell(1.54+rand()*1.17,[880,1108.73,1479.98,1760,2217.46][i%5],.017+rand()*.022,.3,.9-rand()*1.8);
  for(const f of [146.832,220,293.665,440.4])bell(1.46,f,.22,.57,.32*Math.sin(f),.18);
});
render('gears',2.86,(add,bell,rand)=>{
  // Invert the train's cubic ease-out to place impacts at equal travel intervals.
  function click(at,accent,pan){
    let last=0;
    add(at,.069,pan,t=>{
      const x=2*rand()-1,h=x-last;last=x;
      return accent*(.38*h*Math.exp(-t*484)+.5*sin(1950*t*tau)*Math.exp(-t*224)+
        .3*sin(745*t*tau)*Math.exp(-t*121)+.64*sin(212*t*tau)*Math.exp(-t*84));
    });
    bell(at,3280+rand()*95,.094*accent,.029,pan,.0003);
  }
  click(0,.98,0);
  for(let i=1;i<=38;i++)click(2.25*(1-Math.cbrt(1-i/39)),.32+rand()*.14+(i%5===0 ? .28 : 0),i%2 ? .24 : -.24);
  add(0,2.25,0,t=>{
    const v=1-t/2.25,phase=tau*(54*t+123*(1-v**3));
    return .13*(sin(phase)+.37*sin(2.004*phase)+.22*sin(phase*4.01))*v**.6;
  });
  click(1.84,.74,-.12);click(2.08,.45,.12);click(2.25,1,0);
  bell(2.25,1318.51,.24,.16,0,.001);bell(2.25,329.63,.46,.08,0,.003);
});
writeFileSync(index,JSON.stringify(catalogue,null,2)+'\n');
