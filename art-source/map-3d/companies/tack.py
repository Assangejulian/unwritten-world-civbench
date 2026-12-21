"""Leatherwork and regional coverings. The reins have movable control rings."""
from forge import *
from regalia import hanging

def strap(s,side,muzzle,finish):
    label='L' if side<0 else 'R'
    s.joint('bit'+label,'bridle',muzzle)
    end=V((-.41,8.794,1.687))
    last=0
    count=5 if s.low else 9
    fine=s.key in ('heavychariot','maryannu_chariot','scythed_chariot')
    w,h=(.033,.047) if fine else (.047,.069)
    for n in range(9):
        u=n/8
        p=V(muzzle).lerp(end,u)+V((side*.214*sin(pi*u),-.576*sin(pi*u),0))
        s.joint('rein'+label+str(n),'mount',p)
        base=len(s.xyz)
        for i in range(count):
            q=i*tau/count
            s.point(p+V((w*cos(q),h*sin(q),0)),finish,1+.197*cos(q))
        if n:
            for i in range(count):
                nxt=(i+1)%count
                s.faces.append((last+i,last+nxt,base+nxt,base+i))
        last=base

def reins(s,a,head,z,camel,team):
    r,o=s.rod,s.orb
    hue='a3251c' if s.key in ('han_cavalry','xuanjia_knight') else '3a261d'
    if s.key=='camelrider':hue='583328'
    if team:hue='794632' if s.key=='heavychariot' else '5f3520'
    for f in (-1,1):
        s.use('bridle')
        if not camel:
            bit=(.513*f,head-1.502,z+5.169)
            path=[(.451*f,head+.63,z+3.709),(.682*f,head+.196,z+3.968),(.73*f,head-.453,z+4.057),
                  (.566*f,head-1.113,z+4.731),bit]
            brow=[path[1],(.621*f,head+.163,z+4.436),(.368*f,head+.224,z+4.767),
                  (0,head+.283,z+4.844)]
            nose=[bit,(.467*f,head-1.177,z+5.181),(.266*f,head-1.119,z+5.447),(0,head-1.122,z+5.528)]
        else:
            bit=(.491*f,8.703,z+5.763)
            path=[(.358*f,9.418,z+4.301),(.516*f,9.172,z+4.516),(.631*f,8.868,z+4.813),
                  (.483*f,8.735,z+5.294),bit]
            brow=[path[1],(.579*f,9.293,z+4.803),(.36*f,9.443,z+4.937),(0,9.574,z+4.947)]
            nose=[bit,(.467*f,8.912,z+5.719),(.324*f,9.193,z+5.686),(0,9.394,z+5.69)]
        for ps in [path,brow,nose]:
            s.line(ps,.096 if not team else .087,hue,10)
            if not s.low:s.line([(x+.051*f,y+.052,v+.052) for x,y,v in ps],.026,brass,6)
        jewel(s,path[2],(f,0,.063),.184,brass,hide,7)
        jewel(s,nose[1],(f,.181,.128),.112,gold,hide)
        jewel(s,bit,(f,0,.208),.176,brass,ink)
        if s.key=='xuanjia_knight':
            # The red knots are tied to the cheek rings and follow the muzzle.
            p=V(bit)+V((f*.071,0,0))
            s.contour([(*p,.052),(*(p+V((f*.096,-.241,-.06))),.089),
                       (*(p+V((f*.113,-.388,-.133))),.154),
                       (*(p+V((f*.108,-.624,-.216))),.181)],'ad211d',12)
            o(p+V((f*.089,-.23,-.052)),(.104,.091,.111),brass,10)
        if camel:
            for i in range(3):
                p=V(nose[i] if i>0 else (.599*f,8.693,z+5.217))
                o(p,(.114,.097,.118),gold,11)
                s.contour([(*p,.063),(*(p+V((.065*f,-.205,.042))),.097),
                           (*(p+V((.039*f,-.46,-.123))),.16),(*(p+V((0,-.626,-.189))),.112)],
                          'a5271e' if i%2 else 'ac7b39',9)
        if not team or team==f:strap(s,f,bit,hue)
    s.use('bridle')

def processional(s,head,z,egypt):
    """Paired ceremonial headstall and beaded collar on the moving team."""
    s.use('bridle')
    c='2c5271' if egypt else '985034'
    def face(u,v):
        q=(u-.5)*1.372
        w=(.674-.293*v)+.069*sin(pi*3*v)
        return (w*sin(q),head+.416-1.513*v+.136*sin(q)**2,z+4.174+.928*v+(.699-.222*v)*cos(q))
    hanging(s,face,8,14,lambda i,j:tint('b8843a',.84+.216*cos(2.138*j-.146*i)))
    for u in (0,1):
        s.line([face(u,i/18) for i in range(19)],.032,gold,6)
    for v in [.107,.841]:
        s.line([face(i/14,v) for i in range(15)],.043,c,7)
    jewel(s,face(.5,.226),(0,.388,1),.153,brass,c,6)
    if egypt:
        for f in (-1,1):
            for j in range(3):
                base=V((.113*f,head+.642,z+3.839))
                axis=V((f*(.128+.224*j),1.276-.094*j,-.241-.377*j))
                def feather(u,v):
                    a=(u-.5)*(.123+.437*sin(pi*v*.8)+.126*v)
                    return base+axis*v+V((f*.512*a,.169*sin(pi*u)*v,a+.138*sin(pi*v)-.086*v*v))
                hanging(s,feather,8,6,lambda i,k:tint('bd3320' if j==0 else '316697',1.079+.217*sin(i+3*k)))
                s.line([feather(.5,i/11) for i in range(12)],.026,'c69e59',6)
            spindle(s,(f*.153,head+.586,z+3.929),(f*.272,head+.949,z+3.649),.144,brass,.263,n=12)
    s.use('mount')
    def collar(u,v):
        q=(u-.5)*3.227
        return ((1.339+.164*v)*sin(q),6.184-.714*cos(q)-.684*v+.063*sin(11*q),
                z+2.178+(1.901-.227*v)*cos(q))
    hanging(s,collar,5,31,lambda i,j:tint(c,.881+.198*cos(1.614*j+i*.311)))
    for v in (.079,.724,.986):
        s.line([collar(i/30,v) for i in range(31)],.056 if v==.079 else .039,brass,7)
    for j in range(11):
        q=(j+.5)/11
        d=(q-.5)*pi
        v=V((sin(d),-.181,cos(d)))
        p=V(collar(q,.967))
        spindle(s,p,p+V((.053*v.x,-.431+.111*sin(3.711*j),.052*v.z)),.063,
                '8a2619' if j%2==0 else 'c88d37',.118,n=8)
        jewel(s,collar(q,.439),v,.089,gold,hide,5)
    s.use('bridle')

def chamfron(s,key,head,z,hue,trim):
    """Hammered brow with eye cutouts and a central ridge over the nose."""
    polished=key=='knight'
    brasswork=key=='mandekalu_cavalry'
    dark=key=='xuanjia_knight'
    if polished:enamel('adb2bd','8c98a8','c4c3c5',metal=.951)
    def face(u,v):
        a=(u-.5)*2
        eye=math.exp(-((v-.379)/.157)**2)
        w=.653-.305*v-.265*eye+.109*math.exp(-((v-.595)/.134)**2)
        depth=.432-.067*v
        x=w*a
        y=head+.542-v*1.678-.163*a*a*(1-v)-.267*(1-abs(a))**2*v**4
        centre=4.727+.996*v-.243*math.exp(-v*v/.043)
        return x,y,z+centre-depth*(1-sqrt(max(.031,1-.934*a*a)))+.086*(1-abs(a))**3
    if polished or brasswork:
        hanging(s,face,9 if s.low else 24,11 if s.low else 22,
                'adb2bd' if polished else '283251')
        for u in (0.,1.):
            s.line([face(u,i/22) for i in range(23)],.051,trim,8)
        for v in (0.,1.):s.line([face(i/18,v) for i in range(19)],.048,trim,7)
        for d in (-1,1):
            s.line([face(.5+d*.021,i/17) for i in range(18)],.031,'c4c3c5' if polished else gold,7)
            if not s.low:
                for j in range(8):
                    s.orb(face(.5+.417*d,.096+.113*j),(.034,.037,.044),gold,8)
        if polished:
            jewel(s,face(.5,.146),(0,.471,1),.144,gold,silver,7)
        else:
            for i in range(4):
                def band(u,v):return V(face(u,.128+.238*i+.066*v))+V((0,.011,.039))
                hanging(s,band,3,16,'bd9042')
                jewel(s,band(.5,.479),(0,.53,1),.133,gold,brass)
    else:
        for f in (-1,1):
            # The uncovered eye sits between the brow and cheek bands.
            path=[(f*.613,head+.593,z+3.93),(f*.716,head+.214,z+4.179),
                  (f*.592,head+.215,z+4.537),(f*.296,head+.281,z+4.786),(0,head+.334,z+4.876)]
            s.line(path,.091,'8f1d18' if dark else '5f422f',9)
            s.line([(.603*f,head+.49,z+3.856),(.761*f,head-.416,z+4.031),
                    (.579*f,head-1.146,z+4.744)],.061,'88251d' if dark else brass,7)
            if dark:
                for i in range(4):
                    p=V((f*.573,head-.832-i*.213,z+4.498+i*.197))
                    jewel(s,p,(f,.181,.189),.105,gold,'76251b')
            else:
                p=V((f*.441,head-1.59,z+5.19))
                spindle(s,p,p+V((.108*f,-.249,.064)),.048,brass)
                s.contour([(*(p+V((f*.103,y,a))),r) for y,a,r in
                           ((-.179,.062,.094),(-.267,.059,.087),(-.346,.043,.114),
                            (-.539,.011,.141),(-.774,-.072,.134),(-.819,-.124,.058))],'225538',13)
        jewel(s,(0,head+.312,z+4.887),(0,.427,1),.137,gold,'962620' if dark else '214931')

def crinet(s,key,h,z,hue,trim):
    """Articulated crest wrapping the neck, with a short raised edge per row."""
    polished=key=='knight'
    bright=key=='mandekalu_cavalry'
    rows=5 if polished else 10
    width=1.651 if polished else 2.665 if bright else 3.036
    for i in range(rows):
        def piece(u,v):
            t=(i+1.162*v)/rows
            q=(u-.5)*width*2
            turn=cos(q)
            crest=.054*sin(pi*v)+.033*v
            w=.568+.591*t+crest
            d=.787+.879*t+crest
            k=z+3.609-1.238*t
            x=w*sin(q)
            y=h+.423-2.629*t+.39*turn-.08*sin(q)**2
            if polished:y+=.071*(1-abs(turn))*sin(6*q+t)
            return x,y,k-d*turn
        if polished:
            coat='adb2bd' if i%2 else '8c98a8'
        elif bright:coat='24365a' if i%2 else '2a3650'
        else:coat=hue
        n=13 if s.low else 35
        hanging(s,piece,3 if s.low else 6,n,coat)
        for v in (.837,.97):
            edge=trim if i==rows-1 or i==0 or bright else '555961' if polished else '241d20'
            s.line([piece(j/n,v) for j in range(n+1)],.028 if v<.9 else .037,
                   'c4c3c5' if polished and v<.9 else edge,6)
        for u in [0.,1.]:
            s.line([piece(u,j/5) for j in range(6)],.052,trim,7)
            p=V(piece(u,.669))
            if polished or bright:
                jewel(s,p,(1 if u else -1,.074,-.157),.083,brass,gold,5)
        if not s.low:
            for j in range(1,22 if not polished else 8):
                u=j/(22 if not polished else 8)
                if not polished:
                    s.line([piece(u,v) for v in (.107,.478,.829)],.014,'57483e' if not bright else brass,5)
                x,y,d=piece(u,.673)
                s.orb((1.026*x,y,d),(.04,.042,.042),brass if polished or bright else 'a48d5c',7)

def armour(s,a,head,z,camel):
    key=s.key; r,l,o=s.rod,s.loft,s.orb
    special=key in ('knight','mamluk_knight','han_cavalry','xuanjia_knight','mandekalu_cavalry')
    if key=='heavychariot':
        # The fringed collar is visible even with the horses seen head-on.
        s.use('mount')
        def breast(u,v):
            q=3.152*(u-.5)
            return ((1.346+.181*v)*sin(q),6.292-.953*cos(q)-1.286*v+.052*sin(q*18),
                     z+2.077+(1.942-.177*v)*cos(q))
        hanging(s,breast,7,44,lambda i,j:tint('966038',.952+.186*cos(j*3.119)))
        for v in [.061,.211,.933]:
            s.line([breast(j/35,v) for j in range(36)],.053,'60361c' if v==.061 else brass,7)
        n=21 if s.low else 39
        for j in range(n):
            def pleat(u,v):
                t=(j+.058+.861*u)/n
                q=3.152*(t-.5)
                p=V(breast(t,.261+.765*v))
                return p+V((sin(q),-.253,cos(q)))*(.043+.089*sin(pi*u))
            hanging(s,pleat,3,4,tint('d59851',.984+.137*cos(2.167*j)))
            s.line([pleat(.451,.131),pleat(.481,.877)],.023,gold,5)
        s.use('bridle')
        return
    if key in ('maryannu_chariot','scythed_chariot'):
        processional(s,head,z,key=='maryannu_chariot')
        return
    if not special:return
    polished=key=='knight';golden=key=='mandekalu_cavalry'
    hue=steel if polished else '957a3d' if golden else '242128' if key=='xuanjia_knight' else '68615a'
    trim='d8ad57' if golden else '833021' if key=='xuanjia_knight' else brass
    enamel('957a3d','242128','68615a',metal=.834)
    if key=='knight':enamel('9cabbc',metal=.886)
    if key=='mamluk_knight':enamel('ada38f','6d5f4c',metal=.765)
    if key!='han_cavalry':chamfron(s,key,head,z,hue,trim)
    if key=='han_cavalry':
        s.use('mount')
        for i in range(5):
            ratio=i/4
            def panel(u,v):
                q=3.215*(u-.5)
                radius=1.441+.137*ratio+.071*v
                y=6.212-.487*cos(q)-1.666*ratio-v*.424-.193*v*cos(q)
                z0=2.174+(1.725-.218*ratio-.036*v)*cos(q)
                return radius*sin(q),y,z+z0
            color=['a42319','514036','a11b14','66442b','9a211a'][i]
            hanging(s,panel,2,32,lambda r,k:tint(color,1.14+.136*cos(2.61*k)))
            s.line([panel(j/32,.906) for j in range(33)],.056,brass,8)
            for j in range(19):
                P=V(panel((j+.5)/19,.52))
                out=V((P.x,0,P.z-z-2.161)).normalized()
                if not s.low:
                    spindle(s,P+out*.023,P+out*.077,.074,brass,.069,n=8)
                if i==4:
                    p=V(panel((j+.5)/19,.92))
                    spindle(s,p,p+V((.074*out.x,-.32-.136*cos(j*.713),.016)),.079,'971916',.123,n=8)
        for f in (-1,1):
            for i in range(3):
                q=.747+.331*i
                p=V((f*1.481*sin(q),5.966-.424*cos(q),z+2.219+1.93*cos(q)))
                normal=V((f*sin(q),.144,cos(q)))
                s.rod(p-.257*normal,p+.016*normal,.174 if not i else .11,hide,n=10)
                jewel(s,p,normal,.173 if i else .293,gold,'8f1a1c',6)
        return
    crinet(s,key,head,z,hue,trim)
    s.use('mount')
    def breast(u,v):
        q=(u-.5)*3.292
        x=(1.494+.137*v)*sin(q)
        y=6.489-.517*cos(q)-v*(1.142+.461*cos(q) if polished else 1.582+.562*cos(q))+.064*sin(13*q)*v
        depth=2.021+1.958*cos(q)-.366*v
        return x,y,z+depth
    chest=len(s.xyz)
    hanging(s,breast,10,30,lambda i,j:tint('adb2bd' if polished else '263049' if golden else hue,
        (.996+.067*cos(i*1.531))*(.945+.049*sin(j*2.719))))
    s.metal[chest:]=[221]*(len(s.xyz)-chest)
    s.surface[chest:]=[245]*(len(s.xyz)-chest)
    if polished:
        for j in [.116,.856]:
            s.line([breast(i/36,j) for i in range(37)],.036,brass,8)
        for f in [-1,1]:
            u=.5+.281*f
            x,y,v=breast(u,.446)
            jewel(s,(x*1.034,y,v+.042),(f,.131,.752),.285,gold,brass,7)
            for i in range(9):
                x,y,v=breast(.5+f*(i+.5)/18,.14)
                s.orb((x*1.027,y,v+.053),(.055,)*3,gold,8)
    if golden or key=='xuanjia_knight':
        dark=key=='xuanjia_knight'
        for i in range(2):
            def band(u,v):
                t=.174+i*.635
                p=V(breast(u,t+v*.107))
                a=(u-.5)*3.292
                return p+V((.067*sin(a),0,.069*cos(a)))
            hanging(s,band,4,38,'90231b' if dark else '323d62')
            for v in [0,1]:
                s.line([band(j/29,v) for j in range(30)],.03,brass if dark else gold,7)
            for j in range(15):
                a=(j-7)*.207
                normal=V((sin(a),.12,cos(a)))
                p=band((j+.51)/15,.514)
                jewel(s,p,normal,.089 if j%3 else .14,brass,gold,6)
                if i:
                    p=V(breast((j+.52)/15,1))
                    s.contour([(*p,.055),(*(p+normal*.057+V((0,-.179,0))),.097),
                               (*(p+normal*.079+V((0,-.496 if dark else -.399,0))),.158 if dark else .113)],
                              'a51e1b' if dark else 'be8536',9)
    for j in [0,.941,1]:
        s.line([breast(i/32,j) for i in range(33)],.076 if j==1 else .044,trim,8)
    for f in [-1,1]:
        jewel(s,(f*1.321,5.415,z+2.939),(f,0,.587),.274,trim,hue,9)
    if key=='mamluk_knight':
        for i in range(10):
            def scale(u,v):
                n=(i+v*.97)/10
                q=V(breast(u,n))
                a=(u-.5)*3.292
                q.y+=.057*cos(a*21+pi*(i%2))
                return tuple(q+V((.057*sin(a),0,.062*cos(a))))
            hanging(s,scale,3,24 if s.low else 92,lambda a,j:'ada38f' if (j+2*i)%4 else '6d5f4c')
            s.line([scale(n/64,.953) for n in range(65)],.027,'403c32',6)
        for f in (-1,1):
            x,y,t=breast(.5+.273*f,.268)
            jewel(s,(x*1.078,y,t+.091),(f,.138,.762),.33,gold,brass)
        for j in range(17):
            p=V(breast((j+.5)/17,.997))
            spindle(s,p,p+V((.067*p.x,-.231-.059*cos(j*1.921),.037)),.054,'b18a49',.103,n=7)
    if not s.low and not polished:
        for i in range(1,7):
            for j in range(2,31):
                x,y,v=breast((j+.5*(i%2))/32,i/7)
                o((x*1.036,y,v+.056),(.048,.052,.041),trim,7)

def campaign(s,key,z):
    """Rolled blankets and the leather keepers behind the saddle."""
    if key not in ('cavalry','cossack','courser','keshig','cuirassier'):return
    hue={'cavalry':'33363b','cossack':'5b4336','courser':'624534','keshig':'795538','cuirassier':'1c324f'}[key]
    c=V((0,7.249,z-2.104))
    w=1.263 if key=='cossack' else 1.166
    length=.417 if key=='cossack' else .356 if key=='cavalry' else .288
    def loop(q,u,v=1):
        h=length*(1.0+.082*cos(3*q+.59*u))*v
        return c+V((u*w,h*sin(q)-.208*u*u,h*cos(q)+.148*u*u))
    def roll(u,v):return loop(tau*u,2*v-1)
    hanging(s,roll,11,21,lambda i,j:tint(hue,.937+.203*cos(3.498*j-.187*i)))
    for f in (-1,1):
        for v in (.297,.807):
            def strap(u,p):
                return loop(u*tau,f*(v+.121*(p-.5)),1.057)
            hanging(s,strap,2,17,hide)
            jewel(s,strap(.237,.488),(0,1,.29),.081,brass,hide,5)
        spindle(s,loop(0,f*.881,0),loop(0,f*.987,0),length*.971,hue,n=22)
        path=[loop(n*.427,f*1.009,.879-.0213*n) for n in range(39)]
        s.line(path,.032,tint(hue,1.681),6)
        for j in range(3 if key=='cuirassier' else 1):
            # Soft hanging corners on the back of the blanket.
            t=f*(1.812+j*.064)
            d=z-2.051+.097*j
            def lap(u,v):
                x=t+f*(-.24*(1-v)**4+.074*v+.047*sin(9*u+j))
                return x,6.386-.267*j-(1.621-.113*j)*v-.186*u+.079*cos(u*11),d+(1.913-j*.294)*(u-.314)-.291*v
            hanging(s,lap,9,16,lambda i,k:tint(hue if key not in ('cuirassier','cavalry') else
                ('243e61' if key=='cuirassier' else '9d7645'),.882+.133*cos(.467*i+2.017*k)))
            for v in (.934,.987):
                s.line([lap(i/19,v) for i in range(20)],.038,brass if key!='cavalry' else hide,6)
            if key=='cuirassier':
                s.line([lap(.028,i/12) for i in range(13)],.036,brass)
                if j==2:
                    jewel(s,lap(.268,.733),(f,0,-.181),.136,gold,'b98646',5)
    s.use('mount')

def saddle(s,a,z,camel,team):
    s.use('mount')
    key=s.key
    c,t=a['main'],a['trim']
    if key=='heavychariot':
        for f in [-1,1]:
            for j in [-1,1]:
                s.line([(0,6.734,z+j*.655),(f*1.016,6.466,z+j*.715),
                        (f*1.327,5.917,z+j*.757),(f*1.382,5.018,z+j*.799),
                        (f*.946,4.033,z+j*.818),(0,3.815,z+j*.853)],.111,leather,9)
            jewel(s,(1.395*f,5.212,z+.781),(f,0,0),.232,brass,'6d3926',8)
        return
    if not team:
        campaign(s,key,z)
        s.orb((0,6.658+.271*camel,z),(1.468,.511,1.838),hide,24)
        for f in [-1,1]:
            p=V((0,6.812+.333*camel,z+f*1.178))
            spindle(s,p+V((-1.112,0,0)),p+V((1.112,0,0)),.261,leather,n=16)
    hue={'cuirassier':'1b2c45','courser':'285562','cavalry':'9a7043','camelrider':'352448',
        'mandekalu_cavalry':'332548','xuanjia_knight':'202025','keshig':'63452f',
        'han_cavalry':'55201d','mamluk_knight':'194331','hetairoi':'9c2b21',
        'knight':'263752','cossack':'42312b','maryannu_chariot':'873321','scythed_chariot':'374457'}.get(key,c)
    barding=bool(team)
    long=key in ('mandekalu_cavalry','han_cavalry','xuanjia_knight','camelrider','knight','mamluk_knight') or barding
    if key in ('hetairoi','cossack','cavalry'):long=False
    width=5.304 if long else 3.738 if key in ('courser','cuirassier','cavalry') else 2.917
    length={'knight':3.224,'han_cavalry':2.518,'camelrider':2.892,'mandekalu_cavalry':2.665}.get(key,3.091) if long else 2.831 if key in ('cuirassier','courser') else 1.849
    if barding:
        length=2.156 if key=='maryannu_chariot' else 2.409
        width=4.692
    if key=='mamluk_knight':width=4.307;length=2.698
    if key=='keshig':width=3.671;length=2.088
    if key=='cavalry':width=3.516;length=1.61
    if key=='hetairoi':width=2.519;length=1.479
    if key=='cuirassier':length=2.273
    mantle=key in ('mandekalu_cavalry','xuanjia_knight','camelrider','mamluk_knight','han_cavalry')
    for f in [-1,1]:
        def fall(u,v):
            turn=cos(u*tau)
            lane=width*(u-.5)-.448-.323*v
            # Ease over the high back and clear the moving hip without
            # widening the cut at the knee under the rider's boot.
            over=max(0,min(1,(-lane-.422)/1.075))
            rear=over*over*(3-2*over)
            upper=max(0,1-v*4.682)**2
            back=math.exp(-((lane+2.233)/1.084)**4)
            fullness=math.exp(-((v-.544)/.409)**2)
            w=1.399+(.161+.232*rear)*fullness+.044*cos(u*31+v)+.051*v
            w-=.236*(1-v)**3+.216*upper
            w+=.082*rear*(1-upper)
            if not barding:
                # Pull the pad under the boot. The hem still flares over the rump.
                boot=math.exp(-((lane-.658)/.89)**4)
                w-=(.162 if key=='mamluk_knight' else .091)*boot*v
            if barding:w=min(1.69,w-.192*rear)
            height=6.753+.213*camel+.129*turn-.187*sin(pi*u)
            y=height-length*v+.068*cos(22*u+v)*v
            y+=upper*(.108+.162*back-.211*max(0,(abs(u-.5)*2)**3))
            return f*w,y,z+lane
        def beneath(u,v):
            p=V(fall(u,0))
            x=p.x*(1-v)
            back=math.exp(-((p.z-z+2.213)/1.047)**2)
            front=math.exp(-((p.z-z-2.004)/.812)**2)
            ridge=6.823+.443*back+.733*front+.246*camel
            alpha=1-(1-v)**1.854
            y=p.y+(max(p.y+.102,ridge)-p.y)*alpha+.033*sin(pi*v)
            return x,y,p.z
        hanging(s,beneath,5,18 if s.low else 38,lambda i,j:tint(hue,.887+.098*cos(j*3.431+i*.136)))
        hanging(s,fall,6 if s.low else 14,12 if s.low else 36,
                lambda i,j:tint(hue,.88+.191*cos(j*2.79+i*.109)))
        if key in ('cavalry','cuirassier','courser','cossack','hetairoi','camelrider'):
            # Follow the cut of the saddlecloth with a turned braid and
            # a stitched corner. The cavalry's pale piping frames a dun pad.
            thread={'cavalry':'eed9ac','cuirassier':'c49d54','courser':'8b7758',
                    'cossack':'905132','hetairoi':'b56a30','camelrider':'e2b45c'}[key]
            def braid(u,v):return V(fall(u,v))+V((.048*f,0,0))
            for u in (.061,.938):
                s.line([braid(u,j/14) for j in range(15)],.041,thread,7)
            s.line([braid(i/24,.862) for i in range(25)],.052,thread,7)
            if key=='camelrider':
                for i in range(6):
                    u=.132+.147*i
                    s.line([braid(u+du,.598+dv) for du,dv in
                            [(0,-.143),(.068,0),(0,.143),(-.068,0),(0,-.143)]],.034,thread,7)
                    s.orb(braid(u,.598),(.066,.075,.075),gold,8)
            elif key!='cavalry':
                p=braid(.164,.691)
                jewel(s,p,(f,.104,0),.154,brass,thread,5)
        if key=='xuanjia_knight':
            # Continue the overlapping black rows between chest and croup.
            def lamina(u,v):
                x,y,d=fall(.278+.722*u,v)
                return x+f*(.067+.044*sin(pi*v)),y,d
            for row in range(6):
                def course(u,v):return lamina(u,(row+.997*v)/6)
                hanging(s,course,3,18,lambda i,j:tint('302f31',.933+.196*cos(3.096*j+row)))
                s.line([course(i/18,.946) for i in range(19)],.035,'972119' if row==5 else '51423a',7)
                if not s.low:
                    for j in range(12):
                        s.orb(course((j+.5)/12,.601),(.041,.046,.046),brass if row%3==0 else iron,6)
            for j in range(14):
                p=V(lamina((j+.5)/14,.997))
                s.contour([(*p,.064),(*(p+V((.036*f,-.146,0))),.096),
                           (*(p+V((.079*f,-.424,-.052))),.132)],'a5231b',8)
        if key in ('keshig','mamluk_knight'):
            # Leave the centre clear under the leg, with woven corners behind it.
            def piping(u,v):
                return V(fall(u,v))+V((.069*f,0,0))
            for v in (.658,.774):
                s.line([piping(j/28,v) for j in range(29)],.035,'d5b074' if key=='mamluk_knight' else 'b89466',7)
            for j in range(4):
                u=.079+.096*j
                outline=[piping(u+x,.431+y) for x,y in ((0,.151),(.048,0),(0,-.151),(-.048,0),(0,.151))]
                s.line(outline,.033,brass,7)
                s.orb(piping(u,.431),(.061,.074,.074),gold,7)
        if not team and key in ('knight','mamluk_knight','camelrider'):
            for v in (.187,.736):
                s.line([fall(i/24,v) for i in range(25)],.039,brass,7)
            for j in range(11):
                u=(j+.5)/11
                p=V(fall(u,.81))+V((.074*f,0,0))
                jewel(s,p,(f,0,.061),.098 if j%3 else .15,brass,gold,4)
                if j in (1,2) and key!='knight':
                    q=V(fall(u,1))
                    spindle(s,q,q+V((.032*f,-.463,.016)),.089,'912713',.153,n=9)
        for h in [1,.873 if mantle or barding else .94]:
            s.line([fall(i/26,h) for i in range(27)],.05,brass if h==1 else t,7)
        for h in [0,1]:
            s.line([fall(h,i/12) for i in range(13)],.064,t,7)
        if barding:
            from inlay import weave
            egypt=key=='maryannu_chariot'
            def field(u,v,p):
                x,y,d=fall(.053+.894*u,.074+.853*v)
                return x+f*(.067+.047*p),y,d
            weave(s,'nile' if egypt else 'lapis',field,'385580','d29c5a',48,29,f==1,f==1)
            for h in [.079,.694,.913]:
                s.line([field(i/26,h,1) for i in range(27)],.048,'b45339' if h==.913 else 'c18f52',7)
            if egypt:
                for j in range(9):
                    for width,b in [(.066,'a73423'),(.028,'d99943')]:
                        s.line([field((j+.52)/9,v,1) for v in [.172,.441,.593]],width,b,7)
            else:
                for j in range(14):
                    x,y,d=field((j+.5)/14,.507,1)
                    jewel(s,(x,y,d),(f,0,0),.106,'778291','43485a',4)
        if mantle or barding:
            for j in range(17 if not s.low else 9):
                n=17 if not s.low else 9
                u=(j+.5)/n
                v=.931
                s.panel([V(fall(u+du/n,v+dv))+V((.061*f,0,0))
                         for du,dv in [(-.431,0),(0,.059),(.431,0),(0,-.058)]],t)
                x,y,d=fall(u,1)
                if key not in ('xuanjia_knight','han_cavalry','mamluk_knight'):
                    spindle(s,(x,y+.013,d),(x,y-.371-.121*sin(3*j),d-.083),.059,t,.103,1,8)
            for u in ([] if key=='mamluk_knight' else [.16,.83]):
                x,y,d=fall(u,.473)
                jewel(s,(x+.087*f,y,d),(f,0,0),.147 if barding else .363,brass,c,10)
        if key=='mandekalu_cavalry':
            palette=['20245c','353350','283c6b']
            for i,(h1,h2) in enumerate([(.038,.152),(.184,.727),(.789,.946)]):
                def band(u,v):return V(fall(u,h1+(h2-h1)*v))+V((.082*f,0,0))
                hanging(s,band,4,24,lambda m,n:tint(palette[i],.923+.187*sin(n*1.287+m*.56)))
                for v in [0,1]:s.line([band(j/30,v) for j in range(31)],.044,t,7)
                if i==1:
                    for j in range(9):
                        u=(j+.5)/9
                        points=[V(band(u+dx,.5+dy))+V((.058*f,0,0)) for dx,dy in
                                [(0,.341),(.048,0),(0,-.341),(-.048,0),(0,.341)]]
                        s.line(points,.032,gold,6)
                        p=band(u,.5)
                        o=V((f,0,0))
                        spindle(s,p+.031*o,p+.074*o,.063,gold,n=9)
        if key in ('han_cavalry','xuanjia_knight'):
            han=key=='han_cavalry'
            def crupper(u,t):
                q=.185+u*1.689
                lift=.112*sin(3*q)+.056*cos(q*13)
                w=1.693+.277*sin(pi*t*.824)+.133*t
                return (f*w*sin(q),6.548-t*(2.428+.414*sin(q))+lift+.04*cos(q*16),
                        z-2.123-(1.942+.103*t)*cos(q))
            def joining(u,v):
                p=V(crupper(u,0))
                p.x*=1-v
                p.y+=(7.376-p.y)*(1-(1-v)**1.934)+.059*sin(pi*v)
                p.z+=v*cos(.185+u*1.689)*1.339
                return p
            hanging(s,joining,5,18,'482e25' if han else '2a2427')
            for row in range(6):
                def strip(u,v,layer=row):return crupper(u,(layer+v)/6)
                apron='3e3732' if han else '282427'
                hanging(s,strip,2 if s.low else 4,9 if s.low else 21,lambda m,n:tint(apron,.956+.144*sin(n*3.066)))
                s.line([strip(n/27,.914) for n in range(28)],.046 if han else .027,
                       'a82119' if han or row==5 else '31241e',7)
                if not s.low:
                    for n in range(13):
                        u=(n+.5)/13
                        s.line([strip(u,v) for v in (.084,.843)],.018,'291b17',6)
                        s.orb(strip(u,.62),(.043,.041,.046),brass if han or n%2 else iron,7)
            for h in (.032,.966):s.line([crupper(h,n/13) for n in range(14)],.047,'821f1c',7)
            path=[(1.149*f,6.418,z-1.214),(1.493*f,6.046,z-1.995),(1.483*f,5.874,z-2.768),
                  (.867*f,5.812,z-3.618),(0,5.776,z-3.893)]
            s.line(path,.136,'901e19',10)
            for p in path[1:4]:
                x,y,d=p
                jewel(s,(x+.074*f,y,d),(f,.271,-.537),.19,brass,gold,7)
                if han:
                    x+=.131*f
                    s.contour([(x,y,d,.066),(x+.043*f,y-.363,d,.091),
                               (x+.039*f,y-.653,d-.116,.171),(x+.057*f,y-.993,d-.216,.134)],'a7211b',11)
            n=9 if s.low else 19
            for i in range(n):
                x,y,d=crupper((i+.48)/n,.998)
                s.contour([(x,y,d,.063),(x+.04*f,y-.208,d,.097),(x+.063*f,y-.454+.041*cos(i),d-.058,.074)],
                          '92211d',8)
        if key=='knight':
            def crupper(u,v):
                q=.157+u*1.764
                w=1.564+.284*sin(pi*v*.884)+.179*v
                z0=2.227+(1.943+.092*v)*cos(q)
                return f*w*sin(q),6.433-v*(2.132+.363*sin(q))+.061*cos(2*q),z-z0
            def flange(u,v):
                p=V(crupper(u,0))
                p.x*=1-v
                p.y+=(7.419-p.y)*(1-(1-v)**1.946)+.043*sin(pi*v)
                p.z+=v*cos(.176+u*1.718)*1.428
                return p
            hanging(s,flange,8,25,'9cabbc')
            hanging(s,crupper,9,24,'9cabbc')
            s.line([flange(1,i/13) for i in range(14)],.041,brass,8)
            for v in (0,.57,1):
                s.line([crupper(n/24,v) for n in range(25)],.053,brass)
            for u in (0,1):
                s.line([crupper(u,n/14) for n in range(15)],.044,brass)
            for j in range(5):
                p=crupper((j+.5)/5,.476)
                jewel(s,p,(f,0,-.531),.078,brass,gold)
        # Rigging over the croup and across the brisket.
        path=[(f*1.19,6.528,z+1.427),(f*1.472,5.917,z+1.879),(f*1.374,5.686,z+2.594),
              (f*1.051,5.354,z+3.144),(f*.663,5.146,z+3.394),(0,5.023,z+3.523)]
        s.line(path,.117,hide)
        if key in ('courser','cuirassier','cavalry','keshig','cossack','hetairoi'):
            # A shaped breast collar sits on the chest in front of the
            # moving shoulder. Both halves meet at one central boss.
            def front(u,v):
                a=1.687*u
                return (f*(1.492+.087*sin(pi*u))*sin(a),
                        5.279+.679*u*u+.283*(v-.5),z+2.382+1.414*cos(a))
            hanging(s,front,3,20,'523329' if key!='hetairoi' else '793e22')
            for v in (.048,.947):s.line([front(j/20,v) for j in range(21)],.027,'bd9257',7)
            for i in range(4):
                u=.184+i*.189
                jewel(s,front(u,.497),(f*sin(1.687*u),0,cos(1.687*u)),.089,brass,gold)
            if f<0:jewel(s,front(0,.513),(0,0,1),.297 if key=='hetairoi' else .189,brass,gold,7)
        for i in range(2,5):
            jewel(s,path[i],(f,0,(i-2)*.65),.211 if i==2 else .136,brass,hue,5)
        s.line([(1.146*f,6.759,z-1.122),(1.399*f,5.941,z-2.014),
                (1.404*f,5.421,z-2.781),(.75*f,5.149,z-3.411),(0,5.136,z-3.613)],.091,hide)
    s.use('mount')

def insignia(s,a,z):
    if s.key not in ('han_cavalry','xuanjia_knight','mamluk_knight','cossack','mandekalu_cavalry',
                     'maryannu_chariot'):return
    s.use('bridle')
    crest=s.key=='maryannu_chariot'
    if crest:
        for i in range(5):
            q=(i-2)*.107
            s.contour([(0,8.92,z+3.87,.081),(q*.427,9.416,z+3.775,.127),
                       (q,10.288-.33*q*q,z+3.634,.089)],tint('b12b21',1+.131*cos(i*4)),8)
    else:
        for i in range(3):
            x=(i-1)*.271
            jewel(s,(x,8.516,z+4.931-.06*abs(i-1)),(x,.422,1),.142,brass,hide,5)
    s.use('mount')
