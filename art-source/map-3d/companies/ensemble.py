"""Small groups share one map identity and retain separate articulated skeletons."""
from forge import *

def compose(s,guest,slot,at,scale=1,parent='root'):
    """Copy a local rig without reordering any skin influences."""
    offset=V(at)
    bases=len(s.xyz),len(s.bones)
    start,base=bases
    if base+len(guest.bones)>255:raise ValueError('Too many joints in '+s.key)
    def tag(name):return name+'_'+slot
    for name,(ancestor,p,_) in guest.bones.items():
        s.joint(tag(name),tag(ancestor) if ancestor else parent,p*scale+offset)
    for joint,form in guest.portraits.items():
        s.portraits[tag(joint)]=form
    s.xyz.extend(blender(V(vec(p))*scale+offset) for p in guest.xyz)
    s.faces.extend(tuple(i+start for i in face) for face in guest.faces)
    s.colors.extend(guest.colors)
    s.surface.extend(guest.surface)
    s.metal.extend(guest.metal)
    s.weights.extend(guest.weights)
    s.joints.extend((i+base,j+base,k,l) for i,j,k,l in guest.joints)
    s.sheet.update(start+i for i in guest.sheet)
    s.edge.update({index+start:v for index,v in guest.edge.items()})
    s.use(parent)

def extra(s,slot,at,coat,hat,color,accent,scale=1,key='steward',parent='root'):
    from people import dress
    actor=Sculpt(key,s.low)
    if key=='sentry' and slot=='E':actor.crew_role='archer_sentry'
    a=dict(family='foot',main=color,trim=accent,hat=hat,prop='none',coat=coat)
    dress(actor,a)
    compose(s,actor,slot,at,scale,parent)

def press(s):
    s.use('chest')
    s.joint('press','chest',(-.514,7.889,1.374))
    # A pair of moving film reels, a winding crank and a leather bellows.
    enamel('353230','4d4943','686157',metal=.796)
    shell(s,(-.544,7.986,1.567),(1.043,1.398,2.159),'353230',cut=.236,curve=.387)
    for i in range(4):
        z=2.461+i*.134
        spindle(s,(-.544,8.098,z),(-.544,8.098,z+.121),.391+i*.032,
                '4d4943' if i%2 else ink,.41+i*.021,n=22)
    spindle(s,(-.544,8.098,2.971),(-.544,8.098,3.034),.328,'305059',.311,n=20)
    # Double magazine above the film gate, with the loop housed inside the bridge.
    shell(s,(-.544,8.906,1.214),(.776,.863,1.659),'393631',cut=.122)
    shell(s,(-.544,8.675,1.29),(.933,.176,1.918),'5b5349',cut=.215)
    for i in (0,1):
        z=.562+1.347*i
        center=V((-.539,9.746,z))
        name='reel'+str(i)
        s.joint(name,'press',center)
        spindle(s,center-V((.402,0,0)),center+V((.402,0,0)),.629,'353230',n=28)
        for f in (-1,1):
            p=center+V((f*.423,0,0))
            jewel(s,p,(f,0,0),.637,'686157','353230',6)
            if not s.low:
                for j in range(5):
                    q=tau*j/5
                    c=p+V((f*.122,.433*cos(q),.433*sin(q)))
                    spindle(s,c,c+V((f*.043,0,0)),.089,ink,n=9)
    s.use('press')
    # The rubber eyecup sits above the crank, clear of the hat and the collar.
    spindle(s,(-.399,8.253,.581),(-.399,8.253,.236),.146,'37332e',.101,n=20)
    spindle(s,(-.399,8.253,.263),(-.399,8.253,.177),.132,'272722',.163,n=19)
    jewel(s,(-1.074,7.882,1.601),(-1,0,0),.436,'686157',brass,6)
    # Offset the drive from the operator's cuff, with a short raised axle.
    a=(-1.257,7.879,1.601)
    b=(-1.221,6.821,1.161)
    s.rod(a,b,.096,'554d43',.132,n=11)
    spindle(s,(-1.152,7.879,1.601),(-1.349,7.879,1.601),.128,'433d36',.121,n=14)
    spindle(s,(-1.32,7.879,1.601),(-1.355,7.879,1.601),.069,brass,n=10)
    s.rod(b,(-1.812,6.809,1.155),.132,wood,n=12)
    spindle(s,(-1.786,6.809,1.155),(-1.859,6.808,1.154),.144,'686157',.147,n=16)
    spindle(s,(-1.85,6.808,1.154),(-1.872,6.808,1.154),.069,brass,n=10)
    # The lower bracket sits outside the body to leave the operator's cuff clear.
    shell(s,(-.006,7.332,1.213),(.47,.222,.344),'686157',cut=.128)
    s.rod((.146,7.296,1.21),(-.007,6.644,1.351),.133,hide,n=14)
    if not s.low:
        for end in [(.146,7.296,1.21),(-.007,6.644,1.351)]:
            spindle(s,V(end)-V((.007,.031,-.007)),V(end)+V((.007,.031,-.007)),.165,'686157',n=18)

def interview(s):
    from regalia import hanging
    s.use('pelvis')
    for f in [-1,1]:
        def tail(u,v):
            q=(.032+.259*v**1.32+u*(pi-.021-.249*v))*f
            w=.914+.597*v+.129*sin(v*2.674)
            shift=.021*sin(23*q+.917*v)+.028*cos(9*q-.336*v)
            return (w+v*shift)*sin(q),5.088-2.695*v+.092*v*cos(7*q+.711),(.742+.352*v+shift)*cos(q)+.054
        hanging(s,tail,17,33,lambda i,j:tint('ad9170',1+.099*sin(j*3+i*.134)+.056*sin(j*.967)))
        for strip in (0,.019):
            s.contour([(*tail(strip,j/19),.017) for j in range(20)],'c5a57f' if strip else '805c43',7)
        s.contour([(*tail(i/33,.989),.02) for i in range(34)],'896746',7)
    s.joint('voice','handL',(-1.64,4.84,.93))
    spindle(s,(-1.64,4.647,.93),(-1.64,5.358,.93),.097,'4d4943',.139,n=14)
    s.orb((-1.64,5.432,.93),(.252,.294,.252),'37332e',22)
    if not s.low:
        for i in range(5):
            s.loft([(5.284+.068*i,.246,.243,.933,-1.64),(5.31+.068*i,.252,.248,.933,-1.64)],iron,22)

def ensemble(s,a):
    from people import dress
    key=s.key
    if key=='journalist':
        s.origin=V((-1.756,0,-.716))
        dress(s,a)
        press(s)
        street_clothes(s)
        s.origin=V((0,0,0))
        guest=Sculpt('reporter',s.low)
        clothes=dict(family='foot',coat='jacket',hat='curls',prop='none',main='b39876',trim='d0b189')
        dress(guest,clothes)
        interview(guest)
        street_clothes(guest,True)
        compose(s,guest,'B',(1.763,0,.929),.972)
        return
    s.origin=V((-.409,0,-.183))
    dress(s,a)
    expedition(s,key,a['main'])
    s.origin=V((0,0,0))
    modern=key=='modernat';early=key=='machinegun'
    guest=Sculpt('assistant',s.low)
    guest.crew_role=key+'_loader'
    clothes=dict(family='foot',coat='pack',hat=key,prop='none',
                 main='ab8953' if early else '666449' if modern else '7c734a',trim='876d4a')
    dress(guest,clothes)
    expedition(guest,key,clothes['main'])
    compose(s,guest,'B',(.823 if early else .752,0,-3.86 if modern else -3.664),.968)
    tableau(s,key)

def field_pack(s,key,c):
    """Canvas, leather trim and two reinforced hand straps for the second figure."""
    from regalia import hanging
    front=s.key!='assistant'
    early=key=='machinegun'
    modern=key=='modernat'
    base='76512f' if early else '54513a' if modern else '5b533a'
    strap='543627' if early else '463824' if not modern else '46412f'
    worn=tint(base,1.374)
    s.use('chest')
    # The rear pockets stop inside the articulated hands. The figures touch
    # only the leather handholds, including during the loading gesture.
    def warp(x,y,z,q,i):
        a=cos(q);b=sin(q)
        r=(a**4+b**4)**(-.25)
        ripple=.037*sin(7*q+.472*i)+.019*cos(14*q+i*.264)
        return x*r+ripple*a,y+.048*sin(3*q+i*.191),-1.112+(z+1.112)*r+ripple*b
    s.loft([(5.193,.521,.254,-1.091),(5.274,.781,.462,-1.145),(5.397,.907,.613,-1.174),
            (5.584,.937,.626,-1.185),(5.858,.902,.637,-1.199),(6.14,.94,.657,-1.171),
            (6.293,.946,.648,-1.171),(6.653,.938,.649,-1.172),(6.857,.981,.637,-1.16),
            (7.044,.92,.579,-1.153),(7.287,.851,.481,-1.103),(7.443,.694,.312,-1.018)],
           base,46,.012,warp)
    def flap(u,v):
        t=2*u-1
        x=t*(.823+.128*sin(pi*v)-.173*v**6)
        return (x,7.39-.883*v+.134*t**4+.023*sin(8*u),
                -1.223-.731*sin(v*1.721)+.193*t**4-.033*sin(17*u+v))
    hanging(s,flap,6 if s.low else 14,12 if s.low else 24,worn)
    s.line([flap(i/18,1) for i in range(19)],.037,strap,8)
    for f in (-1,1):
        # Gusset, outer pocket, flap and corner studs.
        p=V((.935*f,6.234,-1.223))
        shell(s,p,(.437,1.326,.866),base,(-.091,.087*f,-.037*f),.392,1.021,.715)
        shell(s,p+V((f*.034,.342,.033)),(.461,.639,.918),worn,(-.123,.073*f,.008),.409,.933,.767)
        s.contour([(f*x,y,z,r) for x,y,z,r in [(1.114,6.749,-1.26,.046),(1.193,6.437,-1.219,.058),
                                                (1.163,6.094,-1.22,.067),(1.134,5.951,-1.216,.056)]],strap,9)
        s.orb((1.203*f,6.227,-1.236),(.046,.063,.064),brass if early else iron,10)
        path=[(.698,5.252,-1.182),(.682,5.357,-1.623),(.679,5.756,-1.829),
              (.681,6.037,-1.958),(.681,6.564,-1.966),(.682,6.785,-1.921),
              (.688,7.079,-1.715),(.701,7.392,-1.37),(.769,7.64,-.82),(.813,7.741,-.381)]
        if modern and front:
            # Stand the handhold clear of the canvas so the helper can
            # curl a gloved hand around it without entering the pack.
            path[2:6]=[(.679,5.756,-1.875),(.681,6.037,-2.249),
                       (.681,6.564,-2.249),(.682,6.785,-1.944)]
        if not front:
            path.extend([(.853,7.731,.317),(.824,7.336,.781),(.747,6.827,.886),
                         (.678,6.119,.953),(.631,5.341,.717)])
        s.contour([(f*x,y,z,.097 if i not in (3,4) else .108) for i,(x,y,z) in enumerate(path)],strap,12)
        if not s.low:
            for sign in (-1,1):
                s.line([(f*(x+.068*sign),y,z-.061) for x,y,z in path[:9]],.014,worn,6)
        for i in (2,5):
            x,y,z=path[i]
            shell(s,(f*x,y,z-.072),(.272,.113,.122),brass if early else iron,cut=.166)
            s.box((f*x,y+.005,z-.136),(.149,.051,.024),strap)
    if front:return
    # The helper carries the extra bedroll in the earlier outfits.
    if not modern:
        roll='907247' if early else '75603e'
        def cylinder(x,y,z,q,i):
            return y,7.468-x-.094*y*y,-1.161+z+.056*cos(4*q+.461*i)
        s.loft([(t,.366-.029*cos(t*10.7),.391-.043*cos(t*10.7)) for t in
               (-1.287,-1.219,-.898,-.691,-.598,-.491,-.173,.319,.523,.716,.804,1.146,1.227)],
               roll,33,.016,cylinder)
        for f in (-1,1):
            x=.646*f
            s.loft([(x-.086,.423,.446),(x+.087,.424,.449)],strap,33,.011,cylinder)
            if not s.low:
                s.contour([(f*(1.252+.028*t),7.306+(.328-.297*t)*sin(12*t),
                            -1.141+(.334-.295*t)*cos(12*t),.023)
                           for t in (i/42 for i in range(43))],strap,7)

def tableau(s,key):
    """A field vignette with wheels or a splayed tripod and a supply case."""
    early=key=='machinegun';modern=key=='modernat'
    color='585431' if early else '52513c' if not modern else '454638'
    enamel('353230','4d4943','686157',metal=.796)
    charcoal='353230'
    x=-.308;level=4.766 if modern else 4.088 if early else 3.439
    s.joint('dais','root',(x,0,2.55))
    if not modern:
        sz=1.497 if early else 1.534
        for f in (-1,1):
            cx=x+f*(1.694 if early else 2.228);z=2.669 if not early else 3.398
            c=V((cx,sz+.047,z))
            s.joint('wheel'+str(f),'dais',c)
            # Turn the tyre and the two rims as continuous, hollow rings.
            # Separate spokes leave the painted negative space on the early cart.
            def lathe(x,y,z,q,i):
                return c+V((y,z,x))
            def rim(radius,depth,gauge,shade):
                s.loft([(depth+gauge*dy,radius+gauge*dr,radius+gauge*dr)
                        for dy,dr in ((-.62,-1),(-1,-.321),(-.982,.615),(-.698,.937),(0,1),
                                      (.622,.931),(.961,.611),(1,-.19),(.94,-.73),(.62,-1),(-.62,-1))],
                       shade,69,.002,lathe)
                del s.faces[-2:]
            rim(sz-.165 if early else sz-.198,0,.209 if early else .238,
                '5a4f39' if early else '494541')
            for side in (-1,1):
                rim(sz-.331,.162*side,.092,tint(color,1.394))
                if not s.low:rim(sz-.253,.216*side,.039,'494432' if early else '46423b')
            count=11 if early else 10
            for j in range(count):
                q=tau*j/count
                def radial(scale,thick=0):
                    return c+V((thick,scale*sin(q),scale*cos(q)))
                if early:
                    base=radial(.237);end=radial(sz-.32)
                    spindle(s,base,end,.124,color,.083,n=13)
                    spindle(s,base,radial(.436),.144,tint(color,1.39),.121,n=13)
                p=radial(.457,.269*f)
                spindle(s,p,p+V((.049*f,0,0)),.063,brass if early else iron,.058,n=8)
            if not early:
                s.loft([(-.231,.433,.433),(-.108,sz-.344,sz-.344),
                        (.108,sz-.344,sz-.344),(.231,.433,.433)],color,64,.003,lathe)
                for j in range(0 if s.low else 29):
                    q=tau*j/29
                    shell(s,radial(sz-.041),(.431,.132,.173),'373433',(q-pi/2,0,.131*(-1)**j),.268)
            rim(.399,.206*f,.077,tint(color,1.197))
            spindle(s,c-V((.351,0,0)),c+V((.351,0,0)),.334,'625a42',n=22)
            jewel(s,c+V((f*.352,0,0)),(f,0,0),.281,brass if early else color,'695d41',6)
            s.use('dais')
            shell(s,(x+f*.731,.938,2.452),(.264,.394,2.704),color,(-.52,-f*.138,0))
        width=1.757 if early else 2.293
        spindle(s,(x-width,sz+.047,z),(x+width,sz+.047,z),.244,iron)
        shell(s,(x,1.857,z),(2.536,.687,1.273),color,cut=.172)
        if early:
            # Close the gap in the cast silhouette above the spoked wheels.
            shell(s,(x,2.426,3.286),(1.464,1.129,1.371),color,cut=.287,taper=.824)
            shell(s,(x,2.351,3.291),(1.613,.156,1.502),tint(color,1.233),cut=.173)
            for f in (-1,1):
                s.orb((x+.691*f,2.597,3.142),(.076,.087,.083),'9d7746',12)
    else:
        for j in range(3):
            q=j*tau/3+.237
            top=V((x,level-.371,3.1))
            low=V((x+1.826*sin(q),.197,3.019+2.17*cos(q)))
            spindle(s,low,top,.116,steel,.166,n=16)
            spindle(s,low.lerp(top,.411),top,.183,color,.201,n=14)
            shell(s,low,(.473,.268,.674),charcoal,(0,q,0))
            s.rod((x,2.179,3.013),low.lerp(top,.344),.074,iron)
        spindle(s,(x,2.127,3.017),(x,4.32,3.084),.22,iron)
    if not early and not modern:
        shell(s,(x,3.466,3.158),(4.694,3.643,.359),color,(-.241,0,0),.213,.877,.394)
        for f in (-1,1):
            for i in range(7):
                h=2.027+.482*i
                s.orb((x+f*(1.919-.029*i),h,3.723-.112*i),(.061,)*3,brass,8)
    s.joint('pivot','dais',(x,level,2.97))
    if early:
        shell(s,(x,level-.616,3.3),(1.237,1.976,1.224),color,(.017,0,0),.216,.692)
    # Solid decorative silhouette. The marks refer to the illustration only.
    shell(s,(x,level,2.224),(.942,.991,2.577),charcoal,cut=.244)
    radius=.427 if early else .602 if modern else .247
    spindle(s,(x,level,2.863),(x,level,6.007),radius,color,radius*.922,n=20)
    for d in (3.186,5.671):
        spindle(s,(x,level,d),(x,level,d+.137),radius*1.111,'686157',n=22)
    spindle(s,(x,level,5.963),(x,level,6.132),radius*1.016,iron,n=22)
    spindle(s,(x,level,6.133),(x,level,6.142),radius*.794,ink,n=24)
    for f in (-1,1):
        s.rod((x+.521*f,level-.336,1.086),(x+.594*f,level+.183,1.169),.131,wood)
    s.use('dais')
    # The cases in the three silhouettes differ in colour, proportion and location.
    bx,bz=(2.261,1.285) if early else (1.962,3.623) if modern else (1.417,4.646)
    w,h,d=(1.718,1.291,1.891) if early else (2.038,1.612,2.196) if modern else (1.974,1.514,2.149)
    case=V((x-bx,h*.5+.051,bz))
    def pt(u,v,t):return case+V((u*w,v*h,t*d))
    material='65603e' if early else '444436' if modern else '585636'
    edging='514e38' if early else '3a3931'
    pale=tint(material,1.383)
    shell(s,case,(w,h,d),material,cut=.107)
    shell(s,pt(0,.425,0),(w*1.067,h*.184,d*1.038),pale,cut=.109)
    shell(s,pt(0,.318,0),(w*1.041,h*.066,d*1.019),edging,cut=.089)
    if modern:
        for i in range(7):
            u=i*.113-.345
            shell(s,pt(u,.497,0),(.126,.154,d*.816),material,cut=.261)
    for f in (-1,1):
        t=.331*f
        shell(s,pt(0,.012,t),(w*1.062,h*1.058,.159),edging,cut=.139)
        for side in (-1,1):
            shell(s,pt(side*.523,.296,t),(.136,.252,.191),iron if not early else brass,cut=.233)
            s.rod(pt(side*.571,.314,t-.063),pt(side*.571,.314,t+.063),.048,pale,n=9)
            if not s.low:
                for v in (-.26,.176,.433):
                    s.orb(pt(.535*side,v,t),(.029,.038,.038),iron,9)
        s.contour([(*pt(-.219,.113,.487*f),.056),(*pt(-.196,.086,.573*f),.053),
                   (*pt(-.157,.067,.592*f),.048),(*pt(.156,.067,.592*f),.048),
                   (*pt(.196,.086,.573*f),.053),(*pt(.219,.113,.487*f),.056)],edging,8)
        if not s.low:
            # The rivets sit on the rounded face of the case, inboard of
            # the curved corners. Their shanks turn with the local surface.
            for u in (-.253,.253):
                rim=.5*(1-(abs(u)*2)**(2/.51))**(.51/2)
                for v in (-.364,.192):
                    s.orb(pt(u,v,(rim+.004)*f),(.041,.04,.036),iron,8)

def expedition(s,key,c):
    """A gathered field coat, loose trousers, puttees or reinforced knees."""
    from belongings import bag
    from wardrobe import fit_inseams
    modern=key=='modernat'
    early=key=='machinegun'
    hue='98754b' if early else '797044' if not modern else '797148'
    cloth=tint(hue,1.152 if not modern else 1.026)
    belt='513220' if early else '55442b' if not modern else '49442d'
    seams=tint(hue,.723)
    s.use('chest')
    # Padded shoulders and a rolled stand collar, pinched at the front.
    s.loft([(7.521,.75,.633),(7.697,.659,.546),(7.84,.622,.523),(7.917,.564,.481),
            (8.017,.545,.481)],tint(c,1.111),33,.028,lambda x,y,z,q,i:(x,y-.193*max(0,z),z))
    if modern:
        for n in range(3):
            y=6.447+.204*n
            s.contour([(-.859,y,.693,.059),(-.582,y,.853,.066),(0,y,.959,.071),
                       (.592,y,.833,.067),(.814,y,.673,.047)],seams,8)
    for f,h in [(-1,'L'),(1,'R')]:
        # Each trouser panel spans the kneecap so no cut edge opens at full flexion.
        x=f*.535
        s.use('shin'+h)
        def folds(x,y,z,q,j):
            f0=.039*cos(5*q+.973*j)+.017*cos(8*q-.619*j)
            t=.43+.56*math.exp(-((y-2.572)/.937)**2)
            y+=t*(.112*sin(3*q+.523*j)+.044*cos(6*q-j*.612)+.073*z)
            z+=t*sin(q)*f0
            if modern and z>.349 and 1.211<y<2.801:
                z-=.112*min(1,(z-.349)/.208)*math.exp(-((y-1.991)/.651)**8)
            return x+t*cos(q)*f0,y,z
        cuff=1.314 if modern else 1.869 if early else 1.742
        rows=[(cuff-.119,.366,.343,-.048),(cuff-.029,.437,.412,-.043),
              (cuff+.063,.514,.512,-.009),(cuff+.156,.535,.536,.005),
              (cuff+.221,.493,.518,.041),(2.145,.5,.531,.073),(2.287,.518,.538,.08),
              (2.369,.534,.553,.083),(2.502,.538,.557,.081),(2.629,.514,.549,.078),
              (2.752,.529,.546,.059),(2.821,.538,.563,.031),(2.934,.517,.522,.031),
              (3.079,.551,.54,.019),(3.318,.566,.594,.021),(3.535,.551,.602,.022),
              (3.901,.541,.582,-.022),(4.193,.522,.551,-.017),(4.483,.439,.493,-.023)]
        def blend(j):return min(1,max(0,(j-5)/6))
        s.loft([(y,w,d,z,f*(.533-.073*max(0,y-3.67))) for y,w,d,z in rows],
               hue,36,.026,folds,blend)
        # Low leather gaiters under wool bindings. Each wrap follows the tapered calf.
        s.loft([(.388,.413,.428,0,x),(.563,.439,.421,-.018,x),(.749,.402,.422,-.044,x),
                (1.017,.384,.421,-.062,x),(cuff-.198,.456,.474,-.047,x),
                (cuff,.441,.473,-.063,x)],belt,26,.016)
        if modern:
            for i in range(4):
                y=.652+.163*i
                s.loft([(y,.412,.461,-.048,x),(y+.077,.437,.47,-.049,x),
                        (y+.128,.399,.445,-.046,x)],tint(belt,1.152+.069*i),22,.023,
                       lambda x,y,z,q,j:(x,y+.171*z+.044*sin(3*q),z))
            shell(s,(x,2.469,.38),(.86,.741,.257),seams,(.063,0,0),.363,.918,.729)
            for i in range(3):
                s.box((x,2.355+.126*i,.502+.014*i),(.519,.059,.059),cloth,(.067,0,0))
        else:
            n=8 if early else 6
            for i in range(n):
                t=i/(n-1)
                y=.59+t*(cuff-.711)
                w=.411+.067*t+.021*sin(2.352*t)
                wrap=tint(hue,(.703 if early else .78)+.064*cos(4.192*i))
                s.loft([(y-.067,w-.038,w-.011,-.051,x),(y-.023,w,w+.03,-.054,x),
                        (y+.136,w-.006,w+.018,-.061,x),(y+.178,w-.014,w+.011,-.062,x)],
                       wrap,29,.012,lambda x,y,z,q,j:(x,y+.174*z+.046*cos(q+.41*i)+.017*sin(5*q),z))
        s.use('pelvis')
        bag(s,(1.127*f,4.586,-.105),(1.042,.859,.602),tint(belt,1.289),1.347*f)
        s.use('chest')
        for i in range(2 if not early else 1):
            x=f*(.392+.474*i)
            rot=(.164,.461*f,.061*f)
            p=V((x,5.787,.869-.261*i))
            shell(s,p,(.471,.781,.386),tint(hue,.786),rot,.369,.984,.66)
            shell(s,p+V((f*.045,.162,.11)),(.501,.398,.334),cloth,rot,.348,.912,.608)
            s.orb(p+V((f*.094,.066,.232)),(.054,.054,.059),brass if early else '393834',9)
    s.use('pelvis')
    fit_inseams(s)
    # Flared coat hem behind the rear hand, ending above the knee fold.
    def flare(x,y,z,q,j):
        k=(5.082-y)*.93
        return x+k*.047*sin(5*q),y+k*(.063*cos(6*q)+.211*max(0,z)),z+.061*cos(7*q+.414*j)*k
    s.loft([(3.709,1.252,.881,-.157),(3.81,1.281,.957,-.142),(4.241,1.236,.926,-.092),
            (4.582,1.148,.853,-.038),(4.927,1.083,.753)],c,39,.022,flare)
    s.loft([(3.738,1.266,.919,-.157),(3.816,1.301,.974,-.139)],seams,38,.024,flare)
    s.loft([(4.768,1.092,.786),(4.898,1.109,.819),(5.073,1.083,.794)],belt,33,.009)
    shell(s,(0,4.913,.818),(.364,.247,.084),brass if early else iron,cut=.124)
    field_pack(s,key,c)

def satchel(s,guest):
    """A slung bellows bag. The flap, gussets and straps follow a single tilted frame."""
    from regalia import hanging
    leather='80512f' if guest else '876643'
    w,h,d=(1.512,1.18,.641) if guest else (1.72,1.464,.746)
    tilt=Euler((.084,-1.112,-.273 if guest else -.221),'YZX').to_matrix()
    center=V((-1.312,4.893 if guest else 4.809,.162))
    def p(x,y,z):
        return center+tilt@V((w*x,h*(y-.072*x*x),d*(z+.089*y-.113*x*x)))
    def curve(x,y,z,q,j):
        squircle=(cos(q)**6+sin(q)**6)**(-1/6)
        return p(x*squircle,y,z*squircle+.022*sin(q*7+j))
    s.loft([(-.48,.384,.302),(-.436,.472,.421),(-.376,.49,.458),(-.211,.491,.477),
            (-.117,.48,.44),(.089,.491,.464),(.271,.462,.441),(.424,.456,.32)],
           leather,42,warp=curve)
    light=tint(leather,1.239)
    deep=tint(leather,.621)
    def flap(u,v):
        f=u*2-1
        x=(.454+.025*sin(v*pi)-.071*v**11)*f
        b=min(1,v/.319)
        y=.349+.151*sin(pi*b)-.771*max(0,v-.319)+.073*f**6-.016*cos(4*x)
        z=-.249+.753*sin(b*pi*.5)+.048*sin(v*pi)-.101*f**8
        return p(x,y,z)
    hanging(s,flap,9 if s.low else 21,8 if s.low else 22,light)
    for side in [0,1]:
        s.contour([(*flap(side,i/13),.019) for i in range(14)],deep,7)
    for v in ([1] if s.low else [1,.952]):
        s.contour([(*flap(i/22,v),.019 if v==1 else .008) for i in range(23)],deep if v==1 else light,7)
    for f in (-1,1):
        # Side folds under the flap, stitched down from the strap attachment.
        s.contour([(*p(f*x,y,z),r) for x,y,z,r in [
            (.447,-.345,-.203,.028),(.489,-.358,.159,.029),(.483,-.272,.316,.032),
            (.467,.087,.286,.028),(.439,.297,.131,.021)]],deep,7)
        def tab(u,v):
            return p(.316*f+(u-.5)*(.113-.059*v**6),.156-.502*v,.55-.127*v**4)
        hanging(s,tab,5,3,deep)
        def corner(j):
            return p(.316*f+(-.077,.077,.077,-.077)[j%4],(-.076,-.076,.043,.043)[j%4],.581)
        for i in range(4):
            s.rod(corner(i),corner(i+1),.016,brass,n=7)
        s.rod(corner(0).lerp(corner(1),.5),p(.316*f,.066,.602),.012,'b89357',n=7)
        if s.low:continue
        for i in range(6):
            s.rod(p(f*.316+.044,-.025+.031*i,.571),p(f*.316+.044,-.012+.031*i,.57),.005,light,n=5)
    if not s.low:
        for x in (-.203,.203):
            s.rod(p(x,.315,.531),p(x,.298,.57),.025,brass,n=9)
    return p(-.352,.287,-.127),p(.361,.285,-.166)

def street_clothes(s,guest=False):
    """Notched lapels, belted gabardine and a soft-shouldered tweed suit."""
    from regalia import hanging
    s.use('chest')
    hue='ad9070' if guest else '695548'
    seam=tint(hue,.773)
    light=tint(hue,1.223)
    def front(x,y):
        depth=.701+.258*math.exp(-((y-6.934)/.792)**2)+.09*math.exp(-((y-5.721)/.223)**2)
        return depth*sqrt(max(.07,1-(x/1.332)**2))+.049-.61*max(0,y-7.62)
    # White collar and the placket between lapels.
    def yoke(u,v):
        x=(2*u-1)*(.432-.358*v)
        y=8.043-1.648*v
        return x,y,front(x,y)+.032
    hanging(s,yoke,14,8,'e6d8bb')
    for f in [-1,1]:
        def cut(u,v):
            x=f*(.424*(1-v)+.068*v+(.219+.046*f+.23*sin(v*pi))*u)
            y=8.046-1.968*v+.037*f*sin(v*pi)-.186*u*(1-v)
            z=front(x,y)+.064+.043*sin(u*pi)+.017*f
            return x,y,z
        def panel(u,v):
            x,y,z=cut(u,v)
            return x,y-.111*max(0,u-.37)**.826+.021*sin(8*v),z
        hanging(s,panel,18,9,lambda i,j:tint(hue,1.118+.108*cos(i*.358)+.018*j))
        for u in (0,1):
            s.contour([(*panel(u,i/18),.014+.012*(1-u)) for i in range(19)],light if not u else seam,7)
        def collar(u,v):
            x=f*(.312+.441*u-.118*v)
            y=8.046-.319*u-.206*v-.231*v*(1-u)
            return x,y,front(x,y)+.164-.043*v
        hanging(s,collar,6,9,'ded1b8' if guest else '816854')
        s.contour([(*collar(i/9,1),.018) for i in range(10)],light,8)
        # A shallow curved welt follows each hip and ends flush with the coat.
        def welt(u,v):
            x=f*(.438+.592*u)
            y=5.663-.147*u+.069*v
            return x,y,front(x,y)+.041-.309*v**3
        hanging(s,welt,3,8,seam)
        s.contour([(*welt(i/8,.026),.027) for i in range(9)],light,6)
        if not guest and f<0:continue
        for i in range(3):
            x=f*(.219 if guest else .034)
            y=5.569+i*.418
            z=front(x,y)+.081-.119*max(0,1-(y-5.569)/.722)
            s.rod((x,y,z-.146),(x,y,z-.014),.032,seam,n=7)
            s.orb((x,y,z),(.055,.055,.037),'473129',12)
            s.orb((x-.009,y+.012,z+.023),(.039,.039,.018),tint(hue,1.176),9)
    if not guest:
        s.contour([(0,7.864,.783,.092),(-.043,7.667,.947,.113),(-.037,7.424,1.033,.066),
                   (-.013,6.847,1.06,.101),(-.013,6.558,.962,.041)],'41312d',10)
    else:
        s.use('pelvis')
        s.loft([(4.865,1.025,.806),(5.102,1.065,.822),(5.164,1.029,.787)],'745237',32,.008)
        shell(s,(.191,4.994,.829),(.387,.299,.111),'956f47',cut=.283)
        shell(s,(.191,4.994,.891),(.271,.166,.057),'553829',cut=.239)
    s.use('pelvis')
    aft,fore=satchel(s,guest)
    # Continuous handle around the back, over the right shoulder and under the lapel.
    s.use('chest')
    path=[aft,(-1.116,5.445,-.419),(-.781,5.592,-.614),(-.181,6.116,-.748),(.399,7.016,-.759),
          (.739,7.651,-.493),(.84,7.861,-.043),(.874,7.817,.317),(.76,7.514,.816),
          (.539,7.138,1.02),(.117,6.57,1.082),(-.29,6.013,.967),(-.738,5.58,.827),(-.975,5.394,.667),fore]
    def strap(u,v):
        i=round(v*(len(path)-1))
        x,y,z=path[i]
        t=u-.5
        return x+.194*t,y+.142*t*(1 if i<6 else -1),z+.084*t*sin(i*.587)
    hanging(s,strap,len(path)-1,3,'603d29')
    for u in (0,1):s.contour([(*strap(u,i/(len(path)-1)),.016) for i in range(len(path))],'98734e',6)
    if not guest:
        # The pressed crease travels through a weighted knee into the break
        # above the shoe. Do not turn a bent trouser leg into two tubes.
        for f in [-1,1]:
            s.use('shin'+('L' if f<0 else 'R'))
            sections=[(.287,.397,.514,.042),(.336,.461,.589,.042),
                      (.521,.472,.573,.014),(.612,.527,.579,.043),(.773,.481,.507,.039),
                      (.886,.492,.516,.021),(1.149,.429,.452,-.016),(1.763,.457,.479,.016),
                      (2.057,.493,.501,.065),(2.301,.476,.515,.043),(2.415,.452,.497,.067),
                      (2.53,.483,.525,.066),(2.661,.457,.516,.074),(2.798,.491,.52,.054),
                      (3.216,.521,.54,.021),(3.638,.553,.585,-.009),
                      (4.101,.545,.594,-.041),(4.583,.484,.571,-.021)]
            def crease(x,y,z,q,j):
                edge=math.exp(-((x-.535*f)/.086)**2)
                z+=edge*(.023 if z>0 else -.016)
                ripple=.077*math.exp(-((y-2.48)/.492)**2)+.047*math.exp(-((y-.694)/.28)**2)
                y+=ripple*sin(2*q+j*.725)
                if j<3:y+=.123*max(0,z)+.037*cos(2*q)
                return x,y,z+.043*sin(5*q-.174*j)+.19*ripple*cos(5*q+j)
            s.loft([(y,w,d,z,f*(.532-.03*max(0,y-2.968))) for y,w,d,z in sections],
                   '685243',42,.011,crease,lambda j:max(0,min(1,(j-7)/6)))
    s.use('root')
