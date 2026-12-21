import {medals,unlocks} from './research-atlas.js';

// Key by authored ID so sorting or extending the rules cannot swap the artwork.
function sheet({keys,cols,rows},file){
  return new Map(keys.map((id,i)=>{
    const x=100*(i%cols)/(cols-1),y=100*Math.floor(i/cols)/(rows-1);
    return [id,`url(/assets/ui/research/${file}.webp) ${x.toFixed(5)}% ${y.toFixed(5)}% / ${cols*100}% ${rows*100}%`];
  }));
}
const main=sheet(medals,'medals'),mini=sheet(unlocks,'unlocks');
// A transparent background on load failure keeps the original engraving visible.
function painting(tile,engraving){
  return tile?`<span class="r-art" aria-hidden="true" style="--r-tile:${tile}">${engraving}</span>`:engraving;
}
export const researchArt=(key,engraving)=>painting(main.get(key),engraving);

// Policies keep their class-colored rim and borrow the closest existing miniature.
const subjects={
  gov:{
    republic:'state',oligarchy:'militarytradition',autocracy:'empire',merchant:'trade',democracy:'suffrage',
    communism:'classstruggle',fascism:'totalitarian',monarchy:'monarchy',theocracy:'theology',
    digital:'nearfuture',synthetic:'posthuman',technocracy:'algorithmic'
  },
  project:{
    carbonrecapture:'environmentalism',colony:'rocketry',exoplanet:'futuretech',atomicbomb:'nuclearfission',manhattan:'engineering',ivy:'fusion',hydrogenbomb:'fusion',
    satellite:'satellites',moon:'astrology',ground_laser:'lasers',mars_colony:'smartcity',orbital_laser:'guidance'
  },
  policy:{
    discipline:'militarytactics',urban:'urbanization',godking:'divine',agoge:'militarytradition',
    agriculture:'irrigation',craftsmen:'craftsmanship',caravans:'trade',embassies:'diplomacy',
    revelation:'mysticism',landSurveyors:'mathematics',colonization:'colonialism',conscription:'mobilization',
    natural:'astronomy',diplomaticleague:'diplomacy',inspiration:'idleCulture',tithe:'currency',
    serfdom:'workforce',specialists:'scientifictheory',charismatic:'humanism',meritocracy:'civilservice',
    triangular:'globalization',heritage:'pottery',culturalexchange:'drama',patronage:'opera',
    grandarmy:'mobilization',levee:'training',propaganda:'media',capitalism:'banking',rationalism:'enlightenment',
    broadcasts:'radio',internationaltrade:'globalization',collectiveaction:'classstruggle',maneuver:'horseback',
    bastions:'castles',limes:'defensive',publicresearch:'scientifictheory',standingarmy:'militaryscience',
    privateering:'sailing',apprentices:'apprenticeship',chivalry:'stirrups',mediation:'parliament',
    publiceducation:'education',thinktank:'neurotech',colonialoffice:'colonialism',publicworks:'engineering',
    logistics:'steam',welfare:'ubi',fiveyearplan:'industrial',collectivization:'workforce',totalwar:'combinedarms',
    deterrence:'nuclearfission',nonaligned:'diplomacy',specialforces:'rapiddeployment',cyberbrigade:'cybersecurity',
    ecommerce:'internet',activedefense:'composites',datasovereignty:'digitalsovereignty',gigeconomy:'socialmedia',
    softpower:'idleCulture',carbontax:'refining',greendiplomacy:'climateaccord',dronedoctrine:'advflight',
    automation:'robotics',alignment:'ai',ubibasic:'ubi',transhumanism:'posthuman'
  }
};
const bonusSubjects=[
  [/收获/,'workforce'],[/清理|砍伐/,'bronze'],[/贸易|商路/,'trade'],[/深海|登船|远航|海军移动/,'sailing'],
  [/旅游/,'exploration'],[/住房/,'urbanization'],[/网络攻击|网络行动/,'cybersecurity'],[/算力/,'computers'],
  [/舆论/,'media'],[/使者|外交/,'diplomacy'],[/经验/,'training'],[/夹击/,'militarytactics'],
  [/移动力/,'wheel'],[/运输/,'steam'],[/伟人/,'humanism'],[/情报|间谍/,'attention'],
  [/宜居度/,'games'],[/总督/,'civilservice'],[/政体|政府|共和国|议会/,'parliament'],[/同盟|开放边界/,'diplomacy'],
  [/忠诚/,'nationalism'],[/尤里卡/,'idleScience'],[/射程/,'guidance'],[/单位升级/,'militaryscience'],[/排放/,'environmentalism']
];
const yields=[
  [/食物\s*[+＋]/,'food-corn.svg'],[/生产力?\s*[+＋]/,'orb-production.webp'],
  [/金币\s*[+＋]/,'ic-gold.webp'],[/信仰\s*[+＋]/,'orb-faith.webp'],
  [/科技\s*[+＋]/,'orb-research.webp'],[/文化\s*[+＋]/,'orb-culture.webp'],
  [/战斗力|防御力/,'orb-defense.webp'],[/食物。/,'food-corn.svg'],[/金币 −/,'ic-gold.webp'],
  [/\d 信仰/,'orb-faith.webp'],[/\d 科技/,'orb-research.webp'],[/\d 文化/,'orb-culture.webp']
];
export function effectArtKey(u){
  if(u.k!=='effect')return;
  return yields.find(([pattern])=>pattern.test(u.n))?.[1]||bonusSubjects.find(([pattern])=>pattern.test(u.n))?.[1];
}
export function unlockArt(u,engraving){
  if(u.id==='hydrogenbomb'||u.id==='atomicbomb')
    return painting('url(/assets/air-warfare/'+u.id+'-medal.webp'+') center / contain no-repeat',engraving);
  if(u.k==='effect'){
    const key=effectArtKey(u);
    if(key?.includes('.'))return `<img class="r-yield" alt="" src="/assets/ui/annals/${key}">`;
    return painting(main.get(key),engraving);
  }
  return painting(mini.get(u.k+'-'+u.id)||main.get(subjects[u.k]?.[u.id]),engraving);
}
