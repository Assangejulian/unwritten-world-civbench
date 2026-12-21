// Rebuild with Node, FFmpeg and --fetch for a fresh sample cache.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const index=new URL('../web/assets/audio/manifest.json',import.meta.url);
const catalogue=JSON.parse(readFileSync(index,'utf8'));
const rate=44100,tau=2*Math.PI,sin=Math.sin;
function render(name,duration,score){
  if(process.argv.includes('--deal-only')&&name!=='deal')return;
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
  // Cross-channel early reflections for the concert hall and the metal casing.
  for(const [gap,gain] of (name==='stars'?[[.073,.21],[.139,.18],[.207,.14],[.257,.12]]:[[.017,.14],[.049,.08]])){
    const off=2*Math.round(rate*gap);
    for(let i=off;i<pcm.length;i++)pcm[i]+=gain*pcm[(i-off)^1];
  }
  // Six diffuse, incommensurate hall reflections with low-pass feedback.
  if(name==='stars'){
    const dry=pcm.slice();
    for(const gap of [.047,.071,.093,.116,.137,.173]){
      const delay=2*Math.round(gap*rate),line=new Float32Array(delay);
      const feedback=10**(-3*gap/1.96);
      for(let i=0;i<pcm.length;i++){
        const tap=i%delay;
        const y=.67*line[tap]+.33*line[(tap+2)%delay];
        line[tap]=dry[i^1]+y*feedback;
        pcm[i]+=.113*y;
      }
    }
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

// VSCO 2 CE, CC0. Cache only the eleven notes used by this score outside the release.
const sampleRoot=fileURLToPath(new URL('../output/era-chronicle/score/',import.meta.url));
const revision='440300901dfe9275fd84e0b7763af1f8443ae62e';
const parts={
  "horn": "Brass/F Horn/sus/MOHorn_sus_D2_v3_1.wav",
  "bright": "Brass/F Horn/sus/MOHorn_sus_A2_v3_1.wav",
  "cello": "Strings/Cello Section/susvib/susvib_D2_v3_1.wav",
  "bass": "Strings/Cello Section/susvib/susvib_C1_v3_1.wav",
  "viola": "Strings/Viola Section/susvib/ViolaEns_susvib_D3_v2_1.wav",
  "violin": "Strings/Violin Section/susVib/VlnEns_susVib_A3_v2.wav",
  "high": "Strings/Violin Section/susVib/VlnEns_susVib_E4_v2.wav",
  "harp": "Strings/Harp/KSHarp_D4_mf.wav",
  "chime": "Strings/Harp/KSHarp_C5_mf.wav",
  "timpani": "Percussion/Timpani/Timpani2_Hit_v3_rr1_Sum.wav",
  "crash": "VSCO 1 Percussion/varMetal/Cymbals/susp/susp_hit_softmall_f.wav"
};
const roots={horn:50,bright:57,cello:50,bass:36,viola:62,violin:69,high:76,harp:62,chime:72,timpani:35,crash:60};
function instrument(name){
  const local=sampleRoot+name+'.wav';
  if(!existsSync(local)){
    if(!process.argv.includes('--fetch'))throw Error('Missing '+local+'. Use --fetch to download the CC0 samples.');
    mkdirSync(sampleRoot,{recursive:true});
    const url='https://raw.githubusercontent.com/sgossner/VSCO-2-CE/'+revision+'/'+parts[name].split('/').map(encodeURIComponent).join('/');
    const r=spawnSync('curl',['--fail','--location','--retry','2','--max-time','90','-o',local,url],{stdio:'inherit'});
    if(r.status!==0)throw Error('Cannot download '+name);
  }
  const r=spawnSync('ffmpeg',['-v','error','-i',local,'-ac','1','-ar',String(rate),'-f','f32le','pipe:1'],{maxBuffer:5e6});
  if(r.status!==0)throw Error('Cannot decode '+name);
  const a=new Float32Array(r.stdout.buffer,r.stdout.byteOffset,r.stdout.length/4);
  const peak=a.reduce((p,x)=>Math.max(p,Math.abs(x)),0);
  for(let i=0;i<a.length;i++)a[i]/=peak;
  return a;
}
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
render('stars',5.85,(add,bell,rand)=>{
  const samples=Object.fromEntries(Object.keys(parts).map(name=>[name,instrument(name)]));
  function note(part,key,at,duration,level,pan,attack=.02,release=.38){
    const sample=samples[part],step=rate*2**((key-roots[part])/12);
    const length=Math.min(duration,(sample.length-2)/step);
    add(at,length,pan,t=>{
      const u=t*step,i=Math.floor(u);
      const y=sample[i]+(sample[i+1]-sample[i])*(u-i);
      return level*y*smooth(t/attack)*smooth((length-t)/release);
    });
  }
  // D pedal, Gmaj9, suspended dominant, open D add9. The first three harp
  // attacks follow the reliefs. The horn response enters with the orbit.
  for(const [i,key] of [62,69,74].entries()){
    const pan=[-.68,.69,0][i];
    note(i?'chime':'harp',key,i*.13,1.9,.46,pan,.002);
    bell(i*.13,440*2**((key-69)/12),.085,.49,-pan,.006);
  }
  note('cello',50,0,1.88,.39,.34,.22);
  note('viola',57,0,1.8,.34,.04,.42);
  note('violin',66,.24,1.52,.27,-.56,.35);
  note('high',76,.44,1.3,.19,-.83,.36);
  for(const [i,key] of [69,74,78,81,86,90].entries()){
    note('chime',key,1.02+i*.086,1.2,.22-i*.017,Math.sin(i*1.7)*.71,.001);
    bell(1.04+i*.086,440*2**((key-69)/12),.05,.28,Math.cos(i)*.8);
  }
  const sections=['bass','cello','horn','bright','viola','violin','high'];
  const pan=[.38,.56,-.22,.15,.08,-.49,-.79];
  const level=[.42,.42,.34,.48,.34,.35,.22];
  function chord(at,length,pitches,gain){
    sections.forEach((part,i)=>{
      const sweep=at>3&&i>3;
      note(part,pitches[i],at+rand()*.024,length+(i%3)*.06,level[i]*gain,pan[i],sweep ? .25 : .068,length>2?1.29:.23);
    });
  }
  chord(1.43,1.02,[38,50,55,59,66,69,79],.78);
  chord(2.24,1.01,[33,52,52,62,67,71,81],.84);
  note('bright',61,2.73,.57,.37,.24,.04,.18);
  chord(3.07,2.45,[38,50,50,57,66,76,78],1.04);
  note('high',81,3.13,2.06,.23,.58,.14,1.12);
  note('harp',62,3.11,2.3,.43,-.63,.001);
  note('chime',74,3.18,2.3,.38,.62,.001);
  note('timpani',38,1.53,1.62,.32,.07,.001);
  note('timpani',33,2.79,.53,.21,-.07,.001,.17);
  note('timpani',38,3.12,2.31,.56,.04,.002);
  note('crash',60,3.095,2.54,.18,-.31,.003,1.24);
  for(let i=0;i<26;i++)bell(1.54+rand()*2.67,[880,1108.73,1479.98,1760,2217.46][i%5],.009+rand()*.017,.36,rand()*1.8-.9);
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
  // A low flywheel and rolling contact sit beneath the faster escapement.
  // The twelve low knocks follow the divisions of the numeral ring.
  function seat(at,v){
    let rumble=0;
    add(at,.59,0,t=>{
      rumble=.78*rumble+.22*(rand()*2-1);
      return v*(1-Math.exp(-t*740))*(.68*sin(tau*(69*t+.58*(1-Math.exp(-46*t))))*Math.exp(-t*11)
        +.42*sin(tau*135*t)*Math.exp(-t*17)+.63*rumble*Math.exp(-t*26));
    });
    bell(at,348.4,.14*v,.10,-.22,.002);
  }
  let lo=0,mid=0;
  add(0,2.25,0,t=>{
    const v=1-t/2.25,travel=1-v**3;
    const x=rand()*2-1;
    lo+=.018*(x-lo);mid+=.097*(x-mid);
    const bearing=tau*(42*t+37*travel);
    const roll=.78+.14*sin(tau*12*travel)+.08*sin(tau*83*travel);
    return smooth(t/.042)*smooth(v/.1)*roll*(.27*sin(bearing)+.11*sin(1.99*bearing)+2.1*lo+.51*(mid-lo)+.04*sin(bearing*5.07));
  });
  seat(0,.93);
  for(let i=1;i<12;i++){
    const at=2.25*(1-Math.cbrt(1-i/12));
    seat(at,i%3===0 ? .99 : .56);
    click(at+.014,.75,i%2 ? .35 : -.35);
    bell(at,514+i,.11,.035,0,.003);
  }
  seat(2.25,1.36);
  click(0,.98,0);
  for(let i=1;i<=38;i++)click(2.25*(1-Math.cbrt(1-i/39)),.48+rand()*.19+(i%5===0 ? .28 : 0),i%2 ? .24 : -.24);
  add(0,2.25,0,t=>{
    const v=1-t/2.25,phase=tau*(54*t+123*(1-v**3));
    return .075*(sin(phase)+.37*sin(2.004*phase)+.22*sin(phase*4.01))*v**.6;
  });
  seat(1.84,.62);seat(2.08,.41);
  click(1.84,.74,-.12);click(2.08,.45,.12);click(2.25,1,0);click(2.29,.58,.23);
  bell(2.25,1318.51,.24,.16,0,.001);bell(2.25,329.63,.46,.08,0,.003);
});
// One voice for the whole hand. Follow the 110 ms stagger and the
// 72% settling point of each 620 ms slide in era-clock.css.
render('deal',1.22,(add,bell,rand)=>{
  for(let i=0;i<4;i++){
    const at=i*.11,pan=(i-1.5)*.43,land=at+.62*.72;
    let soft=0,rough=0,friction=0;
    const body=184+rand()*45;
    add(at,.36,.46+pan*.32,t=>{
      const x=rand()*2-1;
      soft+=.041*(x-soft);rough+=.48*(x-rough);
      const edge=(rough-soft)*(.55+.45*sin(tau*t*(37+23*t)));
      const snap=Math.exp(-t*59);
      return smooth(t/.007)*(.63*edge*snap+.27*soft*sin(Math.PI*t/.36)**2+
        .24*sin(tau*t*(body-140*t))*Math.exp(-t*30));
    });
    add(at+.075,.388,pan,t=>{
      friction+=.18*(rand()*2-1-friction);
      return .32*friction*sin(Math.PI*t/.388)**2;
    });
    add(land,.135,pan,t=>{
      const tap=.39*sin(tau*(body*.73*t+.23*(1-Math.exp(-100*t))))+.2*sin(tau*body*1.79*t);
      return smooth(t/.0015)*(tap*Math.exp(-t*39)+.43*(rand()*2-1)*Math.exp(-t*126));
    });
    bell(land+.004,[880,1108.73,1318.51,1760][i],.075,i===3 ? .108 : .059,pan,.004);
  }
});
writeFileSync(index,JSON.stringify(catalogue,null,2)+'\n');
