"""Elephant companies, with separate feet, ear fans, trunk and howdah rigs."""
from forge import *
import team_finish as detail
from regalia import hanging
from ensemble import compose
from weave import brocade

def legs(s,c,t):
    l,o=s.loft,s.orb
    for f,h in [(-1,'L'),(1,'R')]:
        for front in [True,False]:
            x=(1.571 if front else 1.627)*f
            v=2.343 if front else -2.521
            offset=.255 if front else -.219
            base=('fore' if front else 'hind')+h
            s.use('mount')
            o((x*.882,5.583,v),(1.256,2.464,1.519),c,26)
            s.joint(base,'mount',(x,5.502,v))
            l([(2.48,.689,.74,v+offset,x),(2.81,.741,.821,v+offset,x),(3.104,.774,.791,v+.68*offset,x),
               (3.599,.847,.914,v-.14*offset,x),(4.329,.948,1.117,v-offset,x),
               (5.014,1.081,1.289,v-.719*offset,x),(5.893,1.126,1.351,v-.051,x*.95),
               (6.599,.973,1.035,v-.016,x*.896),(7.066,.826,.906,v-.189,x*.829)],c,27,.016)
            s.joint(base+'Leg',base,(x,2.743,v+offset))
            l([(.393,.72,.727,v,x),(.718,.657,.688,v-.128*offset,x),
               (.926,.663,.702,v-.175*offset,x),(1.226,.677,.731,v-.082*offset,x),
               (1.74,.699,.71,v+.047,x),(2.312,.746,.761,v+.776*offset,x),
               (2.618,.779,.842,v+offset,x),(2.908,.644,.758,v+offset,x)],tint(c,.944),24,.012)
            for j in range(3 if s.low else 8):
                y=2.076+j*.094
                w=.741+.017*j
                l([(y,w,w+.047,v+offset,x),(y+.069,w,w+.053,v+offset,x)],tint(c,.811+.146*sin(j*2.338)),24,
                  warp=lambda u,h,z,q,k:(u,h+.051*sin(3*q),z))
            brocade(s,(x,.724,v,.739),.837,1.177,'643c25',t,16)
            s.joint(base+'Hoof',base+'Leg',(x,.487,v))
            l([(.034,.741,.768,v+.057,x),(.128,.788,.821,v+.046,x),
               (.368,.799,.817,v+.049,x),(.557,.732,.757,v+.018,x),(.784,.679,.714,v,x)],c,22,.017)
            for n in range(-2,3):
                q=n*.524
                o((x+.708*sin(q),.222,v+.769*cos(q)+.019),(.191,.141,.106),'958779',12)
    s.use('mount')

def pinna(s,f,h,hue,royal):
    """An ear has a thick root, a scalloped rim and two continuous faces."""
    s.joint('ear'+h,'bridle',(1.813*f,7.682,4.116))
    def fan(u,v,d=0):
        arch=sin(v*pi)**.717
        flare=(1.401 if royal else 1.287)+.646*arch-.652*v*v
        x=1.701+u*flare+.368*sin(pi*u)*arch+.131*arch
        y=8.868-3.382*v+.359*sin(u*3.463)*(1-v)-.532*u*u
        y+=.219*(1-2*v)*u-.126*sin(v*2.69+u*7.413)*u
        y+=.077*sin(17.323*u+v*2.05)*u*v
        folds=.193*cos(8*v+.593*u)+.042*sin(19*v-u*5.017)
        z=5.52-u*(2.032+.246*arch)+.325*sin(3.791*u)-.33*v+folds*u+.221*v*v*u
        z+=d*(.048+.137*(1-u)+.047*sin(v*pi))
        return x*f,y,z
    n,m=(8,9) if s.low else (24,31)
    front='66544b' if royal else '786052'
    for face in (-1,1):
        def side(u,v):return fan(u if f*face<0 else 1-u,v,face)
        def paint(i,j):
            u=(j+.5)/m
            if f*face>0:u=1-u
            v=(i+.5)/n
            fleck=.124*sin(j*2.757+.671*i)*cos(i*4.482)
            lobe=u**3+.287*v
            value=.867+fleck-.182*v+.122*cos(u*9.48+v*3)+.203*lobe
            return tint((front if u<.922 else '936956' if royal else '916b59') if face>0 else hue,value)
        start=len(s.xyz)
        hanging(s,side,n,m,paint)
        # Anchor the cartilage at the temple while the outer lobe flaps.
        for i in range(n+1):
            for j in range(m+1):
                t=(j/m if f*face<0 else 1-j/m)
                weight=round(225*max(0,1-2.913*t)**2)
                s.weights[start+i*(m+1)+j]=(255-weight,weight,0,0)
    def rim(spline,k,flip):
        hanging(s,lambda u,v:spline(1-u if flip else u,2*v-1),2,k,tint(hue,.641))
        s.contour([(*spline(i/k,.695),.059+.027*sin(pi*i/k)) for i in range(k+1)],tint(front,1.117),8)
    rim(lambda t,d:fan(1,t,d),n,f<0)
    rim(lambda t,d:fan(t,0,d),m,f>0)
    rim(lambda t,d:fan(t,1,d),m,f<0)
    if s.low:return
    for i in range(7):
        # Irregular, branching veins radiate from behind the eye.
        v0=.092+.131*i
        path=[]
        for j in range(14):
            t=j/13
            u=.134+.791*t
            v=.276+(.261+.29*t)*(v0-.461)+(.497*v0-.154)*t+.027*sin(11*t+3*i)
            path.append((*fan(u,min(.977,max(.04,v)),.985),.042-.031*t))
        s.contour(path,tint(front,.817+.104*cos(i)),6)
    for i in range(19):
        t=(i+.5)/19
        s.orb(fan(.954-.05*sin(i*3.318),t,1),(.033,.044,.027),tint(front,1.048+.436*sin(4.217*i)),6)

def face(s,hue,t,royal):
    l,o=s.loft,s.orb
    s.joint('bridle','mount',(0,6.712,3.199))
    l([(4.626,.847,.857,4.31),(5.078,1.514,1.468,4.262),(5.621,1.828,1.79,4.174),
       (6.536,2.097,1.878,4.203),(7.09,2.272,1.902,4.219),(7.843,2.228,1.978,4.248),
       (8.463,2.016,1.828,4.191),(9.143,1.548,1.431,4.072),(9.52,1.014,.979,4.171),
       (9.68,.514,.486,4.097)],hue,40,.013)
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('bridle')
        o((1.478*f,6.923,5.573),(.324,.277,.189),tint(hue,.63),18)
        o((1.51*f,6.934,5.697),(.179,.144,.162),ink,16)
        o((1.602*f,6.99,5.818),(.031,.032,.026),bone,11)
        s.contour([(1.291*f,6.963,5.788,.037),(1.43*f,7.061,5.833,.076),
                   (1.626*f,7.076,5.741,.081),(1.743*f,6.986,5.624,.044),
                   (1.778*f,6.883,5.536,.018)],tint(hue,1.353),11)
        s.contour([(1.277*f,6.923,5.814,.019),(1.43*f,6.819,5.836,.058),
                   (1.627*f,6.837,5.729,.061),(1.757*f,6.909,5.537,.024)],tint(hue,.971),11)
        s.contour([(f*.892,7.389,6.014,.098),(1.327*f,7.237,5.826,.146),
                   (1.761*f,7.212,5.538,.163),(1.868*f,6.97,5.263,.053)],tint(hue,1.218),13)
        if not s.low:
            for j in range(5):
                y=6.784-.083*j
                s.line([(1.227*f,y+.076,5.799),(1.492*f,y-.108,5.713),
                        (1.714*f,y-.04,5.438),(1.849*f,y+.086,5.181)],.031,tint(hue,.779+.091*(j%2)),6)
        s.contour([(f*.884,6.326,5.323,.671),(f*1.037,5.81,5.878,.584),
                   (f*1.139,5.324,6.343,.482),(f*1.171,4.864,6.702,.372)],hue,20)
        s.contour([(f*1.109,5.155,6.484,.325),(f*1.174,4.832,6.784,.353),
                   (f*1.356,4.371,7.214,.316),(f*1.568,4.061,7.671,.254),
                   (f*1.753,3.841,7.995,.197),(f*1.842,3.682,8.271,.151),
                   (f*1.914,3.574,8.657,.088),(f*1.946,3.546,8.972,.017)],'c7b498',30)
        for j in range(2):
            spindle(s,(1.142*f,4.985-j*.298,6.678+j*.319),(1.229*f,4.827-j*.307,6.847+j*.321),
                    .411-j*.047,brass,.383-j*.04,n=22)
        detail.tusks(s,f,royal)
        pinna(s,f,h,hue,royal)
    s.use('bridle')

def trunk(s,hue,royal):
    # Rings have two influences at each joint. Rolling the tip does not open
    # the seam across the underside or move the painted forehead plate.
    points=[(0,7.414,5.583,.919),(0,6.876,5.998,.831),(0,6.242,6.222,.761),
            (0,5.682,6.397,.666),(0,4.921,6.534,.619),(0,4.197,6.651,.579),
            (0,3.513,6.899,.562),(0,2.71,7.137,.518),(0,1.982,7.486,.471),
            (0,1.476,7.839,.434),(0,1.192,8.221,.398),(0,1.141,8.579,.373),
            (0,1.213,8.891,.311),(0,1.516 if royal else 1.688,9.091,.278)]
    if not royal:
        points[6:]=[(0,3.513,6.711,.557),(0,2.853,6.682,.532),(0,2.147,6.652,.476),
                    (0,1.662,6.554,.447),(0,1.223,6.32,.398),(0,1.026,5.942,.354),
                    (0,1.093,5.597,.322),(0,1.363,5.333,.227)]
    names=['trunk','trunk1','trunk2','trunk3']
    for i,name in enumerate(names):
        s.joint(name,names[i-1] if i else 'bridle',points[(1,5,8,11)[i]][:3])
    rings=25 if s.low else 96
    n=12 if s.low else 32
    for j in range(rings+1):
        k=(len(points)-1)*j/rings;i=min(int(k),len(points)-2)
        # The tangent remains continuous at the four skin joints.
        a,b=V(points[i][:3]),V(points[i+1][:3])
        prev=V(points[max(0,i-1)][:3])
        after=V(points[min(i+2,len(points)-1)][:3])
        u0=k-i
        c0=(b-prev)*.5
        c1=(after-a)*.5
        qa=2*(a-b)+c0+c1
        qb=3*(b-a)-2*c0-c1
        center=a+u0*(c0+u0*(qb+u0*qa))
        radius=points[i][3]*(1-u0)+points[i+1][3]*u0
        axis=(c0+2*u0*qb+3*u0*u0*qa).normalized()
        u=V((1,0,0))
        v=u.cross(axis)
        active=0;weight=0
        for index,knot in enumerate((5,8,11)):
            if k>knot-.96:active=index+1;weight=max(0,1-(k-knot+.96)/1.92)
        s.use(names[active])
        for idx in range(n):
            q=idx*tau/n
            point=center+(u*cos(q)+v*sin(q))*radius*(1+.038*sin(12.756*k+.383*sin(q))+.013*cos(17*q+3*k))
            s.point(point,hue,.892+.135*cos(12.756*k+.623*sin(q)),weight)
            if j:
                h=len(s.xyz)-1;h1=h+1 if idx<n-1 else h+1-n
                s.faces.append((h-n,h,h1,h1-n))
    # Keep both nostrils and the raised lip normal to the last ring.
    tip=len(s.xyz)-n
    s.faces.append(tuple(reversed(range(tip,tip+n))))
    for f in (-1,1):
        p=center+u*(f*radius*.435)+axis*.018
        spindle(s,p-axis*.069,p+axis*.007,radius*.445,tint(hue,.783),radius*.422,.887,16)
        spindle(s,p+axis*.006,p+axis*.019,radius*.309,'2a2321',radius*.263,.813,16)
    s.contour([(*(center+v*radius*.773-axis*.099),.116),
               (*(center+v*radius*.853+axis*.042),.102),
               (*(center+v*radius*.847+axis*.122),.068)],hue,12)

def caparison(s,c,t,royal):
    s.use('bridle')
    def cap(u,v):
        q=(u-.5)*(2.539-1.523*v)
        x=(2.168-1.014*v)*sin(q)
        y=9.266-2.489*v+.132*cos(5*q)-.623*v*cos(q)
        z=4.397+(1.241+1.473*v+.43*sin(v*pi))*cos(q)
        return x,y,z
    first=len(s.xyz)
    hanging(s,cap,22,34,lambda i,j:tint('a98354',.958+.083*cos(3.47*j+i*.31)))
    s.surface[first:]=[236]*(len(s.xyz)-first)
    s.metal[first:]=[197]*(len(s.xyz)-first)
    for n in (-1,1):
        def hem(v,w):return V(cap(.5+n*w,v))+V((n*.023,.02,.088))
        for line in (.129,.329,.432):
            s.line([hem(j/25,line+.026*sin(9*j/25)) for j in range(26)],.037,brass,7)
        for i in range(5):
            pt=hem(.162+.149*i,.283)
            jewel(s,pt,(.353*n,.413,1),.135,brass,'57272a',6)
    for i in [0,1]:
        s.line([cap(i,k/26) for k in range(27)],.079,brass)
        s.line([cap(k/26,i) for k in range(27)],.077,brass)
    for i in range(3):
        jewel(s,V(cap(.5,.214+.297*i))+V((0,.039,.106)),(0,.371,1),.399-i*.061,brass,'78252a' if i==1 else gold,9)
    if not s.low:
        for u in [.052,.948]:
            for i in range(10):s.orb(cap(u,.053+i*.1),(.07,.072,.073),gold,10)
    detail.brow_plate(s,cap,royal)
    def collar(u):
        q=1.742*u
        return V((2.103*sin(q),4.369+1.527*u*u,3.082+1.806*cos(q)))
    for y in [0,.142]:
        s.line([collar(i/18)+V((0,y,0)) for i in range(-18,19)],.089,brass if y else hide)
    for i in range(-12,13):
        a=collar(i/12)
        s.orb(a,(.096,.112,.101),brass,9)
        tone='a42823' if royal else 'cb681c'
        drop=.711+.114*sin(i*2.272)
        s.contour([(*a,.077),(*(a+V((.071*i/12,-.162,.019))),.116),
                   (*(a+V((.104*i/12,-drop*.82,.083))),.173),
                   (*(a+V((.113*i/12,-drop,.096))),.162)],tone if i%2 else t,9)
    s.use('mount')
    def cloth(f,u,v):
        # Cross the spine, then fall outside the moving shoulder and rear leg.
        q=.527+v*2.233
        fold=.193*cos(8*u*pi+.72*v)+.071*sin(24*u+v*3)
        width=3.057-.071*cos(2*pi*u)+fold*.511
        x=f*width*sin(min(pi/2,q+.401*v))
        y=8.996-(5.497 if royal else 4.396)*v+.078*sin(10*u+v)+.063*cos(tau*u)
        z=-1.021+(u-.5)*(4.258 if royal else 3.899)+.293*v*cos(pi*u)-.179*v
        z-=.294*u**3*sin(pi*v)
        return x,y,z
    for f in [-1,1]:
        def side(u,v):return cloth(f,u if f>0 else 1-u,v)
        hanging(s,side,24,39,lambda i,j:tint(c,1.015+.221*cos(j*.672+i*.373)))
        if not s.low:
            for j in range(14):
                for v in (.879,.914):
                    at=V(side(.063+.067*j,v))+V((.069*f,0,0))
                    jewel(s,at,(f,0,0),.113,brass,gold if royal else '99391d',5)
        for edge in [0,.839,.951,1]:
            s.line([side(i/32,edge) for i in range(33)],.077,t,9)
        for edge in [0,.05,.954,1]:
            s.line([side(edge,i/22) for i in range(23)],.071,t,8)
        for i in range(19):
            x,y,z=side((i+.5)/19,1)
            spindle(s,(x,y+.041,z),(x,y-.312-.089*sin(2*i),z),.057,'c47526' if not royal else t,.096,n=9)
        if royal:
            from inlay import weave
            def rose(u,v,p):
                return V(side(.143+.714*u,.224+.588*v))+V((f*(.042+.022*p),0,0))
            weave(s,'lotus',rose,c,'edb457',56,56,f<0,True)
            jewel(s,rose(.5,.5,1),(f,0,0),.247,brass,gold,12)
            for j in range(19):
                a=tau*j/19
                pt=rose(.5+.44*sin(a),.5+.46*cos(a),1)
                s.orb(pt,(.051,.042,.041),gold,8)
        else:
            # Embroidered lotus fans follow the folds of the saffron cloth.
            def thread(u,v):
                return V(side(u,v))+V((f*.067,.019,0))
            for v in (.237,.749):
                s.line([thread(.067+.861*j/36,v) for j in range(37)],.053,'933922',7)
            for j in range(4):
                u=.173+.217*j
                for h in (-1,0,1):
                    def petal(t):
                        a=pi*t
                        return thread(u+.037*sin(2*a)+h*.069*sin(a)**2,
                                      .713-(.328-.087*abs(h))*sin(a)**2)
                    s.line([petal(i/16) for i in range(17)],.039,'e7a343',7)
                s.orb(thread(u,.707),(.089,.091,.092),'80271d',9)
        detail.lotus_border(s,side,f,royal)
    # Bridge the saddle between the two side panels.
    def top(u,v):
        edge=cloth(1,v,0)
        return ((2*u-1)*edge[0],edge[1]+.297*sin(pi*u),edge[2])
    hanging(s,top,15,19,c)
    # Fold the lip back into the pad. A one-sided cut leaves a hole when the
    # rider turns away from the gallery camera.
    for rear in (0,1):
        def fold(u,v):
            x,y,z=top(u,rear)
            return x*(1-.17*v),y-.627*v,z+(.258 if rear==0 else -.238)*v
        hanging(s,fold,5,24,tint(c,.793))
        s.line([top(i/24,rear) for i in range(25)],.062,t,7)
        for f in (-1,1):
            def lining(u,v):
                x,y,z=cloth(f,rear,v)
                return x*(1-.242*u),y-.102*u,z+(.464 if rear==0 else -.322)*u
            hanging(s,lining,16,5,tint(c,.721))
    s.loft([(8.311,2.107,2.911,-.361),(8.758,1.746,2.529,-.588),(8.986,1.368,2.127,-.447)],hide,26,.025)
    if royal:
        shell(s,(0,8.926,-1.081),(3.395,.631,3.63),'613522',cut=.146)
        for f in (-1,1):
            for j in (-1,1):
                x=1.599*f;z=-1.083+j*1.606
                spindle(s,(x,8.729,z),(x,10.887,z),.123,wood,.117)
                s.orb((x,10.911,z),(.173,.179,.173),brass)
            shell(s,(f*1.599,9.813,-1.107),(.144,1.532,3.235),'613521',cut=.077)
            shell(s,(0,9.801,-1.083+f*1.608),(3.071,1.496,.148),'6b3c23',cut=.086)
            for i in range(11):
                z=-2.544+i*.299
                shell(s,(f*1.702,9.801,z),(.149,1.531,.297),tint('6b4329',.881+.293*sin(2.933*i)),cut=.073)
                if not s.low:
                    for y in [9.236,10.363]:s.orb((f*1.797,y,z),(.048,)*3,brass,8)
            for y in [9.081,10.562]:
                spindle(s,(1.675*f,y,-2.789),(1.675*f,y,.664),.112,t,n=10)
                spindle(s,(-1.581,y,-1.054+f*1.619),(1.617,y,-1.054+f*1.619),.109,t,n=10)
            jewel(s,(f*1.856,9.801,-1.115),(f,0,0),.501,brass,'744824',12)

def halter(s,royal):
    """Run each braided lead from the headband to a separate moving hand."""
    for f,side in [(-1,'L'),(1,'R')]:
        if not royal and side=='R':continue
        s.use('bridle')
        start=V((1.416*f,9.358,4.966))
        end=V((f*.962,10.295,2.742))
        s.contour([(1.422*f,8.513,5.511,.064),(1.418*f,8.817,5.277,.108),
                   (1.406*f,9.199,5.114,.096),(*start,.085)],'704226',9)
        jewel(s,start,(f,.379,.328),.132,brass,gold,7)
        s.joint('lead'+side,'bridle',start)
        count=6 if s.low else 11
        for j in range(8):
            t=j/7
            p=start.lerp(end,t)+V((f*.247,.068,-.083))*sin(pi*t)
            s.joint('cord'+side+str(j),'mount',p)
            base=len(s.xyz)
            for i in range(count):
                q=tau*i/count
                w=.059+.009*cos(q*3+j*1.741)
                s.point(p+V((w*cos(q),w*sin(q),0)),'4e281a' if i%3 else '8a552b')
                if j:
                    a=base+i
                    b=base+(i+1)%count
                    s.faces.append((a-count,b-count,b,a))
    s.use('mount')

def elephants(s,a):
    from people import dress
    k=s.key;royal=k=='maurya_war_elephant'
    skin='59555b' if royal else '67625d';t='b78a49' if royal else 'bc8e4b'
    def body(x,y,z,q,j):
        return x,6.097-z,y
    s.loft([(-4.419,.335,.503),(-4.11,1.12,1.461),(-3.72,1.916,2.162),(-2.99,2.449,2.554),
            (-2.071,2.734,2.713),(-1.179,2.748,2.714,.087),(-.416,2.819,2.727,.154),(.357,2.783,2.804,.077),
            (1.251,2.675,2.831,-.106),(2.561,2.342,2.645,-.112),(3.442,2.038,2.061),
            (4.106,1.287,1.317),(4.268,.681,.928)],skin,42,.009,body)
    s.joint('tail','mount',(0,6.836,-4.186))
    s.contour([(0,6.896,-4.026,.21),(.079,6.137,-4.676,.176),(.167,4.329,-4.859,.096),
               (.037,2.786,-5.286,.09),(-.188,2.366,-5.579,.036)],skin,16)
    for i in range(13):
        q=tau*i/13
        s.contour([(.057,2.907,-5.168,.046),(.091*cos(q),2.389,-5.407+.111*sin(q),.067),
                  (-.233+.152*cos(q),1.76+.134*cos(q*3),-5.629+.161*sin(q),.018)],'3c2921',7)
    legs(s,skin,t)
    face(s,skin,t,royal)
    trunk(s,skin,royal)
    # Distinguish wrinkled hide from the dyed weave and painted gold.
    for i,material in enumerate(s.surface):
        if material!=95:continue
        s.surface[i]=225
        x,y,z=vec(s.xyz[i])
        # Irregular pigmentation on the folds, warm light on the shoulder.
        folds=.066*cos(9.57*y+.63*z+1.17*x)+.082*sin(6.21*x+4.13*z-3.27*y)
        level=.981+folds+.167*math.exp(-((y-5.36)/1.432)**2-((abs(z)-2.387)/.991)**2)
        s.colors[i]=tuple(min(65535,round(v*level)) for v in s.colors[i])
    detail.elephant_hide(s)
    caparison(s,'781923' if royal else 'b05516',t,royal)
    halter(s,royal)
    if royal:
        detail.howdah(s)
        # The guard sits on the bench with both feet on the howdah floor.
        shell(s,(.671,9.617,-1.348),(.771,.783,1.722),'58301d',cut=.093)
        shell(s,(.524,10.045,-1.348),(1.091,.209,1.743),'7f2e1f',cut=.126)
        guard=Sculpt('howdah',s.low)
        dress(guard,dict(family='foot',main='611d18',trim=t,hat='turban',prop='team',coat='tunic'))
        compose(s,guard,'C',(.395,7.997,-1.427),.598,'mount')
        s.use('handR_C')
        x,y,z=s.bones['handR_C'][1]+V((0,-.086,.088))
        spindle(s,(x,y-1.367,z),(x,y+2.608,z),.061,wood,n=8)
        detail.spear(s,(x,y,z),2.561,3.312,.159,steel)
        s.use('handL_C')
        x,y,z=s.bones['handL_C'][1]+V((0,-.087,.087))
        for j,(r,c) in enumerate(((.891,hide),(.934,brass),(.808,'692c18'),(.706,'985533'),(.407,brass))):
            spindle(s,(x,y,z+.079*j),(x,y,z+.107+.081*j),r,c,n=33)
        jewel(s,(x,y,z+.447),(0,0,1),.296,brass,gold,11)
        for i in range(12):
            q=tau*i/12
            s.orb((x+.639*cos(q),y+.639*sin(q),z+.375),(.065,)*3,brass,10)
    start=len(s.xyz)
    s.size=.711 if royal else .782
    s.origin=V((0,(9.379 if royal else 9.244)-4.478*s.size,2.117 if royal else 1.823))
    dress(s,dict(a,prop='team',coat='tunic',main='7b2424' if royal else 'a66543',hat='turban'),True)
    s.use('chest')
    from weave import sash
    sash(s,'902f26' if royal else '7b4223',-1,.216,brass,.093)
    # The mahout's folded diagonal cloth sits above the tunic and travels with
    # the rib cage. Its wrapped end and brooch are visible in profile.
    def wrap(u,v):
        x=1.046-2.078*v+(u-.5)*(.677+.209*sin(pi*v))
        y=7.741-2.553*v+.363*(u-.5)
        z=.148+(.889+.137*sin(pi*v))*sqrt(max(.073,1-(x/1.531)**2))+.047*sin(16*u+5*v)
        return x,y,z
    hanging(s,wrap,21,12,lambda i,j:tint('972720' if royal else 'c68836',.931+.197*sin(j*1.285+i*.213)))
    for u in (.048,.858,.966):
        s.line([wrap(u,j/24) for j in range(25)],.024,gold,6)
    # Turn the sash over the shoulder and tuck the gathered ends into the belt.
    def fold(u,v):
        x,y,z=wrap(u,0)
        return x+.092*sin(pi*v),y+.191*sin(pi*v)-.569*v*v,z-(z+.671)*v
    hanging(s,fold,13,10,lambda i,j:tint('802118' if royal else 'ae702a',.926+.137*sin(j+i*.231)))
    for u in (.069,.914):
        s.line([fold(u,i/14) for i in range(15)],.027,brass,7)
    jewel(s,wrap(.38,.172),(.461,.193,.817),.184,brass,'8b2219',6)
    s.use('pelvis')
    for i in range(3):
        y=4.811+.149*i
        s.loft([(y,1.241,.963),(y+.086,1.271,.992),(y+.177,1.197,.953)],
               tint('951f1b' if royal else 'e9d2a3',.891+.072*i),29,.026,
               warp=lambda x,y,z,q,j:(x,y-.136*x+.064*sin(2*q+.614*i),z))
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('arm'+h)
        for i in range(2):
            y=6.414+i*.137
            s.loft([(y,.48,.483,-.04,f*1.453),(y+.056,.484,.499,-.048,f*1.443),
                    (y+.111,.459,.487,-.057,f*1.447)],'922616' if i else brass,26,.031)
    s.use('handR')
    if not royal:
        x,y,z=(s.bones['handR'][1]-s.origin)/s.size+V((-.001,-.143,.137))
        spindle(s,(x,y-1.133,z),(x,y+3.526,z),.073,wood,.067,n=11)
        detail.spear(s,(x,y,z),3.471,4.419,.169,steel)
    for f in [-1,1]:
        detail.pleated_wrap(s,f,royal)
    slots=list(s.bones)
    def separate(p,joint):
        if not joint.startswith(('thigh','shin','foot')):return p
        x,y,z=p
        f=1 if joint.endswith('R') else -1
        # Rest the thigh on the sloping neck and curl the lower leg back.
        fall=(9.481 if royal else 9.347)-y
        dist=min(1,max(0,fall/1.279))
        low=min(1,max(0,(fall-1.123)/1.134))
        width=1.729 if royal else 1.639
        x+=.391*f*low
        y+=.132*dist-.124*low
        z+=.129*dist-.341*low
        return V((x+f*dist*width,y-.046*dist,z-(.711 if royal else .473)*dist))
    # Tuck the base garment under the continuous outer dhoti.
    for i in range(start,len(s.xyz)):
        if slots[s.joints[i][0]].startswith('thigh') and s.surface[i]==38:
            x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
            ax=math.copysign(1.46,x)
            v=min(1,max(0,(4.62-y)/1.3))
            x+=(ax-x)*.239*v
            z+=(.846-z)*.193*v
            s.xyz[i]=blender(s.origin+s.size*V((x,y,z)))
        s.xyz[i]=blender(separate(vec(s.xyz[i]),slots[s.joints[i][0]]))
    for name in slots:
        base,p,ix=s.bones[name]
        if not name.endswith('_C'):s.bones[name]=base,separate(p,name),ix
    from team_seat import fit
    for i,p in enumerate(s.xyz):
        s.xyz[i]=blender(fit(slots[s.joints[i][0]],*vec(p)))
    detail.character(s)
