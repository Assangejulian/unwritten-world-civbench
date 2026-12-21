"""Costume props from the resting paintings, in the artist's joint frames."""
from forge import *

def bag(s,p,size,color,rot=0,strap=True):
    if s.key=='specops' and s.current=='pelvis':
        # Carry the right pouch on the belt, above the flexing outer thigh.
        # A pair of folded leather loops bridges the rolled edge of the coat.
        p=V(p)+V((.208,.138,-.043))
        size=(size[0],size[1],size[2]*.849)
        for z in (-.164,.164):
            shell(s,(1.116,4.699,z),(.382,.408,.136),tint(color,.753),(0,0,.416),.216)
    w,h,d=size;center=V(p)
    mat=Euler((0,rot,0)).to_matrix()
    def q(x,y,z):return center+mat@V((x*w,y*h,z*d))
    shell(s,p,size,color,(0,rot,0),.317,.98,.491)
    shell(s,q(0,.226,.475),(w*.998,h*.479,d*.284),tint(color,1.218),(0,rot,0),.38,.959,.536)
    for f in (-1,1):
        if strap:
            shell(s,q(.307*f,.068,.609),(w*.12,h*.721,d*.12),tint(color,.709),(0,rot,0),.217)
            s.box(q(.307*f,.007,.674),(w*.154,h*.141,.124*d),brass,(0,rot,0))
            s.box(q(.307*f,.007,.738),(w*.085,h*.078,.036),hide,(0,rot,0))
        if not s.low:
            s.line([q(.464*f,-.32,.463),q(.361*f,-.453,.459),q(0,-.467,.443)],.024,tint(color,1.453),6)
    if not s.low:
        for i in range(12):s.rod(q(-.431+.072*i,.388,.609),q(-.395+.072*i,.383,.61),.009,bone,n=5)

def shoulder(s,side,color,wide=.19):
    path=[(-side*.918,7.624,-.376),(-side*.94,7.763,.029),(-side*.862,7.611,.586),
          (-side*.574,7.086,.913),(-side*.128,6.614,.998),(side*.373,6.097,.911),
          (side*.797,5.498,.59),(side*1.223,4.97,.328)]
    for i in range(1,len(path)):
        a,b=V(path[i-1]),V(path[i]);along=(b-a).normalized()
        span=V((-along.y,along.x,.037)).normalized()*wide*.5
        s.panel([a-span,a+span,b+span,b-span],color)
    for j in (-1,1):
        s.line([(x+j*wide*.37,y+j*side*wide*.28,z+.009) for x,y,z in path],.021,tint(color,1.372),6)
    s.box((.403*side,6.083,.923),(.302,.252,.058),brass,(0,.158*side,.684*side))
    s.box((.403*side,6.083,.963),(.175,.144,.027),hide,(0,.158*side,.684*side))

def herbarium(s):
    s.joint('pouch','pelvis',(1.379,4.863,.023))
    # Open gussets and a recessed lining keep the stalks inside the pack.
    c=V((1.518,4.179,-.267))
    rot=1.433
    mat=Euler((0,rot,0)).to_matrix()
    def q(x,y,z):return c+mat@V((x,y,z))
    bag(s,c,(1.998,1.361,1.09),'754123',rot)
    shell(s,q(0,.658,0),(1.857,.128,.973),'301c16',(0,rot,0),.41)
    for f in (-1,1):
        shell(s,q(0,.656,f*.481),(1.81,.297,.115),'683421',(0,rot,0),.33)
        shell(s,q(.902*f,.662,0),(.147,.273,.876),'783f26',(0,rot,0),.32)
    for i in range(11):
        x=-.064+.164*sin(2.23*i)
        u=.028+.071*i
        z=-u-.147*sin(i*1.974)
        color=['657839','9b9947','455427','817533','657244'][i%5]
        start=V((1.559+x,4.617,z))
        end=V((1.922+x+.191*sin(3*i),5.818+.425*sin(2.473*i),z-.248-u*.923))
        s.rod(start,end,.031,'887440',.019,n=6)
        for k in range(4):
            a=start.lerp(end,.334+.205*k)
            f=1 if (k+i)%2 else -1
            w=V((.084+.038*k,.137+.044*cos(4*i+k),f*(.13+.042*k)))
            s.contour([(*a,.019),(*(a+.57*w),.095),(*(a+w),.078),(*(a+w*1.366),.005)],tint(color,.807+.119*k),7)
        if i in (4,9,10):
            for j in range(5):
                p=end+V((.073*cos(j*2.52),j*.036,.089*sin(j*2.52)))
                s.orb(p,(.059,.076,.053),'c69c44' if i==4 else '896080',8)
    # Cloth bound vials, tied below their broad folded lips.
    for i in range(2):
        a=q(-.644+i*.275,.578,.028+.111*i)
        b=a+V((-.044*i,.643-i*.128,-.063-.137*i))
        spindle(s,a,b,.141,bone,.16,n=14)
        spindle(s,a.lerp(b,.652),a.lerp(b,.731),.159,'ae8a54',n=14)
        for j in range(3):
            n=V((.075*cos(tau*j/3),.051,.075*sin(tau*j/3)))
            s.orb(b+n,(.088,.113,.082),tint(bone,.819+.1*j),8)
    s.use('chest')
    # Pinch the strap into the fist. The weighted bottom falls over the bag.
    s.line([(-.827,7.698,-.324),(-.784,7.811,.185),(-.727,7.592,.667),
            (-.402,7.083,.967),(-.052,6.704,1.014),(.209,6.491,1.201),
            (.326,6.267,1.217),(.493,6.062,1.123),(.691,5.791,.916),
            (1.027,5.242,.567),(1.311,4.825,.351)],.092,'654326',10)
    for f in (-1,1):
        s.contour([(f*.161,6.224,.943,.068),(f*.382,6.961,.93,.115),
                   (f*.579,7.594,.733,.149),(f*.827,7.817,.178,.126),
                   (f*1.147,7.686,-.323,.116),(f*1.329,7.138,-.489,.019)],'676035',14)
    for k in range(4):
        y=5.488+k*.292
        z=(.816,.82,.803,.847)[k]
        s.rod((.071,y,.663),(.071,y,z),.018,'674029',n=6)
        s.orb((.071,y,z),(.042,.037,.032),wood,8)

def linen(s,center,w,r,mat,cloth):
    """Rolled cloth with a spiral selvedge and two uneven hide loops."""
    def q(x,y,z):return V(center)+mat@V((x,y,z))
    spindle(s,q(-w,0,0),q(w,0,0),r,cloth,n=22)
    for f in (-1,1):
        for i,dx in enumerate((.05,.156)):
            u=f*w*(.591+.067*f+dx)
            spindle(s,q(u,0,0),q(u+.081*f,0,0),r+.019,leather if i else hide,n=18)
        spindle(s,q(w*f,0,0),q((w+.029)*f,0,0),r*.89,tint(cloth,.576),n=18)
        if not s.low:
            def coil(t):
                k=r*(.871-.783*t)
                return q((w+.038)*f,cos(tau*t*2.364)*k,sin(tau*t*2.364)*k)
            s.line([coil(i/46) for i in range(47)],r*.127,tint(cloth,1.083),6)

def satchel(s,key,p):
    if key=='fieldmedic':
        s.joint('pouch','pelvis',(1.3,4.941,-.339))
        center=V((1.493,4.197,-.649))
        rot=1.541
        mat=Euler((0,rot,0)).to_matrix()
        def q(x,y,z):return center+mat@V((x,y,z))
        bag(s,center,(1.704,1.669,.892),'75533a',rot,False)
        shell(s,q(0,.017,.508),(1.405,1.485,.222),'86633e',(0,rot,0),.42,.972,.5)
        for f in (-1,1):
            s.line([q(f*x,y,.614) for x,y in [(.579,.498),(.597,-.413),(.486,-.593),(0,-.627)]],
                   .022,'cf9d62',7)
            s.line([q(.824*f,.476,.1),q(.759*f,.953,-.08),q(.542*f,1.147,-.131)],.065,hide,8)
        # The leaf is an embroidered appliqué on the outside of the flap.
        s.rod(q(0,-.474,.633),q(0,.36,.633),.039,'394320',.017,n=8)
        for f in (-1,1):
            for i in range(3):
                y=-.319+.167*i
                points=[(0,y),(.192-.047*i,y+.032),(.391-.089*i,y+.292),
                        (.172-.056*i,y+.231),(0,y+.068)]
                mid=q(f*(.161-.047*i),y+.124,.7)
                for j in range(5):
                    a,b=points[j-1],points[j]
                    s.panel([q(f*a[0],a[1],.642),q(f*b[0],b[1],.642),mid],
                            '515c2e' if j<3 else '67743d')
        s.panel([q(-.097,.212,.645),q(0,.493,.658),q(.091,.217,.646),q(0,.094,.663)],'525f2c')
        linen(s,q(.003,1.016,.128),.846,.247,mat,'a29577')
        s.use('chest')
        shoulder(s,1,'665337')
        s.line([(-.918,7.624,-.376),(-.67,7.228,-.758),(.115,6.501,-.899),
                (.917,5.891,-.719),(1.246,5.188,-.582)],.094,'563c2d',9)
        return
    s.joint('held','handR',p)
    x,y,z=p
    def q(u,v,w):return V((x+u,y+v,z+w))
    bag(s,q(0,-1.144,0),(1.735,1.254,.931),'5f3824')
    # A round grip bridges the two brass links, clear of the folded linen.
    for f in (-1,1):
        s.contour([(*q(.572*f,-.596,0),.091),(*q(.529*f,-.179,0),.077),
                   (*q(.418*f,.001,0),.076),(*q(.361*f,.003,0),.098),(*q(0,0,0),.105)],'412719',12)
        spindle(s,q(.546*f,-.391,0),q(.539*f,-.263,0),.088,brass,n=12)
        shell(s,q(.843*f,-1.069,-.026),(.245,.728,.746),'4e2f22',(0,0,0),.301)
        shell(s,q(.946*f,-.904,-.018),(.156,.356,.753),'70442e',(0,0,0),.355)
        s.line([q(.895*f,-.587,.173),q(.975*f,-.811,.176),q(.975*f,-1.196,.163)],.042,leather)
        s.box(q(.993*f,-1.082,.161),(.073,.089,.101),brass)
    linen(s,q(0,-.558,.477),.873,.242,Euler((0,0,0)).to_matrix(),'d5c4a6')
    for f in (-1,1):
        s.line([q(.597*f,-.376,.28),q(.556*f,-.322,.611),q(.514*f,-.493,.732),
                q(.493*f,-.718,.733),q(.493*f,-1.17,.579)],.051,hide)
    if not s.low:
        for f in (-1,1):
            for i in range(6):
                s.rod(q(.759*f,-1.111-.078*i,.46),q(.759*f,-1.151-.078*i,.46),.009,'bd9365',n=5)

def field_notes(s):
    s.use('chest')
    a=V((.888,7.48,-1.773))
    spindle(s,(.419,5.271,-.766),a,.069,wood,.057,n=12)
    spindle(s,a,a+V((.14,-.23,-.207)),.079,brass,.054,n=12)
    u=V((.754,.077,-.421));v=V((-.194,.957,-.182))
    center=a+.827*v+V((.063,.025,-.219))
    def pt(i,f):
        ang=tau*i
        r=1-.857*f*f
        return center+u*(cos(ang)*r*.738)+v*(sin(ang)*r*1.129)+V((-.083*f,-1.671*f,-1.098*f))
    n=14 if s.low else 26
    for j in range(8):
        for k in range(n):
            p=pt(k/n,j/7)
            s.sheet.add(len(s.xyz))
            s.point(p,'f2e6cf',.927+.047*cos(k*4+j))
            if j:
                h=len(s.xyz)-1;a1=h if k<n-1 else h-n
                s.faces.append((h-n,a1-n+1,a1+1,h))
    s.line([pt(i/26,0) for i in range(27)],.063,wood)
    if not s.low:
        for j in range(14):
            for f in (-1,1):
                s.line([pt(j/14+f*k*.023,k/9) for k in range(9)],.009,'bfa880',5)
    for f in (-1,1):
        s.contour([(f*.871,7.75,-.618,.124),(f*.994,7.692,.22,.144),
                   (f*.984,7.362,.699,.131),(f*.94,6.733,.827,.131),
                   (f*.989,5.843,.621,.105),(f*1.147,5.502,.219,.107)],'6b442c')
    s.joint('pages','chest',(0,6.123,1.513))
    # Raised outer corners, a stitched spine and a specimen sketch. The
    # +Z edge is the top of the notebook, facing away from its owner.
    for f in (-1,1):
        slope=(0,0,.253*f)
        frame=Euler(slope).to_matrix()
        def page(x,y,z):return V((0,6.123,1.513))+frame@V((x*f,y,z))
        shell(s,page(.526,0,0),(1.064,.103,1.438),'563621',slope,.081,curve=.263)
        shell(s,page(.522,.102,0),(1.022,.124,1.384),'e2cba3',slope,.085,curve=.263)
        shell(s,page(.515,.166,0),(1.008,.019,1.365),'eee0bb',slope,.081,curve=.25)
        for j in (-1,1):
            s.line([page(.094,.009,j*.714),page(1,.009,j*.714),page(1.04,.015,j*.654)],.017,'ac824c',6)
        if s.low:continue
        for i in range(4):
            s.line([page(1.026,.069+i*.024,-.601),page(1.026,.076+i*.024,-.017),
                    page(1.026,.062+i*.024,.594)],.007,'b89369',5)
        for i in range(11 if f>0 else 3):
            v=-.547+i*.092
            for j in range(4):
                u=.162+.192*j
                s.line([page(u,.177,v),page(u+.056,.181,v+.017*cos(i)),
                        page(u+.122+.031*sin(14*i+2*j),.179,v+.008)],.008,'684933',5)
        if f<0:
            for i in range(9):
                u=.392+.091*i*.333
                v=-.255+i*.094
                f1=1 if i%2 else -1
                s.rod(page(u,.182,v),page(u+.031,.182,v+.095),.009,'54492a',n=5)
                s.panel([page(u,.183,v),page(u+f1*.171,.183,v+.016),
                         page(u+.216*f1,.184,v+.149),page(u+.084*f1,.185,v+.101)],
                        '636f42' if i%2 else '7c7441')
    spindle(s,(0,6.133,.799),(0,6.133,2.23),.077,'44291c',n=14)
    s.joint('pencil','handR',(1.64,4.84,.93))
    def stylus(h):return (1.64,4.84+h,1.038)
    spindle(s,stylus(-.423),stylus(-.329),.011,'47392f',.052,n=10,keep=True)
    spindle(s,stylus(-.329),stylus(.553),.052,'976137',.055,n=12)
    spindle(s,stylus(.534),stylus(.649),.065,brass,.061,n=12,keep=True)
    spindle(s,stylus(.646),stylus(.682),.062,hide,.042,n=12)

def spade(s,p):
    s.joint('held','handR',p)
    x,y,z=p
    y+=.233
    spindle(s,(x,y-3.938,z),(x,y+.284,z),.096,wood,.087)
    s.line([(x,y+.156,z),(x-.361,y+.618,z),(x-.29,y+.694,z),
            (x+.29,y+.694,z),(x+.361,y+.618,z),(x,y+.156,z)],.077,leather)
    spindle(s,(x,y-3.726,z),(x,y-4.327,z),.159,iron,.171)
    outline=[(-.553,.582),(-.499,.23),(-.448,-.298),(-.271,-.624),(0,-.782),
             (.271,-.624),(.448,-.298),(.499,.23),(.553,.582)]
    plate(s,(x,y-4.424,z),outline,.071,steel,(.246,0,0),.104)
    s.contour([(x,y-3.976,z+.211,.116),(x,y-4.186,z+.213,.139),(x,y-4.744,z+.064,.016)],iron)
    s.use('pelvis')
    bag(s,(-1.266,4.512,.006),(.914,1.126,.825),leather,-1.116)

def excavation_brush(s):
    # A splayed, bristle-tipped field brush, carried in the free hand.
    x,y,z=-1.64,4.84,1.039
    s.joint('brush','handL',(x,y,.93))
    s.loft([(y-.574,.058,.054,z,x),(y-.388,.081,.073,z,x),(y-.238,.072,.069,z,x),
            (y+.213,.079,.073,z,x),(y+.336,.059,.052,z,x),(y+.393,.029,.031,z,x)],'a46a39',16)
    spindle(s,(x,y-.634,z),(x,y-.417,z),.106,steel,.086,n=16,keep=True)
    for i in range(2):
        a=y-.609+.149*i
        spindle(s,(x,a-.026,z),(x,a+.017,z),.112,brass,n=12)
    s.loft([(y-.958,.162,.076,z,x),(y-.804,.119,.07,z,x),
            (y-.671,.092,.083,z,x),(y-.611,.084,.076,z,x)],'c6a97d',16,.012)
    if not s.low:
        for j in range(16):
            a=j*tau/16
            s.rod((x+.089*cos(a),y-.644,z+.082*sin(a)),(x+.161*cos(a),y-.976+.032*sin(a*3),z+.082*sin(a)),
                  .015,tint('bc935a',1+.232*sin(4*a)),.009,n=6)

def rolls(s,p,key):
    dig=key=='archaeologist'
    if dig:excavation_brush(s)
    s.joint('held','handR',p)
    x,y,z=p
    # The map is carried partly unfurled, with a compressed central grip.
    a,b=(.456,1.357) if dig else (.802,.936)
    for f,end in ((-1,a),(1,b)):
        r=(.151 if f<0 else .263) if dig else .157
        rows=[(0,.105),(.198,.104),(.298,.132),(.236+.522*end,r*.932),(end,r)]
        if f<0:rows.reverse()
        s.loft([(y+w*f,u,.976*u,z,x) for w,u in rows],'e5c78e' if dig else 'efe2c1',26,.008)
        d=y+f*end
        spindle(s,(x,d,z),(x,d+.016*f,z),r*.914,'76502e',n=18)
        def coil(t):
            q=t*tau*2.142
            return x+r*(.931-.796*t)*sin(q),d+.024*f,z+r*(.931-.796*t)*cos(q)
        n=25 if s.low else 48
        s.line([coil(i/n) for i in range(n+1)],r*.131,tint(bone,.987),6)
        if dig:
            s.line([(x+.108,y+f*.198,z+.023),(x+.133,y+f*.291,z+.048),
                    (x+.887*r,y+f*end,z+.573*r)],.014,'b4915a',6)
            spindle(s,(x,y+f*.259,z),(x,y+f*.322,z),.14,'ad7435',n=14)
        else:
            spindle(s,(x,y+f*.252,z),(x,y+f*.352,z),.141,'97322a',n=16)
            spindle(s,(x,y+f*.276,z),(x,y+f*.296,z),.147,'ce7452',n=16)
    if not dig:
        s.line([(x,y+.347,z+.124),(x+.012,y+.449,z+.195),(x+.107,y+.512,z+.147)],.032,'aa6733')
        s.orb((x+.054,y+.553,z+.171),(.141,.148,.073),'9f3827',16)
        for i in range(6):
            a=i*tau/6
            s.orb((x+.054+.065*cos(a),y+.553+.065*sin(a),z+.231),(.031,.029,.021),'bb5539',8)
    if key=='envoy':
        s.use('pelvis')
        bag(s,(1.143,4.431,-.206),(1.015,1.007,.517),hide,1.185)
        s.use('chest')
        for j in range(4):
            y=4.958+j*.152
            s.loft([(y,1.123,.813),(y+.094,1.146,.875),(y+.183,1.12,.807)],tint('bc7126',1.047+.096*cos(j*4)),30,.021,
                   warp=lambda x,y,z,q,k:(x,y+.083*x+.044*sin(q*3),z))
        from regalia import hanging
        for j in range(2):
            def tail(u,v):
                return (.283+.328*(u-.5)+.329*j+.096*sin(5*v),
                        5.158-(1.573-.228*j)*v-.062*u,1.103-.101*v+.064*j+.044*cos(u*6+.976*v)-.383*(1-v)**5)
            hanging(s,tail,15,7,'bd782a' if j else '965b22')
            s.line([tail(.042,i/15) for i in range(16)],.016,'d79f5a')
        from weave import sash
        sash(s,'633920',-1,.119,'9f7850',.201)

def instrument(s):
    p=V((-1.222,5.331,1.364))
    s.joint('guitar','chest',p)
    slope=(0,0,.392)
    mat=Euler(slope).to_matrix()
    def pos(x,y,z):return p+mat@V((x,y,z))
    outline=[(-.966,.084),(-.929,.497),(-.704,.742),(-.389,.768),(-.158,.657),(.093,.452),
             (.339,.417),(.841,.587),(1.517,.443),(.965,.248),(.738,.064),(.691,-.308),
             (.936,-.697),(.532,-.647),(.297,-.413),(.017,-.369),(-.354,-.603),(-.69,-.529),
             (-.919,-.362)]
    for offset,col,scale in ((-.062,'47151b',1.453),(-.022,'e4b482',1.417),(.016,'bc2625',1.363)):
        plate(s,p+V((0,0,offset)),[(x*scale,y*scale) for x,y in outline],.333,col,slope,.021,.038)
    # A contrasting pickguard, saddle, strings and a curved peghead. Keep
    # the inlays broad enough to read at the field camera's pixel size.
    pearl='ebdebd'
    nickel=enamel('bdbbb1',metal=.837)
    plate(s,pos(.134,.027,.114),[(-.646,.361),(-.499,.443),(-.29,.412),(.121,.241),
          (.55,.447),(.934,.529),(1.215,.471),(.741,.249),(.717,-.229),
          (.913,-.521),(.644,-.453),(.303,-.428),(-.234,-.58),(-.339,-.515),(-.228,-.199),
          (-.197,.159)],.079,pearl,slope,.016,.01)
    for x,y in ((-.839,-.255),(-.663,-.45),(-.462,-.548)):
        jewel(s,pos(x,y,.127),(0,0,1),.112,brass,pearl)
        s.contour([(*pos(x,y,z),r) for z,r in [(.045,.074),(.147,.083),(.216,.066)]],nickel)
    # A dark fingerboard with an ivory edge caps the maple neck.
    s.box(pos(2.823,.076,.083),(4.227,.363,.205),'885435',slope)
    plate(s,pos(2.864,.074,.193),[(-2.121,-.182),(2.117,-.136),(2.117,.138),
          (-2.121,.183)],.043,pearl,slope,.002,.009)
    plate(s,pos(2.867,.074,.207),[(-2.127,-.146),(2.12,-.116),(2.12,.121),
          (-2.127,.158)],.029,'382620',slope,.001,.006)
    for k in range(6):s.orb(pos(1.753+.519*k,.072,.226),(.039,.036,.018),pearl,9)
    peghead=[(-.461,.131),(-.281,.194),(-.239,.278),(.196,.398),(.411,.354),(.521,.231),
             (.487,.082),(.31,-.159),(.04,-.223),(-.281,-.183),(-.455,-.116)]
    plate(s,pos(5.321,.063,.143),peghead,.207,'7c3728',slope,.014,.029)
    plate(s,pos(5.321,.063,.188),[(x*.967,y*.948) for x,y in peghead],.057,'432321',slope,.014,.029)
    plate(s,pos(5.319,.124,.233),[(-.183,-.016),(.105,-.043),(.226,.07),(.088,.035)],.038,pearl,slope,.003,.007)
    s.box(pos(-.328,.036,.183),(.179,.369,.125),nickel,slope)
    for x in (.054,.411):
        s.box(pos(x,.047,.189),(.151,.367,.086),'382d2b',slope)
        if not s.low:
            for i in range(6):
                y=-.061+.042*i
                spindle(s,pos(x,y,.217),pos(x,y,.238),.014,silver,n=8)
    for f in (-1,1):
        for i in range(3):
            x=5.102+i*.239
            y=.081+(.207+.036*i)*f
            s.contour([(*pos(x,y-.095*f,.126),.041),(*pos(x,y+.217*f,.126),.048)],nickel,8)
            s.contour([(*pos(x,y+dy*f,.127),r) for dy,r in ((.119,.033),(.169,.081),(.243,.076),(.266,.031))],nickel,12)
            s.contour([(*pos(x,y-.105*f,.14),.071),(*pos(x,y-.105*f,.278),.053)],nickel,10)
    for i in range(11 if s.low else 20):
        x=.874+.157*i+.0026*i*i
        if s.low:x=.926+.344*i
        r=.019 if s.low else .011
        s.contour([(*pos(x,-.076+.008*x,.211),r),(*pos(x,.231-.006*x,.228),r)],nickel,6)
    for i in range(2 if s.low else 6):
        y=-.072+(.169 if s.low else .044)*i
        s.contour([(*pos(-.348,.043+y,.247),.016 if s.low else .006),
                   (*pos(4.958,.061+.86*y,.251),.015 if s.low else .005)],'e1c6a4',7)
    # A flat strap follows the moving guitar at both ends and rests over
    # the opposite shoulder. Its inside seam stays under the picking arm.
    path=[(-1.959,5.543,1.249,0),(-1.461,5.655,.614,.352),(-1.159,5.651,.045,.76),
          (-1.057,5.829,-.697,1),(-.724,5.971,-.886,1),(.114,6.473,-.986,1),
          (.633,7.088,-.868,1),(.757,7.727,-.473,1),(.79,7.857,.014,1),
          (.789,7.706,.579,1),(.687,7.31,.867,1),(.388,6.667,1.069,.819),
          (.129,6.14,1.232,.172),(.051,5.986,1.345,0)]
    axis=V((0,1,0))
    edges=[]
    for i,(x,y,z,weight) in enumerate(path):
        tangent=V(path[min(i+1,len(path)-1)][:3])-V(path[max(i-1,0)][:3])
        tangent.normalize()
        axis=(axis-axis.dot(tangent)*tangent).normalized()
        if i==4:axis=V((-.516,.854,0))
        if i==6:axis=V((-1,.134,0)).normalized()
        if i>=7:axis=V((-1,.0,.0)) if i<10 else V((-.922,.397,0))
        edges.append([V((x,y,z))+axis*u for u in [-.126,-.088,.088,.126]])
        for j,point in enumerate(edges[-1]):
            s.point(point,'59321f' if j in (1,2) else 'c28a47',1,weight)
            if i*j:
                n=len(s.xyz)-1
                s.faces.append((n-5,n-4,n,n-1))
    for j in (0,3):
        s.contour([(*row[j],.022) for row in edges],tint(hide,1.32),7,lambda i:path[i][3])
    for i in (0,-1):s.orb(path[i][:3],(.094,.098,.092),brass,12)
    # One flared trouser leg passes over the knee. Move the seam to the
    # inside of the leg and vary its folds from hem to hip.
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('shin'+h)
        x=f*.536
        def press(x,y,z,q,j):
            cuff=max(0,1-(y-.421)/.58)
            leg=max(0,1-abs(y-2.426)/.723)
            crease=math.exp(-((x-f*.531)/.082)**2)
            ox=.051*sin(3*q+1.127*j)+.068*cos(q+.397*f)
            pleats=.014*cos(9*q+.536*y)+.027*crease
            pleats+=.044*cos(3.483*y+6*q)*leg+.043*cos(4*q+1.937*y)*cuff
            if z>0:z+=.061*crease*leg+.076*leg
            return x+pleats*cos(q),y+ox*(leg+cuff)+.092*z*cuff,z+pleats*sin(q)
        rows=[(.398,.532,.714,.169,x),(.443,.574,.752,.17,x),(.527,.553,.707,.13,x),
              (.718,.544,.663,.077,x),(.802,.523,.629,.063,x),(.922,.537,.587,.041,x),
              (1.053,.522,.552,.013,x),(1.357,.468,.498,.002,x),
              (1.865,.431,.459,.004,x),(2.106,.426,.433,.026,x),
              (2.257,.467,.486,.032,x),(2.381,.464,.489,.073,x),(2.487,.461,.487,.093,x),
              (2.579,.487,.508,.063,x),(2.692,.478,.485,.071,x),
              (2.794,.456,.474,.047,x),(3.291,.484,.516,.039,.53*f),
              (3.884,.516,.558,-.011,.523*f),(4.349,.499,.552,-.045,.511*f)]
        s.loft(rows,'8f2531',42,warp=press,blend=lambda j:max(0,min(1,(rows[j][0]-2.137)/.739)))
    s.use('chest')

def objects(s,a):
    key=s.key
    p=(1.64,4.84,.93)
    if key=='herbalist':herbarium(s)
    elif key in ('surgeon','fieldmedic'):satchel(s,key,p)
    elif key in ('envoy','archaeologist'):rolls(s,p,key)
    elif key=='naturalist':field_notes(s)
    elif key=='militaryengineer':spade(s,p)
    elif key=='rockband':instrument(s)
    else:return False
    return True
