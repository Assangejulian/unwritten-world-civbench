"""Outfit silhouettes and heraldry from the project's living unit sheets."""
from atelier import *

def hanging(s,point,rows,cols,hue):
    # A continuous warp shares normals across the whole panel. Keep distinct
    # edge loops only at creases and the borders of separately sewn pieces.
    start=len(s.xyz)
    for i in range(rows+1):
        for j in range(cols+1):
            c=hue(min(rows-1,i),min(cols-1,j)) if callable(hue) else hue
            s.point(point(j/cols,i/rows),c,.963+.037*sin(1.734*j+.218*i))
            if i and j:
                n=len(s.xyz)-1
                s.faces.append((n-cols-2,n-cols-1,n,n-1))
    s.sheet.update(range(start,len(s.xyz)))

def standard(s,c):
    # The pole is lashed to a bracket behind the spine. Its luff stays on
    # the same line when the top bar swings away from the helmet.
    s.use('chest')
    r,o,b=s.rod,s.orb,s.box
    def mast(v):
        return .403-.43*v,11.984-7.23*v,-1.69+.444*v
    r(mast(1),mast(-.015),.064,hide,.052)
    for h in [.637,.912]:
        x,y,z=mast(h)
        b((x,y,z+.236),(.531,.388,.742),'171921')
        r((x-.174,y,z),(x+.174,y,z),.137,brass)
        for f in (-1,1):
            r((x,y+.036*f,z-.097),(x+.263*f,y+.066*f,z+.216),.044,leather)
    x,y,z=mast(0)
    s.joint('streamer','chest',(x,y,z))
    r((x+.143,y,z),(x-2.194,y-.537,z+.034),.059,wood)
    o((x,y+.147,z),(.101,.136,.101),brass)
    def silk(u,v):
        return (x-.04-2.023*u-.305*v,y-.067-5.107*v-.472*u-.127*u*sin(pi*v),
                z+.379*v+.099*sin(5*u+v*4)*u)
    from inlay import weave
    hanging(s,silk,21,17,lambda i,j:tint(c,.881+.119*sin(.784*i+.346*j)))
    for sign in (-1,1):
        def mon(u,v,p):
            x0,y0,z0=silk(1-u,.196+.381*v)
            return x0,y0,z0+sign*(.044+.021*p)
        weave(s,'crest',mon,c,'ecbf68',49,51,sign<0,sign<0)
    for u in (0,1):
        s.line([silk(u,i/11) for i in range(12)],.033,'765435',7)
    for v in (0,1):s.line([silk(i/10,v) for i in range(11)],.031,brass,6)
    for i in range(9):
        u=i/8
        X,Y,Z=silk(0,u)
        r((X+.046,Y-.041,Z),(X-.089,Y-.071,Z+.023),.041,bone)
        if not s.low:
            pin=V(silk(1,u))
            r(pin+V((0,.044,0)),pin+V((0,-.109,0)),.042,brass,n=7)
    for i in range(5):
        X,Y,Z=silk(.103+.211*i,0)
        r((X,Y+.143,Z),(X,Y-.159,Z),.038,bone,n=8)

def harness(s):
    """A rolled breastplate, narrowed above the belt and raised at the sternum."""
    metal=enamel('a7a09a',metal=.834)
    trim=enamel('6b6562',metal=.932)
    rings=[(5.089,1.176,1.06),(5.187,1.154,1.041),(5.267,1.148,.994),
           (5.391,1.171,.987),(5.653,1.229,1.021),(6.072,1.304,1.041),
           (6.416,1.353,1.086),(6.683,1.389,1.117),(6.929,1.407,1.128),
           (7.149,1.397,1.086),(7.337,1.347,1.039),(7.523,1.198,.918),
           (7.686,.978,.751),(7.792,.701,.609),(7.778,.528,.506)]
    def press(x,y,z,a,i):
        front=max(0,sin(a))
        t=(y-5.12)/2.623
        ridge=.091*math.exp(-abs(x)*6.91)*front*max(0,sin(.086+pi*t))
        bevel=.131*max(0,cos(2*a-pi))**2
        return x,y-front*(.071+.174*t**3)+bevel*.31,z+ridge+.021*front
    start=len(s.xyz)
    n=72
    s.loft(rings,metal,n,warp=press)
    stride=(len(s.xyz)-start)//len(rings)
    for index in range(start,len(s.xyz)):
        i,j=divmod(index-start,stride)
        q=j*tau/stride
        patch=.937+.136*cos(2*q-2)+.071*sin(7*q+.164*i)
        patch+=.316*math.exp(-((i-8)/3.136)**2)*max(0,sin(q-.29))
        s.colors[index]=tuple(min(65535,round(t*patch)) for t in s.colors[index])
    for i in (0,2):
        y,w,d=rings[i]
        s.loft([(y-.008,w+.004,d+.006),(y+.023,w+.026,d+.026),(y+.051,w,d+.009)],
               trim,48,warp=press)
    for f in (-1,1):
        for i in (2,4,7,10):
            a=pi*.5+f*(.744+.132*sin(.247*i))
            y,w,d=rings[i]
            p=press((w+.009)*cos(a),y,(d+.01)*sin(a),a,i)
            s.orb(p,(.045,.042,.044),brass,8)

def cuirass(s,a):
    key=s.key
    l,o,b,r=s.loft,s.orb,s.box,s.rod
    s.use('chest')
    if key=='manatarms':harness(s)
    if key in ('roman_legion','praetorian_guard','knight','cuirassier'):
        # Articulated lower plates sit below a curved breastplate.
        for i in range(0 if key=='roman_legion' else 4):
            y=5.159+i*.338;w=1.04+.094*i
            l([(y,w,.865),(y+.062,w+.02,.907),(y+.326,w+.094,.876)],
              steel if i%2==1 else '777674',32)
            l([(y,w+.019,.892),(y+.037,w+.034,.917)],iron,32)
        l([(6.467,1.297,.919),(6.77,1.41,1.012),(7.118,1.451,1.038),(7.445,1.309,.856),(7.698,.859,.638),(7.862,.616,.564)],steel,32,
          warp=lambda x,y,z,q,j:(x,y-.141*max(z,0)*(1-abs(x)*.45),z+.091*max(0,z)*max(0,1-abs(x)*3.73)))
        for f in (-1,1):
            for i in range(4):o((f*.796,5.335+i*.325,.618+i*.046),(.051,)*3,brass,8)
        if key=='roman_legion':
            # A linen scarf with two broad folds under the cheek guards.
            def fold(x,y,z,q,j):
                return x,y-.298*z+.12*x+.029*sin(3*q+j*.441),z+.098
            l([(7.447,.826,.829),(7.502,.919,.886),(7.551,.938,.896),
               (7.624,.921,.851),(7.681,.741,.71),(7.726,.822,.785),
               (7.789,.848,.796),(7.889,.792,.722),(7.927,.692,.641),
               (8.039,.636,.622),(8.116,.59,.573)],'aa1d17',44,.023,fold)
            l([(7.692,.767,.733),(7.757,.843,.793)],'731713',44,.009,
              lambda x,y,z,q,j:fold(x,y,z,q,j+4))
    if a['coat']=='lamellar' and key not in ('wuju_guard','qin_crossbow'):
        if key=='hatamoto_samurai':standard(s,'15213a')
        for j in range(0 if key=='hatamoto_samurai' else 5):
            y=5.325+.316*j
            for f in [-1,1]:
                for n in range(2 if s.low else 5):
                    x=f*(.176+.214*n)
                    z=.891*sqrt(max(.013,1-(x/(1.151+.064*j))**2))
                    b((x,y,z+.069),(.201,.289,.109),tint(a['main'],.817+.296*((n+j)%2)),(0,x*.564,0))
                    if not s.low:r((x-.053,y+.056,z+.139),(x+.061,y+.099,z+.135),.017,a['trim'],n=6)
        s.use('pelvis')
        for i in range(-3,4):
            q=i*.443;x=sin(q);z=cos(q)
            for j in range(4):
                w=1.171+j*.096;y=4.681-j*.347
                if key=='hatamoto_samurai':
                    def flap(u,v):
                        az=q+.41*(u-.5)
                        return ((w+.089*v)*sin(az),y+.113-.436*v-.091*(u-.5)*x,
                              (1.056+.078*j+.053*v)*cos(az))
                    hanging(s,flap,3,5,'243459' if j%2 else '1f2c49')
                    s.line([flap(i/6,.847) for i in range(7)],.023,gold if j==3 else '322e40',6)
                    if s.low:
                        if j%2==0:s.line([flap(.486,v) for v in (.26,.746)],.045,'ab864e',5)
                    else:
                        for u in (.163,.416,.682,.873):
                            s.line([flap(u,v) for v in (.223,.511,.621)],.021,'b39461' if j%2 else '756854',5)
                            s.line([flap(u-.06,v) for v in (.463,.773)],.017,'43597e',5)
                    continue
                b((x*w,y,z*(.917+.062*j)),(.534+.031*j,.39,.134),tint(a['main'],1.154-.073*j),(-.164,q,.102*x))
                b((x*(w+.014),y-.133,z*(1.004+.062*j)),(.552+.035*j,.045,.071),brass if j==3 else iron,(-.164,q,.102*x))
        s.use('chest')

def insignia(s,a,skin,riding):
    r,o,b,l=s.rod,s.orb,s.box,s.loft
    key=s.key;c=a['main']
    if key in ('journalist','reporter'):return
    cuirass(s,a)
    if s.low and key!='hatamoto_samurai':return
    if key in ('archaeologist','militaryengineer'):
        def belt(u,v):
            x=1.011-2.012*v+(u-.5)*.255
            y=7.616-v*2.427+(u-.5)*.188
            z=.953*sqrt(max(.106,1-(x/(1.519-.33*v))**2))
            return x,y,z
        mantle=key in ('archer','herbalist','surgeon','envoy','inquisitor','ranger','apostle','guru','great_person','courser','skirmisher')
        def strap(u,v):
            x,y,z=belt(u,v)
            if mantle:z=.977*sqrt(max(.172,1-(x/(1.516-.352*v))**2))
            return x,y,z+.027
        if mantle:
            def strap_low(u,v):return strap(u,.326+.674*v)
            hanging(s,strap_low,12,2,hide)
        else:hanging(s,strap,16,2,hide)
        for u in (0,1):s.line([strap(u,i/14) for i in range(5 if mantle else 0,15)],.024,tint(leather,1.207),6)
        if key=='militaryengineer':
            for i in range(6):
                x,y,z=belt(.5,.247+i*.077)
                r((x-.049,y-.076,z+.042),(x+.088,y+.046,z+.073),.063,tint(hide,1.2),.069,8)
                o((x+.09,y+.046,z+.073),(.064,)*3,brass,8)
        b(strap(.5,.452),(.318,.307,.073),brass,(0,0,-.591))
        b((.108,6.518,strap(.5,.452)[2]+.021),(.203,.189,.08),hide,(0,0,-.591))
        b((-.971,4.858,.263),(.839,1.141,.996),hide,(0,-.337,-.114),.323)
        b((-.971,5.133,.707),(.833,.418,.214),leather,(0,-.337,-.117),.262)
        o((-1.069,4.97,.831),(.065,)*3,brass,8)
    if key=='archaeologist':
        # Open collar and a visible folded shirt under the coat.
        for f in (-1,1):
            points=[(f*.108,7.033,.941),(f*.058,7.828,.558),(f*.451,7.966,.414),(f*.806,7.468,.641)]
            s.panel(points,tint(c,1.236))
            s.line([points[0],points[3],points[2]],.026,tint(c,.723),6)
    if not riding:
        for side,part in [(-1,'L'),(1,'R')]:
            if a['coat'] not in ('robe','fringe') and key not in ('flagofficer','herbalist','slinger','roman_legion','warakaq','zulu_impi','infantry','specops','rifleman','hatamoto_samurai'):
                s.use('thigh'+part)
                x=.536*side
                for j in range(3):
                    h=2.538+.176*j
                    l([(h-.108,.389,.409,.066,x),(h,.439,.438,.06,x),(h+.127,.411,.396,.063,x)],tint(c,.668 if j%2==0 else .797),18,.044,
                      warp=lambda x,y,z,q,k:(x,y+.156*z*(-1 if j%2 else 1),z))
            if key=='zulu_impi':
                s.use('shin'+part)
                x=.536*side
                for j in range(5):
                    y=.691+j*.191
                    r((x-.199,y,.201),(x+.197,y+.196,.292),.038,hide, n=6)
                    r((x+.201,y,.21),(x-.201,y+.195,.291),.038,leather, n=6)
            if key in ('militaryengineer','archer'):
                s.use('arm'+part)
                x=1.466*side
                for j in range(3):
                    y=5.901+j*.123
                    l([(y-.112,.409,.412,-.011,x),(y,.458,.458,0,x),(y+.176,.416,.432,0,x)],tint(bone if key in ('archaeologist','archer','militaryengineer','herbalist') else c,.936+j*.069),16,.038,warp=lambda x,y,z,q,k:(x,y+.126*z,z))
    s.use('chest')

    if key=='hatamoto_samurai':
        s.use('head')
        l([(8.052,.333,.373,.195),(8.186,.416,.466,.174),(8.517,.593,.529,.146),
           (8.681,.637,.522,.106)],'222632',20,warp=lambda x,y,z,q,k:(x,y+.238*abs(x),z))
        for f in (-1,1):
            for y in [8.298,8.397]:r((f*.077,y,.689),(f*.361,y+.052,.546),.019,iron)
        for i in range(4):
            l([(7.829+i*.108,.701,.593,.062),(7.898+i*.108,.668,.612,.046)],iron if i%2 else '222632',20)
        s.use('chest')
        for i in range(3):
            l([(4.949+i*.096,1.292,1.034),(5.097+i*.096,1.271,1.039)],tint(bone,1-.108*i),24,.018,
              warp=lambda x,y,z,q,k:(x,y+.038*x,z))
        s.use('pelvis')
        for f in [-1,1]:
            for j in range(2):
                strand='eedcba' if j else 'b89561'
                s.line([(f*.095,5.133-j*.066,1.124),(f*.442,5.046-j*.044,1.181),
                        (f*.149,4.911-j*.05,1.207),(0,5.143-j*.066,1.201)],.062,strand,8)
                s.contour([(f*.148,5.073,1.174,.084),(f*.211,4.833,1.237,.071),
                           (f*(.209+.08*j),4.551,1.289,.066),
                           (f*(.203+.126*j),4.307+.035*j,1.326,.061)],strand,9)
                s.contour([(f*(.203+.126*j),4.377+.035*j,1.326,.061),
                           (f*(.203+.126*j),4.294+.035*j,1.326,.054),
                           (f*(.206+.14*j),4.169+.048*j,1.341,.09)],'e3cfa8',9)
        for f,h in [(-1,'L'),(1,'R')]:
            s.use('thigh'+h)
            l([(2.498,.434,.499,.092,.536*f),(2.667,.583,.65,.083,.561*f),
               (2.984,.596,.699,.099,.589*f),(3.447,.524,.576,.029,.502*f)],'253655',27,.038)
            s.use('elbow'+h)
            for j in range(5):
                p=(f*(1.624-.033*j),5.123+.127*j,.668-.104*j)
                r(p,(f*(1.601-.041*j),5.293+.147*j,.569-.104*j),.241+.033*j,'222632',.275+.038*j)
            s.use('pelvis')
        from forge import spindle
        for v in (-.526,.31):
            y=4.772+.271*v
            s.contour([(.766,5.052,.642*v,.079),(1.117,4.991,v,.092),
                       (1.384,y,v,.093),(1.094,4.638,v+.061,.071),(.619,4.581,.873*v,.069)],'b99a72',9)
            spindle(s,(1.381,y-.02,v-.079),(1.381,y+.018,v+.063),.189,'836134',.192,n=14)
        spindle(s,(1.376,4.112,-2.461),(1.385,5.019,.891),.121,'222632',.159,n=14)
        spindle(s,(1.386,4.982,.871),(1.373,5.073,1.053),.258,brass,.24,n=15)
        spindle(s,(1.373,5.073,1.053),(1.384,5.442,2.042),.134,'211e19',.142,n=16)
        for j in range(6):
            z=1.129+.169*j;y=5.097+.063*j
            spindle(s,(1.381,y,z),(1.381,y+.012,z+.039),.139,brass,n=11)
    if key in ('zulu_impi','warriormonk','slinger'):
        s.use('chest')
        if key=='zulu_impi':
            for f in [-1,1]:
                for i in range(5):
                    h=.114+.128*i
                    o((f*h,7.41+.58*h,.788-.152*h),(.045,.041,.036),bone if i%2 else hide,8)
    if key in ('wuju_guard','qin_crossbow','praetorian_guard','manatarms','xuanjia_knight'):
        for f,h in [(-1,'L'),(1,'R')]:
            s.use('arm'+h)
            o((f*1.367,7.326,-.008),(.538,.319,.6),iron if a['coat']=='lamellar' else steel,18)
            if key in ('wuju_guard','qin_crossbow'):
                s.use('shin'+h)
                for i in range(-2,3):
                    q=i*.285
                    b((f*.536+.374*sin(q),1.404,.48*cos(q)),(.103,1.366,.093),'222632',(0,q,0))
                for y in [1.063,1.755]:
                    r((f*.536,y,0),(f*.536,y+.061,0),.483,leather,n=16)
    s.use('chest')
    if key in ('wuju_guard','qin_crossbow','han_cavalry','xuanjia_knight'):
        s.use('chest')
        for f in [-1,1]:
            s.line([(f*.381,7.846,.396),(f*.788,7.344,.703),(f*.929,6.872,.733),(f*1.066,6.22,.556)],.064,hide,7)
            for j in range(3):
                r((f*.744,7.334-j*.132,.788),(f*.918,7.346-j*.132,.792),.027,gold,n=6)
    s.use('chest')

def tassels(s,f,leg):
    # Short undercoat and two overlapping rows of heavier, tapering locks.
    # Scatter the ends of adjacent groups in opposite directions. The ankle
    # and the crook of the elbow have a shorter, finer inner layer.
    x=f*(.536 if leg else 1.464)
    y=2.303 if leg else 6.631
    z=.021 if leg else -.063
    if not leg:
        s.joint('tuft'+('L' if f<0 else 'R'),s.current,(x,y,z))
    length=1.562 if leg else 1.236
    radius=.402 if leg else .472
    start=len(s.xyz)
    def point(q,v,bump=0):
        inside=max(0,-sin(q)*f)
        ripple=.034*cos(17*q+1.544*v)+.023*sin(13*q-2.96*v)
        width=radius+.122*sin(pi*v)+.137*v+ripple+bump
        width*=1-(.453 if leg else .181)*inside
        drift=.042*f*v if not leg else .094*f*v
        h=length*v*(1-.27*inside-.235*max(cos(q),0)*(not leg))
        return x+drift+width*sin(q),y-h+.039*sin(6*q),z+(width+.033)*cos(q)-v*.09
    rows=[.799,.693,.481,.283,.091,0]
    s.loft([(v,1,1) for v in rows],'ae8b66',42,
           warp=lambda x,y,z,q,j:point(pi*.5-q,rows[j],-.063))
    n=14 if s.low else 53
    for row in range(1 if s.low else 2):
        for i in range(n):
            q=tau*(i+.524*row)/n
            rough=sin(8.374*i+.464*row)
            h=.947+.107*cos(i*3.807)-.211*row
            drift=.131*rough+.094*sin(5.35*i)
            thick=(.177 if s.low else .086)*(1+.199*sin(2.97*i))
            path=[]
            for j,(v,w) in enumerate([(0,.54),(.13,1),(.37,1.151),(.646,.959),(.861,.662),(1,.119)]):
                a=q+drift*v+.063*sin(q*7.28+v*6.229)
                p=point(a,v*h,.018+.062*row+.048*sin(pi*v))
                path.append((*p,w*thick))
            s.contour(path,tint('d5bc97',.906+.161*rough+.124*row),7)
    for i in range(start,len(s.xyz)):s.surface[i]=8
    for j in range(2):
        s.line([point(tau*i/27,.021+.046*j,.064) for i in range(28)],.045,tint('96743d',1-.206*j),7)

def headfan(s):
    s.use('head')
    s.loft([(9.008,.758,.768),(9.111,.792,.813),(9.236,.768,.798)],'d4b077',35,.018,
           warp=lambda x,y,z,q,j:(x,y+.19*z,z-.026))
    s.orb((0,9.453,-.12),(.697,.433,.641),'211a17',27)
    n=13 if s.low else 43
    for i in range(n):
        u=i/(n-1)
        w=sin(u*pi)
        a=-.83+1.103*u
        b=9.768+.872*w+.094*cos(23*u)
        d=-.096-1.036*(1-u)-.138*w
        path=[(.017,9.363,-.137,.121),(-.061,9.713,-.116,.113),
              (.141*sin(u*9.768),b*.476+4.917,d*.613,.112),
              (.298*cos(u*7.32),b,d,.071),(.311*cos(7.36*u),b+.117*cos(34*u),d-.117,.017)]
        s.contour(path,tint('493325',.882+.17*sin(16*a)+.17*cos(i*4.211)),7)
    for i in range(23):
        q=(i-11)*.144
        s.orb((.796*sin(q),9.146+.157*cos(q),.809*cos(q)-.016),(.052,.052,.038),hide if i%4 else '8c582e',9)

def anatomy(s,skin,k):
    # Surface relief follows the rib cage. Shallow obliques flow into the waist.
    def relief(x,y,z,q,j):
        u=abs(x)
        def g(x0,y0,w,h):return math.exp(-((u-x0)/w)**2-((y-y0)/h)**2)
        pec=.231*g(.568,6.982,.514,.343)-.061*g(.548,6.565,.47,.076)
        core=sum(.123*g(.233,6.323-.359*i,.178,.179) for i in range(3))
        side=.086*g(.644,6.23-.519*u,.226,.58)
        serratus=sum(.052*g(.788+.051*i,6.681-.278*i+.144*u,.206,.076) for i in range(4))
        pec+=.061*g(.435,6.791,.422,.224)-.042*g(.694,6.536,.418,.104)
        core+=serratus-.037*g(.009,5.916,.047,.491)
        sternum=-.083*g(.014,6.823,.077,.618)
        back=.091*g(.549,7.022,.461,.455)-.043*g(.016,6.781,.111,.966)
        return x,y,z+(pec+core+side+sternum if z>0 else back)*sin(q)
    rings=[(4.766,.941,.641),(5.112,.928,.636),(5.344,.967,.674)]
    for i in range(27):
        t=i/26
        rings.append((5.453+1.988*t,.961+.407*sin(1.693*t),.692+.098*sin(t*pi*.931),.039))
    rings.extend([(7.608,1.177,.605),(7.762,.923,.532),(7.939,.419,.388)])
    start=len(s.xyz)
    s.loft(rings[::2] if s.low else rings,skin,64,.002,relief,
           blend=lambda j:max(0,1-.571*j))
    if s.key=='zulu_impi':
        from inlay import pattern
        tone=pattern('sternum')
        for i in range(start,len(s.xyz)):
            x,y,z=vec(s.xyz[i])
            if z<.089 or y>7.661 or y<5.05:continue
            u=max(0,min(1,.731-.628*x))
            r,g,b=tone(u,(7.69-y)/2.677)
            ridge=min(1,(y-5.05)*3,(7.661-y)*5,z*1.71)
            light=max(-.56,min(1.357,2.411*(r*.677+g*.323-.331)))
            crease=.337*math.exp(-((y-6.543)/.117)**2)+.234*math.exp(-(x/.098)**2)
            crease+=.175*math.exp(-((y-5.491)/.159)**2)
            slope=.41*math.exp(-((abs(x)-.586)/.328)**2-((y-7.113)/.307)**2)
            edge=math.exp(-((abs(x)-.853)/.062)**2-((y-6.784)/.286)**2)
            rib=sin((y-.994*abs(x))*18.6)*math.exp(-((abs(x)-.816)/.255)**2-((y-6.343)/.513)**2)
            gain=.712+ridge*max(-.514,light*1.037+slope*1.91-crease*1.386+.126*rib-.244*edge)
            s.colors[i]=tuple(min(65535,round(q*gain*t)) for q,t in zip(s.colors[i],(.949,.981,.961)))

def character(s,a,skin):
    key=s.key; c,t=a['main'],a['trim']
    b,l,r,o=s.box,s.loft,s.rod,s.orb
    s.use('chest')
    if key=='zulu_impi':
        # Lay the cord against both clavicles and let the small pendant
        # follow the upper edge of the pectorals as the chest turns.
        s.use('chest')
        for f in [-1,1]:
            s.contour([(f*.301,7.984,.156,.024),(f*.513,7.744,.436,.034),
                       (f*.476,7.682,.597,.026),(f*.322,7.522,.719,.027),
                       (f*.16,7.312,.864,.033),(0,7.237,.952,.032)],'372924',9)
        s.contour([(0,7.268,.91,.073),(.021,7.147,1.013,.081),(-.052,6.986,1.041,.016)],'c6ae89',12)
        for f in [-1,1]:
            s.use('chest')
            for j in range(2):
                pts=[(.062*f,7.523+j*.139,.692),(f*.48,7.583+j*.114,.606),
                     (f*.817,7.614+j*.039,.491),(f*1.131,7.515,.286)]
                s.line(pts,.019,tint(skin,.856 if j else 1.064))
            s.use('shin'+('L' if f<0 else 'R'))
            tassels(s,f,True)
            s.use('arm'+('L' if f<0 else 'R'))
            tassels(s,f,False)
        s.use('pelvis')
        from inlay import weave
        def leatherwork(u,v,k):
            a=(.5-u)*3.354
            w=1.137+.166*v+.035*sin(15*a-.672*v)
            return (w*sin(a),5.103-v*(2.079+.141*sin(a*5)),(.871+.198*v+.074*sin(a*8-v)+.029*k)*cos(a)+.054)
        weave(s,'spots',leatherwork,'ad865d','ead8ad',49,47,flip=True)
        # Dark rosettes scatter over the original hide grain and follow the
        # same thigh weights as the cut edge.
        for i in range(45 if not s.low else 16):
            u=.073+(i*.538731)%.82
            v=.083+(i*.312613)%.826
            if (.311<u<.358 or .636<u<.717):continue
            def spot(x,y):
                px,py,pz=leatherwork(x,y,.87)
                return px*1.015,py,pz*1.015
            radius=.053+.044*(.5+.5*sin(i*9.61))
            patches=9 if not s.low else 5
            s.panel([spot(u+.251*radius*cos(j*tau/patches),v+.638*radius*sin(j*tau/patches)) for j in range(patches)],'4c2a18')
        for k0 in [.173,.31,.618,.751,.883]:
            s.line([leatherwork(k0,i/13,.931) for i in range(14)],.033,'4d3021')
        for j in range(17):
            v=(j+.5)/17
            x,y,z=leatherwork(v,.019,.822)
            s.contour([(x,5.134,z,.073),(x,4.931,z+.037,.067),(x+.041,4.824,z,.036)],bone,8)
        headfan(s)
    elif key in ('specops','modernat','atcrew','machinegun'):
        special=key=='specops'
        for f in (-1,1):
            s.use('chest')
            for j in range(2 if special else 1):
                x=f*(.297+.493*j)
                b((x,5.803,1-.208*j),(.439,.793,.294),tint(c,.737),(.089,.39*f*j,0),.37)
                b((x,6.022,1.149-.208*j),(.462,.283,.109),tint(c,1.149),(.104,.39*f*j,0),.36)
                b((x,5.918,1.209-.208*j),(.087,.217,.059),ink)
            if special:
                s.use('arm'+('L' if f<0 else 'R'))
                from forge import shell
                s.loft([(6.499,.489,.491,-.017,1.461*f),(6.603,.556,.538,.009,1.434*f),
                        (6.732,.556,.574,.011,1.411*f),(6.961,.509,.591,0,1.357*f),
                        (7.238,.553,.591,-.018,1.317*f),(7.456,.481,.501,-.013,1.287*f),
                        (7.633,.327,.389,.005,1.222*f)],'827446',29,.034,
                    warp=lambda x,y,z,q,j:(x,y+.065*sin(q*3+j*.644)+.044*f*x,z))
                shell(s,(f*1.761,7.069,.236),(.293,.594,.521),'645536',(.118,.367*f,.13*f),.326)
                shell(s,(f*1.91,7.129,.283),(.083,.287,.374),'373021',(.117,.386*f,.179*f),.181)
                for i in range(2):
                    b((f*1.951,7.078+i*.118,.313),(.036,.052,.261),'998361',(.114,.384*f,.141*f))
                s.use('thigh'+('L' if f<0 else 'R'))
                b((f*.866,3.228,.053),(.437,.851,.869),moss,(.026,0,.021*f),.31)
    elif key=='fieldmedic':
        s.use('chest')
        # Braided shoulder straps over a buttoned olive field shirt.
        for f in [-1,1]:
            s.line([(f*.952,7.616,-.317),(f*.863,7.727,.12),(f*.766,7.431,.677),
                    (f*.747,6.826,.794),(f*.715,6.145,.714),(f*.761,5.089,.516)],.094,'543921',9)
            s.box((f*.748,6.634,.824),(.249,.241,.083),brass,(0,.471*f,0))
            s.box((f*.772,6.634,.864),(.152,.163,.083),hide,(0,.471*f,0))
            s.panel([(f*.101,7.264,.896),(f*.412,7.856,.548),(f*.732,7.543,.653),
                     (f*.469,7.061,.917)],'907f57')
        for i in range(4):o((.071,5.713+i*.332,.899+.025*i),(.052,.059,.052),wood,8)
    elif key=='musket':
        for side,h in [(-1,'L'),(1,'R')]:
            s.use('elbow'+h)
            r((side*1.607,5.102,.683),(side*1.563,5.437,.413),.329,'ede0c3',.427,24)
            r((side*1.563,5.423,.432),(side*1.559,5.501,.376),.436,'c9b894',.409,24)
    elif key=='archaeologist':
        s.use('head')
        for f in (-1,1):
            for i in range(4):
                x=f*(.492+i*.039)
                s.contour([(x,9.245,-.296,.107),(x*1.16,8.685,-.352,.133),
                           (x+.137*f,8.263,-.453,.085),(x+.153*f,7.982-.091*cos(i*3),-.405,.01)],'543020',9)
        s.use('pelvis')
        b((.856,4.661,.526),(.816,.697,.459),hide,(0,.353,.078),.377)
        b((.856,4.871,.741),(.847,.311,.173),leather,(0,.349,.078),.348)
        o((.896,4.789,.836),(.069,.067,.034),brass)
    elif key=='rockband':
        for f,h in [(-1,'L'),(1,'R')]:
            s.use('elbow'+h)
            for j in range(3):
                y=5.19+j*.14
                z=.598-.091*j
                o((f*1.866,y,z),(.053,.058,.05),brass if j==2 else '410f1e',10)
    s.use('chest')
