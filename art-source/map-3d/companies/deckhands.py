"""Shipboard figures. Work in deck coordinates so shoes follow the camber."""
from forge import *

def planks(outer,length,x,z):
    beam,edge,_=outer(1,.5+z/(2*length),1)
    return edge-.059-.041*(x/beam)**2

def jacket(s,fabric,cap,skin,seed,rank,rowing=False):
    """Unit-height figure with the origin at the waist and the face towards +Z."""
    l=s.loft
    linen='ddc594' if seed%2 else 'e5d3ab'
    hair=['39211c','291d1a','54311f','402a23'][seed%4]
    pale=s.water.get('steel',False)
    if not s.low:
        l([(-.092,.127,.089),(-.035,.129,.082),(.042,.091,.072),
           (.144,.132,.087,.012),(.212,.149,.097,.013),(.25,.151,.073),(.268,.081,.055)],fabric,13,.026)
        l([(-.03,.131,.086),(.004,.12,.081),(.012,.118,.078)],hide,12)
        l([(.238,.052,.045),(.326,.048,.041,.017)],skin,9)
        for f in (-1,1):
            s.line([(f*.081,.262,.023),(f*.057,.242,.073),(0,.18,.115)],.012,linen,6)
        s.rod((-.102,.008,.051),(.121,.243,.052),.018,leather,n=6)
        s.box((.043,-.006,.081),(.036,.035,.015),brass)
    else:
        l([(-.096,.142,.09),(.065,.113,.076),(.222,.166,.102),(.281,.09,.07)],fabric)
    face=[(.275,.038,.043,.052),(.298,.058,.065,.036),
          (.348,.075,.079,.016),(.392,.076,.083,.008),(.423,.049,.061,.003)]
    l(face if not s.low else [face[i] for i in (0,2,4)],skin,12)
    if not s.low:
        l([(.285,.06,.034,-.031),(.345,.081,.057,-.032),(.398,.081,.08),
           (.426,.065,.07)],hair,11,.021)
        for f in (-1,1):
            s.rod((f*.013,.358,.097),(f*.055,.363,.079),.008,hair,.005,6)
            s.orb((f*.071,.336,.009),(.011,.02,.013),skin,7)
        s.rod((0,.355,.091),(0,.323,.112),.007,skin,.013,6)
        if seed%3==2:
            l([(.258,.027,.032,.064),(.295,.062,.066,.044),(.312,.059,.063,.042)],hair,10,.067)
    if rowing and seed%4!=2:
        # Rolled bronze brow, nasal strip and cheek pieces sit above the bare jaw.
        l([(.36,.082,.088,.006),(.378,.094,.098,.011),(.412,.083,.089),
           (.449,.059,.068),(.462,.031,.039)],cap,13)
        if not s.low:
            l([(.369,.097,.104,.011),(.385,.095,.101,.013)],brass,13)
            for f in (-1,1):
                s.rod((f*.079,.381,.032),(f*.062,.309,.065),.023,cap,.016,7)
            s.rod((0,.384,.107),(0,.333,.119),.012,brass,.008,6)
            if rank:s.contour([(0,.449,.006,.03),(0,.506,.018,.042),
                               (0,.492,-.08,.031),(0,.422,-.16,.014)],fabric,7)
    elif rank and not pale:
        brim='402b26' if s.key!='privateer' else '2d2227'
        l([(.387,.092,.098),(.414,.153,.132),(.424,.163,.14)],brim,12,
          warp=lambda x,y,z,a,j:(x,y+.026*j*cos(3*a+.81),z))
        l([(.398,.093,.09),(.451,.081,.077),(.477,.057,.061)],brim,11)
        if not s.low:
            l([(.43,.086,.09),(.444,.085,.085)],brass,10)
            s.contour([(.072,.436,0,.011),(.091,.498,-.053,.027),(.098,.544,-.11,.006)],linen,7)
    else:
        l([(.37,.082,.094,.006),(.404,.095,.101,.001),
           (.439,.078,.095,-.014),(.459,.039,.056,-.039)],linen if pale else cap,11)
        if not s.low:
            l([(.369,.087,.097,.007),(.391,.095,.104,.003)],cap,11)
            if pale:s.box((0,.374,.089),(.139,.014,.087),hide,(.119,0,0))
            else:
                s.contour([(-.046,.39,-.064,.023),(-.084,.361,-.097,.018),
                           (-.116,.327,-.117,.008)],cap,6)

def lookout(s,x,z,surface,size,fabric,seed,rank=False):
    """Fit boots and the rest of the body in two steps on a sloping deck."""
    f=1 if x>0 else -1
    yaw=f*(.336+seed%4*.38) if seed%3 else 2.746+f*.585
    pivot=V((x,surface(x,z)-.006,z))
    basis=Matrix.Rotation(yaw,3,'Y')
    n=len(s.xyz)
    flax=s.key=='punt_expedition_ship'
    skin=['ac6347','ce9067','c08358','a66543'][seed%4] if not flax else '79452f'
    cap='d0b78d' if flax else ['8b3221','432a26','7a3327','c4a471'][seed%4]
    trousers='5c4031' if seed%3 else '9b8872'
    if s.water.get('steel'):
        trousers='353444';cap='d2cabb'
    old=s.origin,s.size
    s.origin=V((0,.517,0));s.size=1
    jacket(s,fabric,cap,skin,seed,rank)
    for sign in (-1,1):
        z0=.078*sign*(1 if seed%2 else -1)
        ankle=V((sign*.106,-.465,z0))
        knee=V((sign*.093,-.243,.036+z0*.559))
        s.contour([(sign*.078,-.048,0,.073),(*knee,.054),(*ankle,.039)],trousers,9)
        s.loft([(-.517,.046,.083,z0+.033,ankle.x),(-.481,.048,.089,z0+.038,ankle.x),
                (-.422,.042,.052,z0,ankle.x)],hide,9)
        if not s.low:
            s.rod(ankle,knee.lerp(ankle,.343),.042,hide,.054,7)
        shoulder=V((sign*.126,.224,.003))
        if rank and sign>0:
            elbow=V((sign*.224,.209,.147))
            hand=V((.072,.354,.135))
        elif (seed+sign)%3==0:
            elbow=V((sign*.19,.113,.018))
            hand=V((sign*.083,.026,.097))
        else:
            elbow=V((sign*.171,.089,.027))
            hand=V((sign*.151,.053,.176))
        sleeve=elbow.lerp(hand,.18)
        s.contour([(*shoulder,.053),(*elbow,.043),(*sleeve,.041)],fabric,9)
        s.contour([(*elbow,.041),(*hand,.03)],skin,8)
        if not s.low:
            s.rod(elbow,sleeve,.045,'d4b983',.042,8)
            s.orb(hand,(.038,.043,.04),skin,8)
    s.origin,s.size=old
    for k in range(n,len(s.xyz)):
        q=V(vec(s.xyz[k]));v=pivot+basis@(q*size)
        v.y+=(surface(v.x,v.z)-pivot.y-.006)*max(0,1-q.y/.497)
        s.xyz[k]=blender(v)

def rower(s,name,f,station,base,end,outer,fabric):
    """One oar, a fixed seat and two articulated arms. Grips live on the oar."""
    light=s.key=='athenian_trireme'
    egypt=s.key=='ptolemaic_flagship'
    identity=station*2+(1 if f>0 else 0)
    cap=gold if egypt or station%3==1 else silver if light else brass
    skin=['ac6347','ce9067','c08358','a66543','ba744c'][identity%5]
    tunic=['d0b988',fabric,'843523' if not light else 'f1e3c6',fabric,'724e36'][identity%5]
    if egypt and station%2:tunic='e1d3b2'
    grip,spread=s.water['rowHandles']
    delta=end-base
    at=base+delta*(-grip)
    size=1.582+.021*cos(identity*1.77)
    last=station==s.water['oars'][0]-1
    ends=.119 if last else .096
    x=at.x-ends*f
    z=base.z+(.712 if light else .681)+(.031 if last else 0)
    floor=outer.floor(x,z)
    y=floor+.483+.049*max(0,-base.z-2)
    hip=V((x,y,z))
    s.use('root')
    s.box((x,y-.157,z),(.518,.121,.231),'784631')
    for d in [-1,1]:
        foot=V((x+d*.114,floor,z-.329))
        foot.y=outer.floor(foot.x,foot.z)-.008
        if y-floor>.58:
            step=y-floor-.552
            s.box(foot+V((0,.5*step,-.056)),(.166,step,.362),'83532f')
            foot.y+=step
        s.rod((x+d*.174,floor-.046,z),(x+d*.174,y-.139,z),.063,'67402e',.068,7)
        knee=V((x+d*.136,y+.037,z-.319))
        s.contour([(x+d*.125,y,z,.113),(*knee,.096)],'5d4031',8)
        s.contour([(*knee,.084),(*knee.lerp(foot,.328),.081),
                   (*foot.lerp(knee,.112),.052)],skin,8)
        s.loft([(foot.y,.067,.126,foot.z-.057,foot.x),
                (foot.y+.089,.064,.117,foot.z-.053,foot.x)],hide,8)
    s.joint('row'+name,'root',hip)
    first=len(s.xyz)
    origin,scale=s.origin,s.size
    s.origin=hip;s.size=size
    jacket(s,tunic,cap,skin,identity,not station%4,True)
    s.origin,s.size=origin,scale
    # The crew faces astern. Turn the face without flipping triangle windings.
    for k in range(first,len(s.xyz)):
        q=V(vec(s.xyz[k]))-hip
        s.xyz[k]=blender(hip+V((-q.x,q.y,-q.z)))
    for sign,suffix in ((-1,'A'),(1,'B')):
        upper='pull'+name+suffix
        shoulder=hip+V((sign*.124*size,.239*size,-.027))
        palm=base+delta*(-grip+f*sign*spread)
        v=palm-shoulder;d=v.length;v.normalize()
        pole=V((1.073*sign,-.736,.117))
        pole=(pole-v*pole.dot(v)).normalized()
        a=.185*size;b=.217*size
        length=(a*a+d*d-b*b)/(2*d)
        elbow=shoulder+length*v+sqrt(max(0,a*a-length*length))*pole
        s.joint(upper,'row'+name,shoulder)
        s.contour([(*shoulder,.092),(*shoulder.lerp(elbow,.613),.083),
                   (*shoulder.lerp(elbow,.731),.082)],tunic,9)
        s.rod(shoulder.lerp(elbow,.607),elbow,.076,skin,.066,8)
        s.joint('draw'+name+suffix,upper,elbow)
        s.contour([(*elbow,.07),(*elbow.lerp(palm,.32),.069),
                   (*palm,.047)],skin,8)
        if not s.low:s.orb(elbow,(.071,)*3,skin,7)
        s.use('sweep'+name)
        axis=delta.normalized()
        s.rod(palm-axis*.062,palm+axis*.062,.073,skin,.071,9)
        if not s.low:
            for k in range(3):
                x0=palm+axis*(.042*k-.042)
                s.rod(x0+V((0,.079,0)),x0+V((0,.066,-.069)),.021,skin,.019,7)
    s.use('root')
