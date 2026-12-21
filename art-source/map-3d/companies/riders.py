"""Profile pieces for the riders, built in the same hand and saddle frame."""
from weave import *

def uniform(s,a):
    c,t,k=a['main'],a['trim'],s.key
    l,o,r,b=s.loft,s.orb,s.rod,s.box
    s.use('head')
    if k=='camelrider':
        # Turn the trailing ends of the standard turban under the violet
        # scarf. Leave the ears, hair and raised band on the brow alone.
        head=s.bones['head'][2]
        for i,joints in enumerate(s.joints):
            if joints[0]!=head:continue
            # Each section is individually shaded. Identify the violet
            # cloth by hue, not by its absolute brightness.
            red,green,blue=s.colors[i]
            if blue<1.28*max(red,green):continue
            p=(V(vec(s.xyz[i]))-s.origin)/s.size
            if p.z>-.079 or p.y>8.831:continue
            tuck=max(0,min(1,(8.831-p.y)/1.147))
            p.x*=1-.407*tuck
            p.y+=.467*tuck*tuck
            p.z+=.139*tuck
            s.xyz[i]=blender(s.origin+p*s.size)
    if k=='mamluk_knight':
        enamel('958266','827968','77674e',metal=.903)
        l([(9.147,.816,.88),(9.362,.792,.836),(9.611,.696,.723),(9.823,.513,.583),
           (9.991,.374,.418),(10.227,.177,.191),(10.33,.087,.113)],'958266',34,.023)
        for j in range(11):
            q=tau*j/11
            s.line([(w*sin(q),y,d*cos(q)) for y,w,d in ((9.33,.811,.854),(9.639,.679,.72),
                    (9.906,.474,.524),(10.187,.239,.268),(10.32,.088,.125))],.021,'77674e',7)
        spindle(s,(0,10.242,0),(0,10.72,0),.156,brass,.038,n=16)
        for j in range(3):
            y=9.204+.126*j
            l([(y-.052,.769,.825),(y+.046,.943,.966),(y+.191,.886,.933),
               (y+.236,.806,.825)],tint(c,.994+.096*j),36,.027,
               warp=lambda u,v,w,q,i:(u,v-.053*w+(.146 if j==0 else -.164)*u+.029*cos(q*4),w))
        jewel(s,(0,9.341,.948),(0,0,1),.127,brass,gold,7)
        # A layered wrap beneath the conical helmet hangs in a soft cowl.
        for m in range(3):
            y=9.134+.102*m
            w=.769+.024*m
            l([(y,w,w+.024),(y+.068,w+.031,w+.073),(y+.169,w-.026,w+.022)],
              tint('ddcca3',.951+.094*m),37,.012,
              warp=lambda x,y,z,q,i:(x,y+.085*z-.072*abs(x)+.068*x*cos(3*m),z))
        for f in (-1,1):
            def amice(u,v):
                # Gather the headcloth into the standing collar. The short
                # nape clears the drape even as the head turns in the saddle.
                angle=1.016+2.157*u
                q=.058*cos(17.731*u-5.526*v)+.046*sin(8.231*u+2.578*v)
                # Draw each lower fold inward where it slips under the
                # shoulder plates, with a shorter return over the cloak.
                tuck=max(0,(v-.337)/.663)**2
                w=.768+.242*v+.137*sin(v*pi)+q-.354*tuck
                x=f*w*sin(angle)
                y=9.314-1.593*v+.137*u*v+.043*cos(11.49*u+1.734*v)
                z=(.951+.217*v+q-.334*tuck)*cos(angle)-.044-.057*u*v
                return x,y,z
            hanging(s,amice,17,27,lambda i,j:tint('124832',.972+.212*cos(1.178*j-.383*i)))
            for m in range(4):
                u=.099+.196*m
                s.contour([(*amice(u+.061*sin(i/11*pi),i/11),.057-.031*cos(pi*i/5.5)) for i in range(12)],
                          tint('15583e',.832+.117*m),9)
            s.line([amice(.042,k/17) for k in range(18)],.041,'527051',7)
        for f in (-1,1):
            s.contour([(f*.579,9.163,-.262,.252),(f*.716,8.754,-.293,.237),
                       (f*.666,8.277,-.316,.209),(f*.587,8.006,-.362,.106)],c,15)
    if k=='knight':
        # One enclosing sallet. Trim and visor share the curved brow surface.
        enamel('878887','76787b','aeb1b2',metal=.957)
        l([(7.781,.637,.618,-.089),(8.107,.791,.726,-.138),
           (8.454,.867,.821,-.091),(8.879,.888,.97,-.014),
           (9.278,.891,.962),(9.607,.751,.842),
           (9.833,.566,.667),(9.984,.268,.384),(10.014,.095,.149)],'878887',38)
        def plane(q,h):
            u=max(0,min(1,(h-8.039)/.837))
            # The lower plane narrows under the jaw and folds on the midline.
            return ((.777+.132*u)*sin(q),h-.048*cos(q)-.057*abs(sin(q)),
                    .082+(.786+.186*u)*cos(q)+.183*max(0,cos(q))**8)
        def front(u,v):
            return plane((.5-u)*3.036,8.056+1.045*(1-v)-.131*sin(pi*u)*v)
        hanging(s,front,12,38,'aeb1b2')
        def sight(u,v):
            q=(.5-u)*2.519
            x,y,z=plane(q,8.891+.183*(1-v))
            return x*1.028,y+.018*sin(pi*u),z+.052
        hanging(s,sight,3,25,ink)
        for v in (0,1):
            s.line([sight(i/33,v) for i in range(34)],.025 if v else .036,'76787b' if v else silver,9)
        # Keep the broad silver face from the painting. The narrow eye slit
        # and turned, riveted cheek edge carry the silhouette.
        for v in (.956,1):s.line([front(i/36,v) for i in range(37)],.034 if v==1 else .018,silver,8)
        s.line([front(.5,k/17) for k in range(18)],.044,'aeb1b2',9)
        for f in (-1,1):
            for j in range(5):
                p=V(plane(f*(.712+j*.144),8.292+.053*j))
                p+=V((.023*f,0,.031))
                o(p,(.028,.029,.031),'76787b',7)
            s.line([(.831*f,8.866,.362),(.869*f,9.137,.267),(.828*f,9.322,.099),
                    (.817*f,9.491,-.147),(.723*f,9.534,-.396)],.024,brass,7)
            jewel(s,(.887*f,8.982,.28),(f,0,.193),.163,brass,silver)
            s.line([(.331*f,9.624,.754),(.368*f,9.846,.389),(.394*f,9.933,.072),
                    (.423*f,9.766,-.483),(.473*f,9.489,-.714)],.026,silver)
        s.contour([(0,9.125,.959,.064),(0,9.538,.912,.071),(0,9.899,.622,.109),
                   (0,10.054,.16,.12),(0,10.052,-.237,.107),(0,9.784,-.751,.102),
                   (0,9.398,-.967,.038)],silver,11)
        s.use('chest')
        for i in range(4):
            y=7.671+.125*i;w=1.163-i*.125
            l([(y-.056,w,w*.884),(y+.062,w+.022,w*.906),(y+.177,w-.095,w*.834)],
              '264568' if i%2 else '51637c',31)
        s.use('chest')
        sash(s,'293a54',1,.264,'b99452',.094)
        s.use('head')
    if k in ('knight','camelrider','mandekalu_cavalry'):
        s.use('handL')
        # Backing pad and leather grip share the posed palm with the reins.
        grip=V((-1.639,4.836,1.014))
        spindle(s,grip+V((0,-.359,0)),grip+V((0,.368,0)),.094,hide,n=14)
        for f in (-1,1):
            p=grip+V((0,f*.35,0))
            q=V((-1.633,4.873+f*.406,1.393))
            s.contour([(*p,.095),(*(p.lerp(q,.35)+V((0,.049*f,0))),.117),
                       (*q,.136)],brass if k=='knight' else hide,10)
            x=-1.521+.433*f
            s.contour([(x,4.152,1.362,.062),(x,4.657,1.297,.095),
                       (x,5.616,1.294,.098),(x,6.093,1.353,.069)],'8b512d',9)
            if not s.low:
                for i in range(3):
                    q=p-V((0,f*i*.055,0))
                    spindle(s,q,q-V((0,f*.027,0)),.101,leather,n=10)
        for n,col in enumerate(['4b2618',brass,'674026' if k=='camelrider' else '683e24' if k=='mandekalu_cavalry' else '625145']):
            off=1.337+n*.117
            spindle(s,(-1.521,5.131,off),(-1.521,5.131,off+.137),1.264-n*.084,col,n=32)
        jewel(s,(-1.521,5.131,1.723),(0,0,1),.488,brass,iron,8)
        for j in range(12):
            q=j*tau/12
            jewel(s,(-1.521+.989*cos(q),5.131+.989*sin(q),1.729),(0,0,1),.111,brass,gold)
        s.use('head')
    if k in ('cuirassier','hetairoi','mandekalu_cavalry'):
        enamel('b9893c','816236',metal=.897)
        l([(9.141,.784,.773),(9.275,.822,.884),(9.544,.686,.756),
           (9.792,.547,.61),(9.981,.282,.336),(10.08,.168,.221)],'867964' if k=='cuirassier' else 'b9893c',32,.019)
        l([(9.132,.847,.879),(9.277,.832,.907)],brass,32)
        for f in [-1,1]:
            shell(s,(.624*f,8.766,.368),(.163,.883,.419),'816236',(.191,.397*f,.152*f),.214,.76)
            jewel(s,(.737*f,8.996,.561),(f,0,.541),.127,brass,'562c1c')
        if k=='cuirassier':
            for j in range(-3,4):
                x=.068*j
                s.contour([(x,9.934,.274,.137),(x,10.42,.346,.179),
                       (x,10.691,-.22,.194),(x,10.603,-.88,.18),
                       (x,10.16,-1.323,.162),(x,9.373,-1.54,.151),
                       (x,8.673+.093*j,-1.736,.016)],tint('171820',1.054+.193*cos(j)),9)
        elif k=='mandekalu_cavalry':spindle(s,(0,9.698,0),(0,10.383,.016),.197,brass,.024,n=16)
    if k in ('camelrider','mandekalu_cavalry'):
        for j in range(4):
            y=8.012+.162*j
            l([(y-.166,.479,.654,.063),(y+.039,.682,.744,.073),(y+.174,.637,.732,.068)],tint(c,.91+.137*j),28,.026,
              warp=lambda x,y,z,q,n:(x,y-.176*z+.054*sin(3*q),z))
        brocade(s,(0,.864,0,.891),9.147,9.328,c,t,19,.087)
        for f in [-1,1]:
            s.contour([(f*.619,9.284,-.296,.247),(f*.773,8.578,-.468,.313),
                       (f*.634,8.219,-.528,.186),(f*.566,7.982,-.633,.091)],c,14)
    if k=='cossack':
        # Soft felt crown over a sloping, irregular ring of curled fleece.
        hat_start=len(s.xyz)
        def bias(x,y,z,q,i):return x-.109*(y-9.337),y+.073*x+.052*z-.064*cos(q*3),z-.163*(y-9.219)
        l([(9.248,.698,.785),(9.32,.824,.834),(9.865,.858,.883),
           (10.022,.788,.799),(10.117,.633,.662)],'352628',39,.044,warp=bias)
        l([(9.914,.774,.772),(10.081,.757,.761),(10.146,.422,.399),
           (10.187,.179,.216)],'492427',29,.023,warp=bias)
        n=23 if s.low else 48
        for j in range(n):
            q=tau*j/n
            x=sin(q);z=cos(q)
            bottom=9.174+.024*sin(3.217*j)
            knots=[]
            for i,r in enumerate([.056,.094,.109,.105,.087,.069,.036]):
                v=i/6
                y=bottom+v*(.857-.122*cos(3*q))
                turn=q+.036*sin(8*v+.918*j)
                w=.78+.052*sin(4.314*v)+.027*cos(j*3.729)
                p=bias(w*sin(turn),y,(w+.025)*cos(turn),q,i)
                knots.append((*p,r*(1.19 if s.low else .863)))
            s.contour(knots,tint('362a27',.715+.364*cos(j*4.152)+.21*sin(j*3.13)),8)
        s.surface[hat_start:]=[8]*(len(s.xyz)-hat_start)
    if k=='courser':
        l([(9.116,.829,.849),(9.343,.819,.89),(9.59,.671,.76),(9.881,.392,.448),
           (10.084,.136,.132)],'777674',26)
        l([(9.138,.862,.892),(9.237,.891,.906)],brass,24)
    if k=='keshig':
        l([(9.173,.783,.802),(9.226,.935,.967),(9.453,.806,.802),
           (9.716,.551,.561),(9.993,.283,.311),(10.19,.1,.123)],iron,30,.019)
        l([(9.162,.826,.826),(9.212,.934,.902),(9.343,.944,.912)],hide,34,.036)
        for j in range(-3,4):
            x=.054*j
            s.contour([(x,10.021,0,.121),(x,10.431,-.339,.178),(x,10.58,-.763,.226),
                       (x,10.455,-1.262,.212),(x,10.126,-1.749,.163),
                       (x,9.797+.065*sin(5*j),-1.986,.031)],tint('762426',1.073+.232*cos(5*j)),10)
    s.use('chest')
    if k in ('courser','hetairoi'):
        sash(s,hide,-1,.152,t,.047)
    if k=='mandekalu_cavalry':
        l([(5.069,1.143,.873),(5.58,1.129,.922),(6.125,1.279,.927),(6.735,1.437,1.034),
           (7.392,1.335,.979),(7.702,.838,.67)],'333244',30)
        for j in range(6):
            y=5.112+.349*j
            brocade(s,(0,1.168+j*.049,0,.926+.027*j),y,y+.153,'46414a',t,18,.036)
    if k in ('mamluk_knight','keshig','courser','xuanjia_knight'):
        for j in range(7):
            y=5.273+j*.318;w=1.184+.054*j
            l([(y,w,.92),(y+.059,w+.022,.942),(y+.304,w-.023,.918)],'777674' if k=='mamluk_knight' else '454349' if k=='keshig' else iron,28)
            if not s.low:
                for i in range(-6,7):
                    q=i*.208
                    o(((w+.026)*sin(q),y+.138,.946*cos(q)),(.044,.036,.032),t,7)
    if k=='keshig':
        # A single case rests on the rider's right hip. The fletching reads
        # behind the elbow in profile and clears the moving shoulder.
        s.use('pelvis')
        a0=V((1.673,3.584,-.367))
        d=V((.152,.728,-.642)).normalized()
        for t0,t1,w,color in ((0,2.205,.386,hide),(.055,.153,.419,brass),
                              (1.79,1.888,.443,'80533b'),(2.,2.201,.461,hide),(2.087,2.157,.462,brass)):
            spindle(s,a0+d*t0,a0+d*t1,w,color,w*1.053,.77,19)
        for j in range(7):
            u=(j-3)*.107
            shaft=a0+d*2.123+V((u,.114*cos(j*3.811),.087*cos(j*3.811)))
            b=shaft+V((.141+u*.461,.682+.121*sin(j*3.111),-.756-.075*j))
            spindle(s,shaft,b,.032,wood,.04,n=7)
            spindle(s,b-d*.392,b,.089,tint('d7bf9c',.957+.168*cos(j)),.041,.689,n=8)
    s.use('pelvis')
    if k in ('cavalry','cuirassier','cossack','hetairoi'):
        shell(s,(-1.277,4.459,-.629),(.689,.756,.894),hide,(.016,.239,.012))
        jewel(s,(-1.653,4.485,-.763),(-1,0,.157),.139,brass,gold)
        for y,z in [(4.589,.076),(4.188,-.127)]:
            s.contour([(-1.025,4.931,-.363,.115),(-1.526,4.783,z-.116,.102),
                       (-1.836,y,z,.122),(-1.229,y-.152,z-.291,.112)],hide,9)
            spindle(s,(-1.821,y-.073,z-.035),(-1.811,y+.037,z+.019),.181,brass,n=14)
        s.contour([(-1.808,4.763,.171,.136),(-1.877,3.713,-.273,.157),
                   (-1.891,2.574,-.797,.129),(-1.837,1.621,-1.399,.072)],'373638',14)
        spindle(s,(-1.808,4.69,.132),(-1.773,5.26,.416),.091,hide)
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('shin'+h)
        x=1.46*f;hue=steel if k=='knight' else '332721' if k in ('cavalry','cuirassier','cossack') else hide
        l([(.964,.341,.363,.57,x),(1.256,.384,.394,.566,x),(1.477,.352,.432,.545,x),
           (2.057,.408,.436,.568,x),(2.652,.439,.448,.723,x),(2.808,.496,.502,.781,x)],hue,24,.027)
        for y in (1.162,2.637):
            l([(y,.452,.467,.581 if y<2 else .733,x),(y+.139,.464,.487,.591 if y<2 else .765,x)],brass if k=='knight' else tint(hue,1.297),21)
        if k in ('camelrider','mandekalu_cavalry','han_cavalry','xuanjia_knight','mamluk_knight'):
            s.use('thigh'+h)
            for i in range(4):
                y=3.227+.348*i
                v=.681-.138*i
                u=x*(.96-i*.109)
                l([(y,.583,.672,v,u),(y+.086,.643,.718,v,u),(y+.429,.618,.704,v-.081,u-.092*f)],c if k not in ('mamluk_knight','xuanjia_knight') else iron,24,.019)
                l([(y,.629,.718,v,u),(y+.065,.646,.733,v,u)],t,22)
        s.use('foot'+h)
        if k not in ('han_cavalry','hetairoi'):
            # The stirrup moves with the rider's boot throughout the stride.
            s.line([(x+f*xi,y,.967+.184*(1.734-y)) for xi,y in [
                (-.434,.714),(-.483,1.18),(-.296,1.538),(0,1.774),(.301,1.511),(.481,1.204),(.455,.734)]],.055,brass,9)
            shell(s,(x,.719,1.148),(1.047,.111,.389),iron,cut=.21)
            s.use('shin'+h)
            s.line([(x,1.72,.967),(x+f*.432,2.237,.963),(x+f*.444,2.891,.849)],.064,hide,9)
            s.use('thigh'+h)
            s.line([(x+f*.431,2.864,.829),(x+f*.456,3.373,.783),
                    (x+f*.113,3.952,.644),(f*1.094,4.44,.513)],.073,hide,9)
        if k in ('knight','xuanjia_knight','han_cavalry','mamluk_knight'):
            s.use('thigh'+h)
            silvered=k in ('knight','mamluk_knight')
            o((x,3.087,1.283),(.467,.431,.244),steel if silvered else iron,21)
            jewel(s,(x+.369*f,3.066,1.171),(f,0,.337),.195,brass,silver if silvered else iron)
            s.use('foot'+h)
            for j in range(4):
                shell(s,(x,1.147-.05*j,.949+j*.151),(.789,.163,.24),steel if silvered else iron,(.227,0,0),.331)
        if k in ('cuirassier','mandekalu_cavalry'):
            s.use('arm'+h)
            for j in range(1 if k=='cuirassier' else 3):
                y=6.373+j*.26
                l([(y,.538,.549,0,1.432*f),(y+.073,.533,.561,0,1.428*f)],t,20,.024)
    if 'held' in s.bones and k in ('han_cavalry','xuanjia_knight'):
        s.use('held')
        if k=='han_cavalry':
            for i in range(7):
                q=tau*i/7
                s.contour([(-1.641,10.288,.931,.107),(-1.641+.198*cos(q),9.698,.937+.236*sin(q),.151),
                           (-1.579+.338*cos(q),8.838+.181*cos(i),.868+.324*sin(q),.047)],'b51c18')
        else:
            s.joint('tassel','held',(1.64,9.708,.919))
            s.joint('pennon','tassel',(1.64,8.947,-1.277))
            start=len(s.xyz)
            def wave(u,v):
                return (1.644+.266*sin(u*8)*u,9.803-u*1.572-v*(1.099-.259*u)+.18*sin(u*7),.937-u*(4.371-.363*sin(v*12)))
            hanging(s,wave,7,23,lambda i,j:tint('8f171e',.926+.151*sin(j*1.947+.171*i)))
            for j in range(4 if s.low else 11):
                def ribbon(u,v):
                    a0,b0,d=wave(u,(j+.893*v)/11)
                    return a0+.123*sin(u*5+j*1.837)*u,b0-.654*u*u-.164*u*cos(8*u+j),d-.219*u*sin(4*j)
                hanging(s,ribbon,2,21,tint('89201e',1.082+.217*cos(5.171*j)))
            for edge in (0,1):s.line([wave(i/14,edge) for i in range(15)],.034,t)
            # The attachment remains rigid. The folded end lags the standard.
            for index in range(start,len(s.xyz)):
                x,y,z=(V(vec(s.xyz[index]))-s.origin)/s.size
                u=max(0,min(1,(.937-z)/4.37))
                weight=round(255*max(0,min(1,1.589*(u-.314))))
                s.weights[index]=(weight,255-weight,0,0)

    investiture(s,a)
    if k in ('knight','mamluk_knight','camelrider'):mounted_mail(s,k)
    if k in ('cavalry','cuirassier','courser','cossack'):riding_coat(s,k)
    if k in ('han_cavalry','xuanjia_knight','keshig','mandekalu_cavalry'):harness(s,k)
    if k in ('xuanjia_knight','keshig','mamluk_knight'):seat_boots(s)

def seat_boots(s):
    """Tuck the calf under the knee and carry the boot, iron and pivots together."""
    # The leg fitter opens the thighs to clear the widest part of the saddle.
    # Below that line the barrel tapers away, especially under the short rug.
    tuck,rise,reach={'xuanjia_knight':(.19,.035,.114),
                     'keshig':(.25,.152,.216),
                     'mamluk_knight':(.103,.064,.087)}[s.key]
    sides={s.bones[part+h][2]:f for part in ('shin','foot','thigh') for f,h in [(-1,'L'),(1,'R')]}
    def bend(p,f):
        y=(p.y-s.origin.y)/s.size
        calf=max(0,min(1,(3.07-y)/1.736))
        knee=max(0,min(1,(4.475-y)/1.37))
        # Preserve the knee-to-ankle height used to scale the hand targets.
        return p+s.size*V((-f*tuck*calf,rise*knee,reach*(knee-.72*calf)))
    for i,(idx,_,_,_) in enumerate(s.joints):
        if idx in sides:s.xyz[i]=blender(bend(V(vec(s.xyz[i])),sides[idx]))
    for name,(base,p,idx) in s.bones.items():
        if idx in sides:s.bones[name]=base,bend(p,sides[idx]),idx

def lining(s,panel,cloth,binding,f):
    """Fold the top of the moving skirt back under the belt."""
    def lip(u,v):
        outer=V(panel(u,.019))
        inner=V((.778*f,4.883,.737*sin((u-.5)*2.482)))
        return outer.lerp(inner,v)+V((0,.083*sin(v*pi),0))
    hanging(s,lip,4,19,lambda i,j:tint(cloth,.723+.117*sin(j*1.31)))
    s.line([lip(i/22,.06) for i in range(23)],.056,binding,7)
    if not s.low:
        for i in range(5):
            a=lip(.115+.186*i,.134)
            s.orb(a,(.062,.052,.062),brass,7)

def harness(s,k):
    """Laced riding armour, scale skirts and shoulder protection."""
    from inlay import weave
    han=k=='han_cavalry';xuan=k=='xuanjia_knight';steppe=k=='keshig'
    lamellar=han or xuan
    silk='a32018' if han else 'a5251b' if xuan else '425369' if steppe else '244266'
    ground='3a2c2a' if han else '27282b' if xuan else '634b39' if steppe else '364567'
    l=s.loft
    s.use('chest')
    tag='han' if han else 'black_guard' if xuan else 'steppe' if steppe else 'indigo'
    def plackart(u,v,amount=0):
        q=(u-.5)*3.12
        w=(1.655 if lamellar else 1.613)-.294*v+.043*amount
        d=(1.334 if lamellar else 1.123)-.124*v+.047*amount
        return w*sin(q),7.542-2.389*v+.072*sin(q*2),d*cos(q)+.11
    weave(s,tag,plackart,ground,'be9052',53,39,True)
    # Turn the binding from the sides onto the chest to keep it visible
    # from both the map camera and the closer portrait angle.
    for j in range(7):
        v=j/6
        s.line([plackart(i/34,v,1.07) for i in range(35)],.036 if j in (0,6) else .016,
               silk if j in (0,6) else '463326',6)
    for f in (-1,1):
        for j in range(3 if lamellar else 1):
            u=.5+f*(.172+.094*j)
            s.line([plackart(u,i/12,1.08) for i in range(13)],.022,'604327',6)
            if not s.low:
                for n in range(6):
                    p=plackart(u,(n+.5)/6,1.164)
                    s.orb(p,(.042,.044,.047),brass if xuan else gold,7)
        s.use('chest')
    def sling(u,v):
        return plackart(.209+.556*v+(u-.5)*(.078 if not lamellar else .059),v,1.919)
    hanging(s,sling,18,4,hide if steppe else '8d261e' if lamellar else '9e612d')
    for u in [0,1]:s.line([sling(u,i/22) for i in range(23)],.024,'351d12' if xuan else brass,6)
    jewel(s,sling(.56,.606),(.236,.11,1),.147,brass,gold,5)
    if lamellar:
        def neck(u,v):
            q=u*tau
            w=1.057+.265*v+.054*sin(3*pi*v+q)
            return (w*sin(q),7.929-.687*v+.117*sin(q)-.188*cos(q),w*cos(q)+.17)
        hanging(s,neck,8,37,lambda i,j:tint(silk,.957+.171*cos(i*1.63+j*.318)))
        s.line([neck(i/32,.929) for i in range(33)],.038,brass,6)
        s.use('head')
        l([(9.258,.816,.876),(9.418,.794,.859),(9.769,.562,.654),(10.008,.21,.314)],
          '302e2a',33,.018)
        for j in range(9):
            a=tau*j/9
            s.line([(w*sin(a),y,d*cos(a)) for y,w,d in
                    ((9.322,.849,.92),(9.512,.773,.819),(9.779,.581,.671),(10.044,.177,.252))],
                    .037 if j==0 else .021,gold if han else brass,6)
        if xuan:
            spindle(s,(0,9.972,0),(0,10.319,0),.193,brass,.037,n=15)
            jewel(s,(0,9.373,.89),(0,.213,1),.163,gold,brass)
            # The iron cheek lames open at the jaw, revealing a scarlet lining.
            for f in (-1,1):
                for j in range(3):
                    def guard(u,v):
                        q=.904+1.956*u+.139*v
                        h=(j+v)/3
                        return f*(.877+.114*h)*sin(q),9.238-(.917+.432*u)*h-.097*u,(.99+.066*h)*cos(q)-.144*h
                    hanging(s,guard,3,13,'302e2a')
                    s.line([guard(i/13,1) for i in range(14)],.038,silk if j==2 else brass,7)
    if not lamellar and not steppe:
        s.use('head')
        for j in range(3):
            y=7.972+.184*j
            l([(y-.122,.486,.621,.119),(y,.687,.791,.113),(y+.217,.649,.744,.103)],
              tint('263753',.956+.103*j),28,.035,
              warp=lambda u,v,w,q,i:(u,v-.16*w+.113*u,w))
        l([(9.176,.752,.846),(9.254,.893,.927),(9.441,.861,.901),(9.563,.796,.813)],silk,36,.03,
          warp=lambda u,v,w,q,j:(u,v-.157*w+.149*u,w))
    for f,h in [(-1,'L'),(1,'R')]:
        if lamellar:
            s.use('arm'+h)
            for n in range(4):
                def plate(u,v):
                    q=(u-.5)*4.083
                    w=.591+.033*n+.052*v
                    return (f*(1.357+.062*n+w*cos(q)),7.563-.261*n-.354*v-.288*cos(q),w*sin(q)-.034)
                hanging(s,plate,3 if s.low else 5,9 if s.low else 17,lambda i,j:tint(ground,.957+.126*cos(j*1.716)))
                for v in (.862,.981):
                    s.line([plate(i/19,v) for i in range(20)],.026,silk if v>.95 else brass,6)
                if not s.low:
                    for j in range(9):s.orb(plate((j+.47)/9,.668),(.041,)*3,gold if han else brass,7)
            s.loft([(5.83,.446,.476,0,1.511*f),(6.112,.542,.637,0,1.504*f),
                   (6.634,.57,.632,-.03,1.465*f)],silk,24,.032)
        s.use('thigh'+h)
        for n in range(5):
            def plate(u,v):
                q=3.539*(u-.5)
                t=(n+v)/5
                w=.714+.122*t
                x=1.061+.522*t+w*cos(q)
                if han and f<0:
                    # Draw the left skirt around the knee instead of
                    # projecting a rigid ledge beyond the bent thigh.
                    x-=.334*max(0,cos(q+.106))**3*t*t
                drop=1.896 if lamellar else 2.264
                cut=(.884 if lamellar else .511)*max(0,cos(q-.691))**2
                y=4.951-t*(drop-.196*sin(q)-cut)+.094*sin(q*3)+.057*cos(q*11)*v
                z=.194+.511*t+(1.019+.119*t)*sin(q)
                return f*x,y,z
            color=ground if steppe or xuan else '701813' if han else '26365e'
            if n==0:lining(s,plate,color,silk,f)
            hanging(s,plate,3 if s.low else 5,9 if s.low else 21,lambda i,j:tint(color,.972+.167*sin(j*2.472+.317*i)))
            s.line([plate(i/23,.933) for i in range(24)],.042,silk if xuan else brass,6)
            if not s.low:
                for j in range(9):
                    u=(j+.5)/9
                    s.line([plate(u,v) for v in [.158,.671]],.021,'745038',6)
                    s.orb(plate(u,.621),(.041,)*3,brass if not steppe else 'ab926c',8)
        if han or xuan:
            s.use('shin'+h)
            for i in range(4):
                y=2.261+.147*i
                l([(y,.487,.541,.711,1.471*f),(y+.12,.528,.568,.732,1.478*f),
                   (y+.203,.499,.517,.762,1.454*f)],'7b201c' if xuan else 'a51c15' if i<2 else '8c8c87',22)
            jewel(s,(1.868*f,2.663,.891),(f,0,.093),.137,brass,gold,5)
        if steppe:
            s.use('arm'+h)
            for i in range(3):
                y=6.092+.189*i
                l([(y,.545,.562,0,1.449*f),(y+.217,.569,.608,0,1.449*f)],'426285',24,.035)
            s.use('thigh'+h)
            # Folded blue wool and a russet welt below the leather skirt.
            for n in range(3):
                y=2.666+n*.191
                l([(y,.473,.574,.892,1.46*f),(y+.093,.563,.61,.868,1.46*f),
                   (y+.253,.527,.603,.872,1.46*f)],tint('456786',.91+.081*n),24,.042,
                   warp=lambda x,y,z,q,i:(x,y+.107*sin(q*2+n),z))
            s.use('shin'+h)
            l([(2.434,.469,.504,.715,1.46*f),(2.578,.521,.547,.743,1.46*f),
               (2.702,.488,.531,.779,1.46*f)],'854524',23,.019)
    s.use('chest')

def riding_coat(s,k):
    """Officer's cuffs, buttons and seated coat tails from the four portraits."""
    cuir=k=='cuirassier';cap=k=='cavalry'
    east=k=='cossack'
    cloth='234677' if east else '253d60' if cuir else '1f2c44' if cap else '29434c'
    l,r,o=s.loft,s.rod,s.orb
    s.use('head')
    if cap:
        # Separate, slightly bowed bill and braided band.
        l([(9.157,.677,.711),(9.238,.727,.756),(9.329,.784,.819),
           (9.611,.759,.763),(9.684,.707,.716)],cloth,35,.012,
           warp=lambda x,y,z,q,i:(x,y-.143*z+.036*x,z-.084*i/4))
        def brim(u,v):
            q=(u-.5)*2.967
            return (.749*sin(q),9.254-.138*v*cos(q),
                    (.686+.556*v)*cos(q)+.064)
        hanging(s,brim,4,24,'241a18')
        s.line([brim(i/20,.977) for i in range(21)],.028,'443123',6)
        l([(9.186,.743,.782),(9.282,.756,.821)],'473128',34,warp=lambda u,v,w,q,i:(u,v-.104*w,w))
        jewel(s,(0,9.292,.781),(.066,0,1),.114,gold,brass,6)
        for f in (-1,1):
            s.line([(f*.745,9.274,.061),(f*.569,9.174,.541),(0,9.143,.821)],.022,brass,6)
    elif cuir:
        enamel('92846b','b59e7a','9b9186','aa9b81',metal=.927)
        for f in (-1,1):
            s.line([(f*.214,9.293,.846),(f*.208,9.732,.653),(f*.113,10.009,.321),
                    (f*.118,10.039,-.304),(f*.229,9.747,-.614)],.046,brass,7)
        l([(9.262,.889,.993),(9.317,.921,1.014),(9.424,.822,.913)],'9b9186',36,
          warp=lambda x,y,z,q,j:(x,y-.104*z+.079*x*x,z+.062*z*z))
        jewel(s,(0,9.486,.869),(0,.08,1),.209,brass,gold,6)
    elif east:
        for i in range(11 if s.low else 35):
            q=i*tau/(11 if s.low else 35)
            v=.778+.046*cos(i*3.4)
            s.contour([(v*sin(q),10.164,v*cos(q),.122),((v+.043)*sin(q),9.639,(v+.044)*cos(q),.115),
                       (v*sin(q),9.294+.051*cos(i)+.063*cos(q),v*cos(q),.078)],tint('2c2224',.857+.322*cos(3*i)),8)
    else:
        # A shallow, swept sallet over a cloth coif.
        l([(8.336,.784,.698,-.498),(8.561,.76,.671,-.446),(8.787,.697,.656,-.381),
           (9.171,.811,.761,-.184),(9.461,.722,.773,-.139)],'474645',31,
           warp=lambda x,y,z,q,j:(x,y+.694*max(0,sin(q)),z))
        l([(9.045,.898,.947),(9.126,.899,.982),(9.226,.853,.924)],steel,33,
           warp=lambda x,y,z,q,j:(x,y+.087*z-.075*x*x,z))
        for j in range(3):
            for f in (-1,1):
                q=1.328*f+.179*f*j
                o((.921*sin(q),9.083,.954*cos(q)),(.051,)*3,brass,8)
    s.use('chest')
    if cuir:
        # Silver breast and brass edging, with dark blue shoulders and cuffs.
        def line(x,y,z,q,i):
            mid=max(0,1-abs(x)*2.147)
            return x,y-.182*max(0,z)*mid,z+.081*mid*max(0,z)
        l([(5.026,1.176,1.029),(5.163,1.237,1.059),(5.483,1.247,1.076),(5.986,1.347,1.192),
           (6.591,1.496,1.241),(7.028,1.559,1.279),(7.372,1.453,1.144),
           (7.657,1.143,.867),(7.784,.863,.716)],'aa9b81',42,warp=line)
        for y,w,d in [(5.281,1.272,1.106),(7.619,1.251,.943)]:
            l([(y,w,d),(y+.088,w-.039,d-.023)],brass,36,warp=line)
        for f in (-1,1):
            s.line([(f*1.245,6.181,.603),(f*1.337,6.527,.591),(f*1.421,7.14,.538),
                    (f*1.123,7.548,.729),(f*.984,7.773,.531)],.063,gold,7)
            for j in range(3):o((f*1.063,7.177+.116*j,.902-.051*j),(.066,)*3,brass,9)
    elif east or cap:
        l([(4.716,1.123,.87),(5.112,1.126,.916),(5.551,1.174,.931),
           (6.371,1.341,.977),(7.105,1.462,1.048),(7.518,1.359,.932),
           (7.809,.847,.759),(7.996,.619,.619)],cloth,35,.024)
        l([(7.631,1.153,.884),(7.738,.969,.824),(8.073,.689,.726)],tint(cloth,.749),29,.023,
           warp=lambda x,y,z,q,j:(x,y-.149*z,z))
        for f in (-1,1):
            for j in range(7):
                y=5.372+j*.348;z=.970+.134*sin(j*.488)
                if east:
                    # Corded edges and short transverse fastenings.
                    s.line([(0,y,z+.052),(f*.446,y+.063,z-.009),(f*.779,y+.124,z-.117)],.047,
                           '94321b' if j<3 else '987849',7)
                o((f*(.46 if east else .283),y+.068,z+.025),(.063,.063,.052),brass if east else gold,10)
            if not east:
                def strap(u,v):
                    x=(1.232-.674*v)*f
                    return x,7.738-.079*u-.132*(1-v),(.371-.041*v)*(u-.5)*2+.088
                hanging(s,strap,14,4,cloth)
                for n in (0,1):s.line([strap(n,j/9) for j in range(10)],.027,brass,7)
                o(strap(.5,.831),(.061,.051,.068),brass,9)
        s.line([(0,5.334,1.026),(0,6.192,1.084),(0,7.064,1.113),(0,7.599,.941),
                (0,7.953,.78)],.03,'151921',7)
        for y in [4.873,5.038]:
            l([(y,1.164,.959),(y+.164,1.191,1.036)],'9b211c' if east else hide,34,.028,
               warp=lambda x,y,z,q,i:(x,y+.071*x,z))
        jewel(s,(0,5.03,1.049),(0,0,1),.211,brass,gold)
    if east:
        # Diagonal leather belt, wool waist wrap and a rolled blanket.
        def frog(u,v):
            x=(u-.5)*.211+1.017-1.928*v
            return x,7.718-v*2.597,.097+(.914+.151*sin(pi*v))*sqrt(max(.02,1-(x/1.434)**2))
        hanging(s,frog,17,4,'782d1b')
        for v in (.173,.563,.894):
            jewel(s,frog(.5,v),(.11,.095,1),.083,brass,gold,5)
        for j in range(3):
            y=4.91+.12*j
            l([(y-.066,1.193,1.047),(y+.079,1.237,1.067),(y+.143,1.149,1.018)],
              tint('a82319',1+.18*cos(4*j)),36,.038,warp=lambda x,y,z,q,i:(x,y+.061*x+.061*sin(q*3+j),z))
    if k=='courser':
        for j in range(4):
            w=1.414-j*.214;y=7.432+.113*j
            l([(y-.203,w+.031,.959-j*.094),(y,w+.149,1.063-j*.104),
               (y+.282,w,1.011-j*.107)],tint('225363',1+.203*cos(2*j)),34,.027,
               warp=lambda x,y,z,q,i:(x,y-.321*z+.191*x+.051*sin(4*q-i),z))
        jewel(s,(1.134,7.651,.646),(.492,.099,.719),.162,brass,gold,6)
    for f,h in [(-1,'L'),(1,'R')]:
        if east or k=='courser':
            s.use('thigh'+h)
            def tail(u,v):
                q=(u-.5)*2.869
                x=1.121+.378*v+(.42+.118*v)*cos(q)+.077*sin(6*q+.927*v)
                cut=max(0,cos(q-.751))
                y=5.122-(2.416+.267*sin(3*q)-.924*cut**2 if east else 2.039-.807*cut)*v+.106*cos(q+.784)
                z=.046+.424*v+(1.105+.127*v)*sin(q)
                return f*x,y,z
            hanging(s,tail,9,22,lambda i,j:tint(cloth,.953+.223*cos(2.173*j-.056*i)))
            lining(s,tail,cloth,hide,f)
            for u in (.019,.968):
                s.line([tail(u,j/9) for j in range(10)],.034,'91201d' if east else hide,7)
            for v in [.904,.977]:
                s.line([tail(i/21,v) for i in range(22)],.039,'7f322d' if east else '9a704a')
            if east and f>0:
                def sash(u,v):
                    p=V(tail(.877+.134*u,v*.889))
                    return p+V((.108,.042*cos(2*u),.072))
                hanging(s,sash,9,6,lambda i,j:tint('a72116',1+.191*sin(i*.93+j*3.52)))
        elif cap or cuir:
            s.use('elbow'+h)
            for j in range(3):
                a=V((f*(1.622-.032*j),5.128+.137*j,.692-.114*j))
                b=a+V((-.013*f,.152,-.121))
                w=.263+.051*j
                spindle(s,a,b,w,'d1b287',w+.031,.931,18)
                spindle(s,a,a.lerp(b,.18),w+.022,'84633f',w+.023,n=17)

def mounted_mail(s,k):
    """A surcoat, a belted mail shirt and an open travelling robe."""
    mail=k=='mamluk_knight';blue=k=='knight'
    shade='243b67' if blue else 'd4c5a6' if mail else '33314c'
    enamel('777b78','8c8c87','9da09b','717574','858381',metal=.905)
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('arm'+h)
        if blue:
            # The segmented cuff repeats the polished finish of the exposed knee.
            s.use('thigh'+h)
            x=1.473*f
            s.loft([(2.798,.391,.496,.964,x),(2.941,.478,.579,.964,x),
                    (3.181,.513,.632,.921,x),(3.432,.443,.553,.853,x-.091*f)],
                   '9da09b',29)
            for y in [2.874,3.313]:
                s.loft([(y,.505,.604,.939,x),(y+.061,.523,.619,.946,x)],brass,27)
            s.use('shin'+h)
            def greave(u,v):
                a=(u-.5)*3.21
                w=.407+.051*v+.051*sin(v*pi)
                x=f*1.46+w*sin(a)
                return (x,1.064+1.653*v+.096*cos(a)*v,.541+.165*v+w*1.083*cos(a)+.041*(1-abs(sin(a)))**3)
            hanging(s,greave,11,18,'9da09b')
            for v in (0.,1.):
                s.line([greave(i/19,v) for i in range(20)],.044,gold,7)
            s.line([greave(.5,i/14) for i in range(15)],.037,silver,7)
            s.use('arm'+h)
            for j in range(3):
                x=f*(1.551+.038*j);y=6.712-.268*j
                s.loft([(y-.176,.489,.519,.006,x),(y-.077,.541,.561,.014,x),
                        (y+.216,.501,.551,0,x)],'8c8c87' if j%2 else '777b78',24,
                       warp=lambda u,v,w,q,i:(u,v-.326*f*(u-x)+.136*w,w))
                s.loft([(y-.184,.512,.556,.021,x),(y-.14,.55,.604,.014,x)],brass,26,
                       warp=lambda u,v,w,q,i:(u,v-.326*f*(u-x)+.136*w,w))
        else:
            for j in range(4):
                x=f*(1.294+j*.074);y=7.446-j*.304
                hue=('777b78','858381','9da09b','717574')[j] if mail else ('806042','b18a63','a08051','997852')[j]
                def sweep(u,v,w,q,i):return u,v-.36*f*(u-x)-.105*w,w
                s.loft([(y-.254,.537,.577,-.027,x),(y-.179,.627,.692,-.05,x),
                        (y+.082,.614,.655,-.045,x),(y+.311,.447,.503,-.034,x)],hue,26,.012,sweep)
                s.loft([(y-.249,.611,.686,-.021,x),(y-.172,.654,.711,-.043,x)],brass,24,.011,sweep)
                for n in range(6 if not s.low else 2):
                    q=n*.551-1.336
                    s.orb(sweep(x+f*.63*cos(q),y-.085,-.039+.689*sin(q),q,0),(.044,)*3,gold,8)
            if mail:
                # A silver band covers the end of the mail shirt. Its low
                # front edge follows the slant of the folded green sleeve.
                for j in range(2):
                    y=6.061+.192*j
                    s.loft([(y,.546,.581,-.022,f*1.508),(y+.058,.574,.602,-.017,f*1.516),
                            (y+.215,.514,.569,-.036,f*1.491)],'777b78' if j else '858381',23,.015,
                           warp=lambda x,y,z,q,i:(x,y-.132*f*(x-f*1.5)-.102*z,z))
        s.use('elbow'+h)
        for i in range(3):
            a=V((f*(1.606-.034*i),5.121+.216*i,.667-.172*i))
            b=a+V((-.036*f,.237,-.198))
            w=.248+.059*i
            spindle(s,a,b,w,'777b78' if blue or mail else '654431',w+.049,.932,18)
            spindle(s,a,a.lerp(b,.263),w+.038,brass,w+.047,n=17)
        s.use('thigh'+h)
        def skirt(u,v):
            q=(u-.5)*3.811
            # The surcoat opens at the knee to reveal the greave below.
            centre=max(0,cos(q-.739))
            cut=(1.21 if blue else .946 if mail else .833)*centre**2
            span=1.94 if blue else 2.015 if mail else 2.219
            d=(span+.42*sin(-q)-cut)*v
            x=1.114+.337*v+(.46+.141*v)*cos(q)+.078*cos(q*7+.54*v)
            y=5.064-d-.063*cos(q*5+.322*v)*v
            z=.072+.465*v+(1.126+.134*v)*sin(q)
            return f*x,y,z
        lining(s,skirt,shade,brass if blue or mail else hide,f)
        hanging(s,skirt,7 if s.low else 14,15 if s.low else 33,lambda i,j:tint(shade,1+.185*cos(j*.936+i*.16)))
        for v in (.873,.918,.987):
            edge='20543d' if mail and v==.873 else gold if v==.918 else brass
            s.line([skirt(i/22,v) for i in range(23)],.041 if v==.987 else .026,edge,7)
        if not s.low:
            for j in range(6):
                p=skirt((j+.521)/6,.792)
                jewel(s,p,(f,0,.154),.101,brass,gold,4)
    if blue:return
    s.use('chest')
    if mail:
        # Pressed scales wrap around the ribcage, with the lower row below
        # the crossed bands. The green cloak ends behind the shoulder.
        s.loft([(5.094,1.172,1.013),(5.584,1.308,1.099),(6.421,1.451,1.114),
               (7.173,1.521,1.193),(7.496,1.429,1.103),(7.706,1.149,.931)],'717574',39,.009)
        for i in range(10):
            u=(i+.5)*.1
            def row(t,v):
                a=t*tau;w=1.577-.284*u;d=1.204-.069*u
                return ((w+.045*v)*sin(a),7.453-u*2.06-v*.242+.046*cos(24*a), (d+.06*v)*cos(a))
            hanging(s,row,2,29 if s.low else 76,lambda m,j:'8c8c87' if (i+j)%2 else '777b78')
            s.line([row(j/44,.97) for j in range(45)],.019,'403e3b',6)
        s.loft([(7.279,1.411,1.018),(7.437,1.456,1.086),
                (7.69,1.168,1.014),(8.036,.728,.711)],'215339',36,.024,
               warp=lambda x,y,z,q,i:(x,y-.212*z+.143*x,z))
        for i in range(4):
            y=7.632+.134*i
            w=1.316-.127*i
            s.loft([(y-.158,w-.013,w*.847),(y-.024,w+.162,w*.907),
               (y+.162,w+.11,w*.919),(y+.207,w-.016,w*.874)],
              tint('164732',1.167+.146*cos(i*2.17)),38,.036,
              warp=lambda x,y,z,q,j:(x,y+.093*x-.188*z+.066*cos(3*q+i),z))
        for f in (-1,1):
            jewel(s,(f*1.095,7.426,.768),(.631*f,.076,.837),.151,brass,gold,6)
        for j in range(3):
            y=5.069+.144*j
            s.loft([(y,1.382,1.235),(y+.076,1.391,1.261),(y+.194,1.366,1.218)],
                   tint('dfc399',1-.083*j),36,.037,
                   warp=lambda x,y,z,q,i:(x,y-.184*x+.036*cos(q*3),z))
        def band(u,v):
            x=.958-1.86*v+.347*(u-.5)
            return x,7.534-2.206*v-.167*(u-.5),1.344*sqrt(max(.09,1-(x/1.717)**2))
        hanging(s,band,19,4,hide)
        for u in (0,1):s.line([band(u,i/14) for i in range(15)],.03,brass,6)
        jewel(s,band(.5,.346),(.139,.076,1),.147,brass,gold,6)
    else:
        for i in range(6):
            y=5.18+.371*i
            w=1.219+.058*i
            s.loft([(y-.117,w,.921),(y-.049,w+.073,.994),
                    (y+.294,w+.06,.946),(y+.362,w-.023,.884)],
                   '684936' if i%2 else '745239',29,.016)
            s.loft([(y-.108,w+.013,.968),(y-.053,w+.085,1.009)],'c59558',28)
        for j in range(4):
            y=7.313+.143*j
            s.loft([(y-.193,1.54-.146*j,1.049-.103*j),(y,1.636-.146*j,1.114-.103*j),
                   (y+.16,1.486-.152*j,1.079-.112*j)],tint('343853',1+.149*cos(4*j)),36,.028,
                   warp=lambda x,y,z,q,i:(x,y+.241*x-.256*z+.037*sin(5*q+j),z))
        s.use('handL')
        for j in range(3):
            z=1.711+.061*j
            spindle(s,(-1.521,5.131,z),(-1.521,5.131,z+.076),1.087-j*.293,
                    '8f6c44' if j==0 else '67432b' if j==1 else brass,n=36)
        jewel(s,(-1.521,5.131,1.948),(0,0,1),.412,brass,gold,10)
        for i in range(14):
            a=tau*i/14
            jewel(s,(-1.521+.934*sin(a),5.131+.934*cos(a),1.792),(0,0,1),.097,gold,brass,5)

def steppe(s,p):
    pts=[p(0,-2.568,-.514),p(0,-2.182,-.769),p(0,-1.653,-.72),p(0,-1.011,-.372),
         p(0,-.484,.028),p(0,0,0),p(0,.51,.031),p(0,1.246,-.461),
         p(0,1.896,-.719),p(0,2.351,-.637),p(0,2.779,-.236)]
    u=V(p(0,0,0))
    pts=[u+(V(q)-u)*1.32 for q in pts]
    s.line(pts,.102,'5d301c',12)
    s.line([V(point)+V((.094,0,.003)) for point in pts],.031,'c8894d',8)
    s.rod(pts[0],pts[-1],.017,bone,n=6)
    for i in (-1,1):
        for j in range(5):
            spindle(s,p(0,.072*j*i,0),p(0,(.072*j+.054)*i,.017),.103,brass if j==4 else hide,n=10)

def chased_bronze(s):
    l=s.loft
    s.use('chest')
    # Turn the plates into a single chased, anatomical shell. The
    # channels grow shallow towards the sides of the rib cage.
    bronze=enamel('a7864d',metal=.852)
    def raised(x,y,z,q,j):
        front=max(0,sin(q))
        x1=abs(x)
        pec=math.exp(-((x1-.648)/.537)**2-((y-6.988)/.389)**2)
        groove=math.exp(-((y-6.558-.139*(x1-.646)**2)/.066)**2)
        linea=math.exp(-(x/.069)**2-((y-6.352)/.816)**4)
        curve=.093*math.exp(-((x1-.714+.096*(6.056-y))/.122)**2)
        abdomen=math.exp(-((x1-.332)/.29)**2)
        belly=sum(math.exp(-((y-n-.094*x*x)/.226)**2) for n in [5.429,5.851,6.255])
        z+=front**1.71*(.264*pec-.066*groove-.071*linea+
             (.077*cos(8.173*y)-.037)*curve+.178*abdomen*belly)
        # Inset the armholes beneath the shoulders, without flattening
        # the chased planes on the front of the breastplate.
        armhole=.143*math.exp(-((y-6.792)/.654)**2)*abs(cos(q))**3
        return x*(1-armhole),y-.193*front*max(0,(5.759-y)),z
    rings=[(5.014,1.185,1.054),(5.178,1.257,1.093),(5.82,1.248,1.115),
           (6.296,1.369,1.124),(6.629,1.485,1.153),(7.019,1.51,1.184),
           (7.383,1.387,1.156),(7.622,1.094,.953),(7.824,.71,.657)]
    shapes=[]
    levels=2 if s.low else 6
    for a,b in zip(rings,rings[1:]):
        for j in range(levels):shapes.append(tuple(n+(m-n)*j/levels for n,m in zip(a,b)))
    l([*shapes,rings[-1]],bronze,60,warp=raised)
    for y,w,d in [(5.047,1.229,1.104),(5.133,1.266,1.146),(7.528,1.276,1.095)]:
        l([(y,w,d),(y+.053,w+.009,d+.013)],'725027',39,warp=raised)
    for f in [-1,1]:
        for i in range(5):
            q=f*(.756+.138*i)
            jewel(s,(1.247*sin(q),5.208,1.114*cos(q)),(sin(q),.071,cos(q)),.057,brass,gold)
        s.use('arm'+('L' if f<0 else 'R'))
        s.loft([(6.801,.471,.532,0,1.416*f),(6.879,.497,.542,0,1.425*f),
                (6.956,.473,.531,0,1.422*f)],brass,26,warp=lambda x,y,z,q,j:(x,y-.127*(x*f-1.4),z))
        s.use('chest')

def investiture(s,a):
    c,t,k=a['main'],a['trim'],s.key
    l,o=s.loft,s.orb
    s.use('chest')
    if k in ('knight','hetairoi'):
        if k=='knight':
            # The blue surcoat sits over the plates, with the baldric on top.
            l([(5.012,1.238,1.047),(5.421,1.291,1.12),(6.124,1.379,1.144),
               (6.881,1.522,1.187),(7.323,1.489,1.162),(7.687,1.156,.957),(7.824,.789,.714)],'284973',34,.011)
            l([(7.612,1.209,.957),(7.701,1.123,.919),(7.889,.799,.776)],'192840',33,.028)
            for i in range(2):
                l([(7.635+i*.114,1.235-i*.149,1.039-i*.138),(7.673+i*.114,1.228-i*.197,1.027-i*.139)],gold,31)
            for d in (-1,1):
                def sling(u,v):
                    x=1.146*d*(1-2*u)+.193*(v-.5)
                    return x,7.519-u*2.146,1.214*sqrt(max(.03,1-(x/1.57)**2))+.071*u+.042*d
                hanging(s,sling,2,21,hide)
                for u in (.1,.363,.5,.833):
                    o(sling(u,.5),(.063,.064,.064),gold,8)
            jewel(s,(.081,6.386,1.347),(0,.069,1),.157,brass,gold)
        else:
            chased_bronze(s)
            for j in range(3):
                y=7.403+j*.147
                w=1.267+.247*sin(1.5*j)
                l([(y-.062,w,.936),(y+.051,w+.077,1.133),(y+.218,w-.227,1.117)],
                  tint('921b19',1.061+.188*cos(j*1.96)),34,.026,
                  warp=lambda x,y,z,q,i:(x,y+.239*x-.191*z-.162*cos(q+.247*j)*z,z))
            jewel(s,(1.068,7.471,.788),(.387,.091,.92),.177,gold,brass,6)
            s.use('pelvis')
            l([(4.415,1.48,1.219),(4.736,1.37,1.134),(4.952,1.281,1.033)],'84241a',35,.041)
            for f in (-1,1):
                s.use('thigh'+('L' if f<0 else 'R'))
                for j in range(10):
                    def lappet(u,v):
                        # Leave a split on the centre line of the riding skirt.
                        q=(.114+j+.984*u)/10.212*pi
                        rise=.337*max(0,cos(q-1.156))
                        w=1.31+.441*v-.119*sin(pi*v)
                        return (f*w*sin(q),5.073-(1.32-rise+.122*cos(q*3))*v-.063*sin(u*pi),
                                (1.123+.492*v)*cos(q)+.134*v)
                    hanging(s,lappet,6,4,'ecdfc1' if j%2 else 'e4c8a6')
                    for v in [.903,.966]:
                        s.line([lappet(x/4,v) for x in range(5)],.026,'932b1b',7)
                    for u in [0.,1.]:
                        s.line([lappet(u,v/5) for v in range(6)],.029,'a02b1a',7)
                s.use('shin'+('L' if f<0 else 'R'))
                for j in range(7):
                    y=1.033+j*.238
                    w=.412+.042*j/7
                    s.loft([(y,w,.483,.621,f*1.46),(y+.073,w+.024,.486,.621,f*1.46)],brass if j in (0,6) else '754926',25)
            s.use('head')
            # A broad brush combed over the crown. Keep the front of
            # the helmet smooth, with the cheek pieces framing the eyes.
            s.contour([(0,9.736,.493,.114),(0,10.061,.266,.132),(0,10.222,-.266,.151),
                       (0,9.986,-.717,.139),(0,9.664,-.886,.117)],brass,15)
            n=7 if s.low else 28
            for i in range(n):
                u=i/(n-1)
                q=(2*u-1)*.283
                peak=.071*cos(i*7.142)
                s.contour([(q*.338,9.923,.466,.089),(q*.688,10.351,.565,.129),
                           (q,10.827+peak,.513,.144),(q*.963,10.992+peak,-.143,.163),
                           (q*.85,10.854+peak,-.774,.146),(q,10.448,-1.215,.166),
                           (q*.984,9.943,-1.416,.152),(q,9.376+peak,-1.536,.116),
                           (q*.79,8.817+.139*sin(i),-1.838+peak,.023)],
                          tint('8f1515',.893+.215*cos(i*4)+.175*sin(i*1.486)),8)
            s.loft([(9.031,.874,.971),(9.084,.929,1.017),(9.198,.849,.862)],
                   'ae834b',36,warp=lambda x,y,z,q,i:(x,y-.118*x*x+.121*z,z))
            s.contour([(0,9.102,.931,.066),(0,8.961,.957,.062),(0,8.643,1.014,.044)],gold,11)
    if k in ('keshig','courser'):
        enamel('49454a','58545a',metal=.77)
        for f,h in [(-1,'L'),(1,'R')]:
            s.use('arm'+h)
            for j in range(4):
                y=6.726+.247*j
                l([(y,.517,.637,.031,1.433*f),(y+.07,.534,.629,.031,1.442*f),
                   (y+.289,.486,.603,.039,1.396*f)],'58545a' if j%2 else '49454a',22,
                  warp=lambda x,y,z,q,i:(x,y-.304*(f*x-1.433),z))
                l([(y-.048,.547,.661,.031,1.433*f),(y,.544,.658,.031,1.433*f)],brass,22,
                  warp=lambda x,y,z,q,i:(x,y-.304*(f*x-1.433),z))
            s.use('thigh'+h)
            for j in range(4):
                y=3.144+.343*j
                x=f*(1.531-.146*j)
                l([(y,.574,.695,.761,x),(y+.269,.58,.704,.719,x-.116*f)],'2a464f',22)
                l([(y,.582,.703,.778,x),(y+.039,.59,.717,.773,x)],'bd8552',22)
        if k=='keshig':
            s.use('head')
            for j in range(3):
                y=9.164+j*.093
                w=.912+.023*j
                l([(y,w,w),(y+.129,w+.009,w+.042)],tint('b9916c',.873+.071*j),34,.068,
                  warp=lambda x,y,z,q,i:(x,y-.527*max(-z,0)-.182*abs(x)+.087*max(0,z),z))
            s.use('chest')
            sash(s,'30435a',-1,.221,brass,.052)
            l([(7.431,1.047,.849),(7.804,.876,.705),(8.116,.617,.567)],'886343',38,.023)
            for f in (-1,1):
                s.use('head')
                for j in range(8):
                    u=j/7
                    x=f*(.795+.107*sin(u*3.141))
                    s.contour([(x,9.217,.314-u*.963,.101),(x,8.731,.261-u*1.033,.145),
                               (x-.027*f,8.339,.207-u*1.094,.139),
                               (x+.107*f,8.067+.079*sin(j*2.412),.141-u*1.166,.037)],
                              tint('826241',.831+.191*cos(j*2.917)),10)
    if k in ('mandekalu_cavalry','mamluk_knight','cossack','camelrider'):
        hue={'mandekalu_cavalry':'e2ad32','mamluk_knight':'ede1bf','cossack':'a32121','camelrider':'694570'}[k]
        s.use('pelvis')
        for j in range(3):
            y=4.788+.122*j
            w=1.233+.031*j
            l([(y,w,1.016),(y+.097,w+.042,1.103),(y+.229,w,1.058)],tint(hue,.93+.092*j),32,.028,
              warp=lambda x,y,z,q,n:(x,y+.098*sin(2*q-.507*j),z))
        if k=='mandekalu_cavalry':
            s.use('chest')
            sash(s,'da9925',-1,.31,gold,.12)
            s.joint('streamer','chest',(.462,7.651,-.569))
            for f in [1,-1]:
                def scarf(u,v):
                    q=1.33+u*6.183+v*.783+f*.561
                    x=.519+u*(.724+.133*f)+.165*sin(5.198*u+v)+.062*sin(12*u+v)
                    y=7.742+.461*sin(4.79*u)*u-.217*u+.188*sin(q)+(v-.5)*(.742-.188*u)+.265*f*u
                    z=-.376-u*(3.94+.331*f+.244*sin(v*10+1.97*f))
                    return x,y,z
                hanging(s,scarf,6,25,lambda i,j:tint('dc9a29',1.122+.262*sin(i*1.753+j*.392)))
                for v in [.051,.947]:
                    s.line([scarf(i/22,v) for i in range(23)],.023,'f3c46a',7)
            s.use('thighR')
            def silk(u,v):
                return 2.139-.81*(1-v)**3+.097*sin(16*u+3*v),4.853-2.239*v+.335*u,1.192-1.482*u-.344*v
            hanging(s,silk,14,24,lambda i,j:tint(hue,.944+.144*cos(j*1.146+i*.315)))
            for v in [.906,.954]:s.line([silk(i/23,v) for i in range(24)],.028,'9d461a',6)
    if k=='cossack':
        s.use('chest')
        for f in (-1,1):
            for j in range(7):
                x=f*(.306+.112*j);y=7.076-.15*j/7
                spindle(s,(x,y-.652,.957-.341*x*x),(x+.046*f,y,.974-.329*x*x),.054,'777674',.059,n=8)
    if k in ('han_cavalry','xuanjia_knight'):
        s.use('chest')
        for j in range(5):
            y=5.468+.411*j
            w=1.26+.061*j;d=1.079+.026*j
            l([(y,w,d),(y+.119,w+.019,d+.026),(y+.449,w+.036,d+.036)],'302e2a',28)
            l([(y,w+.057,d+.038),(y+.079,w+.071,d+.074)],'98221b' if k=='han_cavalry' else brass,28)
            if not s.low:
                for i in range(14):
                    theta=(i-6.5)*.251
                    o(((w+.077)*sin(theta),y+.153,(d+.063)*cos(theta)),(.043,.035,.041),gold,6)
        sash(s,'9c1f17',1,.129,brass,.049)
        for f,h in [(-1,'L'),(1,'R')]:
            s.use('elbow'+h)
            for j in range(3):
                x=1.639-.075*j
                spindle(s,(f*x,5.033+.244*j,.751-.198*j),(f*(x-.068),5.299+.233*j,.541-.194*j),
                        .296+.039*j,'322d2d',.324+.046*j,n=19)
                spindle(s,(f*x,5.044+.244*j,.751-.198*j),(f*(x-.012),5.093+.244*j,.702-.192*j),
                        .314+.043*j,brass,n=21)
