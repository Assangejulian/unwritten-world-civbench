"""Accessories and silhouettes of the painted infantry companies."""
from forge import *

def trail_pouch(s,sun):
    """A pinched hide purse and a woven travel pouch hanging off opposite belt folds."""
    from regalia import hanging
    from inlay import weave
    color='843b20' if sun else '784127'
    center=V((-.933,4.172 if sun else 4.263,.758))
    mat=Euler((.032,-.752,-.144 if sun else .112)).to_matrix()
    def q(x,y,z):return center+mat@V((x,y,z))
    # The same seams continue around the sides and the underside.
    def form(u,v,relief=0):
        a=(u-.5)*tau
        f,b=sin(a),cos(a)
        full=sin((.025+.948*v)*pi)**.539
        fold=sin(7*a-.194+3*v)+.675*cos(5*a-2*v)
        width=.492 if sun else .464
        w=width*(.837+.182*full-.291*max(0,v-.784)*4.62)
        if not sun:w*=1-.327*v**.88+.097*full
        d=.119+.117*full+.084*v
        pleat=.042*fold*(1-.923*v)
        arc=.186*f*f*v**3
        y=.542-1.132*v+.049*f+arc+.024*cos(a*4)*v
        return q(w*f+.051*v,y,(d+relief+pleat)*b-.052*f*f+.054*full)
    cols=16 if s.low else 44
    levels=7 if s.low else 21
    hanging(s,form,levels,cols,lambda i,j:tint(color,.851+.164*cos(.845*j+.123*i)+.103*sin(i*.711)))
    for v in [0,1]:
        hanging(s,lambda u,t:form(.25+.5*u,v).lerp(form(.25-.5*u,v),t),1,cols//2,'563322')
    def lid(u,v,r=0):
        fall=.398 if sun else .458
        xz=abs(u*2-1)
        reach=(.227 if sun else .208)*(.949-.258*v**3)
        f=.5+reach*(2*u-1)
        t=v*(fall+.139*(1-xz*xz))
        p=form(f,t,.073+r*.017)
        p.y+=.173*(1-v)**4-.061*v*v*(1-xz*xz)+.023*cos(8*u+2*v)
        p.z-=.138*(1-v)**4
        return p
    if sun:
        weave(s,'chuspa',lid,'753525','e9c994',28,23)
        def apron(u,v,r):return form(.326+.348*u,.366+v*.612,.022+r*.018)
        weave(s,'chuspa',apron,'742d19','cf9d5a',24,28,True)
    else:
        hanging(s,lid,5 if s.low else 16,8 if s.low else 23,
                lambda i,j:tint('8a5432',.896+.079*cos(.681*j+.248*i)+.074*sin(i*.648)))
    for u in [.25,.75]:
        s.line([form(u,i/levels) for i in range(levels+1)],.028,'532716',7)
    for u in [0,1]:s.line([lid(u,i/10) for i in range(11)],.023,'4b2716',6)
    s.line([lid(i/22,1) for i in range(23)],.023,'ddb170' if sun else '55311b',7)
    for f in (-1,1):
        x=f*.246
        hanging(s,lambda u,v:q(x+.121*(u-.5),.456+v*.411,.169-.391*v*v),6,3,'683820')
    if not s.low:
        for i in range(15):
            s.line([lid(.037+.061*i,.947,1),lid(.071+.061*i,.947,1)],.008,'dba56f',5)
        if sun:
            for i in range(9):
                a=form(.318+.046*i,.981,.042)
                s.contour([(*a,.026),(*(a+V((.021,-.14+.021*sin(i*1.44),.016))),.011)],
                          'd39861' if i%2 else '963827',6)
        else:
            a=lid(.5,.957,1.)
            s.orb(a,(.076,.063,.056),'53351d',12)
            s.orb(a+mat@V((0,.018,.04)),(.056,.044,.056),'b48040',10)
            s.line([lid(.483,.911,1.),lid(.433,.998,1),lid(.498,1.078,1),
                    lid(.581,1,1),lid(.531,.911,1.)],.014,hide,6)

def strap_loop(s,point,key):
    x,y,z=point
    # Drooping sling with a folded leather cradle.
    s.joint('held','handR',point)
    d=3.167 if key=='slinger' else 2.756
    for f in (-1,1):
        s.contour([(x+f*.06,y+.099,z,.046),(x+f*.082,y-.42,z+.044,.034),
                   (x+f*.181,y-d*.61,z+.114,.033),(x+f*.278,y-d+.281,z+.124,.058),
                   (x+f*.191,y-d+.037,z+.112,.092),(x,y-d,z+.09,.082)],hide)
    s.loft([(y-d-.112,.086,.092,z+.091,x),(y-d-.017,.249,.179,z+.093,x),
            (y-d+.171,.296,.166,z+.078,x),(y-d+.258,.222,.094,z+.074,x)],leather,18)
    s.use('pelvis')
    trail_pouch(s,key=='warakaq')
    if key=='slinger':
        for j in range(3):
            def belt(x,y,z,q,k):return x,y+.082*x+.037*sin(q*4),z
            s.loft([(4.899+.116*j,1.188,.877),(5.029+.116*j,1.157,.894)],
                   '70462c' if j%2 else hide,28,.028,belt)
    else:
        s.use('held')
        s.orb((x,y-d+.259,z+.092),(.227,.249,.179),'807563',16)
        for f in (-1,1):
            s.line([(x,y-d-.029,z+.268),(x+f*.227,y-d+.071,z+.223),
                    (x+f*.254,y-d+.331,z+.172)],.039,'8c6238',8)

def stave(s,p,key):
    x,y,z=p
    s.joint('held','handR',p)
    top,low={'pikeman':(10.262,4.872),'pikeandshot':(5.528,7.316),'skirmisher':(3.931,5.852),
             'persian_immortal':(4.354,6.087),'janissary':(2.839,6.207)}.get(key,(6.386,4.978))
    if key=='janissary':
        shell(s,(x,y+(top-low)*.5,z),(.224,top+low,.277),'714224',cut=.061,taper=.84,curve=.839)
        spindle(s,(x,y-1.09,z+.114),(x,y+top+.119,z+.114),.074,steel)
    else:
        spindle(s,(x,y-low,z),(x,y+top,z),.091,wood,.077,n=12)
        spindle(s,(x,y+top-.524,z),(x,y+top+.021,z),.116,iron,.137,n=12)
        relief(s,1,(x,y+top+.236,z),(.028,0),.134,.361,2,silver,.051,.036)
        for f in (-1,1):
            s.panel([(x-.104,y+top+.227,z),(x,y+top+.991,z),(x+.104,y+top+.227,z),(x,y+top+.066,z+.098*f)],
                    silver if f>0 else iron)
    spindle(s,(x,y-low,z),(x,y-low+.242,z),.107,brass,n=10)
    for j in range(3):spindle(s,(x,y+top-.257-.115*j,z),(x,y+top-.2-.115*j,z),.126,brass,n=10)
    if key=='pikeman':s.joint('support','held',(x,y+3.612,z))
    else:s.joint('plant','held',(x,y-low,z))
    if key in ('skirmisher','persian_immortal'):
        s.use('handL')
        normal=(0,0,1)
        center=V((-1.55,5.092 if key=='skirmisher' else 5.237,1.482))
        # Both backs close round the raised knuckles, also in the field mesh.
        handle=V((-1.64,4.84,.965))
        spindle(s,handle-V((0,.349,0)),handle+V((0,.364,0)),.084,hide,n=13)
        for d in (-1,1):
            a=handle+V((0,d*.34,0))
            b=V((a.x,a.y+.062*d,1.417))
            s.contour([(*a,.084),(*a.lerp(b,.26),.093),(*a.lerp(b,.774),.082),(*b,.123)],'564026',12)
        if key=='skirmisher':return round_shield(s,center)
        for i,(depth,col,w) in enumerate([(-.133,'392e24',1.047),(.027,brass,1.013),(.142,wood,.939),(.205,hide,.821)]):
            s.loft([(2.779,.344,.111),(2.931,.739,.124),(3.511,1.037,.143),
                    (4.451,1.155,.144),(6.03,1.154,.143),(7.107,1.021,.143),
                    (7.623,.759,.133),(7.791,.337,.106)],col,32,
                    warp=lambda x,y,z,q,j:(center.x+w*x,5.245+(y-5.245)*w*1.037,center.z+z+depth-.336*x*x))
            if i==3 and not s.low:
                for j in range(36):
                    y=3.074+.126*j
                    size=.939*(1-.321*abs((y-5.24)/2.27)**3)
                    s.line([(center.x+x,y+.061*sin(n*pi*1.21),center.z+.344-.314*x*x)
                           for n in range(19) for x in [size*(n/9-1)]],.039,tint('aa7441',1.11 if j%2 else .89),6)
                for j in range(13):
                    x=(j-6)*.139
                    top=2.301-.499*x*x
                    s.line([(center.x+x,5.24+top*(n/10-1),center.z+.361+.043*cos(n*2.21+j*pi)-.314*x*x)
                           for n in range(21)],.031,'83603d',5)
        if not s.low:
            for i in range(17):
                q=i*tau/17
                dx=.992*cos(q)
                b=center+V((dx,2.069*sin(q),.348-.322*dx*dx))
                s.orb(b,(.051,.051,.041),gold,8)
        jewel(s,center+V((0,0,.345)),normal,.438,brass,iron,7)

def round_shield(s,p):
    """Bowed oak planks under a rolled band with a hammered central boss."""
    from regalia import hanging
    metal=enamel('5c5a57',metal=.741,finish=229)
    radius=1.384
    def at(x,y,d):
        return p+V((x*radius,y*radius,d+.151-.229*(x*x+y*y)))
    for back in (True,False):
        for i in range(9):
            def plank(u,v):
                x=(2*(u+i)/9-1)*.999
                y=(2*v-1)*sqrt(1-x*x)
                d=-.164 if back else .026*sin(pi*u)-.008*cos(3*v+i)
                return at(x,y,d)
            hue=tint('56331f' if back else '875933',1+.083*sin(i*1.752))
            hanging(s,plank,6 if s.low else 13,3 if s.low else 9,hue)
            if not s.low and not back:
                s.contour([(*plank(0,j/16),.014) for j in range(17)],'47311e',6)
                for j in range(3):
                    s.contour([(*plank(.192+j*.271+.034*cos(k*.93+i),k/16),.009)
                               for k in range(3,15)],tint(hue,.784+sin(3*i+j)*.189),5)
    count=24 if s.low else 61
    for r,d,w,c in [(1,-.082,.112,iron),(.934,.024,.041,metal),(.986,-.189,.062,hide)]:
        s.contour([(*at(r*cos(tau*i/count),r*sin(tau*i/count),d),w) for i in range(count+1)],c,13)
    if not s.low:
        for i in range(23):
            q=i*tau/23
            s.orb(at(.968*cos(q),.968*sin(q),.023),(.036,.036,.039),'aaa39a',10)
    s.loft([(.068,.443,.443),(.153,.466,.466),(.196,.434,.434),(.211,.316,.316),
            (.276,.303,.303),(.41,.117,.117),(.419,.068,.068)],metal,32,
           warp=lambda x,y,z,q,j:p+V((x,-z,y)))
    if not s.low:
        for i in range(9):
            q=i*tau/9
            s.orb(p+V((.389*cos(q),.389*sin(q),.206)),(.041,.041,.024),brass,9)

def stringbow(s,p):
    x,y,z=p
    s.joint('held','handR',p)
    for f in (-1,1):
        path=[(x,y,z,.121),(x,y+.541*f,z+.173,.118),
              (x,y+1.04*f,z+.421,.103),(x,y+1.806*f,z+.563,.094),
              (x,y+2.517*f,z+.351,.084),(x,y+3.042*f,z-.198,.074),
              (x,y+3.414*f,z-.347,.068),(x,y+3.667*f,z-.271,.047)]
        # Continuous tangent from the carved centre to the recurved tips.
        curve=[]
        steps=2 if s.low else 6
        for n in range(len(path)-1):
            a,b=V(path[n]),V(path[n+1])
            u=(b-V(path[max(0,n-1)]))*.5
            v=(V(path[min(len(path)-1,n+2)])-a)*.5
            for i in range(steps):
                t=i/steps
                q=a*((1+2*t)*(1-t)**2)+b*((3-2*t)*t*t)
                q+=u*t*(1-t)**2-v*t*t*(1-t)
                curve.append((q[0],y+(q[1]-y)*1.058,q[2],q[3]*1.097))
        curve.append((x,y+3.877*f,z-.271,.044))
        s.contour(curve,'714024',16)
        if not s.low:
            for side in (-1,1):
                s.contour([(a,b,c+side*.83*d,d*.308) for a,b,c,d in curve],
                          'b7773e' if side>0 else '472b1c',7)
            for i in (1,2,9,10,16,17,35,36):
                a,b=curve[i:i+2]
                spindle(s,a[:3],b[:3],a[3]*1.061,'bc8851' if i%2 else '3e271b',b[3]*1.073,n=14)
        spindle(s,(x,y+.216*f,z+.04),(x,y+.421*f,z+.08),.131,hide,.126,n=14)
    # The two end loops follow the bow. The centre loop can move with the hand.
    s.joint('tension','held',(x,y,z-.311))
    s.loft([(y+v,.018,.018,z-.311,x) for v in (-3.772,-.038,.038,3.772)],
           'baa481',7,blend=lambda j:1 if j in (0,3) else 0)
    s.use('chest')
    spindle(s,(.584,5.25,-.999),(-1.07,7.735,-1.114),.329,hide,.419,n=20)
    spindle(s,(-.956,7.541,-1.102),(-1.108,7.773,-1.121),.443,leather,n=20)
    for i in range(6):
        t=(i-2.5)*.139
        spindle(s,(-.873+t,7.5,-1.146),(-1.418+t,8.366-.147*sin(i*1.33),-1.132),.052,wood,.043,n=9)
        edge=(-1.307+t,8.127-.147*sin(i*1.33),-1.132)
        end=(-1.501+t,8.499-.173*sin(i),-1.143)
        spindle(s,edge,end,.079,'977149',.039,n=9,keep=True)
        if not s.low:
            s.panel([edge,(-1.396+t,end[1]-.177,-1.269),(-1.469+t,end[1]-.01,-1.246),end],'b08b5a')
def staff(s,p,k):
    t='d2ad66'
    x,y,z=p
    s.joint('held','handR',p)
    height={'apostle':3.311,'guru':3.001,'warriormonk':3.726,'great_person':3.847}[k]
    low={'warriormonk':6.411,'guru':5.947,'great_person':6.537,'apostle':6.332}[k]
    s.joint('plant','held',(x,y-low,z))
    s.use('held')
    spindle(s,(x,y-low,z),(x,y+height,z),.081 if k!='warriormonk' else .101,wood,.126,n=16)
    spindle(s,(x,y-low,z),(x,y-low+.274,z),.108,brass,.111,n=14)
    for j in range(3):
        h=y+height-.328*j
        spindle(s,(x,h-.139,z),(x,h,z),.132,brass,.142,n=14)
    if k=='apostle':
        spindle(s,(x,y+height,z),(x,y+height+.874,z),.149,brass,.081,n=14)
        center=V((x,y+height+.691,z))
        for f in (-1,1):
            jewel(s,center,(-f*.611,0,f*.787),.617,gold,'efd282',12)
        for i in range(12):
            q=tau*i/12
            r=V((.787*cos(q),sin(q),.611*cos(q))).normalized()
            s.rod(center+r*.456,center+r*(.862 if i%3==0 else .731),.088,brass,.012,n=9)
            s.orb(center+r*.594,(.079,)*3,gold,10)
    elif k=='great_person':
        s.contour([(x,y+height-.166,z,.121),(x,y+height+.096,z+.055,.138),
                   (x+.024,y+height+.234,z-.116,.141),(x+.054,y+height+.461,z-.09,.082),
                   (x+.029,y+height+.689,z+.069,.033)],wood,12)
    elif k=='guru':
        s.orb((x,y+height+.098,z),(.152,.219,.129),brass,16)
        s.joint('rosary','handL',(-1.64,4.84,.93))
        def loop(t):
            a=pi*t
            return -1.64+.271*sin(a)*(.396+.546*sin(a/2)),3.786+1.054*cos(a),.93+.074*sin(a)
        s.contour([(*loop(j/27),.036 if s.low else .026) for j in range(55)],hide,7)
        for j in range(37):
            q=tau*(j+.5)/37
            u=q-.27*sin(2*q)+.039*sin(4*q)
            s.orb(loop(u/pi),(.082,.104,.082) if s.low else (.077,.082,.076),tint('432116',.863+.335*cos(j)) if j%6 else brass,9)
        s.contour([(-1.64,2.747,.93,.042),(-1.64,2.666,.93,.071),(-1.64,2.444,.93,.099)],'9e3c18',9)
    if k=='warriormonk':return
    s.use('chest')
    # The bound book rests on the apostle's palm. The storyteller's
    # manuscript and the guru's beads hang from their individual wrists.
    if k=='guru':
        for i,lower in enumerate([.831,1.26,1.57]):
            def arc(v):
                x=.646*cos(pi*v)
                return x,7.578-lower*sin(pi*v),.718+.576*sin(pi*v)+.082*i
            s.contour([(*arc(j/32),.037 if s.low else .032) for j in range(33)],'2d1a10',7)
            for j in range(20+3*i):
                a=j/(19+3*i)
                p0=arc(a)
                s.orb(p0,(.078,.104,.081) if s.low else (.082,.091,.083),tint('4a2313',1.243+.28*cos(j*1.954)),10)
            if i==2:
                p0=V(arc(.49))
                jewel(s,p0,(0,0,1),.143,brass,'632618',6)
    elif k=='great_person':
        s.joint('folio','handL',(-1.64,4.84,.93))
        x,y,z=-1.64,4.84,.93
        for i in (-1,1):
            spindle(s,(x,y+.108*i,z),(x,y+.926*i,z),.147,bone,.167,n=22)
            for n in [0,1,2]:
                p=y+i*(.823+.033*n)
                spindle(s,(x,p,z),(x,p+.021*i,z),.17,'977446' if n==1 else 'd5be8a',n=18)
            spindle(s,(x,y+i*.917,z),(x,y+.941*i,z),.059,'77572d',n=12)
        spindle(s,(x,y-.166,z),(x,y+.179,z),.129,'cdb681',n=17)
        spindle(s,(x,y+.295,z),(x,y+.381,z),.172,'922516',n=16)
        jewel(s,(x,y+.304,z+.158),(0,0,1),.086,gold,'793522',7)
    elif k=='apostle':
        s.joint('folio','handL',(-1.64,4.84,.93))
        x,y,z=-1.629,5.717,.986
        shell(s,(x,y,z),(1.217,1.433,.406),'e2c99a',cut=.124,curve=.173)
        for f in (-1,1):
            shell(s,(x,y,z+.243*f),(1.314,1.523,.098),'492613',cut=.083,curve=.223)
            for inset in [.073,.149]:
                a=.653-inset;b=.762-inset
                paths=[(x+a*i,y+b*j,z+.297*f) for i,j in [(-1,1),(1,1),(1,-1),(-1,-1),(-1,1)]]
                s.line(paths,.021 if inset<.1 else .012,'b08344',6)
        shell(s,(x-.627,y,z),(.172,1.536,.53),'5a321e',cut=.162,curve=.641)
        for i in [1,2,6,7]:
            shell(s,(x-.647,y-.78+.194*i,z),(.176,.063,.552),'966b3d',cut=.136)
        for i,r in [(0,.269),(1,.144)]:
            jewel(s,(x,y,z+.31+.034*i),(0,0,1),r,brass,'613617' if i==0 else '804322',8)
        s.line([(x+.224,y-.536,z+.243),(x+.283,y-.919,z+.284),(x+.325,y-1.137,z+.251)],.042,'961f20')
    s.use('chest')

def vigil(s,p):
    # Pendant and prayer book have different anchors.
    x,y,z=p
    s.joint('held','handR',p)
    end=V((x,y-2.358,z))
    for j in range(3):
        u=V((cos(j*tau/3),0,sin(j*tau/3)))
        s.rod(p,end+u*.373,.021,brass,n=6)
        if not s.low:
            for n in range(14):
                s.orb(V(p).lerp(end+u*.373,n/14),(.033,.071,.033),gold,8)
    s.loft([(y+h,w,w,z,x) for h,w in [(-2.967,.139),(-2.857,.364),(-2.602,.47),(-2.403,.428),
        (-2.314,.536),(-2.228,.491),(-2.196,.312),(-1.928,.107)]],brass,24,.031)
    for i in range(12):
        q=i*tau/12
        s.orb((x+.443*cos(q),y-2.516,z+.443*sin(q)),(.054,.077,.052),hide,8)
    s.use('chest')
    for i,(z,col) in enumerate(((.933,hide),(1.091,bone),(1.258,'5c3021'))):
        shell(s,(-.41,6.784,z),(1.079,1.429,.122 if i!=1 else .264),col,(-.073,-.151,-.217),.103,curve=.19)
    for f in (-1,1):
        s.box((-.402+f*.448,6.834-f*.087,1.344+f*.063),(.092,1.339,.064),brass,(-.107,-.142,-.204))
    spindle(s,(-.405,6.831,1.279),(-.415,6.846,1.398),.196,'573220',.171,n=15)
    jewel(s,(-.419,6.846,1.397),(-.104,.065,1),.214,gold,hide)
    if not s.low:
        for i in range(3):
            s.rod((-.318+.1*i,7.414-.021*i,1.245),(-.295+.1*i,7.404-.021*i,1.324),.038,brass,n=7)

def escutcheon(s,key):
    """Gently bowed shields with a painted field, bound edges and raised devices."""
    s.use('handL')
    cx=-1.516
    y0=5.068
    w,h,depth,hue={
        'roman_legion':(1.567,2.675,.443,'bc211d'),
        'praetorian_guard':(1.386,2.526,.44,'45204f'),
        'wuju_guard':(1.311,2.597,.198,'332929'),
        'manatarms':(1.386,2.517,.254,'d6c5aa'),
        'zulu_impi':(1.325,2.927,.227,'271f1b')
    }[key]
    roman=key=='roman_legion'
    oval=key in ('praetorian_guard','zulu_impi')
    def point(u,v,d=0):
        u=max(-1,min(1,u));v=max(-1,min(1,v))
        if key=='zulu_impi':q=(1-abs(v)**1.613)**.759
        elif oval:
            q=(1-abs(v)**1.81)**.594
        elif key=='manatarms':q=1-.967*max(0,-v)**2.132
        else:q=1-.151*min(1,max(0,abs(v)-.869)/.131)**2.013
        x=u*q
        z=1.386+depth*(1-x*x-.21*v*v)+d
        return (cx+x*w,y0+h*v,z)
    n,m=(10,12) if s.low else (25,32)
    edge='7e562b' if key!='zulu_impi' else '33261f'
    for back in (False,True):
        for i in range(m+1):
            v=-.999+1.998*i/m
            for j in range(n+1):
                u=-1+2*j/n
                p=point(u,v,-.134 if back else 0)
                color=hide if back else hue
                if not back:
                    if key=='zulu_impi' and ((u-.197*cos(4*v))*(v-.09)>.074 and abs(v)<.694):
                        color='e8d7bc'
                    if key=='manatarms' and u<0:color='82291f'
                    if key=='wuju_guard' and j%3==0:color='24201f'
                s.point(p,color,(.843+.157*sin(j*4.6)+.054*cos(i*.56)) if i not in (m,0) else .516)
                if i*j:
                    k=len(s.xyz)-1
                    indices=(k-n-2,k-n-1,k,k-1)
                    s.faces.append(tuple(reversed(indices)) if back else indices)
    # The carrying hand is visible from behind. Follow the same knuckle
    # center as hands.hand and keep the lining on the curved inner surface.
    handle=V((-1.636,4.836,1.016))
    top=handle+V((0,.376,0))
    bottom=handle-V((0,.346,0))
    hidework=key=='zulu_impi'
    ironwork=brass if roman or oval and not hidework else iron
    spindle(s,bottom,top,.091,hide,.094,n=14)
    limit=.842 if not hidework else .936
    for side in (-1,1):
        a=top if side==1 else bottom
        b=V(point(-.074,side*.228-.063,-.121))
        s.contour([(*a,.088),(*a.lerp(b,.193),.112),(*a.lerp(b,.773),.092),
                   (*b,.125)],leather if hidework else ironwork,10)
        s.rod(b,b-V((0,0,.104)),.187,hide if hidework else iron,.169,11)
        if not s.low:
            s.rod(b-V((0,0,.094)),b-V((0,0,.144)),.093,brass,.069,9)
            if hidework:
                for j in range(2):
                    v=side*(.301+.047*j)-.063
                    s.line([point(i*.13,v,-.167) for i in range(-3,4)],.036,'caa074',7)
            else:
                for t in (-1,1):
                    p=point(.753*t,side*.315,-.161)
                    s.orb(p,(.063,.066,.048),brass,7)
            for j in range(3):
                spindle(s,a+V((0,-side*(.027+j*.047),0)),a+V((0,-side*(.057+j*.047),0)),
                        .098,tint(leather,1.224),n=11)
        # The raised lining also conceals the join between the two back panels.
        s.line([point(side*.242,-limit+2*limit*i/13,-.111) for i in range(14)],
               .069,'583320' if not hidework else '32241e',8)
    if roman:
        from inlay import weave
        for sign in [-1,1]:
            def field(u,v,p):
                return point((.013+.867*u)*sign,.913-1.826*v,.029+.039*p)
            weave(s,'eagle',field,hue,'e4ad48',35,105,flip=sign<0)
    for f in (-1,1):
        s.line([point(f,-1+2*i/m,-.065) for i in range(m+1)],.084,edge,8)
        if not oval:s.line([point(-1+2*i/n,f,-.065) for i in range(n+1)],.084,edge,8)
        if key!='zulu_impi':
            s.line([point(.942*f,-.977+1.954*i/m,.018) for i in range(m+1)],.041,gold,8)
            if not oval:s.line([point(-.935+1.87*i/n,.979*f,.012) for i in range(n+1)],.041,gold)
            if not s.low:
                for i in range(13):
                    s.orb(point(f*.899,-.879+1.762*i/12,.031),(.041,.041,.033),brass,8)
    if key=='wuju_guard':
        if not s.low:
            for i in (-1,1):
                s.line([point(.797*i,-.84+j*.069,.03) for j in range(25)],.022,brass)
        return
    if key=='zulu_impi':
        from inlay import weave
        def oxhide(u,v,p):
            return point(1-2*u,.991-1.982*v,.017+.013*p)
        weave(s,'buffalo',oxhide,hue,'e4d5c0',48,92,flip=True)
        for i in range(22):
            y=(i-10.5)*.064
            for f in (-1,1):
                s.line([point((.071+k*.047)*f,y,.058) for k in range(6)],.044,
                       'e2d2b1' if y>.14 or y>-.21 and (y-.118)*f>0 else '31251d',7)
        s.contour([(cx,y0+h*v,point(0,v,.061)[2],.073) for v in
                   (-1.131,-1,-.75,-.49,0,.49,.75,1,1.143)],hide,10)
        s.contour([(cx,y0+h+.249,point(0,1,.061)[2],.091),(cx,y0+h+.426,1.781,.126)],hide,9)
        s.orb((cx,y0+h+.479,1.767),(.147,.262,.137),'8c7349',14)
        for i in range(11):
            q=i*tau/11
            s.contour([(cx,y0+h+.343,1.772,.066),(cx+.141*cos(q),y0+h+.539,1.771+.148*sin(q),.086),
                       (cx+.213*cos(q),y0+h+.664+.12*sin(q*7),1.775+.198*sin(q),.019)],tint('826140',1+.241*cos(q*3)),6)
        return
    if key=='manatarms':
        # The counterchanged lilies are laid flat against the painted field.
        from regalia import hanging
        def leaf(points,pigment):
            for left,right in zip(points,points[1:]):
                s.panel([point(x,y,.024) for y,x in [(left[0],left[1]),(left[0],left[2]),
                                                     (right[0],right[2]),(right[0],right[1])]],pigment)
        for f in (-1,1):
            col='832b1c' if f>0 else 'ddc9a4'
            # Both halves taper into the divided centre line.
            leaf([(v,0,f*w) for v,w in [(-.464,.014),(-.259,.101),(-.133,.062),(-.06,.054),
                  (.021,.087),(.134,.143),(.246,.176),(.332,.154),(.474,.086),(.55,.009)]],col)
            points=[(.054,-.133,.047),(.116,-.084,.055),(.179,.083,.061),
                    (.231,.167,.069),(.312,.211,.076),(.412,.193,.089),
                    (.485,.129,.084),(.494,.06,.069),(.454,.024,.038),(.423,.028,.009)]
            def wing(u,v):
                k=min(len(points)-2,int(v*(len(points)-1)))
                t=v*(len(points)-1)-k
                a,b=points[k:k+2]
                x,y,w=(p+(q-p)*t for p,q in zip(a,b))
                dx=b[0]-a[0];dy=b[1]-a[1]
                offset=w*(u*2-1)/math.sqrt(dx*dx+dy*dy)
                return point(f*(x+dy*offset),y-dx*offset*.654,.029)
            hanging(s,wing,len(points)*2,4,col)
            leaf([(v,f*inner,f*edge) for v,inner,edge in [(-.312,.35,.366),(-.259,.184,.309),
                  (-.163,.085,.221),(-.079,.074,.164)]],col)
            s.panel([point(f*x,y,.044) for x,y in [(0,-.149),(.291,-.149),(.304,-.073),(0,-.073)]],col)
        return
    for f in (-1,1):
        for sign in (-1,1):
            for i in range(0 if roman else 6):
                y=.082+i*.054
                stop=(.776-i*.078) if roman else .722
                dy=.159+.041*i if roman else .186+.019*i
                s.contour([(*point(f*x,sign*(y+dv),.073),r) for x,dv,r in [
                    (.074,0,.03),(.24,.031,.051),(.41,.083,.046),(stop,dy,.008)]],gold,7)
                if not s.low:
                    s.line([point(.114*f,sign*(y-.041),.061),point(.366*f,sign*(y+.031),.054),
                            point(.572*f,sign*(y+dy*.56),.049)],.023,brass)
        s.contour([(*point(x,f*y,.063),d) for x,y,d in
             [(0,.04,.061),(-.197,.322,.049),(.108,.513,.047),(-.338,.836,.011)]],gold)
    center=V(point(0,0,.132))
    jewel(s,center,(0,0,1),.553,brass,steel if roman else gold,8)
    s.orb(center+V((0,0,.137)),(.354,.356,.259),steel if roman else gold,20)

def lacquer(s,guard):
    """Register the front plates from the two court portraits on curved steel."""
    from inlay import weave
    from regalia import hanging
    s.use('chest')
    o,l=s.orb,s.loft
    binding='ab803e' if guard else '981e16'
    hue=enamel('483b37' if guard else '3c383a',metal=.651)
    edge='826033' if guard else '66231b'
    def body(u,v,k=0):
        a=(u-.5)*2.916
        rounded=sin((.032+v)*2.861)
        ridge=max(0,cos(18*a))**5
        w=1.204-.216*v+.183*rounded+.025*ridge
        d=.799+.178*rounded+.073*k+.028*ridge
        return (w*sin(a),7.581-2.574*v-.227*(1-v)*cos(a)+.088*cos(a*2.13),d*cos(a)+.126)
    weave(s,'guard' if guard else 'qin',body,hue,gold,63,55,True)
    for j in range(1,10):
        v=j/10
        accent=brass if j in (1,9) else '554438' if guard else '463335'
        s.line([body(i/35,v,1) for i in range(36)],.023 if guard else .018,accent,6)
    for f in [-1,1]:
        for u in (.122,.146):
            s.line([body(1-u if f>0 else u,j/18,1) for j in range(19)],.046 if u<.13 else .021,binding,6)
        if not s.low:
            for v in [.178,.374,.563,.74]:
                for index in range(5):
                    u=.5+f*(.059*index+.021)
                    color='b08a51' if guard else '9d3421'
                    s.line([body(u-.014,v+.013,1.12),body(u,v-.031,1.131),body(u+.014,v+.016,1.12)],.016,color,5)
    if not s.low:
        for j in range(9):
            for i in range(1,14):
                x,y,z=body(i/14,(j+.78)/10,1)
                o((x,y,z),(.033,.039,.029),brass if (i+j)%3 else 'c69558',7)
    # The two overcoats close under a raised, curved collar.
    for f in (-1,1):
        def lapel(u,v):
            q=f*(.113+.711*u+.088*v)
            return (sin(q)*(1.288-.566*v),7.254+.556*v+.086*u,
                    cos(q)*(1.063-.428*v)+.031*sin(5*u)+.019*sin(pi*v))
        hanging(s,lapel,9,14,hue)
        for u in (.121,.931):
            s.line([lapel(u,i/10) for i in range(11)],.033,edge,6)
        s.line([lapel(i/13,.894) for i in range(14)],.024,brass,6)
    if guard:
        l([(7.572,.857,.748),(7.702,.799,.681),(7.916,.621,.516),(8.003,.519,.449)],
          '332833',34,.018,warp=lambda x,y,z,q,i:(x,y-.217*z+.055*x,z))
        for i in range(2):
            l([(7.863+.08*i,.689-.066*i,.543),(7.912+.08*i,.664-.069*i,.552)],
              'c09951' if i==1 else '6f5839',38,warp=lambda x,y,z,q,j:(x,y-.213*z+.074*x,z))
    else:
        s.line([(.918,7.719,.665),(.541,7.04,1.105),(.053,6.558,1.181),(-.538,5.89,1.074),
                (-.914,5.261,.768)],.068,'734424')
        for j in range(3):
            l([(7.473+j*.118,.73,.638),(7.661+j*.118,.753,.643)],'862019' if j%2 else '403139',24,
              warp=lambda x,y,z,q,k:(x,y-.089*z-.083*x,z))
    s.use('pelvis')
    l([(4.881,1.153,.967),(5.227,1.112,.964)],'543222',32,.018)
    for y in [4.877,5.184]:
        l([(y,1.162,.972),(y+.067,1.175,.984)],edge,36)
    for i in range(16):
        a=tau*(i+.5)/16
        o((1.164*sin(a),5.063,.982*cos(a)),(.06,.068,.063),brass,9)
    jewel(s,(0,5.046,1),(0,0,1),.25,brass,gold,9)
    if guard:
        # The wide, gilt-edged belt cuts across the lower scale courses.
        col=enamel('8c673d',metal=.796)
        deep=enamel('483837',metal=.447)
        def cinch(x,y,z,a,k):
            return x,y+.056*x-.053*z+.043*cos(2*a),z+.058
        l([(4.946,1.196,1.044),(5.013,1.233,1.117),(5.29,1.242,1.136),
           (5.659,1.261,1.108),(5.701,1.231,1.081)],deep,53,.005,cinch)
        for i in range(3):
            y=5.042+i*.286
            l([(y-.039,1.259,1.133),(y+.008,1.266,1.147),(y+.049,1.26,1.132)],col,60,.003,cinch)
        jewel(s,(0,5.226,1.259),(0,0,1),.296,col,brass,11)
        if not s.low:
            for f in [-1,1]:
                for i in range(6):
                    q=f*(.331+.213*i)
                    u,b=sin(q),cos(q)
                    for j in [0,1]:
                        p=cinch(1.265*u,5.184+.278*j,1.129*b,q,j)
                        o(p,(.037,.036,.033),col,8)
    else:
        from belongings import bag
        # A narrow russet case and its shoulder loop show below the elbow.
        bag(s,(1.209,4.533,.374),(.761,1.368,.399),'693621',1.083,False)
    count=8 if guard else 12
    for j in range(count):
        q=tau*(j+.5)/count
        gap=.149 if guard else .039
        def flap(u,v,k=0):
            a=q+(u-.5)*(tau/count-gap)
            a+=(-1 if q>pi else 1)*.064*v if guard else .039*sin(q)*v
            r=1.129+v*(.417 if guard else .618)+.024*k
            d=.978+v*(.394 if guard else .321)+.021*k
            return (r*sin(a),4.924-(2.261 if guard else 1.934)*v-.114*v*cos(q*3.66)+.071*abs(u-.5),d*cos(a))
        if guard and j in (0,1,6,7):
            weave(s,'guard_hem',flap,hue,gold,17,38,j in (6,7))
        else:
            if not guard and j in (0,1,2,9,10,11):
                weave(s,'qin_flap',flap,hue,'aa7655',18,26,j>6)
            else:hanging(s,flap,13,8,hue)
        for u in [.012,.987]:s.line([flap(u,i/12,1) for i in range(13)],.031,binding,6)
        for v in [.929,.996]:s.line([flap(i/9,v,1) for i in range(10)],.033,edge if v<.93 else binding,6)
        if not s.low:
            n=7 if guard else 6
            for row in range(1,n):
                v=row/n
                s.line([flap(i/7,v,1) for i in range(8)],.018,'2a2226' if guard else '5c5550',6)
                for u in [.23,.77]:o(flap(u,v-.041,1),(.027,.038,.028),brass if guard else '9c4526',8)
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('arm'+h)
        if not guard:
            l([(6.111,.431,.449,0,1.493*f),(6.187,.493,.527,0,1.489*f),
               (6.293,.503,.537,-.013,1.476*f),(6.516,.466,.509,-.023,1.441*f)],'bb3323',27,.026,
               warp=lambda x,y,z,q,i:(x,y-.109*z+.057*cos(q*4+.51*i),z))
        for y in [6.226,6.398]:
            l([(y,.502,.52,-.019,1.46*f),(y+.126,.532,.542,-.008,1.457*f)],binding,24,.019)
        s.use('elbow'+h)
        for j in range(3 if guard else 2):
            lift=.121*(1-.411*j) if guard else 0
            p=(f*(1.619-.046*j),5.021+.239*j+lift,.774-.211*j-.858*lift)
            a=V(p)+V((-.041*f,.227,-.19))
            w=.321+.049*j-lift*.557 if guard else .254+.071*j
            spindle(s,p,a,w,hue if guard else '694433',w+.026,n=18)
            spindle(s,p,V(p).lerp(a,.139),w+.018,edge,n=16)
    s.use('chest')

def court_helm(s,guard):
    """The golden and black caps rise to separate bosses above the brow."""
    hue=enamel('886641' if not guard else '414040',metal=.873 if guard else .718)
    trim=enamel('bc9452' if not guard else '916a36',metal=.781)
    rings=[(9.099,.728,.771,.033),(9.142,.794,.827,.039),(9.21,.809,.883,.029),
           (9.311,.786,.852,-.006),(9.491,.741,.807,-.044),(9.633,.669,.762,-.071),
           (9.775,.579,.674,-.086),(9.908,.452,.54,-.09),(9.981,.351,.436,-.092),
           (10.034,.218,.254,-.093),(10.048,.092,.127,-.084)]
    def curve(x,y,z,q,j):
        side=cos(q)
        return x,y+(.061-.154*side*side)*(1-j/10)**2,z+.061*max(0,sin(q))**3*(1-j/10)
    s.loft(rings,hue,52,.004,curve)
    for f in [-1,1]:
        y=9.139+.079*f
        s.loft([(y,.791,.882,.024),(y+.032,.818,.901,.022),(y+.061,.812,.881,.021)],
               trim if f<0 else '442820',54,.005,
               lambda x,y,z,q,j:(x,y+.061-.153*cos(q)**2,z+.063*max(0,sin(q))**3))
    s.loft([(10.013,.225,.24,-.091),(10.069,.191,.228,-.097),(10.113,.112,.159,-.098)],trim,22)
    if not s.low:
        for i in range(8 if guard else 6):
            a=i*tau/(8 if guard else 6)
            f,b=sin(a),cos(a)
            path=[]
            for j,(y,w,d,z) in enumerate(rings[3:]):
                p=curve((w+.006)*f,y,(d+.007)*b+z,pi*.5-a,j+3)
                path.append((*p,.022 if guard or i%3 else .032))
            s.contour(path,'605645' if guard else trim,6)
        for j in range(32):
            a=j*tau/32
            x=sin(a)*.808
            y=9.253-.153*sin(a)**2
            z=cos(a)*.888+.033+.064*max(0,cos(a))**3
            s.orb((x,y,z),(.031,.041,.033),trim,7)
    neck_curtain(s,guard)

def neck_curtain(s,guard):
    from regalia import hanging
    s.use('head')
    hue=enamel('39383b',metal=.702)
    def curtain(u,v):
        a=(.941 if guard else .967)+(tau-(1.882 if guard else 1.934))*u
        w=.733+v*(.195 if guard else .148)
        ripple=.021*cos(a*14)+.013*sin(11*v+1.361*a)
        return ((w+ripple)*sin(a),9.151-v*(1.218+.107*cos(a))+.035*cos(a*5),
                (.802+.221*v+ripple)*cos(a)-.034-.081*v)
    hanging(s,curtain,18,39,hue)
    for i in range(6):
        y=(i+.697)/6
        s.line([curtain(j/42,y) for j in range(43)],.021,'805a31' if guard else '4f3934',6)
    for u in [0,1]:
        s.line([curtain(u,i/12) for i in range(13)],.056,brass if guard else '6b3323',6)
    if not s.low:
        for i in range(22):
            for j in range(5):s.orb(curtain((i+.5)/22,(j+.411)/5),(.033,.046,.031),brass,7)
    for f in [-1,1]:
        s.contour([(f*.676,9.08,.323,.072),(f*.642,8.741,.382,.076),(f*.484,8.371,.344,.066),
                   (f*.161,8.164,.493,.038)],'352320',8)
    if guard:
        spindle(s,(0,10.009,-.128),(0,10.258,-.129),.119,'867153',.033)
    else:
        from portrait import lock
        for i in range(7 if s.low else 17):
            f=.132*cos(4.817*i)
            hue=tint('821919',1.114+.226*sin(2.879*i))
            t=sin(i*3.34)
            path=[(f*.53,10.018,-.042,.05),(f,10.184,-.068,.091),
                  (f*1.171,10.304+t*.04,-.337,.097),(f*1.19,10.216+t*.071,-.742,.096),
                  (f*1.299,9.926+t*.098,-1.076,.118),
                  (f*1.306,9.537+t*.117,-1.34,.105),(f*1.297,9.112+t*.088,-1.483,.075),
                  (f*1.553,8.757+.219*t,-1.747+t*.094,.011)]
            lock(s,path,(.921,.113,.172),hue,.885)
        spindle(s,(0,9.968,-.097),(0,10.116,-.052),.203,brass,.144)
    return True

def sode(s,f):
    """Blue silk lacing ties the shoulder courses to the two rounded cap rails."""
    from regalia import hanging
    lacquer=enamel('25375a',metal=.411)
    blue=enamel('29446d',metal=.322)
    edge=enamel('b28b4e',metal=.629)
    def apron(u,v,d=0):
        q=(u-.5)*2.321
        t=v**.763
        bow=.083*cos(q*1.463)
        roll=.039*sin(9*v+.928*u)
        return V((f*(1.084+.752*t+(.191+d+.133*t+roll)*cos(q)+bow),
                  7.817-1.667*v-.068*t+.068*cos(q*2)-.076*sin(q),
                  (.822+.071*t+.473*d)*sin(q)+.119-.043*t))
    # Underlap the strips and finish both side edges, so no dark gaps
    # open between the plates as the arm swings.
    hanging(s,lambda u,v:apron(u,v,-.047),6,12,'131a2b')
    for j in range(6):
        def plate(u,v):
            q=(j+.038+v*.991)/6.032
            return apron(u,q,.049*v+.019*sin(pi*v))
        hanging(s,plate,2 if s.low else 5,9 if s.low else 23,lacquer if j%2 else blue)
        for v in (.068,.976):
            s.line([plate(i/14,v) for i in range(15)],.021 if j<5 else .031,
                   edge if j==5 or (j==0 and v<.3) else '131a29',6)
        if not s.low:
            for i in range(7):
                u=.093+i*.136
                q=V((f*.042,0,.048*sin((u-.5)*2.69)))
                for side in [-1,1]:
                    a=plate(u-.026*side,.841)
                    b=plate(u+.026*side,.233)
                    s.contour([(*a,.014),(*(a.lerp(b,.471)+q),.026),(*b,.011)],
                              edge if i%3==0 else '6178a4',6)
    for u in [0,1]:
        s.line([apron(u,i/18,.023) for i in range(19)],.042,edge,7)
    for v in [0,.945]:
        for u in [.068,.929]:s.orb(apron(u,v,.038),(.071,.063,.076),brass,9)
    # Padded roll closing the return over the sleeve.
    def ridge(u,v):
        b=apron(u,.001)
        return b+V((-.291*f*v,.087*sin(pi*v)-.048*v,.007*v))
    hanging(s,ridge,5,17,lacquer)
    s.line([ridge(i/17,.713) for i in range(18)],.044,'ac8650',7)

def pauldrons(s,f,h,a):
    """Stack pressed lames over the deltoid. Each rim has its own reveal."""
    s.use('arm'+h)
    k=s.key
    ornate=k in ('praetorian_guard','wuju_guard','qin_crossbow','persian_immortal')
    lamellar=a['coat']=='lamellar'
    ironwork=k in ('manatarms','knight','roman_legion','cuirassier','pikeman','xuanjia_knight')
    n=3 if k in ('manatarms','praetorian_guard') else 4 if ironwork or lamellar else 3
    hue=steel if ironwork else '3b3539' if lamellar else '5b5151' if ornate else a['main']
    if k in ('crossbow','zulu_impi','mamluk_knight','cuirassier','persian_immortal'):return
    enamel('5b5151','3b3539','716966','9b9a9c','a1a2a2','302e2c','686869','9a8270','706d67','5a5651','625b53','5f4a4a',metal=.87)
    if k=='hatamoto_samurai':return sode(s,f)
    if k=='pikeman':
        # The sleeves are quilted along the arm, with two transverse bands.
        # The elbow is narrower so its turned seam clears the glove cuff.
        rows=[(5.887,.427,.478,.041,1.496*f),(6.037,.452,.492,.028,1.469*f),
              (6.222,.473,.491,-.009,1.466*f),(6.383,.491,.539,-.037,1.452*f),
              (6.519,.483,.523,-.03,1.441*f),(6.738,.527,.571,-.013,1.414*f),
              (6.909,.524,.557,.012,1.391*f),(7.119,.537,.578,-.016,1.344*f),
              (7.279,.518,.569,.003,1.289*f),(7.457,.422,.461,.025,1.267*f),
              (7.618,.262,.329,.016,1.236*f)]
        def puff(x,y,z,q,i):
            twist=(x-f*1.437)*f
            curl=.051*sin(3*q+.5*i)*(1-.073*i)
            return x,y-.343*twist+.043*z+curl,z
        s.loft(rows,'802f23',48,.033,puff)
        if not s.low:
            for j in range(8):
                q=tau*(j+.48)/8
                seam=[puff(x+(.977*w)*cos(q),y,z+(.982*d)*sin(q),q,i)
                      for i,(y,w,d,z,x) in enumerate(rows[1:],start=1)]
                s.line(seam,.019,'58211b',6)
        for i in (2,5):
            y,w,d,z,x=rows[i]
            s.loft([(y-.054,w+.014,d+.017,z,x),(y-.038,w+.041,d+.046,z,x),
                    (y+.027,w+.041,d+.046,z,x),(y+.064,w+.021,d+.027,z,x)],
                   '4d291e',36,.006,lambda x,y,z,q,n:puff(x,y,z,q,i))
            if not s.low:
                for j in range(6):
                    q=j*pi/3+.221
                    p=puff(x+cos(q)*(w+.046),y,z+sin(q)*(d+.046),q,i)
                    s.orb(p,(.042,.043,.039),brass,8)
        return
    for i in range(n):
        x=f*(1.243+(.087 if k=='roman_legion' else .107 if k in ('qin_crossbow','wuju_guard') else .133)*i)
        y=7.615-i*.216
        if k=='roman_legion':y=7.664-i*.236
        w=.639-.009*i if k=='roman_legion' else .523-.029*i
        def curve(u,v,z,q,j):
            side=(u-x)*f
            if k in ('wuju_guard','qin_crossbow'):
                u+=.051*f;side=max(-.151,side);v-=.106
            return u,v-(.513 if k=='roman_legion' else .641)*side-.271*z*z-.084*f*z,z
        color=('9b9a9c' if i%2 else 'a1a2a2') if ironwork else hue
        if k=='manatarms':color=('706d67','5a5651','625b53')[i]
        if k=='praetorian_guard':color=('512055','5f4a4a','716966')[i]
        s.loft([(y-.19,w*.986,.677,.041,x),(y-.138,w+.036,.718,.047,x),
                (y+.081,w,.671,.029,x),(y+.177,w*.824,.511,.016,x),
                (y+.237,w*.509,.276,.023,x)],color,24,.006,curve)
        s.loft([(y-.219,w+.043,.707,.043,x),(y-.161,w+.056,.731,.041,x)],
               '87211e' if k=='qin_crossbow' else brass if ornate or i==n-1 else '302e2c',24,.006,curve)
        if k in ('wuju_guard','qin_crossbow'):
            if s.low:continue
            c='bb8d4d' if k=='wuju_guard' else '9f3229'
            for j in range(10):
                a=(j-4.5)*.339
                def plate(t):
                    return curve(x+f*(w+.016+.044*t)*cos(a),y+.078-.236*t,.036+(.677+.056*t)*sin(a),a,1)
                s.line([plate(.037),plate(.551),plate(.979)],.013,'342c2d',6)
                o=V(plate(.622))
                s.orb(o,(.027,.029,.028),c,8)
                s.orb(plate(.882),(.023,.022,.021),brass,7)
            continue
        if lamellar and not s.low:
            for j in range(6):
                q=j*.596-1.338
                x1=x+f*(w+.061)*cos(q);z=.043+.732*sin(q)
                y1=y-.631*f*(x1-x)-.274*z*z-.087*f*z
                s.rod((x1,y1-.122,z),(x1,y1+.002,z),.037,gold,n=7)
        if not s.low:
            for d in (-1,1):
                p=(x+f*.27,y-.353,.039+.656*d)
                s.orb(p,(.052,.054,.056),gold,8)
    if k in ('roman_legion','praetorian_guard'):
        c='ca281f' if k=='roman_legion' else '56215e'
        x=1.468*f
        s.loft([(6.138,.487,.537,0,x),(6.207,.508,.559,0,x),(6.554,.538,.571,0,x),
                (6.822,.52,.563,0,x)],c,26,.036,warp=lambda u,v,z,q,i:(u,v-.241*(u-x)*f,z))
        if k=='roman_legion':
            s.loft([(6.116,.491,.546,0,x),(6.156,.52,.572,0,x),(6.226,.516,.561,0,x)],
                   '981f13',31,.021,warp=lambda u,v,z,q,i:(u,v-.241*(u-x)*f,z))
            s.use('elbow'+h)
            a=V((1.612*f,5.114,.67))
            b=V((1.574*f,5.361,.479))
            spindle(s,a,b,.227,'7b421d',.298,n=29)
            for t in (.04,.82):
                spindle(s,a.lerp(b,t),a.lerp(b,t+.149),.247+.065*t,brass,.253+.067*t,n=26)

def parade(s,key):
    """Construction details visible in the original waist and chest portraits."""
    from regalia import hanging
    from weave import front
    s.use('chest')
    if key=='pikeman':
        def stock(x,y,z,q,j):
            return x,y-.152*z+.033*x+.021*sin(3*q),z
        enamel('807364',metal=.79)
        s.loft([(7.574,.792,.702),(7.886,.641,.63),(7.997,.619,.586),
                (8.049,.576,.541)],'b49c7c',32,.019,stock)
        s.loft([(7.41,1.139,.908),(7.613,1.039,.823),(7.797,.832,.739),
                (7.868,.716,.698),(7.968,.671,.674)],'39291f',38,.026,stock)
        s.loft([(7.589,1.084,.861),(7.623,1.071,.854),(7.672,1.038,.837)],'807364',38,.007,stock)
        for f in (-1,1):
            s.line([(f*.656,7.63,.532),(f*1.084,7.369,.559),(f*1.176,7.072,.604),
                    (f*1.143,6.699,.663),(f*.994,6.464,.814)],.048,'47312a')
            for y in (6.973,6.68):
                z=.641 if y>6.9 else .712
                s.rod((.959*f,y,z-.129),(1.034*f,y,z),.034,'463129',n=7)
                s.orb((1.034*f,y,z),(.046,.048,.041),brass,8)
    elif key=='praetorian_guard':
        # Draped folds gather at the brooch above the wearer's right arm.
        def mantle(u,v):
            q=(u-.5)*2.991
            side=max(0,sin(q))
            lift=.261*side+.207*u
            pleats=.08*sin(4.4*pi*v+.531*q)+.046*sin(v*8*pi)
            w=1.089+.356*v+.327*side
            return (w*sin(q),7.701+lift-.979*v+.486*v*side+.055*sin(q*3+v*2),
                    (.993+.148*v+pleats)*cos(q)+.127+.063*sin(v*pi))
        hanging(s,mantle,8 if s.low else 22,14 if s.low else 41,lambda i,j:tint('562260',.998+.109*cos(i*1.01+.09*j)))
        for v in (.027,.814,.952,.99):
            s.line([mantle(i/28,v) for i in range(29)],.024,'b38951' if v==.952 else '351532')
        jewel(s,(.928,7.448,1.141),(.435,.142,.881),.227,gold,brass,7)
    elif key in ('manatarms','roman_legion'):
        rome=key=='roman_legion'
        if rome:
            rails=[(.973,5.198,.652,.154,-.129),(.69,5.548,.876,.155,-.056),
                   (.329,5.936,1.027,.145,-.044),(.018,6.254,1.078,.156,-.018),
                   (-.289,6.59,1.148,.165,.021),(-.57,6.935,1.029,.159,.068),
                   (-.82,7.344,.798,.16,.106),(-.891,7.775,.331,.171,.056),(-.899,7.735,-.374,.168,.044)]
            front(s,rails,'583027',[(0,'301c19',.026),(1,'906246',.026)])
            for i in (1,2,4,5):
                x,y,z,_,_=rails[i]
                s.orb((x,y,z+.063),(.047,.045,.033),gold,8)
            jewel(s,(.017,6.277,1.151),(-.076,.052,.986),.17,brass,gold,6)
        else:
            for f in (-1,1):
                rails=[(1.176*f,6.362,.568,.164,-.143*f),(1.208*f,6.76,.631,.167,-.16*f),
                       (1.144*f,7.098,.74,.169,-.154*f),(.972*f,7.517,.59,.176,-.112*f),
                       (.942*f,7.762,.158,.18,-.071*f),(.964*f,7.726,-.29,.182,-.054*f),
                       (.966*f,7.412,-.651,.17,-.077*f)]
                front(s,rails,'703328',[(0,'361d1a',.036),(1,'331b19',.029)])
                for i in [1,3]:
                    x,y,z,_,_=rails[i]
                    s.orb((x,y,z+.066),(.073,.077,.036),'b38951',9)
    elif key=='hatamoto_samurai':
        from inlay import weave
        silk=enamel('354f78',metal=.414)
        def breast(u,v,a=0):
            q=2.83*(u-.5)
            raised=.086*sin(pi*v)+.027*cos(v*pi*14)+.036*a
            return ((1.417-.241*v+raised)*sin(q),
                    7.609-2.319*v-.161*cos(q)*(1-v)+.054*sin(2*q),
                    (.993+.074*sin(pi*v)+raised)*cos(q)+.195)
        weave(s,'do',breast,silk,'deb865',67,62)
        for i in range(8):
            v=i/7
            s.line([breast(j/29,v,1.129) for j in range(30)],.03,'a7783b' if i in (0,7) else '101b2f',6)
            if s.low or i==7:continue
            for col in range(13):
                u=.082+.069*col
                for side in [-1,1]:
                    p=V(breast(u+.011*side,v+.034,1.283))
                    q=V(breast(u-.011*side,v+.118,1.418))
                    arc=(p+q)*.5+V((.054*sin((u-.5)*2),.003,.047))
                    s.contour([(*p,.019),(*arc,.028),(*q,.019)],
                              'c89951' if col in (0,3,9,12) else '6c83a6' if col%2 else '455e8a',6)
        for f in (-1,1):
            for j in range(3):
                u=.5+f*(.16+.107*j)
                s.line([breast(u,i/19,1.681) for i in range(20)],.026,'ad874b',7)
            s.line([(f*.72,7.361,1.078),(f*.751,7.611,.874),(f*.839,7.776,.517),
                    (f*.893,7.847,.021),(f*.941,7.657,-.468)],.079,'20345b',9)
            jewel(s,(f*.696,7.335,1.099),(.314*f,.201,.916),.107,brass,'192943',5)
    else:return
    s.use('pelvis')
    if key in ('roman_legion','praetorian_guard','manatarms','pikeman'):
        if key=='praetorian_guard':
            for j in range(21):
                q=(j-10)*tau/21
                def tab(u,v):
                    arc=q+.283*(u-.5)
                    return ((1.129+.254*v)*sin(arc),4.918-1.409*v+.127*v**5*abs(2*u-1),
                            (1.003+.111*v)*cos(arc))
                hanging(s,tab,6,4,'777376' if j%2==0 else '675e52')
                s.line([tab(i/6,.96) for i in range(7)],.044,brass)
                if not s.low:
                    for d in range(5):
                        s.line([tab(i/4,d*.168+.097) for i in range(5)],.019,'433631',6)
                    for v in (.21,.832):s.orb(tab(.479,v),(.048,.046,.052),gold,8)
        if key=='manatarms':
            def tabard(u,v):
                q=(u-.5)*2.984
                return ((1.033+.408*v)*sin(q),4.977-2.269*v+.047*cos(4*q)*v,
                        (.912+.084*v)*cos(q)+.089+.061*cos(12*q)*v)
            def quilting(u,v):
                q=(u-.5)*.487*(.469+.531*v)
                x,y,z=tabard(.5+q/2.984,v)
                return x,y-.059*v,z+.034+.009*sin(57*v+7*u)
            hanging(s,tabard,6,54,'803b2c')
            hanging(s,quilting,10 if s.low else 29,5 if s.low else 14,
                    lambda i,j:tint('645b53',1+.449*cos(3.17*j+2.941*i)))
            for f in (-1,1):
                s.line([quilting(.5+.5*f,i/13) for i in range(14)],.032,'462c23')
            if not s.low:
                for i in range(1,18):
                    s.line([quilting(j/9,i/18+.014*(j%2)) for j in range(10)],.011,'a39372',5)
            s.line([tabard(i/33,.969) for i in range(34)],.052,'a6794c')
            s.box((.878,4.488,.786),(.736,.795,.598),'543324',(0,.688,-.122),.319)
            s.box((.979,4.667,.977),(.784,.36,.289),'743f28',(0,.688,-.048),.203)
            jewel(s,(1.054,4.579,1.141),(.642,0,.766),.081,brass,hide)
        if key=='pikeman':
            for j in range(-5,6):
                def tab(u,v):
                    q=(j+u-.5)*.29
                    edge=abs(2*u-1)**2
                    return ((1.147+.197*v)*sin(q),4.947-1.483*v+.061*edge*v,
                            (.973+.085*v)*cos(q)+.054+.031*cos(2*pi*u))
                hanging(s,tab,6,5,tint('6e281d',1+.111*cos(j*2)))
                s.line([tab(0,i/5) for i in range(6)],.029,'42241d',6)
                s.orb(tab(.5,.882),(.044,.046,.054),brass,8)
        guard=key=='praetorian_guard'
        s.loft([(4.797,1.192,1.092),(4.878,1.206,1.116),
                (5.078,1.195,1.095),(5.16,1.124,1.061)],hide,40,
                warp=lambda x,y,z,q,k:(x,y-.105*x,z))
        for y in (4.821,5.087):
            s.loft([(y,1.207,1.117),(y+.032,1.212,1.113)],brass if guard else '43271c',40,
                   warp=lambda x,y,z,q,k:(x,y-.105*x,z))
        if guard:
            jewel(s,(.097,4.939,1.125),(0,0,1),.216,gold,brass,6)
        else:
            s.box((-.063,4.981,1.113),(.413,.318,.116),brass,(0,0,-.084),.124)
            s.box((-.063,4.988,1.166),(.298,.196,.086),hide,(0,0,-.084),.077)
            s.box((-.161,4.984,1.216),(.227,.053,.066),gold)
        if not s.low:
            for j in range(-7,8):
                if j==0:continue
                q=j*.222
                s.orb((1.209*sin(q),4.964-.134*sin(q),1.121*cos(q)),(.056,.054,.053),brass,8)
    s.use('chest')

def filigree(s,a):
    key=s.key
    c,t=a['main'],a['trim']
    if key not in ('roman_legion','praetorian_guard','manatarms','pikeman','knight','cuirassier','wuju_guard','qin_crossbow','hatamoto_samurai','xuanjia_knight','han_cavalry','persian_immortal'):return
    l,o,b,r=s.loft,s.orb,s.box,s.rod
    for f,h in [(-1,'L'),(1,'R')]:
        pauldrons(s,f,h,a)
    s.use('chest')
    if key in ('qin_crossbow','wuju_guard'):
        lacquer(s,key=='wuju_guard')
        return
    if key=='roman_legion':
        # Split metal and leather lappets reveal the scarlet tunic at the hem.
        s.use('pelvis')
        for i in range(16):
            q=i*tau/16
            def flap(u,v):
                az=q+(u-.5)*.34
                return ((1.127+.248*v)*sin(az),4.923-v*(1.141+.087*cos(q*2)),
                        (.937+.17*v)*cos(az))
            from regalia import hanging
            hanging(s,flap,4,5,'82796c' if i%2==0 else '684534')
            for u in (0,1):s.line([flap(u,j/5) for j in range(6)],.024,'43271c',7)
            for v in (.149,.808):
                p=V(flap(.5,v))+V((.052*sin(q),0,.049*cos(q)))
                o(p,(.048,.056,.046),gold,8)
        for y in [4.8,4.897]:
            l([(y,1.157,.977),(y+.153,1.121,.94)],'503021',34)
        for j in range(19):
            q=tau*j/19
            o((1.173*sin(q),4.94,.972*cos(q)),(.053,)*3,brass,8)
        s.use('chest')
        spindle(s,(.714,7.109,.598),(.819,7.169,.865),.142,'83532f',.159,n=19)
        jewel(s,(.811,7.162,.854),(.373,.229,.899),.194,gold,brass,7)
    if key in ('roman_legion','praetorian_guard','manatarms','knight','pikeman','cuirassier'):
        for i in range(4 if key=='roman_legion' else 0 if key=='manatarms' else 2):
            y=5.195+i*.367;w=1.114+.099*i
            def overlap(x,y,z,q,j):return x,y+.062*abs(x)-.093*z,z
            color='a1a2a2' if key=='roman_legion' else '716966' if key=='praetorian_guard' else steel
            l([(y-.062,w,.917),(y+.002,w+.047,.956),(y+.281,w+.063,.943),
               (y+.384,w+.018,.913)],color,36,warp=overlap)
            l([(y-.079,w+.041,.944),(y-.021,w+.055,.968)],iron,36,warp=overlap)
        if key=='pikeman':
            l([(5.311,.967,.732),(5.687,1.191,.956),(6.723,1.334,1.062),(7.293,1.291,.861),
               (7.681,1.017,.766),(7.86,.592,.521)],steel,32,
               warp=lambda x,y,z,q,i:(x,y-.234*max(0,z),z+.142*max(0,z)*(1-abs(x))))
        for f,h in [(-1,'L'),(1,'R')]:
            if key=='roman_legion':continue
            s.use('elbow'+h)
            if key in ('manatarms','pikeman'):
                p=V((1.635*f,5.04,.767))
                q=V((1.509*f,5.831,.088))
                spindle(s,p,q,.24,'604129',.447,n=32)
                for t in (.07,.619,.823):
                    r=.248+.218*t
                    spindle(s,p.lerp(q,t),p.lerp(q,t+.092),r,'452518',r+.026,n=28)
                    spindle(s,p.lerp(q,t+.029),p.lerp(q,t+.052),r+.013,'91704f',r+.021,n=28)
                # Elbow wing, narrower on the inside of the arm.
                s.loft([(5.629,.371,.409,.217,f*1.536),(5.807,.413,.483,.097,f*1.529),
                        (5.929,.438,.468,.039,f*1.532),(6.124,.41,.399,.011,1.482*f)],
                       '493328',27,.016,lambda x,y,z,q,i:(x,y+.226*z,z),
                       blend=lambda j:(.052,.196,.382,.819)[j])
                if not s.low:
                    for i in range(2):
                        t=.729+.211*i
                        pos=p.lerp(q,t)+V(((.254+.211*t)*f,.033,.012))
                        s.orb(pos,(.047,.055,.048),brass,8)
                continue
            for j in range(1 if key=='praetorian_guard' else 2):
                p=(f*(1.62-.058*j),5.121+.222*j,.66-.184*j)
                q=(f*(1.594-.086*j),5.279+.222*j,.508-.184*j)
                spindle(s,p,q,.254+.051*j,brass if key=='praetorian_guard' else '716966',.327+.039*j,n=18)
                spindle(s,p,V(p).lerp(V(q),.187),.265+.053*j,brass,n=16)
    if key in ('persian_immortal','praetorian_guard'):
        s.use('chest')
        if not s.low:
            color='aa8243' if key=='persian_immortal' else '828284'
            for j in range(10 if key=='praetorian_guard' else 11):
                y=5.416+j*.179
                for i in range(-9,10):
                    q=(i+(j%2)*.5)*.13
                    w=1.171+.147*sin(.239*j)
                    x=sin(q)*w
                    z=.982*cos(q)+.097
                    w=.114 if key=='praetorian_guard' else .136
                    b((x,y,z),(w,.178,.063),tint(color,.842+.187*cos(2*i-j)),(.184,q,.631))
    s.use('pelvis')
    if key in ('roman_legion','praetorian_guard','manatarms','wuju_guard','persian_immortal'):
        for j in range(16):
            q=(j-7.5)*.371
            x=sin(q)*1.027;z=cos(q)*.797
            b((x,4.996,z),(.379,.293,.123),leather,(0,q,0))
            if not s.low:jewel(s,(x*1.064,4.994,z*1.102),(sin(q),0,cos(q)),.109,gold,hide,5)
    parade(s,key)

def kabuto(s):
    from regalia import hanging
    enamel('202a3d','3a3c49','121921',metal=.815)
    l=s.loft
    l([(9.114,.911,.923),(9.34,.87,.859),(9.651,.719,.762),(9.822,.514,.567),
       (9.956,.334,.371),(10.019,.168,.194)],'202a3d',40,.018)
    for j in range(14):
        q=tau*j/14
        s.line([(w*sin(q),y,(w+.042)*cos(q)) for w,y in
                ((.919,9.164),(.849,9.443),(.669,9.721),(.508,9.839),(.198,9.984))],.024,'3a3c49',7)
    for j in range(4):
        def leaf(u,v):
            q=.989+(tau-1.978)*u
            w=.831+.106*j+.138*v
            return (w*sin(q),9.313-.227*j-.328*v+.162*cos(q),
                    -.128+w*cos(q))
        hanging(s,leaf,5,32,'202a3d' if j%2 else '121921')
        for v in [.72,1]:s.line([leaf(i/30,v) for i in range(31)],.025,brass if v==1 else '3a3c49',7)
        if not s.low:
            for i in range(17):s.orb(leaf((i+.5)/17,.647),(.039,.044,.046),gold,8)
    def bill(u,v):
        q=(u-.5)*2.746
        return (.89+.167*v)*sin(q),9.289+.124*abs(sin(q))-.246*v,(.872+.312*v)*cos(q)
    hanging(s,bill,5,28,'121921')
    s.line([bill(i/31,1) for i in range(32)],.044,brass,9)
    for f in (-1,1):
        def antler(u,v):
            x=.091+1.763*u-.394*u**3
            return (f*(x+(.269-.248*u)*v),
                    9.334+1.25*u**1.78+.328*v*(1-u),.94+.387*u-.344*u*u+.072*v)
        hanging(s,antler,5,21,'e4b65d')
        if not s.low:
            hanging(s,lambda u,v:V(antler(u,v))-V((0,0,.052*(1-u))),6,21,'a47a35')
            for v in [0,1]:
                hanging(s,lambda u,t:V(antler(u,v))-V((0,0,.052*t*(1-u))),1,21,'a98a4c')
            for i in (1,3,5):
                jewel(s,antler(i/13,.496),(0,.069,1),.043,brass,'443429')
        for v in (0,1):
            s.line([antler(i/19,v) for i in range(20)],.037,brass if not v else gold,9)
        relief(s,f,(.552,8.566,.403),(.071,1.13),.266,.377,1,'121921',.11,.078,-.093)
    for f in (-1,1):
        s.contour([(.072*f,8.39,.73,.031),(.179*f,8.359,.73,.037),(.519*f,8.537,.557,.022)],brass,9)
    jewel(s,(0,9.444,.992),(0,.117,1),.259,brass,gold,7)
    s.contour([(0,8.343,.738,.244),(0,8.517,.803,.212),(0,8.669,.887,.114),
               (0,8.869,.781,.067)],'121921',14)
    for f in (-1,1):
        s.contour([(.029*f,8.53,.813,.062),(.306*f,8.509,.777,.096),(.537*f,8.694,.496,.052)],
                  '3a3c49',10)

def coif(s):
    """Shape the mail around an open face and let the lower rows rest on the gorget."""
    dark=enamel('555051',metal=.722)
    link=enamel('857e76',metal=.803)
    def neckline(a):
        # The opening drops below the mouth and curves up in front of each ear.
        t=max(0,min(1,(abs(a)-.56)/.311))
        return 7.993+.119*abs(sin(a))+1.117*t*t*(3-2*t)
    def cloth(a,y,d=0):
        c=max(0,cos(a))
        side=abs(sin(a))
        flare=max(0,min(1,(8.354-y)/.893))
        base=min(1,max(0,(8.347-y)/.93))
        w=.712+.041*(1-flare)+.573*flare**1.76
        depth=.823-.119*c+.418*flare*flare
        ripple=.016*cos(12*a+y*3)+.008*cos(8*a-y)
        return ((w+d+ripple)*sin(a),y-.132*c*base+.061*base*side,
                (depth+d+ripple)*cos(a)-.075+.038*flare)
    n=28 if s.low else 86
    levels=6 if s.low else 22
    def shell(x,y,z,q,j):
        a=((pi*.5-q+pi)%tau)-pi
        return cloth(a,7.486+(neckline(a)-7.486)*j/levels)
    s.loft([(i,1,1) for i in range(levels+1)],dark,n,warp=shell,
           blend=lambda j:max(0,min(1,(.539-j/levels)*1.96)))
    s.faces.pop()  # The upper loop outlines the face and remains open.
    s.line([cloth((i/56-.5)*1.786,neckline((i/56-.5)*1.786),.011)
            for i in range(57)],.038,'433935',7)
    # The rims alternate tilt, so grazing light breaks into individual links.
    if not s.low:
        for j in range(16):
            y=7.514+j*.102
            count=55 if j<4 else 41
            for k in range(count):
                a=tau*((k+.5*(j%2))/count-.5)
                if y>neckline(a)-.054:continue
                start=len(s.xyz)
                points=[]
                for i in range(9):
                    q=tau*i/8
                    aa=a+.068*cos(q)
                    t=.047*sin(q)+.022*cos(q)*(1 if j%2 else -1)
                    x,v,z=cloth(aa,y+t,.025+.017*cos(q*2+.417))
                    points.append((x,v,z,.017 if i%4 else .02))
                s.contour(points,link if (k*3+j)%5 else '716966',4)
                blend=round(255*min(1,max(0,(8.276-y)*1.319)))
                for i in range(start,len(s.xyz)):s.weights[i]=(255-blend,blend,0,0)
    for g in (0,1):
        first=len(s.xyz)
        s.line([cloth(tau*(i/60-.5),7.491+.08*g,.041) for i in range(61)],
               .046 if not g else .033,'453125' if not g else '766451',7)
        for i in range(first,len(s.xyz)):s.weights[i]=(0,255,0,0)
    # Raised centre ridge follows the helmet instead of crossing the opening.
    s.contour([(0,9.134,.898,.026),(0,9.313,.807,.03),(0,9.586,.697,.027),
               (0,9.738,.517,.027),(0,9.869,.367,.026),(0,9.976,.142,.023),
               (0,10.036,-.119,.02),(0,9.966,-.493,.024),(0,9.683,-.771,.018)],link,8)

def crest_guard(s):
    """A full transverse horsehair fan above a dark hammered band."""
    for i,q in enumerate([-.649,-.202,.251]):
        hub=V((0,9.153+.751*cos(q),-.076+.758*sin(q)))
        crest=V((0,9.153+1.176*cos(q),-.076+1.193*sin(q)))
        spindle(s,hub,crest,.16 if i==1 else .081,brass,.091,n=11)
        if not s.low:
            spindle(s,hub.lerp(crest,.616),hub.lerp(crest,.774),.169,gold,.147,n=12)
    arc=[]
    for i in range(27):
        q=-1.358+1.98*i/26
        arc.append((0,9.153+1.135*cos(q),-.076+1.201*sin(q),.123))
    for f in (-1,1):
        s.contour([(f*.091,y,z,w) for _,y,z,w in arc],'7c563a',10)
        s.contour([(f*.219,y,z,.034) for _,y,z,_ in arc],gold,7)
    n=13 if s.low else 42
    for i in range(n):
        q=-1.367+2.028*i/(n-1)
        for k in ([0] if s.low else [-1,0,1]):
            x=k*.134
            start=len(s.xyz)
            path=[]
            for j in range(6):
                t=j*.2
                u=q-.104*t*t+.016*sin(i*12.1+k*4)*t
                d=1.186+(.586+.071*cos(i*2.017+k))*t
                path.append((x+.049*sin(i+k*t)*t,9.153+d*cos(u),-.071+(d+.071)*sin(u),
                             (.161 if s.low else .096)*(1-.519*t*t)))
            s.contour(path,tint('52206b',.859+.181*cos(5.1*i)+.268*(1-.77*abs(k))),7)
            for v in range(start,len(s.xyz)):s.surface[v]=119
    s.use('head')

def field_cover(s,key):
    """One silhouette from brow to nape on each of the three crew paintings."""
    survey=key=='specops'
    early=key=='machinegun'
    recent=key=='modernat'
    if early:
        base=enamel('77552d',metal=.62,finish=222)
        bound=enamel('b08c54',metal=.74,finish=224)
    elif survey:
        base='776949'
        bound='4f472f'
    else:
        base=enamel('545136' if recent else '615838',metal=.44 if recent else .624,finish=216)
        bound='49412b' if recent else enamel('625331',metal=.643,finish=229)
    def edge(x,y,z,a,i):
        depth=.241 if survey else .181 if recent else .124 if early else .136
        bias=.127 if early else -.059 if survey else .039 if recent else .043
        up=(depth*z+.118*max(0,z)**3+.038*x+bias)*min(1,max(0,(9.844-y)*1.8))
        return x,y+up,z
    if early:
        profile=[(8.921,1.094,1.122),(8.974,1.098,1.123),(9.022,.991,1.046),
                 (9.106,.83,.883),(9.263,.79,.828,-.016),(9.475,.719,.768,-.041),
                 (9.654,.598,.685,-.057),(9.781,.462,.526,-.076),
                 (9.887,.266,.339,-.071),(9.914,.069,.122,-.076)]
        rim=[(8.908,1.082,1.102),(8.931,1.123,1.143),(8.971,1.127,1.153),(8.988,1.093,1.124)]
    else:
        profile=[(8.928,.858,.903,-.016),(8.992,.92,.954,-.024),
                 (9.137,.879,.903,-.016),(9.272,.86,.863,-.011),
                 (9.481,.814,.826,-.038),(9.694,.695,.745,-.062),
                 (9.853,.48,.566,-.072),(9.955,.241,.282,-.065),(9.981,.079,.111,-.071)]
        rim=[(8.893,.884,.926,-.022),(8.935,.931,.961,-.016),
             (8.994,.937,.966,-.016),(9.034,.883,.934,-.014)]
    s.loft(profile,base,49,.006 if survey else .003,edge)
    s.loft(rim,bound,48,.003,edge)
    if recent:
        # Fabric cover, elastic brow band and two smoked lenses on the lead figure.
        s.loft([(9.061,.916,.952,-.02),(9.09,.943,.965,-.017),
                (9.182,.914,.952,-.022),(9.219,.89,.917,-.023)],
               '3e412f',48,.009,edge)
        if s.key!='assistant':
            enamel('323d37',metal=.65,finish=233)
            for f in (-1,1):
                angle=(.068,.368*f,.051*f)
                shell(s,(.268*f,8.954,.574),(.638,.377,.257),'272824',angle,.368,.934,.803)
                shell(s,(.288*f,8.962,.656),(.549,.296,.209),'323d37',angle,.322,.946,.802)
                s.contour([(.465*f,8.974,.685,.019),(.334*f,9.04,.761,.021),
                           (.184*f,9.028,.801,.014)],'90977f',6)
                s.contour([(.513*f,8.931,.489,.071),(.677*f,8.971,.296,.073),
                           (.69*f,8.989,-.127,.071)],'34352c',8)
            s.orb((0,8.978,.697),(.115,.073,.044),'30312a',12)
        if not s.low:
            # A broken olive weave on the cloth cover, following the dome.
            for j in range(6):
                q=tau*j/6+.238
                p=(.789*cos(q),9.479,.816*sin(q)-.041)
                b=(.891*cos(q),9.214,.893*sin(q)-.023)
                s.contour([(*b,.023),(*p,.026),(.637*cos(q),9.676,.743*sin(q)-.056,.008)],'6c6948',7)
    if not survey:
        for f in (-1,1):
            shell(s,(.669*f,8.686,.292),(.083,.174,.193),'645138' if not early else '8e673a',
                  (.137,.197*f,.051*f),.32)
    for f in (-1,1):
        x,y,z=edge(.788*f,9.053,.326,0,0)
        s.line([(x,y,z),(.661*f,8.704,.28),(.557*f,8.399,.231),
                (.298*f,8.155,.338),(0,8.068,.458)],.044,'3a3023',8)
        if not early:
            jewel(s,(f*.878,9.176,.112),(f,.182,.117),.065,iron,'92846a',6)
        if not survey:continue
        # Padded ear cups and folded optics leave the eye line and nose clear.
        shell(s,(f*.712,8.81,-.016),(.351,.736,.624),'25211c',(.063,-.167*f,.087*f),.386)
        spindle(s,(f*.781,8.783,.036),(f*.941,8.783,.036),.304,'716341',.276,n=17)
        spindle(s,(f*.925,8.783,.036),(f*.954,8.783,.036),.179,'463f2e',n=17)
        s.line([(f*.713,9.456,.424),(f*.918,9.106,.303),
                (f*.931,8.949,.156),(f*.949,8.852,.051)],.037,ink,7)
        s.line([(f*.671,8.612,-.188),(f*.799,8.334,-.129),(f*.614,8.121,.046),
                (f*.328,8.028,.158)],.031,'423928',7)
        # The small amber lenses sweep back towards the padded ear cups.
        glass=enamel('392a1c',metal=.561,finish=224)
        shell(s,(f*.316,8.913,.636),(.557,.269,.096),'282522',(.065,.473*f,.032*f),.57,.972,.819)
        shell(s,(f*.318,8.908,.674),(.507,.218,.081),glass,(.065,.473*f,.032*f),.517,.973,.813)
        s.contour([(f*.489,8.937,.537,.048),(f*.609,8.929,.396,.052),(f*.67,8.896,.175,.043)],ink,9)
        s.contour([(0,8.979,.748,.039),(f*.239,9.021,.717,.036),(f*.531,9.028,.562,.039)],'231f1e',9)
        # A raised cluster on a contoured brow bracket reads from the side
        # as well as at the three-quarter angle of the painted figure.
        rim=enamel('262725',metal=.48,finish=218)
        eye=enamel('23363b',metal=.694,finish=234)
        for i in range(2):
            x=(.187+i*.366)*f
            base=V((x,9.333+.046*i,.804-.183*i))
            axis=V((.11*f*i,.471+.152*i,1)).normalized()
            end=base+axis*(.682+.038*i)
            spindle(s,base-axis*.131,end,.142,rim,.176,n=22)
            spindle(s,end-.184*axis,end,.201,'171b19',.188,n=23)
            spindle(s,end-.046*axis,end+.034*axis,.152,rim,n=22)
            spindle(s,end+.026*axis,end+.041*axis,.122,eye,n=21,keep=True)
            if not s.low:
                for a in range(4):
                    t=.173+.084*a
                    spindle(s,base+axis*t,base+axis*(t+.034),.173,'393933',n=19)
                s.orb(end+V((-.037*f,.066,.018)),(.05,.019,.017),'a7b4ac',9)
        for i in range(3):
            z=.571-i*.239
            s.line([(f*(.565+.137*i),9.353-i*.069,z),(f*.452,9.727-i*.058,z),
                    (f*.219,9.787+i*.045,z)],.019,'544634',7)
        for i in range(3):
            jewel(s,(f*(.741-.088*i),9.343+.044*i,.426+.123*i),(f,.15,.774),
                  .041,iron,'9e946d',6)
    if survey:
        shell(s,(0,9.406,.794),(1.194,.288,.291),'373932',(.084,0,0),.228)
        shell(s,(0,9.35,.82),(.638,.263,.316),'524e41',(.161,0,0),.211)
        shell(s,(0,9.558,.782),(.322,.337,.253),ink,(-.312,0,0),.276)
        s.contour([(-.917,8.781,.093,.044),(-.834,8.538,.347,.03),
                   (-.574,8.393,.638,.027),(-.301,8.412,.831,.027),
                   (-.179,8.426,.853,.062),(-.112,8.432,.834,.057)],'36332c',10)

def open_helm(s,key):
    """A swept cabasset, a ridged morion and the engineer's plain sallet."""
    tall=key=='pikeman'
    comb=key=='pikeandshot'
    dome=enamel('696969' if tall else '5a585b' if comb else '615f5f',metal=.861,finish=230)
    lining=enamel('3c3a39',metal=.732,finish=206)
    bound=enamel('838083',metal=.884,finish=235)
    w=1.044 if tall else 1.072 if comb else 1.124
    d=1.198 if tall else 1.157 if comb else 1.168
    # A rolled edge runs from the low back of the head to the lifted brow.
    def sweep(x,y,z,q,j):
        if comb:lift=.279*z*z+.123*z-.161*x*x
        elif tall:lift=.242*z-.118*x*x-.034*z*z
        else:lift=.173*z-.093*x*x+.038*z*z
        return x,y+lift,z
    height=9.059 if tall else 8.991 if comb else 9.066
    s.loft([(height,w-.02,d-.027),(height+.026,w,d),(height+.067,w-.011,d-.023),
            (9.192,.858,.901),(9.306,.757,.829)],dome,59,.002,sweep)
    s.loft([(height-.027,w-.048,d-.041),(height-.013,w+.004,d+.001),
            (height+.033,w+.019,d+.026),(height+.066,w,d+.011)],bound,59,.003,sweep)
    s.loft([(height-.026,w-.039,d-.037),(9.102,.808,.869)],lining,57,0,sweep)
    if tall:
        crown=[(9.151,.793,.856,-.015),(9.323,.8,.847,-.029),(9.567,.763,.807,-.063),
               (9.753,.691,.742,-.133),(9.935,.565,.635,-.201),(10.074,.416,.512,-.289),
               (10.196,.229,.329,-.376),(10.267,.104,.199,-.422),(10.314,.046,.061,-.512)]
    else:
        crown=[(9.077,.796,.832,-.01),(9.222,.841,.892,-.014),(9.452,.799,.86,-.051),
               (9.632,.747,.799,-.09),(9.811,.622,.693,-.097),(9.977,.461,.548,-.122),
               (10.084,.238,.321,-.138),(10.123,.05,.118,-.14)]
    def tilt(x,y,z,q,j):
        amount=max(0,(10.128-y)*1.04)
        return x,y+(.109*z+.181*z*z if comb else .197*z-.023*x*x)*amount,z
    s.loft(crown,dome,48,.004,tilt)
    s.loft([(9.183,.839,.885,-.011),(9.215,.855,.906,-.018),(9.249,.839,.898,-.019)],
           lining if comb else bound,46,0,tilt)
    for j in range(17 if not s.low else 11):
        a=tau*j/(17 if not s.low else 11)
        s.orb(tilt(.81*sin(a),9.331,.859*cos(a)-.032,a,0),(.037,)*3,bound,9)
    if tall or comb:
        if comb:
            ridge=[]
            for i in range(37):
                a=pi*(i/36-.5)
                ridge.append((0,9.552+.794*cos(a)**.697-.026*sin(a),-.055+.955*sin(a)))
            from regalia import hanging
            for f in (-1,1):
                def fin(u,v):
                    x,y,z=ridge[round(36*u)]
                    return f*(.046+.089*v),y-(.294+.051*sin(pi*u))*v,z*(1-.272*v)
                hanging(s,fin,7,36,dome)
            s.line(ridge,.057,bound,10)
        else:
            ridge=[(0,y,z+d) for y,w,d,z in crown]+[(0,y,z-d) for y,w,d,z in reversed(crown)]
            s.line([tilt(*p,0,0) for p in ridge],.035,bound,9)
    for f in [-1,1]:
        s.contour([(f*.811,9.263,.157,.048),(f*.688,8.813,.262,.045),
                   (f*.531,8.329,.228,.041),(f*.282,8.114,.331,.041),
                   (0,8.048,.414,.037)],'392922',9)

def helm(s,hat,c,t):
    key=s.key
    if key in ('specops','machinegun','atcrew','modernat') or key=='assistant':
        field_cover(s,hat if key=='assistant' else key)
        return True
    if key=='journalist':
        from wardrobe import trail_hat
        trail_hat(s,key,'745435')
        return True
    if key not in ('roman_legion','praetorian_guard','pikeman','wuju_guard','qin_crossbow','musket','infantry',
           'xuanjia_knight','han_cavalry','hatamoto_samurai','crossbow','persian_immortal','janissary',
           'militaryengineer','manatarms','pikeandshot','ranger','fieldmedic','rifleman'):return False
    if key in ('musket','ranger'):return False
    l,o,r=s.loft,s.orb,s.rod
    if key in ('pikeman','pikeandshot','militaryengineer'):
        open_helm(s,key)
        return True
    if key=='crossbow':
        def slope(x,y,z,q,j):return x*.951,y+.038+.222*z-.037*x-.066*x*x,z*.927
        l([(8.975,1.246,1.219),(9.058,1.239,1.213),(9.226,.854,.918),
           (9.411,.808,.853,-.029),(9.665,.724,.743,-.081),(9.864,.606,.646,-.095),
           (9.988,.433,.483,-.127),(10.067,.223,.288,-.135),(10.081,.072,.104,-.144)],
          enamel('59575a',metal=.789),52,.003,slope)
        l([(8.963,1.236,1.221),(9.021,1.276,1.253),(9.062,1.254,1.232)],iron,53,.004,slope)
        l([(9.209,.907,.973),(9.238,.881,.952),(9.302,.856,.919)],steel,41,.003,slope)
        for i in range(12):
            q=i*pi/6
            o(slope(.862*sin(q),9.293,.926*cos(q),q,0),(.037,)*3,steel,7)
        return True
    if key=='infantry':
        enamel('555537','626043',metal=.47,finish=219)
        def dip(x,y,z,q,i):
            return .943*x,y+.094+.174*z+.046*x+.118*max(0,z)**4,.963*z
        l([(8.829,.871,.894,-.047),(8.874,.932,.956,-.029),(8.963,.926,.939,-.03),
           (9.032,.878,.886,-.017),(9.264,.847,.861,-.041),(9.497,.771,.777,-.054),
           (9.663,.636,.686,-.066),(9.813,.439,.512,-.074),
           (9.877,.229,.327,-.074),(9.902,.061,.098,-.076)],'555537',47,.004,dip)
        l([(8.847,.938,.972,-.031),(8.924,.944,.969,-.031)],'626043',47,.007,dip)
        l([(8.982,.903,.918,-.023),(9.012,.887,.907,-.023),(9.097,.882,.901,-.023),
           (9.129,.863,.888,-.032)],'46432c',48,.003,dip)
        # The net follows the exact dome profile. Leave the lip visible.
        if not s.low:
            rings=[(8.973,.939,.962,-.029),(9.032,.882,.895,-.017),(9.264,.855,.869,-.041),
                   (9.497,.782,.788,-.054),(9.663,.647,.697,-.066),(9.813,.45,.522,-.074),
                   (9.877,.238,.339,-.074),(9.91,.068,.114,-.076)]
            for d in (-1,1):
                for k in range(23):
                    path=[]
                    for i in range(26):
                        t=i/25
                        a=k*tau/23+d*t*1.023
                        j=min(6,int(t*7))
                        y,w,r,z=[x+(y-x)*(7*t-j) for x,y in zip(rings[j],rings[j+1])]
                        path.append((*dip(w*cos(a),y,r*sin(a)+z,a,0),.013-.005*t))
                    s.contour(path,'4b4329' if d>0 else '786d46',6)
        for f in (-1,1):
            s.line([(f*.713,9.103,.347),(f*.642,8.719,.289),(f*.521,8.297,.281),
                    (f*.338,8.136,.391),(0,8.067,.476)],.049,hide,7)
            s.orb((f*.727,9.066,.353),(.052,.079,.071),iron,11)
        return True
    if key=='fieldmedic' and hat=='orderly':
        l([(9.045,.729,.834,-.059),(9.123,.774,.846,-.065),(9.388,.792,.866,-.037),
           (9.667,.716,.74,-.068),(9.871,.486,.527,-.066),(9.937,.267,.361,-.068),
           (9.977,.055,.064,-.042)],'b9b287',31,.016,
           warp=lambda x,y,z,q,j:(x,y+.174*z*max(0,1-j/4),z))
        l([(9.039,.736,.849,-.048),(9.081,.786,.873,-.058),(9.119,.793,.867,-.061)],'63593e',33,
           warp=lambda x,y,z,q,j:(x,y+.161*z,z+.078*max(0,z)))
        l([(9.168,.776,.869,-.052),(9.233,.784,.881,-.054)],'686644',32,warp=lambda x,y,z,q,j:(x,y+.159*z,z))
        for f in [-1,1]:
            s.line([(f*.714,9.263,.154),(f*.608,8.778,.139),(f*.461,8.398,.252),
                    (f*.261,8.113,.338),(0,8.073,.362)],.034,hide,7)
            o((f*.746,9.26,.156),(.058,.074,.072),brass,10)
        return True
    if key=='fieldmedic':
        # Square-cut forage cap with the high fold over the left temple.
        def tuck(x,y,z,q,j):
            h=max(0,min(1,(y-9.129)/.764))
            dent=.081*math.exp(-((z-.471)/.194)**2)
            return x*(1-dent*h)-.041*h,y+.101*z-.049*x-.031*sin(3*q)*h,z
        l([(9.138,.724,.775,-.031),(9.277,.761,.804,-.037),(9.53,.749,.799,-.052),
           (9.799,.719,.781,-.05),(9.856,.692,.761,-.053),(9.866,.521,.608,-.053),
           (9.883,.169,.32,-.017)],'605939',44,.011,tuck)
        l([(9.104,.741,.797,-.014),(9.136,.769,.822,-.016),(9.348,.784,.83,-.029),
           (9.393,.756,.803,-.018)],'736a4b',44,.008,
          warp=lambda x,y,z,q,j:(x,y+.109*z+.023*sin(3*q)+.077*x*j/3,z))
        for y,hue in ((9.136,'493e28'),(9.208,'92815c')):
            l([(y,.784,.838,-.013),(y+.036,.785,.838,-.012)],hue,42,.006,
              warp=lambda x,y,z,q,j:(x,y+.109*z+.026*sin(3*q),z))
        for f in (-1,1):
            s.line([(f*.491,9.461,.568),(f*.188,9.522,.755),(.012,9.579,.759)],.019,'46432f',7)
        o((.014,9.606,.764),(.063,.068,.042),brass,10)
        return True
    if key=='rifleman':
        def kepi(x,y,z,q,j):
            t=max(0,min(1,(y-9.277)/.393))
            slump=.122*t*(.676-cos(q+.377))+.041*t*cos(3*q)
            return x-.037*t,y+.101+.108*z+.031*x+.012*sin(q*3)-slump,z+.091*t
        l([(9.016,.724,.779),(9.164,.777,.807),(9.281,.77,.803),
           (9.598,.794,.822,-.059),(9.689,.783,.776,-.031),
           (9.722,.691,.713,-.081),(9.713,.498,.573,-.084)],'324967',40,.009,kepi)
        l([(9.084,.777,.802),(9.186,.782,.82)],'1f2733',38,.007,kepi)
        l([(9.149,.786,.831),(9.179,.791,.835)],'a68142',43,.006,kepi)
        if not s.low:
            for i in range(4):
                q=.34+pi*.5*i
                p=[kepi(w*cos(q),y,d*sin(q)+z,q,j) for j,(y,w,d,z) in
                   enumerate(((9.209,.781,.819,0),(9.446,.788,.831,-.033),
                              (9.593,.801,.831,-.059),(9.689,.792,.785,-.031)))]
                s.line(p,.012,'18243d',6)
        def peak(x,y,z,q,j):
            return x,y+.034+.097*z-.068*x*x,z
        l([(9.081,.617,.541,.62),(9.129,.648,.571,.62),(9.156,.583,.536,.619)],'2e2726',39,.002,peak)
        for f in [-1,1]:o((f*.689,9.244,.414),(.057,.051,.047),brass)
        return True
    if key in ('persian_immortal','janissary'):return False
    roman=key in ('roman_legion','praetorian_guard')
    asian=key in ('xuanjia_knight','han_cavalry','wuju_guard','qin_crossbow','hatamoto_samurai')
    close=key=='manatarms'
    japanese=key=='hatamoto_samurai'
    if japanese:
        kabuto(s)
        return True
    if key in ('qin_crossbow','wuju_guard'):
        court_helm(s,key=='wuju_guard')
        return True
    base='353437' if asian else '746258' if key=='praetorian_guard' else '82796c' if roman else '737372'
    enamel('82796c','737372',metal=.958)
    enamel('353437','746258','a3a3a0',metal=.94)
    crown=len(s.xyz)
    top=10.037 if close else 9.981
    l([(9.034,.783,.806,.004),(9.126,.826,.859,-.002),(9.355,.784,.803,-.023),
       (9.584,.664,.758,-.069),(9.729,.534,.618,-.092),(top-.158,.391,.477,-.113),
       (top-.067,.206,.324,-.174),(top,.077,.119,-.168)],base,32,.008 if not asian else .027)
    l([(9.017,.789,.841),(9.082,.839,.886),(9.151,.843,.898),(9.202,.805,.866)],
       brass if asian or roman else '595456',36)
    if roman or asian:
        for f in (-1,1):
            if not roman:relief(s,f,(.594,8.667,.337),(-.089,1.238),.197,.423,1,iron,.118,.052,.223)
            jewel(s,(f*.732,8.931,.352),(f,.063,.331),.142,brass,gold,6)
        if roman:
            from regalia import hanging
            def nape(u,v):
                a=(u-.5)*2.93
                return ((.801+.113*v)*sin(a),9.29-.941*v-.248*v*cos(a)+.089*cos(2*a),
                        -.166-(.659+.452*v*v+.192*v**5)*cos(a))
            hanging(s,nape,14,32,'82796c')
            for v in [.081,.825,.991]:
                s.line([nape(i/26,v) for i in range(27)],.043 if v>.9 else .024,brass if v>.9 else steel,8)
            for f in [-1,1]:
                def cheek(u,v):
                    # The lower edge follows the angle of the jaw.
                    q=.727+u*1.073+.149*v*(1-u)+.051*sin(v*pi)
                    x=(.728-.226*v)*sin(q)
                    y=9.112-.968*v+.248*v*u+.059*sin(pi*u)
                    z=(.741-.074*v)*cos(q)+.088
                    return f*x,y,z
                hanging(s,cheek,13,12,'9b9a9c')
                for u in (0,1):
                    s.line([cheek(u,i/15) for i in range(16)],.032,brass,7)
                for v in [.013,.98]:
                    s.line([cheek(i/12,v) for i in range(13)],.036,brass,7)
                for v in [.221,.849]:
                    s.orb(cheek(.178,v),(.038,.041,.043),gold,8)
                s.line([(.668*f,9.094,.402),(.714*f,8.969,.192),(.687*f,8.76,-.052)],.061,steel)
        for i in range(0 if roman else 3):
            y=8.22+i*.274
            l([(y,.808,.576,-.439),(y+.076,.838,.604,-.434),(y+.399,.746,.523,-.391)],
               iron if not roman else steel,26,warp=lambda x,y,z,q,j:(x,y+.268*abs(x),z-.228))
            l([(y-.036,.811,.582,-.437),(y+.027,.827,.599,-.427)],brass,22,
              warp=lambda x,y,z,q,j:(x,y+.268*abs(x),z-.231))
        if roman:
            l([(9.127,.852,.894),(9.221,.852,.921)],'9b9a9c',30,
              warp=lambda x,y,z,q,j:(x,y+.089*x*x,z+.111*max(0,z)))
            for j in range(-6,7):
                q=.198*j
                o((.829*sin(q),9.199+.061*abs(q),.988*cos(q)),(.044,.043,.032),gold,8)
        if key=='praetorian_guard':crest_guard(s)
        if key=='han_cavalry':
            hue='ae1920'
            for i in range(-3,4):
                x=i*.053
                s.contour([(x,9.948,.116,.066),(x,10.385,.211,.122),(x,10.532,-.247,.131),
                      (x,10.484,-1.198,.164),(x,9.834,-1.768,.157),
                      (x,9.271+.053*i,-2.363-.028*i,.018)],tint(hue,1.071+.184*cos(3*i)),9)
    if key in ('han_cavalry','xuanjia_knight'):
        # Lift the front rim clear of the eyes without raising the cheek pieces.
        for i in range(crown,len(s.xyz)):
            p=(V(vec(s.xyz[i]))-s.origin)/s.size
            p.y+=.173*max(0,min(1,(p.y-8.656)/.34))*max(0,min(1,(9.835-p.y)/.51))*max(.1,min(1,p.z+.623))
            s.xyz[i]=blender(p*s.size+s.origin)
    if close:coif(s)
    return True

def field_gear(s,key):
    p=(1.64,4.84,.93)
    if key in ('apostle','guru','warriormonk','great_person'):staff(s,p,key)
    elif key=='inquisitor':vigil(s,p)
    elif key in ('slinger','warakaq'):strap_loop(s,p,key)
    elif key in ('pikeman','pikeandshot','skirmisher','persian_immortal','janissary'):stave(s,p,key)
    elif key=='archer':stringbow(s,p)
    else:return False
    return True

def puttee(s,x,f):
    """Turn a single strip of brushed cloth round the calf with a folded top."""
    l=s.loft
    def hem(u,y,z,q,j):
        return u,y+.074*z+.058*cos(2*q+.33*j)+.028*u*f,z
    l([(.318,.366,.392,.006,x),(.552,.391,.443,-.019,x),(.779,.373,.425,-.057,x),
       (.891,.396,.423,-.041,x),(1.013,.428,.458,-.053,x),(1.053,.421,.454,-.071,x)],'623b28',32,.019,hem)
    l([(.931,.417,.451,-.043,x),(.996,.434,.474,-.036,x),
       (1.083,.428,.467,-.039,x)],'74482c',31,.007,hem)
    def wind(u,v,z,q,j):
        return u,v+.117*f*cos(q)+.026*sin(2*q+.146*j),z
    # The offset under the knee is also the attachment for the dark breeches.
    l([(1.823,.426,.449,.005,x),(2.038,.441,.463,.021,x),
       (2.197,.482,.492,.041,x),(2.266,.477,.516,.059,x),(2.51,.422,.458,.065,x)],
       '46332b',28,.013,hem)
    rows=[]
    for i in range(5):
        y=.976+i*.218
        w=.396+.057*sin(pi*(.089+i*.181))
        z=-.052+.016*i
        rows.extend([(y,w,w+.038,z,x),(y+.026,w+.019,w+.052,z,x),
                     (y+.148,w+.027,w+.058,z,x),(y+.213,w+.011,w+.048,z,x)])
    l(rows,'b8a07e',36,.009,wind)
    l([(1.733,.448,.492,.019,x),(1.822,.498,.537,.016,x),
       (2.008,.507,.524,.024,x),(2.1,.498,.526,.042,x),(2.157,.447,.48,.017,x)],
       'c5af90',32,.014,hem)
    if not s.low:
        for n in range(4):
            y=1.099+.214*n
            z=-.048+.016*n
            w=.411+.058*sin(pi*(.147+n*.181))
            s.line([wind(x+w*cos(a),y,z+(w+.039)*sin(a),a,4*n+2)
                    for a in [tau*j/31 for j in range(32)]],.012,'9b8060',5)

def high_boot(s,x,f,plate):
    """Fitted calf, shallow vamp and ankle folds below the articulated knee."""
    l=s.loft
    hue='704d32' if plate else '6a432c'
    rings=[(.371,.333,.393,.036,x),(.552,.362,.408,-.014,x),(.627,.389,.431,-.037,x),
           (.701,.353,.412,-.052,x),(.762,.383,.429,-.056,x),(.894,.341,.397,-.069,x),
           (1.097,.346,.405,-.067,x),(1.363,.398,.459,-.056,x),(1.697,.432,.488,-.029,x),
           (1.833,.436,.487,-.013,x),(2.076,.413,.459,.016,x),(2.23,.377,.432,.021,x)]
    def shape(u,y,z,q,i):
        w=max(0,min(1,(1.369-y)/.45))
        return u,y+.122*z+.058*w*sin(q*3+i*.559),z+.018*w*cos(q*3+.276*i)
    l(rings,hue,34,.013,shape)
    if not s.low:
        for a in (1.57-f*1.456,1.57+f*1.076):
            def seam(a):
                return [shape(u+(w+.009)*cos(a),y,z+(d+.009)*sin(a),a,i)
                        for i,(y,w,d,z,u) in enumerate(rings)]
            s.line(seam(a),.023,tint(hue,.732),7)
            s.line(seam(a+.061),.012,tint(hue,1.347),6)
    # Buff leather folded towards the boot. The top seam traces a tilted oval.
    def welt(u,y,z,q,j):
        return u,y+.214*z-.061*(u-x)*f,z
    if plate:
        l([(1.819,.424,.503,-.011,x),(1.933,.464,.502,-.027,x),
           (2.099,.459,.501,.008,x),(2.246,.431,.491,.045,x),
           (2.314,.392,.448,.044,x)],'463326',32,.008,welt)
        l([(1.789,.437,.491,-.02,x),(1.849,.452,.52,-.025,x),(1.887,.438,.503,-.019,x)],
          '543321',33,.003,welt)
    else:
        l([(1.661,.468,.535,-.011,x),(1.763,.465,.533,-.019,x),(1.996,.449,.492,.005,x),
           (2.068,.437,.483,.023,x)],'78513a',32,.016,welt)
        for y,w,d,z in ((1.619,.472,.561,-.015),(2.013,.45,.512,.022)):
            l([(y,w,d,z,x),(y+.049,w+.001,d+.002,z,x),(y+.086,w-.004,d-.012,z,x)],'573420',33,.003,welt)
    if not s.low:
        y=1.918 if plate else 1.74
        s.orb((x+.414*f,y,.201),(.067,.068,.078),'987049',9)
    if not plate:
        l([(2.037,.406,.47,.045,x),(2.266,.425,.456,.076,x),
           (2.456,.403,.452,.109,x),(2.672,.407,.432,.079,x)],'352820',26,.025)
        return
    # The poleyn is a continuous fluted shell with a broader rolled rim.
    from regalia import hanging
    def cap(u,v,d=0):
        q=(u-.5)*3.233
        side=sin(q)
        front=cos(q)
        t=(v-.5)*pi
        radius=.432+.066*cos(t)*(1+.404*side*f)
        w=1-.292*sin(t)**4
        return (x+side*(radius+d)*w,2.428+(.339+.103*front**2)*sin(t)+.049*side*f*front,
                .123+front*(.339+.187*cos(t)+.103*front**7*cos(t)+d))
    enamel('787571','a79886','615952',metal=.863)
    hanging(s,cap,8 if s.low else 19,13 if s.low else 36,'787571')
    for v in (.014,.986):
        s.line([cap(i/22,v) for i in range(23)],.039,'423d39',8)
        if not s.low:s.line([cap(i/22,v,.031) for i in range(23)],.016,'a79886',6)
    for f0 in (-1,1):
        def leaf(u,v):
            x0,y,z=cap(u,.5+.42*f0,.023)
            return x0*(1-.04*v)+.04*v*x,y+.127*f0*v,z+.046*sin(v*pi)-.038*v
        hanging(s,leaf,5,24,'615952')
        s.line([leaf(i/22,.914) for i in range(23)],.026,'312e2b',6)
    for u in (.069,.923):
        s.orb(cap(u,.396),(.064,.061,.064),brass,9)
        s.line([cap(u,i/12) for i in range(13)],.024,'453f38')
    l([(2.203,.432,.468,.023,x),(2.339,.411,.435,.055,x),
       (2.609,.424,.461,.087,x),(2.721,.411,.433,.078,x)],'523828',24,.008)

def legion_boot(s,x,f):
    """Cross-laced hide around the shin. Leave the sculpted kneecap clear."""
    from regalia import hanging
    def calf(y,q,d=0):
        u=max(0,min(1,(y-.56)/1.327))
        w=.338+.076*u-.047*sin(1.94*pi*u)
        depth=.391+.069*u-.047*sin(1.91*pi*u)
        z=-.018-.055*sin(u*pi)
        return x+(w+d)*sin(q),y,z+(depth+d)*cos(q)
    rings=[.338,.439,.569,.661,.867,1.08,1.276,1.436,1.618,1.733,1.844,1.912]
    def boot(u,y,z,q,j):
        a=pi*.5-q
        return calf(y+.114*max(0,cos(a))**5*(j/11)**2+.019*cos(3*q+j*.447),a,.012*cos(7*q+j*.147))
    s.loft([(y,1,1) for y in rings],'794122',40,warp=boot)
    def trim(u,v):
        a=(u-.5)*tau
        return calf(1.686+.114*max(0,cos(a))**5+.246*v,a,.018+.026*sin(pi*v))
    hanging(s,trim,5,36,'8c5636')
    for v in (.069,.856):
        s.line([trim(i/32,v) for i in range(33)],.026,'4a2618',7)
    for g in (-1,1):
        s.line([calf(.45+.089*i,g*.674,.014) for i in range(16)],.027,'502c1c',6)
    for i in range(5):
        y=.536+.237*i
        for g in (-1,1):
            def cord(t):
                a=g*(.581-1.162*t)
                return calf(y+.234*t,a,.031+(.034 if g==1 else 0)*sin(t*pi))
            s.line([cord(j/11) for j in range(12)],.033,'ab6731' if g>0 else '90542c',7)
            if not s.low:s.orb(cord(0),(.053,.05,.057),brass,8)
    if not s.low:
        for i in (0,1):
            x0,y,z=calf(1.752+i*.073,.503*f,.061)
            s.line([(x0,y,z),(x0+f*.123,y+.077,z+.114),(x0+f*.074,y-.113,z+.117),
                    (x0,y,z)],.035,'a56331',6)
    s.use('foot'+('L' if f<0 else 'R'))
    for i in range(4):
        z=.862-i*.126
        pts=[(x-.304,.298+.021*i,z-.103),(x-.197,.408+.031*i,z-.067),
             (x+.035,.454+.046*i,z),(x+.237,.357+.047*i,z+.051),(x+.344,.256+.027*i,z+.062)]
        s.line(pts,.041,'ae6939',8)

def suneate(s,x,f):
    """Fluted black shin guards, tied over dark blue gaiters."""
    def shin(q,y,d=0):
        t=(y-.483)/1.749
        rise=.067*sin(pi*t)
        radius=.324+.076*t+rise
        return (x+(radius+d)*sin(q),y,
                -.033+.039*t+(.398+.101*t+.039*sin(pi*t)+d)*cos(q))
    s.loft([(y,1,1) for y in (.314,.559,.75,1.27,1.601,1.92,2.228,2.439)],
           '1c2331',28,warp=lambda a,y,z,q,j:shin(pi*.5-q,y))
    from regalia import hanging
    enamel('171e2d','242734','817350',metal=.691)
    for i in range(-3,4):
        def rib(u,v):
            a=(i+u-.5)*.397
            y=.497+1.683*v+.047*cos(2*a)
            return shin(a,y,.029+.046*(1-abs(2*u-1)))
        hanging(s,rib,6,4,'171e2d' if i%2 else '242734')
        if not s.low:
            s.line([rib(.5,j/8) for j in range(9)],.013,'817350',6)
            s.line([rib(.039,j/8) for j in range(9)],.016,'0e1219',5)
    for y in [.612,2.093,2.241]:
        def binding(u,v):
            a=(u-.5)*tau
            return shin(a,y+.068*v+.066*cos(2*a),.069+.011*sin(pi*v))
        hanging(s,binding,4,36,'a2793f' if y>2 else '2d3244')
        if not s.low:
            s.line([binding(j/32,.149) for j in range(33)],.019,'ba904c' if y>2 else iron,5)
    s.line([(x+.393*f,2.116,.291),(x+.546*f,1.944,.318),
            (x+.581*f,2.136,.36),(x+.373*f,2.167,.413)],.044,'bd8d4c',7)
    s.use('foot'+('L' if f<0 else 'R'))
    for g in (-1,1):
        s.line([(x,.398,.907),(x+.259*g,.478,.567),(x+.391*g,.326,.114),
                (x+.335*g,.214,-.132)],.052,'152039',8)
    s.loft([(.116,.402,.817,.313,x),(.15,.426,.829,.329,x),(.202,.413,.821,.321,x)],'85683a',26)

def greaves(s,a):
    key=s.key
    if key not in ('roman_legion','praetorian_guard','manatarms','wuju_guard','qin_crossbow','hatamoto_samurai','pikeman','musket','crossbow','janissary'):return
    for f,h in [(-1,'L'),(1,'R')]:
        x=.536*f
        metal=key in ('praetorian_guard','manatarms','pikeman','wuju_guard')
        hue='835f3b' if key=='praetorian_guard' else '553829' if key in ('manatarms','pikeman') else steel if metal else '352d2a'
        if key=='janissary':hue='862421'
        if key=='crossbow':hue='5f3625'
        high=1.318 if key=='janissary' else 2.16
        s.use('shin'+h)
        if key=='roman_legion':
            legion_boot(s,x,f)
            continue
        if key=='hatamoto_samurai':
            suneate(s,x,f)
            continue
        if key=='musket':
            puttee(s,x,f)
            continue
        if key in ('manatarms','pikeman'):
            high_boot(s,x,f,key=='pikeman')
            continue
        if key=='praetorian_guard':
            enamel('835f3b','82633d','57514d','616162',metal=.816)
            s.loft([(.411,.374,.451,.007,x),(.671,.413,.492,.041,x),
                    (1.576,.491,.543,-.009,x),(2.046,.47,.513,.043,x),
                    (2.273,.431,.451,.043,x)],'82633d',28,.016)
            relief(s,f,(.55,1.48,.523),(.036,.118),.291,.704,2,
                   '835f3b',.134,.044,.018)
            s.orb((x,2.41,.383),(.41,.43,.23),hue,18)
            for k in (0,1):
                y=.752+k*1.296
                s.loft([(y,.432,.589,.063,x),(y+.082,.48,.605,.061,x)],
                       brass,24)
            jewel(s,(x,1.791,.603),(0,.117,1),.137,brass,gold,5)
            for g in (-1,1):
                s.line([(x+g*.021,.881,.569),(x+g*.085,1.449,.697),
                        (x+g*.229,1.934,.508)],.029,'c49b63',7)
        if not metal:
            def wrinkle(u,v,z,q,j):return u,v+.136*z+.076*sin(3*q+j*.715),z
            if key=='janissary':
                s.loft([(.295,.42,.536,.021,x),(.56,.472,.491,.009,x),
                    (.719,.439,.492,-.067,x),(1.046,.431,.491,-.027,x),(high,.511,.553,.011,x)],
                    '87201a',27,.024,wrinkle)
                for y in (.566,.663,1.182):
                    s.loft([(y,.443,.52,-.021,x),(y+.089,.476,.549,-.012,x)],
                           tint('941c16',1+.106*cos(4*y)),28,.029,wrinkle)
                continue
            s.loft([(.297,.38,.481,.051,x),(.554,.418,.46,-.011,x),
                    (.714,.389,.449,-.031,x),(1.139,.467,.492,-.023,x),(1.457,.501,.523,-.027,x),
                    (high-.174,.47,.518,.003,x),(high,.463,.493,.041,x)],hue,26,.026,wrinkle)
            for j in range(3):
                y=high-.268+j*.117
                s.loft([(y,.471,.516,.018,x),(y+.067,.527,.548,.019,x),(y+.114,.506,.534,.029,x)],
                       tint(hue,1.28+.15*cos(3*j)),26,.042,wrinkle)
            for i in range(5):
                y=.526+i*.216
                for g in (-1,1):
                    s.contour([(x-.363*g,y,.327,.031),(x-.074*g,y+.099,.506,.04),
                               (x+.196*g,y+.183,.461,.039),(x+.389*g,y+.228,.297,.028)],tint(hue,1.539),7)
        if key=='qin_crossbow':
            s.use('thigh'+h)
            s.loft([(2.371,.448,.453,.064,x),(2.762,.546,.566,.052,x),
                    (3.148,.605,.621,.045,x),(3.978,.517,.497,.029,.46*f)],'403335',26,.048)
            for n in range(2):
                y=2.538+n*.427
                s.loft([(y,.551,.58,.057,x),(y+.121,.563,.592,.048,x)],'922323',24,.013,
                  warp=lambda u,v,z,q,j:(u,v+.286*(u-x)*f,z))

def campaign_prop(s,p):
    """Carve the long silhouette in the portrait as one continuous hand prop."""
    start=len(s.xyz)
    ranger=s.key=='ranger'
    modern=s.key=='specops'
    warm='824427' if ranger else '734029'
    dark=enamel('2a2c2d',metal=.543,finish=224)
    band=enamel('424244',metal=.692,finish=227)
    def shape(rows,c):
        def contour(x,y,z,q,j):
            return p(x,rows[j][3]-z,y)
        s.loft([(u,w,d) for u,w,d,h in rows],c,22,warp=contour)
    if ranger:
        shape([(-2.081,.089,.087,.066),(.429,.124,.123,.061),(1.876,.138,.163,.05),
               (3.159,.151,.195,.073),(3.456,.116,.139,.09),(3.792,.161,.256,.13),
               (4.027,.191,.304,.242),(4.878,.227,.431,.362),(4.976,.218,.422,.339)],warm)
        shape([(-2.168,.107,.1,-.098),(-2.091,.121,.121,-.098),
               (2.704,.135,.13,-.094),(3.047,.109,.112,-.086)],dark)
        shape([(4.899,.233,.434,.354),(4.961,.228,.437,.344),(5.024,.19,.421,.322)],hide)
        strips=[(-1.118,.137,.213),(.958,.173,.234),(2.742,.187,.267),(2.951,.178,.236)]
    elif modern:
        shape([(-2.195,.158,.309,.172),(-2.079,.137,.318,.176),(-1.553,.17,.288,.169),
               (-1.342,.143,.172,.205),(-.623,.147,.147,.152),(-.532,.197,.226,.152),
               (-.321,.183,.257,.138),(-.204,.138,.221,.136),(.302,.146,.204,.137),
               (.486,.211,.296,.111),(1.1,.213,.307,.113),(1.418,.184,.188,.114),
               (2.929,.148,.17,.128),(3.11,.154,.145,.144),(3.208,.114,.106,.117),
               (3.813,.081,.083,.114),(3.938,.091,.104,.112)],dark)
        shell(s,p(0,-.351,.816),(.341,.891,.471),'272628',(-.332,0,0),.224,1.136)
        shell(s,p(0,.456,.511),(.321,.228,1.457),band,cut=.235)
        shell(s,p(0,.592,.358),(.301,.356,.441),'1b1e21',cut=.27)
        for f in (-1,1):
            s.line([p(f*.196,.272,-.416),p(f*.201,.259,.763),p(f*.186,.24,1.189)],.022,'686b68',6)
            s.line([p(f*.172,.219,1.562),p(f*.151,.213,2.933)],.022,'6f6b63',6)
        strips=[(-2.192,.171,.329),(-1.382,.181,.252),(.549,.232,.328),(1.164,.211,.296),
                (2.391,.167,.181),(2.635,.169,.185),(2.884,.164,.181),(3.771,.113,.116)]
    else:
        shape([(-2.392,.201,.323,.019),(-2.303,.217,.334,.022),(-1.583,.191,.306,.059),
               (-1.083,.154,.248,.059),(-.831,.131,.201,.101),(-.435,.121,.147,.077),
               (-.367,.146,.187,.069),(.246,.128,.138,.019),(.629,.176,.143,.019),
               (2.834,.132,.109,.053),(3.303,.106,.113,.088)],warm)
        shape([(-.394,.136,.144,.184),(.752,.141,.136,.185),(3.216,.111,.098,.142),
               (3.993,.074,.074,.126),(4.144,.073,.073,.125)],dark)
        # A slack leather sling gives the old wooden silhouette its lower arc.
        s.contour([(*p(.06,-.19,-1.901),.041),(*p(.104,-.52,-1.516),.048),
                   (*p(.127,-.824,-.534),.042),(*p(.148,-.939,.625),.049),
                   (*p(.122,-.718,1.557),.049),(*p(.096,-.182,2.377),.044),
                   (*p(.066,.013,2.827),.05)],hide,10)
        strips=[(-2.363,.217,.349),(-.435,.16,.226),(.606,.19,.231),(1.279,.177,.213),(2.829,.147,.166),(3.244,.143,.158)]
    for d,w,h in strips:
        if ranger:y=.015
        elif modern:y=.122
        else:y=.076 if d>-.55 else .027
        shape([(d-.056,w*.96,h*.956,y),(d-.045,w,h,y),(d+.039,w,h,y),(d+.055,w*.943,h*.945,y)],band)
    # Compress only the overhangs, leaving the painted arc between both
    # palms continuous as the wrists swing through the motion clips.
    z0=(V(p(0,0,0))*s.size+s.origin).z
    for i in range(start,len(s.xyz)):
        x,y,z=vec(s.xyz[i])
        u=(z-z0)/s.size
        if ranger:
            u=u*.843 if u<0 else u*1.044
        elif u<0:
            u*=.81 if modern else .799
        elif u>1.794:
            u=1.794+(u-1.794)*(.837 if modern else .855)
        s.xyz[i]=blender((x,y,z0+u*s.size))
    s.joint('support','held',p(-.092,-.117 if ranger else -.155,.691 if ranger else 1.771))

def column(s,key,c):
    """Two march silhouettes, wool and buckskin or belted olive drill."""
    from belongings import bag
    from weave import front
    from regalia import hanging
    scout=key=='ranger'
    web='68472c' if scout else '756442'
    seam='a87b48' if scout else '9b875a'
    pale='ba9159' if scout else '6e6943'
    coat='75532f' if scout else '6b673f'
    s.use('chest')
    if scout:
        # A green knotted scarf, open cream collar and a buckskin waistcoat.
        for f in (-1,1):
            def cloth(u,v):
                x=f*((.131+.361*u)*(1-.761*v)+.226*sin(pi*v))
                y=7.909-1.416*v-.195*u
                z=.373+.672*sin(v*1.73)+.091*u+.113*sin(pi*u)-.081*x*x
                return x,y,z
            hanging(s,cloth,13,8,lambda i,j:tint('495337',.919+.211*sin(j*1.33+i*.167)))
            def collar(u,v):
                x=f*(.221+.298*u+.194*v+.211*sin(v*pi))
                return x,7.965-.883*v-.132*u,.292+.701*sin(v*1.773)+.169*u-.29*u**2+.074*sin(3*u)
            hanging(s,collar,11,7,'e6c893')
            s.contour([(*collar(1,i/9),.029) for i in range(10)],'9d805a',7)
        shell(s,(.017,6.961,1.044),(.307,.307,.182),'455039',(-.153,0,.79),.51)
        for i in range(6):
            y=4.425+i*.395
            s.orb((.051,y,.823+.128*sin(i*.362)),(.048,.053,.038),brass,9)
        # Two loose leather fronts under the harness.
        for f in [-1,1]:
            front(s,[(.674*f,4.454,.706,.433,-.234*f),(.589*f,5.169,.791,.424,-.246*f),
                     (.61*f,6.184,.922,.556,-.273*f),(.696*f,6.957,.927,.473,-.273*f),
                     (.826*f,7.598,.617,.373,-.192*f),(.871*f,7.765,.069,.276,-.079*f)],
                  coat,[(0,web,.054),(1,web,.054)])
            if not s.low:
                for j in range(6):
                    y=4.471+j*.381
                    s.rod((.337*f,y,.946),(.36*f,y+.101,.967),.027,seam,.031,7)
    else:
        for f in [-1,1]:
            def bib(u,v):
                x=f*(.221+.242*u-.176*v)
                return x,7.994-1.039*v-.134*u,.314+.671*sin(v*1.721)+.132*u-.056*x*x
            hanging(s,bib,11,7,'a39862')
            s.line([bib(1,i/11) for i in range(12)],.047,'4f472c')
            def collar(u,v):
                return f*(.154+.431*u+.279*v),7.876+.063*u-.647*v-.151*u*v,.48+.495*v-.074*u+.073*sin(pi*u)
            hanging(s,collar,10,8,'9a8e5c')
            s.line([collar(1,i/8) for i in range(9)],.022,coat)
            shell(s,(f*.571,6.577,.802),(.651,.821,.194),pale,(0,.347*f,-.061*f),.221)
            shell(s,(f*.583,6.788,.872),(.686,.329,.163),tint(pale,1.08),(0,.363*f,-.077*f),.18)
            s.orb((f*.607,6.734,.966),(.057,.057,.045),web,8)
        for i in range(7):
            y=5.126+i*.349
            s.orb((0,y,.867+.121*cos((y-6.816)*1.696)),(.054,.055,.024),hide,10)
    s.loft([(4.854,1.102,.796),(4.928,1.126,.864),(5.23,1.09,.841),(5.251,1.061,.805)],web,40,.017)
    shell(s,(0,5.061,.894),(.463,.351,.116),brass,cut=.117)
    shell(s,(0,5.061,.959),(.281,.212,.068),web,cut=.099)
    for f,h in [(-1,'L'),(1,'R')]:
        path=[(f*.79,5.109,-1.032),(f*.789,7.362,-.861),(f*.823,7.785,-.159),
              (f*.863,7.813,.379),(f*.862,7.393,.802),(f*.721,6.841,.974),
              (f*.598,6.046,1.061),(f*.617,5.127,.876)]
        def strap(u,v):
            i=min(6,int(v*7))
            x,y,z=V(path[i]).lerp(V(path[i+1]),v*7-i)
            return x+.303*(u-.5),y+.069*sin(pi*u),z+.031*sin(pi*u)-.117*f*(u-.5)
        hanging(s,strap,22,5,tint(web,1.08))
        for u in [0,1]:
            s.line([strap(u,i/21) for i in range(22)],.029,tint(web,.761),6)
        s.box((f*.826,7.198,.929),(.374,.268,.077),brass,(.331,.209*f,-.181*f))
        s.box((f*.825,7.213,.975),(.249,.149,.039),hide,(.331,.209*f,-.181*f))
        bag(s,(f*.949,4.748,.421),(.698,.82,.476),web if scout else pale,.973*f,False)
        if not scout:
            bag(s,(f*.46,4.924,.816),(.633,.709,.347),'807249',.295*f,False)
        s.use('arm'+h)
        s.loft([(6.378,.512,.517,-.022,1.46*f),(6.568,.566,.559,-.018,1.45*f),
                (6.852,.527,.561,0,1.386*f),(7.163,.559,.592,.003,1.316*f),
                (7.429,.501,.521,.018,1.248*f),(7.637,.313,.342,.021,1.196*f)],
               'd7b787' if scout else '716d46',28,.041,
               warp=lambda x,y,z,q,j:(x,y+.051*cos(q*3+1.34*j),z),blend=lambda j:max(0,j-2)*.227)
        if not scout:
            shell(s,(1.23*f,7.653,-.019),(.761,.101,.434),'8a774b',(0,0,-f*.266),.239)
            s.orb((1.007*f,7.746,.021),(.069,.029,.066),web,9)
        s.use('chest')
    if not scout:
        from wardrobe import campaign_pack
        campaign_pack(s,key)

def uniform(s,a):
    from belongings import bag,shoulder
    key=s.key
    c=a['main']
    if key not in ('musket','rifleman','infantry','ranger','specops','fieldmedic','militaryengineer','machinegun','atcrew','modernat'):return
    l,b,r,o=s.loft,s.box,s.rod,s.orb
    dark=tint(c,.714);cool=tint(c,1.176)
    if key in ('infantry','ranger'):return column(s,key,c)
    if key in ('specops','machinegun','atcrew','modernat'):
        s.use('chest')
        # Broad padded straps sit outside the tunic from shoulders to belt.
        for f in (-1,1):
            path=[(f*.63,6.168,-1.094),(f*.791,7.362,-.872),(f*.82,7.747,-.242),
                  (f*.852,7.724,.379),(f*.786,7.294,.789),(f*.703,6.819,.928),
                  (f*.651,6.044,.932),(f*.666,5.26,.688)]
            s.contour([(*p,.117) for p in path],dark,12)
            for g in (-1,1):
                s.line([(x+.082*g,y,z+.091) for x,y,z in path[3:]],.026,cool,6)
            b((f*.749,7.052,.941),(.343,.291,.095),iron,(.368,.279*f,.043))
            b((f*.761,7.068,1.001),(.21,.149,.044),dark,(.329,.244*f,.033))
            for i in range(2):
                shell(s,(f*(.748+.341*i),5.311,.649-.289*i),(.52,.688,.348),tint(c,.822+.124*i),
                      (.069,.67*f,0),.226,1.037)
        if key=='specops':
            s.use('pelvis')
            bag(s,(1.169,4.18,.059),(.963,1.039,.622),'544132',1.274)
            s.use('chest')
            from wardrobe import campaign_pack
            campaign_pack(s,key)
        return
    s.use('chest')
    if key in ('rifleman','musket'):
        from wardrobe import marching_coat
        marching_coat(s,key)
    if key=='rifleman':
        shell(s,(0,6.552,-1.099),(1.892,1.883,1.086),'523a2a',cut=.248)
        spindle(s,(-1.391,7.432,-1.137),(1.391,7.432,-1.137),.469,'957354',n=36)
        for f in (-1,1):
            if not s.low:
                edge=[]
                for i in range(73):
                    a=tau*i/22
                    w=.032+.396*i/72
                    edge.append((1.42*f,7.432+w*cos(a),-1.137+w*sin(a)))
                spindle(s,(1.379*f,7.432,-1.137),(1.412*f,7.432,-1.137),.444,'563923',n=36)
                s.line(edge,.044,'997456',8)
            spindle(s,(.813*f,7.432,-1.137),(.991*f,7.432,-1.137),.493,hide,n=24)
            for g in (-1,1):
                x=(.905+.082*g)*f
                spindle(s,(x,7.432,-1.137),(x+.019,7.432,-1.137),.491,'7f5939',n=24)
            s.use('arm'+('L' if f<0 else 'R'))
            for j in range(2):
                # Embroider the insignia on the curved sleeve.
                seam=[]
                for i in range(13):
                    q=(i-6)*.143
                    y=6.438+.112*j+.171*abs(sin(q))
                    seam.append((f*(1.438+.469*cos(q)),y,-.023+.491*sin(q)))
                s.line(seam,.033,'bc9655',7)
            s.use('chest')
        s.use('head')
        jewel(s,(0,9.442,.812),(0,.144,1),.095,brass,gold)
    elif key=='musket':
        for f in (-1,1):
            s.use('thigh'+('L' if f<0 else 'R'))
            x=.54*f
            l([(2.179,.403,.428,.064,x),(2.392,.469,.499,.061,x),
               (2.663,.604,.619,.035,x),(3.153,.589,.611,.024,x),
               (3.736,.548,.582,.016,x)],'463228',26,.048,
              warp=lambda x,y,z,q,k:(x,y+.096*cos(3*q+1.218*k),z))
        s.use('head')
        from portrait import lock
        def vane(t):
            return V((.601+.175*sin(pi*t),9.327+.216*sin(pi*t)-.743*t*t,-.631-t*1.956))
        n=11 if s.low else 26
        path=[(*vane(i/n),.037-.026*i/n) for i in range(n+1)]
        s.contour(path,'c3a572',9)
        lock(s,[(*vane(i/n),.009+.196*sin(pi*(i/n))**.583) for i in range(n+1)],(.956,.328,-.021),'b89e78',.33)
        for i in range(n):
            t=.012+i/n*.759
            for f in [-1,1]:
                path=[]
                for j in range(6):
                    v=j/5
                    p=vane(t+(.108+t*.133)*v**1.235)
                    p.x+=.022+.074*sin(v*pi)+.014*cos(i*3.62)
                    p.y+=f*(.019+.192*v+.078*sin((t+.041)*pi)*sin(pi*v))-.109*v**4
                    path.append((*p,.004+.038*sin((v*.85+.15)*pi)**.823))
                lock(s,path,(.956,.318,-.066),tint('bca079',.947+.162*sin(i*4.13)),.493)
    else:
        s.use('head')
        if key=='fieldmedic':
            shoulderColor='7d7850'
            s.use('chest')
            for j in range(2):
                y=7.358+j*.172
                l([(y,.923,.754),(y+.164,.896,.741)],tint(shoulderColor,.826+j*.174),24,.044,
                  warp=lambda x,y,z,q,k:(x,y-.307*z+.147*x,z))
