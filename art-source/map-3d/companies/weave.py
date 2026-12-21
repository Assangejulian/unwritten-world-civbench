"""Patterned borders, lacing and silhouette pieces from the painted poses."""
from forge import *
from regalia import hanging

def brocade(s,ring,a,b,col,edge,pitch=24,slope=.0):
    """A woven band on an elliptical garment. Motifs follow its curvature."""
    def p(u,v,bump=0):
        q=tau*u
        x,w,z,depth=ring
        return (x+(w+bump)*sin(q),a+(b-a)*v+slope*sin(q),z+(depth+bump)*cos(q))
    s.loft([(a,1,1),(b,1,1)],col,48,warp=lambda x,y,z,q,k:p((pi*.5-q)/tau,k))
    if s.low:return
    for v in [0,1]:s.line([p(i/48,v,.013) for i in range(49)],.018,edge,5)
    for i in range(pitch):
        center=i/pitch
        s.panel([p(center+x/pitch,y,.027) for x,y in [(-.49,.5),(0,.12),(.49,.5),(0,.88)]],edge)
        if i%2==1:s.panel([p(center+x/pitch,y,.033) for x,y in [(-.21,.5),(0,.31),(.21,.5),(0,.69)]],col)

def front(s,rails,c,edges=(),raised=.038):
    """Pair of cut edges on a coat. Rails run from hem to collar."""
    def panel(u,v):
        j=min(int(v*(len(rails)-1)),len(rails)-2);a=v*(len(rails)-1)-j
        x,y,z,w,q=[s0+(s1-s0)*a for s0,s1 in zip(rails[j],rails[j+1])]
        return x+w*(u*2-1),y,z+q*(u*2-1)+raised*sin(pi*u)
    cols=4 if s.low else 9
    hanging(s,panel,len(rails)-1,cols,lambda i,j:tint(c,.936+.104*cos(j*1.74+i*.26)))
    for u,color,width in edges:
        s.line([panel(u,j/(len(rails)-1)) for j in range(len(rails))],width,color,6)

def sash(s,c,side,broad=.149,trim=brass,lift=0):
    rails=[(-.741*side,5.114,.638+lift,broad,.073*side),(-.56*side,5.508,.856+lift,broad,.058*side),
           (-.283*side,5.987,.951+lift,broad,.019*side),(.136*side,6.526,1.047+lift,broad,-.018*side),
           (.561*side,7.063,.967+lift,broad,-.031*side),(.949*side,7.548,.594+lift,broad,-.088*side),
           (.969*side,7.735,.161,broad,-.079*side),(.89*side,7.685,-.436,broad,-.047*side)]
    front(s,rails,c,[(0,trim,.024),(1,trim,.024)])
    jewel(s,(.36*side,6.838,1.114+lift),(0,0,1),.167,brass,c)

def trail_band(s,key):
    """Rolled woven edges fall away from the eyebrows to a knot at the nape."""
    sun=key=='warakaq'
    ground,edge,thread=('802d23','e0b780','452620') if sun else ('74432a','9e7041','482418')
    count=18 if sun else 23
    def wrap(u,v,offset=0):
        q=tau*u
        f,b=sin(q),cos(q)
        welt=sin(pi*v)**.49
        rise=(.109 if sun else .138)*b+(.053 if sun else .026)*f
        y=9.048+rise+.019*sin(3*q-.821)+.01*cos(6*q)
        y+=v*((.257 if sun else .204)+.018*sin(2*q+.93))
        bump=offset+.019*welt+.008*sin(q*12+2*v)+.006*cos(q*7-4*v)+.011*sin(v*pi*3)
        bump-=.02*abs(v-.611)**2
        return V((f*(.732+bump),y,-.048+b*(.766+bump)))
    n=30 if s.low else 96
    steps=4 if s.low else 10
    def color(i,j):
        if i*5<steps or i*5>=steps*4:return edge if sun else '674126'
        return tint(ground,.963+.078*sin(j*1.59))
    hanging(s,wrap,steps,n,color)
    for v in [0,1]:
        hanging(s,lambda u,t:wrap(u,v,-.073*(1-t if v==0 else t)),1,n,ground)
    if not s.low:
        for v,col,size in ((.037,ground,.017),(.174,edge,.011),(.845,edge,.012),(.965,ground,.015)):
            s.line([wrap(i/n,v,.006) for i in range(n+1)],size,col,6)
        for i in range(count):
            def stripe(x,y,d=.012):return wrap((i+x)/count,y,d)
            if sun:
                for step in (-1,1):
                    s.line([stripe(x*step,y) for x,y in [(0,.691),(.211,.299),(.395,.653),(.503,.373)]],.019,edge,6)
                s.panel([stripe(x,y,.019) for x,y in [(-.101,.369),(.103,.369),(.089,.612),(-.089,.612)]],thread)
                # Offset running stitches on each selvage.
                for y in (.103,.912):
                    s.line([stripe(-.28,y),stripe(.139,y)],.009,'f6ddab',5)
            else:
                for f in (-1,1):
                    s.line([stripe(x*f,y) for x,y in [(.486,.692),(.227,.44),(.016,.314)]],.018,
                           edge if f>0 else thread,6)
    knot=wrap(.566 if sun else .561,.419)
    silk='a13221' if sun else '775234'
    s.orb(knot,(.212,.137,.183),silk,14)
    for sign in (-1,1):
        def end(u,t):
            w=(.132 if sun else .071)*(.82+.21*sin(pi*t)+.074*sin(8*t))
            x=w*(2*u-1)
            depth=.053*sin(7*u+4*t)+.218*sin(pi*t*.973)+.043*cos(3*pi*t+2*u)
            return knot+V((-.319*t+x+.237*sign*t+.081*sin(pi*t*1.32),-t*(1.251+.201*sign)+.213*x,
                           -.38*t-depth+.112*sign*t-.251*x))
        hanging(s,end,5 if s.low else 14,3 if s.low else 7,
                lambda i,j:tint(silk,.897+.137*cos(j*1.99+i*.314)))
        if not s.low:
            for u in (0,1):s.line([end(u,i/14) for i in range(15)],.012,'ba5934' if sun else '9e7145',5)
            if sun:
                for k in range(5):
                    p=end((k+.36)/5,1)
                    s.contour([(*p,.018),(*(p+V((-.02,-.084+.017*sin(k*4),-.015))),.006)],silk,5)
    return True

def headpiece(s,key):
    l,o,r=s.loft,s.orb,s.rod
    s.use('head')
    if key in ('janissary','persian_immortal'):
        start=len(s.xyz)
        def brow():
            for i in range(start,len(s.xyz)):
                x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
                silk=key=='janissary'
                lift=(.108 if silk else .127)+(.129 if silk else .169)*z-.076*x
                height=9.068+lift+(y-9.068)*(.931 if silk else .859)
                s.xyz[i]=blender(s.origin+s.size*V((x*.957,height,z*.983)))
            return True
    if key=='persian_immortal':
        l([(9.058,.766,.827),(9.22,.816,.874),(9.81,.849,.853),(9.913,.787,.799)],'9d2721',40,.013,
          warp=lambda x,y,z,q,k:(x,y+.151*z,z))
        for i in range(2):
            brocade(s,(0,.839+.026*i,0,.889),9.145+i*.402,9.403+i*.402,'692325','deac54',17,.0)
        for y in (9.094,9.463,9.877):l([(y,.864,.881),(y+.05,.865,.894)],brass,36)
        for f in (-1,1):
            s.contour([(f*.537,9.189,-.418,.204),(f*.536,8.659,-.432,.211),
                       (f*.629,7.938,-.389,.167),(f*.719,7.712,-.314,.058)],'372222')
        return brow()
    if key=='janissary':
        ivory='e1cdab'
        l([(9.067,.751,.768),(9.279,.794,.771),(10.018,.709,.578,-.161),
           (10.571,.595,.612,-.357),(10.702,.482,.466,-.431)],ivory,36,.022,
           warp=lambda x,y,z,q,j:(x,y-.068*x,z))
        l([(9.105,.781,.805),(9.557,.804,.791),(9.791,.778,.704)],'a27b42',28,
          warp=lambda x,y,z,q,j:(x,y+(.553*max(0,z)**3 if j==2 else 0),z))
        brocade(s,(0,.823,0,.822),9.148,9.397,'a16a32','eece86',21)
        # An embossed leaf runs from the turned-up band to the cloth peak.
        for k in range(4):
            w=.178-.033*k
            s.contour([(0,9.423,.861+.064*k,w*.896),(0,9.882,.805+.067*k,w),
                       (0,10.385,.577+.073*k,w*.911),(0,10.698,.381+.061*k,w*.69),
                       (0,10.793,.124+.043*k,w*.463)],tint('c18b42',.821+.147*k),14)
        for f in (-1,1):s.line([(0,10.472,.337),(f*.161,9.863,.721),(f*.477,9.563,.637)],.042,gold)
        jewel(s,(0,9.59,.781),(0,0,1),.194,gold,'982527',7)
        l([(7.426,.67,.188,-1.531),(7.807,.713,.192,-1.359),(8.721,.63,.189,-.979),
           (9.63,.586,.221,-.863),(10.163,.641,.223,-.822),(10.535,.616,.289,-.674),
           (10.678,.439,.316,-.551)],ivory,32,.049,warp=lambda x,y,z,q,j:(x,y+.105*x,z+.144*x*x))
        for f in (-1,1):
            s.line([(f*.591,7.471,-1.508),(f*.678,7.899,-1.288),(f*.609,8.711,-.943),
                    (f*.587,9.572,-.834),(f*.583,10.297,-.709)],.028,'ba9754')
        return brow()
    if key in ('warakaq','slinger'):return trail_band(s,key)
    return False

def quilt(s):
    """Quilted panels meet the belt and the short leather collar."""
    from belongings import bag
    def padding(x,y,z,q,j):
        # Two fine seams cross at the nadir of every padded diamond.
        a=q*12+12.353*y
        b=q*12-12.353*y
        w=.026*math.sqrt(max(0,(1-cos(a))*(1-cos(b))))
        return x+w*cos(q),y+.03*sin(5*q+y),z+w*sin(q)
    def padded(rings,n):
        i0=len(s.xyz)
        s.loft(rings,'42587b',n,warp=padding)
        if s.low:return
        for i in range(i0,len(s.xyz)):
            _,y,_=vec(s.xyz[i])
            q=tau*((i-i0)%n)/n
            u=abs(sin(6*q+6.176*y))*abs(sin(6*q-6.176*y))
            s.colors[i]=tuple(round(x*(.718+.489*u)) for x in s.colors[i])
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('arm'+h)
        rows=[]
        for i in range(12 if s.low else 28):
            v=i/(11 if s.low else 27)
            x=(1.521-.274*v)*f
            width=.446+.035*sin(13*v)+.052*sin(pi*v)-.314*v**6
            rows.append((5.884+1.722*v,width,1.09*width,0,x))
        padded(rows,48)
    s.use('chest')
    rows=[]
    for i in range(14 if s.low else 38):
        v=i/(13 if s.low else 37)
        w=1.103+.22*sin(2.334*v)-.563*v**6
        rows.append((4.953+2.701*v,w,.808+.116*sin(2.718*v)-.371*v**6,.024))
    padded(rows,86)
    # A single falling cowl covers the shoulder seam. The point drifts
    # across the sternum and the bias folds grow shallow at the nape.
    def cowl(u,v,raise_by=0):
        a=(u-.5)*tau
        f,b=sin(a),cos(a)
        front=max(0,b)
        t=v**.919
        drop=front**1.871*(.612+.213*sin(a*1.763+.49))+.063*cos(a*3.69-.51)
        width=.703+1.116*t-.061*v*v
        # Extend beyond the collar of the doublet over the upper chest.
        depth=.617+.342*sin(.854*pi*t)+.493*t
        phase=11.718*t+.651*sin(3*a+.5)+2.317*f*t
        drift=cos(phase)*.047+.037*sin(phase*1.921)
        ridge=.078*sin(pi*v)**.47+drift*(.687*front+.269)
        rim=.053*math.exp(-((v-.083)/.069)**2)+.046*math.exp(-((v-.921)/.059)**2)
        r=ridge+rim+raise_by
        y=7.984-.793*t-.036*front-drop*(.149+.768*t)+.083*f+.023*sin(2*a-.111)
        tuck=front*abs(f)**1.446
        opening=.191*tuck*v
        return (f*(width+r),y+.346*tuck*v+.049*front*t,
                b*(depth+r)-.059+.047*v-opening-.041*front*v)
    n=24 if s.low else 75
    rows=10 if s.low else 37
    def fold(i,j):
        a=(j/n-.5)*tau
        v=i/rows
        t=v**.919
        phase=11.718*t+.651*sin(3*a+.5)+2.317*sin(a)*t
        return tint('4c4c51',.917+.158*cos(phase)+.091*sin(phase*1.921)+.066*sin(3*a+.27))
    hanging(s,cowl,rows,n,fold)
    for v,side in [(0,1),(1,-1)]:
        hanging(s,lambda u,t:cowl(u,v,-.143*(t if side>0 else 1-t)),1,n,'343238')
    for v,w,col in ((.041,.049,'39393c'),(.946,.033,'262526'),(.994,.039,'535052')):
        s.line([cowl(i/n,v,.013) for i in range(n+1)],w,col,7)
    if not s.low:
        for n0 in range(54):
            s.line([cowl((n0+.089)/54,.976,.039),cowl((n0+.446)/54,.976,.039)],.009,'897967',5)
    s.loft([(4.806,1.197,.912),(4.953,1.217,.936),(5.166,1.237,.964)],'583223',42,.014,
           warp=lambda x,y,z,q,j:(x,y+.071*x+.045*sin(q*4),z))
    for f in [-1,1]:
        s.loft([(4.958+.16*f,1.223,.943),(5.008+.16*f,1.234,.958)],'351f16',42,.011,
               warp=lambda x,y,z,q,j:(x,y+.071*x+.045*sin(q*4),z))
    s.box((0,4.988,.971),(.479,.422,.097),brass)
    s.box((0,4.988,1.035),(.33,.27,.061),hide)
    s.rod((0,4.986,1.101),(.239,4.982,1.093),.024,brass,n=7)
    s.use('pelvis')
    rows=[]
    for j in range(23):
        v=j/22
        rows.append((3.552+1.444*v,1.296-.173*v,.884-.14*v,.019))
    padded(rows,83)
    s.loft([(3.489,1.324,.904,.01),(3.58,1.314,.899,.01)],'243247',57,.011)
    for f in [-1,1]:
        s.line([(.153*f,3.54,.949),(.052*f,4.017,.899),(.051*f,4.907,.791)],.031,'253043',7)
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('thigh'+h)
        x=.536*f
        s.loft([(2.176,.391,.446,.148,x),(2.396,.473,.478,.14,x),
                (2.727,.525,.547,.071,x),(3.072,.548,.55,.079,x),(3.814,.531,.577,-.003,x)],
               '716052',32,.034,lambda x,y,z,q,j:(x,y+.067*cos(2*q+.698*j),z))
        s.use('elbow'+h)
        spindle(s,(1.604*f,5.255,.561),(1.55*f,5.986,.046),.273,'495d82',.391,n=24)
    s.use('pelvis')
    x=1.21
    bag(s,(x,4.149,-.041),(.764,1.011,.592),'6b422d',1.368)
    s.loft([(4.04,.358,.352,-.021,x),(4.641,.409,.389,.053,x),
            (4.805,.411,.401,.087,x)],'643c24',27,.026)
    for i in range(6):
        t=(i-2.5)*.121
        s.rod((x+t,4.638,.128),(x+t*1.33,5.423+.087*sin(2.54*i),.307),.041,wood)
        s.rod((x+t*1.201,5.094,.239),(x+t*1.33,5.477+.087*sin(2.54*i),.307),.069,'ad8b65',.033)
    s.use('chest')
    s.line([(1.053,5.036,.464),(.871,6.217,.767),(.868,7.008,.856),(.942,7.638,.385),
            (.874,7.699,-.307),(.712,7.311,-.701)],.081,'6a4834',8)


def pattern(s,key):
    l,o,r=s.loft,s.orb,s.rod
    c='a12620';ivory='dec393'
    s.use('chest')
    if key=='musket':
        s.use('pelvis')
        for j in range(7):
            q=(j-3)*.263
            spindle(s,(1.086*sin(q),4.252+.192*sin(q),.931*cos(q)),(1.053*sin(q),4.826,.896*cos(q)),.112,'774026',.09,n=10)
        return
    if key=='crossbow':return quilt(s)
    if key in ('archer','skirmisher'):
        sash(s,'684128',-1,.157,'94643d',.016)
        if key=='skirmisher':sash(s,'684128',1,.122,'906339',.057)
        s.use('pelvis')
        l([(4.811,1.127,.822),(4.96,1.091,.832),(5.127,1.046,.798)],'553121',32,.018)
        if key=='skirmisher':
            for f in [-1,1]:
                x=f*.554
                shell(s,(x,4.699,.784),(.596,.831,.401),'714426',(0,f*.313,-.093),.417,.883,.861)
                shell(s,(x,4.891,.899),(.586,.434,.308),'845231',(0,f*.31,-.114),.377,.839,.769)
                s.orb((x,4.763,1.048),(.063,.068,.061),brass)
                s.contour([(x,4.759,1.02,.044),(x,4.403,.99,.042),(x+.039*f,4.223,.964,.022)],'9f7844',8)
            s.use('chest')
            # Gathered linen under a scaled leather baldric.
            for j in range(3):
                y=5.337+.123*j
                l([(y,1.117,.816),(y+.147,1.123,.83)],'815027',36,.015,
                  warp=lambda x,y,z,q,i:(x,y-.126*x+.036*cos(5*q+i),z))
            for i in range(4):
                f=(-1)**i
                s.line([(-.205*f,5.644+i*.117,.902),(.166*f,5.824+i*.129,.964)],.031,hide)
            shell(s,(-.174,5.171,.855),(.386,.296,.178),brass,(0,-.176,-.142),.273)
            shell(s,(-.177,5.182,.937),(.247,.171,.097),hide,(0,-.176,-.142),.218)
        return
    if key=='pikeandshot':
        # A buff leather coat, white falling band and two crossed straps.
        # Put the hanging cases on the front edge so they clear the arm.
        def buff_coat(x,y,z,a,n):
            crease=.049*sin(13*a+.841*n)+.021*cos(17*a-.53*n)
            scale=1+crease*max(0,.961-.173*n)
            return x*scale,y-.076*z+.042*cos(5*a+.637*n),z*scale+.037*max(0,z)*(1-abs(x))
        l([(5.071,1.081,.827),(5.229,1.113,.856),(5.416,1.162,.901),(5.69,1.197,.904),
           (6.323,1.25,.966,.026),(6.863,1.318,.979,.032),(7.188,1.321,.896),
           (7.49,1.266,.782),(7.74,.858,.617)],'b87e38',44,warp=buff_coat)
        for f in (-1,1):
            def falling(u,v):
                x=(.022+.492*u+.241*v)*f
                y=7.913-.744*v+.117*u-.051*sin(pi*u)
                return x,y,.519+.514*v-.176*u+.051*sin(pi*u)+.032*cos(6*u+.2*v)
            hanging(s,falling,9,11,lambda i,j:tint('dbccac',.96+.127*sin(j*.821)))
            s.line([falling(u/11,.989) for u in range(12)],.032,'b29d80',7)
            sash(s,'473326' if f<0 else '30271f',f,.158 if f>0 else .112,'90714a',.083 if f<0 else .182)
        # The wide baldric takes five suspended leather cases. Lay the
        # hangers along the diagonal rather than across the waist.
        for f in (-1,1):
            path=[(.896*f,7.675,-.379),(.703*f,7.439,-.826),
                  (.234*f,6.681,-1.033),(-.361*f,5.844,-.956),(-.77*f,5.244,-.773)]
            def back(u,v):
                x,y,z=path[round(v*4)]
                dx=u-.5
                return x+dx*.276,y-.218*f*dx,z+dx*x*.149-.029*f
            hanging(s,back,4,4,'483226')
            for u in (0,1):s.line([back(u,i/4) for i in range(5)],.017,'80502e',6)
        for i in range(5):
            x=.846-.386*i
            y=6.124-1.049*x+.067*sin(i*2)
            z=1.041-.306*x*x
            a=V((x,y-.096,z+.231))
            b=V((x+.409-.115*i,y-1.024+.083*cos(2.271*i),z+.092-.079*x))
            attach=V((x-.085,y+.143,z-.214))
            s.contour([(*attach,.047),(x-.061,y+.129,z+.102,.052),(*a,.064),
                       (*a.lerp(b,.184),.05)],hide,8)
            spindle(s,a,b,.136,'44392c',.141,n=15)
            for u,v,hue in [(.019,.167,'655d52'),(.206,.264,brass),(.866,1.016,'646361')]:
                spindle(s,a.lerp(b,u),a.lerp(b,v),.148,hue,.137,n=15)
            if not s.low:
                for off in (-.043,.043):
                    s.line([a.lerp(b,t)+V((off,0,.128)) for t in (.22,.582,.893)],.01,'96714a',6)
                s.orb(a.lerp(b,.103)+V((.016,.012,.14)),(.035,.039,.022),brass,8)
        # Turned stockings and garters worn above the low buckled shoes.
        for f,h in [(-1,'L'),(1,'R')]:
            s.use('shin'+h)
            x=f*.536
            l([(.511,.321,.361,.007,x),(.649,.333,.348,-.024,x),(.792,.313,.346,-.051,x),
               (.917,.315,.327,-.054,x),(1.102,.332,.38,-.066,x),(1.341,.373,.433,-.073,x),
               (1.552,.392,.466,-.062,x),(1.694,.412,.467,-.031,x),(1.827,.396,.439,.009,x),
               (2.071,.359,.408,.033,x),(2.31,.352,.399,.059,x),(2.544,.332,.376,.081,x)],
              'baab8a',36,.009)
            for i in range(2):
                y=2.043+.088*i
                l([(y,.381,.427,.041,x),(y+.048,.406,.454,.043,x),(y+.098,.391,.436,.046,x)],
                  '8a4e2a' if i else '653727',29,.011,lambda x,y,z,q,j:(x,y+.082*z+.021*cos(q*3),z))
        s.use('pelvis')
        return
    if key=='slinger':
        for f,h in [(-1,'L'),(1,'R')]:
            s.use('shin'+h)
            for k in [-1,1]:
                def lace(x,y,z,q,j):
                    t=sin(q)
                    return x,y+.247*k*t+.032*f,z
                for i in range(3):
                    y=.707+i*.341
                    w=.337+.026*i
                    l([(y,w,w+.028,-.038,f*.536),(y+.097,w,w+.032,-.038,f*.536)],
                       '613a27' if k>0 else '835537',22,warp=lace)
            l([(1.533,.397,.417,-.042,f*.536),(1.649,.398,.425,-.042,f*.536)],hide,24)
        return
    if key=='warakaq':
        from inlay import weave
        for f,h in [(-1,'L'),(1,'R')]:
            s.use('arm'+h)
            brocade(s,(1.497*f,.548,-.025,.556),6.162,6.494,'622c1f','d7a166',14,-.027)
            s.use('shin'+h)
            for i in range(5):
                y=.572+.249*i
                w=.342+.023*i
                l([(y,w,.4+.02*i,-.037,f*.536),(y+.115,w+.015,.424+.019*i,-.047,f*.536)],
                  leather if i%2 else hide,20,warp=lambda x,y,z,q,k:(x,y+sin(q)*.118,z))
                if not s.low and i in (2,4):
                    l([(y+.063,w+.026,.442+.019*i,-.047,f*.536),(y+.127,w+.032,.45+.019*i,-.047,f*.536)],
                      'cfb794',20,warp=lambda x,y,z,q,k:(x,y+sin(q)*.118,z))
        s.use('chest')
        def vest(u,v,p=0):
            q=2.994*(u-.5)
            neck=max(0,1-abs(q)*1.406)
            y=7.758-2.729*v-.735*neck*(1-v)**4
            x=sin(q)*(1.072+.289*sin(pi*(v+.081))-.099*v)
            depth=.541+.382*sin(pi*.812*v+.416)+.282*neck*(1-v)**4+.016*p
            return x,y,cos(q)*(depth+.021*sin(4*v+8*q))+.023
        def back(x,y,z,q,j):
            side=max(0,-sin(q))
            return x,y-.725*max(0,sin(q))**4*min(1,max(0,y-6.83)),z-.136*side
        l([(5.012,.939,.669),(5.803,1.074,.761),(6.896,1.233,.775),
           (7.332,1.208,.653),(7.735,1.097,.441),(7.812,.596,.401)],
           'd4bc8e',46,.022,warp=back)
        weave(s,'sunbird',vest,'debf87','e9d29d',56,58)
        for v,c in ((0,'682419'),(.036,'f1d6ac'),(.068,'4f2b1d')):
            s.line([vest(i/32,v,.892) for i in range(33)],.042,c)
        def belt(u,v):
            x,y,z=vest(.261+.453*v+.066*(u-.5),v,1)
            return x,y,z+.097
        hanging(s,belt,24,5,'63321e')
        for u in (0,1):s.line([belt(u,i/24) for i in range(25)],.023,'a87b51')
        if not s.low:
            for i in range(7):
                for j in range(19):
                    u=.031+(j+.422*(i%2))*.051
                    v=.159+i*.121
                    a,b,c=vest(u,v,1.559)
                    s.panel([(a-.046,b,c+.015),(a,b+.071,c+.018),(a+.046,b,c+.015),(a,b-.066,c+.018)],
                            '9e7347' if (j+i)%3 else 'b38c5a')
        s.use('pelvis')
        for i,col in enumerate(('621e16','a26437','60291b','a9532c')):
            def twine(u,v):
                q=u*tau
                k=i+.994*v
                roll=.058*sin(v*pi)+.014*cos(21*q+.19*i)
                return (sin(q)*(1.141-.015*k+roll),4.682+.132*k-.113*sin(q+.23)+.036*sin(3*q),
                        (.921-.013*k+roll)*cos(q))
            hanging(s,twine,2 if s.low else 5,24 if s.low else 76,col)
            if not s.low:
                s.line([twine(j/72,.14) for j in range(73)],.014,'daad65' if i%2 else '79401e',5)
        brocade(s,(0,1.521,.017,.987),2.762,3.116,'732e1d','d4a169',39,-.051)
        for f in [-1,1]:
            def pendant(u,v,p):
                q=f*(.318+.689*u+.062*v)
                return (sin(q)*(1.286+.352*v),4.733-v*1.554+.058*sin(q*3),
                        cos(q)*(.864+.174*v+.035*p)+.077)
            weave(s,'sunbird_hem',pendant,'7e3524','e8c484',24,42,f<0,f<0)
            for u in (.031,.941):
                s.line([pendant(u,i/16,.646) for i in range(17)],.029,ivory)
        if not s.low:
            for j in range(58):
                q=tau*j/58
                x,z=1.486*sin(q),.921*cos(q)
                y=2.804-.053*sin(q)
                s.rod((x,y,z),(x*1.03,y-.163-.039*cos(29*q),z*1.035),.043,'d3ac72',.023,n=5)
        return
    if key=='janissary':
        for f,h in [(-1,'L'),(1,'R')]:
            s.use('elbow'+h)
            def facing(x,y,z,q,i):
                rise=[.741,.722,.674,.546,.431,.393][i]
                return x,y+.418*(z-rise)+.024*cos(4*q),z-.136*(z-rise)
            l([(5.032,.244,.236,.741,1.64*f),(5.061,.266,.252,.722,1.636*f),
               (5.108,.27,.263,.674,1.628*f),(5.286,.321,.335,.546,1.594*f),
               (5.42,.392,.391,.431,1.579*f),(5.468,.358,.376,.393,1.57*f)],
               'ddd0b2',28,.016,facing)
            spindle(s,(f*1.59,5.341,.508),(f*1.568,5.396,.461),.357,'bfa179',.391,n=19)
            s.use('chest')
            sash(s,'a77840' if f<0 else '5c3d27',f,.109,'d8c397',(.044 if f<0 else 0))
        from belongings import bag
        s.use('pelvis')
        bag(s,(-1.131,4.461,.055),(.941,1.214,.701),'422d21',-1.166)
        s.loft([(4.814,1.153,.888),(5.011,1.174,.937),(5.268,1.106,.894)],
               '584732',31,.068,lambda x,y,z,q,k:(x,y+.118*x,z))
        for f,h in [(-1,'L'),(1,'R')]:
            s.use('arm'+h)
            x=f*1.41
            l([(5.914,.502,.543,.047,x),(6.173,.538,.562,.022,x),(6.407,.501,.527,.045,x),
               (6.788,.552,.589,.031,x),(7.176,.545,.573,.003,x),(7.386,.487,.56,.029,x),
               (7.568,.328,.454,.019,f*1.27)],'b6221b',33,.042,lambda x,y,z,q,k:(x,y+.063*cos(5*q+.68*k),z))
        s.use('chest')
        for f in (-1,1):
            front(s,[(f*.074,6.872,.915,.042,0),(f*.292,7.343,.786,.216,-.012*f),
                     (f*.433,7.732,.651,.237,-.081*f),(f*.466,7.941,.362,.17,-.118*f)],
                  'efe2c5',[(0,'c7ae83',.019)])
        jewel(s,(-.248,5.031,.979),(0,0,1),.178,brass,'9f2823',9)
        for f,h in [(-1,'L'),(1,'R')]:
            s.use('foot'+h)
            l([(.063,.416,.759,.25,.536*f),(.221,.443,.811,.276,.536*f),(.427,.397,.716,.193,.536*f),
               (.549,.373,.519,.054,.536*f)],'922121',20)
        return
    if key=='persian_immortal':
        for i in range(7):
            y=5.419+.268*i
            w=1.112+.065*i
            l([(y,w+.054,1.096),(y+.269,w,1.011)],'ad7d38',28,.009)
            if s.low:continue
            for n in range(17):
                q=(n-8)*.196+(i%2)*.069
                x=(w+.031)*sin(q);z=1.094*cos(q)
                s.panel([(x-.117*cos(q),y+.203,z+.101*sin(q)),(x,y-.006,z+.062),
                         (x+.117*cos(q),y+.203,z-.101*sin(q)),(x,y+.269,z+.011)],
                        tint('dbac5e',.94+.167*cos(i*1.21-n)))
        s.use('pelvis')
        brocade(s,(0,1.156,0,.924),4.767,5.153,'583023','cd9d4b')
        from inlay import weave
        for f in [-1,1]:
            def fronts(u,v,thread):
                # The woven panels open along the outside of the knee.
                a=(.041+.042*v)+u*(1.129-.055*v)
                w=1.178+.404*v
                t=.037*sin(5*a+v)+.048*v*cos(14*a+.33)+.019*thread
                return f*(w+t)*sin(a),4.819-2.092*v+.056*cos(6*a)*v,(1.011+.041*v+t)*cos(a)+.027
            weave(s,'immortal',fronts,'b82d1d','f3bd5c',37,55,f<0,f<0)
            for u in [.004,.076,1]:
                s.line([fronts(u,j/19,.845) for j in range(20)],.037 if u<.05 else .021,brass if u<.05 else gold,6)
            s.use('thigh'+('R' if f>0 else 'L'))
            x=.535*f
            s.loft([(1.907,.411,.456,.094,x+.051*f),(2.114,.448,.532,.126,x+.047*f),
                    (2.561,.536,.571,.083,x+.031*f),(3.001,.552,.577,.076,x),(3.289,.536,.563,.062,x)],
                   '97261e',35,.034,warp=lambda x,y,z,q,j:(x,y+.135*z+.077*sin(q*3.0+j),z))
            s.use('pelvis')
        brocade(s,(0,1.564,.044,1.106),2.317,2.733,'a83627','dfad55',28)
        # The slender crescent suspended at the sash echoes the lower
        # silhouette of the painted figure. Its gold bindings follow the cord.
        s.use('thighR')
        crescent=[(1.372,1.937,-.286,.041),(1.491,2.167,-.231,.054),
                  (1.631,2.273,-.188,.067),(1.693,2.577,-.153,.079),
                  (1.644,3.017,-.147,.091),(1.373,3.665,-.176,.084),
                  (1.321,4.127,-.146,.079),(1.545,4.676,-.199,.099),
                  (1.612,5.033,-.304,.082),(1.642,5.258,-.378,.071),
                  (1.741,5.379,-.42,.053),(1.893,5.409,-.442,.036)]
        s.contour(crescent,'683520',13)
        if not s.low:
            s.contour([(x+.046,y,z+.039,r*.385) for x,y,z,r in crescent],'bc8846',9)
        for i in (2,4,7,9):
            a,b=V(crescent[i][:3]),V(crescent[i+1][:3])
            spindle(s,a,a.lerp(b,.288),crescent[i][3]*1.149,brass,n=10)
        s.contour([(1.002,4.308,-.016,.091),(1.288,4.131,-.127,.131),
                   (1.376,3.842,-.214,.121),(1.056,3.684,-.237,.094)],hide,13)
        s.use('pelvis')
        for f,h in [(-1,'L'),(1,'R')]:
            s.use('arm'+h)
            x=1.443*f
            def sleeve(x,y,z,q,j):
                return x,y+.063*sin(q*5+.543*j)-.14*z,z
            l([(5.972,.456,.489,0,x),(6.143,.547,.601,0,x),
               (6.548,.577,.627,0,x),(7.057,.513,.549,.05,x)],'a13021',31,.033,sleeve)
            for y in (6.012,6.164):
                l([(y,.554,.604,.005,x),(y+.061,.579,.614,.029,x)],'d4994c',33,.019,sleeve)
        s.use('chest')
        # Raised borders and ornaments define a leather baldric across the scales.
        sash(s,'4d291a',1,.178,'ba9652',.176)
        # Gold scales turn over the chest, including at field resolution.
        for j in range(8):
            y=5.408+.243*j
            w=1.245+.047*j
            for n in range(-6,7):
                a=n*.229+.092*(j%2)
                def plate(u,v):
                    q=a+(u-.5)*(.214-.041*v)
                    r=.042+.043*sin(pi*u)+.036*cos(v*2.873)
                    x=(w+r)*sin(q)
                    z=(1.129+r)*cos(q)
                    return x,y+.286*v+.096*abs(2*u-1)**2*(1-v),z
                hanging(s,plate,2 if s.low else 5,3 if s.low else 6,tint('c69a53',.894+.217*cos(n*3.487+j*.778)))
                if not s.low:s.line([plate(i/6,.045) for i in range(7)],.014,'835532',5)
        for j in range(6):
            x=-.349+.185*j
            o((x,5.847+.217*j,1.205+.029*sin(j)),(.061,.069,.043),gold,9)
