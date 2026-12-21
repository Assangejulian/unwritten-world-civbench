"""R5.3 battery and siege rigs. Model axes: up Y, shot Z, carriage axle X."""
from forge import *
from workshop import axle, timber, cart, brace, BAND, OAK, PINE, GOLD
from vehicles import motor

KEYS=('cannon','bombard','artillery','catapult','trebuchet','rocketartillery')
_base_palette=dict(MATERIALS)
OILED=enamel('403e39','262327','544e47','9e9279',metal=.72,finish=240)
ANTIQUE=enamel('ab753e','674629','764728','9f6334',metal=.68,finish=235)
COPPER=enamel('c49559','bc8c4c','dbac66',metal=.81,finish=239)
STEEL=enamel('62646a','393c40','817e78','454343',metal=.76,finish=235)
VERDIGRIS=enamel('50695b','485548',metal=.55,finish=141)
SAGE=enamel('666746','808063','444832','919270',metal=.48,finish=76)
COAL=enamel('1e1c1a','191919','2b2423',metal=.12,finish=203)
enamel('8b4f2b','5e3926','ac693c','ba894b','72432a',metal=.012,finish=154)
_battery_palette={k:v for k,v in MATERIALS.items() if _base_palette.get(k)!=v}

def turn(s,center,axis,profile,steps=40,wear=.03):
    """Continuous skin through flares, rims and recesses. Do not cap the bore."""
    u,v,w=frame(axis); origin=V(center)
    n=max(10,steps//2) if s.low else steps
    for j,(distance,r,color,*shine) in enumerate(profile):
        start=len(s.xyz)
        for i in range(n):
            a=i*tau/n
            f=1+wear*(.5*sin(6*a+.31*distance)+.8*cos(17*a)+.9*cos(3*a-1.35))
            s.point(origin+v*distance+r*(u*cos(a)+w*sin(a)),color,f)
            if shine:s.edge[start+i]=shine[0]
        if j:
            for i in range(n):
                a=start+i;b=start+(i+1)%n
                s.faces.append((a-n,a,b,b-n))

def annulus(s,p,axis,r,w,h,main,trim,n=28):
    turn(s,p,axis,[(-h,r-w,main),(-h,r-.022,main),(-h+.015,r,trim,151),
                  (h-.015,r,main),(h,r-.022,trim,165),(h,r-w,main),(-h,r-w,main)],n)

def ribs(s,p,axis,r,main,bright,width=.067):
    turn(s,p,axis,[(-width,r*.94,main),(-width,r+.012,main),
          (-width*.71,r+.029,bright,176),(width*.57,r+.031,main),
          (width,r+.01,bright,195),(width,r*.94,main)],36)

def gun(s):
    early=s.key=='bombard'; heavy=s.key=='artillery'
    y=3.19 if early else 2.98 if heavy else 3.46
    axis=V((0,.121,1)).normalized()
    anchor=V((0,y,.32))
    paint=SAGE if heavy else STEEL if early else COPPER
    dark='444832' if heavy else '393c40' if early else '80502e'
    shiny='919270' if heavy else '817e78' if early else 'dbac66'
    body=SAGE if heavy else '8b4f2b' if early else '72432a'
    track=1.72 if early else 1.5
    radius=1.56 if heavy else 1.575 if early else 1.94
    axle(s,.47,radius,track,'808063' if heavy else '915c38',14 if heavy else 10)
    # The bombard has two pairs of wheels in the painted view. The rollers
    # occupy the front of the carriage, leaving the rear loading alley clear.
    if early:
        for side in [-1,1]:
            x=1.36*side
            timber(s,(x,1.72,1.428),(.322,.491,2.893),body,(-.117,0,0))
            shell(s,(x,1.647,2.52),(.384,.635,.403),BAND)
        axle(s,2.49,1.34,1.674,'875231',10)
    for side in (-1,1):
        x=side*(1.049 if early else .803 if heavy else .814)
        h=1.417 if heavy else 1.62
        end=-5.68 if heavy else -4.939
        a=V((x,.456,end));b=V((x,h+.864,1.792))
        length=(b-a).length
        pitch=-math.atan2(b.y-a.y,b.z-a.z)
        rot=(pitch,0,0)
        if heavy:shell(s,(a+b)/2,(.436,.569,length),body,rot,.161,curve=.176)
        else:timber(s,(a+b)/2,(.478,.786,length),body,rot)
        for t in (.041,.204,.539,.763,.956):
            p=a.lerp(b,t)
            shell(s,p,(.531,.631 if heavy else .877,.288),dark if heavy else BAND,rot,.12,curve=.163,steps=12)
            jewel(s,p+V((side*.267,0,0)),(side,0,0),.116,OILED,shiny)
        if heavy:
            shell(s,a,(.667,.571,.714),dark,(-.151,0,0),.139)
            spindle(s,a+V((0,.155,.25)),b+V((0,.179,0)),.144,dark,.129,n=12)
        else:
            shell(s,(x,.453,end),(.537,.701,.744),BAND,(pitch,0,0),.161,curve=.27)
        outline=[(-2.47,-1.694),(-1.63,-.702),(-.676,-.344),(-.349,.159),(.699,.228),
                 (1.357,-.241),(1.389,-.82),(.794,-1.152),(-1.328,-1.892)]
        plate(s,(x,y,.03),[(u*side,v) for u,v in outline],.18,body,(0,-side*pi/2,0),.029,.047)
        shell(s,(x,y+.133,.319),(.464,.277,1.007),dark if heavy else BAND,cut=.209,curve=.276,steps=12)
        for q in (-.077,.714):
            spindle(s,(x,y+.217,q),(x,y+.351,q),.071,shiny,n=8)
        for z,t in [(-1.55,-.978),(-.796,-.776),(.738,-.375)]:
            jewel(s,(x+.154*side,y+t,z),(side,0,0),.123,BAND,shiny)
    for z in (-4.272,-3.11,-1.056,1.253):
        top=.445+(z-end)*math.tan(-pitch)
        if heavy:shell(s,(0,top,z),(1.914,.468,.419),dark,rot,curve=.196)
        else:timber(s,(0,top,z),((2.314 if early else 1.901),.489,.451),body,rot,1)
    if not heavy:
        annulus(s,(0,.513,-5.147),(0,1,0),.238,.09,.056,BAND,'856747',22)
        spindle(s,(0,.493,-4.295),(0,.517,-4.999),.138,BAND,n=12)
    else:
        # Paired shield leaves leave a full elevation slot for the sliding tube.
        for f in (-1,1):
            shape=[(.533,-.693),(.531,.641),(.875,1.139),(1.644,1.138),(1.94,.811),(1.857,-.809),(.953,-.931)]
            plate(s,(0,y+.229,.684),[(f*x,v) for x,v in shape],.106,SAGE,(.211,f*.121,0),.046,.041)
            for k in range(6):
                z=-.12+.259*k
                spindle(s,(f*.609,2.571,z),(f*.973,2.571,z),.141,dark,n=10)
            s.line([(f*.862,4.325,.823),(f*1.617,4.325,.721),(f*1.912,4.002,.603)],.042,shiny)
            for j in range(3):s.orb((f*1.686,3.412+.293*j,.641+.061*j),(.057,.054,.042),shiny,8)
    s.joint('pivot','root',anchor)
    spindle(s,(-1.216,y,.32),(1.216,y,.32),.239,paint,n=20)
    for f in (-1,1):jewel(s,(f*1.24,y,.32),(f,0,0),.264,dark,shiny,7)
    s.joint('tube','pivot',anchor)
    def pos(z):return anchor+axis*z
    if heavy:
        rows=[(-2.443,.237),(-2.142,.396),(-1.864,.381),(-.284,.356),(.881,.328),(1.089,.245),
              (2.262,.227),(2.438,.187),(5.603,.166),(5.703,.214),(5.936,.211)]
        rings=[(-2.116,.396),(-1.69,.382),(.923,.321),(2.318,.218),(5.707,.214)]
    elif early:
        rows=[(-2.522,.38),(-2.403,.669),(-2.09,.74),(-1.22,.796),(-.711,.875),
              (-.22,.898),(2.792,1.027),(3.601,1.041),(3.827,1.136),(4.272,1.189)]
        rings=[(-2.306,.74),(-1.317,.794),(-.742,.872),(.282,.939),(1.871,.997),(3.443,1.076),(3.84,1.137)]
    else:
        rows=[(-2.702,.111),(-2.571,.227),(-2.437,.231),(-2.264,.135),(-2.108,.214),(-1.861,.572),
              (-1.698,.636),(-.352,.621),(-.242,.542),(.38,.541),(1.092,.463),(1.178,.456),
              (3.768,.354),(4.227,.392),(4.546,.531),(4.716,.547)]
        rings=[(-2.104,.239),(-1.733,.636),(-1.337,.636),(-.433,.634),(.527,.539),(1.134,.484),(3.813,.373),(4.558,.541)]
    z,r=rows[-1]; end=z+.117
    profile=[(rows[0][0],.002,dark)]+[(t,w,paint) for t,w in rows]
    profile.extend([(z+.044,r*1.034,shiny,185),(z+.097,r*1.037,paint,148),(end,r*.969,paint),
             (end,r*.769,shiny,175),(z+.079,r*.735,dark),(z-.038,r*.709,'2b2423'),
             (z-.551,r*.697,COAL),(z-1.321,r*.658,'191919'),(z-1.321,.001,'191919')])
    turn(s,anchor,axis,profile,44,.088 if early else .052)
    for i,(t,r) in enumerate(rings):
        ribs(s,pos(t),axis,r,dark,shiny,.113 if early else .062)
        if i%2==0 and not s.low:ribs(s,pos(t-.14),axis,r*.977,paint,shiny,.024)
    if not heavy:
        u,v,w=frame(axis)
        for angle in (-.697,.697):
            n=u*sin(angle)-w*cos(angle)
            # Cast handles sit on the changing diameter of the barrel.
            a,b=((-1.06,-.257) if early else (-1.24,-.518))
            root=pos(a)+n*(.787 if early else .601)
            tip=pos(b)+n*(.886 if early else .608)
            s.contour([(*pt,r) for pt,r in [(root,.109),(root+n*.263,.081),
               (root+n*.307+v*.161,.066),(tip+n*.253-v*.069,.068),(tip+n*.164,.079),(tip,.127)]],dark,12)
        if not s.low:
            for i in range(18):
                q=tau*i/18
                n=u*cos(q)+w*sin(q)
                if early:
                    s.line([pos(a)+n*b for a,b in [(-.312,.902),(.741,.954),(2.633,1.022),(3.356,1.052)]],.018,dark,6)
                else:
                    # Laurel relief on the bronze chase.
                    a=pos(1.307)+n*.463
                    points=[a-.037*v,a+v*.176+(w*cos(q)-u*sin(q))*.053,a+.437*v,a+v*.176-(w*cos(q)-u*sin(q))*.053]
                    for j in range(4):s.panel([points[j],points[(j+1)%4],a+n*.033+v*.157],shiny if j%2 else ANTIQUE)
    else:
        shell(s,pos(-1.783),(1.066,.889,1.192),dark,(-.115,0,0),.177,curve=.249)
        for f in (-1,1):
            spindle(s,pos(-1.036)+V((.34*f,-.367,0)),pos(2.064)+V((.34*f,-.367,0)),.157,SAGE,.122,n=16)
            jewel(s,pos(-1.786)+V((f*.537,0,0)),(f,0,0),.227,'919270',BAND,8)
    s.joint('bore','tube',pos(end))
    s.use('root')

def siege(s):
    high=s.key=='trebuchet'
    axle(s,-3.243,1.331 if high else 1.476,2.166,PINE,9)
    axle(s,3.176,1.271,2.139,PINE,9)
    cart(s,-3.588,3.379,1.619,1.479)
    y=6.981 if high else 4.678
    z=-1.089 if high else 2.242
    for f in [-1,1]:
        x=1.266*f
        brace(s,x,(1.813,z),(y+.342,z),.565,OAK)
        for g in [-1,1]:
            brace(s,x,(1.846,-3.482 if g<0 else 3.381),(y-.327,z),.424,PINE)
        jewel(s,(x+.327*f,y-.134,z),(f,0,0),.437,BAND,brass,6)
        for j in range(5):
            shell(s,(x,y-.753+j*.104,z),(.671,.082,.675),'ba894b',cut=.27,steps=12)
        timber(s,(1.608*f,2.018,-2.342),(.284,.861,1.036),OAK)
        jewel(s,(1.895*f,2.337,-2.319),(f,0,0),.34,BAND,brass,7)
    spindle(s,(-2.042,y,z),(2.042,y,z),.219,iron,n=16)
    spindle(s,(-1.839,2.337,-2.319),(1.913,2.337,-2.319),.481,OAK,n=18)
    for j in range(12):
        x=(j-6)*.138
        spindle(s,(x,2.337,-2.319),(x+.139,2.337,-2.319),.524,'c69555' if j%2 else '975e35',n=12)
    s.joint('armature','root',(0,y,z))
    pitch=.249 if high else -.176
    axis=V((0,-sin(pitch),cos(pitch)))
    origin=V((0,y,z))
    a,b=((-3.087,7.74) if high else (-8.095,.551))
    timber(s,origin+axis*((a+b)*.5),(.532,.561,b-a),PINE,(pitch,0,0))
    for t in (.068,.237,.496,.761,.916):
        shell(s,origin+axis*(a+t*(b-a)),(.651,.691,.223),BAND,(pitch,0,0),curve=.165,steps=12)
    if high:
        # Hangers and sling counter-rotate independently of the spar.
        hook=origin+axis*-2.376
        s.joint('weight','armature',hook)
        box=hook+V((0,-2.322,0))
        shell(s,box,(1.671,1.653,1.581),'796858',cut=.156,curve=.256)
        for f in (-1,1):
            spindle(s,hook+V((.276*f,0,0)),box+V((.637*f,.748,0)),.093,BAND,n=10)
            shell(s,box+V((.573*f,0,0)),(.136,1.761,1.694),BAND,cut=.111)
        anchor=origin+axis*7.636
        s.joint('sling','armature',anchor)
        p=anchor+V((0,-2.859,0))
        for f in (-1,1):spindle(s,anchor+V((.157*f,0,0)),p+V((.476*f,-.15,0)),.063,'c99551',n=9)
        s.contour([(p.x+.527*sin(a),p.y-.542*cos(a),p.z,.085) for a in (-1.47,-1,-.49,0,.49,1,1.47)],'845034',9)
    else:
        p=origin+axis*-7.839+V((0,.911,0))
        turn(s,p,(0,1,0),[(-.997,.013,'764827'),(-.95,.619,'764827'),(-.506,1.168,'8b4f2b'),
            (-.352,1.198,BAND),(-.291,1.19,'c5954c'),(-.266,1.032,BAND),(-.753,.515,'5e3926'),(-.757,.011,'5e3926')],30)
        for k in range(4):shell(s,origin-axis*(5.892+.203*k),(.641,.69,.176),'ba894b',(pitch,0,0),curve=.221,steps=12)
    s.joint('stone','sling' if high else 'armature',p)
    start=len(s.xyz);r=.632 if high else .916
    s.orb(p,(r,r,r),'827970',24)
    for i in range(start,len(s.xyz)):
        u=V(vec(s.xyz[i]))-p
        pit=sin(8.22*u.x+2.997*u.y)*cos(7.61*u.z)+.441*cos(11.64*u.y-.81*u.z)
        s.xyz[i]=blender(p+u*(1+.062*pit+.02*sin(7.57*u.z+9.6*u.x)))
        s.colors[i]=tuple(min(65535,round(x*(1+.307*pit+.193*sin(i*4.97)))) for x in s.colors[i])
    s.use('root')

def station(s):
    """One brake wheel and one sliding shot cradle, in separate working lanes."""
    classic=s.key in ('trebuchet','catapult')
    x,y,z=(2.581,2.887,.031) if classic else (1.911,2.852,-2.884)
    # Both grips are separate bones so the runtime solves to the sculpted handles.
    for f in (-1,1):
        p=V((x*f,y,z))
        start=V(((1.612 if classic else .923)*f,1.659 if classic else 1.076,z))
        bend=V(((x-.456)*f,y-.109,z))
        shell(s,((start.x+bend.x)*.5,start.y,z),(abs(start.x-bend.x)+.211,.284,.461),BAND)
        spindle(s,(bend.x,start.y,z),bend,.153,OILED,.128,n=14)
        spindle(s,bend,p+V((-.124*f,.109,0)),.151,OILED,n=12)
        if f<0:
            s.joint('brake','root',p)
            center=p+V((.179,0,0))
            annulus(s,center,(1,0,0),.687,.091,.067,BAND,COPPER,34)
            spindle(s,center+V((.211,0,0)),center-V((.087,0,0)),.157,BAND,n=14)
            for j in range(6):
                angle=j*tau/6
                spoke=V((0,sin(angle),cos(angle)))
                spindle(s,center,center+spoke*.646,.047,ANTIQUE,n=9)
            for k in (-1,1):
                q=p+V((0,0,.553*k))
                spindle(s,q+V((.176,0,0)),q-V((.091,0,0)),.076,'985c33',n=13,keep=True)
                spindle(s,q+V((.128,0,0)),q+V((.211,0,0)),.089,GOLD,n=10,keep=True)
        else:
            for dz in (-.209,.209):
                spindle(s,(x-.941,y-.251,z+dz),(x-.261,y-.251,z+dz),.103,BAND,n=12)
            s.joint('feed','root',p)
            q=p+V((-.412,-.059,0))
            shell(s,q,(.693,.153,1.121),'72432a',cut=.136,curve=.141)
            for k in (-1,1):
                spindle(s,p+V((0,0,.278*k)),p+V((0,0,.804*k)),.074,'985c33',n=13)
                spindle(s,q+V((0,.034,.331*k)),p+V((0,0,.331*k)),.071,GOLD,n=10,keep=True)
                spindle(s,p+V((0,0,.791*k)),p+V((0,0,.844*k)),.082,GOLD,n=10,keep=True)
            annulus(s,q+V((0,.124,0)),(0,1,0),.302,.065,.092,BAND,brass,20)
            q+=V((0,.382,0))
            s.joint('charge','feed',q)
            if s.key=='artillery':
                turn(s,q,(0,0,1),[(-.496,.001,GOLD),(-.496,.232,GOLD),(-.337,.221,ANTIQUE),
                  (.146,.215,OILED),(.403,.107,'9e9279'),(.481,.016,'9e9279')],20)
            else:
                c='786d5f' if classic else '444247'
                s.orb(q,(.341,.345,.34),c,17)
        s.use('root')

def launcher(s):
    motor(s)
    s.joint('rackLift','pivot',(0,3.494,-3.386))
    # Transfer complete, disconnected castings. A threshold on individual
    # vertex heights would tear plates as the launch box elevates.
    old=s.bones['pivot'][2];new=s.bones['rackLift'][2]
    parent=list(range(len(s.xyz)))
    def find(k):
        while parent[k]!=k:
            parent[k]=parent[parent[k]];k=parent[k]
        return k
    for face in s.faces:
        if s.joints[face[0]][0]==old:
            j=find(face[0])
            for i in face[1:]:parent[find(i)]=j
    groups={}
    for i,j in enumerate(s.joints):
        if j[0]==old:groups.setdefault(find(i),[]).append(i)
    for ids in groups.values():
        if max(s.xyz[i][2] for i in ids)<3.793:continue
        for i in ids:s.joints[i]=(new,old,0,0)
    s.use('pivot')
    for f in (-1,1):
        x=f*1.308
        spindle(s,(x,2.996,-.801),(x,3.52,-3.384),.127,'635d49',n=12)
        shell(s,(x,3.184,-3.346),(.421,.776,.791),'817c61',cut=.124,curve=.181)
        jewel(s,(f*1.531,3.361,-3.34),(f,0,0),.251,OILED,brass,6)
    s.joint('hydraulic','pivot',(0,3.063,-2.094))
    for f in (-1,1):
        x=1.563*f
        p=V((x,3.063,-2.094))
        spindle(s,p,p+V((0,0,.63)),.166,'756d52',n=14)
        spindle(s,p+V((0,0,.58)),p+V((0,0,1)),.101,'9e9279',n=14)
        spindle(s,p+V((0,0,.57)),p+V((0,0,.65)),.179,BAND,n=14)
    s.use('rackLift')
    for f in (-1,1):
        shell(s,(f*1.563,3.548,.136),(.333,.346,.476),'786f56',cut=.157)
        jewel(s,(f*1.742,3.548,.136),(f,0,0),.137,BAND,brass)
        for j in range(3):
            c='c4a452' if j!=1 else 'd9c38c'
            s.box((f*1.987,4.52,.412+j*.175),(.048,.648,.132),c,(-.392,0,0))
        for g in (-1,1):
            for k in (-1,1):
                annulus(s,(f*.993+g*.437,4.553+k*.418,2.017),(0,0,1),.411,.062,.054,'847c66','ac9f77',18)
    s.use('root')

def battery(s):
    # A full-company export resets MATERIALS between tiers, even when this
    # module was first imported lazily by the preceding tier.
    MATERIALS.update(_battery_palette)
    if s.key=='rocketartillery':launcher(s)
    else:
        if s.key in ('catapult','trebuchet'):siege(s)
        else:gun(s)
        station(s)
    s.joint('battery','root',(0,0,0))
    s.use('root')
