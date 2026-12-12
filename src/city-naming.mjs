// First use each leader's existing roster, then extend it with regional names.
// They are a game naming palette, not a claim about exact historical borders.
import {historicalNation} from './nations.mjs';

const additions={
 qin:'栎阳 雍城 频阳 蓝田 陈仓 杜城 泾阳 郑县 临洮 狄道 榆中 云中 代郡 阳周 商於 高陵',
 'han-wudi':'荥阳 河内 南阳 临菑 江都 广陵 番禺 合浦 酒泉 张掖 姑臧 居延 轮台 姑墨 河东 上谷',
 taizong:'同州 华州 蒲州 襄阳 江陵 润州 苏州 杭州 越州 明州 泉州 幽州 秦州 凉州 龟兹 沙州',
 'wu-zetian':'许州 汴州 宋州 陈州 滑州 魏州 濮州 郓州 兖州 青州 沧州 德州 相州 邢州 徐州',
 sejong:'水原 海州 安州 宁边 昌原 大邱 晋州 罗州 光州 忠州 清州 原州 江陵 三陟 平泽 堤川',
 tokugawa:'奈良 姬路 冈山 广岛 福山 小仓 熊本 长崎 鹿儿岛 松江 松山 高松 高知 川越 水户 会津',
 alexander:'狄翁 皮德纳 赫拉克利亚 科林斯 斯塔吉拉 色萨洛尼基 塞斯托斯 塔尔苏斯 戈尔迪翁 米利都 以弗所 米西亚 哈利卡纳苏斯 佩尔格 蒂尔 叙拉古 尼萨',
 caesar:'普雷内斯特 提布尔 阿里米努姆 拉韦纳 博诺尼亚 维罗纳 布伦迪西乌姆 庞贝 赫库兰尼姆 贝内文图姆 利利贝乌姆 帕塔维乌姆 阿德里亚 佩鲁西亚 阿雷提乌姆 沃尔泰拉',
 augustus:'米迪奥拉努姆 奥古斯塔陶里诺鲁姆 奥古斯塔普雷托里亚 维罗纳 隆迪尼乌姆 埃博拉库姆 科隆 特里尔 埃梅里塔 塞古维亚 凯撒奥古斯塔 莱普提斯马格纳 迦太基 凯萨里亚 阿帕米亚 尼科波利斯',
 pericles:'布劳龙 索里科斯 拉夫里翁 阿卡奈 德凯利亚 科洛诺斯 佩亚尼亚 拉姆努斯 帕莱隆 埃及纳 卡律斯托斯 卡尔基斯 安德罗斯 凯阿岛 斯基罗斯 穆尼基亚',
 cyrus:'安善 设拉子 克尔曼 雅兹德 拉盖 哈马丹 阿尔贝拉 尼尼微 阿舒尔 乌尔 乌鲁克 锡帕尔 巴尔西帕 塔尔苏斯 索利 阿拉多斯',
 darius:'阿比多斯 马格尼西亚 米利都 以弗所 拉盖 安善 阿尔贝拉 阿尔塔克萨塔 萨莫斯 埃雷特里亚 马拉坎达 马尔吉亚纳 阿拉霍西亚 德兰吉亚纳 锡斯坦 阿里亚',
 cleopatra:'卡诺普斯 克利奥帕特里斯 塞本尼托斯 塔尼斯 塞易斯 布巴斯提斯 阿斯尤特 丹德拉 埃德富 科姆翁布 基诺波利斯 阿尔西诺伊 贝雷尼基 米奥斯霍尔莫斯 帕莱托尼翁 费莱',
 hatshepsut:'卡纳克 卢克索 埃德富 康翁波 埃斯纳 赫尔蒙提斯 克普托斯 丹德拉 阿赫米姆 阿斯尤特 赫尔摩波利斯 阿瓦里斯 象岛 萨卡拉 达舒尔 马尔卡塔',
 ramesses:'阿瓦里斯 塔尼斯 布巴斯提斯 塞易斯 三角洲城 卡纳克 丹德拉 埃德富 埃斯纳 哈布城 象岛 费莱 贝特瓦利 格尔夫侯赛因 阿马拉西 赛姆纳',
 ashoka:'迦尸 迦毗罗卫 崇贤城 拘萨罗 瞻波 室罗伐悉底 王舍城 毗舍离 补那发檀那 三摩呾吒 桑奇 萨迦罗 摩偷罗 憍赏弥 吉梨那竭',
 chandragupta:'毗舍离 瞻波 拘尸那揭罗 波婆 那烂陀 萨迦罗 富楼沙富罗 布色羯逻伐底 乌达婆罗 汉遮那 瓦拉比 施罗伐悉底 摩偷罗 阿踰陀 佛陀伽耶 韦迪沙',
 saladin:'福斯塔特 杜姆亚特 曼苏拉 法尤姆 比勒拜斯 盖勒尤卜 古斯 艾斯尤特 希伯伦 纳布卢斯 阿斯卡隆 加沙 阿杰隆 卡拉克 埃德萨 迈亚法里琴',
 suleiman:'伊兹密尔 尼西亚 科尼亚 锡诺普 特拉布宗 安塔利亚 开塞利 代尼兹利 库塔希亚 马尼萨 普罗夫迪夫 索菲亚 斯科普里 塞萨洛尼基 萨拉热窝 埃尔祖鲁姆',
 genghis:'曲雕阿兰 阔阔淖尔 克鲁伦 肯特 塔塔尔河 蒙赫 斡难 札木合原 怯绿连 叶密立 别失八里 阿力麻里 蒙力克 额尔齐斯 伊犁 塔剌思',
 'mansa-musa':'瓦拉塔巴 亚内加 塞古 巴马科 桑卡拉尼 塔杜梅卡 桑 科利科罗 基塔 代马 巴富拉贝 肯涅巴 甘比亚湾 博古尼 贡杜鲁 班迪亚加拉',
 shaka:'诺班巴 曼济尼 诺贝巴纳 姆布拉拉 恩克劳尼 恩坎德拉 恩农戈查 乌姆通齐尼 恩杜隆多 科西湾 乌姆拉图泽 姆图巴图巴 马赫拉巴蒂尼 恩科贝尼 哈拉比萨',
 elizabeth:'温彻斯特 温莎 牛津 剑桥 诺丁汉 莱斯特 德比 埃克塞特 格洛斯特 伍斯特 赫里福德 切斯特 利奇菲尔德 达勒姆 纽卡斯尔 兰开斯特',
 peter:'普斯科夫 特维尔 雅罗斯拉夫尔 科斯特罗马 下诺夫哥罗德 弗拉基米尔 苏兹达尔 斯摩棱斯克 图拉 卡卢加 梁赞 阿斯特拉罕 萨拉托夫 辛比尔斯克 托博尔斯克 涅尔琴斯克',
 pachacuti:'卡哈马卡 瓦努科潘帕 托梅班巴 塔拉马 科利亚奥 查基图 卡纳斯 拉马伊 卡尔卡 伊斯库昌卡 帕里亚 帕查卡马克 怀塔拉 维尔卡斯 瓦卡瓦卡 奥孔加特'
};
const capitalAlternates={
 'han-wudi':['长陵','栎阳'],taizong:['大兴','洛阳'], 'wu-zetian':['神都','长安'],
 caesar:['卡皮托利','帕拉蒂尼'],augustus:['奥古斯塔城','帕拉蒂尼'],
 ashoka:['波吒厘','拘苏摩补罗'],chandragupta:['巴塔利补特罗','王舍城']
};
const palettes={
 china:['青 砚 云 平 安 永 怀 宁 澄 广 崇 清 嘉 新 康 敦 望 玉 承 绍','川 泽 安 原 陵 宁 关 邑 台 浦 阁 州 阳 谷 郡 城 渡 镇'],
 korea:['清 松 云 宁 延 世 旌 仁 安 瑞 温 平 海 德 义 明 泰 广','原 城 州 川 山 浦 关 城浦 江 台 里 坪 谷 峰 府 津'],
 japan:['桐 樱 松 雾 月 浅 高 长 青 朝 东 星 霞 川 羽 岩 津 一 小','泽 川 原 城 浦 町 丘 阪 岸 宫 森 崎 桥 野 峰 谷 津 滨'],
 classical:['阿尔 卡利 埃里 尼科 克利 提洛 欧洛 安菲 卢基 安托 多拉 菲拉 马里 佩特 莱奥 索尔 凯里 赫尔','波利斯 佩拉 迪亚 萨里 诺波利 亚诺 拉尼亚 昂托 帕拉 利亚 卡拉 奥尼亚 图斯 塔诺 克里亚'],
 persia:['帕尔 达拉 拉盖 法尔 阿兹 巴赫 巴拉 哈扎 萨尔 卡尔 霍拉 希拉 设尔 纳希 塔巴 萨姆 梅赫','巴德 甘 达什 斯坦 鲁德 兰 塔尔 罕 赫扎 迪兹 萨尔 拉兹 波尔'],
 egypt:['阿布 佩尔 贝尼 纳迦 卡夫尔 科姆 哈特 埃尔 塞特 伊普 奈赫 麦迪 埃兹 塔尼 梅勒 西布','阿蒙 荷鲁斯 拉姆赫 塞贝克 达赫 萨拉 卡普 塔赫 美杜 特比 涅弗 纳姆 埃努 赫努'],
 india:['苏伐 迦罗 毗罗 婆耆 阿摩 摩诃 优波 毗舍 波罗 阇耶 阿难 诃利 梵摩 跋陀 那伽 法轮','补罗 跋陀 罗伐 那伽 伐底 瓦提 迦罗 伽耶 牟尼 尼沙 提罗 索迦'],
 arabia:['贝特 达尔 法尔 艾因 吉斯尔 杰贝勒 乌姆 马尔季 瓦迪 拉斯 巴卜 代尔 卡法 塔勒 比尔','努尔 萨拉姆 卡马尔 拉哈卜 沙姆 哈迪德 法特赫 杰迪德 扎希拉 阿克达尔 萨希勒 尼尔 扎哈卜'],
 ottoman:['阿克 卡拉 埃斯基 耶尼 阿尔滕 居米什 格克 居泽尔 阿拉 索乌克 塔什 耶希尔 帕夏 德米尔','希萨尔 科伊 卡莱 德雷 达格 巴扎尔 萨赖 帕纳尔 奥瓦 科普吕 泰佩 利曼 杜兹'],
 steppe:['查干 呼和 乌兰 哈拉 巴彦 阿尔 查苏 鄂尔 洪戈 呼伦 阿拉 博罗 温都 巴图 诺彦','浩特 塔拉 乌苏 戈勒 山口 敖包 哈达 德勒 鄂博 诺尔 乌拉 奥托克'],
 mali:['马纳 法拉 坎卡 巴拉 达巴 科尼 南塔 萨纳 松戈 索马 马拉 金巴 卡伊 波拉 桑加','杜 拉 巴 达 库 科 纳 拉纳 玛纳 坦加 多罗 辛杜 邦多 坎达'],
 zulu:['夸 乌姆 恩科 埃马 埃恩 恩德 恩图 伊西 昂古 乌 恩塔 埃希 乌图 恩坎','伦杜 鲁莱 贡德 兰加 塔巴 夸拉 斯瓦齐 恩戈马 拉巴 恩贾拉 杜姆贝 姆巴蒂 祖拉 昂贝'],
 england:['林德 艾什 奥克 肯特 诺斯 西布 伊斯特 麦尔 雷文 威克 布莱克 格林 亚尔 费恩 洛克 福克斯','伍德 菲尔德 哈文 布里奇 伯里 福德 丘奇 克利夫 贝克 谷 维克 道恩 托恩 韦尔'],
 russia:['白石 红松 索斯诺 格里戈 维谢洛 兹拉托 斯涅日 沃尔日 内瓦 普里莫 库兹 涅日 列斯 鲁多 圣安','斯克 沃 古罗德 格勒 波尔 雅尔 格拉德 卡缅 斯拉夫 卡 沃洛 维诺'],
 andes:['苏马克 图帕克 卡帕克 丘基 昆图 孔多尔 基利亚 因蒂 雅库 图斯科 安塔 卡马伊 萨查 哈通','坦博 潘帕 马尔卡 瓦西 普卡 尤克 马尤 库丘 潘塔 卡纳 库尔卡 卡亚 阿普'],
 fantasy:['银杉 岚汀 青枫 暮雪 岩灯 芦苇 夕露 金棠 霜松 晓鹭 薄雾 照影 琥珀 河岚 雁影 星澜 雪杉 余晖','港 城 湾 溪 渡 岬 原 谷 镇 台 苑 陵 关 岸 河 甸 泽 林']
};

const parse=([heads,tails])=>[heads.split(' '),tails.split(' ')];
const words=Object.fromEntries(Object.entries(palettes).map(([key,pair])=>[key,parse(pair)]));
const indexOfCount=n=>Number.isSafeInteger(n)&&n>=0&&n<10_000_000?n:0;
const capitalName=(p,nation,fallback)=>p.capitalName||nation?.capital||fallback.capital;

// Stable words, no RNG, ordinal suffixes or map changes. Additional middle
// syllables give a deterministic, extensible pool for extraordinarily long games.
function regionalName(culture,index){
  const [heads,tails]=words[culture]||words.fantasy,head=heads[index%heads.length];
  let tier=Math.floor(index/heads.length/tails.length),middle='';
  const tail=tails[(index%heads.length+Math.floor(index/heads.length))%tails.length];
  while(tier>0){
    tier--;
    middle+=tails[tier%tails.length];
    tier=Math.floor(tier/tails.length);
  }
  return head+middle+tail;
}
export function nameNewCity(world,player,fallback){
  const nation=historicalNation(player),preferred=capitalName(player,nation,fallback);
  const taken=new Set([...world.cities.map(c=>c.name),...(world.cityStates?.states||[]).map(s=>s.name)]);
  const reserved=new Set(world.players.filter(p=>p.id!==player.id&&p.alive&&p.originalCapital==null&&p.capital==null)
    .map(p=>p.capitalName||historicalNation(p)?.capital||p.capital).filter(Boolean));
  const hasRoyalSeat=player.originalCapital!=null||player.capital!=null;
  if(!hasRoyalSeat&&indexOfCount(player.citySequence)===0){
    const alternate=capitalAlternates[player.leaderKey]||[];
    const mayUsePreferred=!taken.has(preferred);
    const capital=mayUsePreferred?preferred:alternate.find(n=>!taken.has(n)&&!reserved.has(n));
    if(capital){
      if(capital!==preferred)player.foundingCapitalName=capital;
      return capital;
    }
  }
  const list=[...new Set([...(nation?.cityNames||fallback.cityNames),...(additions[player.leaderKey]||'').split(' ').filter(Boolean)])];
  let cursor=Math.max(indexOfCount(player.cityNameCursor),indexOfCount(player.citySequence)-1,0);
  const curated=new Set(list);
  for(;;cursor++){
    const candidate=list[cursor]||regionalName(nation?.culture||'fantasy',cursor-list.length);
    if(taken.has(candidate)||reserved.has(candidate)||candidate===preferred||candidate===player.foundingCapitalName||
      cursor>=list.length&&curated.has(candidate))continue;
    player.cityNameCursor=cursor+1;
    return candidate;
  }
}
