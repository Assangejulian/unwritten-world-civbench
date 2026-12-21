"""Print the review sheets from the captured local JPGs. No project files are uploaded."""
import json, os, re, sys
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pypdf import PdfReader

SRC=Path(__file__).resolve().parent
ROOT=SRC.parents[1]/'output/figures-r52'
DEST=ROOT
NAMES=json.loads(re.search(r'const names=(\{.*\});',(SRC/'late_boards.mjs').read_text('utf8'))[1])
TITLES={0:'试点',1:'近现代人物',2:'平民与轻装部队',3:'铠甲与长柄军团',4:'弓弩、火枪与武僧',5:'宗教与随军医师',6:'伟人'}
NOTES="""对照肩带与弹药包，查看枪托、手腕和颧骨下方的明暗。
检查面甲、护肩和斜向刀柄，留意战裙与腰甲之间的空间。
检查盾面金属边、木纹和盔缨，留意盾牌后方的前臂。
右侧是男摄影师的新模型。原画取自双人贴图，左上三视图为同组女记者。
检查手指与本脊的接触，留意外套领口与笔记本的距离。
留意衣领、抱持文件夹的手和太阳穴的灰发。
查看酒红色西服、卷发和吉他指板，留意左右肘的相对高度。
对比腰带工具、卷轴和裤脚，检查靴口。
帽檐下的面部、外套的下摆和网兜的留孔在远处是否仍清晰。
检查胡茬、袖口、医疗包与绿色叶徽的辨识度。
核对皮包肩带、步枪与胡须轮廓，留意握持和瞄准所需的空隙。
检查卷起的衣袖、胸前织带和瞄具，留意面部阴影。
检查枪托、双手和背包，留意毛发和衣领之间的缝隙。
对照镐柄握持、肩胸宽度和手臂受力。挥镐仍需动捕验证。
检查长发、棕须和行囊，留意跨步时衣料与绑腿的间距。
查看工具袋和毯卷，核对皮革、工装和扣具的质感差异。
留意披风、背包和绑腿在地图上的轮廓。
检查投索、手腕与短衣，留意转身时的索绳轨迹。
查看织物条纹与投索的关系，检查腰间饰带。
对照肌肉起伏、护腿绒边、长矛和盾牌后方的手。
核对深色卷发、胡须和手中的文书。
尖顶盔、颈部锁甲与胸甲的接缝，鸢尾花纹和剑尖朝向。
紫红冠盔与雷电盾。颈护已缩短，留意转头时与披风的距离。
核对顿项和面部的距离、深蓝内袍与分片甲裙，留意横刀的握持角度。
对照青铜冠盔和圆盾比例，检查裸露手臂、皮甲裙与护胫交界。
比较菱格亚麻、矛柄粗细和圆盾宽度，注意抬手后的前臂空间。
观察鼻护对眼睛的遮挡，核对垂直锁甲纹理、裤腿和绑腿。
对照宽沿锅盔和胸甲，留意长枪在地图缩放时的长度和辨识度。
核对莫里翁盔、红色马裤蓬松程度和火药瓶斜带。
检查绿色兜帽开口和折线，核对素木盾与皮革边框的厚度。
比较头冠高度、金鳞反光、柳条盾编纹和后背箭筒。
按本轮要求采用秦式黑盔。核对黑红甲裙、弩臂与弦线在握持处的位置。
留意白帽垂布、红袍金边、火枪与灯笼裤之间的空间。
检查新保留的头顶曲面、斜披袈裟、宽袖与白色交叉绑腿。
查看帽羽、翻领和枪托位置，检查深灰马裤与长袜交界。
对照兜帽和背部褶皱，检查长弓弦线与空手姿态。
留意喉护与蓝色绗缝棉甲，检查脚镫和弩臂。
检查眼神与领巾金边，留意长须尾端压住的领口。
核对使徒白发、披风刺绣和太阳杖。注意手、书角和下颌的相对位置。
检查兜帽的前沿、肩部褶皱与香炉吊链。
核对橘黄头巾的交叉和体积、念珠、凉鞋和长须。
查看米白头巾顶端和须发轮廓，核对木杖与卷轴。
检查深色披肩、旧皮围裙下摆与皮医药箱的比例。
核对甲片、胸甲浮雕、露腿长度、铜护胫和卷轴。
留意交领与手腕内侧、发簪、飘带、毛笔和玉饰。
检查方领与披纱边、肩胸遮盖、调色板的朝向和裙摆落点。
检查琴颈、左掌和右前臂。抬臂拨弦仍需真实动作验证。
对照白头巾和芥黄外袍，核对圆规与卷曲图纸之间的距离。
检查红头巾、袖肘和腹部松量，留意账本和钱袋的比例。
检查白袍与深青外套的层次，以及星盘与卷册的可读性。
比较扁帽、白领袖和深色裤袜，留意卷轴、鞋口和衣摆。""".splitlines()
assert len(NOTES)==len(NAMES)==51
W,H=760,950
green='#132F31'
gold='#A96C2A'
ink='#173F40'
muted='#426366'
for name,file in [('Regular','msyh.ttc'),('Strong','msyhbd.ttc')]:
    pdfmetrics.registerFont(TTFont(name,str(Path(os.environ.get('WINDIR','C:/Windows'))/'Fonts'/file)))
light='--light' in sys.argv
path=DEST/('CivBench_R52_51'+('-light' if light else '')+'.pdf')
pdf=canvas.Canvas(str(path),pagesize=(W,H),pageCompression=1)
pdf.setTitle('CivBench R5.2 | 51 人形单位复核')
pdf.setAuthor('CivBench')
def box(x,y,w,h,col):
    pdf.setFillColor(HexColor(col));pdf.rect(x,H-y-h,w,h,fill=1,stroke=0)
def label(x,y,value,size=13,colour=ink,font='Regular',right=False):
    pdf.setFillColor(HexColor(colour));pdf.setFont(font,size)
    (pdf.drawRightString if right else pdf.drawString)(x,H-y,str(value))
def image(file,x,y,w,h):
    if light:file=DEST/'print-cache'/file.name
    pdf.drawImage(str(file),x,H-y-h,w,h,preserveAspectRatio=True,anchor='c')
def page(num,group,title):
    box(0,0,W,H,'#F6F4ED')
    box(0,0,W,88,green)
    label(30,27,'CIVBENCH     /     R5.2     +     '+group,12,'#D9BE8D','Strong')
    label(30,67,title,24,'#FFFFFF','Strong')
    label(729,66,f'{num:02d}    /    51',15,'#FFFFFF','Strong',True)
    box(30,900,700,1,'#ACC0B7')
    label(30,926,'静态试装   /   图鉴与地图均由游戏渲染器取景   /   动作待实录',11,muted)
    label(730,926,'返回目录',11,gold,'Strong',True)
    pdf.linkRect('Index','index',(655,12,736,44),relative=0,thickness=0)
def read(file):
    return json.loads(file.read_text('utf8'))
rows=[]
for n in range(7):
    root=ROOT/f'batch{n}' if n else ROOT
    r=read(root/('report.json' if n else 'pilots.json'))
    assert not r['failures']
    rows.extend((n,k,r['figures'][k]) for k in r['figures'])
assert list(NAMES)==[k for n,k,a in rows], [k for n,k,a in rows]
pdf.bookmarkPage('index')
pdf.addOutlineEntry('目录','index')
box(0,0,W,H,'#F6F4ED')
box(0,0,W,122,green)
label(36,34,'CIVBENCH     /     CHARACTER REVIEW     /     R5.2',13,'#E6CA9B','Strong')
label(35,80,'51 人形单位  ·  美术复核',32,'#FFFFFF','Strong')
label(723,80,'三视图、原画、R5.1 与 R5.2 同机位对照',14,'#F0EBDC','Regular',True)
for x,groups in [(36,[0,1,2]),(394,[3,4,5,6])]:
    y=158
    for n in groups:
        label(x,y,f'0{n}    '+TITLES[n],15,ink,'Strong')
        box(x,y+9,322,1,'#AAC1B5')
        y+=29
        for num,(batch,key,_) in enumerate(rows,1):
            if batch!=n:continue
            label(x,y,f'{num:02}',11,gold,'Strong')
            label(x+30,y,NAMES[key],12)
            label(x+322,y,key,9.1,muted,'Regular',True)
            pdf.linkRect(key,key,(x,H-y-4,x+325,H-y+12),relative=0,thickness=0)
            y+=19.5
        y+=17
box(36,723,322,132,'#E4E8DD')
label(53,752,'如何看这份图册',13,ink,'Strong')
label(53,782,'点击人名跳到对应页面，右下角可以返回目录。',11,muted)
label(53,804,'每页上方是版本对比，下方是新模型细节和参数。',11,muted)
label(53,826,'图鉴与地图分别使用高模和简模。',11,muted)
label(36,917,'模型为静态试装。动作采集完成后，还需检查行走和攻击时的穿插。',12,muted)
pdf.showPage()
for num,(n,key,meta) in enumerate(rows,1):
    root=ROOT/f'batch{n}' if n else ROOT
    g,f=meta['gallery'],meta['field']
    pdf.bookmarkPage(key)
    pdf.addOutlineEntry(NAMES[key],key)
    page(num,f'BATCH {n}     /     {TITLES[n]}',NAMES[key])
    label(730,26,key,12,'#F2D9B2','Regular',True)
    image(root/'compare'/f'{key}-three.jpg',30,104,700,307)
    y=427
    for j,(v,caption) in enumerate([('face','面部'),('grip','持握'),('legs','下摆与腿部'),('mapfield','实机地图')]):
        x=30+j*177
        label(x,y+12,caption,12,ink,'Strong')
        box(x,y+22,169,180,'#28403D')
        image(root/'review'/f'{key}-r52-{v}.jpg',x,y+22,169,180)
    y=650
    for j,(v,caption) in enumerate([('side','侧面'),('back','背面'),('field','地图简模')]):
        x=30+j*117
        label(x,y+11,caption,12,ink,'Strong')
        image(root/'review'/f'{key}-r52-{v}.jpg',x,y+20,110,144)
    x=400
    label(x,y+11,'导出数据',13,ink,'Strong')
    for j,(name,data) in enumerate([('图鉴',g),('地图',f)]):
        label(x,y+43+j*24,f"{name}    {data['triangles']:,} 三角面    {data['bones']} 骨    {data['bytes']/1048576:.2f} MiB",12)
    label(x,y+98,f"头身比  1∶{meta['body']['head_count']:.2f}       服装腰臀比  {g['dimensions']['R5']['waistHip']:.3f}",12)
    label(x,y+131,'检查范围覆盖部分装备、手指和服装表面。',11,muted)
    label(x,y+153,'贴身缝合处、披风内侧和发须仍需目视复核。',11,muted)
    box(30,838,700,45,'#E8E6D9')
    label(44,866,'复核重点',12,gold,'Strong')
    label(118,866,NOTES[num-1],12)
    pdf.showPage()
pdf.save()
doc=PdfReader(path)
assert len(doc.pages)==52 and len(doc.pages[0]["/Annots"])==51 and all(NAMES[k] in doc.pages[i].extract_text() for i,k in enumerate(NAMES,1))
print(path.name,len(doc.pages),path.stat().st_size)
