"""Mounted teams. Pigment, relief and fitted cloth in the local rig frames."""
from forge import *
from regalia import hanging


def bands(s,vertices,color,radius=.026,segments=7):
    s.contour([(*p,radius) for p in vertices],color,segments)


def petals(s,point,width,height,count,primary,highlight,hub=.22):
    """A hammered medallion. The radial ribs and edges share the curved support."""
    steps=5 if s.low else 11
    def at(i,t,q):
        a=tau*(i+.431*sin(pi*t)*q)/count
        r=hub+(1-hub)*t
        return point(width*r*cos(a),height*r*sin(a),(.02+.093*(1-abs(q))*(sin(pi*t)**.6)))
    for i in range(count):
        hanging(s,lambda u,v:at(i,.019+.965*v,2*u-1),steps,2,
                primary if i%2 else highlight)
        if not s.low:
            bands(s,[at(i,.05+.889*k/steps,0) for k in range(steps+1)],gold,.013,5)


def spear(s,handle,base,tip,width,hue):
    """A ridged leaf blade, raised middle spine, bindings and ferrule."""
    x,y,z=handle
    length=tip-base
    spindle(s,(x,y+base-.273,z),(x,y+base+.083,z),.114,hue,.087,n=13)
    for i in range(3):
        h=y+base-.392-i*.089
        s.rod((x,h,z),(x,h+.057,z),.087,gold,n=12)
    for f in (-1,1):
        def leaf(u,v):
            h=(.35+.66*sin(pi*v**.736))*(1-v**3)
            return x+width*h*(u*2-1)*f,y+base+length*v,z+f*(.009+.075*h*(1-abs(2*u-1)))
        hanging(s,leaf,7,4,lambda i,j:hue if j in (1,2) else silver)
        bands(s,[leaf(.5,t) for t in [0,.25,.67,.92]],brass,.015,5)


def character(s,first=0):
    """Accentuate eye sockets, cheek, jaw and sun-tanned exposed skin."""
    names=list(s.bones)
    face_scale={}
    for suffix in ('','_C'):
        if 'head'+suffix not in s.bones:continue
        p=s.bones['head'+suffix][1]
        ref=(p.y-s.bones['chest'+suffix][1].y)/3.12
        face_scale[suffix]=(p,ref)
    nile=s.key=='maryannu_chariot'
    warm=s.key in ('dharma_elephant','maurya_war_elephant')
    for i in range(first,len(s.xyz)):
        part=names[s.joints[i][0]]
        if part.startswith(('rein','cord')):
            s.surface[i]=154
            s.colors[i]=tuple(min(65535,int(v*1.48)) for v in s.colors[i])
        if s.surface[i]!=38:continue
        x,y,z=vec(s.xyz[i])
        suffix='_C' if part.endswith('_C') else ''
        a,scale=face_scale[suffix]
        x=(x-a.x)/scale;y=(y-a.y)/scale;z=(z-a.z)/scale
        amt=1.024 if warm else .98
        if part.startswith(('head','jaw','lid','brow','pupil')):
            cheek=math.exp(-((abs(x)-.328)/.199)**2-((y-.329)/.135)**2)
            socket=math.exp(-((abs(x)-.274)/.188)**2-((y-.671)/.119)**2)
            lit=math.exp(-((abs(x)-.221)/.312)**2-((y-.918)/.156)**2)
            edge=math.exp(-((abs(x)-.438)/.151)**2-((y-.111)/.249)**2)
            amt*=1.118+.11*cheek-.192*socket+.086*lit-.147*edge
            if not nile and -.19<y<.264 and z>.19:
                s.edge[i]=int(137*min(1,max(0,(.244-y)/.117)))
            s.xyz[i]=blender((a.x+scale*x*(1+.033*cheek-.049*edge),a.y+scale*y,
                 a.z+scale*(z+(.023*cheek-.013*socket) * max(.0,min(1,z*2.7)))))
        else:
            amt*=.976+.074*cos(2.78*y+1.124*z+2.9*x)+.043*sin(4.9*x+5.33*z+.912*y)
        # The Nile pair have a deeper copper tan than the northern archer.
        t=(.772,.647,.563) if nile else (.817,.738,.693) if warm else (.958,.918,.889)
        s.colors[i]=tuple(min(65535,int(v*amt*f)) for v,f in zip(s.colors[i],t))


def ankle(s,f,name):
    """Bound sandal straps at the ankles; formed before the seated leg fit."""
    s.use('shin'+name)
    for j in range(3):
        h=1.298+.298*j
        s.loft([(h,.331,.355,.484,1.46*f),(h+.091,.352,.367,.484,1.46*f)],leather if j<2 else brass,21,
               warp=lambda x,y,z,q,i:(x,y+(.293 if j%2 else -.293)*x*f-(-.293 if j%2 else .293)*-1.46,z))
    s.use('foot'+name)
    for x in (-.17,.17):
        bands(s,[(1.46*f+x,1.034,.713),(1.46*f+x,1.054,1.107),(1.46*f+x*.61,.884,1.386)],leather,.054)


def tusks(s,f,royal):
    """Ivory growth bands and fillets around the bronze sockets."""
    s.use('bridle')
    p=V((1.141*f,5.108,6.501));q=V((1.46*f,4.184,7.425))
    axis=(q-p).normalized()
    for t in (.231,.328,.578):
        o=p.lerp(q,t)
        s.rod(o,o+.046*axis,.416-.104*t,gold,n=19)
    if s.low:return
    for j in range(5):
        p0=p.lerp(q,.627)
        path=[p0,V((1.557*f,4.061,7.675)),V((1.753*f,3.841,7.995)),V((1.842*f,3.682,8.271)),V((1.914*f,3.574,8.657))]
        a=(j-2)*.61
        direction=V((f*cos(a),.713*sin(a),.656*sin(a)))
        s.contour([(*(v+direction*r),.011-.0015*i) for i,(v,r) in enumerate(zip(path,[.305,.25,.19,.149,.084]))],
                  'dac098' if j%2==0 else 'b99571',5)


def brow_plate(s,cap,royal):
    """Pair of cast temple wings and a chased solar boss."""
    col='962b24' if royal else 'a04e18'
    for f in (-1,1):
        def wing(u,v):
            arc=.072*sin(pi*v)+.029*sin(tau*u)
            p=V(cap(.5+f*(.228+u*.264),.063+v*(.311-.094*u)-.034*sin(pi*u)))
            return p+V((f*(.049+.011*u),.081+arc,.064+arc))
        hanging(s,wing,6,10,brass)
        for edge in (0,1):bands(s,[wing(i/11,edge) for i in range(12)],gold,.039)
        for j in range(5):
            bands(s,[wing((j+.51)/5,i/5) for i in range(6)],gold,.024)
        # Short gold links sweep above the elephant's orbital ridge.
        chain=[(1.874*f,8.637,4.903),(1.842*f,8.425,5.119),(1.622*f,8.372,5.352),
               (1.436*f,8.397,5.658),(1.256*f,8.403,5.762)]
        bands(s,chain,brass,.072)
        for p in chain:s.orb(p,(.101,.111,.095),gold,8)
    c=V(cap(.5,.211))+V((0,.035,.103))
    petals(s,lambda x,y,z:c+V((x,y,.061+z-.581*y)),.544,.472,12,brass,gold,.417)
    jewel(s,c+V((0,.096,.187)),(0,.46,1),.269,gold,col,7)
    for side in (-1,1):
        # Temple bosses lie on the plate rather than on the moving ear.
        p=V(cap(.5+side*.418,.256))+V((side*.062,.066,.091))
        jewel(s,p,(side*.663,.279,.712),.171,gold,col)


def howdah(s):
    """Bracketed railing and inlaid panel on each exposed face of the box."""
    s.use('mount')
    for f in (-1,1):
        for j in (-1,1):
            x=1.615*f;z=-1.083+j*1.606
            for y in [9.176,10.397]:
                spindle(s,(x,y,z),(x,y+.191,z),.214,brass,.189,n=12)
            bands(s,[(1.347*f,8.824,z),(1.728*f,9.26,z),(1.738*f,10.504,z)],'b38a51',.079)
        for v in [9.224,10.336]:
            bands(s,[(1.789*f,v,-2.673),(1.789*f,v,.545)],'a76229',.073)
            bands(s,[(-1.601,v,-1.083+1.715*f),(1.601,v,-1.083+1.715*f)],'b4773c',.061)
        c=V((1.853*f,9.801,-1.115))
        petals(s,lambda x,y,z:c+V((f*(.035+z),y,x)),.546,.546,13,brass,'b47d38',.386)
        jewel(s,c+V((.119*f,0,0)),(f,0,0),.229,gold,'833229')
        if f==-1:
            for j in range(12):
                x=(j-5.5)*.25
                shell(s,(x,9.791,-2.812),(.242,1.071,.071),tint('774327',.895+.146*cos(j*3)),cut=.072,steps=10)
            jewel(s,(0,9.791,-2.915),(0,0,-1),.395,brass,'773427',8)
        for j in (-1,1):
            def brace(t):
                return 1.829*f,9.271+1.033*t,-1.116+j*(1.46-.681*t)
            bands(s,[brace(0),brace(.998)],'442616',.085)
            for t in [.06,.88]:
                s.orb(brace(t),(.093,.086,.082),brass,8)


def lotus_border(s,side,f,royal):
    """Broad secondary hem and looped thread attached to the rug."""
    shade='791222' if royal else '93340f'
    def edge(u,v):
        return V(side(u,.812+.178*v))+V((.101*f,.023,0))
    hanging(s,edge,4,32,shade)
    for v in (.04,.956):
        bands(s,[edge(i/32,v) for i in range(33)],gold,.033)
    n=9 if royal else 8
    for j in range(n):
        def chain(t):
            return edge((j+t)/n,.467+.358*cos(2*pi*t))+V((.037*f,0,0))
        bands(s,[chain(i/10) for i in range(11)],'e0aa51',.036)
        p=edge((j+.5)/n,.627)
        s.orb(p,(.108,.101,.095),gold,9)
    if royal:
        c=.519
        def rose(x,y,d):
            return V(side(.5+x*.282,c+y*.221))+V((f*(d+.123),0,0))
        petals(s,rose,1,1,16,'c0863e','dfae60',.259)
        jewel(s,rose(0,0,.167),(f,0,0),.246,brass,'92202a')
    else:
        for i in range(5):
            u=.135+.181*i
            p=V(side(u,.29))+V((f*.068,0,0))
            s.orb(p,(.108,.101,.091),'a23d17',9)


def pleated_wrap(s,f,royal):
    """One loose dhoti per seated thigh with turned piping at the knee."""
    s.use('thigh'+('R' if f>0 else 'L'))
    tone='902021' if royal else 'e8dbbb'
    x=f*1.46
    rings=[(2.676,.401,.446,.843,x),(2.716,.531,.539,.852,x),(2.817,.577,.631,.863,x),
           (2.948,.571,.627,.861,x),(3.041,.674,.707,.85,x),(3.187,.621,.667,.862,x),
           (3.357,.631,.69,.811,x*.991),(3.642,.687,.758,.718,x*.921),
           (4.066,.747,.811,.542,x*.746),(4.411,.749,.785,.289,x*.571),
           (4.72,.651,.713,.082,x*.426),(4.899,.491,.521,.011,x*.335)]
    def wrinkle(x,y,z,q,j):
        return x,y+.072*sin(2*q+.423*j)+.036*cos(3*q+.218*j),z
    s.loft(rings,tone,35,.033,warp=wrinkle)
    for j in [1,2]:
        y,w,d,z,x=rings[j]
        s.loft([(y,w+.038,d+.018,z,x),(y+.067,w+.051,d+.051,z,x)],
               'bd8135' if j==1 else '641722' if royal else 'b44d29',32,.029,
               warp=lambda x,y,z,q,k:wrinkle(x,y,z,q,j))
    ankle(s,f,'R' if f>0 else 'L')


def elephant_hide(s):
    """Slow pigmentation follows flank and ear. Creases compress at the joints."""
    names=list(s.bones)
    for i,k in enumerate(s.surface):
        if k!=225:continue
        name=names[s.joints[i][0]]
        x,y,z=vec(s.xyz[i]);ax=abs(x)
        ear=name.startswith('ear')
        face=name=='bridle'
        leg=name.startswith(('fore','hind'))
        if not (ear or face or leg or name=='mount' or name.startswith('trunk')):continue
        # Avoid recolouring the nails, tusks, eye highlights and raised fittings.
        r,g,b=s.colors[i]
        if max(r,g,b)>23100:continue
        patch=math.exp(-((y-6.41)/1.07)**2-((z-5.342)/1.11)**2)
        eta=sin(7.93*x+5.671*y+sin(6.66*z))+sin(11.74*y-.907*z+2.321*x)
        wrinkle=.082*sin(19.84*y+5.12*z+eta)+.073*eta+.054*cos(9.281*x-.83*y+8.934*z)
        warm=.23*patch+(.159 if ear else .0)
        if ear:
            m=max(0,ax-2.139)
            shift=sin(13*y+2.113*z)+.66*sin(9.73*x+1.32*y)
            z+=m*(.019*shift-.105)
            y-=.116*m**2
            x*=1-.049*m
            warm+=.25*max(0,eta-.516)
        if leg:
            # Slight taper below the knee and convex nail bed at the foot.
            band=math.exp(-((y-2.777)/.607)**2)
            x+=.026*band*sin(24.7*y+.93*z)*(1 if x>0 else -1)
            wrinkle+=.134*band*sin(21.73*y+.47*x+.86*z)
        s.xyz[i]=blender((x,y,z))
        s.colors[i]=tuple(min(65535,max(0,int(v*(1+wrinkle)*k))) for v,k in
                      zip((r,g,b),(.884+warm,1.027+.209*warm,1.189-.094*warm)))


def wheel_iron(s,f,y,v,r,n,nile,heavy):
    """Cast bosses, seam clamps and twin rings on the dished hub."""
    x=2.41*f
    def rim(t,w,d):
        return V((x+f*d,y+w*cos(t),v+w*sin(t)))
    for depth,w,hue in [(.076,.453,'533024'),(.104,.359,brass),(.157,.309,'6b321c'),(.273,.247,gold)]:
        spindle(s,(x+f*depth,y,v),(x+f*(depth+.121),y,v),w,hue,.91*w,n=21)
    hoop=.282 if heavy else .158
    for radius,col,depth in [(r-.134,brass,hoop),(r-.218 if heavy else r-.192,'b27837',hoop-.036)]:
        bands(s,[rim(tau*i/54,radius,depth) for i in range(55)],col,.035)
    for j in range(n):
        angle=tau*(j+.5)/n
        def strap(u,t):
            return rim(angle+.077*(u-.5),r-(.311 if heavy else .193)*t,.037+hoop-.031*(1-t))
        hanging(s,strap,2,3,'524d48' if heavy else 'bf954e')
        s.orb(strap(.5,.494),(.039,.052,.052),gold,7)
        if not s.low:
            a=tau*j/n
            p=rim(a,.531,.021);q=rim(a,r-.361,.021)
            s.contour([(*(p+V((.083*f,0,0))),.018),(*(p.lerp(q,.19)+V((.089*f,0,0))),.026),
                       (*(q+V((.057*f,0,0))),.011)],'dba664',6)


def panels(s,curve,nile,scythe):
    """Polychrome rail, rolled edging and open-work bronze side scrolls."""
    def at(u,v,relief):
        p=V(curve(u,v))
        return p+V((p.x,0,p.z+3.483)).normalized()*relief
    line='9c391f' if nile else '193958' if scythe else '623e24'
    level=.663 if nile else .942
    for height in ([level,.099] if nile else [level,.09,.805]):
        def band(u,v):
            return at(u,height+.097*(v-.5),.152 if not (nile or scythe) else .116)
        hanging(s,band,2,42,line)
        for v in (.0,1.):
            bands(s,[band(i/52,v) for i in range(53)],gold,.026)
        for j in range(18):
            s.orb(band((j+.5)/18,.5),(.049,)*3,gold,6)
    if nile or scythe:
        for j in range(12):
            def wave(t):
                u=(j+t)/12
                h=.385 if nile else .441
                return at(u,.101+h*(.52+.413*sin(tau*t)),.108)
            bands(s,[wave(i/15) for i in range(16)],'c58c45',.031)
        return
    for j in range(8):
        for f in (-1,1):
            def rib(t):
                return at((j+.5+f*.382*sin(pi*t))/8,.162+.613*t,.149)
            bands(s,[rib(i/12) for i in range(13)],'454345',.046)
        p=at((j+.5)/8,.454,.162)
        s.orb(p,(.103,.118,.09),brass,10)


def equipage(s,f,nile,scythe):
    """Pair-specific cheek straps and quilted caparisons, in horse space."""
    s.use('bridle')
    def stripe(u,v):
        # The tapered white blaze of the two heavy-chariot bays.
        w=.091+.053*cos(5.1*v)+.061*v**3
        return (w*(2*u-1)+.034*sin(7.25*v),
                8.659-1.334*v+.038*sin(6*v),4.877+.714*v-.042*(u-.5)**2)
    if not nile and not scythe:
        hanging(s,stripe,15,4,'dfcdb2' if f==1 else 'e8d6ba')
    else:
        for i in range(4):
            y=8.416-i*.257
            z=5.047+.129*i
            s.orb((0,y,z),(.079,.112,.047),'276978' if nile else 'ae4929',8)
    # Soft throat-latch, hanging bells and cheek stud beneath the eye.
    for side in (-1,1):
        path=[(.698*side,8.632,3.956),(.763*side,8.256,4.039),(.751*side,7.882,4.114),
              (.663*side,7.433,4.613),(.543*side,6.928,5.107)]
        bands(s,path,'b28148',.043)
        for j in (1,2,3):
            s.orb(path[j],(.086,.086,.091),brass,9)
        p=V((.578*side,6.926,5.17))
        bands(s,[p+V((0,-.12+.126*cos(tau*i/14),.126*sin(tau*i/14))) for i in range(15)],gold,.034)
    s.use('mount')
    if not scythe and not nile:
        for side in (-1,1):
            path=[(side*1.332,5.734,-.761),(side*1.417,5.421,-.347),(side*1.428,5.158,.254),(side*1.409,5.105,.816)]
            bands(s,path,'643424',.093)
            bands(s,[(x+.067*side,y+.058,z) for x,y,z in path],'ca8947',.024)
            jewel(s,path[1],(side,0,0),.19,brass,'853823',5)
        return
    # Tile borders stay on the outer face of each horse.
    length=2.156 if nile else 2.409
    def embroidery(u,v):
        lane=4.692*(u-.5)-.448-.323*v
        over=max(0,min(1,(-lane-.422)/1.075));rear=over*over*(3-2*over)
        upper=max(0,1-v*4.682)**2
        fullness=math.exp(-((v-.544)/.409)**2)
        w=1.399+(.161+.232*rear)*fullness+.044*cos(u*31+v)+.051*v
        w-=.236*(1-v)**3+.216*upper
        w=min(1.69,w+.082*rear*(1-upper)-.192*rear)
        y=6.753+.129*cos(u*tau)-.187*sin(pi*u)-length*v+.068*cos(22*u+v)*v
        return V((f*(w+.151),y,lane))
    for i in range(7):
        def point(u,v):
            return embroidery(.067+.866*(i+u)/7,.218+.391*v)
        def lozenge(t):
            return point(.5+.412*sin(t),.5+.419*cos(t))
        if nile:
            def vane(t,v):
                a=pi*(t-.5)
                return point(.5+.413*v*sin(a),.968-.892*v+.314*v*abs(sin(a)))
            hanging(s,vane,5,8,lambda r,c:'c76632' if c%3==0 else '244864')
            for j in range(3):
                bands(s,[vane(.25*j+.25,t) for t in (.091,.563,1)],gold,.024)
        else:
            for k in range(3):
                def scale(u,v):
                    return point(u,(k+v*.769+.266*sin(pi*u))/3)
                hanging(s,scale,2,8,lambda r,c:tint('315579',.931+.241*sin(3.617*c+k)))
                bands(s,[scale(j/8,1) for j in range(9)],'ac8658',.027)
            s.orb(point(.5,.159),(.076,.068,.068),gold,7)
    for v in (.181,.661,.8):
        bands(s,[embroidery(.049+i*.901/40,v) for i in range(41)],'b65525' if v==.8 else gold,.043)


def charioteer(s,nile,duo,guard):
    """Reinforced kilt, woven edges and metal guards at the wrist."""
    if not duo or nile:
        s.use('pelvis')
        hem=2.201 if not guard else 2.219
        cloth='d6c4a5' if nile else '753524'
        def kilt(u,v):
            a=tau*u
            # Upper cloth turns under the belt. Split folds open below the knee.
            spread=(1-v)**1.6
            w=1.24+.238*spread
            ripple=(.017+.067*spread)*(cos(18*a+.29*v)+.41*sin(30*a-.31*v))
            y=hem+2.666*v+.113*sin(a+.613)+.057*cos(7*a+.469*v)
            return (w+ripple)*sin(a),y,(1.016+.09*spread+ripple)*cos(a)
        hanging(s,kilt,7 if s.low else 14,38 if s.low else 86,
                lambda i,j:tint(cloth,.984+.132*cos(j*(3 if s.low else 1.311)+.022*i)))
        for v in [.024,.073,.161,.94]:
            bands(s,[kilt(i/64,v) for i in range(65)],'9d572c' if v==.073 else gold,.041)
        if not nile:
            for i in range(14):
                a=(i+.5)/14
                bands(s,[kilt(a,v) for v in (.158,.471,.762,.936)],'4c2921',.043)
                s.orb(kilt(a,.212),(.061,)*3,brass,7)
    # Fluted dome and crest above the fixed helmet brim.
    if not duo:
        s.use('head')
        for j in range(12):
            q=tau*j/12
            bands(s,[(w*sin(q),y,w*cos(q)) for y,w in [(9.61,.869),(9.879,.786),(10.12,.657),(10.397,.366),(10.528,.193)]],
                  'c39552',.033)
        for y,w in ((9.51,.894),(9.593,.891)):
            bands(s,[(w*sin(tau*i/31),y,w*cos(tau*i/31)) for i in range(32)],gold,.049)
    if nile and not guard:
        s.use('chest')
        # Plain ivory linen worn diagonally over the shoulder.
        def sling(u,v):
            x=-.958+1.814*v+.457*(u-.5)
            return x,7.618-2.384*v+.182*(u-.5),.181+1.001*sqrt(max(.123,1-(x/1.458)**2))+.045*sin(12*u+5*v)
        hanging(s,sling,18,10,lambda i,j:tint('e9d8b9',.954+.076*cos(j*1.153+.094*i)))
        for u in (.041,.944):bands(s,[sling(u,i/16) for i in range(17)],'be8b57',.029)
    for side,q in [('R',1),('L',-1)]:
        s.use('elbow'+side)
        a=(s.bones['elbow'+side][1]-s.origin)/s.size
        b=(s.bones['hand'+side][1]-s.origin)/s.size
        if guard or not duo:
            spindle(s,a.lerp(b,.597),a.lerp(b,.898),.34,'5c3321',.274,n=17)
        for v in ([.634,.821,.891] if guard or not duo else [.862,.936]):
            s.rod(a.lerp(b,v),a.lerp(b,v+.052),.355-.121*(v-.571),brass,n=16)
