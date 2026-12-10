export const PREPARED_UNIT_ATLAS_DIR='assets/prepared-unit-atlases';

export function preparedEntry(manifest,type,n){
  const entry=manifest?.units&&Object.hasOwn(manifest.units,type)?manifest.units[type]:null;
  if(manifest?.version!==1||manifest.resolution!==n||manifest.columns!==4||
     !/^[a-z0-9_]+$/.test(type)||!entry||entry.file!==type+'.png'||
     typeof entry.death!=='boolean'||!entry.frames||
     !Array.from({length:20},(_,i)=>entry.frames['L'+i]).every(Boolean)||
     entry.width!==4*n||entry.height!==(entry.death?7:5)*n||
     (entry.death&&!Array.from({length:8},(_,i)=>entry.frames['D'+i]).every(Boolean)))
    throw Error('Invalid prepared unit manifest for '+type);
  const cells=new Set();
  for(const [key,{cell,meta}={}] of Object.entries(entry.frames)){
    const match=/^([LD])(0|[1-9][0-9]*)$/.exec(key),number=match?+match[2]:-1;
    if(!match||number>(match[1]==='D'?7:19)||match[1]==='D'&&!entry.death||
       !Number.isInteger(cell)||cell<0||cell>=entry.height/n*4||cells.has(cell)||
       !meta||meta.painted!==true||meta.resolution!==n||meta.paintedIndex!==number||
       !(meta.baseSign===1||meta.baseSign===-1)||!Number.isFinite(meta.size)||
       !Number.isFinite(meta.displaySize)||!Number.isFinite(meta.topRatio)||meta.baseline!==.88)
      throw Error('Invalid prepared frame '+type+':'+key);
    cells.add(cell);
  }
  return entry;
}
