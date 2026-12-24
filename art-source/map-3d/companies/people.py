"""Field dress, portrait planes and articulated garment construction."""
from atelier import *
import wardrobe as cloth

def face(s,hat,skin,hair,c,t):
    l,o,b,r=s.loft,s.orb,s.box,s.rod
    s.joint('head','chest',(0,8.23,.03))
    from portrait import carve,nape
    if 'pelvis' in s.bones:nape(s,skin)
    start=len(s.xyz)
    from crew_faces import fit_crew
    if not fit_crew(s,hat,skin,hair):carve(s,hat,skin,hair)
    if s.key in ('assistant','visitor_musician') or hat in ('galea','morion','kabuto','tang','visor','kettle','plume','helmet','goggles','shako','cap','tiara','turban','bork','brim','beret'):
        peak=.384 if hat in ('cap','beret') or s.key=='visitor_musician' else .897 if hat=='turban' else .741
        for i in range(start,len(s.xyz)):
            x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
            if y>9.11:
                taper=1-(.113 if hat=='turban' else .273)*min(1,(y-9.11)/.426)
                s.xyz[i]=blender(s.origin+s.size*V((x*taper,9.11+(y-9.11)*peak,z*taper)))
    from gear import helm
    from weave import headpiece
    if s.key in ('knight','keshig','mamluk_knight','zulu_impi','cuirassier','courser','cavalry','hetairoi','mandekalu_cavalry','cossack') or s.key.startswith('visitor_'):return
    if s.key in ('archer','skirmisher'):return cloth.hood(s,s.key,c)
    if headpiece(s,s.key) or helm(s,hat,c,t):return
    if hat=='cavalier' and s.key!='visitor_musician':
        def brim(x,y,z,q,k):
            return .921*x,y+.112-.079*x+.208*z+.043*z*z+.051*cos(3*q),z*.872
        l([(9.002,1.741,1.611),(9.071,1.79,1.673),(9.096,1.773,1.616),(9.098,.827,.83)],'35271f',55,.005,brim)
        l([(9.05,1.786,1.66),(9.084,1.789,1.665)],'573a26',55,.005,brim)
        def tilt(x,y,z,q,k):return x,y+.132-.074*x+.164*z,z
        l([(8.971,.826,.891),(9.154,.818,.849),(9.599,.753,.829,-.07),
           (9.721,.677,.793,-.067),(9.783,.549,.621,-.065)],'392821',37,.013,tilt)
        l([(9.115,.851,.897),(9.316,.832,.871)],'603d29',39,.01,tilt)
    if hat in ('visor','kettle','galea','plume','morion','kabuto','tang','helmet'):
        l([(9.058,.743,.727),(9.19,.76,.758),(9.55,.66,.67),(9.78,.452,.46),(9.91,.112,.12)],iron if hat!='helmet' else c,20)
        l([(9.08,.75,.773),(9.117,.778,.79),(9.18,.756,.777)],t,20)
        if hat in ('kettle','morion','kabuto','helmet'):
            l([(9.03,1.02,.996),(9.137,1.039,1.011),(9.38,.695,.69)],iron,20,
              warp=lambda x,y,z,a,j:(x,y+(.311*z*z if hat=='morion' else 0),z))
        if hat in ('galea','plume','tang','kabuto'):
            if hat=='galea':
                l([(9.135,.858,.819),(9.216,.86,.842)],brass,26)
            for f in (-1,1):
                b((f*.565,8.741,.252),(.134,.858,.47),iron,(.21,0,f*.17))
                o((f*.611,8.969,.469),(.096,.122,.106),gold)
            if hat=='kabuto':
                for f in (-1,1):
                    r((0,9.387,.72),(f*.675,9.83,.875),.098,gold,.128)
                    r((f*.675,9.83,.875),(f*1.067,10.54,.864),.128,gold,.013)
                for j in range(3):b((0,8.771-j*.266,-.511),(1.65+j*.066,.304,.34),c,(.34,0,0))
            elif hat!='galea':
                r((0,9.76,0),(0,10.12,0),.134,gold)
                for i in range(-4,5):
                    a=i*.222
                    r((0,9.824+.23*cos(a),.23*sin(a)),(0,9.727+.996*cos(a),1.04*sin(a)),.09,tint('902020' if s.key in ('qin_crossbow','han_cavalry','xuanjia_knight') else c,1.33 if i%2 else 1.06),.137)
        if hat=='visor':
            l([(8.188,.34,.436,.303),(8.484,.659,.633,.219),(8.831,.742,.72,.122)],steel,12)
            for i in range(-2,3):b((i*.127,8.603,.877-abs(i)*.042),(.049,.235,.042),ink)
            o((0,9.79,0),(.194,.526,.25),t)
    if hat=='brim':
        cloth.trail_hat(s,s.key,c)
        return
    if hat in ('pith','straw','beret','cap','shako','bork','mitre','tiara','inca','fur'):
        w={'straw':1.42,'pith':1.03,'brim':1.137,'beret':.9,'shako':.81}.get(hat,.765)
        h={'mitre':1.45,'bork':1.36,'tiara':1.093,'shako':1.12,'beret':.643}.get(hat,.828)
        hue={'pith':bone,'straw':'dcb56b','bork':white,'fur':hide,'brim':wood}.get(hat,c)
        l([(9.108,.692,.709),(9.213,w,w),(9.284,w,w),(9.27+h*.59,.66,.663),
           (9.212+h,.151 if hat in ('mitre','straw','tiara') else .56,.397 if hat=='mitre' else .53,-.26 if hat in ('beret','bork') else 0)],hue,24,.014)
        l([(9.146,.722,.74),(9.23,w+.012,w+.013)],t,24)
        if hat in ('cap','shako'):o((0,9.157,.639),(.69,.064,.545),hide)
        if hat in ('mitre','bork','shako','inca','tiara'):
            b((0,9.66,.588),(.089,.79,.084),gold)
            o((0,9.482,.699),(.137,.134,.071),t)
    if hat=='turban' and s.key=='caravan_guard':return
    if hat=='turban' and s.key in ('howdah','dharma_elephant','maurya_war_elephant'):
        hue={'howdah':'991f1c','maurya_war_elephant':'bd9167','dharma_elephant':'bdb59e'}[s.key]
        l([(9.095,.734,.741),(9.372,.821,.816),(9.643,.689,.623),(9.854,.309,.295)],hue,34,.017)
        for j in range(4):
            y=9.148+j*.118
            w=.839-.021*j
            l([(y-.089,w-.146,w-.072),(y-.061,w,w),(y+.089,w,w+.024),
               (y+.147,w-.081,w-.116)],tint(hue,.957+.237*cos(5.281*j)),32,.024,
              warp=lambda x,y,z,a,i:(x,y+.055+(.16 if j<2 else -.144)*x-.044*z,z))
        l([(9.182,.852,.844),(9.313,.841,.848)],'922e1c' if s.key!='maurya_war_elephant' else brass,32,
          warp=lambda x,y,z,a,i:(x,y+.082+.162*x-.033*z,z))
        o((0,9.27,.856),(.112,.126,.064),gold)
        return
    if hat=='turban' and s.key=='guru':
        from wardrobe import head_wrap
        return head_wrap(s,'d27116')
    if hat=='turban':
        hue={'maryannu_chariot':'cfb991','attendant':'dcc59a','howdah':'85171a','maurya_war_elephant':'c7aa83','caravan_guard':'a83933','dharma_elephant':'ddc8a4','visitor_engineer':'d2bd9e','visitor_merchant':'801f1c','guru':'d5761b'}.get(s.key,c)
        for i in range(5):
            y=9.176+i*.169
            w=.894-.036*i
            l([(y-.148,w*.764,w*.876),(y-.091,w*.961,w*.946),
               (y+.073,w,w),(y+.216,w*.894,w*.974),(y+.268,w*.683,w*.814)],
               tint(hue,1.081+.153*cos(i*4.17)),32,.021,
               warp=lambda x,y,z,a,j:(x,y+.317*x*(-1 if i<2 else 1)-.091*max(z,0),z))
        for f in (-1,1):
            s.contour([(f*.333,9.752,-.528,.201),(f*.677,9.313,-.311,.163),
                       (f*.657,8.767,-.277,.244),(f*.858,7.944,-.494,.216),
                       (f*.867,7.487,-.538,.077)],hue,14)
        o((0,9.49,.853),(.126,.165,.078),gold)
    if hat=='hood':
        if s.key=='great_person':c='dfcda8';t='ad8755'
        l([(7.653,1.16,.869,-.289),(8.093,1.006,.759,-.294),(8.751,.937,.514,-.337),(9.388,.894,.964,-.028),
           (9.753,.782,.889,-.084),(10.045,.516,.631,-.196),(10.245,.104,.217,-.338)],c,32,.031,
          warp=lambda x,y,z,q,k:(x,y+.113*x-.077*cos(q*3),z-.053*abs(x)))
        for f in (-1,1):
            s.line([(f*.699,8.063,.331),(f*.711,8.769,.462),(f*.651,9.162,.603),(f*.351,9.264,.846),(0,9.251,.868)],.051,t,7)
    if hat in ('feather','band','knot','crest','inca'):
        l([(9.112,.69,.678),(9.331,.684,.704)],t,18)
        if hat=='knot':o((0,9.906,-.168),(.304,.278,.364),hair);r((-.45,9.918,-.169),(.455,9.918,-.169),.047,gold)
        if hat in ('feather','crest','inca'):
            for i in range(-3,4):
                r((i*.086,9.39,-.14),(i*.343,10.81-abs(i)*.192,-.4),.156,t if i%2 else c,.047)

def parade_prop(s,p):
    """Bevelled silver facets with a changing reflected stripe along the edge."""
    key=s.key
    steel_light=enamel('b4c2cb','698398','475765','f3f6ed','9cabbc',metal=.912)
    ember='906031' if key in ('roman_legion','praetorian_guard') else '625c54'
    enamel('906031','625c54',metal=.81)
    d=V((0,.876,.482))
    perpendicular=V((0,-.482,.876))
    origin=V(p(0,0,0))
    curved=key in ('cavalry','cossack','cuirassier','camelrider','mamluk_knight','hatamoto_samurai','wuju_guard')
    roman=key=='roman_legion';zulu=key=='zulu_impi';east=key in ('hatamoto_samurai','wuju_guard')
    w=.181 if zulu else .229 if roman else .144 if curved else .164
    length=4.921 if key=='knight' else 3.387 if zulu else 3.94 if roman else 3.88 if curved else 4.151
    def location(t,x=0,z=0):return origin+d*t+V((x,0,0))+perpendicular*z
    s.rod(location(-.469),location(.444),.077,hide,.086,12)
    if not s.low:
        for i in range(6):
            start=-.394+.118*i
            s.rod(location(start),location(start+.032),.083,ember if i in (0,5) else '391f19',.089,10)
    if not zulu:
        if east:
            s.rod(location(.324),location(.387),.261,ember,.257,24)
            s.rod(location(.367),location(.402),.269,brass,.26,24)
        else:
            breadth=.276 if roman else .467 if key=='manatarms' else .364
            s.contour([(*location(.316+.056*t*t,t*breadth),.062+.025*abs(t)) for t in (-1,-.821,-.42,0,.42,.821,1)],ember,9)
        s.orb(location(-.468),(.104,.119,.111),ember if east else brass,14)
        s.rod(location(.27),location(.416),.153,brass,.162,14)
        s.rod(location(.363),location(.444),.172,ember,.149,14)
    else:s.rod(location(.254),location(.719),.111,'442617',.115,12)
    # Disjoint normals on the bevels. The pale margin stays visible from
    # the overhead camera without relying on a wide emissive line.
    start=.656 if zulu else .409
    for sign in (-1,1):
        for stroke in range(4):
            rows=(0,.36,.69,.92,1) if s.low else (0,.039,.18,.356,.53,.698,.844,.932,.989,1)
            c=['f3f6ed','9cabbc','698398','b4c2cb'][stroke]
            if sign<0:c=['b4c2cb','698398','9cabbc','f3f6ed'][stroke]
            def draw(u,t):
                lanes=(-1,-.733,0,.823,1)
                side=lanes[stroke]*(1-u)+lanes[stroke+1]*u
                taper=(1-.124*t)*(1-.966*t**(8 if curved else 10)) if roman else (1-.428*t)*(1-.951*t**13)
                if zulu:taper=(.58+.761*sin(pi*t))*(1-.945*t**7)
                if curved:taper=(1-.103*t)*(1-.963*t**19)
                thick=sign*(.013+.074*(1-abs(side))**.724)*taper
                return location(start+(length-start)*t,thick,
                    w*taper*side-(.53*t**2.69 if curved else 0))
            for a,b in zip(rows,rows[1:]):
                panel=[draw(0,a),draw(0,b),draw(1,b),draw(1,a)]
                s.panel(panel if sign>0 else panel[::-1],c)
    if not s.low:
        for sign in (-1,1):
            for j in range(3):
                s.line([location(.541+k*.079,.081*sign,(j-1)*.038) for k in range(3)],.011,brass,5)

def tools(s,prop,c,t):
    r,o,b=s.rod,s.orb,s.box
    # The Han rider and the Keshig gather both reins with the near hand.
    far=s.key in ('han_cavalry','keshig')
    hand='handL' if far else 'handR'
    s.use(hand)
    x,y,z=-1.64 if far else 1.64,4.84,.93
    if prop not in ('camera','lens','guitar','basket'):
        s.joint('held',hand,(x,y,z))
    def p(a,h,k):
        if prop=='cross':
            k+=(.584 if s.key=='qin_crossbow' else .218)*max(0,k-1.291)
            a*=.844 if s.key=='qin_crossbow' else .791
        return (x+a,y+h,z+k)
    if prop in ('pole','staff','hammer','brush','sling'):
        h={'pole':6.68,'staff':5.75,'hammer':.64,'brush':.77,'sling':1.61}[prop]
        if prop=='pole':
            h={'han_cavalry':5.546,'xuanjia_knight':5.119,'mandekalu_cavalry':4.986,'cossack':4.998,'hetairoi':6.334}.get(s.key,h)
        r(p(0,(-8.759 if s.key=='cossack' else -6.539 if prop=='pole' else -min(h*.76,4.66)),0),p(0,h,0),.082,wood)
        if prop=='pole':
            r(p(0,h,0),p(0,h+1.051,0),.218,silver,.009)
            if s.key not in ('han_cavalry','xuanjia_knight','mandekalu_cavalry','cossack','hetairoi'):
                s.panel([p(0,h-.21,0),p(.06,h-.32,-1.669),p(.036,h-.972,-1.311),p(0,h-.865,0)],t)
        if prop=='staff':o(p(0,h,0),(.295,.428,.297),gold)
        if prop=='hammer':b(p(0,h,0),(.493,.484,1.32),steel)
        if prop=='brush':r(p(0,h,0),p(0,h+.336,0),.105,bone,.201)
        if prop=='sling':s.line([p(0,h,0),p(.09,.33,1.25),p(0,.15,.12)],.057,hide)
        r(p(0,h-.245,0),p(0,h,0),.124,gold)
    elif prop in ('bow','cross'):
        if prop=='bow':
            if s.key=='keshig':
                from riders import steppe
                return steppe(s,p)
            pts=[p(0,j*.754,.632-.071*j*j) for j in range(-4,5)]
            s.line(pts,.081,wood);r(pts[0],pts[-1],.019,bone)
            r(p(0,-.59,.618),p(0,.59,.618),.128,hide)
            r(p(0,0,0),p(0,0,.674),.096,hide)
            s.use('chest');r((-.514,5.44,-.741),(.741,8.206,-.738),.327,hide)
            for i in range(5):r((.563+i*.12,8,-.762),(.82+i*.153,8.79+i*.083,-.818),.058,bone)
        else:
            from forge import spindle,shell
            hue='6b3621' if s.key=='qin_crossbow' else wood
            forward=.582 if s.key=='qin_crossbow' else .229
            shell(s,(x,y+.281,z+1.054+forward),(.367,.394,4.748+2*forward),hue,(.041,0,0),.256,curve=.473)
            for f in (-1,1):
                s.contour([(*p(f*.014,.361,2.606),.152),(*p(f*.841,.37,2.514),.124),
                           (*p(f*1.436,.342,2.093),.114),(*p(f*1.885,.351,1.497),.078)],
                          '854125' if s.key=='qin_crossbow' else iron,12)
                r(p(f*1.885,.353,1.503),p(0,.359,.73),.022,bone,n=6)
            r(p(0,.532,-.701),p(0,.531,3.119),.041,iron,n=9)
            for j in range(4):
                shell(s,p(0,.269,1.745+j*.184),(.398,.452,.115),brass if j%2 else hide,cut=.22)
            s.joint('support','held',(x-.155,y-.071,z+(1.781 if s.key=='qin_crossbow' else 1.821)))
    elif prop in ('blade','scutum','oval'):
        parade_prop(s,p)
    elif prop=='long' and s.key in ('specops','infantry','ranger'):
        from gear import campaign_prop
        campaign_prop(s,p)
    elif prop in ('long','tube','tripod'):
        assetStart=len(s.xyz)
        b(p(0,.108,-.741),(.283,.411,2.177),hide if c!='313943' else ink)
        r(p(0,.215,-.857),p(0,.215,3.228),.265 if prop=='tube' else .119,iron)
        if prop=='long':
            b(p(0,.078,1.141),(.241,.21,2.517),leather)
            for n in [-.321,.613,1.436,2.387]:b(p(0,.158,n),(.309,.437,.077),brass if s.key in ('janissary','musket') else iron)
        if prop=='tripod':
            for f in [-1,1]:r(p(0,.33,1.13),p(f*.878,-1.64,1.44),.069,steel)
        # Keep the grip pivot in place while changing the prop's visual scale.
        factor={'musket':1.869,'rifleman':1.414}.get(s.key,1.192)
        pivot=V((x,y,z))*s.size+s.origin
        for i in range(assetStart,len(s.xyz)):
            dx,dy,dz=V(vec(s.xyz[i]))-pivot
            s.xyz[i]=blender(pivot+V((dx*1.139,dy*1.141,dz*(factor*.596 if s.key=='musket' and dz<0 else factor))))
        s.joint('support','held',p(-.092,-.178,1.771))
    elif prop=='scroll':
        r(p(0,-.781,0),p(0,.779,0),.161,bone);r(p(0,-.1,0),p(0,.12,0),.177,red)
    elif prop=='bag':
        b(p(0,-.894,0),(1.435,1.275,.765),hide)
        for w,h in [(.746,.186),(.179,.75)]:b(p(0,-.89,.405),(w,h,.047),bone)
    elif prop=='book':
        b(p(0,.045,0),(.427,1.46,1.09),brass);b(p(0,.045,.176),(.342,1.36,.854),bone)
    elif prop=='beads':
        for i in range(19):o(p(.276*sin(i*.331),-.5+.51*cos(i*.331),0),(.074,)*3,brass,8)
    elif prop=='guitar':
        s.use('chest')
        for a,h in [(-.863,.81),(-.263,.546)]:o((a,5.526+a*.32,1.021),(h,.724,.194),red)
        b((1.11,6.029,1.07),(3.68,.304,.201),hide,(0,0,.378))
        o((-.54,5.37,1.216),(.32,.32,.058),ink)
        for i in range(4):r((-.885,5.163+.044*i,1.29),(2.926,6.691+.044*i,1.29),.014,bone)
    elif prop in ('camera','lens'):
        s.use('chest')
        b((0,6.064,.888),(1.35,.798,.566),ink)
        for a in ([0] if prop=='camera' else [-.354,.354]):
            r((a,6.079,1.065),(a,6.079,1.481),.293,steel)
            r((a,6.079,1.482),(a,6.079,1.512),.219,teal)
    if s.key in ('roman_legion','praetorian_guard','manatarms','wuju_guard','zulu_impi'):
        from gear import escutcheon
        escutcheon(s,s.key)
        return
    if prop in ('oval','scutum','blade') and s.key not in ('knight','hatamoto_samurai','cavalry','cossack','cuirassier','mamluk_knight','camelrider','manatarms','wuju_guard'):
        s.use('handL')
        if prop=='scutum' and s.key!='praetorian_guard':
            b((-1.521,5.13,1.452),(2.244,4.034,.31),brass,bevel=.449)
            b((-1.521,5.13,1.592),(2.141,3.947,.113),c,bevel=.426)
        else:o((-1.508,5.227,1.346),(1.16,2.289 if prop=='oval' else 1.929 if prop=='scutum' else 1.282,.267),c,20)
        o((-1.51,5.231,1.661),(.322,.319,.195),gold)
        for i in range(0 if prop in ('oval','scutum') else 4):
            r((-1.51,5.23,1.658),(-1.51+.748*cos(tau*i/4),5.23+1.17*sin(tau*i/4),1.625),.078,t,.012)

def dress(s,a,riding=False):
    start=len(s.xyz)
    c,t,hat,prop,coat=[a[k] for k in ('main','trim','hat','prop','coat')]
    if s.key=='surgeon':c='7a493c'
    shade=sum(map(ord,s.key))
    skin=['ba744c','ce9067','d9a072','ac6347','c08358'][shade%5]
    if s.key in ('zulu_impi','mandekalu_cavalry'):skin='79452f'
    if s.key in ('roman_legion','praetorian_guard'):skin='ce9067'
    if s.key in ('maryannu_noble','maryannu_chariot','chariot_guard','heavychariot',
                  'dharma_elephant','maurya_war_elephant','caravan_guard','howdah'):skin='a66543'
    hair=['39231c','49291d','33232a','271f21'][shade%4]
    if s.key in ('guru','apostle','great_person'):hair='938570'
    if s.key in ('archaeologist','musket','naturalist','herbalist'):skin='cf956e';hair='4d3022'
    hair={'slinger':'382419','herbalist':'4b3021','surgeon':'493429','inquisitor':'433227','great_person':'b1aaa0',
          'rockband':'40251b','apostle':'af9e85','guru':'d1c4aa','crossbow':'433226','pikeman':'493426',
          'warakaq':'271d18','persian_immortal':'211918','archer':'33241c','roman_legion':'352316','wuju_guard':'271c16','envoy':'463228',
          'musket':'483529','ranger':'4d3426','rifleman':'4c3628','specops':'35261c','militaryengineer':'493022'}.get(s.key,hair)
    if s.key in ('warakaq','archer','persian_immortal'):skin='ac6347'
    if s.key in ('fieldmedic','warriormonk','infantry','envoy','rifleman'):skin='c08358'
    if s.key in ('apostle','great_person','inquisitor','naturalist'):skin='ce9067'
    if s.key.startswith('custodian'):skin='c78156' if s.key.endswith('C') else 'ce9267';hair='201b23'
    if s.key=='slinger':skin='af724a'
    if s.key=='warakaq':skin='a76a46'
    if s.key=='flagofficer':skin='d9a072';hair='b6a896'
    if s.key in ('machinegun','modernat','atcrew','assistant'):
        skin='c28c61' if s.key=='assistant' else 'ce9067'
        hair='4e3222' if s.key=='assistant' else '34241c'
    if s.key=='pikeandshot':skin='cf956e';hair='382219'
    if s.key=='reporter':skin='e6ad83';hair='513123'
    if s.key=='journalist':skin='cb8e61';hair='3b241c'
    if s.key.startswith('visitor_'):
        if s.key=='visitor_artist':hair='6a351f';skin='d9a072'
        elif s.key=='visitor_writer':hair='27212a';skin='c08358'
        elif s.key=='visitor_musician':hair='472f20';skin='ce9067'
        elif s.key=='visitor_merchant':hair='4a2c1e';skin='af724a'
        elif s.key=='visitor_engineer':hair='34251e';skin='c08358'
        elif s.key.startswith('visitor_scientist'):
            hair='453b36' if s.key.endswith('modern') else '523626' if s.key.endswith('renaissance') else '3c2920'
            skin='ce9067'
        elif s.key=='visitor_general':skin='ce9067';hair='3d2d23'
    if hat=='robot':
        from automata import android
        return android(s)
    armor=s.key not in ('crossbow','specops') and coat in ('mail','scale','lamellar','plate','robot','vest','brig')
    from hands import arm,hand
    l,o,b,r=s.loft,s.orb,s.box,s.rod
    bare=s.key in cloth.BARE or s.key=='roman_legion'
    sleeve={'archer':bone,'herbalist':'dcc49a','surgeon':'806b57','militaryengineer':'d3c4a1',
            'archaeologist':'d0b58a','inquisitor':bone,'apostle':bone,'wuju_guard':'342f2b',
            'qin_crossbow':'872522','zulu_impi':skin,'slinger':skin,'warriormonk':skin,'hetairoi':skin,'roman_legion':skin,'praetorian_guard':skin,'visitor_general':skin}.get(s.key,c)
    if s.key in ('maryannu_chariot','maryannu_noble','heavychariot','dharma_elephant','maurya_war_elephant','howdah'):
        sleeve=skin;bare=True
    sleeve=cloth.SHIRT.get(s.key,sleeve) if s.key not in ('slinger','warriormonk') else skin
    if s.key=='visitor_artist':sleeve=c
    k=1.069 if armor else .932 if coat in ('robe','jacket') else 1
    if s.key in ('militaryengineer','warriormonk','zulu_impi','roman_legion','pikeman'):k=1.105
    if s.key in ('slinger','herbalist','journalist','courser','reporter'):k=.919
    s.joint('pelvis','mount' if riding else 'root',(0,4.579,0))
    o((0,4.544,0),(.927,.688,.61),tint(c,.72))
    for f,h in [(-1,'L'),(1,'R')]:
        ax=f*(1.46 if riding else .536)
        s.joint('thigh'+h,'pelvis',(f*.468,4.478,0))
        pants=skin if bare else tint(c,.715)
        if armor:pants='47413a' if coat in ('lamellar','brig') else iron
        if s.key in ('musket','pikeman','archer','militaryengineer'):pants='4c4337'
        if s.key=='archaeologist':pants='ad9268'
        if s.key in ('zulu_impi','slinger','roman_legion','herbalist'):pants=skin
        pants=cloth.PANTS.get(s.key,skin if bare else pants)
        sculpted_leg=s.key in ('slinger','warakaq','zulu_impi','roman_legion')
        if riding:
            if s.key in ('cuirassier','hetairoi','mamluk_knight','camelrider','cavalry'):pants='beae8f'
            if s.key=='cavalry':pants='758493'
            if s.key=='hetairoi':pants=skin
            l([(2.741,.397,.417,.861,ax),(3.054,.49,.513,.872,ax),
               (3.316,.492,.54,.83,ax),(3.611,.556,.627,.701,ax*.908),
               (4.062,.66,.712,.584,ax*.744),(4.389,.653,.689,.273,ax*.591),
               (4.691,.579,.643,.049,ax*.431),(4.933,.402,.484,-.016,ax*.371)],pants,25,.018,
              warp=lambda x,y,z,q,j:(x,y+.059*sin(2*q+.428*j),z))
        elif s.key in ('fieldmedic','infantry','archaeologist','militaryengineer','naturalist','ranger',
                       'specops','machinegun','modernat','atcrew','assistant','rifleman','musket','skirmisher',
                       'archer','visitor_engineer','visitor_musician','visitor_scientist_modern','visitor_scientist_renaissance'):
            # Compressed cloth above a flexed knee and a straighter outside seam.
            # Narrow the inside thigh before the seam disappears under the coat.
            shade=cloth.PANTS.get(s.key,{'fieldmedic':'6c6d45','assistant':c,'visitor_engineer':'8b653b'}.get(s.key,pants))
            def crease(x,y,z,q,j):
                knee=math.exp(-((y-2.905)/.414)**2)
                inside=max(0,-f*cos(q))
                fold=(.024*sin(7*q+.382*j)+.036*cos(3*q-.851*j))*knee
                fold-=.084*inside**2*min(1,max(0,(y-3.076)/.755))
                return (x+fold*cos(q),y+knee*(.049*sin(2*q+.367*j)+.074*f*cos(q)),
                        z+fold*sin(q)+.065*max(0,sin(q))**5*knee)
            l([(2.317,.318,.347,.078,ax),(2.507,.369,.388,.071,ax),
               (2.658,.413,.433,.059,ax),(2.762,.442,.449,.046,ax),
               (2.854,.398,.428,.042,ax),(2.977,.458,.468,.04,ax),
               (3.101,.424,.456,.011,ax),(3.253,.459,.499,.003,ax),
               (3.495,.474,.507,-.014,.511*f),(3.841,.511,.526,-.037,.483*f),
               (4.45,.493,.512,-.027,.451*f)],shade,32,warp=crease)
        elif not sculpted_leg and s.key not in ('pikeandshot','flagofficer'):
            l([(2.317,.316,.345,.078,ax),(2.56,.391,.382,.07,ax),(3.09,.434,.448,.05,ax),
               (3.84,.521,.526,-.037,f*.479),(4.45,.491,.502,-.027,.445*f)],pants,16,.025)
        s.joint('shin'+h,'thigh'+h,(ax,2.519 if not riding else 3.05,.85 if riding else .084))
        dz=.53 if riding else 0;dy=.72 if riding else 0
        if sculpted_leg:
            from hands import leg
            leg(s,f,ax,skin)
        elif s.key not in ('pikeandshot','flagofficer'):
            l([(dy+.24,.297,.314,0+dz,ax),(dy+.631,.295,.295,-.053+dz,ax),(dy+1.538,.364,.381,-.043+dz,ax),
               (dy+1.974,.37,.374,.019+dz,ax),(dy+2.369,.341,.36,.057+dz,ax),(dy+2.587,.324,.332,.098+dz,ax)],skin if bare else 'b48965' if s.key=='reporter' else iron if coat in ('mail','plate','lamellar') else hide,14)
        for y in ([] if coat=='wrap' or s.key in ('machinegun','modernat','atcrew','assistant','journalist','reporter','rockband','pikeandshot','naturalist','fieldmedic','roman_legion','hatamoto_samurai','manatarms','pikeman','musket','rifleman') else [.625] if bare else [1.96] if s.low else [.689,1.741,1.898]):
            r((ax,y+dy,dz-.023),(ax,y+dy+.089,dz-.023),.396 if y>1 else .334,hide if not armor else brass if y>1.88 else leather)
        if not bare and not riding and coat!='wrap' and s.key not in ('machinegun','atcrew','modernat','assistant') and not s.key.startswith('visitor_') and s.key not in ('infantry','specops','rifleman','janissary','musket','reporter','journalist','rockband','pikeandshot','naturalist','fieldmedic',
                'roman_legion','pikeman','manatarms','hatamoto_samurai'):
            hue='393c41' if coat in ('lamellar','plate','mail') else hide
            l([(.352,.389,.449,.017,ax),(.566,.365,.346,-.021,ax),(.681,.326,.347,-.067,ax),
               (1.034,.364,.401,-.056,ax),(1.399,.429,.473,-.066,ax),(1.731,.437,.454,-.038,ax),
               (1.886,.408,.43,-.022,ax),(2.021,.462,.443,.009,ax),(2.086,.473,.478,.017,ax)],
               hue,20,.022)
            l([(1.948,.438,.47,-.018,ax),(2.042,.512,.521,.023,ax),(2.159,.501,.515,.038,ax)],tint(hide,1.298) if hue==hide else iron,18,.021,
              warp=lambda x,y,z,q,k:(x,y+.145*z,z))
            if not s.low:
                for n in range(4):
                    h0=.583+n*.096
                    l([(h0,.351,.369,-.014,ax),(h0+.062,.382,.396,-.021,ax),(h0+.107,.349,.383,-.023,ax)],
                        tint(hue,1.154-.038*n),16,.033,warp=lambda x,y,z,q,k:(x,y+.087*sin(3*q+.977*n),z))
        if armor and not bare and s.key not in ('crossbow','qin_crossbow','manatarms','pikeman','hatamoto_samurai'):o((ax,dy+2.428,dz+.322),(.394,.392,.168),iron)
        s.joint('foot'+h,'shin'+h,(ax,dy+.463,dz))
        if riding:
            l([(dy+.045,.37,.689,dz+.245,ax),(dy+.151,.388,.71,dz+.25,ax),(dy+.308,.378,.644,dz+.217,ax),
               (dy+.539,.316,.398,dz+.032,ax)],hide if not armor else ink,16)
            l([(dy+.02,.371,.68,dz+.245,ax),(dy+.127,.394,.722,dz+.25,ax)],black,12)
        else:cloth.footwear(s,s.key,f,ax,skin)
    s.use('pelvis')
    y0=4.087 if riding else .961 if coat=='robe' else 2.673 if coat in ('coat','apron','sash','fringe','poncho') else 3.64
    if s.key=='herbalist':y0=2.16
    if s.key=='archaeologist' or coat in ('pack','vest','medic','safari','jacket'):y0=4.17
    if s.key=='wuju_guard':y0=2.57
    if s.key=='musket':y0=3.687
    skirt=1.33 if coat=='robe' else 1.134
    if coat=='wrap':y0=2.285;skirt=1.32
    skirt_cloth=bone if s.key=='herbalist' else leather if coat=='apron' else c
    cloth.lower(s,a,y0,skirt,skirt_cloth)
    if armor and coat not in ('vest','robot') and s.key not in ('qin_crossbow','wuju_guard','pikeman','manatarms','hatamoto_samurai','roman_legion','praetorian_guard','visitor_general'):
        for j in range(12):
            a0=j*tau/12
            b((.99*sin(a0),4.17,.762*cos(a0)),(.396,1.296,.106),tint(iron if armor else wood,.83+j%2*.25),(-.105,a0,0))
            if not s.low:o((1.096*sin(a0),3.71,.895*cos(a0)),(.059,.059,.059),gold,8)
    s.joint('chest','pelvis',(0,5.12,0))
    if s.key in ('zulu_impi','maryannu_chariot'):
        from regalia import anatomy
        anatomy(s,skin,k)
    elif s.key=='slinger':cloth.linen(s,skin)
    elif s.key=='warakaq':
        throat_start=len(s.xyz)
        rows=[(6.919,.456,.583,.172),(7.517,.759,.616,.096),(7.814,.576,.46,0),(7.935,.391,.373,0)]
        steps=3 if s.low else 9
        neck=[tuple(p+(q-p)*i/steps for p,q in zip(a,b)) for a,b in zip(rows,rows[1:]) for i in range(steps)]
        l(neck+rows[-1:],skin,44)
        cloth.collarbone(s,throat_start,skin)
    elif s.key=='crossbow':
        # The padded coat is modelled over its own lining in weave.quilt.
        l([(7.014,.836,.51),(7.469,.708,.479),(7.712,.53,.412),
           (7.928,.428,.364)],'313034',33)
    elif not armor:
        cloth.overcoat(s,a,skin,k)
    else:
        l([(4.808,.923,.642),(5.216,.902,.639),(5.672,.963,.692),(6.391,1.173*k,.776,.045),
           (6.869,1.257*k,.776,.049),(7.375,1.285*k,.696,.008),(7.616,1.164,.582),
           (7.808,.662,.484),(7.943,.465,.438)],'8a391d' if s.key=='visitor_general' else iron if armor else c,28,.015 if armor else .027,blend=lambda j:[1,.58,.12][j] if j<3 else 0)
    if s.key not in ('zulu_impi','slinger','warakaq','rockband','visitor_artist','envoy','naturalist','warriormonk','crossbow'):
        l([(7.655,.699,.584),(7.814,.539,.461),(7.967,.477,.428)],t if armor else c,24,
          warp=lambda x,y,z,q,j:(x,y-.126*max(0,sin(q))**4,z))
    if coat in ('lamellar','mail','scale','plate','vest','brig','robot') and s.key not in ('visitor_general','crossbow','manatarms','pikeman','roman_legion','hatamoto_samurai'):
        for j in range(4):
            y=5.407+j*.354;w=.96+j*.075
            l([(y,w+.073,.782,.044),(y+.068,w+.087,.798,.044),(y+.336,w+.037,.782,.045)],tint(c,.74+j*.058) if coat!='plate' else steel,20)
            if not s.low:
                for i in range(-4,5):
                    angle=i*.332
                    o(((w+.066)*sin(angle),y+.152,.053+.79*cos(angle)),(.045,.043,.043),t if i%2 else gold,8)
    if riding and s.key in ('knight','mamluk_knight','hetairoi') or not riding and s.key in cloth.CLOAK:
        s.joint('drape','chest',(0,7.52,-.51))
        cloth.cape(s,s.key,c)
        s.use('chest')
    if coat!='wrap' and s.key not in ('pikeandshot','flagofficer','reporter','journalist','rockband','visitor_general','visitor_merchant','visitor_engineer','visitor_scientist_modern','envoy','naturalist','ranger','infantry','warriormonk','surgeon','herbalist'):
        l([(4.882,.971,.733),(5.087,.966,.731),(5.197,.949,.695)],hide,22)
        b((0,5.03,.74),(.43,.303,.13),gold);b((0,5.035,.817),(.246,.145,.067),hide)
    for f,h in [(-1,'L'),(1,'R')]:
        if coat!='wrap' and not s.key.startswith('visitor_') and s.key not in ('pikeandshot','flagofficer','rockband','reporter','journalist','slinger','warakaq','envoy','naturalist','ranger','infantry','crossbow','surgeon','herbalist'):b((f*.777,4.895,.566),(.475,.564,.369),leather,(0,f*.43,0))
        s.joint('arm'+h,'chest',(f*1.197*k,7.237,.019))
        ax=f*(1.477+.54*(k-1))
        mantle=s.key in cloth.CLOAK
        wrist=arm(s,h,f,ax,sleeve,skin,bare,armor,coat,mantle,k,c)
        hand(s,h,f,prop,skin,wrist)
        if s.key=='envoy':cloth.half_sleeves(s,h,f)
        s.use('chest')
    cloth.traveller(s,s.key,c)
    s.use('chest')
    cloth.shawl(s,a)
    from belongings import objects
    from gear import field_gear
    visitor=s.key.startswith('visitor_')
    if not visitor and prop not in ('team','none','camera') and not objects(s,a) and not field_gear(s,s.key):
        tools(s,prop,c,t)
    face(s,hat,skin,hair,c,t)
    from finish import borders
    if coat!='wrap' and s.key!='flagofficer':borders(s,a,skin)
    from regalia import insignia,character
    from tailor import fit_actor
    insignia(s,a,skin,riding)
    character(s,a,skin)
    from gear import filigree,greaves,uniform
    from weave import pattern
    pattern(s,s.key)
    uniform(s,a)
    filigree(s,a)
    greaves(s,a)
    if s.key in cloth.HABIT or s.key=='warriormonk':cloth.vestment(s,s.key,c,t)
    if riding and a['family']=='ride':
        from riders import uniform
        uniform(s,a)
    if visitor:
        from visitors import visitors
        visitors(s,a,skin)
    if s.key in ('infantry','specops','rifleman'):cloth.service_dress(s,s.key)
    if s.key=='specops':cloth.stipple(s,start)
    if a.get('attire'):a['attire'](s,a)
    fit_actor(s,a,start)
