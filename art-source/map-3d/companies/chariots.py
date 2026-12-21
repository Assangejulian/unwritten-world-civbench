"""Two-horse chariots with one driver or a driver and a standing archer."""
from forge import *
import team_finish as detail
from ensemble import compose
from coursers import horse
from regalia import hanging
from people import dress

def spoke(s,f,y,v,r,trim,egypt,scythian):
    x=2.41*f;center=V((x,y,v));u=V((f,0,0))
    s.joint('wheel'+str(f),'root',center)
    def rim(q,radius):return V((x,y+radius*cos(q),v+radius*sin(q)))
    n=8 if egypt else 11 if scythian else 8
    rimScale=1 if egypt or scythian else 1.659
    for i in range(n):
        q=tau*i/n
        tip=rim(q,r-.104)
        spindle(s,center,tip,(.093 if egypt else .113)*rimScale,trim if egypt else 'af7637',.069*rimScale,n=9)
        if not s.low:
            spindle(s,rim(q,r*.781),tip,.103,brass,.092,n=10)
            spindle(s,rim(q,r*.174),rim(q,r*.277),.126,brass,.093,n=9)
    profile=[(-.126,-.109),(-.116,-.199),(.118,-.199),(.154,-.13),(.165,-.079),
             (.128,-.041),(.11,0),(-.108,0),(-.143,-.049),(-.126,-.109)]
    count=22 if s.low else 47
    for i,(offset,rad) in enumerate(profile):
        for j in range(count):
            pos=rim(tau*j/count,r+rad*rimScale)+u*offset*rimScale
            s.point(pos,(iron if egypt or scythian else '503023') if 5<=i<=8 else wood if i<3 else trim,.934+.066*cos(3*j))
            if i:
                k=len(s.xyz)-1;m=k+1 if j<count-1 else k+1-count
                face=(k-count,k,m,m-count)
                s.faces.append(face if f==1 else tuple(reversed(face)))
    for j in range(n):
        if not s.low:s.orb(rim(tau*j/n,r-.123*rimScale)+u*(.169*rimScale),(.047,)*3,gold,7)
    spindle(s,center-u*.318,center+u*.321,.381,'6c3e20',.289)
    jewel(s,center+u*.312,u,.319,trim,iron,8)
    detail.wheel_iron(s,f,y,v,r,n,egypt,not (egypt or scythian))
    if scythian:
        # A fixed crescent rides on the axle cap while the wheel spins.
        s.use('root')
        spindle(s,center+u*.317,center+u*.701,.222,brass,.149,n=12)
        def crescent(t,b):
            off=2.943*t
            sweep=.227+(.431-.379*t)*(1-t**3)
            return (x+f*(.568+off),y+.293*sin(pi*t)-.441*t*t+(b-.5)*sweep*(1-t),
                    v-1.197*t*t-.426*t-.101*sin(pi*b)*(1-t))
        hanging(s,crescent,6,22,lambda i,j:tint('898078',.962+.162*cos(1.362*j-.144*i)))
        for q in [0,1]:
            s.line([crescent(i/17,q) for i in range(18)],.037,silver,7)
        for q in [0,.048,.073]:
            s.line([crescent(q,b/4) for b in range(5)],.039,brass,7)

def car(s,key):
    egypt=key=='maryannu_chariot';scythian=key=='scythed_chariot'
    c='254668' if scythian or egypt else '826138'
    t='ddac56' if egypt else 'c3944a'
    z=-3.483;y=2.238 if egypt else 2.063 if scythian else 2.282
    r,b,o=s.rod,s.box,s.orb
    s.use('root')
    for i in range(7):shell(s,(-1.483+i*.492,1.863,z-.132),(.502,.206,3.59),tint('774528',1+.067*sin(i*2.76)),cut=.117)
    # A dropped crossmember keeps the axle below the driver's footing.
    spindle(s,(-1.993,1.536,z),(1.993,1.536,z),.214,wood)
    for f in (-1,1):
        spindle(s,(1.882*f,1.502,z),(2.129*f,y,z),.196,iron,n=12)
        spindle(s,(2.066*f,y,z),(2.747*f,y,z),.169,iron,n=12)
    for f in (-1,1):
        spoke(s,f,y,z,y-.026,t,egypt,scythian)
    s.use('root')
    def profile(q):
        return 1.806*signed(sin(q),.689),1.823*signed(cos(q),.59)
    def curve(u,v):
        q=4.724*(u-.5)
        a,b=profile(q)
        return (a*(1+.092*v),1.967+v*((3.717 if egypt else 3.893 if scythian else 3.695)-.211*abs(q)),z+b)
    if not egypt:
        hanging(s,curve,5,32,lambda i,j:tint(c,.882+.123*cos(3.22*j+i*.077)))
        for k in range(19):
            u=(k+.5)/19
            if not scythian:s.line([curve(u,0),curve(u,1)],.057,wood,7)
            elif k%3==0:
                x1,y1,z1=curve(u,.53)
                normal=V((x1,0,z1-z)).normalized()
                jewel(s,(x1,y1,z1),normal,.208,t,brass,6)
    else:
        hanging(s,lambda u,v:curve(u,.711*v),5,28,lambda i,j:tint('2c5979',.913+.155*cos(3.18*j)))
        for j in range(8):
            s.line([curve(j/7,0),curve(j/7,1)],.067,brass,7)
        for i in range(21):
            x1,y1,z1=curve(i/20,.679)
            r((x1,y1,z1),(x1,y1-.521,z1),.079,'bf702d',.071,7)
    if egypt or scythian:
        for j in range(7):
            u=(j+.5)/7
            x1,y1,z1=curve(u,.372 if egypt else .543)
            normal=V((x1,0,z1-z)).normalized()
            jewel(s,(x1,y1,z1),normal,.171 if egypt else .251,gold,'29516c',5)
            if egypt:
                for v in (.544,.847):
                    s.line([curve((j+du)/7,.946-.442*du if v<.6 else .504+.442*du) for du in [0,.5,1]],.047,brass)
    if egypt or scythian:
        wall_paint(s,curve,egypt)
        if egypt:
            # Bound case fastened to the back rail, clear of the axle.
            p=V((-1.315,3.321,-5.694))
            q=V((-1.543,5.753,-6.83))
            spindle(s,(-1.472,3.308,-4.743),p,.19,brass,n=9)
            spindle(s,(-1.44,4.306,-4.882),p.lerp(q,.454),.132,wood,n=8)
            spindle(s,p,q,.427,'553321',.464,n=18)
            for level in [.124,.639,.875]:
                spindle(s,p.lerp(q,level),p.lerp(q,level+.048),.492,brass,n=17)
            for n in range(7):
                a=tau*n/7
                b=q+V((.34*sin(a),.106*cos(a),.25*cos(a)))
                c=b+V((.117*sin(a),.873+.138*cos(2*a),-.316+.149*cos(a)))
                spindle(s,b-(q-p)*.134,c,.051,wood,n=6)
                spindle(s,b.lerp(c,.521),c,.097,'aa7d54',.063,n=7)
    else:
        from inlay import weave
        for j in range(8):
            def panel(u,v,p):
                point=V(curve((j+.087+.829*u)/8,.141+.789*(1-v)))
                return point+V((point.x,0,point.z-z)).normalized()*(.052+p*.034)
            weave(s,'wicker',panel,'995426','c18438',16,24,j%2==0)
        for j in range(9):
            u=j/8
            s.line([curve(u,v/7) for v in range(8)],.117,'575048',9)
            for v in [.089,.817,.929]:
                o(curve(u,v),(.133,.129,.134),brass,10)
        for v in [.117,.932]:
            s.line([curve(j/32,v) for j in range(33)],.122,wood,10)
    detail.panels(s,curve,egypt,scythian)
    for v in [0,.706 if egypt else .82,1]:
        s.line([curve(i/32,v) for i in range(33)],.103 if v==1 else .082,t)
    for f in (-1,1):
        x0=.319
        path=[(f*1.227,1.849,-4.199),(f*1.151,2.027,-1.978),(f*x0,2.496,-.687),
              (f*x0,3.922,2.238),(f*x0,4.419,4.789)]
        s.line(path,.111,wood,10)
        s.line([(x,y+.082,z) for x,y,z in path],.022,t,6)
        for i in (1,2,3):o(path[i],(.146,.167,.149),brass)
        shell(s,(f*1.071,1.679,-4.631),(.288,.413,1.294),wood,(-.154,0,0))
    # The yoke moves with each breast instead of cutting through the
    # bobbing neck. The centre post disappears into its padded collar.
    for f,bone in [(-1,'mount'),(1,'mount_T')]:
        s.use(bone)
        p=s.bones[bone][1]
        x=p.x
        y=5.138*p.y/4.205;d=p.z+.676
        spindle(s,(0,4.427,4.776),(x,y,d),.132,wood,.167,n=12)
        spindle(s,(x-.891,y,d),(x+.891,y,d),.136,wood,n=14)
        for h in [-1,1]:
            u=h*f
            s.line([(x+u*.828,y,d),(x+u*.981,y-.437,d+.383),
                    (x+u*.876,y-.857,d+1.396),(x+u*.387,y-1.044,d+1.881)],.101,leather)
            jewel(s,(x+u*.981,y-.437,d+.383),(u,0,.327),.136,t,brass)
    s.use('root')

def brow_line(s,start,rise):
    """Fit each added headpiece to the already proportioned portrait beneath it."""
    for i in range(start,len(s.xyz)):
        x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
        h=min(1,max(0,(y-7.526)*.714))
        y+=h*(rise+.053*max(0,z))-.115*max(0,y-9.671)
        s.xyz[i]=blender(s.origin+V((.941*x,y,.956*z))*s.size)

def nemes(s):
    """A single folded linen hood with a striped lappet over each shoulder."""
    s.use('head')
    lapis='244462'
    goldleaf='b38d53'
    s.loft([(8.995,.756,.719,-.141),(9.203,.897,.946,-.056),
            (9.391,.976,.894,-.103),(9.611,.937,.903,-.156),
            (9.914,.775,.765,-.16),(10.093,.416,.461,-.157),(10.123,.117,.216,-.113)],lapis,38,.014,
           warp=lambda x,y,z,q,j:(x,y+.283*max(0,z) if j==0 else y,z))
    def band(u,v):
        q=(u-.5)*4.963
        r=1.005-.392*v**2
        return r*sin(q),9.231+.792*v-.16*(1-cos(q)),r*cos(q)-.076-.101*v
    for j in range(6):
        def stripe(u,v):return band(u,(j+v*.622)/6)
        hanging(s,stripe,2,28,goldleaf if j%2 else '7c6844')
    for f in [-1,1]:
        def fold(u,v):
            w=.846+.277*sin(pi*v)-.246*v*v
            x=w+.153*sin(pi*u)+.104*cos(5.145*u+.816*v)
            y=9.512-2.147*v-.151*u+.219*sin(u*pi)+.143*cos(v*pi)
            z=.527-1.196*u+.136*sin(8*u)-.294*sin(pi*v)+(.697+.538*sin(pi*u))*v*v
            return f*x,y,z
        hanging(s,fold,21,12,lambda j,i:lapis if j%2 else goldleaf)
        for u in (.026,.939):
            s.line([fold(u,i/21) for i in range(22)],.037,gold,8)
        for j in range(2):
            s.line([fold(i/12,.925+.062*j) for i in range(13)],.064 if j else .041,'9b6e37',8)
    s.contour([(0,9.187,.862,.064),(0,9.427,.933,.112),(0,9.682,.887,.131),
               (0,9.783,.961,.088),(0,9.762,1.069,.072)],gold,11)
    jewel(s,(0,9.421,.979),(0,.116,1),.112,brass,'1a6774',6)

def escort(s,egypt,span):
    """Different silhouettes on the rear platform of each chariot."""
    s.use('handL')
    x,y,z=(s.bones['handL'][1]-s.origin)/s.size+V((.001,-.143,.137))
    if not span:
        spindle(s,(x,y-2.163,z),(x,y+4.288,z),.116,'7a4728',n=12)
        detail.spear(s,(x,y,z),4.164,5.553,.216,gold)
        for i in range(4):
            k=y+3.886+.092*i
            spindle(s,(x,k,z),(x,k+.057,z),.136,brass,n=10)
        # A diagonal strap carries the small shield, leaving the other
        # hand free to gather the two reins as in the original atlas.
        s.use('chest')
        s.line([(-1.031,7.658,.503),(-.842,7.345,1.181),(-.413,6.889,1.451),
                (.609,5.826,1.162),(1.142,5.254,.511)],.103,'58311e',10)
        s.line([(-1.031,7.658,.503),(-1.043,7.691,-.136),(-.519,7.488,-1.127),
                (1.681,7.159,-1.271)],.119,leather,10)
        spindle(s,(1.97,6.449,-1.478),(1.021,5.997,-.804),.133,'6e411d',.098,n=12)
        n=V((.762,.173,.413)).normalized()
        a=V((1.892,7.142,-1.347))
        t=V((0,1,0)).cross(n).normalized()
        h=n.cross(t)
        for i,(r,col) in enumerate([(1.404,'5b341e'),(1.459,brass),(1.343,'8f5125'),(1.186,'9f7034')]):
            spindle(s,a+n*(i*.069),a+n*(.089+i*.069),r,col,n=37)
        jewel(s,a+n*.343,n,.511,brass,gold,9)
        for j in range(13):
            q=tau*j/13
            jewel(s,a+t*(1.049*sin(q))+h*(1.049*cos(q))+n*.344,n,.094,gold,brass,6)
    else:
        # The small recurved silhouette follows the rear guard's hand.
        h=1.042 if egypt else 1.174
        r=.057 if egypt else .078
        arc=[(x,y+h*dy,z+dz) for dy,dz in [(-3.321,-.193),(-2.79,-.474),(-2.19,-.502),
             (-1.706,-.324),(-.894,-.071),(-.47,.024),(0,0),(.58,.021),(1.348,-.132),
             (2.039,-.471),(2.677,-.532),(3.192,-.421),(3.548,-.116)]]
        s.contour([(*p,r*(1-.312*(i/6-1)**2)) for i,p in enumerate(arc)],'5b2e19',12)
        if not s.low:s.line([(a-.041,b,c+.026) for a,b,c in arc],.019,brass,6)
        # The string is bound at the tips and runs through one moving nock.
        knot=V((x,y+.243,z-.896))
        s.joint('nock','handL',knot)
        for end in [arc[0],arc[-1]]:
            start=len(s.xyz)
            s.contour([(*end,.024),(*knot,.022)],'f3dab1',7,weights=lambda j:1-j)
        s.joint('shaft','nock',knot)
        s.contour([(*knot,.037),(*(knot+V((0,0,3.737))),.033)],'dcad6d',8)
        spindle(s,knot+V((0,0,3.724)),knot+V((0,0,4.136)),.119,steel,.009,n=8)
        for side in [-1,1]:
            def flight(u,v):return knot+V((0,side*.113*v*(1-.66*u),.097+.537*u+.145*v))
            hanging(s,flight,2,4,'e2dbc9')
        s.use('handL')
        for i in (1,5,7,10):
            p=V(arc[i]);q=V(arc[i+1])
            spindle(s,p,p.lerp(q,.277),r+.012,gold,n=8)

def wall_paint(s,curve,egypt):
    # The wheels leave the upper edge and two side panels visible.
    for f in (-1,1):
        for j in range(3):
            middle=.5+f*(.126+.116*j)
            def field(t,v):
                u=middle+f*t*.049
                p=V(curve(u,.147+v*(.477 if egypt else .697)))
                p.x+=f*.044
                p.z+=.048*cos((u-.5)*4.724)
                return p
            for side in [-1,1]:
                s.line([field(side,i/13) for i in range(14)],.033,brass,7)
            for side in [-1,1]:
                def flourish(a):
                    return field(side*(.548*sin(a)+.257*sin(2*a)),.5-.397*cos(a))
                s.line([flourish(i*pi/16) for i in range(17)],.033,'c49049' if not egypt else 'bc7a35',6)
            if s.low:continue
            for x in [-1,1]:
                for i in range(2):
                    def stem(v):
                        return field(x*(.724-.153*v-.199*sin(2*pi*v)),.416*i+.139+.311*v)
                    s.contour([(*stem(v/9),.029-.011*(v/9)) for v in range(10)],'aa8038',6)
            for i in range(7):
                p=field(0,.194+i*.096)
                s.orb(p,(.056,.064,.052),gold,7)

def entourage(s,egypt,span):
    # Only the northern and Nile paintings show a second passenger.
    model=Sculpt('maryannu_noble' if egypt else 'caravan_guard',s.low) if span else s
    limn='cbbba3' if egypt else 'ae825a' if span else '9c6431'
    dress(model,dict(main=limn,trim='cca157',coat='tunic',family='foot',prop='team',
                     hat='band' if egypt else 'turban' if span else 'casque'))
    l,o=model.loft,model.orb
    model.use('head')
    start=len(model.xyz)
    if egypt:
        nemes(model)
    elif not span:
        l([(9.04,.846,.875),(9.333,.897,.893),(9.847,.688,.665),(10.205,.311,.419),
           (10.346,.191,.183)],brass,28)
        spindle(model,(0,10.219,.014),(0,10.573,.014),.127,brass,.068,n=12)
        model.orb((0,10.635,.012),(.126,.133,.136),gold,12)
        for f in [-1,1]:
            shell(model,(f*.642,8.761,.351),(.162,.91,.613),brass,(.149,.152*f,.082*f))
        l([(9.162,.851,.863),(9.264,.895,.892)],gold,27,
          warp=lambda x,y,z,q,j:(x,y+.076*z-.078*x*x,z))
    else:
        # Indigo lining below a red-edged ivory wrap.
        l([(9.034,.681,.724),(9.197,.793,.814),(9.457,.814,.806),
           (9.677,.692,.718),(9.921,.49,.567),(10.017,.168,.209)],'b9a585',31,.047)
        for j in range(5):
            y=9.151+.146*j
            w=.89-.028*j
            l([(y-.061,w-.099,w-.064),(y,w+.017,w+.063),(y+.138,w,w+.036),(y+.167,w-.037,w)],
              '902d21' if j in (0,3) else 'ceb798',34,.013,
              warp=lambda x,y,z,q,i:(x,y+(.206 if j<2 else -.196)*x+.04*z-.046*cos(3*q-.434*j),z))
        for f in [-1,1]:
            def cloth(u,v):
                return (f*(.646+.437*v+.094*sin(u*7)),
                        9.512-1.73*v+.093*cos(6.421*u),.124-u*(.82+.624*v)-.039*sin(14*u))
            hanging(model,cloth,10,17,lambda i,j:tint('af9373',.931+.195*cos(1.819*j-.23*i)))
            model.line([cloth(i/13,.924) for i in range(14)],.034,'862d1f',7)
    brow_line(model,start,.376 if egypt else .324 if span else .294)
    model.use('chest')
    if not span or egypt:
        from riders import chased_bronze
        chased_bronze(model)
        for f in [-1,1]:
            model.line([(f*1.187,7.723,.526),(f*1.368,7.281,.624),
                        (f*1.37,6.721,.461),(f*1.243,6.123,.376)],.048,brass,8)
        for j in range(4):
            y=7.194+.137*j
            l([(y,1.483-.128*j,1.173-.096*j),(y+.138,1.471-.128*j,1.169-.096*j)],
              '244564' if egypt and j%2==0 else gold,27,
              warp=lambda x,y,z,q,i:(x,y+.157*abs(x)-.216*z,z))
        model.use('pelvis')
        l([(2.226,1.294,.976),(3.123,1.326,1.021),(4.864,1.191,.958),(5.035,1.164,.871)],
          'ded1b8' if egypt else '714229',38,.042)
        if egypt:
            for j in range(12):
                y=2.511+.173*j
                l([(y,1.343,1.026),(y+.061,1.341,1.011)],'d7bf9a',32,.037,
                  warp=lambda x,y,z,q,n:(x,y+.225*x,z))
    else:
        l([(4.733,1.147,.877),(5.022,1.157,.969),(5.69,1.271,.996),
           (6.46,1.388,1.047),(7.238,1.456,1.065),(7.794,1.133,.764)],
          'c0ae92',34,.034)
        for f in [-1,1]:
            def sash_band(u,v):
                x=f*(1.073-1.796*v)+.251*(u-.5)
                return x,7.687-v*2.661,1.164*sqrt(max(.052,1-(x/1.561)**2))+.044*f
            hanging(model,sash_band,19,4,'873120' if f==1 else hide)
            for u in [0,1]:
                model.line([sash_band(u,i/17) for i in range(18)],.026,brass,6)
        l([(4.785,1.269,.959),(4.986,1.334,1.046),(5.211,1.254,1.027)],'74432d',34)
        for f,h in [(-1,'L'),(1,'R')]:
            model.use('arm'+h)
            for j in range(4):
                y=6.344+.24*j
                l([(y,.521,.597,0,1.462*f),(y+.214,.536,.591,0,1.472*f)],
                  '9a3127' if j%2==0 else 'cab798',21,.044)
        model.use('chest')
        spindle(model,(-.821,5.286,-1.034),(.924,7.624,-1.009),.486,'704123',.523,n=19)
        for i in range(4):
            p=V((-.821,5.286,-1.034)).lerp(V((.924,7.624,-1.009)),.091+.271*i)
            spindle(model,p,p+V((.057,.071,0)),.567,brass if i in (0,3) else '512b22',n=19)
        for j in range(8):
            z=-1.116+.183*cos(3.57*j)
            v=.123*j
            spindle(model,(.736+v,7.167,z),(1.562+v,8.777+.197*sin(3*j),z),.054,wood,n=7)
            spindle(model,(1.408+v,8.516,z),(1.577+v,8.86+.187*sin(3*j),z),.097,bone,.072,n=9)
    detail.charioteer(model,egypt,span,span)
    escort(model,egypt,span)
    return model

def chariots(s,a):
    k=s.key;span=k!='heavychariot'
    egypt=k=='maryannu_chariot'
    # All three painted chariots have two heads and two pairs of front legs.
    # Keep a separate travel cycle and a continuous rein for each horse.
    size=.866 if egypt else .779 if span else .809
    x=-1.548;z=4.049 if egypt else 4.463 if span else 4.079
    s.origin=V((x,0,z));s.size=size
    s.bones['mount']='root',V((x,5*size,z)),1
    horse(s,a,team=-1)
    detail.equipage(s,-1,egypt,k=='scythed_chariot')
    s.origin=V((0,0,0));s.size=1
    other=Sculpt(k,s.low)
    other.joint('mount','root',(0,5,0))
    horse(other,a,team=1)
    detail.equipage(other,1,egypt,k=='scythed_chariot')
    compose(s,other,'T',(-x,0,z+(.368 if egypt else .437 if span else .41)),size)
    car(s,k)
    if not span:
        s.origin=V((.069,1.978,-3.536))
        s.size=.812
        entourage(s,False,False)
        detail.character(s)
        return
    compose(s,entourage(s,egypt,True),'C',(-.198 if egypt else -.448,1.984,-4.698),
            .768 if egypt else .694)
    s.origin=V((.459 if egypt else .631,1.978,-2.723 if egypt else -2.348))
    s.size=.683 if egypt else .718
    dress(s,dict(a,prop='none',main='ceb78e' if egypt else '27465b',hat='band',coat='tunic'))
    start=len(s.xyz)
    if egypt:
        s.use('head')
        for f in (-1,1):
            def veil(u,v):
                ridge=sin(pi*u)
                x=.596+.289*v+.193*ridge+.049*cos(12*u-1.763*v)
                y=9.716-(2.158+.62*u)*v+.223*ridge+.096*sin(5*u+3*v)
                z=.418-(1.132+.597*v)*u+.089*sin(17*u+3*v)-.113*v
                return f*x,y,z
            hanging(s,veil,14,21,lambda i,j:tint('c7bbab',.991+.116*cos(1.244*j+.17*i)))
            for u in [.028,.091]:s.line([veil(u,i/14) for i in range(15)],.028,'9b7142' if u<.05 else 'ded1c2',7)
        s.loft([(9.227,.818,.894),(9.392,.832,.867)],'986d3d',27,
               warp=lambda x,y,z,q,j:(x,y+.067*z,z))
        s.loft([(9.321,.832,.913),(9.507,.878,.881),(9.768,.731,.769),
                (9.913,.526,.642),(10.061,.129,.173)],'dfd3c1',31,.023)
        brow_line(s,start,.122)
        s.use('pelvis')
        s.loft([(2.178,1.141,.889),(2.386,1.372,.913),(3.731,1.227,.932),
                (4.849,1.138,.886),(5.141,1.039,.784)],'c7b4a4',36,.048,
               warp=lambda x,y,z,q,i:(x,y-.196*x+.146*z,z))
        for i in range(3):
            y=4.847+.099*i
            s.loft([(y-.061,1.168,.91),(y+.093,1.154,.884)],tint('bc9f71',.88+.189*cos(i)),31,.024)
        for f,h in [(-1,'L'),(1,'R')]:
            s.use('arm'+h)
            s.loft([(6.391,.499,.522,0,1.431*f),(6.512,.516,.54,0,1.419*f)],brass,28)
    else:
        s.use('head')
        hue='364d61'
        s.loft([(9.103,.821,.817),(9.334,.83,.829),(9.626,.766,.727),
                (9.843,.579,.572),(9.971,.297,.326)],hue,29)
        s.loft([(9.061,.884,.921),(9.154,.902,.934),(9.218,.827,.905)],brass,32,
               warp=lambda x,y,z,q,i:(x,y+.091*z-.086*x*x,z))
        for j in range(3):
            y=9.287+j*.148
            s.loft([(y-.034,.841,.874),(y,.913,.961),(y+.152,.831,.847)],
                   tint('344e60',1.086+.189*sin(j*2.479)),34,.031,
                   warp=lambda x,y,z,q,i:(x,y+.134*x-.083*z+.051*sin(4*q+j),z))
        jewel(s,(0,9.369,.942),(0,.096,1),.123,brass,gold,6)
        brow_line(s,start,.123)
        for f,h in [(-1,'L'),(1,'R')]:
            shell(s,(f*.648,8.712,.106),(.111,.872,.524),hue,(.224,-.249*f,.038*f))
            s.use('arm'+h)
            for j in range(4):
                y=6.733+.246*j
                def collar(x,v,z,q,i):return x,v-.424*(x*f-1.393)+.033*z,z
                s.loft([(y-.123,.529,.581,.025,1.531*f),(y,.547,.594,.025,1.511*f),
                        (y+.28,.481,.544,.025,1.482*f)],'646465',23,.016,collar)
                s.loft([(y-.137,.553,.593,.025,1.531*f),(y-.083,.567,.6,.025,1.514*f)],brass,22,warp=collar)
            s.use('head')
        s.use('chest')
        for j in range(7):
            y=5.242+.303*j
            w=1.191+.044*j
            s.loft([(y,w,.946),(y+.094,w+.057,1.047),(y+.359,w,1.023)],hue,31,.011)
            s.loft([(y,w+.028,.969),(y+.047,w+.076,1.056)],brass,31)
            if not s.low:
                for i in range(16):
                    q=(i-7.5)*.186
                    s.orb(((w+.067)*sin(q),y+.146,1.048*cos(q)),(.042,)*3,gold,7)
        for f in (-1,1):
            def strap(u,v):
                x=f*(1.01-1.952*v)+.239*(u-.5)
                return x,7.538-v*2.357,1.17*sqrt(max(.074,1-(x/(1.535-.126*v))**2))+.033*f
            hanging(s,strap,18,3,'724222')
            for u in [0.,1.]:s.line([strap(u,i/17) for i in range(18)],.024,'ad7432',6)
        jewel(s,(0,6.353,1.213),(0,0,1),.145,gold,brass,7)
    detail.charioteer(s,egypt,span,False)
    detail.character(s)
