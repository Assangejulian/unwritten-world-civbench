"""Saddle fittings, muscular landmarks, caparison, weapon blades and tack."""
from forge import *
from regalia import hanging
import coursers,people

# Different breeds have different pastern height, poll carriage and shoulder mass.
BREEDS={
    'knight':(.342,.022,1.073), 'courser':(.551,-.069,.933),
    'cuirassier':(.473,.143,1.028), 'cavalry':(.587,.124,.962),
    'camelrider':(.421,.071,.952), 'han_cavalry':(.263,.068,1.032),
    'xuanjia_knight':(.295,.054,1.052), 'hetairoi':(.347,.021,.955),
    'mamluk_knight':(.618,.183,.957), 'keshig':(.187,-.068,1.076),
    'mandekalu_cavalry':(.322,.136,.959), 'cossack':(.549,.098,.968),
    'horseman':(.311,-.044,.982)
}
def color(s,i,k):
    s.colors[i]=tuple(round(min(65535,max(0,x*k))) for x in s.colors[i])

def pigment(s,i,hue,k=1.):
    s.colors[i]=tuple(round(min(65535,x*k*65535)) for x in rgb(hue))

def ease(x):
    t=max(0.,min(1.,x))
    return t*t*(3-2*t)

def bell(x):
    return math.exp(-x*x)

def faceset(s,f,camel,h):
    side='L' if f<0 else 'R'
    epos=(.531*f,9.055,5.012) if camel else (.621*f,h-.183,4.411)
    s.joint('orbit'+side,'bridle',epos)
    x,y,z=epos
    # Amber iris, horizontal pupil and white catchlight share lid closure.
    light=s.role in ('cossack','keshig','camelrider')
    def oval(center,rx,ry,rz,hue):
        xx,yy,zz=center
        s.loft([(yy+ry*sin(q),rx*cos(q),rz*cos(q),zz,xx)
                for q in (-1.511,-1.142,-.803,-.362,0,.435,.942,1.521)],hue,19)
    oval((x+f*.065,y,z),.074,.097,.161,'271816')
    oval((x+f*.116,y,z+.012),.046,.074,.097,'ac7d3b' if light else '845230')
    oval((x+f*.148,y,z+.01),.026,.042,.078,'16161b')
    oval((x+f*.175,y+.037,z+.038),.014,.021,.026,'ffedda')
    s.use('bridle')
    for sign in [1,-1]:
        s.contour([(x+f*(.061+.045*sin(pi*u)),y+sign*.098*sin(pi*u)-.045*(u-.5),
                    z+.342*(u-.5),.019+.016*sin(pi*u)) for u in [0,.12,.26,.43,.6,.79,.91,1]],
                    '43281c' if sign>0 else '775340',7)

original_reins=coursers.reins
def bridle(s,a,h,z,camel,team):
    # Select complete small eye / ear components before adding the cheekpieces.
    bridle=s.bones['bridle'][2]
    for side,f in [('L',-1),('R',1)]:
        ear=(f*.411,9.27,4.44) if camel else (f*.351,h+.549,3.65)
        s.joint('poll'+side,'bridle',ear)
    batches={}
    for idx,j in enumerate(s.joints):
        if j[0]!=bridle:continue
        x,y,v=vec(s.xyz[idx])
        sign=1 if x>0 else -1
        side='L' if sign<0 else 'R'
        if not camel and 3.384<v<4.263 and y>h+.544 and abs(x)>.189:
            if s.surface[idx]==119:continue
            p=ease((y-h-.55)/.181)
            if p:
                s.joints[idx]=(s.bones['poll'+side][2],bridle,0,0)
                s.weights[idx]=(round(255*p),255-round(255*p),0,0)
        if camel and 4.205<v<4.672 and y>9.21 and abs(x)>.216:
            p=ease((y-9.21)/.236)
            s.joints[idx]=(s.bones['poll'+side][2],bridle,0,0)
            s.weights[idx]=(round(255*p),255-round(255*p),0,0)
        if s.surface[idx]==8 and not camel:
            # A darker furrow below the cheekbone and a light catching ridge
            # along the brachiocephalicus describe the near side of the neck.
            flank=bell((v-2.461-.562*(y-6.56))/.365)*bell((y-6.794)/1.221)
            angle=bell((v-2.958-.434*(y-6.79))/.182)*bell((y-6.869)/1.03)
            jowl=bell((v-4.113)/.321)*bell((y-7.944)/.419)
            x*=1+.089*flank-.071*angle+.036*jowl
            color(s,idx,1+.316*flank-.191*angle+.09*jowl)
            s.xyz[idx]=blender((x,y,v))
    for f in (-1,1):
        faceset(s,f,camel,h)
        if camel:
            # Double lip and nostril ridges above a blunt, pendulous chin.
            s.contour([(.06*f,8.786,6.282,.076),(.163*f,8.803,6.309,.095),
                       (.304*f,8.814,6.264,.063),(.451*f,8.818,6.162,.018)],'c79b6a',9)
            s.contour([(.186*f,9.032,6.354,.019),(.301*f,9.061,6.301,.047),
                       (.399*f,9.033,6.207,.056),(.432*f,8.961,6.087,.012)],'865b39',8)
            # Short windswept guard hairs break the smooth throat silhouette.
            for k in range(6 if s.low else 15):
                u=k/(5 if s.low else 14)
                v=4.06-.88*u-.106*sin(5*u)
                y=8.68-u*2.971
                s.contour([(.219*f,y,v+.112,.109),(.197*f,y+.146,v-.05,.141),
                    (.243*f,y+.062,v-.228,.083),(.269*f,y-.176,v-.309-.09*sin(7*k),.009)],
                    tint('87512e',.973+.211*cos(k*2.433)),7)
        else:
            # The mouth turns below the bit and continues along the upper lip.
            s.contour([(.143*f,6.686,5.623,.013),(.269*f,6.684,5.589,.034),
                       (.404*f,6.696,5.373,.035),(.471*f,6.761,5.238,.006)],'35221e',8)
            for j in range(0 if s.low else 4):
                p=V((f*(.249+.041*j),6.754+.037*cos(j),5.579-.059*j))
                s.rod(p,p+V((f*.071,-.136+.043*j,.073)),.009,'6a4935',.002,n=5)
    original_reins(s,a,h,z,camel,team)
    s.use('bridle')
    # Gilt slides on the cheek strap and hand-braided seams.
    for f in (-1,1):
        corner=V((.631*f,8.868,4.813) if camel else (.73*f,h-.453,4.057))
        bit=V((.491*f,8.703,5.763) if camel else (.513*f,h-1.502,5.169))
        turn=V((.483*f,8.735,5.294) if camel else (.566*f,h-1.113,4.731))
        for u,v in [(corner,turn),(turn,bit)]:
            for n in ([.62] if s.low else [.24,.53,.578,.826]):
                spindle(s,u.lerp(v,n),u.lerp(v,n+.062),.104,brass if n<.56 else gold,n=10,keep=True)
            if not s.low:
                for i in range(5):
                    start=.086+.167*i
                    off=V((f*.096,0,.018))
                    s.rod(u.lerp(v,start)+off,u.lerp(v,start+.088)+off,.009,'d0a66e',n=5)
        # The brass bit ring is hollow, seen edge-on from the front.
        center=bit+V((f*.058,-.062,-.054))
        s.contour([(*(center+V((0,.141*sin(q),.147*cos(q)))),.031)
                  for q in [i*tau/16 for i in range(17)]],gold,8)
    s.bridle_end=len(s.xyz)

original_tools=people.tools
LANCES={
    # Upper shaft, heel, blade, width, spine metal
    'horseman':(4.615,3.39,1.153,.217,'8494a7'),
    'han_cavalry':(5.546,5.55,1.103,.23,'a3adaf'),
    'hetairoi':(6.334,5.84,1.235,.193,'acaa9c'),
    'xuanjia_knight':(5.119,5.51,1.132,.219,'798896'),
    'mandekalu_cavalry':(4.986,5.79,1.019,.199,'a0a6a5'),
    'cossack':(4.998,8.49,1.025,.17,'97a2b1')
}
def weapons(s,prop,c,t):
    if prop!='pole':
        original_tools(s,prop,c,t)
        if prop=='blade':
            s.use('held')
            p=V((1.64,4.84,.93));d=V((0,.876,.482));q=V((0,-.482,.876))
            if s.key!='knight':
                # Swept guard from the quillon to the pommel.
                s.contour([(*(p+d*u+q*v),r) for u,v,r in [(.35,.016,.077),(.346,.225,.053),
                    (.212,.334,.043),(-.164,.353,.041),(-.387,.235,.041),(-.451,.035,.066)]],
                    enamel('d2ac67',metal=.819),10)
            else:
                for f in [-1,1]:
                    s.contour([(*(p+d*y+V((f*x,0,0))),r) for x,y,r in
                        [(.237,.342,.061),(.398,.373,.087),(.521,.427,.076),(.579,.548,.033)]],gold,10)
            jewel(s,p-d*.462,(1,0,0),.119,brass,c)
        return
    far=s.key=='han_cavalry'
    p=V((-1.64 if far else 1.64,4.84,.93));up=V((0,1,0))
    s.joint('held','handL' if far else 'handR',p)
    h,heel,length,w,shade=LANCES[s.role]
    enamel(shade,'e1e7e5','586671','33414f',metal=.89)
    s.rod(p-up*heel,p+up*h,.091,'643b22',.079,14)
    for y,r,span,mat in [(-heel,.062,.226,iron),(-heel+.219,.112,.067,gold),
                        (-.512,.095,1.077,'462721'),(h-.333,.102,.341,brass),(h-.396,.129,.085,gold),
                        (h-.17,.122,.056,gold),(h-.06,.134,.135,iron)]:
        spindle(s,p+up*y,p+up*(y+span),r,mat,n=15,keep=True)
    if not s.low:
        s.contour([(p.x+.094*cos(i*.598),p.y-.484+i*.013,p.z+.094*sin(i*.598),.012)
                   for i in range(80)],'8e603c',6)
    # The flattened leaf has a raised spine and a separately honed bevel.
    base=p+up*h
    rows=[(0,.361),(.093,.702),(.243,1),(.584,.677),(.886,.231),(1,.013)]
    for f in [-1,1]:
        def surface(v,u):
            z,k=rows[v]
            width=w*k
            x=width*(.078+.349*(1-abs(u)))
            return base+V((x*f,z*length,width*u))
        for i in range(len(rows)-1):
            for l,r,mat in [(-1,-.79,'e1e7e5'),(-.79,-.09,shade),(-.09,.09,'586671'),
                           (.09,.79,'33414f'),(.79,1,'e1e7e5')]:
                quad=[surface(i,l),surface(i+1,l),surface(i+1,r),surface(i,r)]
                s.panel(quad if f==1 else quad[::-1],mat)
            s.panel([surface(i,f),surface(i+1,f),surface(i+1,f)-V((2*f*w*rows[i+1][1]*.078,0,0)),
                     surface(i,f)-V((2*f*w*rows[i][1]*.078,0,0))],'e1e7e5')

def install():
    coursers.reins=bridle
    people.tools=weapons

def travel(s):
    # Short linen sleeves and a leather cuirass under the sea-green mantle.
    for f,side in [(-1,'L'),(1,'R')]:
        s.use('shin'+side)
        s.loft([(1.034,.391,.435,.571,1.46*f),(1.478,.439,.484,.572,1.46*f),
                (2.433,.481,.471,.744,1.46*f),(2.839,.479,.528,.845,1.46*f)],'70422c',22,.016)
        s.use('chest')
        s.loft([(7.323,1.32,.933),(7.69,1.083,.927),(7.943,.683,.729)],'175354',27,.019)
    s.use('chest')
    for i in range(2):
        def fold(x,y,z,q,k):
            return x,y+.079*sin(4*q+.72*i)-.189*z-.145*x,z
        s.loft([(7.451+.129*i,1.221,.942),(7.671+.129*i,1.293,1.049),(7.819+.148*i,.866,.778)],
               '1f6060' if i else '16494a',32,.019,warp=fold)
def saddlebag(s,side):
    # Straps and rolled flaps are part of the same pad as the girth.
    f=side
    isScout=s.role=='horseman'
    x=f*(1.602 if isScout else 1.797)
    y,z=(6.241,-1.661) if isScout else (5.946,-1.689)
    if isScout:
        for n in range(3):
            def cloth(u,v):
                return f*(1.57+.159*sin(v*3.33)+.05*cos(24*u)+.034*n),6.811-2.441*v-.083*u-.11*n,-2.192+2.644*u-.139*v
            if n==0:hanging(s,cloth,9,19,'1a5254')
            if n==1:
                s.line([cloth(.031,i/14) for i in range(15)],.042,gold,7)
                s.line([cloth(i/18,.956) for i in range(19)],.042,gold,7)
    tone='70412c' if isScout else '523122'
    shell(s,(x,y,z),(.614,.979,1.023),tone,(-.153,0,.032*f),.231,.876)
    shell(s,(x+f*.113,y+.204,z-.031),(.557,.583,1.11),tint(tone,1.263),(-.146,0,.027*f),.322)
    for dz in [-.288,.288]:
        s.contour([(x-f*.147,y+.482,z+dz,.046),(x+f*.221,y+.513,z+dz,.06),
                   (x+f*.409,y+.366,z+dz,.068),(x+f*.414,y+.067,z+dz,.053),
                   (x+f*.332,y-.294,z+dz+.069,.047)],'392721',8)
        jewel(s,(x+f*.418,y+.072,z+dz),(f,0,0),.097,brass,gold,5)

def fittings(s,a):
    if s.role=='horseman':travel(s)
    origin,scale=s.origin,s.size
    s.origin=V((0,0,0));s.size=1.;s.use('mount')
    if s.role in ('horseman','courser','cavalry','cossack','keshig'):
        for f in (-1,1):saddlebag(s,f)
    s.size=scale;s.origin=origin

def finish(s,a):
    names=list(s.bones)
    lift,poll,mass=BREEDS[s.role]
    isScout=s.role=='horseman'
    # Extend the lower limb without moving any hoof pivot or saddle contact.
    def transform(name,x,y,z):
        if name=='root':return (x,y,z)
        if name.startswith(('fore','hind')) or name=='mount':
            y+=lift*ease((y-.514)/3.348)
        else:y+=lift
        if name.startswith(('bridle','bit','poll','orbit')):
            y+=poll*ease((z-2.339)/1.89)
        return (x,y,z)
    for i,v in enumerate(s.xyz):
        name=names[s.joints[i][0]]
        x,y,z=vec(v)
        if name.startswith(('fore','hind','mount')) and s.surface[i]==8:
            near=abs(x)
            envelope=bell((y-5.086)/1.013)
            flank=bell((z+2.448-.33*(y-5.366))/.57)
            shoulder=bell((z-2.408+.456*(y-5.146))/.543)
            contour=bell((z-2.674+.31*(y-5.262))/.187)
            x*=1+envelope*(mass-1+.041*flank+.046*shoulder-.042*contour)
            # A shallow poll-to-croup countershade and glancing dapples.
            color(s,i,1+envelope*(.253*flank+.167*shoulder-.273*contour)+.039*sin(5*x+7*y+3*z))
        elif name.startswith(('fore','hind')) and name.endswith('Hoof'):
            y-=min(.031,y)*ease((.321-y)/.213)
        if name=='mount' and y>3.8 and abs(x)>1.38 and s.surface[i]!=8:
            pleat=(.039*sin(z*9.173+.649*y)+.023*cos(z*17.311-.726*y))*ease((6.667-y)/1.332)
            x+=math.copysign(1,x)*pleat
            if s.metal[i]<60:color(s,i,1+.973*pleat)
        if name.startswith(('thigh','shin','arm','elbow','chest','pelvis')) and s.surface[i]==95:
            # Irregular bias folds and cuff compression at each flexion line.
            px,py,pz=s.bones[name][1]
            u=math.atan2(z-pz,x-px)
            strength=.018 if name in ('chest','pelvis') else .029
            bias=sin(11.31*(y-py)+1.638*sin(u+.791)+.844*z)
            detail=sin(24.91*(y-py)-2.711*sin(u-.289))
            fold=strength*(.68*bias+.32*detail)
            x+=cos(u)*fold;z+=sin(u)*fold
            color(s,i,1+fold*2.318)
        if name.startswith('drape'):
            u=ease((9.744-y)/1.759)
            x*=1-.097*u
            y+=.151*u*sin(4.327*x+z*.589)
            z-=.09*u*cos(3.376*x+.791*y)
        if name=='head' and s.surface[i]==95 and y>s.bones['head'][1].y+1.25:
            # Separate the crest ends and break up the heavy straight crown.
            t=ease((-z+s.origin.z-.338)/1.22)
            z-=.13*t*sin(9.387*x+1.52*y)
            x+=.091*t*sin(6.771*y+2.413*z)
        if isScout:
            if name.startswith(('arm','thigh')) and s.surface[i] in (38,95):
                hue='e1cfaa' if name.startswith('arm') else 'c5a677'
                pigment(s,i,hue,.94+.067*cos(16*y+3*x+2*z))
                s.surface[i]=95
            if name.startswith('elbow') and s.surface[i]==38 and y>8.712:
                pigment(s,i,'dfcaaa',.926+.092*sin(18*y+2*x))
                s.surface[i]=95
            r,g,b=s.colors[i]
            if name.startswith('drape') or (r>3.85*max(1,g) and r>3*b and name in ('head','chest','mount','pelvis','armL','armR') and s.surface[i] not in (38,8,119,154)):
                pigment(s,i,'19514f',.737+.47*(r/16977)**.66)
            if name=='chest' and s.metal[i]>117 and r>1.262*g and y<10.137:
                pigment(s,i,'855437',.771+.392*r/22394);s.metal[i]=29;s.surface[i]=154
            if name=='head' and y>12.018 and s.surface[i]==95:
                y-=.161*ease((y-12.01)/.529)
        s.xyz[i]=blender(transform(name,x,y,z))
    for name,(parent,p,index) in s.bones.items():
        s.bones[name]=(parent,V(transform(name,*p)),index)
