"""Airframes, glazed canopies and articulated field kits for the flying units."""
from forge import *
from regalia import hanging

GLASS=enamel('203749','345470','7292a2','111e2b','213745','354962',metal=.84,finish=222)
RUBBER=enamel('262427','373335',metal=.12,finish=149)
SEAM=enamel('353638',metal=.68)
RIM=enamel('a79e8b',metal=.81)
PALE=enamel('d5ccae','f0e6d5',metal=.49,finish=233)

def wheel(s,p,r,axle,dark=False):
    q=V(p);x=V((1,0,0))
    spindle(s,q-.286*r*x,q+.286*r*x,r,RUBBER,n=24,roll=.239)
    for f in (-1,1):
        u=f*x
        if dark:spindle(s,q+u*.201*r,q+u*.324*r,.681*r,ink,n=21)
        jewel(s,q+.291*r*u,u,.632*r,'545453' if dark else RIM,'302e2a',7)
    spindle(s,q,axle,.207*r,steel,n=11)
    spindle(s,q+V((0,.142,0)),V(axle)+V((0,0,-.487)),.112*r,iron,n=10)
    spindle(s,q,q*.44+V(axle)*.56,.213*r,iron,n=14)
    if dark:
        # Recessed hub, double tyre shoulder and a fork that follows the axle.
        for f in (-1,1):
            socket=q+f*x*r*.351
            spindle(s,q+f*x*r*.224,socket,.341*r,'8b806a',.303*r,n=16)
            if not s.low:
                spindle(s,socket,socket+f*x*.018,.193*r,SEAM,n=12)
                spindle(s,socket+f*x*.015,socket+f*x*.047,.118*r,brass,n=10)
                for j in range(6):
                    a=j*tau/6
                    p=socket+r*V((f*.017,.405*cos(a),.405*sin(a)))
                    spindle(s,p,p+.019*f*x,.064*r,'b9aba2',n=7)
            if (V(axle)-q).length<.861:continue
            top=q.lerp(V(axle),.338)
            s.contour([(*socket,r*.147),(*(socket+V((0,r*.774,-.113))),r*.158),
                       (*(top+V((0,.133,0))),r*.118)],'665f51',10)
        if (V(axle)-q).length>1:
            for step in [.391,.457,.717,.804]:
                stem=q.lerp(V(axle),step)
                spindle(s,stem,stem.lerp(V(axle),.078),r*.295,'786e59' if step<.5 else steel,n=12)

def propeller(s,axis,p,size,index,parent,count=3,col='373638',tip='dfc368'):
    o=V(p);a=V(axis)
    s.joint(('rotor' if a.y else 'prop' if a.z else 'fan')+str(index),parent,p)
    spindle(s,o-.153*a,o+.158*a,.151,iron,.112,n=16)
    for n in range(count):
        angle=n*tau/count+(.397 if count==2 else .239 if s.key=='helicopter' and a.y else .434+index*1.365)
        if count==2 and s.key!='swarmdrone':angle+=.596 if index%2 else .186
        d=V((cos(angle),0,sin(angle))) if a.y else V((0,cos(angle),sin(angle))) if a.x else V((cos(angle),sin(angle),0))
        b=a.cross(d)
        if s.key=='helicopter' and a.y:
            # The root sleeves rotate with the painted blades. Fixed struts
            # beneath the hub finish below the lowest passing blade.
            spindle(s,o+d*.067,o+d*.574,.093,iron,.081,n=12)
            spindle(s,o+d*.341,o+d*.492,.113,SEAM,.099,n=14)
            s.orb(o+d*.265+a*.066,(.062,.058,.061),RIM,10)
        start=len(s.xyz)
        h=size*.026 if count<4 else size*.019
        root=.031 if count==2 else .06
        rows=[(root,.37,.01),(.179,.918,.066),(.417,1.221,.136),(.729,1.269,.538),
              (.846,1.121,.773),(.858,1.113,.789),(.931,1.038,.961),(.946,.984,.989),
              (.955,.976,.994),(1,.266,1.376)]
        def curve(x,y,z,q,j):
            dist,w,sweep=rows[j]
            return o+size*d*dist+h*b*(1.864*w*cos(q)+sweep)+a*(.024*sin(q)+h*.339*cos(q)*w)
        s.loft([(v,1,1) for v,_,_ in rows],col,10,warp=curve)
        # Paint the tip on the twisted foil itself. A flat decal detached
        # at grazing angles and was invisible from the underside.
        section=(len(s.xyz)-start)//len(rows)
        for i in range(start+5*section,start+7*section):
            s.colors[i]=tuple(round(v*65535) for v in rgb(tip))
        # Motion blur replaces the narrow blades only. The hub, sleeves
        # and bearings remain solid. Reduced motion draws the complete mesh.
        s.surface[start:]=[183]*(len(s.xyz)-start)
    spindle(s,o+a*.148,o+a*.331,.113,tint(steel,.7),.044,n=14)

def kit(s,number,swarm):
    x=.68 if not swarm else .039
    y=.018;z=2.525 if not swarm else -.266
    base='station'+str(number)
    k='504b2a' if number%2==0 else '534b29'
    s.joint(base,'root',(x,y,z))
    b=s.box;r=s.rod
    for j,(h,w,d,c) in enumerate([(.553,3.381,2.213,k),(1.097,3.46,2.277,'333125'),(1.274,3.402,2.241,'554d2c')]):
        shell(s,(x,y+h,z),(w,1.053 if not j else .226,d),c,cut=.273,curve=.298)
    for f in (-1,1):
        for v in [-.98,.98]:
            a=x+(1.368 if v>0 else -1.368)
            shell(s,(a,y+.633,z+.781*f),(.794,1.223,.817),tint(k,1.028),cut=.501,curve=.438)
            shell(s,(a,y+.844,z+.784*f),(.802,.131,.827),SEAM,cut=.123,curve=.428)
            for h in (.174,1.193):
                shell(s,(a,y+h,z+.784*f),(.798,.076,.822),tint(k,1.131),cut=.131,curve=.414)
            if not s.low:
                for h in (.298,1.048):
                    s.orb((a,y+h,z+1.196*f),(.047,.043,.029),SEAM,8)
            s.line([(x+v,y+.077,z+1.104*f),(x+v,y+1.362,z+1.143*f),(x+v,y+1.446,z+1.053*f),
                    (x+v,y+1.449,z)],.057,SEAM,7)
            shell(s,(x+v,y+.681,z),(.112,1.369,2.288),SEAM,cut=.093)
            shell(s,(x+v,y+1.012,z+f*1.151),(.319,.413,.139),RIM,cut=.067)
            b((x+v,y+1.043,z+f*1.237),(.173,.203,.049),ink)
            for j in [0,1]:
                b((x+f*1.693,y+.193+.998*j,z+v),(.118,.208,.273),SEAM)
        for j in (-1,0,1):
            b((x+f*1.683,y+.562,z+j*.496),(.11,.796,.112),tint(k,1.319))
        if not s.low:
            for j in range(6):
                b((x+f*(.242+j*.24),y+1.398,z),(.057,.044,1.619),tint(k,1.541))
    s.line([(x-.332,y+.769,z+1.135),(x-.281,y+.469,z+1.235),
            (x+.281,y+.469,z+1.235),(x+.332,y+.769,z+1.135)],.078,SEAM,9)
    if swarm:
        shell(s,(x,y+.821,z+1.161),(1.346,.999,.12),SEAM)
        b((x,y+.825,z+1.22),(1.189,.838,.052),'217f97')
        for j in range(3):
            b((x-.309+.282*j,y+.807,z+1.264),(.141,.212+.178*j,.028),'65e9eb')
        return
    # A diagonal cable guard connects the back edge of the field terminal.
    for f in [-1,1]:
        s.line([(x+1.04*f,y+1.405,z-.574),(x+1.025*f,y+1.564,z-.657),
                (x+.818*f,y+1.843,z-.675)],.084,k,9)
    shell(s,(x,y+1.468,z),(2.023,.168,1.313),'24282b',cut=.312)
    if not s.low:
        for j in range(5):
            for i in range(12):
                if j==4 and i in (3,4,5,6,7):continue
                a=x-.854+i*.152+.027*sin(j*2)
                d=z-.498+j*.154
                b((a,y+1.569,d),(.126,.047,.119),'495054',bevel=.147)
                if j<4 and i<11:b((a-.008,y+1.595,d),(.038,.007,.027),'afb5b3')
        b((x-.057,y+1.569,z+.119),(.711,.049,.106),'464e50')
        b((x,y+1.561,z+.424),(.539,.024,.296),'3e4548')
        for j in range(4):
            b((x-.881,y+1.579,z+.304+.074*j),(.054,.021,.045),'4b97a5' if j%2 else '466975')
    y+=.124
    for f in [-1,1]:
        p=V((x+f*.797,y+1.739,z-.668))
        # Both field and close rigs keep a physical bracket below the lid.
        s.contour([(*(p+V((0,-.484,0))),.119),(*(p+V((0,-.249,0))),.104),(*p,.091)],SEAM,14)
        spindle(s,p-V((.221,0,0)),p+V((.221,0,0)),.13,iron,n=14)
        spindle(s,p+V((.197*f,0,0)),p+V((.253*f,0,0)),.095,brass,n=10)
    s.joint('monitor'+str(number),base,(x,y+1.739,z-.668))
    shell(s,(x,y+2.488,z-.668),(2.108,1.43,.232),'282828',cut=.122)
    spindle(s,(x-.541,y+1.807,z-.668),(x+.541,y+1.807,z-.668),.128,SEAM,n=14)
    shell(s,(x,y+2.514,z-.537),(1.847,1.137,.049),'244664',cut=.031)
    if not s.low:
        for j in range(8):
            X=x-.834+j*.238
            b((X,y+2.504,z-.507),(.011,1.078,.014),'39647d')
        for i in range(6):
            b((x,y+2.034+.178*i,z-.506),(1.809,.009,.013),'355b75')
        for i in range(19):
            t=i/18
            h=.055+.156*abs(sin(16*t)+.611*cos(38*t))
            b((x-.853+i*.026,y+2.062+h*.5,z-.493),(.019,h,.015),'4494ae')
        for f in [-1,1]:
            o=V((x+.898*f,y+2.403,z-.496))
            s.rod(o,o+V((0,.413,0)),.023,iron,n=7)
    if s.low:
        for j in range(3):b((x-.591+j*.519,y+2.411+j*.092,z-.498),(.286,.478-j*.057,.032),'5589a6')
    for i in range(4):
        q=tau*i/4
        s.line([(x+.417*cos(q),y+2.533+.417*sin(q),z-.483),
                (x+.542*cos(q),y+2.533+.542*sin(q),z-.483)],.019,'77c7de',5)
    for j in range(3):
        b((x-.686,y+2.939-j*.116,z-.481),(.294,.036,.014),'4c8396')
        b((x+.69,y+2.841-j*.169,z-.481),(.257,.096,.022),'53c4ee')
    s.line([(x+.361*cos(.19*i),y+2.491+.361*sin(.19*i),z-.486) for i in range(34)],.021,'3797c3',6)
    s.line([(x-.227,y+2.299,z-.473),(x+.106,y+2.561,z-.473),
            (x-.164,y+2.761,z-.473),(x-.227,y+2.299,z-.473)],.029,'57d7f2',6)

def twin(s,number,swarm):
    pod='pod'+str(number)
    y=[5.427,5.237,5.136,5.183][number] if swarm else 6.045
    z=-.526 if not swarm else -.08
    scout=s.key=='observationdrone'
    shellColor=enamel('918f84' if scout else 'a09883' if swarm else '9a917c',metal=.387)
    ivory=enamel('c2c0b6' if scout else 'bfb6a2',metal=.352,finish=227)
    l,r,b,o=s.loft,s.rod,s.box,s.orb
    s.joint(pod,'root',(0,y,z))
    # A short chin and sloping back give the upper and lower halves a
    # different profile. A gasket runs right around the split in the shell.
    hood=[(-2.193,.673,.431,-.101),(-2.097,.936,.598,-.006),(-1.738,1.143,.761,.09),
          (-1.143,1.266,.829,.13),(-.194,1.286,.826,.111),(.796,1.177,.772,.072),
          (1.436,.951,.676,.002),(1.998,.746,.558,-.111),(2.239,.647,.483,-.193)]
    def surface(a,v,offset=0):
        j=min(len(hood)-2,int(v*(len(hood)-1)))
        t=v*(len(hood)-1)-j
        p,w,h,r=[b*(1-t)+c*t for b,c in zip(hood[j],hood[j+1])]
        return V(((w+offset)*signed(sin(a),.673),y+r+(h+offset)*signed(cos(a),.517),z+p))
    rows=[(z+p,w,h,y+r) for p,w,h,r in hood]
    tube(s,rows,SEAM,power=.659,steps=52)
    for f in [-1,1]:
        def panel(u,v):
            return surface(f*u*1.723,v,.048)
        hanging(s,panel,8 if s.low else 32,8 if s.low else 23,
                lambda i,j:tint(shellColor,1.051+.066*sin(i*.422)-.053*j/(8 if s.low else 23)))
        s.line([panel(1,i/22) for i in range(23)],.056,'2c2b28',8)
        s.line([panel(.943,i/22) for i in range(23)],.021,'615744',6)
        for t in (.238,.749):
            s.line([surface(f*(.11+1.381*i/11),t,.062) for i in range(12)],.013,'736856',6)
        def ridge(u,v):
            return surface(f*u*.774,.079+.795*v,.096-.027*u)
        hanging(s,ridge,8 if s.low else 24,9,ivory)
        for t in (.146,.611,.886):
            s.line([ridge(i/10,t) for i in range(11)],.013,'8e836d',6)
        if not s.low:
            for t in (.124,.656,.848):
                o(ridge(.716,t),(.033,.018,.032),'736e61',8)
        if not s.low:
            s.line([ridge(.981,i/18) for i in range(19)],.02,'7f735f',6)
            # Rolled trim follows the hood from the vents to the front brow.
            s.line([surface(f*1.36,.173+.721*i/20,.062) for i in range(21)],.026,'9c7648',6)
            for i in range(7):
                t=.29+.063*i
                s.line([surface(f*(.851+j*.126),t+.004*j,.067) for j in range(4)],.034,'454338',6)
            for i in range(10):
                p=panel(.909,.058+.096*i)
                o(p,(.029,.027,.031),iron,8)
            for i in range(4):
                t=.126+.237*i
                a=1.967*f
                o(surface(a,t,.026),(.041,.042,.046),brass,9)
            s.line([surface(f*1.986,i/10,.017) for i in range(1,10)],.044,iron,8)
        for t in [.104,.842]:
            p=surface(f*1.582,t,.072)
            shell(s,p,(.211,.407,.228),'38332d',(-.209,0,.081*f),.211,.897)
            jewel(s,p+V((.109*f,0,0)),(f,0,0),.064,brass,iron,5)
        # Narrow blue flecks and paired ports distinguish the survey variant.
        if scout or swarm:
            v=.578 if swarm else .252
            hanging(s,lambda u,t:surface(f*(.666+.84*u),v+.034*t,.08),
                    3,8,'876c42' if swarm else '536e80')
    shell(s,(0,y-.201,z+2.196),(1.274,.647,.556),'34322f',(.136,0,0),.286,.916)
    for f in [-1,1]:
        jewel(s,(f*.323,y-.193,z+2.478),(0,0,1),.179 if not scout else .227,iron,GLASS,6)
        # The source painting shows a pair of broad discs, four landing
        # legs and a separate gimbal. The two booms meet at the spine.
        x=f*(2.51 if swarm else 3.781)
        v=z-.103
        root=V((f*1.03,y+.133,z+.061))
        hub=V((x,y+.348,v))
        # Keep the central tube recessed. The outer collars have a round
        # profile too, avoiding flashes of the inner corners through the skins.
        spindle(s,root,hub,.364,SEAM,.284,n=24)
        for pos,end,r0,r1,hue in ((0,.142,.516,.477,'383638'),
                (.12,.244,.469,.45,'897352'),(.229,.626,.438,.396,'857761'),
                (.613,.792,.393,.367,iron),(.776,.951,.379,.374,'423e36')):
            spindle(s,root.lerp(hub,pos),root.lerp(hub,end),r0,hue,r1,n=24,roll=.083,keep=True)
        for t,w,hue in ((.158,.483,brass),(.248,.464,RIM),(.561,.43,'403934'),(.641,.418,SEAM)):
            spindle(s,root.lerp(hub,t),root.lerp(hub,t+.038),w,hue,w-.004,n=23,roll=.037)
        for side in [-1,1]:
            offset=V((0,.311,.326*side))
            s.rod(root+offset,hub+offset*.773,.042,'3f3c35',n=8)
        s.line([root.lerp(hub,t)+V((0,.19,d)) for t,d in
                ((.053,.368),(.157,.476),(.265,.434),(.54,.399),(.741,.374),(.889,.345))],.027,'39372e',7)
        spindle(s,(x,y-.026,v),(x,y+.543,v),.646,iron,.569,n=23)
        for i in range(4):
            h=y+.057+i*.156
            spindle(s,(x,h,v),(x,h+.068,v),.647-.017*i,brass if i==3 else SEAM,n=20)
        spindle(s,(x,y+.527,v),(x,y+1.183,v),.521,SEAM,.411,n=22)
        spindle(s,(x,y+1.092,v),(x,y+1.196,v),.469,iron,.499,n=22)
        jewel(s,(x,y+1.193,v),(0,1,0),.297,iron,ink,8)
        spindle(s,(x,y+1.192,v),(x,y+1.394,v),.163,iron,.127,n=12,keep=True)
        b((x,y+.311,v+.516),(.257,.061,.077),'0addf5' if f<0 else 'ff9347')
        if not s.low:
            for i in range(12):
                q=tau*i/12
                p=V((x+.448*cos(q),y+.664,v+.448*sin(q)))
                r(p,p+V((-.029*cos(q),.39,-.029*sin(q))),.02,iron,n=5)
        propeller(s,(0,1,0),(x,y+1.455,v),1.635 if swarm else 2.654,
                  number*2+(f>0),pod,2,'3e3b3a','c6b889')
        s.use(pod)
        for sign in [-1,1]:
            path=[(.894*f,y-.207,z+1.108*sign),(1.507*f,y-.71,z+1.312*sign),
                  (1.921*f,y-1.531,z+1.744*sign),(2.176*f,y-2.271,z+2.063*sign)]
            s.contour([(*p,w) for p,w in zip(path,[.308,.277,.199,.209])],SEAM,16)
            for i in [1,2,3]:
                prev,tip=V(path[i-1]),V(path[i])
                t0,t1=((.318,.29),(.296,.223),(.223,.201))[i-1]
                spindle(s,prev.lerp(tip,.133),prev.lerp(tip,.849),t0,iron,t1,n=15,roll=.086)
                spindle(s,prev.lerp(tip,.727),prev.lerp(tip,.856),t1+.027,'383430',t1+.032,n=17)
            spindle(s,path[-1],V(path[-1])+V((0,-.19,0)),.236,ink,.239,n=16,keep=True)
            if not s.low:
                o(path[1],(.228,.226,.216),'282520',11)
                p=V(path[1])+V((.247*f,0,0))
                jewel(s,p,(f,0,0),.112,SEAM,brass,6)
                s.line([V(q)+V((.071*f,-.05,.141*sign)) for q in path],.044,'726851',6)
    # The yoke turns around the underbelly joint. The camera pitches
    # between its bearings, leaving the curved housing clear of the shell.
    spindle(s,(0,y-.679,z+1.151),(0,y-.949,z+1.151),.394,SEAM,.299,n=18)
    spindle(s,(0,y-.912,z+1.151),(0,y-1.051,z+1.151),.212,iron,.191,n=18)
    yaw='pan'+str(number)
    s.joint(yaw,pod,(0,y-1.026,z+1.151))
    spindle(s,(-.769,y-1.047,z+1.151),(.769,y-1.047,z+1.151),.106,SEAM,n=14)
    for f in [-1,1]:
        a=V((f*.777,y-1.048,z+1.151))
        b0=V((f*.862,y-1.992,z+1.151))
        spindle(s,a,b0,.091,iron,.104,n=14)
        spindle(s,(f*.737,y-1.928,z+1.151),(f*.941,y-1.928,z+1.151),.252,SEAM,.183,n=18)
        jewel(s,(f*.948,y-1.928,z+1.151),(f,0,0),.159,brass,iron,6)
    center=V((0,y-1.928,z+1.151))
    s.joint('optics'+str(number),yaw,center)
    shell(s,center,(1.163,1.212,1.122),'34322d',cut=.413,taper=.967,curve=.654)
    for f in [-1,1]:
        spindle(s,center+V((.501*f,0,0)),center+V((.771*f,0,0)),.181,iron,.136,n=12)
        jewel(s,center+V((.559*f,0,0)),(f,0,0),.21,iron,SEAM,7)
    for d,w,h,rim in [(0,.592,.394,'323535'),(.294,.634,.216,iron),
                      (.483,.581,.484,'1c2021'),(.667,.592,.197,iron),
                      (.791,.594,.103,'1a1b1e'),(.891,.593,.133,'0f151b'),
                      (1.017,.584,.056,'5e615a'),(1.067,.524,.077,'101013'),
                      (1.136,.413,.042,'03070d')]:
        spindle(s,center+V((0,0,d)),center+V((0,0,d+h)),w,rim,n=24)
    glass=center+V((0,0,1.179))
    o(glass,(.353,.352,.072),GLASS,22)
    o(glass+V((0,0,.037)),(.254,.246,.046),'0b121d',18)
    o(glass+V((-.109,.096,.082)),(.091,.062,.024),'77afdc',13)
    o(glass+V((-.074,.116,.086)),(.048,.036,.022),'f0e6d5',11)
    o(glass+V((.137,-.108,.076)),(.043,.051,.017),'315886',9)
    if not s.low:
        for r0,c0 in ((.56,'8a7960'),(.418,'526374')):
            s.line([glass+V((r0*cos(i*tau/32),r0*sin(i*tau/32),-.091 if r0>.45 else -.017))
                    for i in range(33)],.019,c0,6)
        for g in (-1,1):
            s.line([glass+V((.258*sin(g*.879+i*.162),.258*cos(g*.879+i*.162),.045))
                    for i in range(5)],.012,'7e9cab',5)
    if not s.low:
        for i in range(16):
            q=tau*i/16
            p=center+V((.573*sin(q),.573*cos(q),.562))
            r(p,p+V((0,0,.194)),.021,SEAM,n=6)
    factor=1.089 if swarm else 1.053
    s.size*=factor
    kit(s,number,swarm)
    s.size/=factor

def drones(s):
    swarm=s.key=='swarmdrone'
    layout=[(.179,0,-6.134),(4.907,0,-2.578),(.145,0,.834),(.589,0,7.23)]
    for i in range(4 if swarm else 1):
        s.origin=V(layout[i] if swarm else (0,0,0))
        s.size=.828 if swarm else 1.408
        twin(s,i,swarm)
        s.origin=V((0,0,0));s.size=1
    s.use('root')

def tube(s,rings,hue,x0=0,power=1,steps=40):
    # Elliptical sections run from the tail to the nose.
    def point(x,y,z,q,j):
        d,w,h,v=rings[j]
        return x0+w*signed(cos(q),power),v-h*signed(sin(q),power),d
    begin=len(s.xyz)
    s.loft([(z,w,h) for z,w,h,y in rings],hue,steps,warp=point)
    # The exposed upper skins bleach in the sun. Keep this in pigment
    # so the response of the alloy and the glazing stays view-dependent.
    if s.key in ('fighter','bomber','jetfighter','stealthfighter','stealthbomber','helicopter'):
        n=(len(s.xyz)-begin)//len(rings)
        for i in range(begin,len(s.xyz)):
            crown=-sin(tau*((i-begin)%n)/n)
            value=.939+.192*crown+.044*cos(1.187*((i-begin)//n))
            s.colors[i]=tuple(min(65535,round(channel*value)) for channel in s.colors[i])

def band(s,ring,hue,x0=0,thick=.025,power=1):
    z,w,h,y=ring
    tube(s,[(z-thick,w+.013,h+.014,y),(z+thick,w+.019,h+.016,y)],hue,x0,power,32)

def vane(s,f,sections,hue,vertical=False):
    # Camber is biased towards the leading edge, even at the wingtips.
    n=12 if s.low else 32
    def point(i,u,v):
        x,front,back,y,w=sections[i]
        z=back+u*(front-back)
        h=y+w*(v*(.639+.476*u)+.292*sin(pi*u))
        return (h*f,x,z) if vertical else (f*x,h,z)
    for i in range(len(sections)):
        for k in range(n):
            q=tau*k/n
            p=point(i,.5+.5*cos(q),sin(q))
            s.point(p,hue,(1.088 if k<n/2 else .784)+.087*sin(3*q+.47*i)+.039*cos(i*2.417))
            if i:
                a=len(s.xyz)-1;b=a+1 if k<n-1 else a+1-n
                poly=(a-n,a,b,b-n)
                s.faces.append(poly if (f>0)!=vertical else tuple(reversed(poly)))
    cap=tuple(range(len(s.xyz)-n,len(s.xyz)))
    s.faces.append(cap if (f<0)!=vertical else tuple(reversed(cap)))
    if s.low:return
    for i in range(1,len(sections)-1):
        u=sections[i][4]
        if u>.094 and i%2==0:
            s.line([point(i,.5+.5*cos(pi*k/14),sin(pi*k/14)) for k in range(15)],.011,tint(hue,.71),5)
    s.line([point(i,.073,.541) for i in range(len(sections))],.018,tint(hue,.657),6)
    s.line([point(i,.945,.463) for i in range(len(sections))],.017,tint(hue,1.177),5)

def cabin(s,at,width,height,length,rim,navy=False):
    x,y,z=at
    rows=[(-1,.11,.136),(-.87,.643,.557),(-.59,.923,.904),(-.284,.996,.986),(.116,1,1),
          (.494,.944,.931),(.781,.722,.641),(.963,.338,.306),(1,.101,.017)]
    rings=[(z+length*v,width*r,height*h,y) for v,r,h in rows]
    tube(s,rings,'345470' if navy else GLASS,x,.882,34)
    for j in [1,3,5,7] if not navy else [1,3,6]:band(s,rings[j],rim,x,.049,.865)
    for q in [-.913,-.076,1.052]:
        s.line([(x+width*r*sin(q),y+height*h*cos(q),z+length*v) for v,r,h in rows],.041,rim,7)
    for f in [-1,1]:
        s.line([(x+width*f*r,y+.019,z+length*v) for v,r,h in rows],.073,rim,8)
    if not s.low:
        for f in [-1,1]:
            s.line([(x+f*.706*width*r,y+.778*height*h,z+length*v) for v,r,h in rows[3:6]],.019,'9bafb6',6)

def roundel(s,p,normal,radius,dark=False):
    axis=V(normal).normalized();p=V(p)
    spindle(s,p-axis*.032,p+axis*.038,radius,'26384a' if dark else 'e6ddc5',n=22)
    e1=axis.cross(V((0,0,1))).normalized()
    e2=e1.cross(axis).normalized()
    c='ede7cf' if dark else '9c2825'
    for i in range(5):
        def point(k,m):
            q=tau*k/5
            return p+axis*.058+radius*m*(e1*cos(q)+e2*sin(q))
        s.panel([p+axis*.048,point(i-.5,.394),point(i,.937),point(i+.5,.394)],c)

def skin_stitch(s,sections,wing,tail,large,c):
    """Surface marks follow an ellipse or the camber of a particular wing."""
    spans=17 if not large else 24
    def rib(z):
        for (a,w,h,y),(b,v,k,l) in zip(sections,sections[1:]):
            if a<=z<=b:
                q=(z-a)/(b-a)
                return w+(v-w)*q,h+(k-h)*q,y+(l-y)*q
        return .05,.05,3
    def chord(x):
        for a,b in zip(wing,wing[1:]):
            if a[0]<=x<=b[0]:
                t=(x-a[0])/(b[0]-a[0])
                return [m+(n-m)*t for m,n in zip(a,b)]
        return wing[0]
    for f in [-1,1]:
        def skin(z,a,o=.009):
            w,h,y=rib(z)
            return (f*(w+o)*cos(a),y+(h+o)*sin(a),z)
        def foil(x,u,h=.008):
            _,front,back,y,w=chord(x)
            d=(sqrt(max(0,1-(2*u-1)**2))*(.639+.476*u)+.292*sin(pi*u))*w
            return (f*x,y+d+h,back+(front-back)*u)
        # Contrasting alloy on the leading edge and canvas aileron seam.
        for u,radius,hue in [(.915,.029,'a09776'),(.147,.024,'474633')]:
            s.line([foil(x,u,.007) for x,*_ in wing],radius,hue,7)
        if not s.low:
            for x,*_ in wing[1:-2]:
                s.line([foil(x,t/16,.009) for t in range(2,15)],.012,'776e54',5)
        if not s.low:
            for a in [-.448,.267,.651]:
                s.line([skin(z,a) for z,*_ in sections],.012,tint(c,.716),6)
            for j in range(11):
                z=sections[1][0]+j*(sections[-2][0]-sections[1][0])/10
                s.line([skin(z,-.61+.114*i,.006) for i in range(17)],.009,tint(c,.714),5)
                for i in range(7):
                    s.orb(skin(z+.043,-.537+.263*i,.013),(.019,.018,.018),RIM,7)
            for j in range(spans):
                x=1.451+j*(wing[-2][0]-1.451)/spans
                pts=[foil(x,.146+.817*i/10) for i in range(11)]
                if j%2==0:s.line(pts,.013,tint(c,.667),5)
                for i in [1,3,6,9]:
                    s.orb(pts[i],(.032,.019,.029),RIM,7)
            for u,col in [(.121,.586),(.149,1.117),(.746,.721),(.828,1.23)]:
                s.line([foil(x,u) for x,*_ in wing],.016,tint(c,col),6)
            for j in range(2):
                z=tail[0][1]-.617-j*.718
                for a in [.14,.47]:
                    s.orb(skin(z,a),(.05,.061,.062),iron,7)
        if large:
            for j in range(7):
                z=-3.671+j*.479
                p=V(skin(z,-.367,.011))
                s.box(p,(.036,.089,.268),'554f38',(.002,.121*f,.306*f))
            # The star is flanked by two narrow bars over the dark wing field.
            x=8.679
            for d in [-1,1]:
                p=V(foil(x+1.034*d,.501,.076))
                shell(s,p,(.931,.042,.776),'26384a',(0,0,.041*f),.08)
                s.box(p+V((0,.029,0)),(.767,.031,.553),'dedecf',(0,0,.041*f))
            roundel(s,foil(x,.491,.047),(-.041*f,1,0),.764,True)
        else:
            for j in range(3):
                x=2.449+.241*j
                p=V(foil(x,.214))
                s.box(p,(.189,.041,.643),'504c36',(.127,.043*f,.049*f))
        tip=V(foil(wing[-2][0]-.117,.634,.013))
        s.orb(tip,(.079,.036,.131),'af3123' if f<0 else '316c69',9)

def spinner(s,x,p,large):
    """Beaded running rings, a recessed hub, dished fairing and fasteners."""
    y=2.843 if large else 2.884
    w=.761 if large else .886
    for a,r,hue,h in [(-.39,1.046,'4e4b39',.283),(-.137,1.018,'989378',.077),
                       (-.064,1.0,'767256',.108),(.039,.904,'2b2b27',.029)]:
        spindle(s,(x,y,p+a),(x,y,p+a+h),r*w,hue,r*w*.991,n=29)
    for j in range(14):
        q=tau*j/14
        v=V((x,y,p+.043))
        offset=V((cos(q)*w,sin(q)*w,0))
        s.rod(v+offset*.236,v+offset*.756,.084,iron,.113,n=8)
        s.orb(v+offset*.942,(.038,.039,.034),RIM,7)
    spindle(s,(x,y,p+.021),(x,y,p+.247),.193,iron,.159,n=18)

def squadron(s,f,wing,fin=None):
    """Paint narrow panels directly on the foil at each station break."""
    bomber=s.key=='bomber'
    piston=s.key in ('fighter','bomber')
    flat=s.key=='stealthbomber'
    stealth=s.key.startswith('stealth')
    ice='9dacb6' if stealth else 'eee7d2'
    stripe='556678' if stealth else 'd89c31' if piston else 'c45335'
    def band(rows,lo,hi,t0,t1,hue,vertical=False):
        # Split a stripe on wing kinks. Match the camber used by vane().
        for a,b in zip(rows,rows[1:]):
            l=max(lo,a[0]);r=min(hi,b[0])
            if l>=r:continue
            def point(x,t):
                k=(x-a[0])/(b[0]-a[0])
                _,head,tail,h,w=[p+(q-p)*k for p,q in zip(a,b)]
                u=sqrt(max(0,1-(2*t-1)**2))
                y=h+w*(u*(.639+.476*t)+.292*sin(pi*t))+.019
                return (y*f,x,tail+t*(head-tail)) if vertical else (f*x,y,tail+t*(head-tail))
            n=5 if s.low else 13
            for j in range(n):
                u=t0+(t1-t0)*j/n;v=t0+(t1-t0)*(j+1)/n
                s.panel([point(l,u),point(l,v),point(r,v),point(r,u)],hue)
    end=wing[-1][0]
    x=end*(.856 if not flat else .692)
    width=.527 if piston else .412
    band(wing,x,x+width,.077,.943,stripe)
    band(wing,x-.269,x-.098,.079,.936,ice)
    if not bomber and not flat:
        band(wing,x-.681,x-.548,.093,.911,ice)
    if fin:
        front=fin[-1][0]-.358
        band(fin,front-.15,front+.114,.09,.914,stripe,True)
        band(fin,front-.388,front-.238,.107,.891,ice,True)
        if piston:
            # A vertical chevron on each side of the tail.
            for j in range(5):
                h=front-1.389+j*.16
                mid=.227+abs(j-2)*.096
                band(fin,h,h+.169,mid,mid+.168,ice,True)
    lamp=wing[-2]
    s.orb((f*(lamp[0]-.134),lamp[3]+.062,lamp[1]-.165),(.119,.086,.153),
          'cf3025' if f<0 else '3ab191',10)
    if s.key=='jetfighter':
        # Slender external tanks with a paired stabilizer and visible mounts.
        a=f*4.61
        shell(s,(a,2.256,-2.181),(.176,.564,1.523),'485768',cut=.17,taper=1.82,curve=.394,steps=12)
        tube(s,[(-4.487,.046,.048,1.934),(-4.052,.214,.214,1.934),
                (-3.43,.347,.347,1.934),(-1.012,.352,.352,1.934),
                (-.412,.271,.271,1.934),(.166,.086,.086,1.934),(.224,.043,.043,1.934)],
             'aebec5',a,steps=18)
        for q in [-1,1]:
            s.panel([(a,1.931,-3.241),(a+.58*q,2.117,-3.911),
                     (a+.553*q,2.119,-4.209),(a,1.931,-4.278)],'637d8b')
        spindle(s,(a,1.934,-.989),(a,1.934,-.828),.358,stripe,.352,n=17)
    elif flat:
        # Dark triangular airbrakes and a pale sawtooth hinge line.
        for j in range(6):
            a=5.6+j*.836
            band(wing,a,a+.674,.139,.284,'262e37')
            band(wing,a,a+.692,.286,.322,'8d99a7')
    elif s.key=='stealthfighter':
        for j in range(5):
            a=3.81+j*.303
            band(wing,a,a+.209,.212,.253,ice)
    elif s.key=='fighter':
        roundel(s,(4.697*f,2.885,.552),(-.034*f,1,0),.632)
        for j in range(2):
            a=f*(3.386+.302*j)
            spindle(s,(a,2.48,2.026),(a,2.48,2.853-.17*j),.089,SEAM,.066,n=9)
            spindle(s,(a,2.48,2.798-.17*j),(a,2.48,2.913-.17*j),.091,RIM,.068,n=8)

def airframe(s,large):
    c=enamel('696648' if large else '5d6346',metal=.476,finish=231)
    bottom=enamel('aca58a',metal=.624)
    b,o,r=s.box,s.orb,s.rod
    s.use('root')
    if large:
        sections=[(-9.22,.149,.383,3.718),(-8.626,.369,.533,3.61),(-6.976,.65,.711,3.381),(-4.711,.837,.911,3.126),
           (-1.786,1.069,1.112,2.949),(.511,1.203,1.171,2.927),(2.311,1.239,1.228,2.937),(4.092,1.261,1.221,2.891),
           (5.636,1.133,1.086,2.781),(6.837,.894,.897,2.631),(7.372,.551,.587,2.483),(7.534,.274,.296,2.448)]
        wings=[(.416,3.776,-1.247,2.753,.378),(2.711,3.59,-1.219,2.743,.331),(5.637,3.18,-1.081,2.826,.289),
             (8.144,2.703,-.964,2.897,.232),(10.123,2.292,-.897,3.01,.171),(11.228,1.934,-.743,3.069,.112),
             (11.761,1.421,-.514,3.103,.073),(12.013,.847,-.237,3.148,.044),(12.121,.392,.211,3.141,.031)]
        fin=[(3.421,-3.469,-9.068,0,.226),(4.16,-5.114,-9.156,0,.229),
             (4.336,-5.931,-9.178,0,.214),(4.96,-6.596,-9.136,0,.191),
             (5.817,-7.153,-9.112,0,.156),(6.449,-7.557,-8.956,0,.111),
             (6.729,-7.996,-8.773,0,.065),(6.797,-8.257,-8.64,0,.034)]
        tail=[(.061,-5.337,-9.121,3.713,.194),(2.193,-5.574,-9.06,3.753,.146),
              (4.214,-6.097,-9.038,3.791,.097),(4.914,-6.369,-8.799,3.804,.063),
              (5.232,-6.89,-8.597,3.812,.047),(5.339,-7.147,-8.442,3.824,.025)]
    else:
        sections=[(-7.681,.163,.274,3.196),(-6.684,.241,.467,3.168),(-4.659,.476,.694,3.079),
            (-2.451,.698,.838,3.026),(-1.131,.887,.964,2.957),(.433,1.012,1.051,2.889),
            (1.869,.977,1.018,2.834),(3.222,1.016,.981,2.868),(4.355,.948,.958,2.89),(4.731,.883,.869,2.884)]
        wings=[(.217,2.685,-1.279,2.331,.381),(2.062,2.559,-1.326,2.371,.334),(4.06,2.211,-1.149,2.491,.295),
               (5.806,1.917,-.92,2.649,.197),(7.144,1.49,-.536,2.739,.136),(7.547,1.196,-.298,2.767,.092),
               (7.814,.867,-.038,2.78,.056),(7.912,.56,.232,2.798,.041)]
        fin=[(2.719,-4.513,-7.591,0,.193),(3.442,-4.662,-7.641,0,.201),(4.261,-5.212,-7.69,0,.173),
             (5.169,-5.499,-7.612,0,.144),(5.581,-5.787,-7.436,0,.121),
             (5.76,-6.12,-7.119,0,.094),(5.798,-6.44,-6.839,0,.043)]
        tail=[(.088,-4.038,-6.267,3.101,.176),(1.121,-4.226,-6.266,3.143,.152),
              (2.227,-4.679,-6.119,3.201,.102),(2.933,-5.08,-5.781,3.242,.063),(3.048,-5.43,-5.607,3.242,.039)]
    if not large:tail=[(x,front-.886,rear-1.133,y,w) for x,front,rear,y,w in tail]
    tube(s,sections,c)
    skin_stitch(s,sections,wings,tail,large,c)
    tube(s,[(z,w*.926,h*.777,y-h*.255) for z,w,h,y in sections[1:-1]],bottom)
    for j,part in enumerate(sections[1:-1]):
        if j%2==0:band(s,part,tint(c,.811))
    vane(s,1,fin,c,True)
    for f in [-1,1]:
        vane(s,f,wings,c)
        vane(s,f,tail,c)
        squadron(s,f,wings,fin)
        if large:
            roundel(s,(.828*f,3.132,-4.706),(f,.064,-.074),.633,True)
            for n in range(4):
                b((f*(.811+.036*n),3.462,-4.179+n*.511),(.134,.324,.279),GLASS,(0,.102*f,0))
            for n in [-1,1]:
                b((.843*f,3.109,-4.697+n*.996),(.071,.442,.816),'273647',(0,.104*f,0))
                b((.892*f,3.104,-4.698+n*.986),(.041,.242,.674),'d5ccae',(0,.104*f,0))
            for j in range(2):
                x=f*(3.25+3.181*j)
                d=.271*j
                nacelle=[(-.811,.231,.191,2.628),(-.184,.483,.512,2.648),(1.843,.695,.712,2.754),
                         (2.974-d,.816,.811,2.829),(4.006-d,.801,.8,2.831),(4.209-d,.69,.713,2.849)]
                tube(s,nacelle,c,x)
                band(s,(3.561-d,.823,.823,2.831),'c79338',x,thick=.159)
                for ring in nacelle[3:]:band(s,ring,SEAM,x)
                spinner(s,x,4.234-d,True)
                propeller(s,(0,0,1),(x,2.837,4.402-d),1.512,j+2*(f>0),'root',3)
                s.use('root')
            wheel(s,(3.234*f,.648,2.049),.609,(3.217*f,2.478,2.475))
            shell(s,(f*3.453,1.81,2.126),(.097,1.184,.744),bottom,(.124,0,.064*f),.216)
        else:
            wheel(s,(2.751*f,.663,1.724),.628,(2.417*f,2.317,1.221))
            shell(s,(f*2.386,1.583,1.396),(.126,1.691,.57),'777560',(-.328,0,.231*f),.11,.769,.613)
            spindle(s,(2.751*f,.644,1.724),(2.314*f,2.349,1.21),.087,RIM,n=11)
            for i in range(6):
                z=1.792+i*.344
                spindle(s,(.963*f,3.106,z), (1.164*f,3.054,z-.173),.097,'605346',.081,n=10)
    if large:
        cabin(s,(0,3.633,4.361),1.096,.806,1.528,c)
        cabin(s,(0,2.64,6.586),.886,.773,1.193,c)
        cabin(s,(0,4.023,1.973),.538,.476,.631,iron)
        wheel(s,(0,1.943,-6.915),.289,(0,3.183,-6.855))
    else:
        cabin(s,(0,3.611,-.063),.679,.886,1.357,'8f9182')
        # A rigid mast and tensioned radio wire are anchored behind the canopy.
        s.rod((0,3.615,-1.557),(0,4.62,-1.713),.063,iron,.039,n=8)
        s.line([(0,4.607,-1.713),(0,4.965,-4.233),(0,5.521,-6.153)],.018,SEAM,6)
        band(s,(4.127,.995,.988,2.894),'db9d3d',thick=.195)
        spinner(s,0,4.913,False)
        wheel(s,(0,1.917,-6.344),.266,(0,2.734,-6.231))
        propeller(s,(0,0,1),(0,2.889,5.272),2.517,0,'root')
        s.orb((0,2.889,5.421),(.389,.389,.387),'343334',22)
        jewel(s,(0,2.889,5.718),(0,0,1),.173,iron,steel,7)

def fly(s):
    if s.key in ('observationdrone','drone','swarmdrone'):drones(s)
    elif s.key in ('bomber','fighter'):airframe(s,s.key=='bomber')
    elif s.key=='helicopter':helicopter(s)
    else:jets(s)


def windscreen(s,x,y,z,w,h,d,rim,glass,flat=False):
    """A low, raked canopy with a separate rail and a raised, swept bow."""
    rows=[(-1,.26,.13),(-.83,.714,.586),(-.617,.921,.827),(-.383,.993,.981),(-.154,1,1),
          (.164,.907,.911),(.394,.813,.762),(.664,.617,.487),(.867,.368,.219),(1,.091,.044)]
    def point(i,q,edge=0):
        a,b,c=rows[i]
        top=sin(q*pi)**(.82 if s.key=='stealthbomber' else .971)
        return (x+(w*b+edge)*signed(cos(q*pi),.914),y+(h*c+edge)*top,z+a*d)
    def patch(u,v):
        p=v*(len(rows)-1)
        i=min(len(rows)-2,int(p))
        return V(point(i,u)).lerp(V(point(i+1,u)),p-i)
    n=len(rows)
    # Reflect a broad sky band across both sides of the continuous canopy.
    start=len(s.xyz)
    hanging(s,patch,n-1,24,glass)
    for i in range(start,len(s.xyz)):
        u=(i-start)%25/24;v=(i-start)//25/(n-1)
        glint=math.exp(-((abs(u-.5)-.179-.077*v)/.091)**2)
        sky=(.037+.121*glint)*sin(pi*v)
        s.colors[i]=tuple(min(65535,round(channel+sky*65535*t))
                          for channel,t in zip(s.colors[i],(.718,.912,1.113)))
    for j in [0,n-1]:
        s.panel([point(j,i/20) for i in range(21)],rim)
    for i in [0,1]:
        s.line([point(j,i,.021) for j in range(n)],.044,rim,7)
        s.line([point(j,i,.037) for j in range(n)],.021,SEAM,7)
    for side in [0,1]:
        seal='b49665' if s.key=='stealthfighter' else '7a6645'
        sill=[point(i,.944 if side else .056,.036) for i in range(n)]
        s.line(sill,.024,seal,7)
        s.line([V(p)-V((0,.048,0)) for p in sill],.041,SEAM,8)
        if not s.low:
            for j in range(1,n-1):
                s.orb(V(sill[j])+V((.028*(1-2*side),-.014,0)),(.023,.024,.029),RIM,7)
    for i in ([1,6,8] if flat else [1,6,9]):
        s.line([point(i,j/20,.027) for j in range(21)],.046,SEAM,8)
        s.line([point(i,j/20,.064) for j in range(21)],.026,
               'ac986f' if s.key=='stealthfighter' else rim,8)
        if not s.low:s.line([V(point(i,j/20,.041))+V((0,0,.036)) for j in range(21)],.012,SEAM,6)
    for k in ([.341,.659] if flat else [.269,.731]):
        s.line([point(i,k,.019) for i in range(5 if flat else 6,n)],.027,rim,7)
    if not s.low:
        s.line([point(i,.686,.019) for i in range(2,5)],.017,'b0a16e' if glass=='614524' else '627288',6)

def airfoil_finish(s,f,wing,flat,twin,c,edge):
    """Panel borders terminate on the camber of the wing rather than floating."""
    def crown(x,t,r=.012):
        for a,b in zip(wing,wing[1:]):
            if a[0]<=x<=b[0]:
                k=(x-a[0])/(b[0]-a[0])
                _,front,rear,y,w=[u+(v-u)*k for u,v in zip(a,b)]
                h=w*(sqrt(max(0,1-(2*t-1)**2))*(.639+.476*t)+.292*sin(pi*t))
                return (f*x,y+h+r,rear+(front-rear)*t)
        raise ValueError('Panel outside wing')
    first=wing[0][0]+.001
    end=wing[-1][0]-.001
    n=23 if flat else 15
    shade=tint(c,.576)
    for u in [.118,.195,.801,.929]:
        s.line([crown(x,u) for x,*_ in wing],.021 if u<.12 else .014,
               shade if u<.838 else edge,6)
    # A narrow cap follows each span station, even on the cranked tips.
    for a,b in zip(wing,wing[1:]):
        x0=a[0];x1=b[0]
        s.panel([crown(x,t,.009) for x,t in
                 ((x0,.857),(x1,.857),(x1,.91),(x0,.91))],tint(c,1.142))
    if s.low:return
    for j in range(n):
        x=first+(end-first)*(j+.314)/n
        if j%2==0:
            s.line([crown(x,.15+.767*k/18,.002) for k in range(19)],.011,shade,6)
            for u in [.203,.421,.539,.664,.806]:
                s.orb(crown(x+.059,u),(.017,.012,.024),edge,6)
        for t in [.106,.861]:
            s.line([crown(x,t),crown(x+.141,t+.026),crown(x+.233,t+.002)],.011,edge,6)
    for i in range(4 if not flat else 8):
        x=first+(end-first)*(.283+.08*i)
        s.line([crown(x-.111,.126),crown(x,.051),crown(x+.111,.124)],.016,shade,6)
    if not flat:
        s.line([crown(x,.719,.025) for x in (2.638,3.026,3.781,4.15)],.014,RIM,7)
        if not twin:
            p=V(crown(end-.136,.39))
            s.orb(p+V((0,.009,.003)),(.098,.051,.16),'6a9a81' if f>0 else 'b1392f',9)

def nacelles(s,f,c,edge):
    # The shoulder rolls up out of the wing and curves into a recessed inlet.
    def hump(u,v):
        t=pi*u
        x=2.644+1.498*signed(cos(t),.774)*(1-.193*v)
        z=-3.814+6.633*v+.289*f*cos(t)*v
        y=2.493+.127*v+sin(t)**.758*(.659+.169*v)*(.361+.639*sin(v*1.651))
        return (f*x,y,z)
    hanging(s,hump,22,27,c)
    s.line([hump(.043,i/22) for i in range(23)],.034,edge,8)
    s.line([hump(i/24,1) for i in range(25)],.044,'84888c',8)
    def ramp(u,v):
        p=V(hump(u,1))
        return p.lerp(V((f*(2.694+.962*cos(pi*u)),2.546,2.283)),v)
    hanging(s,ramp,7,24,'141921')
    s.line([hump(t,1) for t in [0,1]],.035,edge)
    if not s.low:
        for i in range(3):
            x=f*(1.421+i*.211)
            shell(s,(x,2.61,-3.237),(.144,.129,.381),SEAM,(.14,.22*f,0),.134)
    shell(s,(2.962*f,2.641,-2.697),(2.061,.279,2.118),'242832',(.079,0,0),.223,.929,.346)

def jets(s):
    key=s.key
    flat=key=='stealthbomber'
    twin=key=='stealthfighter'
    c=enamel('3e454f' if flat else '444d57' if twin else '56758b',metal=.602 if twin else .661)
    goldglass=enamel('614524',metal=.743,finish=212)
    contour=enamel('64696e' if flat else '59616c' if twin else 'a2bcca',metal=.68)
    b,o,r=s.box,s.orb,s.rod
    s.use('root')
    if flat:
        tube(s,[(-4.661,.136,.11,2.343),(-3.811,1.287,.304,2.466),(-2.076,2.547,.639,2.563),
                (.513,2.264,.933,2.733),(2.637,1.899,.965,2.746),(4.21,1.461,.735,2.681),
                (5.118,1.192,.511,2.521),(6.357,.433,.214,2.381),(6.897,.099,.029,2.304)],c,power=.715)
        wing=[(.005,6.894,-4.28,2.28,.53),(2.179,5.042,-3.232,2.382,.517),(3.691,3.718,-4.236,2.474,.427),
              (5.051,2.597,-3.304,2.487,.344),(6.613,1.156,-4.507,2.502,.306),(8.436,-.286,-3.942,2.491,.236),
              (10.224,-1.856,-5.429,2.467,.159),(12.316,-3.624,-5.615,2.406,.083),(13.861,-5.228,-5.795,2.267,.042)]
        for f in (-1,1):
            vane(s,f,wing,c)
            airfoil_finish(s,f,wing,True,False,c,contour)
            squadron(s,f,wing)
            nacelles(s,f,c,contour)
            s.line([(x*f,y,z) for x,z,w,y,h in wing],.049,contour,7)
            wheel(s,(3.013*f,.511,-1.952),.49,(3.011*f,2.29,-1.745),True)
            wheel(s,(3.471*f,.511,-1.952),.49,(3.429*f,1.076,-1.745),True)
            for dx in (3.013,3.471):
                wheel(s,(dx*f,.491,-1.107),.465,(dx*f,1.325,-1.621),True)
            spindle(s,(3.01*f,.968,-1.438),(3.28*f,1.441,-1.334),.118,iron,.14,n=14)
        windscreen(s,0,3.037,4.174,1.194,.902,1.413,contour,'111e2b',True)
        for f in [-1,1]:
            wheel(s,(.142*f,.454,4.858),.438,(.148*f,2.212,4.541),True)
        return
    loft=[(-6.548,.876,.602,2.622),(-5.61,1.219,.844,2.647),(-3.045,1.524,.871,2.576),
       (-1.113,1.655,.896,2.619),(1.039,1.484,.888,2.619),(2.288,1.152,.782,2.612),
       (3.442,.913,.702,2.582),(4.733,.758,.608,2.536),(5.791,.652,.492,2.563),
       (6.982,.412,.332,2.586),(8.047,.064,.049,2.632)]
    if twin:
        loft=[(z,w*(1.17 if z<5 else 1),h*(1.096 if z<5 else 1),y) for z,w,h,y in loft]
    tube(s,loft,c,power=.582 if twin else .768)
    tube(s,[(d,w*.886,h*.622,y-.431*h) for d,w,h,y in loft[:-1]],'687686',power=.649)
    for j in [1,5,7,8]:band(s,loft[j],tint(c,1.091),thick=.021,power=.591 if twin else .768)
    if twin:
        wing=[(.56,4.473,-5.371,2.729,.384),(2.338,2.593,-5.836,2.619,.346),
              (4.687,.07,-3.674,2.576,.237),(6.705,-1.711,-3.704,2.596,.167),
              (6.91,-1.583,-3.119,2.52,.069)]
        fin=[(2.611,-1.922,-5.931,1.824,.198),(3.47,-2.579,-5.854,2.231,.157),
             (5.722,-4.16,-5.363,3.292,.112),(5.896,-4.298,-5.357,3.358,.059)]
    else:
        wing=[(.47,3.671,-3.736,2.781,.399),(1.921,1.706,-3.618,2.836,.327),
              (4.063,-.539,-3.58,2.671,.244),(6.527,-2.667,-3.98,2.56,.154),
              (6.957,-3.031,-4.047,2.531,.053)]
        fin=[(2.581,-1.493,-6.143,0,.224),(3.593,-2.717,-6.135,0,.197),
             (5.488,-4.29,-6.543,0,.126),(6.481,-5.011,-6.916,0,.067)]
    for f in (-1,1):
        vane(s,f,wing,c)
        airfoil_finish(s,f,wing,False,twin,c,contour)
        squadron(s,f,wing,fin)
        if twin or f==1:
            rudder=enamel('393f49' if twin else '4e677c',metal=.81,finish=248)
            vane(s,f,fin,rudder,True)
            # Hinged fin inset with worn leading edge and a double trim line.
            for side in (-1,1):
                def rail(q):
                    angle=2*q-1
                    return [(f*(x+w*(side*sqrt(max(0,1-angle*angle))*(.639+.476*q)+.292*sin(pi*q)+.079*side)),
                             y,b+q*(a-b)) for y,a,b,x,w in fin]
                tone=tint(c,1.27)
                s.line(rail(.984),.031,tone,7)
                s.line(rail(.251),.024,tint(c,.61),7)
                if not s.low:
                    s.line(rail(.212),.013,tone,7)
                    for j in range(2):
                        s.line([V(rail(q)[-1]).lerp(V(rail(q)[-2]),.4+.47*j)
                                for q in [.036,.191,.381,.531,.796,.946]],.014,contour,8)
            for u in [.183,.951]:
                s.line([(f*(a+w*.871),y,z*(1-u)+h*u) for y,h,z,a,w in fin],.026,contour,6)
            x=f*fin[-1][3]
            s.rod((x,fin[-1][0],fin[-1][1]),(x,fin[-1][0],fin[-1][2]),.053,contour,n=8)
        vane(s,f,[(.631,-3.692,-7.069,2.584,.207),(1.767,-3.874,-7.01,2.619,.176),
                  (4.506,-5.634,-6.828,2.313,.071),(4.621,-5.818,-6.708,2.304,.041)],c)
        if twin:
            tube(s,[(-6.574,.621,.494,2.694),(-5.227,.916,.728,2.689),
                    (-2.576,1.164,.821,2.643),(1.337,.764,.621,2.559),
                    (3.71,.467,.312,2.356)],c,1.013*f,.518)
        s.line([(x*f,y,front) for x,front,back,y,w in wing],.039,contour)
        if twin:
            shell(s,(f*1.573,2.227,1.129),(1.454,1.295,3.857),c,(-.081,f*.088,0),.174,1.183,.261)
            shell(s,(f*1.683,2.217,3.012),(1.163,.927,.289),'13191f',(.296,.207*f,0),.107,.911,.261)
            s.line([(f*2.313,2.796,3.094),(f*1.709,2.894,3.36),(f*1.124,2.76,3.576)],.045,contour,7)
            tube(s,[(-5.239,.111,.186,2.838),(-4.639,.471,.325,2.914),
                    (.536,.56,.469,2.817),(1.769,.644,.391,2.786),(2.941,.484,.174,2.736)],c,1.376*f,.461)
        else:
            if f>0:
                shell(s,(0,1.796,.917),(2.194,1.055,3.792),contour,(-.087,0,0),.381,1.216,.714)
                shell(s,(0,1.821,2.846),(2.122,.888,.476),'1b2229',(.172,0,0),.277,1.118,.581)
            s.line([(f*.696,3.418,1.68),(f*.914,3.401,.136),(f*1.02,3.328,-1.686),
                    (f*1.083,3.227,-3.016),(f*.792,3.033,-5.793)],.026,contour,7)
            for j in range(2):
                p=V((f*3.346,2.493-j*.166,-1.759))
                shell(s,p,(.219,.31,2.016),c,(0,.048*f,0),.212,.761)
            tube(s,[(-3.987,.084,.076,2.09),(-3.11,.351,.316,2.054),
                    (-1.353,.483,.461,2.013),(.188,.413,.379,2.027),
                    (1.461,.149,.123,2.027),(1.696,.028,.024,2.026)],'73889c',3.343*f,steps=24)
        rear=2.416 if twin else 2.337
        wheel(s,((2.394 if twin else 1.876)*f,.485,-rear),.472,((1.366 if twin else 1.083)*f,2.449,.304-rear),True)
        shell(s,(f*(1.742 if twin else 1.484),1.539,.218-rear),(.108,1.044,1.009),contour,(.178,0,.456*f),.132,.794)
        if not s.low:
            for i in range(5):
                b((2.006*f,3.084,-1.386-.251*i),(.647,.051,.083),SEAM,(.046,.407*f,-.154*f))
    front=3.191 if twin else 2.532
    wheel(s,(0,.432,front),.421,(0,2.421,front+.283),True)
    windscreen(s,0,3.168 if twin else 3.116,3.512 if twin else 3.285,.873 if twin else .748,
               1.048 if twin else .985,1.896 if twin else 1.857,contour if twin else '74664a',
               '111e2b' if twin else goldglass,twin)
    for f in [-1,1]:
        for i in range(6):
            p=(f*(.913-.012*i),2.864,3.257+.197*i)
            o(p,(.023,.026,.028),RIM,7)
    for f in ([-1,1] if twin else [0]):
        p=V((1.055*f,2.631,-6.084))
        length=.897 if twin else 1.161
        for j in range(4):
            loc=p-V((0,0,j*.241))
            spindle(s,loc,loc-V((0,0,.254)),length*(.941-.071*j),'645b53' if j%2 else iron,length*(.918-.067*j),n=24)
        jewel(s,p-V((0,0,.98)),(0,0,-1),length*.747,SEAM,'da8051' if not twin else GLASS,10)
        if not s.low:
            for j in range(14):
                q=tau*j/14;v=V((cos(q),sin(q),0))*length
                s.line([p+v*.941,p+v*.787-V((0,0,.66)),p+v*.717-V((0,0,.971))],.031,iron,5)
    if not twin:
        spindle(s,(0,2.631,-7.003),(0,2.631,-7.197),.664,SEAM,.592,n=28)
        s.joint('trail','root',(0,2.631,-7.291))
        spindle(s,(0,2.631,-7.284),(0,2.631,-7.327),.536,'ff9347',.498,n=19)
        s.use('root')


def helicopter(s):
    c=enamel('69623c','747445',metal=.472,finish=228)
    light=enamel('969067',metal=.571)
    dark=enamel('393824',metal=.451)
    b,o,r=s.box,s.orb,s.rod
    s.use('root')
    # A single family of cross sections defines skin, window seals, cockpit
    # glass and frame. Door panels stay flush with the double-curved cabin.
    body=[(-4.769,.729,.743,2.879),(-3.772,1.351,1.114,2.917),
          (-2.632,1.763,1.413,2.842),(-1.967,1.931,1.577,2.831),
          (-.122,2.012,1.647,2.791),(1.642,2.037,1.662,2.783),
          (2.804,1.99,1.633,2.769),(3.668,1.929,1.612,2.741),
          (4.271,1.869,1.409,2.621),(4.918,1.747,1.132,2.482),
          (5.318,1.659,.964,2.379),(5.581,1.521,.875,2.331),
          (5.802,1.471,.884,2.327),(6.093,1.31,.832,2.323),(6.361,1.06,.687,2.308),
          (6.574,.698,.476,2.289),(6.687,.348,.267,2.258),(6.731,.096,.073,2.256)]
    start=len(s.faces)
    count=24 if s.low else 72
    tube(s,body,c,power=.813,steps=72)
    # Omit two arcs between the same ribs on both levels of detail. The open
    # sliding doors expose a recessed floor and seats, including from behind.
    first=start+3*count
    s.faces[first:first+count]=[p for i,p in enumerate(s.faces[first:first+count])
                                 if abs(cos(tau*(i+.5)/count))<.707107]
    shell(s,(0,1.687,-1.027),(3.074,.216,2.028),'3b3930',cut=.174)
    shell(s,(0,3.941,-1.011),(2.778,.181,1.992),'262622',cut=.176)
    shell(s,(0,2.761,-1.99),(2.981,2.27,.133),'333127',cut=.146,taper=.906)
    shell(s,(0,2.71,-.081),(2.913,2.141,.121),'302c26',cut=.176)
    for f in [-1,1]:
        shell(s,(f*.637,2.134,-1.027),(.914,.226,1.337),'5b5439',cut=.217)
        shell(s,(f*.181,2.779,-1.027),(.241,1.523,1.356),'403f2e',(0,0,.133*f),.223,.786)
        shell(s,(f*.148,3.549,-1.034),(.366,.287,.737),'4d4738',cut=.396)
        shell(s,(.633*f,1.919,-1.042),(.539,.391,.936),'36362f',cut=.104)
        for v in [-1.31,-.791]:
            spindle(s,(.86*f,1.713,v),(.886*f,2.046,v),.043,iron,n=8)
            s.line([(.231*f,3.368,v),(.373*f,2.845,v+.036),(.618*f,2.282,v)],.042,SEAM,6)
        s.rod((f*1.349,1.671,-1.832),(f*1.327,3.97,-1.812),.047,dark,n=9)

    def at(f,z,a,offset=.037):
        for (u,x,r,h),(v,w,k,t) in zip(body,body[1:]):
            if u<=z<=v:
                q=(z-u)/(v-u)
                width=x+(w-x)*q
                radius=r+(k-r)*q
                return V((f*(width+offset)*signed(sin(a),.813),
                          h+(t-h)*q+(radius+offset)*signed(cos(a),.813),z))
        raise ValueError('Glazing outside airframe')
    # Paint follows the actual cabin sections. The front panes meet the
    # low, rounded nose with a sweeping rubber gasket under the four panes.
    enamel('243749','253849','354a5b',metal=.781,finish=222)
    shell(s,(0,1.361,.326),(3.273,.531,6.598),dark,cut=.397,taper=1.076,curve=.587)
    shell(s,(0,1.569,5.03),(2.122,.471,1.767),dark,cut=.426,taper=.913,curve=.794)
    spindle(s,(0,1.627,5.089),(0,1.339,5.086),.487,SEAM,.398,n=16)
    jewel(s,(.364,1.463,5.267),(.514,-.339,.761),.118,iron,GLASS,8)
    for f in [-1,1]:
        def pane(u,v):
            # Tuck the ends around the front pillars. The lower edge is a
            # gently swept band just above the two small corner windows.
            angle=.018+(1.055+.509*v)*u-.047*sin(pi*u)
            top=3.741-.409*u*u
            sill=5.584-.592*u*u-.093*u
            z=top*(1-v)+sill*v-.04*sin(pi*v)
            return at(f,z,angle,.052)
        hanging(s,pane,15,21,'253849')
        def seal(func,hue,edge=.048):
            for u in [0,1]:
                ps=[func(u,i/16) for i in range(17)]
                s.line(ps,edge*1.151,dark,8)
                s.line([p+V((.021*f,.023,.017)) for p in ps],edge*.893,hue,8)
            for v in [0,1]:
                ps=[func(i/15,v) for i in range(16)]
                s.line(ps,edge*1.116,dark,8)
                s.line([p+V((.017*f,.014,.019)) for p in ps],edge*.813,hue,8)
        seal(pane,light,.047)
        if not s.low:
            for x in (.219,.787):
                s.line([pane(x+.046*t,.116+.423*t)+V((f*.011,.013,.013))
                        for t in (0,.25,.51,.766,1)],.019,'7694a4',6)
        s.line([pane(.582,i/16) for i in range(17)],.049,light,8)
        s.line([pane(.58,i/16)+V((f*.012,.021,.021)) for i in range(17)],.019,RIM,6)
        for t in [.032,.246,.518,.947]:
            o(pane(t,.033)+V((0,.031,.011)),(.038,.038,.038),RIM,9)
        # Slim arms and wipers lie directly on the wrap-around front glass.
        wiper=[pane(.117+.26*t,.94-.593*t)+V((f*.041,.049,.062)) for t in [0,.27,.51,.78,1]]
        s.line(wiper,.026,SEAM,7)
        s.line([wiper[0],pane(.137,.99)],.047,iron,9)
        s.line([pane(.144+i*.027,.302+.097*i/13)+V((.057*f,.054,.073)) for i in range(14)],.031,SEAM,7)
        if not s.low:
            for i in range(14):
                p=pane(.036+i*.067,.982)+V((.026*f,.026,.029))
                o(p,(.021,.02,.02),dark,7)
        def quarter(u,v):
            a=1.066+.64*v+.071*u*v+.047*sin(pi*u)
            z0=3.281
            edge=3.34+1.445*v
            return at(f,z0+(.982*(edge-z0))*u,a,.074)
        hanging(s,quarter,13,11,'213745')
        seal(quarter,light,.049)
        def chin(u,v):
            return at(f,4.791+1.179*u-.183*v,1.659+.626*v-.243*u,.058)
        hanging(s,chin,9,12,'111e2b')
        seal(chin,light,.038)
        for j in range(3):
            if j==2:
                def jamb(u,v,off):
                    return at(f,-1.967+1.845*u,pi*.25+v*pi*.5,off)
                for u in [0,1]:
                    hanging(s,lambda t,v:jamb(u,v,.062-.212*t),16,3,dark)
                    s.line([jamb(u,i/18,.034) for i in range(19)],.067,light,7)
                for v in [0,1]:
                    hanging(s,lambda u,t:jamb(u,v,.047-.274*t),4,11,dark)
                    s.line([jamb(i/12,v,.019) for i in range(13)],.048,light,7)
                shell(s,(1.95*f,2.033,-1.038),(.827,.214,2.403),c,cut=.261,curve=.472)
                s.contour([(1.856*f,2.406,-1.969,.053),(2.123*f,2.466,-1.976,.054),
                           (2.123*f,2.911,-1.923,.054),(1.88*f,2.969,-1.969,.053)],light,8)
                continue
            rear=[1.551,-.094][j]
            span=[1.743,1.586][j]
            def side(u,v):
                z=rear+span*u
                a=.836+(.862 if j==0 else .732)*v+.067*sin(pi*u)*v
                return at(f,z,a,.068)
            hanging(s,side,14,18,'213745' if j==0 else '243749')
            seal(side,light,.051)
            if j==0:
                s.line([side(.673,i/12) for i in range(13)],.047,light,9)
                s.line([side(.081,i/12) for i in range(13)],.063,dark,7)
            if j==1:
                for u in [.071,.733]:s.line([side(u,i/12) for i in range(13)],.087,c,8)
                s.line([side(v,.18) for v in [0,.27,.61,1]],.039,SEAM,7)
            def door(u,v):
                return at(f,rear+span*u,1.671+.63*v,.043)
            hanging(s,door,10,10,tint(c,[1.09,.923,1.021][j]))
            for u in [0,1]:
                s.line([door(u,i/9) for i in range(10)],.023,dark,6)
            s.line([door(u,.982) for u in [0,.32,.61,1]],.024,SEAM,7)
            dp=door(.241,.376)
            s.rod(dp,dp+V((.084*f,.032,.102)),.039,iron,n=7)
            s.rod(dp+V((.084*f,.032,.071)),dp+V((.073*f,.044,.374)),.043,light,n=9)
            if not s.low:
                for n in range(8):
                    o(door(.048+n*.126,.921),(.028,.029,.03),RIM,8)
        for h in [.562,.621]:
            s.line([at(f,-2.641+.283*i,h,.046) for i in range(22)],.034,dark,7)
        for a0 in [2.404,2.527]:
            s.line([at(f,-2.217+.251*i,a0,.039) for i in range(29)],.037,light,7)
        # Raised entry bar and riveted kick plate below the sliding door.
        a=V((f*2.072,1.606,1.569))
        b0=V((f*2.072,1.626,3.231))
        for p in [a,b0]:s.rod(p,p+V((-.637*f,.088,.051)),.061,SEAM,n=7)
        s.rod(a,b0,.069,light,n=7)
        # Outboard fairings sit between the skid stays. Their rounded
        # profiles carry the highlight into the shadow under the cabin.
        x=2.363*f
        spindle(s,(x,1.814,-1.761),(x,1.811,1.454),.49,c,.511,n=28)
        for z0 in [-1.563,1.032,1.368]:
            spindle(s,(x,1.806,z0),(x,1.806,z0+.143),.531,dark,n=23)
        jewel(s,(x,1.816,1.481),(0,0,1),.511,SEAM,'22212a',11)
        for k in range(6):
            a=k*tau/6
            o((x+.188*cos(a),1.813+.188*sin(a),1.653),(.076,.079,.027),'0f1117',9)
        for z0 in [-1.139,.736]:
            r((1.407*f,2.289,z0),(x,2.231,z0),.174,iron,.138,10)
        shell(s,(x,2.304,-.226),(.457,.218,2.514),c,cut=.279)
        for v in [-1.441,2.226]:
            r((1.123*f,1.304,v-.071),(1.913*f,.337,v+.211),.163,dark,n=11)
            s.line([(1.124*f,1.333,v-.132),(1.606*f,.983,v),(1.902*f,.348,v+.228)],.108,iron,10)
        s.contour([(1.886*f,.237,-2.948,.101),(1.886*f,.188,-2.311,.123),
                  (1.886*f,.173,.537,.126),(1.886*f,.173,3.571,.131),
                  (1.886*f,.274,4.027,.118),(1.867*f,.547,4.339,.058)],SEAM,14)
        # Rolled intake shrouds rise out of the roof on each side of the mast.
        side=1.017*f
        jacket=[(-3.195,.226,.303,4.379),(-2.913,.452,.451,4.409),(-2.56,.687,.603,4.437),
                (-2.097,.784,.656,4.486),(-1.831,.817,.704,4.501),(-.934,.834,.708,4.516),
                (.514,.793,.648,4.547),(1.264,.72,.622,4.523),(1.513,.66,.586,4.482),
                (1.651,.573,.548,4.464)]
        tube(s,jacket,c,side,.764,38)
        for i in (3,7):
            band(s,jacket[i],dark,side,.036,.764)
        spindle(s,(side,4.472,1.494),(side,4.474,1.861),.506,dark,.528,n=34)
        jewel(s,(side,4.471,1.867),(0,0,1),.562,dark,'131515',12)
        for i in range(9):
            z=-1.57+.197*i
            x=1.799*f
            s.line([(x,4.881,z-.079),(x+.056*f,4.684,z-.028),(x+.071*f,4.486,z),
                    (x+.032*f,4.196,z+.029)],.043,'282820',7)
        for i in range(7):
            q=.678+i*pi/20
            o((side+f*.815*signed(cos(q),.765),4.513+.696*signed(sin(q),.764),-.587),
              (.043,.047,.038),'878468',8)
        # Lip on the inner service panels and two curved runners along the step.
        for j in range(4):
            q=.857+.357*j
            s.line([at(f,-.187+.039*t,q,.044+.022*sin(pi*t)) for t in (0,.5,1)],.038,iron,7)
        s.contour([(1.251*f,.144,-2.38,.051),(1.521*f,.139,-2.57,.073),
                   (1.874*f,.16,-2.591,.07),(2.119*f,.223,-2.366,.061)],dark,8)
        # Recessed door rails and the stiffener along the cabin floor.
        s.line([at(f,z,.741,.072) for z in [-2.343,-1.976,-1.25,-.621,.814,1.536]],.071,dark,8)
        s.line([at(f,z,.724,.096) for z in [-2.341,-1.972,-1.241,-.617,.829,1.509]],.029,RIM,7)
        if not s.low:
            for i in range(12):
                p=at(f,-3.48+.113*i,1.797,.034)
                o(p,(.033,.031,.033),RIM,8)
            for i in range(5):
                p=at(f,1.849+i*.268,1.816,.068)
                s.rod(p,p+V((.031*f,-.214,-.056)),.031,SEAM,n=6)
        for i in range(4):
            s.line([at(f,-2.177-.184*i,1.099+.438*u/7,.037) for u in range(8)],.039,SEAM,6)
        # The small dark cheek panels and silver lip break up the nose in profile.
        def badge(u,v):
            q=1.347+.661*v+.096*sin(pi*u)*v
            return at(f,6.036+.402*u+.074*sin(pi*v),q,.056)
        hanging(s,badge,10,12,'2b2c27')
        seal(badge,dark,.028)
        s.line([at(f,6.087,.969+1.06*i/13,.042) for i in range(14)],.034,light,8)
        def bandage(q):
            return at(f,6.157-.64*cos(q),q,.033)
        s.line([bandage(i*pi/25) for i in range(22)],.021,dark,7)
        for i in range(7):
            o(bandage(.41+i*.298),(.034,.032,.034),RIM,8)
        jewel(s,at(f,6.342,1.316,.064),(.551*f,.161,.812),.111,SEAM,'8d825e')
        for q in (.526,2.499):
            s.line([at(f,5.576+.084*i,q,.019) for i in range(13)],.016,dark,7)
        for i in range(7):
            o(at(f,5.616+.139*i,.66,.028),(.032,.031,.031),RIM,8)
        p=V((1.324*f,1.118,3.448))
        s.rod(p,p+V((-.115*f,.517,0)),.074,dark,n=10)
        s.line([p,p+V((0,-.244,.188)),p+V((.021*f,-.287,.669))],.057,SEAM,7)
    tail=[(-9.921,.253,.332,3.957),(-9.239,.35,.449,3.879),(-8.639,.389,.485,3.81),
          (-7.682,.451,.518,3.687),(-6.916,.509,.609,3.509),(-5.231,.597,.731,3.168),
          (-4.545,.683,.837,3.082),(-3.416,.804,.966,2.991)]
    tube(s,tail,c)
    for i in [1,2,4,6]:
        band(s,tail[i],dark,thick=.053 if i<3 else .027)
    for side in (-1,1):
        s.line([(side*w*.841,y+.53*h,z) for z,w,h,y in tail],.031,light,6)
        if not s.low:
            for z,w,h,y in tail[1:-1]:
                for i in range(8):
                    angle=tau*i/8
                    o((side*(w+.012)*cos(angle),y+(h+.012)*sin(angle),z+.02),(.029,.031,.03),RIM,8)
        def fin(u,v):
            return side*(.124-.035*v),5.932+.213*v,-9.097-1.166*u-.065*v
        hanging(s,fin,3,9,'b8944e')
    spindle(s,(0,6.639,-9.769),(0,6.744,-9.769),.086,iron,.063,n=10)
    o((0,6.772,-9.771),(.079,.079,.086),'d6552d',12)
    vane(s,1,[(3.682,-7.692,-9.932,0,.271),(4.267,-8.082,-10.071,0,.197),
              (6.328,-9.113,-10.368,0,.096),(6.723,-9.341,-10.343,0,.081)],c,True)
    for f in [-1,1]:
        vane(s,f,[(.146,-7.626,-9.289,3.626,.132),(2.154,-8.26,-9.271,3.966,.103),
                  (2.336,-8.613,-9.171,4.038,.047)],c)
        if not s.low:
            for j in range(6):
                b((.41*f,3.66,-8.1+j*.156),(.057,.26,.069),light,(0,.172*f,0))
    # Leave the bearing inside the moving hub. The blade roots sweep
    # beyond the stationary spindle and the narrowing tail boom.
    spindle(s,(-.527,5.313,-9.447),(.193,5.313,-9.447),.119,iron,.153,n=16,keep=True)
    propeller(s,(1,0,0),(-.638,5.313,-9.447),1.637,0,'root',4,SEAM,'ad9e6d')
    s.use('root')
    spindle(s,(0,4.113,-.021),(0,6.367,-.021),.293,SEAM,.194,n=22)
    for i in range(4):
        q=i*pi*.5+.381
        d=V((cos(q),0,sin(q)))
        p=V((0,6.183,-.021))
        spindle(s,p+d*.189,p+d*1.201,.083,iron,.043,n=10)
        r(p+V((0,-.812,0))+d*.413,p+d*1.117,.049,iron,n=8)
    for j in range(3):
        y=5.241+.368*j
        spindle(s,(0,y,-.021),(0,y+.176,-.021),.598-.101*j,iron,.49-.096*j,n=20)
    for f in [-1,1]:
        r((f*.99,5.054,-.025),(f*.33,6.149,-.025),.056,SEAM,n=10)
    r((0,5.139,-.741),(0,6.121,-.268),.079,SEAM,n=10)
    propeller(s,(0,1,0),(0,6.351,-.021),7.852,0,'root',4,'41433f','968547')
    s.use('root')
    def fix(p):
        x,y,z=p
        # Shift the mast and the complete blade assembly as one.
        boom=max(0,-z-3.441)
        hub=max(0,min(1,(y-5.074)/.894))*max(0,min(1,2.25-abs(z)))
        return V((x*1.052,y*1.168-.137*boom,z+.067*max(0,z-1.376)+.038*boom+.484*hub))
    # Retain perfectly circular blade paths when changing the cabin proportions.
    pivots={i:p for name,(_,p,i) in s.bones.items() if name.startswith(('rotor','fan'))}
    for i,p in enumerate(s.xyz):
        q=V(vec(p));hub=pivots.get(s.joints[i][0])
        s.xyz[i]=blender(fix(q) if hub is None else fix(hub)+q-hub)
    for name,(parent,p,i) in tuple(s.bones.items()):s.bones[name]=(parent,fix(p),i)
