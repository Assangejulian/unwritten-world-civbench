// Retarget CMU 35_01, frames 131–262 (120 Hz), to the field skeleton.
// Supply the local ASCII motion capture file as the only argument.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
const bytes=readFileSync(process.argv[2]);
if(createHash('sha256').update(bytes).digest('hex')!=='0743f4ea48e7e199cd56b2810b5ce81f8ede08d32ff79aa4e363c44cc4fe33aa')throw Error('Unexpected take');
const rows=bytes.toString('ascii').split(/\r?\n/);
const tracks=['lfemur','ltibia','lfoot','rfemur','rtibia','rfoot','lhumerus','rhumerus','root'].map(key=>
  rows.filter(row=>row.startsWith(key+' ')).map(row=>Number(row.split(/\s+/)[key==='root'?2:1])));
const loop=Array.from({length:33},(_,i)=>tracks.map((t,j)=>{
  const k=130+i*4,n=(t[k-1]+2*t[k]+t[k+1])/4;
  const a=j===8?(n-17.83)*.48:(n+[6,-14,8,6,-14,8,32,30][j])*Math.PI/180;
  return +a.toFixed(4);
}));
writeFileSync(new URL('../../../web/field-stride.js',import.meta.url),
  '// Derived from CMU Graphics Lab Motion Capture Database, 35_01. See art-source/map-3d/companies/README.md.\n'+
  'const gait=[\n'+loop.map(row=>'  '+JSON.stringify(row)).join(',\n')+'\n];\n'+
  'export function gaitAt(phase,k){\n  const u=(phase-Math.floor(phase))*gait.length,i=Math.floor(u),t=u-i;\n  return gait[i][k]*(1-t)+gait[(i+1)%gait.length][k]*t;\n}\n');
