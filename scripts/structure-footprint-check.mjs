import assert from 'node:assert/strict';
import {
  aqueductWidth, cityAttachmentSlots, cityCoreWidth, cityWallWidth,
  facilityFootprintWidth, fortificationWidth, miniatureWidth, paintedStructureSize, structureDensity
} from '../web/structure-layout.js';

const index=new Map(), tile={id:0,q:4,r:7,cityId:0};
assert.equal(structureDensity(index,tile),0);
index.set('5,7',{id:1,district:{kind:'wonder',item:'colosseum'}});
assert.equal(structureDensity(index,tile),1,'a side-by-side wonder gets moderate clearance');
index.set('4,8',{id:2,district:{item:'ikanda'},hidden:true});
assert.equal(structureDensity(index,tile),1,'undiscovered structures cannot change layout');
index.set('4,8',{id:2,district:{item:'ikanda'},visible:false});
assert.equal(structureDensity(index,tile),2,'known neighboring scenery still has a footprint under fog');
index.set('4,8',{id:2,construction:{kind:'wonder',item:'colosseum'}});
assert.equal(structureDensity(index,tile),2,'wonder construction leaves clearance before becoming complete');
index.set('4,8',{id:2,construction:{kind:'district',item:'campus'}});
assert.equal(structureDensity(index,tile),2,'scaffolds reserve space even on a district site');
index.get('4,8').visible=false;
assert.equal(structureDensity(index,tile),1,'a worksite outside current vision cannot affect its neighbours');
assert.equal(structureDensity(new Map([['5,7',{id:3,cityId:0}]]),tile),2,'city ID zero counts as a city on a side-by-side tile');
assert.equal(structureDensity(new Map([['5,7',{...tile}]]),tile),0,'wrapped copies of the same hex do not create phantom neighbors');
assert.equal(structureDensity(new Map([['5,7',{id:3,improvement:'farm'}]]),tile),0,'flat field textures do not make a settlement crowded');

const colosseum=paintedStructureSize('wonder','colosseum',2),ikanda=paintedStructureSize('district','ikanda',2);
assert(colosseum.width<paintedStructureSize('wonder','colosseum',0).width);
assert(ikanda.width<paintedStructureSize('district','ikanda',0).width);
assert(ikanda.width<colosseum.width&&ikanda.height<colosseum.height,'a district reads smaller than a landmark');
assert.equal(ikanda.groundOffset,colosseum.groundOffset,'projected anchor remains attached to the correct hex');
assert(ikanda.height<35*1.5*.6,'front-row Ikanda fits inside the flat row spacing');
assert(cityWallWidth(2)<cityWallWidth(0)&&cityCoreWidth(true,2)<cityWallWidth(2),'the wall ring and city core have separate matched scales');
assert(cityCoreWidth(false,2)<cityCoreWidth(false,0));
for(const key of ['broadcast','stadium','spaceport','lab']){
  const widths=[0,1,2].map(d=>miniatureWidth(key,facilityFootprintWidth(key,39,d),d));
  assert(widths[0]>widths[1]&&widths[1]>widths[2],`${key}: leave room beside neighbors`);
}
for(const d of [0,1,2]){
  const walled=miniatureWidth('city-modern',cityCoreWidth(true,d),d);
  assert(walled<cityWallWidth(d)&&walled<miniatureWidth('city-modern',cityCoreWidth(false,d),d));
  const port=facilityFootprintWidth('harbor',39,d);
  assert.equal(miniatureWidth('harbor',port,d),port);
}
assert(fortificationWidth(2)<fortificationWidth(0));
assert(aqueductWidth(2)<aqueductWidth(0));
for(const frame of ['mine','quarry','well'])assert(facilityFootprintWidth(frame,39,2)<facilityFootprintWidth(frame,39,0));
for(const walled of [false,true]){
  assert.deepEqual(cityAttachmentSlots(0,walled),[]);
  for(const count of [1,2,3,6,25]){
    const slots=cityAttachmentSlots(count,walled);
    assert.equal(slots.length,count);
    assert(Math.abs(slots[0].offsetX+slots.at(-1).offsetX)<1e-8);
    for(const [i,s] of slots.entries()){
      assert(s.width>0&&s.height>0&&Math.abs(s.offsetX)+s.width/2<=23);
      if(i)assert(slots[i-1].offsetX+slots[i-1].width/2<s.offsetX-s.width/2,'city attachment footprints never stack');
    }
  }
}
console.log('PASS structure footprints: dense city, adjacent landmarks, mines, hidden tiles, and nonoverlapping city attachments');
