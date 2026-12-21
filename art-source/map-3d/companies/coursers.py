"""Equine anatomy and tack. Both halves of a chariot team use the same pivots."""
from forge import *
from regalia import hanging
from tack import saddle,insignia,armour,reins

COATS={'knight':'92502e','courser':'75533e','cuirassier':'342f30','cavalry':'89482b',
    'camelrider':'a37b50','han_cavalry':'804727','xuanjia_knight':'513129','hetairoi':'79402a',
    'mamluk_knight':'5e4033','keshig':'806f5d','mandekalu_cavalry':'382b2c','cossack':'999698',
    'heavychariot':'874624','scythed_chariot':'674032','maryannu_chariot':'7c5037'}

def shading(s,first,chest,z):
    """Place coat markings on the horse before the bridle and any harness."""
    key=s.key
    grey=key=='cossack'
    cream=key=='keshig'
    warm=key in ('han_cavalry','cavalry','knight')
    dapple=grey or cream or key=='mamluk_knight'
    for i in range(first,len(s.xyz)):
        if s.surface[i]!=95:continue
        s.surface[i]=8
        x,y,t=(V(vec(s.xyz[i]))-s.origin)/s.size
        t-=z
        shoulder=math.exp(-((y-5.631)/1.095)**2-((abs(t)-2.417)/.972)**2)
        shadow=math.exp(-((y-4.005)/.786)**2)
        level=.833+.202*min(1,max(0,(y-1.55)*.326))
        if chest:
            level+=.511*shoulder-.223*shadow+.057*cos(3*t+2*y)
            # A tilted highlight picks out the blade of the shoulder.
            # Keep it on the moving upper limb as well as the barrel.
            scapula=math.exp(-((t-2.552+.494*(y-5.389))/.467)**2-((y-5.389)/1.145)**2)
            flank=math.exp(-((t+2.443-.399*(y-5.347))/.682)**2-((y-5.347)/1.218)**2)
            level+=.211*scapula+.196*flank
            if dapple and y>2.76:
                fleck=cos(7.341*y+1.49*t+3*x)*cos(11.172*t+.83*y)+.47*sin(t*11.927+y*8.55)
                level*=1+(.327 if grey else .189)*fleck
            if y<2.69 and not grey and s.colors[i][1]<15000:
                level*=.476+.564*max(0,y-1.688)
            if (grey or cream) and y<5.786:
                level*=.317+.741*min(1,max(0,(y-.93)/2.679))
        else:
            # Darker muzzle and jowl below a warm brow and cheekbone.
            chin=min(1,max(0,(t-4.632)*1.61+(7.579-y)*.42))
            level+=.263*math.exp(-((y-7.82)/.497)**2)-.682*chin
            if y>8.756:level*=.901
        rgb0=s.colors[i]
        if warm:level+=.147*shoulder
        s.colors[i]=tuple(min(65535,round(v*level)) for v in rgb0)

def pastern(s,hue,z,x,knee,f,fore,leg):
    """Wrap the knee, cannon, fetlock and heel with one blended surface."""
    camel=s.key=='camelrider'
    scale=.91 if camel else 1.221 if s.key in ('knight','xuanjia_knight','han_cavalry') else 1.139
    light=s.key=='cavalry' or (s.key in ('han_cavalry','courser','hetairoi','mamluk_knight') and fore==(f>0))
    rings=[(.392,.204,.221,z+.022),(.497,.256,.26,z-.031),(.611,.262,.29,z-.094),
           (.769,.281,.317,z-.142),(.884,.273,.284,z-.15),(1.096,.222,.231,z-.103),
           (1.376,.195,.211,z-.073+.315*(knee-z)),(1.871,.193,.206,z-.052+.663*(knee-z)),
           (2.229,.214,.24,knee-.04),(2.356,.251,.266,knee-.012),(2.5,.27,.302,knee+.024),
           (2.678,.278,.309,knee+.013),(2.831,.246,.264,knee+.036),(2.934,.147,.187,knee+.023)]
    def curve(u,y,t,q,j):
        tendon=.032*cos(2*q+.221*j)*math.exp(-((y-1.537)/.849)**2)
        return u+f*tendon,y+.032*sin(2*q+.821*j),t-.108*tendon
    coat=len(s.xyz)
    s.loft([(y,w*scale,d*scale,t,x) for y,w,d,t in rings],hue,24,.016,curve,
           blend=lambda j:min(1,max(0,(j-9)*.238)))
    if not camel:
        if light:
            # A sock is a change in the coat itself. A second skin leaves
            # a hard lip and can separate when the fetlock bends.
            top=(1.113+.222*f if s.key=='cavalry' else 1.289+.323*f-.074*fore)
            tint0=rgb('e3d2ad' if s.key in ('cavalry','hetairoi') else 'd0c5ab')
            for i in range(coat,len(s.xyz)):
                u,v,t=(V(vec(s.xyz[i]))-s.origin)/s.size
                q=math.atan2(t-z,u-x)
                h=top+.083*cos(3*q+.14*f)+.064*sin(q)+.037*sin(9*q)
                mix=max(0,min(1,(h-v+.115)*4.017))
                s.colors[i]=tuple(round(c*(1-mix)+a*65535*mix*(.947+.047*sin(q*7)))
                                  for c,a in zip(s.colors[i],tint0))
        for i in (-1,1):
            a=x+.212*scale*i
            s.contour([(a,.644,z-.287,.066),(a,.877,z-.317,.078),
                       (a,1.238,z-.212+.257*(knee-z),.048),(a,2.099,knee-.15,.044),
                       (a,2.414,knee-.197,.069),(x+.163*i,2.592,knee-.198,.026)],tint(hue,.894),7)
    # The last section shares the hoof transform below the ankle.
    start=len(s.xyz)
    s.joint(leg+'Hoof',leg+'Leg',(x,.436,z+.014))
    if camel:
        for g in (-1,1):
            s.loft([(.026,.196,.367,z+.205,x+.162*g),(.117,.213,.393,z+.207,x+.159*g),
                    (.264,.192,.326,z+.139,x+.127*g),(.481,.138,.221,z+.06,x+.098*g)],'6c4a32',18,.009)
    else:
        # The dark heel does not share the white marking on the pastern.
        def hoof(u,y,t,q,j):return u,y+.061*max(0,z-t)*(.451 if j==0 else 1),t
        s.loft([(.043,.364,.486,z+.166,x),(.094,.381,.492,z+.158,x),(.216,.364,.441,z+.133,x),
                (.364,.302,.369,z+.061,x),(.441,.271,.309,z+.03,x),(.519,.238,.269,z-.016,x)],
               '3c2c26' if s.key!='cossack' else '625345',26,.009,hoof)
        s.loft([(.031,.357,.463,z+.152,x),(.089,.385,.491,z+.156,x)],ink,24,warp=hoof)
        s.loft([(.391,.31,.362,z+.068,x),(.462,.294,.344,z+.037,x)],
               'b39b78' if light else '513726',25,.023,hoof)
        if not s.low:
            # Parallel streaks catch the light on the outer horn wall.
            for i in range(-3,4):
                q=.492*i
                s.rod((x+.381*sin(q),.122,z+.15+.476*cos(q)),
                      (x+.307*sin(q),.369,z+.066+.371*cos(q)),.009,'745344',.006,5)
    for i in range(start,len(s.xyz)):
        if s.surface[i]==95:s.surface[i]=154

def brush(s,hair,z,camel):
    """Root the guard hairs at the dock. Split and vary the lower locks."""
    start=len(s.xyz)
    s.joint('tail','mount',(0,5.921,z-3.169))
    volumes={
        'courser':(1.374,.757,1.117),'knight':(1.224,.849,1.183),
        'xuanjia_knight':(1.394,.912,1.024),'mamluk_knight':(1.274,.884,1.04),
        'camelrider':(.476,.944,.513),'cavalry':(1.031,.948,.967),
        'cossack':(.991,.963,.948),'hetairoi':(1.016,.954,.992),
    }
    spread,fall,girth=volumes.get(s.key,(1.078,.967,1.024))
    def lock(u,q,h,drop):
        # Rise over the dock, then follow a gravity curve with a narrow tip.
        low=max(0,(u-.488)*1.953)
        fan=.311+.658*(1-math.exp(-3.67*u))+.232*low
        swing=.157*sin(7.6*u+.699)+.127*sin(3.26*u-1.891)
        turn=q+.512*sin(u*4.146+.479)+.362*low*sin(q*3.712)
        radius=girth*h*fan*(1-.491*low**1.66)
        drift=.801*(1-math.exp(-6.038*u))+.976*u+.156*sin(5.519*u)+.224*low**2
        x=swing+radius*cos(turn)+h*.112*low*sin(9.471*q)
        t=spread*drift+radius*sin(turn)+.211*low*sin(q*3.31+8.532*u)
        y=5.955+.284*sin(6.141*u)-(4.403*fall+.896*drop)*u
        if camel:
            t+=.432*sin(3.147*u)
        return x,y,z-3.083-t
    s.contour([(*lock(i/14,0,0,-.501),girth*w) for i,w in enumerate(
        [.283,.318,.369,.389,.409,.441,.47,.478,.49,.476,.462,.419,.347,.207,.036])],
        tint(hair,.779),17)
    n=8 if s.low else 24
    for i in range(n):
        q=tau*i/n
        width=(.226 if s.low else .13)*girth*(1+.155*cos(i*2.27))
        length=.479*cos(2.113*i)+.197*sin(i*3.14+.749)-.296*cos(q)
        h=.454+.084*sin(3.916*i)
        def form(u):
            r=width*(.717+.607*sin(3.268*u))*(1-.913*u**5)
            return (*lock(u,q,h,length),r)
        m=9 if s.low else 16
        path=[form(j/m) for j in range(m+1)]
        s.contour(path,tint(hair,1.047+.359*sin(3.844*i)+.213*cos(2*q)),8)
        if not s.low and i%2==0:
            s.contour([(*lock(j/18,q+.066,h+.069,length+.173),.034*(1-(j/18)**6)+.003)
                       for j in range(19)],tint(hair,1.34+.519*cos(5.143*i)),5)
    s.surface[start:]=[119]*(len(s.xyz)-start)

def muzzle(s,key,z,h,hue,dark):
    """Continuous brow, cheek and nasal plane. Markings follow the skin."""
    rows=[(-1.871,.231,.297,5.122),(-1.793,.385,.448,5.148),(-1.681,.478,.549,5.116),
          (-1.54,.5,.577,5.064),(-1.411,.491,.597,5.011),(-1.245,.438,.626,4.921),
          (-1.05,.394,.646,4.782),(-.864,.437,.718,4.602),(-.736,.503,.767,4.477),
          (-.567,.593,.866,4.308),(-.371,.646,.944,4.196),(-.175,.671,.941,4.136),
          (.021,.668,.912,4.061),(.196,.607,.856,3.986),(.322,.571,.763,3.946),
          (.525,.423,.616,3.808),(.679,.301,.431,3.743),(.758,.212,.263,3.722)]
    w={'cavalry':.147,'courser':.081,'hetairoi':.129,'han_cavalry':.074,
       'knight':.172,'mamluk_knight':.109,'heavychariot':.121,'cuirassier':.062,
       'scythed_chariot':.063,'maryannu_chariot':.076,'cossack':.198,'keshig':.059}.get(key)
    start=len(s.xyz)
    def planes(x,y,k,q,j):
        t=y-h
        ridge=math.exp(-((t+.478)/.723)**2)
        temple=math.exp(-((t+.24)/.321)**2)
        return (x*(1+.026*cos(3*q)),y+.029*ridge*cos(q*4+.21),
                k+.057*ridge*max(0,sin(q))**14+.039*temple*sin(q)*cos(q)**2)
    s.loft([(h+y,a,b,z+v) for y,a,b,v in rows],hue,44,.003,planes)
    for i in range(start,len(s.xyz)):
        x,y,v=(V(vec(s.xyz[i]))-s.origin)/s.size
        y-=h;v-=z
        socket=math.exp(-((y+.181)/.231)**2-((v-4.386)/.244)**2)
        muscle=math.exp(-((y+.591)/.399)**2-((v-4.173)/.329)**2)
        bridge=max(0,min(1,(v-(4.474-.501*y))*3.47))
        factor=1-.477*socket+.263*muscle+.166*bridge
        p=s.colors[i]
        if w and bridge>.116 and -1.551<y<.482:
            span=w*(.917+.284*cos(y*4.57)+.411*sin(y*6.037-.732))
            stroke=max(0,min(1,(span-abs(x-.048*sin(y*4.47)))*16+.539))
            stroke*=min(1,(.482-y)*7.548,(y+1.551)*5.711)
            p=tuple(u*(1-stroke)+65535*v*stroke for u,v in zip(p,rgb('e2d4c1')))
        s.colors[i]=tuple(round(min(65535,max(0,v*factor))) for v in p)
    s.orb((0,h-1.536,z+5.207),(.482,.378,.471),tint(hue,.727),22)
    for f in (-1,1):
        # Ears fold forwards to a narrow rim, with a recessed inner surface.
        def ear(u,v):
            q=u*tau
            width=.084+.112*sin(pi*v)+.068*(1-v)-.068*v*v
            return (f*(.352+.241*v+.021*f*v+width*cos(q)),h+.467+.846*v+.053*f*v-.108*v*cos(q),
                    z+3.627+.337*v+.035*f*v+width*sin(q)*(1-.794*max(0,sin(q))**4))
        hanging(s,ear,7,18,lambda i,j:tint(hue,.469 if j in (3,4,5,6) and i>1 else 1.101))
        for u in (.113,.379):
            s.contour([(*ear(u,v),r) for v,r in [(0,.043),(.294,.067),(.682,.049),(.927,.024),(1,.009)]],
                      tint(hue,1.297),7)
        if s.low:continue
        for j in range(3):
            def lash(u):
                return (f*(.687+.059*sin(pi*u)-.031*j),h-.078+.021*j-.127*u,z+4.241+.053*j+.363*u)
            s.contour([(*lash(u),r) for u,r in [(0,.026),(.483,.021),(.846,.017),(1,.004)]],tint(hue,.651),5)
        s.contour([(.591*f,h-.272,z+4.623,.018),(.587*f,h-.548,z+4.533,.034),
                   (.481*f,h-.764,z+4.416,.038),(.372*f,h-.914,z+4.221,.011)],tint(hue,1.174),7)
        s.contour([(.491*f,h-1.456,z+5.184,.021),(.468*f,h-1.571,z+5.286,.042),
                   (.365*f,h-1.672,z+5.456,.035),(.192*f,h-1.672,z+5.607,.012)],tint(hue,1.087),7)

def horse(s,a,z=0,team=False):
    hue=COATS[s.key]
    camel=s.key=='camelrider'
    r,l,o,b=s.rod,s.loft,s.orb,s.box
    c,trim=a['main'],a['trim']
    hair={'knight':'59271b','cavalry':'50301d','hetairoi':'572914','cossack':'433c3b','camelrider':'754021'}.get(s.key,'231d1e')
    dark=tint(hue,.733)
    # Sections run tail to brisket. The croup, barrel and withers have
    # separate peaks and a lifted belly below the saddle.
    coatStart=len(s.xyz)
    def cross(x,y,v,q,j):
        lift=math.exp(-((y-2.314)/.938)**2)+.69*math.exp(-((y+2.144)/.937)**2)
        return x*(1+.12*lift),5.211-v*(1+.091*lift),z+y
    l([(-3.66,.226,.476,-.113),(-3.513,.653,.913,-.184),(-3.194,1.006,1.419,-.115),
       (-2.698,1.215,1.678,-.126),(-2.21,1.262,1.71,-.069),(-1.574,1.187,1.522,-.009),
       (-1.009,1.119,1.393,-.016),(-.368,1.273,1.417,.056),(.489,1.321,1.549,.076),
       (1.136,1.274,1.692,.042),(1.603,1.197,1.813,-.042),(2.273,1.147,1.817,-.187),
       (2.721,1.012,1.494,-.091),(3.088,.634,1.077,-.15),(3.287,.313,.586,-.239)],hue,27,.008,cross)
    for f in [-1,1]:
        for fore in (True,False):
            v=z+(2.303 if fore else -2.316);x=f*(.772 if fore else .826)
            s.use('mount')
            tag=('fore' if fore else 'hind')+('L' if f<0 else 'R')
            s.joint(tag,'mount',(x,5.09,v))
            if fore:
                rings=[(2.539,.224,.268,.082),(2.728,.246,.303,.097),(2.969,.205,.244,.061),
                       (3.638,.331,.442,-.049),(4.071,.413,.547,-.108),(4.418,.547,.634,-.072),
                       (5.043,.57,.736,.022),(5.623,.541,.879,-.171),(6.227,.342,.572,-.46)]
            else:
                rings=[(2.44,.207,.229,-.497),(2.639,.218,.281,-.481),(2.879,.248,.341,-.288),
                       (3.438,.404,.633,.132),(3.97,.514,.847,.291),(4.422,.585,1.081,.139),
                       (5.051,.646,1.105,-.101),(5.88,.542,.983,-.175),(6.467,.36,.589,-.141)]
            build=1.234 if not camel else 1.062
            def shape(x,y,z,q,j):
                swell=math.exp(-((y-4.382)/.814)**2)
                # Round the quarters and split the muscle above the hock.
                ridge=math.exp(-((y-4.949)/1.166)**2)
                haunch=0 if fore or camel else ridge*(.128-.157*cos(q*3+.637*y))
                return x+f*(.084*swell+haunch)*cos(q)**2,y,z+.104*swell*sin(q*2.663)
            l([(y,w*build,d*build,v+offset,x) for y,w,d,offset in rings],hue,29,.008,shape,
              blend=lambda j:max(0,(j-5)*.31))
            knee=v+(.081 if fore else -.465)
            # The ridge on the upper limb stays above the knee. Blending it
            # with the lower leg makes spikes through the rump at full flexion.
            if not s.low:
                for sign in (-1,1):
                    q=x+sign*(.174 if fore else .178)
                    if fore:
                        s.contour([(q,2.66,knee-.124,.051),(q,3.142,v-.231,.062),(q,3.659,v-.431,.062),
                                   (q,4.186,v-.546,.012)],tint(hue,.926),7)
                    else:
                        s.contour([(q,2.671,knee-.142,.087),(q,3.027,v-.385,.093),
                                   (q,3.497,v-.518,.109),(q,4.163,v-.628,.017)],tint(hue,1.101),8)
            s.joint(tag+'Leg',tag,(x,2.614,knee))
            pastern(s,tint(hue,.896) if s.key!='cossack' else hue,v,x,knee,f,fore,tag)
    s.use('mount')
    for f in (-1,1):
        o((f*.915,5.393,z+1.878),(.434,1.19,.937),hue,24)
        s.contour([(f*.789,4.797,z+3.101,.085),(f*.952,5.186,z+2.94,.238),
                  (f*1.031,5.648,z+2.629,.268),(f*.921,6.179,z+2.013,.128),
                  (f*.568,6.645,z+1.131,.036)],tint(hue,1.048),14)
        # Sail-shaped muscles at the flank and the lip of the scapula.
        l([(4.441,.068,.221,z-2.016,f*1.211),(4.941,.146,.617,z-2.156,f*1.254),
           (5.355,.207,.879,z-2.24,f*1.193),(5.944,.163,.763,z-2.442,f*1.154),
           (6.393,.06,.382,z-2.346,f*.946)],hue,24)
        s.contour([(f*1.036,4.638,z+2.811,.179),(f*1.104,5.119,z+2.493,.316),
                   (f*1.083,5.692,z+2.192,.32),(f*.983,6.262,z+1.709,.157),
                   (f*.869,6.58,z+1.345,.035)],hue,16)
    shading(s,coatStart,True,z)
    brush(s,hair,z,camel)
    neckStart=len(s.xyz)
    s.joint('bridle','mount',(0,5.587,z+2.318))
    head=8.407
    dy=head-8.317
    if camel:
        camel_head(s,z,hue,dark)
        head=9.188
    else:
        def crest(x,y,t,q,j):
            # Arc from the withers to the poll and taper under the jaw.
            sweep=math.exp(-((y-7.122)/.928)**2)
            return (x*(1+sweep*(.086+.063*cos(3*q+.937*y))),y,
                    t+sweep*(.123*sin(q)-.131*max(0,-sin(q))**3))
        l([(4.438,.351,.406,z+2.469),(5.226,.918,1.292,z+2.381),(5.831,.962,1.446,z+2.337),
           (6.453,.917,1.411,z+2.497),(7.191+dy*.352,.761,1.139,z+2.826),
           (7.852+dy*.755,.637,.926,z+3.231),(head+.162,.609,.783,z+3.625),
           (head+.564,.358,.574,z+3.791)],hue,24,.012,crest)
        muzzle(s,s.key,z,head,hue,dark)
        for f in (-1,1):
            x=f
            o((f*.482,head-.416,z+4.077),(.226,.461,.513),hue,18)
            o((f*.574,head-.17,z+4.413),(.131,.118,.209),tint(dark,.567),20)
            o((f*.636,head-.19,z+4.412),(.096,.091,.143),'1a1615',21)
            o((f*.725,head-.147,z+4.463),(.024,.023,.033),'f7ddbd',9)
            s.contour([(x*.59,head-.102,z+4.181,.061),(x*.676,head-.037,z+4.356,.078),
                       (x*.646,head-.061,z+4.528,.053),(x*.464,head-.221,z+4.693,.012)],tint(hue,1.237))
            o((x*.331,head-1.476,z+5.494),(.112,.153,.122),'271b17',16)
            ridge=[(x*.421,head-1.553,z+5.453,.029),(x*.416,head-1.419,z+5.501,.049),
                   (x*.34,head-1.349,z+5.547,.052),(x*.207,head-1.441,z+5.657,.021)]
            s.contour(ridge,tint(hue,.89))
            s.contour([(x*.656,head-.177,z+4.611,.037),(x*.698,head-.252,z+4.445,.056),
                       (x*.681,head-.243,z+4.371,.036),(x*.658,head-.16,z+4.281,.029)],tint(hue,.854))
            s.contour([(x*.804,5.277,z+3.181,.132),(x*.957,5.918,z+2.791,.107),
                       (x*.803,6.703,z+2.688,.116),(x*.721,7.338,z+2.841,.091),
                       (x*.573,8.079,z+3.468,.037)],tint(hue,1.146),12)
            s.contour([(x*.266,head-1.745,z+5.538,.021),(x*.421,head-1.683,z+5.334,.027),
                       (x*.47,head-1.514,z+5.019,.013)],ink)
            s.contour([(x*.661,head+.059,z+3.927,.073),(x*.738,head-.576,z+4.067,.079),
                       (x*.421,head-.949,z+4.353,.048)],tint(hue,1.136))
        shading(s,neckStart,False,z)
        maneStart=len(s.xyz)
        for j in range(3 if s.low else 9):
            u=(j/(2 if s.low else 8)-.5)*.581
            s.contour([(u,head+.647,z+3.546,.092),(u,head+.841,z+3.831,.147),
                       (u-.052,head+.708,z+4.172,.152),(u-.103,head+.446,z+4.479,.119),
                       (u-.097+.091*cos(j),head+.179+.216*abs(u),z+4.802-.156*abs(u),.017)],
                      tint(hair,.851+.397*sin(2*j)+.137*cos(j*4)),8)
        barded=s.key in ('knight','mamluk_knight','mandekalu_cavalry','xuanjia_knight')
        for i in range(0 if barded else 10 if s.low else 26):
            t=i/(9 if s.low else 25)
            px=.061*sin(18.317*t)
            y=head+.684-2.365*t+.189*sin(pi*t)
            v=z+3.262-2.287*t-.121*sin(pi*t)
            # Stagger locks at the withers. A short upright crest breaks
            # into longer, swept sections over the neck.
            for f in (-1,1):
                if s.low and f<0 and i%2:continue
                tall=.213+.061*sin(2.219*i+f)+.059*cos(5.287*i-.326*f)
                long=.211+.266*sin(7.231*i+f)+.103*cos(2.379*i-f)
                w=.172 if s.low else .129
                chain=[(px,y-.257,v+.234,.168),(px+.127*f,y+.023,v-.024,w),
                       (px+.278*f,y+tall,v-.172,w*1.119),
                       (px+.417*f,y+.496*tall,v-.324,w*1.235),
                       (px+.527*f,y-.041-.103*long,v-.451,w*.914),
                       (px+.621*f+.064*t*f,y-.377-.48*long,v-.48-.095*long,w*.697),
                       (px+.74*f+.156*t*f,y-.648-long,v-.461-.264*long,.013)]
                s.contour(chain,tint(hair,.947+.266*sin(2.155*i+f)+.196*cos(i*6.114)),8)
                if not s.low and i%2:
                    s.contour([(x+.067*f,h+.057,d-.072,w*.212) for x,h,d,w in chain[1:]],
                              tint(hair,1.39+.278*cos(17*t+f)),5)
        s.surface[maneStart:]=[119]*(len(s.xyz)-maneStart)
    reins(s,a,head,z,camel,team)
    armour(s,a,head,z,camel)
    saddle(s,a,z,camel,team)
    insignia(s,a,z)

def camel_head(s,z,hue,dark):
    l,o,r=s.loft,s.orb,s.rod
    l([(4.238,.371,.763,z+2.604),(4.74,.849,1.134,z+2.691),(5.11,.856,1.154,z+3.081),
       (5.732,.69,1.189,z+3.519),(6.384,.569,.819,z+4.227),(7.062,.49,.661,z+4.619),
       (7.55,.494,.621,z+4.606),(8.16,.546,.648,z+4.436),(8.741,.466,.531,z+4.519),
       (9.149,.331,.438,z+4.688)],hue,27,.034)
    def bend(x,y,v,q,j):return x,8.893-v,z+y
    l([(4.056,.247,.342,-.092),(4.303,.464,.558,-.079),(4.809,.577,.674),
       (5.174,.527,.509,-.033),(5.604,.348,.337,-.087),(5.899,.491,.42,-.018),
       (6.151,.459,.361,.058),(6.339,.286,.219,.122)],hue,25,.017,bend)
    for f in (-1,1):
        o((.405*f,9.363,z+4.439),(.198,.258,.216),dark,14)
        o((.543*f,9.057,z+5.012),(.113,.106,.164),ink,15)
        o((.638*f,9.08,z+5.052),(.021,.024,.034),bone,8)
        o((.351*f,8.987,z+6.17),(.067,.031,.108),dark,10)
        s.contour([(.409*f,8.718,z+5.818,.029),(.477*f,8.721,z+6.062,.026),
                   (.254*f,8.672,z+6.299,.047),(0,8.697,z+6.361,.021)],'533522',9)
        s.line([(.514*f,9.214,z+4.916),(.563*f,9.197,z+5.148),(.506*f,9.175,z+5.222)],.055,dark)
        for i in range(7):
            v=z+4.327+i*.076
            s.contour([(f*.295,8.55,v,.119),(f*.287,8.281,v+.139,.093),
                       (.206*f,7.981+.08*sin(i*2),v+.126,.013)],tint(hue,.787+.173*sin(i)),7)
    s.use('mount')
    o((0,6.358,z-.211),(1.143,1.321,1.648),hue,24)
    s.use('bridle')
