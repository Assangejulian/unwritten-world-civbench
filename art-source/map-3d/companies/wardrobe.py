"""Painted costume studies in local rig coordinates. The hems follow the legs."""
from forge import *

BARE={'zulu_impi','herbalist','slinger','warakaq','warriormonk','apostle','great_person','guru','visitor_scientist','visitor_general'}
SANDALS=BARE-{'zulu_impi'}
SHIRT={'visitor_writer':'334463','visitor_engineer':'e3bd87','visitor_artist':'ebd6b6','visitor_scientist':'e8d5a4','visitor_scientist_modern':'dddcd2','herbalist':'dcc8a3','surgeon':'a08b72','archer':'d1b38e','skirmisher':'ad8968',
       'ranger':'c3a270','infantry':'726948','militaryengineer':'d2b995','envoy':'e1ccaa','warriormonk':'ba6423',
       'inquisitor':'d5bf90','guru':'e3c691','great_person':'dfcaa0','crossbow':'425372','camelrider':'c09364',
       'reporter':'b39876','journalist':'665349','musket':'67432e','archaeologist':'d8be90',
       'naturalist':'545f3d','fieldmedic':'726843','pikeandshot':'ac7233','manatarms':'4f3730','pikeman':'702a1d','machinegun':'b59968',
       'slinger':'dcc7a4','rockband':'97242c'}
PANTS={'visitor_scientist_modern':'4a4747','visitor_scientist_renaissance':'3a2921','visitor_writer':'384761','visitor_musician':'565034','archer':'5c5b3d','skirmisher':'555035','musket':'c9b698','rifleman':'455a74','specops':'745f46',
       'pikeman':'634333','crossbow':'443d37','militaryengineer':'554330','archaeologist':'c8ac7c',
       'naturalist':'815738','envoy':'44322a','journalist':'68503e','rockband':'9b2528','ranger':'957346','infantry':'776d41','pikeandshot':'762f25',
       'surgeon':'79614b','machinegun':'96815c','atcrew':'595836','modernat':'5b5a3f'}
HEM={
    'zulu_impi':(3.54,1.089,'4d291b'),
    'visitor_general':(3.221,1.344,'f3dfbb'),'visitor_scientist':(.634,1.502,'e3cfa4'),
    'visitor_artist':(.569,2.136,'b37933'),'visitor_merchant':(1.036,1.573,'ae6228'),
    'visitor_writer':(.723,1.662,'d7c5ad'),'visitor_musician':(3.047,1.423,'736435'),
    'visitor_engineer':(1.849,1.54,'dfbd8b'),'visitor_scientist_renaissance':(2.218,1.44,'894829'),
    'visitor_scientist_modern':(2.557,1.431,'cfcac3'),
    'herbalist':(2.137,1.451,'e9d1a6'),'surgeon':(1.954,1.431,'ad957f'),
    'fieldmedic':(4.083,1.106,'77764e'),'envoy':(2.774,1.424,'32607a'),
    'archer':(3.543,1.458,'d9bd8a'),'skirmisher':(3.581,1.334,'c79961'),
    'crossbow':(3.417,1.316,'4e6990'),'musket':(3.626,1.419,'784629'),
    'rifleman':(3.487,1.27,'354b65'),'slinger':(3.291,1.292,'dcc5a7'),
    'pikeman':(2.905,1.293,'762e26'),'pikeandshot':(3.725,1.281,'a26e39'),
    'apostle':(.812,1.577,'f7e6c3'),'inquisitor':(.802,1.416,'e6d6b3'),
    'guru':(.701,1.572,'ead3ae'),'warriormonk':(2.013,1.553,'bf6d15'),
    'great_person':(.736,1.543,'f1deac'),'reporter':(1.891,1.279,'715943'),
    'militaryengineer':(2.832,1.301,'7e5031'),'janissary':(1.779,1.366,'ab302b'),
    'naturalist':(3.708,1.25,'4e5d36'),'warakaq':(2.883,1.485,'91331e'),
    'journalist':(3.738,1.138,'665349'),'hatamoto_samurai':(3.039,1.374,'1b2641'),
    'roman_legion':(3.106,1.413,'b9231c'),'praetorian_guard':(3.006,1.438,'552257'),
    'persian_immortal':(2.356,1.441,'97352a'),'wuju_guard':(1.834,1.412,'252430'),
    'qin_crossbow':(2.607,1.673,'b2231d'),'manatarms':(2.617,1.336,'6c3223')}
HABIT={'inquisitor','great_person','apostle','guru'}
VEST={'herbalist','surgeon','envoy','militaryengineer','fieldmedic','journalist','naturalist','reporter'}
CLOAK={'archer','skirmisher','great_person','inquisitor','guru','apostle','praetorian_guard','visitor_general','visitor_scientist','visitor_musician','mamluk_knight','han_cavalry','hetairoi'}

def coat_tails(s,key):
    from regalia import hanging
    envoy=key=='envoy'
    blue='285069'
    c=blue if envoy else '495332'
    hem=2.622 if envoy else 3.437
    inner='ab7835' if envoy else '815735'
    s.loft([(3.658 if envoy else 4.173,1.19,.754),(4.639,1.058,.685),
            (5.102,.986,.69)],inner,43,.048,
           warp=lambda x,y,z,q,j:(x,y+.068*sin(q*3+1.473),z))
    if envoy:
        for i in [-1,1]:
            s.line([(i*.043,3.657,.802),(i*.035,4.176,.778),(i*.017,4.887,.773)],.019,'5a341e')
    for f in [-1,1]:
        def panel(u,v):
            q=(.224 if envoy else .056)+(1-v)**2*(.162 if envoy else .36)
            q=q+(pi+.051-q)*u
            w=1.108+(1-v)*(.471 if envoy else .216)
            pleat=(.062*cos(18.86*u+2.143*v+f)+.048*sin(31.216*u-2.561*v))*(1.236-.938*v)
            x=f*sin(q)*(w+pleat)
            y=hem+(5.389-hem)*v+.066*cos(4*q+.776*f)+.123*f*(1-v)+.063*x
            z=cos(q)*(.971-.194*v+pleat)+.093*max(0,cos(q))
            return x,y,z
        def patch(i,j):
            return tint(c,.92+.141*cos(18.86*j/n+2.143*i/h+f)+.062*sin(31.216*j/n-2.561*i/h))
        n,h=(16,7) if s.low else (42,18)
        hanging(s,panel,h,n,patch)
        for u in (.018,.046):
            s.line([panel(u,i/17) for i in range(18)],.039 if u<.02 else .021,
                   'bf995f' if envoy else tint(c,1.363))
        for v in (.016,.079):
            s.line([panel(i/36,v) for i in range(37)],.034,'c1a26b' if envoy else tint(c,.663),6)
        if envoy and not s.low:
            for i in range(28):
                q=(i+.5)/28
                pts=[panel(q+du,v) for du,v in [(0,.077),(.016,.043),(0,.01),(-.016,.043)]]
                s.panel([(x+f*.031*sin(pi*q),y,z+.026*cos(pi*q)) for x,y,z in pts],'987847')
        elif not envoy:
            shell(s,(f*.961,4.359,.599),(.613,.781,.184),'505635',(0,.718*f,-.083*f),.202)
            shell(s,(f*.964,4.614,.709),(.655,.334,.157),'68704d',(0,.738*f,-.08*f),.25)
            s.orb((f*.995,4.591,.783),(.04,.04,.023),leather)

def lapels(s,key,skin,c):
    from regalia import hanging
    envoy=key=='envoy'
    def shirt(u,v):
        q=u*2-1
        x=q*(.634-.26*v)
        y=7.872-(2.417 if envoy else 1.624)*v-(.543-.519*abs(q))*(1-v)**4+.036*q
        z=.846+.29*sin(2.948*v)-.153*v-.239*q*q+.033*cos(20*v+6*q)
        z-=.037*(1-v)**4
        if not envoy:z+=.176*v
        return x,y,z
    hanging(s,shirt,24,19,lambda i,j:tint('f7e7ce' if envoy else 'bda27d',.939+.091*sin(j*2.37+.551*i)))
    def opening(u,v):
        x,y,z=shirt(.5+(u-.5)*(.754-.746*v),v*.212)
        return x,y,z+.065
    def throat(u,v):
        x,y,z=opening(u,0)
        q=pi*(u-.5)
        return (x*(1-v)+.438*sin(q)*v,y*(1-v)+8.072*v,
                z*(1-v)+(.053+.409*cos(q))*v+.112*sin(v*pi))
    hanging(s,opening,14,14,skin)
    hanging(s,throat,12,19,skin)
    for f in [-1,1]:
        def collar(u,v):
            x,y,z=shirt(.5+.491*f,v)
            return x+f*(.283*u-.128*v+.076*sin(pi*v)),y-.183*u,z+.103+.053*sin(u*pi)-.163*u+.123*v
        hanging(s,collar,24,7,lambda i,j:tint(c,1.058+.127*cos(j*.915)))
        for u in [.018,.949]:
            s.line([collar(u,i/16) for i in range(17)],.028,
                   '967046' if envoy else tint(c,.766),6)
        def seam(u,v):
            x,y,z=opening(.5+.499*f,v)
            return x+f*(.119*u+.056*u*(1-v)),y+.044*u,z-.067*u+.027
        hanging(s,seam,13,5,'f1e7d3')
        def turned(u,v):
            x,y,z=seam(u,0)
            return x-.061*f*v,y+v*(.319+.063*u),z-(z-.209)*v+.024*cos(7*u)
        hanging(s,turned,9,6,'f1dfc4')
        s.line([turned(0,i/8) for i in range(9)],.024,'fff3d9')
    def rise(x,y,z,q,j):
        return x,y-.617*max(0,sin(q))**2,z-.108*max(0,sin(q))
    s.loft([(7.609,.762,.589),(7.878,.636,.56),(8.013,.594,.52)],
           tint(c,1.126),32,.019,rise)
    if not envoy:
        for f in [-1,1]:
            def collar(u,v):
                return (f*(.404+.211*u-.089*v+.2*sin(v*pi)*(1-u)),
                        7.956-.204*u-v*(.763-.292*u),.451+.289*u+.518*v-.085*v*u+.071*sin(v*pi))
            hanging(s,collar,11,8,'dfc8a7')
            def facing(u,v):
                return (f*(.619+.371*u-.472*v-.154*v*u),
                        7.626-1.527*v-.136*u+.234*sin(3*v)*u,.816+.269*v-.177*u+.097*sin(pi*v))
            hanging(s,facing,13,8,'555c31')
            s.line([facing(1,i/14) for i in range(15)],.029,'374123',6)
        for i in range(3):
            x,y,z=shirt(.5,.586+.176*i)
            s.orb((x,y,z+.068),(.049,.041,.031),hide,10)

def half_sleeves(s,h,f):
    s.use('arm'+h)
    def pleat(x,y,z,q,j):
        return x+.019*f*cos(6*q),y+.057*sin(3*q+.727*j)-.109*z,z+.021*sin(7*q+2*y)
    s.loft([(6.021,.528,.596,.037,1.527*f),(6.177,.538,.607,.005,1.48*f),
            (6.517,.553,.562,-.026,1.463*f),(7.021,.561,.603,-.008,1.342*f),
            (7.294,.579,.617,-.011,1.283*f),(7.511,.479,.475,.013,1.215*f),
            (7.652,.344,.344,.038,1.136*f),(7.707,.168,.266,.041,1.037*f)],'2a4e67',36,.034,
           pleat,blend=lambda j:min(1,max(0,j-3)*.218))
    for i,c in enumerate(('866336','c3a36b','8c683a')):
        y=6.047+i*.077
        s.loft([(y,.561,.637,.021,(1.525-i*.022)*f),(y+.084,.569,.645,.012,(1.508-i*.022)*f)],
               c,36,.022,warp=lambda x,y,z,q,j:(x,y-.117*z+.047*sin(3*q+.466),z))

def kaftan(s):
    """A red open coat over pleated linen trousers, with a narrower lining."""
    from regalia import hanging
    def mantle(u,v,d=0):
        # Both corners lift at the vents and expose the pale garment underneath.
        gap=.063+.227*v**2
        q=gap+(tau-2*gap)*u
        wave=.059*sin(14*q+v)+.027*sin(29*q+v*.422)+.027*cos(5*q-2*v)
        depth=d+wave*(v*.831+.109)
        y=5.116-v*(3.111+.227*cos(q)-.194*cos(4*q)+.095*sin(3*q+.13))
        x=(1.112+v*.636+depth)*sin(q)
        z=(.82+v*.362+depth)*cos(q)-.218*v**3
        return x,y,z
    panels=37 if s.low else 126
    def red(i,j):
        u=(j+.5)/panels
        q=u*tau
        t=i/14
        return tint('ae211d',.911+.143*cos(14*q+t)+.046*sin(11*q+3*t)+.107*t)
    start=len(s.xyz)
    hanging(s,mantle,14,panels,red)
    from inlay import wash
    wash(s,start,'russet',1.961,4.893,.337,.642)
    for u in (0,1):
        def edge(v,t):
            return mantle(u+(.023 if u==0 else -.023)*v,t,.043)
        hanging(s,edge,17,4,'73201b')
        for v,hue in [(0,'d2ae61'),(.323,'a74424')]:
            s.line([edge(v,k/22) for k in range(23)],.029,hue,6)
    s.line([mantle(i/panels,1,.034) for i in range(panels+1)],.034,'68201a',8)
    # White pleats stay anchored above the knees and split at the hem.
    def pleat(x,y,z,q,j):return x,y+.105*sin(6*q+j*.677),z+.025*cos(q*13+j*.622)
    s.loft([(2.269,1.147,.607,.146),(2.614,1.218,.811,.117),(3.202,1.261,.852,.108),
            (4.416,1.098,.837,.075),(4.982,1.022,.744,.046)],'d4bc99',61,.061,pleat)
    for f,h in [(-1,'L'),(1,'R')]:
        x=.551*f
        s.use('thigh'+h)
        s.loft([(2.252,.468,.58,.139,x),(2.499,.582,.716,.137,x),
                (2.846,.571,.768,.109,x),(3.577,.581,.743,.074,.512*f),
                (4.536,.46,.557,.061,.481*f)],'cdb490',33,.061,pleat)
        s.use('shin'+h)
        s.loft([(1.213,.438,.462,.022,x),(1.371,.481,.507,.053,x),
                (1.503,.543,.618,.081,x),(1.913,.567,.706,.116,x),
                (2.274,.551,.686,.118,x),(2.54,.521,.643,.11,x)],
               'cfb894',35,.067,pleat)
        s.loft([(1.084,.444,.516,.019,x),(1.27,.471,.556,.011,x),
                (1.373,.481,.561,.05,x)],'86211b',27,.026,pleat)
    s.use('pelvis')

def buff_skirts(s):
    from regalia import hanging
    # Four separate leather skirts, flared at the vents over the red breeches.
    for side in (-1,1):
        for front in (-1,1):
            def flap(u,v):
                q=.021+.161*v*v+u*(pi/2-.167*v+.029)
                crease=.066*cos(11*q+v+.146*side)+.027*sin(18*q-1.7*v)
                t=v*v
                x=side*(1.017+.292*v+.063*t+crease*v)*sin(q)
                y=5.148-v*(1.428+.074*cos(3*q)*front)+.14*t*max(0,u-.5)
                z=front*(.798+.233*v+.154*t+v*crease)*cos(q)-.047*v
                return x,y,z
            hanging(s,flap,7 if s.low else 15,11 if s.low else 26,
                    lambda i,j:tint('b68244',.93+.111*cos(.724*j+.15*i)+.074*cos(1.153*j)))
            for u in (0,.029 if not s.low else 1):
                s.line([flap(u,i/14) for i in range(15)],.027 if not u else .013,'614226' if not u else 'dba65b',6)
            for v in ([1] if s.low else [1,.963]):
                s.line([flap(i/21,v) for i in range(22)],.023 if v==1 else .014,'734621' if v==1 else 'cf984e',6)
    s.loft([(4.873,1.024,.785),(4.961,1.082,.843),(5.085,1.035,.809)],'633727',36,.011)
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('shin'+h)
        x=f*.557
        def wrinkle(x,y,z,q,j):
            crease=sin(9*q+.412*j)*.036+sin(2*q+.763*j)*.027
            return x+cos(q)*crease,y+.066*cos(3*q+.591*j)+.082*z,z+sin(q)*crease
        s.loft([(2.131,.375,.426,.043,x),(2.223,.447,.458,.068,x),
                (2.324,.474,.514,.067,x),(2.392,.451,.482,.071,x),
                (2.506,.497,.536,.062,x),(2.582,.538,.547,.061,x),
                (2.687,.502,.561,.044,x),(2.782,.558,.606,.027,x),
                (2.869,.573,.624,.026,x),(2.958,.564,.583,.019,x),
                (3.121,.592,.624,-.004,x),(3.289,.588,.614,-.031,x),
                (3.507,.646,.662,.015,x),(3.785,.59,.632,-.013,.524*f),
                (4.47,.475,.539,-.029,.469*f)],'862d21',39,.019,wrinkle,
               lambda j:min(1,max(0,(j-.5)/9)))
    s.use('pelvis')

def fit_inseams(s):
    """Cut the inside seam through all layers and ease the hip under the coat."""
    legs={s.bones[part+side][2]:sign for part in ('shin','thigh')
          for side,sign in (('L',-1),('R',1))}
    tucked=s.key in ('fieldmedic','ranger','infantry','specops','archaeologist')
    for i,joints in enumerate(s.joints):
        sign=legs.get(joints[0])
        if sign is None:continue
        p=(V(vec(s.xyz[i]))-s.origin)/s.size
        d=sign*p.x
        if not 1.982<p.y<4.56:continue
        if tucked and p.y>3.301:
            # Gather the trousers above the last free fold. Only the upper
            # outside quadrant rolls inwards, leaving the knee silhouette.
            hip=min(1,(p.y-3.301)/.727)
            hip=hip*hip*(3-2*hip)
            p.x-=sign*.223*hip*max(0,d-.441)
            p.z*=1-.152*hip
        if d>=.398:
            s.xyz[i]=blender(p*s.size+s.origin)
            continue
        # Taper smoothly from the gaiter into the knee folds. The
        # exponential has unit slope at the unaltered outer panel.
        t=min(1,(p.y-1.982)/.52,(4.56-p.y)/.392)
        room=.109+.023*math.exp(-((p.y-3.377)/.62)**2)
        span=.398-room
        p.x+=sign*(room+span*math.exp((d-.398)/span)-d)*t*t*(3-2*t)
        s.xyz[i]=blender(p*s.size+s.origin)

def lower(s,a,y0,width,cloth):
    c,t,coat=a['main'],a['trim'],a['coat']
    key=s.key
    if key=='flagofficer':return  # Open, wind-swept tails are fitted to the raised knee in boats.py.
    if key=='pikeandshot':return buff_skirts(s)
    if key=='janissary':return kaftan(s)
    if key in ('envoy','naturalist'):return coat_tails(s,key)
    hem,width,hue=HEM.get(key,(y0,width,cloth))
    if key in ('fieldmedic','infantry','archaeologist','ranger','specops','atcrew','modernat','machinegun','rockband','visitor_scientist_modern','visitor_scientist_renaissance'):
        hem=4.131;width=1.086
    if key=='infantry':hem,width,hue=4.049,1.181,'797345'
    if key=='ranger':hem,width,hue=3.857,1.128,'c29760'
    if key=='specops':hem,width,hue=4.013,1.167,'756646'
    short=key in ('fieldmedic','ranger','infantry','specops','archaeologist')
    flared=coat=='wrap' or key in ('warriormonk','slinger','warakaq','envoy','archer','qin_crossbow','persian_immortal')
    silk=key in HABIT or key in ('herbalist','warriormonk','janissary','reporter')
    linen=key in HABIT or key in ('herbalist','surgeon','slinger','warriormonk','archer','skirmisher','reporter','warakaq')
    freq=14 if flared or silk else 11
    phase=sum(ord(k) for k in key)*.243
    def point(q,v,edge=0):
        k=1-v
        pleat=cos(freq*q+phase+.71*v+.188*sin(q*5.4))
        ripple=.039*sin(5*q-2*v+phase)+.031*cos(9*q+v)
        flounce=k*(.038*pleat+.034*pleat*pleat+.034*sin(7*q+phase)*v+ripple)
        bottom=hem+.068*sin(q*3+phase)+.071*cos(q*6+phase)
        if linen:
            # The open edge drops between the ridges of gathered linen.
            wave=sin(9*q+phase+.627*v+.36*sin(3*q-2*v))
            flounce+=k*(.087*wave+.028*wave**3)+.038*sin(pi*v)*cos(6*q+1.948*v)
            bottom+=.064*wave+.039*sin(11*q+.343*phase)
        if key in ('ranger','infantry','specops'):
            bottom+=.295*max(0,sin(q))**42+.064*cos(q)*sin(q)
        if flared:bottom+=.162*cos(q+.321)+.074*cos(7*q)
        if key=='slinger':
            bottom-=.178*cos(q+.268)+.065*cos(7*q)
            flounce*=.652
        if key=='warriormonk':bottom+=.239*cos(q)+.178*sin(q)-.131*cos(2*q)
        y=bottom+(5.091-bottom)*v
        x=cos(q)*(width*k+v*.947+edge+flounce)
        z=sin(q)*((.906 if silk else .807)*k+.655*v+edge+flounce*1.389)+.043*k
        if short:
            # Give the lower pleats room to wrap around the advancing thigh.
            x+=.068*cos(q)*(1-v*v)
            z+=.143*sin(q)*(1-v*v)*abs(sin(2*q))
            if key=='ranger':
                # Extra sweep at the back of the long buckskin jacket.
                lift=max(0,-sin(q))*(1-v*v)
                z-=.154*lift
                y+=.103*lift
        if key=='visitor_general':
            # Let the ivory lining peek out evenly beneath the hanging tabs.
            z+=.326*k*sin(q)
        return x,y,z
    start=len(s.xyz)
    rows=[0,.026,.17,.434,.69,.9,1]
    if linen:rows=[0,.026,.067,.124,.23,.35,.49,.622,.735,.854,.928,.976,1]
    if key in ('archer','slinger','warriormonk'):
        rows=[0,.026]+[.053+.947*i/(9 if s.low else 24) for i in range(10 if s.low else 25)]
    n=72 if silk or flared or linen else 48
    def folds(x,y,z,q,j):return point(q,rows[j])
    s.loft([(v,1,1) for v in rows],hue,n,warp=folds)
    if short:s.faces.pop(-2)
    if not s.low:
        for j in range(len(rows)):
            for i in range(n):
                index=start+j*n+i
                shade=.802+.19*cos(freq*i*tau/n+phase+.71*rows[j])+.064*sin(i*.873)
                s.colors[index]=tuple(round(y*shade) for y in s.colors[index])
    if key in ('archer','slinger','warriormonk'):
        from inlay import wash
        tag,tone={'archer':('forest',.618),'slinger':('chiton',.662),'warriormonk':('saffron_fold',.431)}[key]
        wash(s,start,tag,hem,5.038,tone,.784)
    def band(a,b,color):
        s.loft([(0,1,1),(1,1,1)],color,n,warp=lambda x,y,z,q,j:point(q,(a,b)[j],.017))
        if short:del s.faces[-2:]
    band(.01,.049 if hem>2 else .029,tint(hue,.767))
    if linen:
        rolled=.06 if hem>2 else .038
        band(rolled,rolled+.012,tint(hue,1.073))
    if key=='visitor_general':
        band(.041,.066,'ac6641')
        if not s.low:band(.085,.097,'b98149')
    if key=='surgeon':
        s.loft([(i,1,1) for i in range(7)],'78483d',n,
               warp=lambda x,y,z,q,j:point(q,.103+.897*rows[j]+.039*cos(3*q)*(1-rows[j]),.062))
        s.loft([(0,1,1),(1,1,1)],'57382e',n,
               warp=lambda x,y,z,q,j:point(q,.106+.022*j+.039*cos(3*q),.072))
    if key in ('janissary','warakaq','persian_immortal','qin_crossbow','warriormonk','great_person','guru','apostle','inquisitor','hatamoto_samurai','praetorian_guard'):
        band(.044,.067,t)
        if not s.low:band(.084,.094,t)
    if coat=='wrap' or key in ('envoy','archer','herbalist','militaryengineer','surgeon','crossbow','janissary','musket','rifleman','great_person','guru','inquisitor','apostle'):
        for i in (-1,1):
            def seam(j):
                v=j/11
                return point(pi*.5+.13+i*(.035+.236*(1-v)**3),v,.041)
            s.contour([(*seam(j),.036 if i>0 else .026) for j in range(12)],tint(hue,1.17 if i>0 else .661),7)

def court_shoe(s,key,f,x):
    """Soft slippers, low walking shoes and a raised leather riding heel."""
    modern=key=='visitor_scientist_modern'
    velvet=key in ('visitor_artist','visitor_merchant','visitor_writer')
    scholar=key in ('visitor_scientist_modern','visitor_scientist_renaissance')
    engineer=key=='visitor_engineer'
    bard=key=='visitor_musician'
    c={'visitor_merchant':'673521','visitor_artist':'6d2922','visitor_writer':'302723',
       'visitor_scientist_modern':'201f20','visitor_musician':'47271a','visitor_scientist_renaissance':'512d22'}.get(key,'573223')
    l=s.loft
    sole='201719' if modern or velvet else '352421'
    edge='553a21' if modern else 'ab7744' if velvet or bard else '79472d'
    if engineer:s.use('foot'+('R' if f>0 else 'L'))
    def last(u,y,z,a,k):
        toe=max(0,z-.32)
        curve=(.114 if velvet else .066)*toe*toe
        arch=.091*math.exp(-((z-.064)/.246)**2)*max(0,1.-2*y)
        return u-f*(.061*toe+.028*toe*toe),y+arch+curve,z
    l([(.027,.347,.697,.306,x),(.041,.381,.759,.327,x),(.108,.389,.781,.341,x),
       (.137,.368,.759,.339,x)],sole,30,warp=last)
    if not velvet:
        l([(.024,.307,.311,-.097,x),(.146,.344,.356,-.084,x),(.197,.321,.322,-.093,x)],sole,24,.009)
    l([(.097,.369,.766,.326,x),(.142,.383,.773,.341,x),(.178,.381,.76,.333,x),
       (.237,.367,.706,.301,x),(.262,.348,.619,.248,x),(.299,.334,.534,.178,x),
       (.364,.33,.433,.069,x),(.463,.32,.381,-.024,x),(.576,.313,.302,-.038,x)],c,31,warp=last)
    l([(.126,.393,.782,.338,x),(.154,.389,.787,.338,x)],edge,30,warp=last)
    if bard or velvet:
        l([(.334,.337,.447,.11,x),(.408,.359,.434,.102,x),(.456,.328,.401,.094,x)],
           edge if not bard else '2e211b',24,warp=lambda x,y,z,q,j:(x,y-.187*z,z))
        jewel(s,(x,.346,.527),(0,.678,.739),.119,brass,hide,4)
    if scholar or engineer:
        for n in range(4):
            z=.648-n*.068
            y=.258+n*.037
            for d in (-1,1):
                s.line([(x-.218*d,y-.071,z+.086),(x,y+.034,z),(x+.22*d,y-.024,z-.057)],
                       .022,'423b37' if modern else '885333',6)
    if engineer:
        s.use('shin'+('R' if f>0 else 'L'))
        def wrinkle(u,y,z,q,i):
            rip=.033*sin(y*7.848+2.072*q)+.028*cos(5*q-y*9.32)
            return u+rip*cos(q),y+.063*sin(2.83*q+i*.841),z+rip*sin(q)
        l([(.364,.322,.401,.034,x),(.543,.368,.396,-.032,x),(.692,.383,.417,-.036,x),
           (.817,.36,.374,-.069,x),(1.101,.394,.418,-.067,x),(1.389,.403,.473,-.06,x),
           (1.737,.434,.466,-.021,x),(1.964,.466,.462,.011,x),(2.239,.405,.419,.009,x)],c,29,.024,wrinkle)
        for n in range(4):
            y=.597+n*.231
            l([(y,.396,.429,-.034,x),(y+.068,.433,.467,-.044,x),(y+.129,.409,.459,-.046,x)],tint(c,1.341),
               32,.029,warp=lambda x,y,z,q,j:(x,y+.167*z+.097*sin(q*2+n*.817),z))
        s.use('foot'+('R' if f>0 else 'L'))

def street_shoe(s,key,f,x):
    """A narrow pump and a brogued oxford with separate heels."""
    pump=key=='reporter'
    color='62402c' if pump else '4c3024'
    trim=tint(color,1.321)
    def curve(x,y,z,q,j):
        arch=(.232 if pump else .096)*math.exp(-((z-.022)/.391)**2)
        last=1-.107*max(0,z)**2
        return center+(x-center)*last,y+arch+.036*max(0,z)**5,z
    center=x
    s.loft([(.018,.356,.714,.281,x),(.064,.377,.759,.296,x),(.109,.368,.759,.296,x)],
           '312422',36,warp=curve)
    s.loft([(.015,.239 if pump else .313,.199 if pump else .291,-.214,x),
            (.079,.246 if pump else .314,.224 if pump else .298,-.211,x),
            (.319,.323,.281,-.139,x)],color,28,.01)
    def top(x,y,z,q,j):
        if j>=4:return x,y+.043*z,z
        return curve(x,y,z,q,j)
    s.loft([(.076,.379,.758,.304,x),(.102,.393,.771,.304,x),
            (.181,.379,.733,.297,x),(.248,.357,.677,.277,x),
            (.402,.349,.59,.168,x),(.517,.325,.468,.049,x),(.588,.292,.354,-.024,x),
            (.627 if pump else .672,.277,.296,-.023,x)],color,38,.006,top)
    if pump:
        s.loft([(.532,.317,.371,-.035,x),(.616,.313,.364,-.036,x)],trim,28,
               warp=lambda x,y,z,q,j:(x,y-.118*max(0,z)**2,z))
        return
    if s.low:return
    # A scalloped toecap and an instep facing.
    line=[(x+.323*t,.366-.118*t*t,.852-.143*t*t,.016) for t in [i/8 for i in range(-8,9)]]
    s.contour(line,trim,6)
    for i in range(4):
        y=.39+.056*i
        z=.77-.106*i
        s.line([(x-.276,y-.09,z-.092),(x-.131,y+.012,z),(x+.131,y+.012,z),(x+.276,y-.09,z-.092)],.015,'291d19',6)

def footwear(s,key,f,x,skin):
    if key=='pikeandshot':
        # Round toe, welt and a brass buckle over the instep.
        s.loft([(.024,.356,.735,.297,x),(.056,.383,.763,.318,x),(.131,.396,.786,.314,x)],
               '241d18',31,.006)
        def upper(px,y,z,q,j):
            return px,y+.036*sin(3*q-.192*j)+.067*max(0,z)**2,z
        s.loft([(.118,.394,.766,.319,x),(.171,.419,.821,.327,x),(.216,.421,.824,.328,x),
                (.326,.404,.794,.327,x),(.411,.361,.497,.159,x),(.542,.351,.434,.038,x),
                (.644,.325,.372,.006,x)],'513326',36,.012,upper)
        s.loft([(.429,.364,.423,.026,x),(.582,.397,.423,.014,x),
                (.651,.382,.398,.021,x),(.704,.36,.367,.011,x)],'74442a',32,.019,
               lambda x,y,z,q,j:(x,y-.097*z+.046*sin(3*q+j),z))
        shell(s,(x,.446,.584),(.477,.26,.113),'734629',(.731,0,-.09*f),.237)
        shell(s,(x,.504,.619),(.316,.218,.071),brass,(.731,.058,-.09*f),.179)
        shell(s,(x,.517,.657),(.188,.111,.05),'472c19',(.731,.058,-.09*f),.128)
        return
    if key in ('reporter','journalist'):return street_shoe(s,key,f,x)
    l,r=s.loft,s.rod
    if key=='warriormonk':
        l([(.026,.364,.757,.282,x),(.064,.403,.808,.296,x),(.147,.408,.806,.299,x),
           (.173,.387,.785,.281,x)],'553122',30)
        l([(.152,.393,.794,.302,x),(.238,.412,.802,.294,x),
           (.317,.39,.761,.257,x),(.413,.36,.636,.206,x),
           (.505,.308,.472,.107,x),(.561,.289,.359,.016,x)],'382821',31)
        l([(.176,.407,.819,.302,x),(.208,.408,.814,.301,x)],'845937',29)
        return
    if key in BARE:
        # Bare toes and the heel continue into the calf, straps wrap around the sole.
        l([(.116,.328,.626,.229,x),(.231,.36,.679,.253,x),(.315,.349,.541,.173,x),
           (.47,.28,.357,-.031,x),(.601,.26,.302,-.011,x)],skin,24)
        l([(.024,.364,.724,.285,x),(.062,.391,.728,.275,x),(.144,.386,.742,.268,x),
           (.179,.357,.713,.276,x)],hide if key in SANDALS else skin,24)
        if not s.low:
            for i in range(5):
                w=.09-i*.009
                p=(x+f*(-.252+.129*i),.214,.941-.017*i**1.5)
                s.orb(p,(w,.092-.006*i,.136),tint(skin,.927+.021*i),10)
        if key in SANDALS:
            for z in (.631,.463):
                s.line([(x-.328,.102,z),(x-.328,.273,z),(x,.389+.087*(.63-z),z),(x+.328,.273,z),(x+.328,.102,z)],.067,leather)
            for i in range(2):
                y=.448+i*.171
                l([(y-.053,.327,.347,-.038,x),(y+.063,.33,.341,-.038,x)],hide if i else leather,20,
                  warp=lambda x,y,z,q,j:(x,y+z*.184,z))
        return
    if key.startswith('visitor_') and key!='visitor_general':
        return court_shoe(s,key,f,x)
    pale=key in ('musket','militaryengineer','archaeologist')
    metal=key in ('xuanjia_knight','knight')
    blackened=key in ('specops','hatamoto_samurai','wuju_guard','qin_crossbow','rockband','reporter','visitor_scientist_modern','visitor_scientist_renaissance')
    hue=iron if metal else '322a29' if blackened else '70422b' if pale or key=='roman_legion' else '513526'
    arch=.14 if key=='reporter' else .078
    l([(.033,.369,.736,.309,x),(.063,.409,.783,.332,x),(.168,.412,.793,.324,x),
       (.196,.408,.781,.321,x)],ink,26,warp=lambda x,y,z,q,j:(x,y+arch*math.exp(-((z-.083)/.212)**2),z))
    l([(.152,.399,.779,.324,x),(.211,.427,.796,.319,x),(.326,.403,.781,.322,x),
       (.425,.369,.693,.261,x),(.513,.329,.494,.107,x),(.627,.327,.374,-.032,x),
       (.688,.321,.337,-.046,x)],hue,28)
    l([(.139,.414,.802,.321,x),(.184,.417,.798,.322,x)],tint(hue,1.326),26)
    if not s.low:
        for j in range(0 if key in ('roman_legion','hatamoto_samurai') else 4):
            y=.373+.052*j
            z=.836-.107*j
            s.line([(x-.299,y-.091,z),(x-.118,y+.021,z+.018),(x+.118,y+.021,z+.018),(x+.299,y-.091,z)],
                   .027,tint(hue,1.442 if j%2 else .732),6)
        if metal:
            for j in range(3):
                y=.358+.081*j
                shell(s,(x,y,.873-.192*j),(.762,.112,.239),steel,(.372,0,0),.24,.95,.613)

def collarbone(s,start,skin):
    """A shallow hollow at the throat, the two clavicles and their cast shade."""
    for i in range(start,len(s.xyz)):
        x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
        if z<.128:continue
        forward=min(1,(z-.128)*3.84)
        distance=abs(x)
        v=y-7.498-.292*distance-.031*x
        plane=math.exp(-(v/.074)**2)
        shade=math.exp(-((v+.079)/.091)**2)
        notch=math.exp(-(distance/.107)**2-((y-7.621)/.144)**2)
        scalenes=math.exp(-((distance-.122-.519*(y-7.597))/.082)**2-((y-7.818)/.254)**2)
        arc=math.exp(-((distance-.339)/.289)**2)
        ridge=(.041*plane-.022*shade)*arc+.022*scalenes-.051*notch
        screen=(.331*plane-.257*shade)*arc+.261*scalenes-.397*notch
        s.xyz[i]=blender(s.origin+s.size*V((x,y,z+ridge*forward)))
        s.colors[i]=tuple(min(65535,round(c*(.911+screen*forward))) for c in s.colors[i])
        s.surface[i]=38

def linen(s,skin):
    # Sew the neckline and the shoulder line into the same torso. The
    # opening is lined by the chest up to the base of the throat.
    rings=[(4.914,.918,.637),(5.153,.959,.687),(5.239,1.038,.738),(5.317,1.109,.807),
           (5.459,1.152,.829),(5.588,1.109,.791),(5.72,1.174,.837),(5.912,1.153,.802),
           (6.193,1.191,.861),(6.472,1.235,.893),(6.784,1.26,.918),(7.035,1.272,.901),
           (7.316,1.239,.839),(7.545,1.168,.731),(7.691,1.062,.61),(7.785,.899,.518),
           (7.806,.771,.463),(7.802,.676,.426)]
    def drape(x,y,z,q,i):
        ripple=.072*cos(11*q-1.794*y+.538*sin(6*q))+.038*cos(6*q+2.572*y)
        crease=ripple*sin(pi*i/17)**.526+.057*sin(12*y+x*3)*math.exp(-((y-5.483)/.269)**2)
        neck=max(0,sin(q))
        v=max(0,(i-9)/8)
        slope=neck**2.217*v
        outside=y+.069*cos(4*q+1.37*y)
        inside=6.427+.651*v+.151*sin(.986*pi*v)+.061*neck*(1-v)
        if i>9:
            y=outside+(inside-outside)*neck**2.217
            x*=1+.077*slope
            c=.889+.117*sin(v*pi)+.047*v
            z+=neck**3*(c-z)
        else:y=outside
        return x*(1+crease),y+.087*x*(i/17),z*(1+.73*crease)
    start=len(s.xyz)
    n=84
    s.loft(rings,'dec5a5',n,warp=drape,blend=lambda j:max(0,1-j*.279))
    s.faces.pop()
    for i in range(start,len(s.xyz)):
        x,y,z=vec(s.xyz[i])
        q=math.atan2(z*1.409,x)
        shade=.864+.21*cos(11*q-1.794*y+.538*sin(6*q))+.117*cos(6*q+2.572*y)
        s.colors[i]=tuple(min(65535,round(n*shade)) for n in s.colors[i])
    from inlay import wash
    wash(s,start,'linen',5.216,7.473,.702,.762)
    for j,c,w in [(17,'c19b75',.041),(16,'efdfbc',.029),(15,'cbb68b',.016)]:
        y,a,b=rings[j]
        s.contour([(*drape(a*cos(q),y,b*sin(q),q,j),w) for q in (tau*i/48 for i in range(49))],c,7)
    def chest(x,y,z,q,j):
        a,b,c=drape(.676*cos(q),7.802,.426*sin(q),q,17)
        t=j/levels
        return a*(1-t)+.391*cos(q)*t,b*(1-t)+7.978*t,c*(1-t)+.377*sin(q)*t+.041*sin(pi*t)
    levels=8 if s.low else 25
    start=len(s.xyz)
    s.loft([(i,1,1) for i in range(levels+1)],skin,n,warp=chest)
    collarbone(s,start,skin)
    del s.faces[-2]

def overcoat(s,a,skin,wide):
    k=s.key
    c,t=a['main'],a['trim']
    shirt=SHIRT.get(k,c)
    vneck=k.startswith('visitor_') or k in VEST or k in ('slinger','rockband','musket','warakaq','janissary','guru','great_person','inquisitor')
    chest=shirt if k in ('herbalist','militaryengineer','archer','slinger','great_person','guru','inquisitor','rockband','warakaq') else c
    if k in ('militaryengineer','herbalist','surgeon'):chest=c
    if k=='herbalist':chest='797242'
    if k=='surgeon':chest='784338'
    if k=='pikeandshot':chest='ab7532'
    if k=='ranger':chest='be965f'
    if k=='infantry':chest='746c42'
    if k=='archer':chest='5d5d40'
    if k=='skirmisher':chest='996c42'
    if k=='militaryengineer':chest='754428'
    if k=='warakaq':chest='993e25'
    def shape(x,y,z,q,j):
        front=max(0,sin(q));w=math.sin(11*q+2.31*y)
        if k in ('envoy','naturalist'):z-=.259*front**4*min(1,max(0,(y-6.883)*3))
        pleat=max(0,1-abs(y-5.89)*.91)
        folds=(.023*w+.047*cos(6*q-1.576*y))*pleat+.052*math.exp(-((y-5.62+.146*x)/.134)**2)
        return x*(1+.613*folds),y+.064*cos(q*5-j*.378)*pleat,z+sin(q)*folds+.071*front*math.exp(-((y-6.87)/.41)**2)
    s.loft([(4.804,.919,.631),(5.114,.943,.644),(5.229,1.004,.707),(5.338,1.074,.767),(5.531,1.047,.748),
            (5.718,1.103,.756),(5.89,1.086,.72),(6.23,1.169,.76),(6.461,1.194,.793,.044),(6.958,1.247*wide,.789,.051),
            (7.378,1.22*wide,.709,.038),(7.648,1.11,.562),(7.789,.707,.499),(7.917,.455,.391)],chest,44,
           warp=shape,blend=lambda j:1 if not j else .571 if j==1 else .12 if j==2 else 0)
    if k in ('envoy','naturalist'):return lapels(s,k,skin,c)
    if k in ('reporter','journalist','musket','pikeandshot'):return
    if vneck and k not in ('rockband','surgeon') and not k.startswith('visitor_'):
        # The two lapels close at slightly different heights over an inner shirt.
        notch=5.774 if k in ('envoy','rockband','surgeon','janissary') else 6.814
        v=skin if k in ('herbalist','rockband','warakaq','slinger') else shirt
        if k=='herbalist':
            from regalia import hanging
            # Tuck the collar into the lining and lace the linen neck slit.
            def bib(u,t):
                a=2*u-1
                x=a*(.484-.286*t)
                y=7.899-.987*t-.128*a*a
                z=.482+.504*sin(1.721*t)-.092*a*a+.019*cos(17*u+2*t)
                return x,y,z
            hanging(s,bib,15,19,lambda i,j:tint('d4bc90',.94+.14*cos(j*.876+.193*i)))
            for side in (.37,.63):
                s.line([bib(side,i/15) for i in range(16)],.032,'967044',7)
            for j in range(3):
                v0=.337+.153*j
                for side in (.37,.63):
                    s.line([V(bib(side,v0)),V(bib(.5,v0+.079))+V((0,0,.052)),V(bib(1-side,v0+.153))],.018,'674029',6)
        else:
            crest=(0,7.853,.469)
            a1=(-.416,7.722,.603);a2=(.416,7.722,.603)
            s.panel([a1,crest,a2,(.369,7.322,.797),(0,7.012,.939),(-.369,7.322,.797)],v)
        for f in (-1,1):
            left=[(f*.494,7.876,.363),(f*.352,7.51,.735),(f*.279,7.171,.917),(f*.182,6.846,.954),
                  (f*.054,notch,.914 if notch>6.7 else .791)]
            right=[(f*.697,7.788,.412),(f*.78,7.398,.683),(f*.591,7.181,.866),(f*.447,6.782,.934),
                   (f*.112,notch-.149,.927 if notch>6.7 else .809)]
            for i in range(4):
                s.panel([left[i],right[i],right[i+1],left[i+1]],tint(c,1.158+.046*i))
                if i==3:s.panel([left[i],left[i+1],(0,left[i+1][1],left[i+1][2]+.02),(0,left[i][1],left[i][2]+.03)],v)
            s.contour([(*p,.048 if i<3 else .036) for i,p in enumerate(left)],tint(c,1.389),8)
            s.contour([(*p,.038) for p in right],tint(c,.748),8)
    if k=='surgeon':
        for f in (-1,1):
            s.line([(f*.131,5.166,.772),(f*.118,5.678,.803),(f*.121,6.12,.879),
                    (f*.185,6.709,.904),(f*.253,7.187,.898)],.034,'582f25',7)
        for i in range(4):
            y=5.39+i*.293
            z=.805+.023*i
            s.rod((.026,y,.694),(.026,y,z),.024,'582f25',n=6)
            s.orb((.026,y,z),(.059,.059,.034),brass,10)
    if k=='rockband':
        from regalia import hanging
        # Open cotton shirt inside the notch lapels. The top rings follow
        # the collarbone and disappear into the side seams of the jacket.
        def chest(u,v):
            x=(u*2-1)*(.578-.448*v)
            y=7.983-2.167*v-.161*(1-v)*abs(u*2-1)
            z=.378+.66*sin(min(1,v*1.69)*pi*.59)-.153*(x/.577)**2-.084*v**4
            return x,y,z
        hanging(s,chest,24,24,'e1b778')
        for f in (-1,1):
            def cotton(u,v):
                x=f*(.376+.377*u-.328*v+.035*sin(v*7))
                y=7.928-2.021*v-.156*u
                z=.529+.533*sin(min(1,v*1.714)*1.625)+.068*sin(pi*u)-.105*v**4-.125*u*u
                return x,y,z
            hanging(s,cotton,23,12,lambda i,j:tint('ebbf83',1-.146*sin(j*.816+.077*i)))
            def lapel(u,v):
                x=f*(.494-.411*v+(.526+.098*cos(v*4))*u+.101*sin(pi*v))
                y=7.774-2.217*v-.442*u*(1-v)
                z=.696+.461*sin(min(1,v*1.713)*1.626)+.046*sin(pi*u)-.127*v**3-.277*u**2
                return x,y,z
            hanging(s,lapel,29,11,lambda i,j:tint('851d28',.942+.138*cos(j*.539+i*.091)))
            s.line([lapel(.019,i/28) for i in range(29)],.024,'58141e',7)
            s.line([lapel(.046,i/28) for i in range(29)],.013,'bd5340',6)
            def collar(u,v):
                x=f*(.361+.352*u+.085*u*v+.029*v)
                y=7.995-.421*v-.311*u-.208*u*v
                z=.454+.371*u+.565*sin(1.74*v)-.321*u*u*v+.13*sin(pi*u)-.224*(1-v)**6
                return x,y,z
            hanging(s,collar,13,9,'d8a961')
            s.line([collar(i/8,1) for i in range(9)],.017,'d7b37b',6)
            s.line([(.357*f,7.979,.34),(.339*f,7.692,.731),(.246*f,7.286,1.021),
                    (.112*f,7.051,1.113),(.011*f,6.982,1.135)],.018,gold,7)
        jewel(s,(0,6.901,1.137),(0,0,1),.102,brass,gold,6)
    if k in ('surgeon','herbalist'):
        for i in range(3):
            y=4.987+.103*i
            s.loft([(y-.041,1.038,.791),(y+.026,1.081,.838),(y+.124,1.036,.789)],
                   tint('5d3927',1.147-i*.134),38,.018,warp=lambda x,y,z,q,j:(x,y+.124*x*cos(i*2)+.031*sin(3*q),z))
        for f in (-1,1):
            s.contour([(.127*f,5.11,.769,.068),(.376*f,5.157,.841,.103),(.362*f,4.936,.838,.079),
                       (.13*f,4.987,.871,.061),(.124*f,5.044,.906,.078),(.175*f,4.667,.906,.068),
                       (.187*f,4.377,.932,.053),(.34*f,3.884+.193*f,.986,.014)],'563322',9)
            s.orb((f*.101,5.067,.846),(.183,.131,.118),'653e2b',10)
    if k in ('herbalist','fieldmedic','surgeon','militaryengineer','archaeologist','warriormonk','slinger'):
        for i in range(3):
            y=5.097+.208*i
            s.loft([(y-.052,.998+i*.024,.727),(y+.057,1.038+i*.026,.778),(y+.119,.997+i*.029,.74)],
                   tint(chest,.911+.068*i),36,.019,warp=lambda x,y,z,q,j:(x,y-.174*x*cos(i)+.088*sin(4*q),z))

def hood(s,key,c):
    from regalia import hanging
    # Sweep the lip over the brow, then ease both cheeks back as the folds
    # descend towards the collar. Keep the lining visible around the face.
    scout=key=='skirmisher'
    c='465122' if scout else '585331'
    def canopy(u,v):
        q=2*u-1
        a=max(-1,min(1,q/.468))*pi*.5
        drop=max(0,(abs(q)-.468)/.532)
        hood=sin(pi*v)
        rad=.813+.192*hood+.129*drop
        rise=.153*abs(sin(q*pi*3+.526))*drop+.036*cos(q*17.384+v*6)
        back=max(0,(v-.64)/.36)
        w=(1-.923*back**1.846)
        x=sin(a)*(rad+rise*.476)*w+.102*drop
        d=.127 if scout else 0
        y=8.771+(.596+.704*hood+d)*cos(a)-1.274*drop+.11*rise+.081*x
        y+=.101*max(0,cos(a))**7*(1-v)**4-.318*back+.047
        z=(1.092-.583*abs(sin(a))-.414*drop+.097*rise)*(1-v)-1.162*v-.16*hood
        z-=.061*sin(q*7+v*2+1)*drop
        # Break the crown above one eyebrow. Tension radiates from the
        # shoulder seams up to the two corners of the hood opening.
        t=abs(q)
        ridge=(.052*cos(t*29.46-v*2.287)+.044*sin(17*q+v*3.89))*sin(pi*v)**.699
        x+=sin(a)*ridge+.092*drop*cos(a+v*9.53)
        y-=.175*(1-v)**3*max(0,1-t/.559)+.156*drop
        y+=.072*max(0,1-t/.291)**4+.079*(1-v)*q+ridge*max(0,cos(a))
        z+=.115*(1-v)**3*max(0,cos(a))-.096*drop*math.cos(q*13.2+v*2)
        return x,y,z
    def shade(i,j):
        q=j/n
        v=i/m
        return tint(c,.934+.071*sin(19*q+v*4)+.177*cos(pi*q*2+.046)*(q*2-1)**2+.071*sin(4.61*v))
    n,m=(22,9) if s.low else (64,22)
    hanging(s,canopy,m,n,shade)
    def hem(u,v):
        x,y,z=canopy(u,.071*v)
        return x*(1-.052*v),y-.079*v,z-.265*v
    hanging(s,hem,4,n,tint(c,.609))
    for v in (0,.04,.921):
        edge=[canopy(i/n,v) for i in range(n+1)]
        s.line(edge,.041 if not v else .018,tint(c,1.274 if not v else .757),7)
    # Join the centre seam at the back.
    hanging(s,lambda u,v:tuple(a*(1-u)+b*u for a,b in zip(canopy(v*.5,1),canopy(1-v*.5,1))),11,2,c)
    s.line([canopy(.5,i/21) for i in range(22)],.021,tint(c,1.221),5)

def mantle(s,key,c):
    from regalia import hanging
    scout=key=='skirmisher'
    c='455120' if scout else '565336'
    # Cut the cowl on the bias. The low edge descends at the front and
    # bunches over the off-side shoulder. The inside returns under the hood.
    layers=21 if s.low else 44
    rings=36 if s.low else 77
    def drape(u,v):
        q=tau*u
        dx=sin(q);dz=cos(q)
        fall=1-v
        front=max(0,dz)
        phase=16*v+3.112*sin(q-.621)+1.13*cos(2*q+.157)+.561*sin(6.92*v+q)
        pleat=.099*cos(phase)+.053*cos(2*phase-.761)+.041*cos(q*8+v*3.7)
        collar=.076*sin(q*5.1-.624)*v
        width=.665+1.283*fall**.67
        depth=.616+.453*fall+.169*sin(pi*v)
        x=(width+pleat)*dx+.154*sin(pi*v)-.107*dz
        z=(depth+pleat)*dz-.139*dx*dx
        y=7.103+.873*v+.284*dx*fall-.094*dx+.1*cos(3*q+.6*v)
        y-=front**2*(.674-.441*v)*(.857-.413*dx)
        y+=.067*cos(phase+1.199)+.045*sin(6*q-v*2)+collar
        if not scout:
            y+=.186*fall
            z-=.061*fall
        else:
            x+=.126*fall*fall
            z+=.087*front*front
        return x,y,z
    def moss(i,j):
        q=tau*j/rings;v=i/layers
        flow=16*v+3.112*sin(q-.621)+1.13*cos(q*2+.157)+.561*sin(6.92*v+q)
        return tint(c,1.029+.159*cos(flow)+.063*sin(7*q+v*5))
    hanging(s,drape,layers,rings,moss)
    for v,w,hue in [(0,.038,tint(c,.667)),(.027,.021,tint(c,1.487)),(.948,.028,tint(c,.878))]:
        if not s.low or v==0:s.contour([(*drape(i/rings,v),w) for i in range(rings+1)],hue,7)
    # A separate turned shoulder edge overlaps the sleeve and waist strap.
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('arm'+h)
        def shoulder(u,v):
            a=(u-.5)*3.83
            x=f*(1.23+.113*v+.619*cos(a)*(.493+.587*sin(v*pi*.601)))
            y=7.738-.764*v+.126*sin(a*3+f)*v-.162*max(0,cos(a))
            z=.653*sin(a)*(.523+.687*v)-.067
            return x,y,z
        hanging(s,shoulder,9,16 if s.low else 26,tint(c,.867 if scout else 1.125))
        s.contour([(*shoulder(i/22,1),.047) for i in range(23)],'50361e' if scout else '766b49',9)
    s.use('chest')
    # A leather brooch with a worn central stud holds the folded end.
    pin=V(drape(.866 if scout else .119,.29))
    n=V((pin.x*.48,.163,pin.z)).normalized()
    spindle(s,pin-n*.134,pin+n*.091,.162,hide,.148,n=17,keep=True)
    jewel(s,pin+n*.091,n,.134,brass,'d4af6a',6)

def head_wrap(s,c):
    """Overlapping bias-cut silk winds up from the temples above the brow."""
    from regalia import hanging
    s.loft([(9.096,.578,.641),(9.266,.741,.788),(9.471,.782,.832),
            (9.728,.719,.796),(9.928,.633,.72),(10.097,.497,.573),
            (10.196,.266,.387),(10.24,.091,.133)],tint(c,.84),48,.017,
           warp=lambda x,y,z,q,i:(x,y+.054*sin(4*q)*sin(pi*i/7),z-.026))
    for j in range(6):
        turn=-1 if j in (1,2,5) else 1
        def band(u,v):
            a=tau*u
            slope=sin(a)*turn*(.137+.027*j)
            y=9.017+j*.132+.343*v+.191*cos(a)+slope*(.873+.127*cos(a))
            y+=.041*cos(2*a+j*.869)+.013*sin(13*a+.413*j)*sin(pi*v)
            w=(.779+.074*sin(v*pi)+.029*cos(6.41*v+.476*sin(5*a)))
            w-=.02*j+.119*max(0,j-3)*v
            w+=.089*sin(.904*j)+.027*sin(5*a-.047*j)+.011*cos(13*a+.73*j)
            w+=.033*(2*v-1)**4
            y=9.087+.876*(y-9.033)
            w-=.921*max(0,y-9.932)+(.142 if j>=3 else .071)*v**4
            return w*sin(a),y,(w+.039)*cos(a)-.035
        hanging(s,band,8 if not s.low else 4,50 if not s.low else 18,
                lambda i,k:tint(c,1.005+.068*cos(j*3.193)+.073*sin(i*2.234+k*.133)))
        for v,hue,r in [(.017,.658,.024),(.079,1.249,.015)]:
            count=18 if s.low else 48
            s.contour([(*band(i/count,v),r) for i in range(count+1)],tint(c,hue),6)
    for f in [-1,1]:
        def tail(u,v):
            w=.432-.137*v
            return f*(.483-.211*v+w*(u-.48)),9.386-2.278*v+.104*u,-.392-.268*v-.086*cos(13*u+v)
        hanging(s,tail,13,9,lambda i,j:tint(c,.754+.174*sin(2*j+i*.274)))

def stole(s,key):
    """Cloth lies on the shoulders and opens down the front to show the beard."""
    from regalia import hanging
    saffron=key=='guru'
    purple=key=='great_person'
    c='ce6413' if saffron else '563954' if purple else 'e7d5b1'
    seam='ed9a30' if saffron else 'a37a4f' if purple else 'ac762e'
    for f in (-1,1):
        def collar(u,v):
            q=.008+v*3.121
            curve=.059*sin(14*u+2.511*v)+.035*cos(27*u+5*v)
            width=.626+.626*u+.071*sin(q)+curve
            x=f*width*sin(q)
            y=7.902-.524*u-.934*max(0,cos(q))**2+.149*v-.511*max(0,v-.62)*2
            y+=curve+.081*f*sin(q)
            z=(.982+.051*u+curve)*cos(q)+.041
            return x,y,z
        hanging(s,collar,24,12,lambda i,j:tint(c,.973+.113*cos(.967*j-.172*i)))
        for u in (.041,.862,.969):
            s.line([collar(u,i/25) for i in range(26)],.029 if u<.945 else .036,
                   seam if u>.89 else tint(c,.761),6)
        if not s.low and not saffron:
            for j in range(7):
                v=.07+.043*j
                s.panel([collar(a,b) for a,b in [(.639,v-.014),(.847,v),(.639,v+.014),(.448,v)]],seam)
    if key=='apostle':
        # Seat the clasp on a vertex of the right stole, including at field LOD.
        pin=V(collar(.5,.25))
        normal=V((.628,.143,.834)).normalized()
        spindle(s,pin-.066*normal,pin+.074*normal,.167,'846136',.154,n=16,keep=True)
        jewel(s,pin+.083*normal,normal,.158,brass,gold,7)
    elif not saffron:jewel(s,(.795,7.352,.921),(.381,.0,1),.158,brass,gold,7)

def shawl(s,a):
    k=s.key;c,t=a['main'],a['trim']
    if k=='visitor_musician':
        # Gathered linen with a scalloped edge cut normal to each forearm.
        for f,h in [(-1,'L'),(1,'R')]:
            s.use('elbow'+h)
            def ruffle(x,y,z,q,j):
                v=j/4
                wave=cos(11*q+.481*v)
                flare=(1-v)*(.056*wave+.016*sin(5*q))
                r=(.352,.391,.336,.316,.344)[j]+flare
                d=.054*(1-v)*wave
                # Gather the inside of each flounce back from the instrument.
                # The outside edge keeps the scallops visible from the gallery.
                inner=max(0,-f*cos(q))
                tuck=inner*(.163 if f<0 else .087)*(1-.53*v)
                r*=1-.282*inner
                if f<0:
                    # Pin back the underside of the picking cuff at the rim.
                    r*=1-.296*max(0,-sin(q))*inner
                    tuck+=.077*max(0,-sin(q))*inner
                return (f*(1.637-.052*v)+r*cos(q),4.972+.383*v+.568*r*sin(q)+d+tuck,
                        .79-.313*v+.821*r*sin(q)-.67*d-.814*tuck)
            s.loft([(j,1,1) for j in range(5)],'f5e6c6',48,warp=ruffle)
            if not s.low:
                s.line([ruffle(0,0,0,tau*i/66,1) for i in range(67)],.019,'fff2d4',6)
        s.use('chest')
        return
    if k.startswith('visitor_'):return
    if k not in CLOAK and k not in ('surgeon','courser'):return
    if k in ('archer','skirmisher'):return mantle(s,k,c)
    if k=='inquisitor':
        from regalia import hanging
        # A wool shoulder cape covers the raised book arm. Its lower edge
        # follows each shoulder while the neck stays attached to the chest.
        start=len(s.xyz)
        n,m=(38,12) if s.low else (88,22)
        def cowl(u,v):
            a=tau*u
            side,front=sin(a),cos(a)
            ridge=.041*sin(17*a+2.286*v)+.029*sin(9*a-3*v)
            fold=.073*sin(12*v+.52*sin(3*a))*(1-.37*side**2)
            reach=sin(1.642*v)
            x=side*(.742+1.439*reach+ridge*v)
            y=8.022-.976*v**1.47+.073*sin(3*a+.48)*v+.048*cos(a*5+2*v)
            z=front*(.61+.526*reach+.155*sin(pi*v)+v*ridge+fold)-.056
            return x,y,z
        hanging(s,cowl,m,n,lambda i,j:tint('263453',.962+.117*cos(12*i/m+.48*sin(3*tau*j/n))))
        for v,r,hue in ((.923,.019,'47527c'),(.967,.014,'9b8254'),(1,.041,'19213b')):
            s.line([cowl(i/n,v) for i in range(n+1)],r,hue,7)
        for i in range(start,len(s.xyz)):
            x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
            t=min(1,max(0,(abs(x)-.707)/1.119))
            w=round(227*t*t*(3-2*t))
            s.joints[i]=(s.bones['chest'][2],s.bones['armL' if x<0 else 'armR'][2],0,0)
            s.weights[i]=(255-w,w,0,0)
        return
    if k in ('praetorian_guard','mamluk_knight','han_cavalry','hetairoi'):return
    if k in ('apostle','great_person','guru'):return stole(s,k)
    tinting={'surgeon':'32423d'}
    hue=tinting.get(k,c)
    width=1.224 if k=='surgeon' else 1.132 if k=='ranger' else 1.592 if k in ('archer','skirmisher') else 1.784
    for j in range(3):
        y=7.776-j*.191;w=width-.139*(2-j)
        def wrap(x,y,z,q,m):
            if k=='surgeon':
                front=max(0,z)
                return x,y+.148*x+.031*sin(4*q)-.561*front**1.44+.091*sin(2*q)*front+.11,z+.094*front+.009*sin(12*q)
            return x,y+.163*x+.041*sin(5*q)-.243*max(0,z),z+.61*max(0,z)*(.042*sin(7*q)+.016*cos(13*q))
        s.loft([(y-.169,w,.836+.074*j),(y-.06,w+.064,.905+.074*j),(y+.128,w-.066,.869+.054*j)],
               tint(hue,1.094-j*.079),40,.024,wrap)
        s.loft([(y-.176,w+.013,.863+.069*j),(y-.126,w+.058,.91+.068*j)],
               t if j==2 and k in HABIT else tint(hue,.694),36,.022,wrap)
    if k in ('archer','skirmisher','apostle','great_person','praetorian_guard'):
        jewel(s,(.748,7.314,.919),(.339,.04,1),.193,gold,brass,6)

def woodland_cape(s,key):
    """A cut wool sheet with a windward hem and long widening pleats."""
    from regalia import hanging
    bow=key=='archer'
    shade='58532e' if bow else '414623'
    height=5.327 if bow else 4.184
    rows,cols=(10,26) if s.low else (32,63)
    def cape(u,v):
        q=2*u-1
        spread=1.446+.891*v
        sway=(-.419 if bow else .463)*v**1.443
        wave=21*q+2.337*v+.789*sin(8*q+1.91*v)
        ripple=(.072+.127*v)*sin(wave)+.053*cos(1.981*wave+v)
        x=spread*q+sway+.068*sin(4.2*v+q)
        y=7.658-v*height+v*(.179*cos(6*q)+.105*sin(14*q+.519)-.432*q+.258*q*q)
        z=-.971-1.092*v**1.31+.683*q*q-ripple-.137*sin(4.59*v+3*q)
        if bow:z-=.161*v
        return x,y,z
    hanging(s,cape,rows,cols,lambda i,j:tint(shade,.946+.108*sin(41*j/cols+2*i/rows)+.036*sin(.17*j)))
    for u in (.003,.997):
        s.contour([(*cape(u,i/rows),.029) for i in range(rows+1)],tint(shade,.702),7)
    for v in (.968,.991,1):
        if v<1 and s.low:continue
        s.contour([(*cape(i/cols,v),.029 if v==1 else .017) for i in range(cols+1)],tint(shade,.711 if v==1 else 1.39),6)

def saddle_cloak(s,key):
    """Cut each side to fall past the thigh without passing through the croup."""
    from regalia import hanging
    long=key=='mamluk_knight'
    crimson=key=='hetairoi'
    silk='19432b' if long else '971a18' if crimson else '223b60'
    start=len(s.xyz)
    reach=5.945 if long else 3.289 if crimson else 3.123
    def cloak(u,v):
        a=u*2-1
        half=abs(a)
        # A crown over the horse's back, with two pleated side drops.
        w=1.121+(1.417 if long else 1.566)*sin(v*1.706)
        phase=a*13.281+.883*sin(4.834*v+a)+.691*sin(4*a)
        fold=sin(phase)*(.079+.247*v)+.073*cos(27*u+1.98*v)
        edge=.219*sin(13*u+.864)+.147*sin(29*u-1.21)+a*.131
        x=a*w+(.429 if crimson else .187 if long else .327)*v+.114*sin(6*v)*v
        x+=.053*fold*a+.075*sin(13.67*v+a)*half*v
        y=7.754-(2.724 if long else 2.568)*v+.116*a
        y-=half**2.133*(2.043 if long else 2.614)*v
        y+=(edge+1.117*fold+.079*cos(8*v))*v+.231*sin(4.129*v)
        y+=.343*v*v*(1-a*a)-.142*sin(3.3*v)
        z=-.968+.371*a*a-.869*v-(reach-.869)*v**1.173
        z+=fold+.296*v*a*a-.226*(1-v)*sin(pi*u)-.217*v*edge
        return x,y,z
    rows=13 if s.low else 32
    n=23 if s.low else 67
    hanging(s,cloak,rows,n,lambda i,j:tint(silk,.953+.227*sin(17.21*j/n+.079*i)+.142*cos(3.217*j)))
    for u in [0.,1.]:
        path=[cloak(u,j/18) for j in range(19)]
        s.line(path,.044,tint(silk,.782),8)
    for v in [.944,.973,.998]:
        s.line([cloak(j/38,v) for j in range(39)],.024 if v<.99 else .046,
               tint(silk,1.297) if v<.97 else tint(silk,.841),7)

    # Blend adjoining folds along the trailing direction. The actor's
    # forward lean stops at the clasp, the hem lags and responds to a step.
    s.joint('drapeFold','drape',cloak(.5,.334))
    s.joint('drapeHem','drapeFold',cloak(.5,.695))
    joints=[s.bones[k][2] for k in ('drape','drapeFold','drapeHem')]
    for i in range(start,len(s.xyz)):
        x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
        t=max(0,min(2,(-z-1.061+.184*x*x-.126*(y-6.212))/(reach*.409)))
        lo=min(1,int(t))
        w=round(255*(t-lo))
        s.joints[i]=(joints[lo],joints[lo+1],0,0)
        s.weights[i]=(255-w,w,0,0)
    s.use('drape')

def trail_mantle(s,key):
    """Pleats fan out from the clasp and turn around the outside shoulder."""
    from regalia import hanging
    saffron=key=='guru'
    plum=key=='great_person'
    c='d67418' if saffron else '54354d' if plum else 'dcc4a0'
    thread='eca337' if saffron else '926449' if plum else 'a06d30'
    length=4.609 if saffron else 5.687 if plum else 5.381
    def cloth(u,v,bias=.0):
        side=u*2-1
        q=side*(1.706-.391*v)
        lag=.116*sin(2.86*q+.783*v)+.093*sin(6.948*q+.331*v)
        gather=2.192*sin(3*q+v)+.667*cos(5*v+q)
        ridge=.109*cos(11*q+.473*gather)+.051*cos(19*q+gather)
        width=.946+.429*min(1,v*5)+.431*v
        depth=.703+.434*min(1,v*4.7)+.862*v**1.41
        fall=length*v
        shoulder=.173*sin(pi*min(1,v*5.836))*abs(side)
        x=(width+ridge+.086*sin(pi*v))*sin(q)-.381*v*v
        y=7.842-fall+shoulder-.203*abs(side)-.086*lag+v**2*(.431*side+lag-.167*cos(4*q+.48))
        z=-.143-(depth+ridge+bias)*cos(q)-.327*v*abs(side)-.118*v*v
        x+=.181*lag*v-.096*ridge
        return x,y,z
    rows=16 if s.low else 32
    n=28 if s.low else 68
    hanging(s,cloth,rows,n,lambda i,j:tint(c,.962+.18*sin(31.6*j/n+.241*i)+.1*sin(71*j/n-.092*i)))
    for v,col,r in [(.986,thread,.047),(.966,tint(c,.717),.019),(.929,thread,.019)]:
        s.line([cloth(j/n,v,.013) for j in range(n+1)],r,col,6)
    for side in [0,1]:
        for a in [.017,.036]:
            s.line([cloth(abs(side-a),j/rows,.013) for j in range(rows+1)],.032,thread,6)
    if not s.low:
        for j in range(27):
            p=(j+.5)/27
            s.panel([cloth(p+a,b,.024) for a,b in [(-.013,.952),(0,.937),(.013,.952),(0,.968)]],thread)

def cape(s,key,hue):
    if key in ('guru','apostle','great_person'):return trail_mantle(s,key)
    if key in ('archer','skirmisher'):return woodland_cape(s,key)
    if key=='visitor_general':
        from regalia import hanging
        def fan(u,v):
            fan=v**1.56
            w=1.32+1.237*fan+.412*sin(pi*v)
            pleat=.164*sin(21*u+.971*v)+.073*sin(48*u-3*v)+.023*sin(77*u)
            x=(2*u-1)*w-.528*v-.549*sin(pi*v)*max(0,1-2*u)+.172*sin(v*13)*max(.18,1-3*u)
            y=7.764-5.98*v-.528*fan*sin(3.3*u+.562)+.37*v*sin(9*u+1.493)-.337*pleat
            z=-.941-.822*v-1.144*fan+.068*x*x+pleat*(.64+1.175*v)
            return x,y,z
        hanging(s,fan,24,33 if s.low else 101,
                lambda i,j:tint('a81b19',.941+.097*sin(.046*i+.616*j)))
        for u in (.006,.989):
            s.line([fan(u,j/25) for j in range(26)],.038,'b8331c',7)
        for v,col in ((.949,'5e0c11'),(.968,'af3321'),(.996,'5d1512')):
            s.line([fan(i/63,v) for i in range(64)],.019,col,7)
        return
    if key=='visitor_musician':
        from regalia import hanging
        # A full travelling cloak turns around the shoulders and parts at
        # the arms. Broad velvet folds end in an asymmetric woven border.
        n=36 if s.low else 96
        rows=13 if s.low else 25
        def velvet(u,v):
            q=(u-.5)*(3.326-.711*v)
            fall=sin(pi*v)
            fold=(.084*sin(11*q-1.76*v)+.039*sin(21*q+.79*v))*(.4+.91*v)
            w=1.184+1.134*v+.428*fall+fold
            x=w*sin(q)-.473*v-.125*v*v
            y=7.74-5.355*v+v*(.197*cos(q*2.8)+.174*sin(q*5.811)-.172*sin(q)+.068*sin(14*q))
            z=-.526-.598*v-.316*v*v-(.476+.423*v+.197*fall+fold)*cos(q)
            return x,y,z
        hanging(s,velvet,rows,n,lambda i,j:tint('3f562a',.902+.149*sin(38.4*j/n-1.76*i/rows)))
        for u in (0,1):
            s.line([velvet(u,j/rows) for j in range(rows+1)],.037,'a37a39',7)
        for v,r,col in ((.925,.021,'ad8844'),(.973,.042,'b18c4b'),(1,.033,'26341a')):
            s.line([velvet(j/n,v) for j in range(n+1)],r,col,7)
        if not s.low:
            for j in range(48):
                u=(j+.5)/48
                s.panel([velvet(u+d,v) for d,v in [(-.009,.948),(0,.927),(.009,.948),(0,.971)]],'d2b069')
        return
    if key in ('knight','mamluk_knight','hetairoi'):return saddle_cloak(s,key)
    long=key in ('great_person','guru','inquisitor','apostle','visitor_general','visitor_scientist')
    if key=='praetorian_guard':hue='612767'
    top=7.694
    length=6.471 if long else 5.371 if key=='praetorian_guard' else 4.622
    rows=[0,.08,.39,.67,.846,.949,1]
    def cut(x,y,z,q,j):
        f=rows[j]
        w=1.125+(.873 if long else .674)*f
        x=w*cos(q)+(-.673 if key=='archer' else -.332)*f
        y=top-f*length+f*(.199*cos(5*q)+.316*x+f*.119*sin(x*5))
        z=-.519-(1.221 if long else 1.026)*f-.297*sin(q)+.255*x*x+.171*cos(7*x+f)+.064*sin(13*x+f)
        if key=='praetorian_guard':
            x+=1.132*f+.323*cos(q)*f
            z-=.276*f+.104*x*f+.307*f*f
            y-=.096*f+.242*f*x+.076*sin(q*4)*f
        if key=='visitor_scientist':
            z-=.473*f+.167*x*x+.261*f*f
            x-=.26*f
            y+=.331*f-.22*f*x+.141*f*sin(4*q)
        return x,y,z
    # Rings run upward to give the outer surface outward normals.
    rows.reverse()
    s.loft([(r,1,1) for r in rows],hue,52,warp=cut)
    if key=='visitor_scientist':
        for q in (0,pi):
            s.line([cut(0,0,0,q,j) for j in range(len(rows))],.041,'927540',7)
    if not s.low:
        for v in (0,.027):
            s.line([(x,y+v*length,z-.02) for x,y,z in [cut(0,0,0,pi*i/32,0) for i in range(33)]],
                   .026,tint(hue,1.267),7)

def trail_hat(s,key,c):
    """Pinched crown, bound brim and a folded hatband."""
    w,h=(1.196,.726) if key=='archaeologist' else (1.312,.824) if key=='naturalist' else (1.219,.777)
    if key=='ranger':w,h=1.411,.764
    hue='926334' if key=='archaeologist' else '745331' if key=='naturalist' else '896238' if key=='ranger' else c
    m=s.loft
    def sweep(x,y,z,q,j):
        tilt={'archaeologist':.121,'ranger':.041,'naturalist':.122,'journalist':.219}.get(key,0)
        up=.056*x*x+tilt*z+.026*sin(q*3.0)
        if key in ('archaeologist','naturalist'):
            up+=.051*sin(2*q)-.121*x-.047*abs(z)+.043*z*x*x
        if key=='journalist':
            # Rolled back on the crown to clear the viewfinder.
            up+=.045*x+.079*z-.058*x*x*sin(q)
            z*=1-.281*max(0,sin(q))**3
        if key=='ranger':up+=.066*abs(x)**3-.054*abs(z)+.024*sin(5*q)
        return x,y+up,z*1.018
    # A thin rolled brim is annular. Capping a warped outline with one
    # polygon creates a false plane across the curled-up sides.
    from regalia import hanging
    count=22 if s.low else 59
    def brim(u,v,face):
        q=tau*u
        r=.631+(w-.631)*v
        y=9.202+.033*face-.046*sin(pi*v)
        x,y,z=sweep(cos(q)*r,y,sin(q)*r*.987,q,0)
        return x,y,z
    for f in (-1,1):
        hanging(s,lambda u,v:brim(u,v,f),5 if s.low else 12,count,hue if f>0 else tint(hue,.863))
    hanging(s,lambda u,v:brim(u,1,2*v-1),2,count,tint(hue,.787))
    s.contour([(*brim(i/count,1,1),.026) for i in range(count+1)],tint(hue,1.128),7)
    def crease(x,y,z,q,j):
        t=max(0,(y-9.174)/h)
        if key in ('archaeologist','naturalist'):
            x*=1-.139*t**1.561
            y+=.047*z-.064*x*t+.056*sin(q*4+.469)*t*t
        if key=='journalist':
            x*=1-.086*t*t
            y+=.117*z+.059*x-.034*cos(3*q)*t
            z*=1-.144*max(0,z)
        if key=='ranger':
            x*=1-.155*t*t
            y+=.039*sin(4*q+.952)*t-.048*t**4*math.exp(-(x/.282)**2)
            z*=1-.131*t*t
        # Fade the angular variation as the rings close on the centre.
        # Otherwise a pinched crown can intersect its own triangulated top.
        x*=1-.112*t*max(0,z)
        y+=.046*x+(.119 if key in ('archaeologist','journalist') else -.023)*z
        y-=.093*t**4*math.exp(-(x/.227)**2)
        if j>=6:
            fade=(1,.854,.597,.217,0)[j-6]
            y=(9.067+h)* (1-fade)+y*fade
        return x,y,z
    m([(9.158,.791,.817),(9.247,.813,.837),(9.314,.803,.806),
       (9.164+.748*h,.726,.759,-.042),(9.157+h,.639,.719,-.052),
       (9.191+h,.574,.624,-.051),(9.147+h,.488,.542,-.041),
       (9.119+h,.396,.421,-.029),(9.113+h,.263,.29,-.018),
       (9.099+h,.143,.163,-.013),(9.079+h,.023,.032,-.009)],hue,48,.009,crease)
    for i in range(2):
        y=9.234+.127*i
        m([(y,.811,.834),(y+.142,.802-i*.017,.828-.021*i)],tint(hide,.845+i*.352),36,.012,crease)
    s.box((.761,9.391,.239),(.138,.245,.394),tint(leather,1.164),(0,.197,.182))
    if key=='ranger':
        for q in (.36,.676):
            a=V((.739*cos(q),9.661,.743*sin(q)))
            spindle(s,a-.147*V((cos(q),0,sin(q))),a,.078,brass,n=12)
            jewel(s,a,(cos(q),.169,sin(q)),.079,'452f1e','292015')

def marching_coat(s,key):
    """Follow the torso over the stand collar and the crossed buff straps."""
    from regalia import hanging
    from belongings import bag
    soldier=key=='rifleman'
    s.use('chest')
    linen='ebddbd'
    def skin(x,y):
        # Measurements of the jacket at the waist, chest, seam and stand.
        sections=[(4.91,.947,.698),(5.15,1.045,.768),(5.381,1.166,.884),
                  (5.639,1.174,.903),(5.949,1.198,.823),(6.23,1.22,.831),
                  (6.534,1.244,.906),(6.964,1.286,.949),(7.378,1.252,.799),
                  (7.651,1.197,.632),(7.847,.826,.564),(8.12,.696,.542)]
        for (a,w,d),(b,W,D) in zip(sections,sections[1:]):
            if y<=b:
                t=(y-a)/(b-a)
                width=w+t*(W-w)
                return (d+t*(D-d))*sqrt(max(.063,1-(x/width)**2))
        return .489
    if not soldier:
        s.loft([(7.416,.758,.716),(7.707,.69,.668),(7.921,.589,.562),(7.978,.476,.482)],
               '452d20',32,.023,warp=lambda x,y,z,q,j:(x,y-.249*z+.062*x,z))
        def linen_panel(u,v):
            x=(u-.5)*(.753-.676*v**1.619)
            y=7.827-.973*v
            return x,y,skin(x,y)+.022+.019*sin(pi*u)
        hanging(s,linen_panel,12,11,'3f2418')
        for f in (-1,1):
            def collar(u,v):
                # Turn down each half of the linen collar to a single point.
                x=f*(.026+.539*u+v*(.421+.053*u-.283*u*u))
                y=7.948-.096*u-v*(.742-.615*u)+.056*u*sin(pi*v)
                z=skin(x,y)+.052+.212*(1-u)**2*(1-v)+.043*sin(pi*u)+.063*v
                return x,y,z
            hanging(s,collar,6 if s.low else 17,6 if s.low else 15,
                    lambda i,j:tint(linen,1+.037*cos(.391*i+.824*j)))
            for u in (0,1):
                s.line([collar(u,i/13) for i in range(14)],.016,'bfad86',5)
            s.line([collar(i/13,1) for i in range(14)],.021,'f2e4cf',6)
        # Cinch the tabs with a narrow neckcloth that wraps round the back.
        s.loft([(7.787,.508,.613),(7.846,.538,.64),(7.919,.528,.641),(7.977,.48,.583)],
               'dbcca9',42,.013,warp=lambda x,y,z,q,j:(x,y-.055*z,z+.118))
        s.contour([(.031,7.806,.853,.085),(.033,7.611,.792,.072),(-.043,7.318,.879,.032),
                   (-.092,7.246,.903,.019)],'321e19')
        for i in range(3):
            x,y,z=linen_panel(.48,.427+.183*i)
            s.orb((x,y,z+.026),(.047,.043,.063),'bf9358',10)
    for f in ([-1,1] if soldier else [-1]):
        exposure=.089 if f==1 else .043
        tone='9d7751' if f==1 and soldier else '926949' if soldier else '9e5a30'
        def baldric(u,v):
            width=.286 if f==1 or not soldier else .246
            x=f*(.849-1.716*v+width*(u-.5))
            y=7.691-2.594*v-.161*(u-.5)
            return x,y,skin(x,y)+exposure+.017*sin(u*pi)+.038*sin(v*pi)**3+.042*sin(v*4.124)**2
        m=13 if s.low else 35
        hanging(s,baldric,m,6,lambda i,j:tint(tone,.94+.104*cos(j*1.067)))
        for u in (0,1):
            s.line([baldric(u,i/m) for i in range(m+1)],.027,'493121',6)
        if not s.low:
            for i in range(28):
                for u in [.114,.866]:
                    p=V(baldric(u,i/28));q=V(baldric(u,(i+.534)/28))
                    s.rod(p+V((0,0,.012)),q+V((0,0,.012)),.008,'cca679',n=5)
        x,y,z=baldric(.5,.347 if f>0 or not soldier else .748)
        shell(s,(x,y,z+.023),(.382,.312,.069),brass,(0,.167*f,-.583*f),.173)
        shell(s,(x,y,z+.067),(.264,.203,.047),hide,(0,.167*f,-.583*f),.176)
        rails=[]
        for i in range(5):
            x,y,z=baldric(i*.25,0)
            rails.append([V((x,y,z)),V((x,7.724,.186)),V((x,7.711,-.303)),V((x*.84,7.241,-.727))])
        hanging(s,lambda u,v:rails[round(u*4)][round(v*3)],3,4,tone)
    if soldier:
        for i in range(6):
            y=5.361+i*.395
            z=skin(0,y)
            s.rod((0,y,z-.168),(0,y,z+.019),.034,'816449',n=8)
            s.orb((0,y,z+.018),(.056,.051,.029),'c59950',10)
    s.use('pelvis')
    bag(s,(1.067,4.417,-.133),(.996,.861,.542),'71442b',1.618,False)
    s.use('chest')

def service_dress(s,key):
    """Match the ankle, suit and cuff silhouettes of the campaign sheets."""
    winter=key=='rifleman'
    recent=key=='specops'
    puttees=key=='infantry'
    pants=PANTS.get(key,'635a41')
    boot='38322b' if recent else '553825' if winter else '786347'
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('shin'+h)
        x=.536*f
        top=1.693 if puttees else 1.72 if winter else 1.17
        s.loft([(.25,.319,.37,-.031,x),(.433,.408,.407,-.025,x),(.637,.399,.413,-.013,x),
                (top-.16,.357,.368,-.053,x),(top,.361,.398,-.042,x)],boot,27,.042)
        if winter:
            s.loft([(.431,.369,.422,-.019,x),(.674,.417,.448,-.021,x),
                   (1.194,.396,.426,-.051,x),(1.628,.449,.473,-.029,x),
                   (1.769,.437,.509,-.019,x)],'674730',26,.013)
            for i in range(4):
                y=.516+.109*i
                s.loft([(y,.406,.443,-.021,x),(y+.046,.435,.477,-.013,x),
                       (y+.139,.417,.435,-.033,x)],tint('684731',.84+.089*i),24,.027,
                       warp=lambda x,y,z,q,j:(x,y+.126*z+.047*sin(3*q+.811*i),z))
        elif puttees:
            for i in range(8):
                y=.558+.142*i
                w=.394+.068*sin(pi*i/11)
                s.loft([(y,w,.481,-.025,x),(y+.053,w+.021,.499,-.034,x),(y+.181,w,.491,-.038,x)],
                       tint('918262',.844+.129*sin(3*i)),26,.011,
                       warp=lambda x,y,z,q,j:(x,y+.118*cos(q)*f+.066*z,z))
        else:
            for i in range(4):
                y=.479+.137*i
                for k in [-1,1]:
                    s.line([(x+k*.239,y,.336),(x,y+.069,.434),(x-k*.213,y+.148,.329)],.023,hide,6)
        def crinkle(x,y,z,q,i):
            return x,y+.129*z+.047*cos(q*3+i*.682),z
        s.loft([(top-.14,.397,.439,-.034,x),(top-.047,.507,.48,-.029,x),
                (top+.07,.496,.535,.001,x),(top+.22,.446,.491,.013,x),
                (top+.327,.504,.543,.01,x),(2.27,.471,.528,.051,x),
                (2.517,.404,.441,.069,x)],pants,29,.048,crinkle)
        if recent:
            for j in range(2):
                y=1.928+.225*j
                s.loft([(y,.492,.537,.037,x),(y+.119,.498,.535,.041,x)],'443b2e',24)
            shell(s,(x,2.221,.483),(.717,.903,.341),'3b352d',(-.113,0,0),.346,.849,.762)
            shell(s,(x,2.234,.611),(.638,.697,.141),'726549',(-.137,0,0),.327,.883,.751)
            for j in range(3):
                s.box((x,2.073+j*.154,.702),(.432,.047,.066),'524935',(-.156,0,0))
        s.use('thigh'+h)
        for j in range(0 if winter else 3):
            y=2.733+j*.206
            s.loft([(y-.065,.477,.506,.067,x),(y,.511,.563,.056,x),(y+.142,.466,.516,.039,x)],pants,26,.034,
                   warp=lambda x,y,z,q,k:(x,y+.207*z*cos(j*4)+.042*sin(3*q),z))
    fit_inseams(s)
    s.use('chest')
    if winter:
        s.loft([(7.602,.662,.541),(7.727,.536,.505),(7.926,.526,.487)],'263853',30,
               warp=lambda x,y,z,q,k:(x,y-.178*z+.063*sin(q*2),z))
    if recent:
        s.use('chest')
        for j in range(5):
            shell(s,(.012,6.278+.196*j,.989),(1.462,.129,.153),'4e4934',cut=.278)
        for i in [-1,1]:
            s.use('arm'+('R' if i>0 else 'L'))
            shell(s,(i*1.784,6.989,.023),(.462,.874,.923),'836e4f',(.067,.16*i,.178*i),.368)
            shell(s,(i*1.981,7.101,.109),(.174,.361,.596),'38322b',(.069,.171*i,.181*i),.124)

def stipple(s,start):
    """Keep pigment attached to the fatigues through every animation."""
    slots=list(s.bones)
    for i in range(start,len(s.xyz)):
        owner=slots[s.joints[i][0]]
        if owner.startswith(('held','hand','digit','foot','lid')):continue
        x,y,z=vec(s.xyz[i])
        if owner=='head' and (y<8.965 or z>.77):continue
        if owner.startswith('shin') and y<1.091:continue
        if s.surface[i]!=95 or s.metal[i]>90:continue
        r,g,b=s.colors[i]
        if r+g+b<4920:continue
        grey=.317*r+.542*g+.141*b
        s.colors[i]=tuple(min(65535,round(grey*v)) for v in (1.643,1.314,.866))
        s.surface[i]=70

def campaign_pack(s,key):
    """Different loads held in the same shoulder slings as the painted figures."""
    from regalia import hanging
    s.use('chest')
    trail=key=='ranger'
    modern=key=='specops'
    canvas='79522e' if trail else '665438' if modern else '76643d'
    edge='563524' if trail else '423b2b'
    strap='68452c' if trail else '574831' if modern else '8a7046'
    facing=tint(canvas,1.171)
    # The drawcord pulls the fabric in at the neck of the bag. Use a
    # continuous curve for the seam so it also survives lower tessellation.
    top=7.458 if trail else 7.962 if modern else 7.416
    height=2.835 if trail else 2.677 if modern else 2.28
    width=1.02 if trail else 1.075 if modern else .951
    depth=.834 if trail else .821 if modern else .692
    def bag(u,v):
        q=tau*u
        fall=sin(pi*v)**.58
        wrinkle=sin(4*q+6.43*v)*sin(11*v+q)
        w=.653+.367*fall+.033*wrinkle+.045*cos(8*q+v*3)
        d=.591+.432*fall-.028*wrinkle+.038*sin(7*q-v*7)
        x=width*w*signed(cos(q),.749)
        z=-1.131-depth*d*signed(sin(q),.721)-.347*sin(v*1.742)
        y=top-v*height+.072*cos(q*3+v*7.17)+.036*sin(q*9-v*.613)
        return x,y,z
    height_rows,n=(7,18) if s.low else (23,47)
    hanging(s,bag,height_rows,n,lambda i,j:tint(canvas,.848+.118*cos(13*j/n+i*.439)+.131*(1-i/height_rows)))
    for v in (0,1):
        def cap(u,t):
            x,y,z=bag(u,v)
            cz=-1.131-.347*sin(v*1.742)
            return x*(1-t),y+(.114-.228*v)*t,cz+(z-cz)*(1-t)
        hanging(s,cap,2,n,canvas)
    # A turned-over flap below the roll. It bends around the side seams.
    def flap(u,v):
        x=u*2-1
        return (width*x*(.756+.252*sin(pi*v*.873)),top-.035-v*(1.351-.211*x*x)+.049*sin(5*u),
                -1.165-.687*depth-(.351+.487*depth)*sin(v*1.318)+.487*x*x+.073*sin(14*u+v)*v)
    hanging(s,flap,7 if s.low else 19,10 if s.low else 28,facing)
    if not s.low:
        for v in (.964,1):
            s.line([flap(i/24,v) for i in range(25)],.018 if v<1 else .032,strap if v<1 else edge,7)
    for f in (-1,1):
        # Darted side pockets and a clasp that follows the fabric.
        x=width*f
        y=top-height*.674
        z=-1.618 if trail else -1.518
        shell(s,(x*.971,y,z),(.721,1.199 if trail else .948,.934),canvas,(.077,.153*f,.048*f),.413,1.091,.819)
        shell(s,(x,y+.249,z-.037),(.729,.434,.949),facing,(.116,.144*f,.047*f),.387,.921,.732)
        x+=.353*f
        s.contour([(x-.078*f,y+.468,z-.066,.077),(x,y+.344,z,.071),(x,y-.1,z,.084),
                   (x-.109*f,y-.383,z,.057)],edge,10)
        s.box((x,y+.034,z),(.096,.183,.205),'90633b')
        pin=[(f*.589,top-height+.064,-1.088),(f*.547,top-height+.124,-1.742),
             (f*.558,top-height+.46,-1.47-depth*.842),(f*.545,top-1.192,-1.524-depth*1.047),
             (f*.597,top-.599,-1.421-depth*.949),(f*.611,top-.032,-1.07-depth*.877),
             (f*.734,7.578,-.786),(f*.813,7.639,-.266)]
        def belt(u,v):
            i=min(6,int(v*7))
            x,y,z=V(pin[i]).lerp(V(pin[i+1]),v*7-i)
            return x+.168*(u-.5),y,z+.074*f*(u-.5)-.037*sin(pi*u)
        hanging(s,belt,14,3,strap)
        if not s.low:
            for u in (0,1):s.line([belt(u,i/14) for i in range(15)],.021,edge,6)
        x,y,z=belt(.5,.448)
        s.box((x,y,z),(.26,.253,.087),brass,(-.273,0,0))
        s.box((x,y,z-.049),(.152,.126,.065),edge,(-.273,0,0))
    if modern:
        # A high, asymmetric soft case breaks the square back silhouette.
        s.contour([(1.019,6.523,-1.369,.161),(1.146,7.506,-1.422,.158),
                   (1.329,8.696,-1.607,.126),(1.481,9.665,-1.693,.116)],'332d28',16)
        for i in range(6):
            y=7.469+i*.371
            spindle(s,(1.142+.057*i,y,-1.42-.051*i),(1.163+.057*i,y+.131,-1.445-.051*i),.171-.008*i,edge,n=14)
        return
    # Spiral exposed on each end, compressed where the leather straps bite.
    h=7.506 if trail else 7.387
    z=-1.521 if trail else -1.304
    r=.531 if trail else .349
    tone='97704b' if trail else '82714b'
    def blanket(q,v):
        along=2*v-1
        curl=.047*cos(q*6+along*2.53)-.091*math.exp(-((abs(along)-.523)/.066)**2)
        return (1.193*along,h+r*cos(q)*(1+curl)+.084*along*along,z+r*sin(q)*(1+curl))
    hanging(s,lambda u,v:blanket(tau*u,v),12 if s.low else 38,14 if s.low else 33,tone)
    for f in (-1,1):
        spindle(s,(f*1.109,h+.066,z),(f*1.196,h+.084,z),r*1.011,tint(tone,.884),n=28)
        if not s.low:
            path=[]
            for i in range(61):
                q=i*.254
                d=r*(.061+.925*i/60)
                path.append((1.202*f,h+.084+d*cos(q),z+d*sin(q),r*.089))
            s.contour(path,edge,7)
        spindle(s,(f*.499,h+.019,z),(f*.712,h+.023,z),r*1.042,strap,n=22)
        s.box((f*.612,h+.051,z-r),(.243,.179,.09),brass)

def traveller(s,key,c):
    """Draped trousers, worn seams and a rolled cloak behind the shoulders."""
    if key in ('machinegun','atcrew','modernat','assistant'):return
    sand=key=='archaeologist'
    pale=key in ('pikeandshot','ranger')
    pants=PANTS.get(key,tint(c,.886))
    if key in ('archer','skirmisher','ranger','infantry','specops'):
        for f,h in ((-1,'L'),(1,'R')):
            s.use('thigh'+h)
            w=.548 if key in ('skirmisher','archer','infantry') else .517
            def crumple(x,y,z,q,i):
                r=.042*sin(q*5.27+i*.818)+.032*cos(3*q-1.476*i)
                return x+r*cos(q),y+.13*z*cos(y*6.01+f)+.061*cos(3*q+.782*i),z+r*sin(q)
            x=.536*f
            s.loft([(2.263,.397,.439,.091,x),(2.402,.461,.476,.093,x),
                    (2.523,.508,.549,.112,x),(2.691,w,.576,.096,x),
                    (2.767,w*.917,.531,.048,x),(2.859,w,.566,.063,x),
                    (2.947,w*.89,.514,.023,x),(3.121,w,.567,.012,x),
                    (3.534,w,.549,-.027,.53*f),(4.062,.518,.549,.007,.484*f)],
                   pants,38,.014,crumple)
            if key not in ('archer','skirmisher'):continue
            s.use('shin'+h)
            boot='653e22' if key=='skirmisher' else '5e361f'
            s.loft([(1.694,.401,.438,-.027,x),(1.775,.512,.507,-.031,x),
                    (1.961,.539,.575,-.01,x),(2.104,.472,.541,.023,x),
                    (2.211,.539,.523,.066,x)],boot,28,.017,
                   warp=lambda u,y,z,q,i:(u,y+.106*z+.084*cos(q*2+i*.113),z))
            s.loft([(2.071,.419,.439,.047,x),(2.178,.471,.504,.046,x),
                    (2.302,.461,.53,.062,x),(2.499,.449,.439,.102,x)],pants,24,.029,crumple)
            for i in range(2):
                s.contour([(x+.446*cos(tau*n/23),.673+i*.226+.173*cos(tau*n/23)*(-1)**i,
                            -.019+.423*sin(tau*n/23),.041) for n in range(24)],tint(boot,1.366),7)
    if key in ('archaeologist','naturalist','ranger','machinegun','envoy','fieldmedic','atcrew','modernat','infantry','specops','rifleman'):
        for f,h in [(-1,'L'),(1,'R')]:
            x=f*.536
            s.use('thigh'+h)
            def crease(x,y,z,q,j):
                return x,y+.123*z*sin(3*y)+.043*cos(4*q+j*1.187),z
            s.loft([(2.344,.373,.41,.061,x),(2.496,.452,.471,.091,x),
                    (2.619,.495,.539,.064,x),(2.741,.502,.508,.051,x),
                    (2.866,.479,.496,.049,x),(3.004,.499,.553,.038,x),
                    (3.196,.491,.518,.038,x),(3.787,.551,.534,.044,.488*f),
                    (4.199,.476,.48,0,.498*f)],pants,28,.037,crease)
            if key in ('infantry','specops','rifleman'):continue
            s.use('shin'+h)
            if key in ('naturalist','fieldmedic'):
                cuff=.567 if key=='naturalist' else .921
                def rumple(x,y,z,q,j):
                    p=.754*j+2*q+f*.541
                    w=.039*sin(3*q-.531*j)+.031*sin(2.113*j+q*5)
                    return (x+w*cos(q),y+.113*z*sin(3*y)+.049*sin(p),z+w*sin(q))
                rows=[(cuff-.058,.356,.371,-.021,x),(cuff+.031,.432,.451,-.023,x),
                      (cuff+.094,.471,.456,.008,x),(cuff+.177,.453,.453,-.01,x),
                      (cuff+.241,.402,.425,-.034,x),(cuff+.342,.448,.457,-.027,x),
                      (1.47,.434,.449,-.041,x),(1.671,.437,.456,-.061,x),
                      (1.853,.449,.46,-.012,x),(1.932,.455,.472,.027,x),
                      (2.059,.418,.454,.029,x),(2.173,.453,.476,.063,x),
                      (2.374,.457,.481,.074,x),(2.548,.431,.431,.086,x),(2.644,.361,.36,.081,x)]
                s.loft(rows,pants,36,.014,rumple)
                if not s.low:
                    for q in (0,pi):
                        stitch=[rumple(u+w*cos(q),y,z+d*sin(q),q,j) for j,(y,w,d,z,u) in enumerate(rows)]
                        s.line(stitch,.021,tint(pants,1.249),6)
                if key=='fieldmedic':
                    for j in range(6):
                        y=.417+.084*j
                        s.loft([(y,.382,.411,.017,x),(y+.073,.416,.427,.014,x),(y+.119,.391,.411,.015,x)],
                               tint('665137',1+.089*sin(2.12*j)),26,.013,
                               lambda x,y,z,q,i:(x,y+.084*sin(q+.471*j),z))
                continue
            bottom=1.981 if sand or pale or key in ('envoy','infantry','fieldmedic','specops','atcrew','modernat') else .559
            s.loft([(bottom,.39,.419,0,x),(bottom+.121,.449,.477,0,x),
                    (bottom+.207,.446,.466,0,x),(bottom+.297,.423,.447,0,x),
                    (2.32,.477,.491,.052,x),(2.492,.416,.462,.056,x),(2.614,.396,.41,.058,x)],
                    pants,28,.046,crease)
            for i in range(3):
                y=bottom+.053+i*.115
                s.loft([(y-.04,.431,.449,.04,x),(y+.026,.474,.493,.04,x),
                        (y+.091,.446,.451,.04,x)],tint(pants,.943+.079*i),22,.029,crease)
    if key in ('fieldmedic','ranger','archaeologist','naturalist','envoy','archer','skirmisher'):
        fit_inseams(s)
    if key in ('archaeologist','surgeon','militaryengineer','fieldmedic'):
        s.use('chest')
        for f in (-1,1):
            for i in range(3):
                v=(f*.725,7.774-i*.147,.417+i*.12)
                q=(f*.571,7.398-i*.105,.773+i*.022)
                s.rod(v,q,.099,tint(c,.995+.122*i),.081,n=12)
        if key=='archaeologist':
            for f in (-1,1):
                s.panel([(f*.426,7.873,.41),(f*.081,7.576,.784),(f*.308,7.167,.919),(f*.573,7.564,.666)],bone)
            s.line([(0,7.54,.863),(0,7.21,.963),(0,6.871,.994)],.046,hide)
    if key=='rockband':
        s.use('chest')
        for f in [-1,1]:
            for i in range(3):
                y=5.327+i*.108
                s.line([(f*.092,y,.897),(f*.527,y+.083,.836),(f*.998,y-.058,.572)],.047,tint(c,1.216-.138*i))
    if key not in ('naturalist','archaeologist','ranger','militaryengineer'):return
    s.use('chest')
    if key=='ranger':return campaign_pack(s,key)
    hue='946d43' if sand or key=='naturalist' else '896541' if key=='militaryengineer' else '6d5636'
    if sand or key=='naturalist':
        hue='77502b' if sand else '80552b'
        # A filled canvas pack is rounded at the bottom, with the drawcord
        # and folded fabric compressed under a supple leather top panel.
        s.loft([(4.267,.487,.438,-1.348),(4.386,.849,.617,-1.467),
                (4.684,1.069,.817,-1.507),(5.069,1.128,.876,-1.548),
                (5.832,1.121,.884,-1.591),(6.628,1.016,.742,-1.492),
                (7.112,.977,.694,-1.384),(7.404,.803,.604,-1.226),
                (7.503,.561,.492,-1.059)],hue,34,.034,
               warp=lambda x,y,z,q,j:(x+.037*sin(q*11+j),y+.072*sin(q*5+j*.684),z+.047*cos(6*q+.47*j)))
        for f in (-1,1):
            s.line([(f*.591,7.664,-.643),(f*.811,7.485,-1.092),(f*.936,6.931,-1.627),
                    (f*1.103,6.194,-1.768),(f*1.137,5.484,-1.662),(f*.916,4.518,-1.607)],.036,hide)
            shell(s,(f*1.051,5.08,-1.74),(.563,1.053,.814),hue,(.215,.211*f,0),.453,.914,.57)
            shell(s,(f*1.087,5.341,-1.773),(.587,.422,.89),tint(hue,1.191),(.167,.21*f,0),.368)
            s.contour([(f*1.279,5.577,-1.846,.066),(f*1.391,5.312,-1.741,.079),
                       (f*1.353,4.922,-1.667,.063),(f*1.179,4.638,-1.579,.047)],hide)
            s.box((f*1.361,5.125,-1.781),(.083,.16,.192),brass)
            s.box((f*1.397,5.13,-1.79),(.041,.077,.084),hide)
    else:
        shell(s,(0,6.067,-1.454),(2.152,2.63,1.519),hue,(-.144,0,0),.519,.873,.702)
    shell(s,(0,6.437,-2.186),(2.059,1.398,.382),tint(hue,1.27),(-.331,0,0),.422,.876,.674)
    for f in (-1,1):
        shell(s,(f*1.03,5.965 if sand or key=='naturalist' else 5.777,-1.586),(.691,1.183,.893),tint(hue,1.13),(.083,.247*f,0),.294)
        shell(s,(f*1.059,6.016,-1.62),(.732,.451,.924),tint(hue,1.231),(.083,.247*f,0),.269)
        s.line([(f*.579,5.196,-1.643),(f*.583,5.579,-1.989),(f*.581,6.522,-2.43),
                (f*.654,7.287,-1.795),(f*.878,7.619,-.611),(f*.914,7.737,.287),(f*.946,7.182,.735)],.087,hide,8)
        s.box((f*.565,6.289,-2.397),(.273,.218,.098),brass)
        s.box((f*1.237,6.09,-1.233),(.058,.464,.141),leather)
    if sand or key=='naturalist':
        for f in (-1,1):
            s.line([(f*.941,7.219,.731),(f*1.002,6.815,.676),(f*.906,6.071,.749),
                    (f*.938,5.493,.471),(f*1.015,5.113,.016)],.063,'664328',8)
            s.box((f*.931,6.661,.728),(.188,.248,.044),brass,(0,.471*f,0))
            s.box((f*.946,6.661,.758),(.111,.156,.048),hide,(0,.471*f,0))
        if not sand:return
        for i in range(5):
            s.orb((-.062,5.814+.304*i,.886+.024*i),(.049,.051,.036),wood,8)
        return
    if key=='militaryengineer':
        for f in (-1,1):
            spindle(s,(f*.477,5.481,-1.45),(f*.593,7.676,-1.117),.554,'ceb797',.416)
            spindle(s,(f*.593,7.675,-1.117),(f*.612,7.814,-1.096),.438,bone,.324)
    spindle(s,(-1.174,7.106,-1.449),(1.174,7.106,-1.449),.368,'af8e68',.351,n=22)
    for f in (-1,1):
        spindle(s,(f*.668,7.106,-1.449),(f*.797,7.106,-1.449),.392,leather,.388,n=18)
        jewel(s,(f*1.112,7.106,-1.449),(f,0,0),.32,'a07c53',hide)

def robe_sleeve(s,h,f,ax):
    """One continuous gathered sleeve and a gravity-weighted fold below it."""
    key=s.key
    shade,thread,drop={
        'guru':('e7cda4','b8894f',1.555),'great_person':('e5cda6','9a754c',1.706),
        'apostle':('eddbb6','af8748',1.832),
        'inquisitor':('d0b785','90734c',1.378)
    }[key]
    s.joint('elbow'+h,'arm'+h,(ax,5.92,0))
    rows=[(5.022,.149,.161,.742,1.628),(5.103,.245,.235,.667,1.626),
          (5.137,.364,.343,.621,1.62),(5.235,.446,.399,.548,1.602),
          (5.352,.422,.416,.451,1.59),(5.481,.457,.449,.332,1.57),
          (5.593,.462,.491,.248,1.548),(5.747,.513,.523,.131,1.523),
          (5.899,.549,.548,.056,1.501),(6.046,.522,.543,-.011,1.486),
          (6.242,.556,.593,-.036,1.444),(6.479,.538,.566,-.024,1.424),
          (6.737,.576,.604,-.014,1.379),(6.961,.568,.599,-.016,1.345),
          (7.152,.53,.565,-.01,1.328),(7.357,.495,.537,.007,1.283),
          (7.567,.407,.457,.035,1.204),(7.691,.226,.318,.061,1.163),
          (7.769,.108,.157,.074,1.087)]
    def wrinkle(x,y,z,q,i):
        cuff=max(0,(1-i*.126))
        a=cos(9*q+.257*i)+.44*sin(5*q-.294*i)
        level=.034*a+.043*cos(i*2.29+q*2.53)+.023*cos(6*q+1.992*i)
        return (x+(x-f*rows[i][4])*level,
                y+.45*cuff*(z-rows[i][3])+.081*sin(4*q+.318*i)+.039*a,
                z+(z-rows[i][3])*level)
    start=len(s.xyz)
    s.loft([(y,w,d,z,x*f) for y,w,d,z,x in rows],shade,44,warp=wrinkle,
           blend=lambda j:max(0,min(1,(j-5)*.184)))
    step=(len(s.xyz)-start)//len(rows)
    for i in range(start,len(s.xyz)):
        j,k=divmod(i-start,step)
        q=k*tau/step
        if key in ('guru','apostle','great_person','inquisitor'):
            x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
            narrow=1-(.157 if key=='inquisitor' else .091)*sin(min(1,j/16)*pi)
            x=f*rows[j][4]+(x-f*rows[j][4])*narrow
            if key=='inquisitor' and f<0:
                # Ease the inner seam away from the book at the bend.
                x-=.129*max(0,cos(q))*sin(pi*min(1,j/15))
                if 1<=j<6:narrow*=1-.185*sin((j-1)*pi/5)
            z=rows[j][3]+(z-rows[j][3])*narrow
            s.xyz[i]=blender(s.origin+V((x,y,z))*s.size)
        if j>=13:
            weight=round((j-13)*41)
            s.joints[i]=(s.bones['arm'+h][2],s.bones['chest'][2],0,0)
            s.weights[i]=(255-weight,weight,0,0)
        lit=.94+.092*cos(9*q+.257*j)+.065*sin(6*q+.411*j)+.067*cos(4*q+1.31*j)
        pigment='582b1a' if j<2 else thread if j==2 else shade
        s.colors[i]=tuple(round(min(65535,value*lit*65535)) for value in rgb(pigment))
    # Narrow-hemmed, asymmetric opening. The centre of gravity stays outside
    # the hip even when the hand crosses the chest.
    x=1.542*f
    s.joint('sleeve'+h,'elbow'+h,(x,5.538,.36))
    if key=='inquisitor' and f<0:x-=.081
    def drape(v,q,edge=0):
        swell=sin(pi*v)**.657
        fold=.074*cos(8*q+v*.667)+.041*sin(5*q-v)
        a=.377+.178*swell-.212*v+edge+.526*fold
        b=.446+.236*swell-.213*v+edge+fold
        return x+.148*v*f+cos(q)*a,5.779-drop*v+.154*sin(q+.248)*v+.035*cos(4*q),.339+b*sin(q)-.314*v
    rows=[1,.978,.936,.864,.731,.582,.433,.294,.173,.095,.027,0]
    s.loft([(v,1,1) for v in rows],shade,39,warp=lambda x,y,z,q,k:drape(rows[k],q))
    for v,c in ((.958,thread),(.909,tint(shade,.778))):
        s.line([drape(v,tau*i/36,.021) for i in range(37)],.029 if v>.94 else .014,c,6)
    for n,c in enumerate([tint(shade,.661),thread,tint(shade,1.094)]):
        def rim(i):
            v=.233+.7*sin(pi*i)
            q=1.67*(2*i-1)+(0 if f>0 else pi)
            return drape(v,q,.004+n*.025)
        s.line([rim(i/28) for i in range(29)],.05-n*.014,c,8)

def monastic_robe(s):
    """Saffron wrap over the left shoulder with a narrower folded stole."""
    from regalia import hanging
    s.use('chest')
    for f in (-1,1):
        def collar(u,v):
            x=f*(.386+.371*u-.658*v+.077*sin(pi*v))
            y=7.992-1.785*v-.199*u+.023*sin(8*v)
            z=.408+.611*sin(min(1,1.516*v)*1.52)-.064*u+.057*sin(pi*u)+.041*f
            return x,y,z
        hanging(s,collar,21,10,lambda i,j:tint('eda045',.943+.128*cos(j*.941)))
        s.line([collar(.07,i/20) for i in range(21)],.018,'8a4422',7)
    def crossing(u,v):
        x=-.514-.491*u+1.682*v-.008*sin(5*u+18*v)
        y=7.862-.438*u-2.603*v+.15*v*u
        z=.538+.52*sin(min(v*2.277,1)*1.589)+.103*u-.324*x*x-.12*v**3+.036*cos(26*u-2.17*v)
        return x,y,z
    hanging(s,crossing,29,26,lambda i,j:tint('cf7527',1.013+.264*cos(26*j/26-2.17*i/29)))
    s.line([crossing(.048,i/28) for i in range(29)],.024,'a74e19')
    def collar_band(x,y,z,q,j):
        return x,y-.349*max(0,sin(q))**5+.022*cos(q*5),z+.078*max(0,sin(q))**4
    s.loft([(7.745,.821,.656),(7.864,.652,.564),(7.946,.523,.507),(7.99,.479,.468)],'e5a051',39,.011,collar_band)
    def shoulder(u,v):
        x=.812+.847*(u-.5)-1.742*v+.162*sin(pi*v)
        y=7.82-2.624*v-.352*(u-.5)+.119*sin(v*7.31+u)
        height=.567+.731*sin(min(1,1.872*v)*1.53)-.237*v**3
        fold=.047*cos(15.69*u-1.63*v)+.022*cos(29*u+2*v)
        return x,y,height*(1-.223*x*x)+fold
    hanging(s,shoulder,28,27,lambda i,j:tint('865636',.913+.141*cos(j*.581-i*.057)))
    for u in (.04,.88,.963):
        s.line([shoulder(u,i/32) for i in range(33)],.019,'bd7840' if u>.94 else '592e20',6)
    # The back follows the same shoulder over the clavicle.
    def back(u,v):
        x=.823+.737*(u-.5)-1.577*v
        y=7.876-2.831*v-.369*(u-.5)
        z=-.427-.554*sin(min(1,v*1.829)*1.532)+.175*v**3
        return x,y,z*(1-.211*x*x)+.048*cos(15.42*u-1.736*v)
    hanging(s,back,21,16,'743c27')
    hanging(s,lambda u,v:V(shoulder(u,0)).lerp(V(back(u,0)),v)+V((0,.116*sin(v*pi),0)),8,16,'915330')
    s.use('pelvis')
    # Gathering under the waist knot pulls the saffron folds diagonally from
    # the open knee. Leave the darker outer wrap with a stepped lower edge.
    def inner(u,v):
        a=-2.311+2.871*u-.279*v
        wave=.104*sin(13*a-3.81*v)+.067*cos(7*a+2.832*v)
        w=1.067+.607*v+v*wave
        y=5.064-(3.004+.234*sin(3*a)+.091*cos(a*11))*v+.058*cos(6*a+2*v)
        return w*sin(a),y,(.912+.247*v+wave)*cos(a)+.142*v
    hanging(s,inner,22,26 if s.low else 66,lambda i,j:tint('bb6d19',1.062+.203*sin((j/(26 if s.low else 66)*2.871-2.311)*13-.326*i)))
    for v in (.961,1):
        s.contour([(*inner(i/32,v),.017 if v<1 else .039) for i in range(33)],'db9733' if v<1 else '89451c',7)
    def apron(u,v):
        q=-.211+2.277*u+.307*v
        f=.086*cos(q*9+1.73*v)+.05*cos(q*18-v)+.031*sin(q*24-1.6*v)
        w=1.137+.544*v
        drop=3.129-u*.162+.156*sin(4*u*pi)
        return (w+f)*sin(q),5.062-v*drop+.143*sin(3*q)*v,(1.019+.427*v+f)*cos(q)+.087
    hanging(s,apron,24,32,lambda i,j:tint('6c3f24',1.142+.291*cos(j*.627+i*.086)))
    for u in (.025,.064,.988):
        s.line([apron(u,i/21) for i in range(22)],.019,'b57537' if u<.055 else '532b1a',7)
    s.line([apron(i/28,.956) for i in range(29)],.022,'a36934',7)
    for i in range(4):
        y=4.739+.119*i
        s.loft([(y,1.151,.997),(y+.067,1.207,1.06),(y+.182,1.128,1.041)],
               tint('553126',.974+.111*cos(i)),34,.018,
               warp=lambda x,y,z,q,j:(x,y+.046*x+.076*sin(q*3+i),z))
    for i in range(3):
        s.orb((.168+.121*i,4.889+.062*cos(i*4),1.092),(.194,.196,.176),tint('6a412b',.938+.119*i),15)
    for f in [-1,1]:
        def end(u,v):
            return (.338+(u-.5)*(.247-.074*v)+f*(.097+.373*v)+.167*sin(4.6*v),
                    4.949-(1.461+.337*f)*v-.131*(u-.5),1.171+.192*v+.054*cos(6*u+3.2*v))
        hanging(s,end,16,7,'4e2d23' if f<0 else '714329')
        s.line([end(.126,i/16) for i in range(17)],.016,'8d5a32')
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('arm'+h)
        x=1.443*f
        rows=[(5.74,.497,.539,.145,1.547*f),(5.79,.526,.541,.11,1.541*f),
              (5.862,.544,.565,.087,1.523*f),(6.02,.592,.566,.039,1.5*f),
              (6.123,.567,.531,.014,1.49*f),(6.271,.573,.552,0,1.477*f),
              (6.541,.543,.579,-.036,x),(6.853,.549,.562,-.031,1.421*f),
              (7.118,.561,.596,.013,1.367*f),(7.314,.556,.561,.019,1.263*f),
              (7.54,.447,.498,.054,1.178*f),(7.683,.316,.342,.067,1.152*f),
              (7.739,.207,.209,.04,.952*f)]
        def ripple(x,y,z,q,i):
            k=.036*cos(8*q+1.77*y)+.041*cos(5*q-1.91*y)+.033*cos(3*q+2.147*i)
            drape=max(0,1-i*.141)
            k+=.076*drape+.039*sin(q*2-.348*i)
            return (x+k*cos(q),y+.071*cos(q*2+i*.187)+.058*k+
                    (.214*max(0,z)-.124+.119*f*cos(q))*drape,z+k*sin(q))
        start=len(s.xyz)
        s.loft(rows,'c87720',39,warp=ripple,blend=lambda i:min(1,max(0,(i-8)*.232)))
        stride=(len(s.xyz)-start)//len(rows)
        for i in range(start,start+4*stride):
            j=(i-start)//stride
            s.joints[i]=(s.bones['elbow'+h][2],s.bones['arm'+h][2],0,0)
            w=(131,116,96,32)[j]
            s.weights[i]=(w,255-w,0,0)
            if j==1:s.colors[i]=tuple(round(x*65535) for x in rgb('e29a4e'))
        s.use('elbow'+h)
        for j in range(3):
            s.contour([(1.634*f,5.061+.073*j,.748-.067*j,.221+.009*j),
                       (1.632*f,5.122+.073*j,.687-.067*j,.232+.012*j)],
                      '9b5b2e' if j==1 else '4c3024',19)

def vestment(s,key,hue,trim):
    """Broad bell sleeves and double-sided, overlapping bands of silk."""
    from regalia import hanging
    main={'guru':'d36c18','great_person':'533248','apostle':'edcf92','warriormonk':'c17123',
          'inquisitor':'222b48'}[key]
    lining={'guru':'f4d8ac','great_person':'d8c09d','apostle':'f2debc','inquisitor':'dfcfb0','warriormonk':main}[key]
    if key=='warriormonk':
        monastic_robe(s)
        for side in ('L','R'):
            s.use('shin'+side)
            x=.536*(1 if side=='R' else -1)
            for i in range(9):
                y=.481+.196*i
                s.loft([(y,.368+.012*i,.38+.009*i,0,x),(y+.142,.383+.012*i,.41+.009*i,0,x),
                        (y+.219,.351+.012*i,.389+.009*i,0,x)],tint('d8c6aa',.852+.05*(i%3)),19,.023,
                       warp=lambda u,y,z,q,j:(u,y+.22*(u-x)+.04*sin(5*q),z))
        return
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('pelvis')
        if key!='guru' or f<0:
            def fold(u,v):
                start=.452 if key=='inquisitor' else .758 if key=='great_person' else .711
                q=(start-.077*v+u*(2.52-start)+.058*cos(v*6))*f
                end=(.793 if key=='inquisitor' else 1.448 if key=='great_person' else 1.947)
                w=1.092+.489*v+.052*cos(19*u+2*v)
                y=5.262+(end-5.262)*v+.343*v*sin(5*u)+.181*f*v
                return w*sin(q),y,(.866+.267*v+.077*cos(26*u+2.74*v))*cos(q)
            hanging(s,fold,12,18,lambda i,j:tint(main,.829+.207*cos(1.466*j+.271*i)))
            for u in (.012,.082):s.line([fold(u,i/16) for i in range(17)],.035,trim if u<.02 else tint(main,1.178),6)
            s.line([fold(i/24,.981) for i in range(25)],.046,tint(main,.722),6)
        s.use('chest')
        def edge(u,v):
            q=(.226+.616*u+.157*v)*f
            x=(1.546-.43*v)*sin(q)
            y=7.773-2.835*v-.141*abs(x)+.057*cos(3*u)
            z=(.826+.158*sin(pi*v)+.041*cos(14*u+.53*v))*cos(q)+.096
            if key in ('apostle','great_person','guru'):
                # Shoulder bands turn inwards to disappear into the yoke.
                y-=.268*(1-v)**4
                z-=.338*(1-v)**7
                z+=.129*sin(pi*v)
                if key=='great_person':
                    z-=.117
                    x+=.088*f
            return x,y,z
        hanging(s,edge,13,8,lambda i,j:tint(main,.89+.137*sin(2*j+.114*i)))
        for u in (.036,.182):s.line([edge(u,i/17) for i in range(18)],.034,trim if u<.05 else tint(main,.686))
    if key=='great_person':
        s.use('head')
        for f in (-1,1):
            s.contour([(f*.91,7.784,-.591,.236),(f*.847,8.273,-.112,.268),
                       (f*.781,8.836,.102,.204),(f*.691,9.395,.391,.154),
                       (f*.443,9.938,.474,.118),(0,10.115,.389,.109)],main,12)
            s.contour([(f*.937,7.912,-.121,.054),(f*.891,8.491,.136,.062),
                       (f*.731,9.239,.552,.049),(f*.482,9.859,.62,.052),
                       (0,10.163,.424,.046)],trim,9)
        s.use('chest')
        def crossing(u,v):
            a=(u-.5)*2.795
            x=1.176*sin(a)+.043*v
            z=(1.049+.231*sin(pi*u))*cos(a)+.022*sin(19*u+v)+.063*cos(12.619*v+1.294*u)
            y=7.006-.242*cos(3*a)+.261*sin(a)+.531*v+.039*sin(6*u+v)
            return x,y,z
        hanging(s,crossing,14,32,lambda i,j:tint(lining,.934+.117*cos(1.003*i)))
        for v in (0,.064,.746,.99):s.line([crossing(j/28,v) for j in range(29)],.032,tint(lining,.69+.254*v))
