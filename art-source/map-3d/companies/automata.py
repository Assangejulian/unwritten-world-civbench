"""The heavy ochre automaton and the smaller, fully enclosed scout."""
from forge import *
coal='171719'; rubber='211f20'; graphite='38363a'; gunmetal='545054'; nick='928979'
ochre='a18562'; light='c7aa7a'; pale='dfc798'; brown='68533f'; grey='726b60'; trim='44372b'
glass='09979d'; cyan='0addf5'; ice='bcffff'

def alloys():
    enamel(ochre,light,pale,brown,grey,nick,trim,'b89265','66513b','b3a88f','6e6654',metal=.88)
    enamel(graphite,gunmetal,'28292b','514c46','504838','424145','524e42','8e815f',metal=.938)
    enamel(coal,rubber,metal=.61)

def casting(s,profile,hue,normal,width=24,height=14):
    """Thin, curved shell with a turned flange and a forged leading edge."""
    n=max(5,width//3) if s.low else width
    m=max(4,height//3) if s.low else height
    def axis(u,t):
        a=profile(min(1,u+.01),t)-profile(max(0,u-.01),t)
        b=profile(u,min(1,t+.01))-profile(u,max(0,t-.01))
        out=a.cross(b).normalized()
        return out if out.dot(normal)>0 else -out
    a=profile(.51,.5)-profile(.49,.5)
    b=profile(.5,.51)-profile(.5,.49)
    reverse=a.cross(b).dot(normal)<0
    base=len(s.xyz)
    for j in range(m+1):
        for i in range(n+1):
            u=i/n;t=j/m
            d=min(i,n-i,j,m-j)
            p=profile(u,t)
            face=axis(u,t)
            lift=.012 if s.low else .045 if d==1 else .023
            if not d:lift=-.035
            if d==1:s.edge[len(s.xyz)]=183
            s.point(p+face*lift,hue,(.433 if not d else 1.08 if d==1 else .977)*(.976+.067*sin(4*u+2*t)))
            if i*j:
                k=len(s.xyz)-1
                quad=(k-n-2,k-n-1,k,k-1)
                s.faces.append(tuple(reversed(quad)) if reverse else quad)
    if s.low:return
    edge=[(i,0) for i in range(n)]+[(n,j) for j in range(m)]+[(i,m) for i in range(n,0,-1)]+[(0,j) for j in range(m,0,-1)]
    h=len(s.xyz)
    for i,j in edge:
        s.point(profile(i/n,j/m)-axis(i/n,j/m)*.141,trim,.57)
    for k,(i,j) in enumerate(edge):
        next=(k+1)%len(edge)
        ii,jj=edge[next]
        quad=(base+j*(n+1)+i,h+k,h+next,base+jj*(n+1)+ii)
        s.faces.append(tuple(reversed(quad)) if reverse else quad)


def cyclops(s):
    # The round socket, brow, cheeks and glass all turn with one head.
    s.joint('head','body',(0,10.819,.78))
    spindle(s,(0,10.499,.637),(0,11.42,1.047),.694,rubber,.617,n=22)
    for i in range(3):
        h=10.633+.211*i
        spindle(s,(0,h,.719+.091*i),(0,h+.144,.782+.083*i),.738,gunmetal,n=25)
    def bend(x,y,z,q,j):return x,11.731-z-.087*y,y
    s.loft([(-.043,.322,.409),(.014,.546,.604),(.248,.812,.836),
        (.547,1.038,.994),(.904,1.113,1.02),(1.311,1.137,.973),
        (1.732,1.032,.912),(2.104,.89,.827),(2.365,.671,.704),
        (2.433,.496,.534)],graphite,37,warp=bend)
    # The top and side lames share a crown. The middle strip arches
    # forward over the recessed eye instead of ending at a vertical plane.
    def helmet(a,t,extra=0):
        q=t*2.716-.199
        w=1.169-.733*(1-t)**4-.359*t**4
        h=1.101-.274*(1-t)**4-.341*t**4
        x=(w+extra)*signed(sin(a),.91)
        y=11.651+(h+extra)*signed(cos(a),.86)-.109*(q-1.12)+.084*sin(3.144*t)
        z=q-.527*sin(a)**2*t**3+.117*cos(a)*t
        return V((x,y,z))
    for f in (-1,1):
        def hood(u,t):
            return helmet(f*(.046+1.074*u+.097*t),t,.035)
        casting(s,hood,gunmetal,V((f*.379,.914,.131)),18,24)
        def flange(u,t):
            return helmet(f*(1.171+.909*u+.064*t),.121+.815*t,.014)
        casting(s,flange,grey,V((f,.062,.081)),13,16)
        if not s.low:
            s.contour([(*helmet(f*.483,k/12,.062),.039) for k in range(2,13)],nick,8)
            s.contour([(*helmet(f*1.165,k/12,.064),.047) for k in range(2,13)],brown,9)
            for k in [2,5,9]:
                p=helmet(f*.844,k/12,.086)
                jewel(s,p,(f*.72,.73,.139),.067,nick,trim)
        # Pivot behind the high cheek, interrupted by two shallow ribs.
        spindle(s,(f*.899,11.622,.994),(f*1.125,11.622,.994),.592,rubber,n=26)
        jewel(s,(f*1.118,11.622,.994),(f,.006,.016),.515,ochre,nick,5)
        cheek=[(.544,-.311),(.311,.411),(-.332,.537),(-.493,.216),(-.384,-.414),(.121,-.546)]
        plate(s,(f*.688,11.289,1.942),[(f*x,y) for x,y in cheek],
              .373,grey,(-.193,.742*f,.251*f),.037,.062)
        s.contour([(.736*f,11.269,2.112,.067),(.508*f,11.026,2.163,.111),
            (.349*f,10.949,2.172,.094),(.211*f,10.963,2.178,.069)],nick,9)
        for k in range(3):
            x=(.051+.127*k)*f
            shell(s,(x,11.038+.031*k,2.23-.013*k),(.092,.279,.102),rubber,(-.284,f*.174,.163*f),.24)
    s.contour([(*helmet(0,j/18,.041),.049) for j in range(1,19)],trim,8)
    spindle(s,(0,11.59,1.946),(0,11.493,2.469),.719,rubber,.536,n=36)
    jewel(s,(0,11.537,2.409),(0,-.088,1),.617,gunmetal,glass,6)
    spindle(s,(0,11.519,2.565),(0,11.511,2.613),.241,glass,.203,n=31)
    s.orb((0,11.512,2.621),(.181,.174,.072),cyan,24)
    s.orb((-.031,11.536,2.679),(.109,.102,.041),ice,16)
    for i in range(2):
        def ring(u,t):
            a=pi*(u-.5)*(1.009+i*.202)+i*pi
            r=(.729 if not i else .617)+.142*t
            return V((r*sin(a),11.527+r*cos(a),2.527-.408*sin(a)**2-.12*t-.143*i))
        casting(s,ring,grey if not i else graphite,V((0,0,1)),28,6)

def cuirass(s):
    # The yoke arcs from the brass lower jaw to the dark upper spine.
    s.use('body')
    s.loft([(7.446,1.298,1.312,-.071),(7.75,1.786,1.533,.059),(8.297,2.052,1.659,.111),
            (8.933,2.486,1.847,.127),(9.643,2.622,1.863,.148),(10.117,2.543,1.671,.131),
            (10.859,2.311,1.53,-.08),(11.304,1.761,1.388,-.221),(11.653,1.312,1.019,-.386)],
           graphite,31)
    # A narrow central shield has a folded ridge, a pale lip and a deep collar.
    def front(x,y,z,q,j):
        return signed(x,.687),y,z-.276*abs(x)**1.614+.039*cos(2.646*y)
    s.loft([(7.63,.416,.266,1.401),(7.971,.53,.363,1.683),(8.539,.689,.492,1.882),
        (9.144,.793,.636,2.077),(9.918,.934,.701,2.143),(10.307,.968,.772,2.083),
        (10.522,.902,.648,2.018),(10.634,.827,.431,1.943)],trim,24,warp=front)
    def shield(u,t):
        a=2*u-1;x=(.592+.358*t)*a
        return V((x,9.161+1.148*t+.064*a*a,2.764+.301*t-.156*abs(a)**1.197+.053*sin(t*pi)))
    casting(s,shield,ochre,V((0,-.341,1)))
    def lip(u,t):
        a=2*u-1
        return V((a*(.931-.115*t),10.33+.228*t-.133*abs(a)+.149*a*a,
            3.063-.423*t-.164*abs(a)))
    casting(s,lip,pale,V((0,.894,.476)),24,7)
    collar=[(-.771,-.167),(-.828,.303),(-.646,.491),(.641,.49),(.813,.321),
            (.716,-.182),(.514,-.339),(-.519,-.344)]
    plate(s,(0,10.743,2.372),collar,.489,rubber,(-.327,0,0),.038,.053)
    for k in range(5):
        y=7.972+.229*k
        plate(s,(0,y,2.196+.125*k),[(-.453,-.087),(.439,-.087),(.57,.062),(.452,.108),
              (-.47,.107),(-.572,.061)],.191,graphite if k%2 else gunmetal,(.457,0,0),.019,.04)
    for f in (-1,1):
        # Each side is a single swept shell. The reinforcing strips inherit
        # the same curvature along their entire length.
        def field(u,t,dz=0):
            # Arc length runs from the belly towards the shoulder.
            a=t*pi*.774
            v=sin(t*pi)
            width=1.298+.481*v-.443*max(0,t-.672)
            x=.723+.251*t+.378*t*t+width*u-.147*(1-t)**4
            y=8.297+3.589*t+.223*u+.377*v+.038*sin(pi*u)
            z=2.225+.832*sin(a)-1.716*t**3-.873*u*u-.192*u-.328*abs(t-.366)+dz
            z-=.395*u*t
            return V((f*x,y,z))
        casting(s,field,ochre,V((.529*f,.356,.776)),28,26)
        def plate_top(u,t):
            return field(.129+.846*u,.419+.072*u+t*(.559-.15*u),.071)
        casting(s,plate_top,light,V((.522*f,.429,.76)),21,17)
        # The portrait shows separate brass leaves above a dark folded edge.
        # Trace their actual curvature so the inlay stays flush around the ribs.
        for u in (.102,.869):
            seam=[plate_top(u,t/16)+V((0,0,.012)) for t in range(1,16)]
            s.line(seam,.025,trim,6)
            if not s.low:
                for t in (.147,.802):
                    p=plate_top(u,t)
                    s.rod(p-V((0,0,.021)),p+V((0,0,.051)),.063,graphite,n=10)
                    s.rod(p+V((0,0,.043)),p+V((0,0,.073)),.036,pale,n=7)
        if not s.low:
            for g in (.027,.067):
                s.line([plate_top(.161+.641*i/12,g)+V((0,0,.014)) for i in range(13)],
                       .015,brown if g<.04 else pale,6)
        def rim(u,t):
            v=.694+.28*u-.098*(1-t)**4
            return field(v,.034+t*(.552-.073*u),.052)
        casting(s,rim,brown,V((.71*f,-.137,.671)),9,14)
        def inset(u,t):
            return field(.119+.531*u,.065+.326*t+.094*u,.094)
        casting(s,inset,ochre,V((.663*f,-.269,.719)),11,12)
        if not s.low:
            for i in range(4):
                def vent(u,t):
                    return field(.319+u*.218,.135+.062*i+.061*u+.023*t,.132)
                casting(s,vent,trim,V((.411*f,-.021,.746)),8,4)
            for k in range(3):
                s.contour([(*field(.211+.279*i/8,.569+.057*k+.026*i/8,.102),.029) for i in range(9)],nick,7)
            for u,t in [(.212,.331),(.631,.361),(.271,.446),(.667,.496),(.862,.679)]:
                jewel(s,field(u,t,.128),(.533*f,.024,.697),.063,grey,graphite)
        shoulder=V((f,0,.118))
        def brace(u,t):
            p=field(.033+.114*u,.09+.895*t)
            p.z+=.128+.044*sin(pi*u)
            return p
        casting(s,brace,nick,V((.424*f,.177,.972)),7,26)
        s.contour([(*field(.073,.255+.721*i/11,.126),.114) for i in range(12)],grey,9)
        if not s.low:
            # Pale cut edge under the collar, interrupted just before each shoulder.
            def fold(u,t):
                return field(.101+.696*u,.416+.089*u+.064*t,.136)
            casting(s,fold,pale,V((.499*f,.09,.869)),18,6)
        for i in range(4):
            relief(s,f,(.747+.167*i,7.371+.385*i,1.285+.149*i),(.402,.498),
                   .709,.343,3,grey if i%2 else trim,.323,.024,-.151)
        spindle(s,(f*2.121,10.407,.075),(f*2.78,10.407,.075),1.569,coal,n=32)
        jewel(s,(f*2.627,10.411,.091),shoulder,1.449,grey,graphite,9)
        jewel(s,(f*2.789,10.411,.091),shoulder,1.187,trim,gunmetal,4)
        s.contour([(f*1.193,11.264,2.035,.122),(f*1.421,11.748,1.275,.156),
                   (f*1.484,11.925,.126,.197),(f*1.532,11.929,-.769,.205),
                   (f*1.517,11.837,-1.431,.206)],nick,13)

def titan(s):
    alloys()
    # Waist, floating hip skirt and stacked abdominal rings.
    shell(s,(0,6.348,-.103),(3.234,1.084,1.943),coal,cut=.33)
    shell(s,(0,6.112,.412),(1.667,1.195,1.227),ochre,(-.17,0,0),.31,1.35)
    shell(s,(0,6.127,.868),(1.037,.869,.593),trim,(-.273,0,0),.315,1.28)
    # The transverse axle is fixed to the pelvis below the turntable.
    for f in (-1,1):
        spindle(s,(f*.439,6.41,-.207),(f*1.986,6.375,-.177),.69,coal,.786,n=20)
        relief(s,f,(1.263,6.342,.51),(-.246,.451),.721,.424,3,trim,.276,.082,-.241)
    cover=[(-.681,.392),(.681,.392),(.489,-.332),(.24,-.529),(-.236,-.529),(-.493,-.334)]
    plate(s,(0,6.071,1.193),cover,.303,trim,(-.214,0,0),.087,.056)
    if not s.low:
        plate(s,(0,6.099,1.372),[(x*.839,y*.804) for x,y in cover],.121,ochre,(-.189,0,0),.048,.047)
        for f in (-1,1):
            jewel(s,(f*.378,6.266,1.464),(f*.11,-.184,1),.069,grey,trim)
    s.joint('body','root',(0,6.41,-.186))
    for f in (-1,1):
        relief(s,f,(.837,6.964,1.16),(.114,.579),.81,.346,3,grey,.17,.036,-.139)
    for i in range(5):
        y=6.556+.287*i
        spindle(s,(0,y-.021,-.104),(0,y+.267,-.104),1.331+.064*i,
                graphite if i%2==0 else coal,1.439+.057*i,n=28)
    cuirass(s)
    for f in (-1,1):
        s.use('body')
        # Recessed, paired cooling cowls. The lip is visible from the
        # three-quarter view; the warm vanes are only visible from the rear.
        spindle(s,(f*1.262,8.327,-1.532),(f*1.211,11.661,-1.484),.89,coal,.979,.653,21)
        a=V((f*.441,11.602,-1.282));bore=V((f*1.937,11.723,-1.271))
        spindle(s,a,bore,.953,gunmetal,.984,n=28)
        for off in [.214,.813]:
            p=a.lerp(bore,off)
            spindle(s,p,p+V((f*.141,.009,0)),1.007,grey,1.021,n=32)
            spindle(s,p,p+V((f*.037,0,0)),1.022,nick,n=30)
        jewel(s,bore,(f,.112,.136),.946,nick,coal,9)
        jewel(s,bore+V((f*.282,.034,.037)),(f,.111,.136),.492,graphite,brown,5)
        for i in range(3):
            k=i-1
            p=(f*(1.08+.276*k),11.884,-2.251)
            shell(s,p,(.218,.31,.098),grey,(-.199,0,0),cut=.44)
        if not s.low:
            for i in range(8):
                y=8.603+.319*i
                shell(s,(f*1.288,y,-2.411+.04*cos(2*i)),(1.249,.179,.283),
                      grey,(-.472,0,0),cut=.41,curve=.363)
                spindle(s,(f*.76,y-.134,-2.434),(f*1.847,y-.134,-2.434),.031,trim,n=7)
            for x in [f*.629,f*1.949]:
                s.contour([(x*.746,8.29,-1.793,.143),(x,8.44,-2.095,.128),
                    (x,9.174,-2.318,.116),(x,10.676,-2.306,.139),
                    (x*.899,11.342,-2.048,.164)],grey,13)
        limb(s,f)
        leg(s,f)
    s.use('body')
    # Shingled belt and bright projections keep the waist attached in profile.
    for f in (-1,1):
        relief(s,f,(1.213,7.604,.876),(.361,.816),.569,.577,0,grey,.238,.084,-.263)
        relief(s,f,(.577,7.906,1.634),(.303,.318),.64,.478,3,trim,.278,.052,-.097)
        for i in range(4):
            z=1.414+.092*i;h=7.283+.252*i
            shell(s,(f*.29,h,z),(.653,.198,.257),grey if i%2 else gunmetal,(.234,.118*f,-.077*f),.207)
        s.use('root')
        spindle(s,(.119*f,6.345,-.064),(1.361*f,6.321,-.081),.93,brown,1.057,n=20)
        relief(s,f,(.447,6.273,1.15),(-.126,.244),.536,.652,2,ochre,.252,.096,.061)
        s.use('body')
    cyclops(s)
    trim_walker(s)
    # Offset the low-slung helmet and recess the shoulders behind the breastplate.
    shift={'head':V((0,.427,1.123)),'body':V((0,.206,.526))}
    for f in (-1,1):
        for part in ['arm','hinge','clutch']:
            shift[part+str(f)]=V((f*.096,-.529,-.119))
        # Raise each knee, preserving the fixed ankle datum and flat feet.
        shift['knee'+str(f)]=V((0,.382,.049))
        shift['pad'+str(f)]=V((0,0,0))
    for name,(parent,_,_) in s.bones.items():
        if name not in shift and parent in shift:shift[name]=shift[parent]
    # Ease the metal surfaces into the new pivots. Only the rigid plate
    # sections change length; hinge circles and bolts retain their radii.
    for i,(idx,*_) in enumerate(s.joints):
        x,y,z=vec(s.xyz[i])
        side='1' if x>0 else '-1'
        if idx==s.bones['knee'+side][2]:
            d=min(1,max(0,(3.109-y)/1.998))
            s.xyz[i]=blender((x,y-.382*d,z-.049*d))
        elif idx==s.bones['leg'+side][2]:
            d=min(1,max(0,(5.761-y)/1.207))
            s.xyz[i]=blender((x,y+.318*d,z+.049*d))
    offsets={}
    for name,d in shift.items():
        parent,pos,index=s.bones[name]
        pos+=d
        offsets[index]=V(blender(d))
    for i,(joint,*_) in enumerate(s.joints):
        if joint in offsets:s.xyz[i]=V(s.xyz[i])+offsets[joint]


def trim_walker(s):
    # An asymmetric surface treatment makes the port distinguishable even
    # without an active emissive strip. The coaxial ring stays on the wrist.
    dark=enamel('362f2a',metal=.714)
    stripe=enamel('c3ad88',metal=.577)
    s.use('clutch1')
    tip=s.bones['radiance'][1]
    axis=(tip-s.bones['hinge1'][1]).normalized()
    u,_,v=frame(axis)
    def ring(t,r,o):
        return tip+axis*o+(u*cos(t)+v*sin(t))*r
    for i in range(8):
        a=tau*i/8
        for radius,hue,h in [(.463,nick,-.143),(.333,'098d99',-.011)]:
            s.line([ring(a+.63*j/4,radius,h) for j in range(5)],.048 if radius>.4 else .026,hue,7)
        if not s.low:
            spindle(s,ring(a,.72,-.555),ring(a,.747,-.204),.063,grey,.069,n=8)
            spindle(s,ring(a,.734,-.217),ring(a,.69,-.104),.069,trim,.028,n=8)
            s.orb(ring(a,.496,-.127),(.044,.048,.047),coal,8)
    # A dark, deep throat and a broken bronze rim keep the aperture
    # recognisable before the emissive pass. The vanes retract inside it.
    profile=[(.53,-.023,coal),(.57,.02,gunmetal),(.674,.154,'302e2a'),
             (.709,.231,nick),(.814,.217,grey),(.864,.156,brown),(.83,-.144,graphite)]
    def annulus(i,j):
        radius,depth,_=profile[j]
        return ring(tau*i/sides,radius,depth)
    sides=24 if s.low else 64
    for j,(radius,depth,hue) in enumerate(profile):
        for i in range(sides):
            idx=len(s.xyz)
            s.point(annulus(i,j),hue,.711+.071*j)
            if j:
                prev=idx-1 if i else idx+sides-1
                s.faces.append((idx-sides,prev-sides,prev,idx))
    for n in range(6):
        t=tau*n/6
        s.line([ring(t+.088+.746*i/9,.682,.168) for i in range(10)],.028,glass if n%2 else '0faab4',7)
        if not s.low:
            for j in (-1,1):
                a=t+.497+j*.064
                spindle(s,ring(a,.776,.196),ring(a,.776,.236),.034,coal,n=6)
            s.line([ring(t+.964,r,h+.012) for r,h,_ in profile[2:]],.032,trim,6)
    spindle(s,tip-axis*.079,tip-axis*.031,.412,coal,n=30)

def limb(s,f):
    name=str(f)
    s.joint('arm'+name,'body',(3.023*f,11.017,-.036))
    A=(f*3.159,11.05,-.062);B=(f*3.988,8.374,-.143)
    spindle(s,A,B,.921,coal,.621,n=18)
    spindle(s,(f*3.282,10.437,-.023),(f*3.908,8.588,-.128),.776,grey,.68,.619,16)
    # Silver sleeve sitting behind the two swept elbows.
    spindle(s,(f*3.694,9.312,-.141),(f*3.887,8.713,-.149),.757,graphite,.683,.765,17)
    for i in range(3):
        p=V((f*(3.697+.072*i),9.38-.226*i,-.12))
        spindle(s,p,p+V((f*.022,-.068,0)),.773-.033*i,grey,n=22)
    jewel(s,(f*2.81,10.924,.818),(0,.087,1),.817,grey,graphite,8)
    # Overlapping metal leaves on a tilted, elliptical cap. Each leaf follows
    # the same curved surface so there are no floating corners at the seams.
    origin=V((f*3.673,11.129,-.017))
    basis=Euler((.276,.118*f,-.742*f)).to_matrix()
    def dome(u,v,lift=0):
        # Hammered facets with a clipped crown and an undercut lower rim.
        around=signed(sin(v),.801)
        return origin+basis@V((f*(1.307+lift)*signed(cos(u),.706)*around,
                                (1.557+lift)*signed(cos(v),.825),
                                (1.656+lift)*signed(sin(u),.702)*around))
    def section(a,b,top,bottom,n,rows,rise,hue):
        def band(x,y,z,q,j):
            t=q/tau*n/(n-1)
            h=j/(rows-1)
            u=a+(b-a)*t+.151*h-.044*sin(3.14*h)
            v=top+(bottom-top)*h+.136*t*t*h+.039*sin(u*3.34)*h
            edge=min(t,1-t,h,1-h)
            bevel=rise*min(1,edge*6.3)
            return dome(u,v,bevel)
        # Open strips preserve both the roof and the breaks between plates.
        for i in range(rows):
            for k in range(n):
                m=min(k,n-1-k,i,rows-1-i)
                if m==1:s.edge[len(s.xyz)]=153
                s.point(band(0,0,0,tau*k/n,i),hue,.37 if m==0 else 1.01 if m==1 else .923)
                if i*k:
                    h=len(s.xyz)-1
                    face=(h-n-1,h-1,h,h-n)
                    s.faces.append(face if f<0 else tuple(reversed(face)))
    s.loft([(y,1,1) for y in range(9)],trim,36,warp=lambda x,y,z,q,j:dome(q if f>0 else -q,2.088-.252*j,-.021))
    # The ellipsoid pole is a small flat boss.
    spindle(s,dome(0,0,-.162),dome(0,0,.078),.422,grey,.356,.737,12)
    for i in range(5):
        cuts=[-.768,.519,2.087,3.126,4.19,tau-.768]
        a=cuts[i];segment=cuts[i+1]-.041
        shade=(ochre,light,ochre,grey,brown)[i]
        section(a,segment,.153,1.281,6 if s.low else 13,4 if s.low else 11,.119,shade)
        section(a+.147,segment+.147,1.338,1.938,6 if s.low else 12,4 if s.low else 9,.151,brown if i==4 else ochre)
        if not s.low:
            # The undercut edge is much lower than the centre of each plate.
            # Seat each stud through the bent panel into the continuous dome.
            for frac in (.194,.806):
                t=.771
                u=a+(segment-a)*frac+.151*t-.044*sin(pi*t)
                v=.153+1.128*t+.136*frac*frac*t+.039*sin(u*3.34)*t
                spindle(s,dome(u,v,-.076),dome(u,v,.157),.052,nick,n=7)
            if i in (1,4):
                pos=dome(a+.579,.749,.131)
                normal=(pos-origin).normalized()
                jewel(s,pos,normal,.157,nick,trim,4)
            for q in [a+.19,segment-.156]:
                s.line([dome(q+.151*h/7,.379+.516*h/7,.114) for h in range(8)],.014,nick,6)
            # A seam under the rim catches light as the arm swings over.
            s.line([dome(a+.213+(segment-a-.145)*k/12,1.338+.069+.109*(k/12)**2,.132)
                    for k in range(13)],.032,nick,7)
    # A separate skirt breaks the round outline above the free elbow.
    for k in [0,1]:
        a=.722+1.302*k
        def skirt(u,t):
            q=abs(2*u-1)
            v=1.411+.687*t-.147*t*q*q
            return dome(a+u*1.261+.096*t,v,.195+.093*t)
        casting(s,skirt,light if k==0 else ochre,V((.243*f,-.517,.837)),13,11)
        if not s.low:
            s.contour([(*skirt(.076+.838*i/12,.876),.037) for i in range(13)],grey,8)
            for u in [.163,.833]:
                loc=skirt(u,.699)
                jewel(s,loc,(loc-origin).normalized(),.071,nick,trim)
    jewel(s,(f*4.156,8.941,-.207),(f,.253,.109),.361,grey,trim,6)
    relief(s,f,(3.676,9.077,.723),(-.12,.274),.37,.541,3,nick,.173,.092,-.141)
    s.joint('hinge'+name,'arm'+name,B)
    spindle(s,(3.232*f,8.428,-.167),(4.754*f,8.428,-.167),.668,graphite,n=18)
    jewel(s,(4.72*f,8.428,-.167),(f,0,0),.556,nick,coal,6)
    A=V(B);D=V((.087*f,-.943,.22) if f<0 else (.172,-.844,.583)).normalized()
    def at(length):return A+D*length
    spindle(s,at(.218),at(2.808),.854,coal,.697,n=16)
    # Rolled arm cuffs. Leave the black expansion gap visible through the slots.
    u,_,v=frame(D)
    def cuff(distance,r,phi):
        return at(distance)+(u*cos(phi)+v*sin(phi))*r
    for j in range(2):
        w=1.043-(.089 if f>0 else .043)*j
        near=.409+.943*j;far=1.295+.961*j
        spindle(s,at(near),at(far),w-.064,brown if j==0 else trim,w-.125,n=24)
        spindle(s,at(far),at(far+.098),w-.127,coal,n=20)
        for i in range(5):
            phi=.114+i*tau/5
            hue=ochre if (i+j)%3 else light
            n=5 if s.low else 11
            for ring,(t,off) in enumerate([(0,-.11),(.117,.026),(.771,-.007),(.922,-.025),(1,-.113)]):
                for k in range(n):
                    a=k/(n-1)
                    seam=(k==0 or k==n-1)
                    edge=abs(a-.5)*2
                    pos=near+(far-near)*t+.132*edge*edge*(1-t)*(1-j)-.042*edge*t
                    P=cuff(pos,w+off-(.074 if seam else 0),phi+a*1.222)
                    if ring==1 or ring==3:s.edge[len(s.xyz)]=134
                    s.point(P,hue,.332 if seam or ring in (0,4) else 1.043)
                    if ring*k:
                        end=len(s.xyz)-1
                        s.faces.append((end-n-1,end-1,end,end-n))
            if not s.low:
                p=cuff(near+.17,w+.025,phi+.344)
                spindle(s,p,cuff(near+.17,w+.052,phi+.344),.048,trim,n=8)
    for k in range(3):
        a=(3.219+.871*k if f<0 else 3.835+.953*k)
        fore=[(cuff(u,1.073-.042*i,a+.009*i),.046 if i in (0,3) else .083)
              for i,u in enumerate((.547,.819,1.593,2.207))]
        s.contour([(*p,w) for p,w in fore],nick if k==0 else ochre,7)
    s.joint('clutch'+name,'hinge'+name,at(2.283))
    if f<0:
        b=at(2.473)
        shell(s,b,(1.716,1.489,1.757),rubber,(-.251,0,.214),.413)
        shell(s,b+V((.076,-.633,-.055)),(.948,.853,1.422),graphite,(-.128,0,.326),.293,.871,.576,16)
        # The back of the gauntlet overlaps the metacarpal rollers.
        def gauntlet(u,t):
            a=(u-.51)*2.221
            q=V((-.588-.343*cos(a)+.012*t,-.866+1.582*t,
                 .143+.101*t+.857*sin(a)))
            q.x+=.171*(1-t)**4+.092*t**3
            return b+q
        casting(s,gauntlet,brown,V((-1,.031,.164)),18,12)
        for i in range(4):
            def tile(u,t):
                return gauntlet(.014+i*.233+.219*u,.018+.863*t)+V((-.071,.006,.009))
            casting(s,tile,ochre if i in (0,3) else grey,V((-1,0,.12)),7,10)
        for i in range(4):
            dz=(i-1.5)*.359
            p=b+V((-.576,-.648+dz*.137,dz))
            s.joint('knuckle'+str(i),'clutch-1',p+V((.06,.298,.019)))
            shell(s,p,(.697,.819,.328),grey,(-.311,0,.092),.311)
            if not s.low:
                spindle(s,p+V((-.063,-.25,-.151)),p+V((-.063,-.25,.149)),.276,trim,n=12)
                shell(s,p+V((-.294,.061,.046)),(.159,.513,.286),brown,(-.311,0,.063),.321,1.063,.453,13)
            shell(s,p+V((.218,-.416,-.138)),(.69,.441,.338),grey,(-.32,0,.394),.37)
            if not s.low:shell(s,p+V((.609,-.311,-.116)),(.252,.377,.29),graphite,cut=.26)
        s.use('clutch-1')
        relief(s,f,(-b.x+.616,b.y-.424,b.z+.024),(-.037,1.473),.606,.619,2,ochre,.153,.101,-.21)
        # A hooked opposed thumb closes the front corner of the fist.
        root=b+V((.366,.171,.602))
        bend=b+V((.412,-.436,.866))
        tip=b+V((-.169,-.946,.712))
        spindle(s,root,bend,.39,trim,.327,.64,n=14)
        spindle(s,bend,tip,.314,gunmetal,.246,.581,n=16)
        shell(s,(bend+tip)*.5+V((0,0,.143)),(.491,.722,.409),grey,(-.153,.037,-.779),.314)
        jewel(s,bend+V((.047,-.045,.195)),(.113,-.096,1),.228,nick,brown)
        return
    # The glowing aperture is a visual socket. Its transform is also the VFX origin.
    for near,far,w,hue in [(1.713,2.376,.909,gunmetal),(2.336,2.525,.946,coal),(2.491,3.137,.868,grey),
                            (3.108,3.236,.872,coal),(3.209,3.856,.807,gunmetal),(3.832,4.012,.796,nick)]:
        spindle(s,at(near),at(far),w,hue,n=16)
    u,_,v=frame(D)
    if not s.low:
        for i in range(10):
            q=tau*i/10
            d=u*cos(q)+v*sin(q)
            spindle(s,at(2.545)+.868*d,at(3.071)+.868*d,.034,nick,n=7)
            spindle(s,at(3.241)+.79*d,at(3.749)+.79*d,.045,graphite,n=7)
    jewel(s,at(3.953),D,.677,brown,glass,8)
    s.joint('radiance','clutch1',at(4.191))
    spindle(s,at(4.162),at(4.189),.283,cyan,n=32)
    spindle(s,at(4.183),at(4.201),.143,ice,n=24)
    # A luminous iris on the forearm tracks the same socket as the effect.
    for j in range(6):
        q=tau*j/6
        d=u*cos(q)+v*sin(q)
        e=-u*sin(q)+v*cos(q)
        p=at(4.204)+d*.448
        s.joint('iris'+str(j),'radiance',p)
        face=[p-.209*d-.106*e,p-.207*d+.107*e,p-.019*d+.194*e,p+.077*d+.136*e,
              p+.076*d-.185*e,p-.058*d-.161*e]
        s.panel(face,graphite)
        s.line(face[:4],.022,nick,6)
        s.rod(p-.186*d-.072*e,p-.092*d+.044*e,.024,'09979d',n=7)

def leg(s,f):
    name=str(f);x=f*1.971
    s.joint('leg'+name,'root',(f*1.352,6.345,-.021))
    a=(f*1.382,6.411,-.198);end=(x,3.643,.674)
    spindle(s,a,end,.977,graphite,.707,n=18)
    jewel(s,(f*2.104,6.214,-.009),(f,.043,.064),.709,trim,grey,7)
    s.loft([(4.094,.519,.656,.693,f*1.909),(4.351,.84,.906,.556,f*1.837),
        (4.801,.879,1.02,.457,f*1.758),(5.714,.891,1.104,.19,f*1.56),
        (6.097,.806,.985,.003,f*1.464),(6.529,.542,.747,-.129,f*1.343)],brown,24)
    # The upper shell envelopes the joint from the sides. Its lower edge
    # has a shallow arch cut out above the knee.
    def thigh(u,t):
        a=(u-.5)*2.681+.148
        l=t*pi
        w=.966+.097*sin(l)-.159*t
        z=.734-.571*t+(.953+.147*sin(l))*cos(a)
        y=4.301+2.126*t+.326*max(0,cos(a))**6*(1-t)+.124*sin(l)
        return V((f*(1.898-.503*t+w*sin(a)),y,z))
    casting(s,thigh,light,V((f*.471,.23,.917)),33,23)
    def clasp(u,t):
        return thigh(.061+.793*u,.316+.582*t)+V((f*.057,0,.074))
    casting(s,clasp,ochre,V((f*.481,.247,.893)),26,11)
    for i in (0,1):
        s.contour([(*thigh(.207+.598*j/14,.263+i*.639),.053) for j in range(15)],grey,7)
    relief(s,f,(2.543,5.362,.307),(-.339,1.436),.791,.976,1,ochre,.29,.064,-.21)
    if not s.low:
        for u in [.138,.851]:
            for t in [.108,.639]:
                jewel(s,thigh(u,t)+V((f*.054,0,.037)),(f*.561,-.157,.89),.093,nick,brown)
    s.joint('knee'+name,'leg'+name,end)
    spindle(s,(x-.936,3.674,.639),(x+.936,3.674,.639),.731,coal,n=20)
    jewel(s,(x+f*.876,3.674,.635),(f,0,0),.621,nick,brown,7)
    spindle(s,(x,3.598,.459),(x,.851,-.34),.733,graphite,.626,n=16)
    # A concave greave runs from a broad knee down to a narrow ankle.
    # Its front plate is one surface, carried over the top of the toe.
    s.loft([(1.127,.385,.463,-.219,x),(1.298,.661,.687,-.142,x),
        (1.792,.616,.746,.042,x),(2.117,.609,.711,.143,x),
        (2.793,.702,.793,.307,x),(3.316,.824,.796,.513,x),(3.774,.626,.604,.749,x)],
        trim,24)
    def shin(u,t):
        phi=(2*u-1)*1.057
        curve=sin(t*pi)
        width=.784+.377*t-.291*curve
        seam=abs(cos(phi*1.684))**3
        y=1.248+2.187*t+.178*sin(phi)**2-.124*(1-t)*cos(phi)
        z=.078+.373*t+(1.167-.302*curve)*cos(phi)+.067*seam
        return V((x+width*sin(phi),y,z))
    casting(s,shin,light,V((0,-.123,1)),29,18)
    def cuff(u,t):
        return shin(.016+.97*u,.026+.089*t)+V((0,0,.067+.019*sin(pi*t)))
    casting(s,cuff,trim,V((0,-.251,1)),23,5)
    if not s.low:
        s.contour([(*cuff(.027+.945*u/14,.932),.041) for u in range(15)],nick,8)
    def cap(u,t):
        q=2*u-1;edge=abs(q)
        w=.637+.307*t
        return V((x+q*w,3.029+1.268*t+.174*q*q-.139*t**5*edge,
            1.699+.339*t-.27*abs(2*t-1)**3-.423*q**4))
    shell(s,(x,3.627,1.198),(1.701,1.556,1.18),trim,(.212,0,.031*f),.408,1.164,.595)
    casting(s,cap,ochre,V((0,-.236,1)),18,14)
    s.contour([(*cap(i/11,.963),.057) for i in range(12)],light,9)
    for k in (-1,1):
        # Layered flanges fall away from the dark revolute joint.
        def side(u,t):
            h=sin(t*pi)
            return V((x+k*(.673+.271*t-.119*h+.084*sin(pi*u)),
                      1.297+1.987*t+.177*u+.141*abs(2*u-1),
                      -.757+.67*t+(1.362+.213*t)*u-.153*h))
        casting(s,side,ochre,V((k,.212,.013)),14,16)
        if not s.low:
            s.contour([(*side(.619,t/8),.036) for t in range(1,8)],grey,9)
            for t in [.169,.783]:
                jewel(s,side(.398,t)+V((k*.041,0,0)),(k,0,0),.068,nick,trim)
                jewel(s,shin(.5+k*.329,t),(.121*k,-.201,1),.051,nick,grey)
        spindle(s,(x+.556*k,3.237,.024),(x+.543*k,1.231,-.698),.173,graphite,.219,n=15)
        spindle(s,(x+.556*k,2.985,-.189),(x+.53*k,1.861,-.598),.207,grey,.247,n=16)
        if not s.low:
            for t in range(3):
                p=V((x+k*.611,2.03+.184*t,-.626+.069*t))
                spindle(s,p,p+V((.0,.06,.017)),.24,trim,n=13)
            for t in [.193,.874]:
                p=cap(.5+k*.394,t)
                jewel(s,p,(k*.148,-.162,1),.057,nick,brown)
    s.joint('pad'+name,'knee'+name,(x,.847,-.167))
    foot=len(s.xyz)
    shell(s,(x,.275,.187),(2.047,.451,3.147),rubber,cut=.347,curve=.447)
    shell(s,(x,.506,-.493),(2.033,.898,1.859),grey,cut=.393,taper=.817,curve=.618)
    # Broad ankle rings above a dark, continuous sole.
    spindle(s,(x-.967,.925,-.316),(x+.967,.925,-.316),.691,coal,n=24)
    for k in (-1,1):
        axis=V((k,0,.036))
        p=V((x+.951*k,.921,-.264))
        jewel(s,p,axis,.603,trim,nick,6)
        spindle(s,p+axis*.152,p+axis*.197,.304,grey,.283,n=22)
    s.loft([(.297,.883,1.126,.887,x),(.428,.929,1.148,.856,x),
        (.746,.86,1.026,.792,x),(1.049,.692,.936,.506,x),
        (1.257,.296,.533,.156,x)],gunmetal,23)
    for k in (-1,1):
        center=x+.52*k
        def toe(u,t):
            q=2*u-1
            a=t*pi*.534
            z=.174+1.914*sin(a)+.036*(1-q*q)
            h=1.179-.89*(1-cos(a))+.051*sin(2*a)+.096*(1-t)**3
            w=.38+.088*sin(pi*t)+.112*t
            return V((center+q*w-.041*k*(1-t),h-.126*q**4-.051*abs(q),z))
        def flank(u,t):
            a=t*pi*.543
            z=.169+1.851*sin(a)
            roof=1.094-.881*(1-cos(a))
            return V((x+(1.008-.157*(1-u)+.041*sin(pi*t))*k,
                      .262*(1-u)+u*roof,z))
        casting(s,toe,light if k==f else ochre,V((0,.724,.763)),13,19)
        casting(s,flank,ochre,V((k,.176,.11)),7,17)
        shell(s,(center,.214,1.433),(1.017,.269,1.366),trim,cut=.352,curve=.476)
        if not s.low:
            s.contour([(*toe(.469,t/14),.032) for t in range(3,10)],ochre,8)
            for t in [.196,.671,.868]:
                p=toe(.197,t)
                jewel(s,p+V((0,.036,.027)),(0,1-t,.27+t),.055,nick,trim)
    def instep(u,t):
        q=2*u-1
        return V((x+q*(.857-.177*t),.963+.426*t+.126*(1-q*q),1.307-.626*t-.117*q*q))
    casting(s,instep,ochre,V((0,.628,.819)),18,8)
    if not s.low:
        # Central slot and brass band are cut across both separately rolled toes.
        def strap(u,t):
            a=.652+.207*t
            q=2*u-1
            return V((x+q*.925,1.179-.89*(1-cos(a))+.051*sin(2*a)+.066-.121*q**6,.215+1.914*sin(a)))
        casting(s,strap,trim,V((0,.61,.742)),23,6)
        s.contour([(*strap(.019+.964*i/16,.377),.049) for i in range(17)],ochre,8)
        for i in range(2):
            s.contour([(x,1.193-.89*(1-cos(a))+.051*sin(2*a)-.118,
                        .176+1.917*sin(a),.052) for a in [(.113 if not i else .958)+k*.061 for k in range(10)]],trim,8)
    # Hold a flat sole below the curved, tilted toe cap at both resolutions.
    for i in range(foot,len(s.xyz)):
        px,y,z=vec(s.xyz[i])
        if y<.179:s.xyz[i]=blender((px,max(.055,.074+.348*(y+.121)),z)) if z>1.846 else blender((px,max(.055,y),z))

def android(s):
    from hands import hand
    alloys()
    slate=enamel('47443e',metal=.823)
    olive=enamel('78735f',metal=.739)
    glaze=enamel('a49881',metal=.79)
    walnut=enamel('6b5b48',metal=.65)
    smoke=enamel('747168',metal=.79)
    sand=enamel('978e79',metal=.839)
    o,l=s.orb,s.loft
    s.joint('pelvis','root',(0,4.592,0))
    l([(4.007,.317,.274,.164),(4.188,.799,.557,.127),(4.588,.967,.649),
        (4.943,.929,.657),(5.143,.781,.557)],rubber,24)
    plate(s,(0,4.489,.646),[(-.519,.361),(.538,.367),(.476,.041),(.217,-.449),(-.171,-.448),(-.473,-.166)],
          .18,slate,(-.09,0,0),.043)
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('pelvis')
        relief(s,f,(.614,4.829,.508),(.068,.476),.364,.281,3,olive,.171,.087,-.096)
        p=V((.505*f,4.471,0));q=V((.572*f,2.544,.081));toe=V((.555*f,.463,0))
        s.joint('thigh'+h,'pelvis',p)
        spindle(s,p,q,.454,graphite,.331,n=20)
        l([(2.781,.386,.444,.109,.566*f),(3.133,.519,.567,.026,.586*f),
           (3.761,.623,.666,.067,.587*f),(4.102,.667,.723,.021,.556*f),
           (4.36,.579,.654,.044,.508*f),(4.579,.441,.459,.041,.491*f)],olive,32,
           warp=lambda x,y,z,q,j:(x,y+.071*sin(2*q+.761*j),z))
        spindle(s,(.741*f,3.096,.003),(.611*f,3.989,-.091),.423,smoke,.577,n=24)
        spindle(s,p*.863+q*.137,p*.578+q*.422,.59,smoke,.545,n=20)
        spindle(s,p*.568+q*.432,p*.233+q*.767,.561,olive,.42,n=20)
        relief(s,f,(.583,3.504,.452),(-.116,.236),.426,.684,3,smoke,.133,.094)
        relief(s,f,(1.023,3.386,.174),(-.087,1.238),.341,.636,2,olive,.165,.121)
        if f==1:
            shell(s,(f*1.18,3.594,-.103),(.403,1.067,.717),slate,(.051,.103,-.106),.22,.917)
            relief(s,f,(1.354,3.586,-.115),(-.063,1.698),.318,.453,3,walnut,.119,.029,.019)
        s.joint('shin'+h,'thigh'+h,q)
        spindle(s,q+V((-.481,0,0)),q+V((.481,0,0)),.359,coal,n=18)
        jewel(s,q+V((f*.417,0,0)),(f,0,0),.314,slate,sand,5)
        o((f*.565,2.529,.467),(.437,.583,.328),slate,24)
        o((f*.565,2.572,.536),(.417,.529,.314),olive,24)
        relief(s,f,(.597,2.555,.734),(.129,.293),.274,.376,1,glaze,.112,.055,.046)
        spindle(s,q+V((0,-.247,0)),toe,.361,graphite,.25,n=22)
        spindle(s,(f*.565,.978,-.032),(f*.568,2.071,.028),.347,slate,.461,.816,20)
        relief(s,f,(.591,1.554,.33),(.187,.099),.347,.531,3,olive,.199,.099,.044)
        relief(s,f,(.935,1.437,-.091),(.029,1.496),.316,.473,1,smoke,.132,.057)
        for i in (-1,1):
            spindle(s,(f*.565+i*.257,.573,-.037),(f*.564+i*.332,1.252,-.153),.078,nick,n=10)
        s.joint('foot'+h,'shin'+h,toe)
        l([(.062,.379,.737,.226,f*.559),(.144,.451,.779,.246,f*.559),
           (.296,.432,.767,.222,f*.559),(.369,.389,.723,.201,f*.559),
           (.477,.373,.654,.169,f*.558),(.601,.349,.424,.051,f*.555)],slate,27)
        shell(s,(f*.555,.181,.174),(.79,.301,1.351),rubber,cut=.32,curve=.636)
        shell(s,(f*.555,.328,.317),(.756,.415,1.098),walnut,(.147,0,0),.421,.924,.699)
        spindle(s,(f*.553,.36,-.034),(f*.553,.911,-.014),.416,slate,.351,n=22)
        spindle(s,(f*.551,.793,-.017),(f*.551,.928,-.004),.383,olive,.356,n=24)
        for i in range(3):
            y=.579-i*.068
            shell(s,(f*.555,y,.293+i*.159),(.688,.114,.188),olive if i<2 else smoke,(.348,0,0),.298,.961,.744)
    s.joint('chest','pelvis',(0,5.147,0))
    l([(4.081,.712,.574,.009),(4.282,.911,.669,.021),(4.415,1.023,.744,.006),
       (4.766,1.13,.863,-.088),(4.931,1.054,.846,-.061),(5.194,.926,.733,-.016),
       (5.517,.949,.794,.097),(5.787,.992,.822,.099)],slate,36)
    for f in (-1,1):
        s.use('pelvis')
        relief(s,f,(.696,4.696,.737),(-.163,.326),.437,.361,2,olive,.218,.087,-.194)
        shell(s,(.955*f,4.796,-.118),(.537,.572,1.145),olive,(.138,.106*f,-.219*f),.298)
        spindle(s,(.976*f,4.682,-.539),(1.014*f,4.773,.359),.166,smoke,.213,n=16)
    s.use('chest')
    l([(4.973,1.047,.774),(5.119,1.112,.807),(5.239,1.05,.814)],walnut,36)
    for j in range(4):
        y=5.254+.226*j
        w=1.004+j*.031
        l([(y,w,.801,.092),(y+.14,w+.054,.819,.083),(y+.199,w+.05,.841,.069)],
          olive if j in (0,3) else slate,34,warp=lambda x,y,z,q,i:(x,y-.121*max(z,0),z))
    l([(5.931,1.034,.861,.068),(6.216,1.104,.902,.063),(6.647,1.167,.944,.024),
       (7.052,1.243,.994,.045),(7.366,1.251,.906,.032),(7.784,.846,.71),
       (8.149,.583,.554,.069)],slate,32)
    for f in [-1,1]:
        for j in range(3):
            y=5.766+.361*j
            relief(s,f,(.832,y,.584),(-.173,.795),.493,.286,1,olive if j%2 else smoke,.229,.097,-.289)
        relief(s,f,(.607,7.131,.861),(-.241,.621),.697,.674,2,smoke,.229,.233,-.117)
        s.contour([(f*1.006,7.543,-.679,.226),(f*.957,7.824,-.168,.209),
                   (f*.836,7.907,.331,.179),(f*.688,7.739,.734,.191),
                   (f*.376,7.417,1.039,.143)],olive,16)
        s.line([(f*.38,7.343,1.149),(f*.655,7.626,.908),
                (f*.871,7.821,.514)],.044,glaze)
    for j in range(4):
        y=7.644+.149*j
        l([(y,.846-.05*j,.81-.037*j,.046),(y+.094,.797-.057*j,.827-.046*j,.048)],
          smoke if j==0 else graphite,36,warp=lambda x,y,z,q,i:(x,y-.174*max(0,z),z))
    relief(s,1,(.021,6.693,.959),(-.151,.028),.533,.723,2,olive,.198,.096)
    shell(s,(0,6.556,-1.159),(2.047,2.719,1.046),slate,(-.103,0,0),.276,.993)
    shell(s,(0,6.566,-1.587),(1.849,2.421,.581),olive,(-.103,0,0),.164,.877)
    for i in range(4):
        shell(s,(0,7.127-.242*i,-1.955+.024*i),(1.262,.154,.151),slate,(.263,0,0),.453)
    # Compression latches turn the back unit into a compact field pack.
    for f in (-1,1):
        for i in range(3):
            y=5.863+.641*i
            s.line([(f*.841,y,-1.883),(f*1.046,y,-1.663),(f*1.076,y,-1.272)],.061,walnut,9)
            shell(s,(f*1.053,y,-1.533),(.131,.256,.236),sand,(.114,.101*f,0),.246)
            shell(s,(f*1.121,y,-1.52),(.052,.117,.113),slate)
        shell(s,(f*.578,6.471,-1.908),(.267,2.163,.157),olive,(-.103,0,0),.357)
        relief(s,f,(.601,6.977,-2.013),(-.136,3.087),.192,.266,1,sand,.12,.073)
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('chest')
        relief(s,f,(.759,6.975,.629),(-.104,.537),.522,.659,1,smoke,.138,.169,-.25)
        relief(s,f,(.666,7.189,.747),(-.227,.494),.488,.327,3,olive,.166,.101,-.35)
        spindle(s,(f*.717,7.538,-1.496),(f*.714,8.02,-1.57),.373,olive,.296,.72)
        relief(s,f,(.968,6.613,-1.218),(-.032,1.545),.452,1.211,3,olive,.19,.093,.088)
        for k in range(4):
            y=5.769+.487*k
            shell(s,(f*1.064,y,-1.218-.045*k),(.221,.386,.694),smoke if k%2 else walnut,(.097,0,0),.231)
        s.contour([(f*.891,6.897,-.959,.128),(f*.991,7.675,-.381,.199),(f*.83,7.667,.433,.171),
                   (f*.619,7.346,.823,.126),(f*.337,7.035,.842,.121)],olive,12)
        upper=V((f*1.213,7.371,.007));joint=V((f*1.467,5.851,-.007));palm=V((f*1.641,4.983,.793))
        s.joint('arm'+h,'chest',upper)
        spindle(s,upper,joint,.416,coal,.279,n=20)
        o(upper,(.593,.625,.623),slate,24)
        # Articulated overlapping spaulders, with a broad turned outer edge.
        def cap(u,v):
            q=(u-.5)*3.103
            w=.376+.317*sin(2.273*v)
            return V(((1.314+.189*v+w*cos(q))*f,7.916-.918*v+.117*cos(q)-.123*sin(q)**2,
                      .009+(.513+.155*sin(2.51*v))*sin(q)))
        o(upper+V((.157*f,-.037,0)),(.586,.623,.569),slate,22)
        for front in (-1,1):
            spindle(s,upper+V((.303*f,-.12,.064*front)),upper+V((.694*f,-.046,.121*front)),
                    .161,slate,.194,n=14)
        casting(s,cap,olive,V((f,.157,0)),26,13)
        for v in (.835,.942):
            s.line([cap(i/21,v) for i in range(22)],.027,slate if v<.9 else sand,6)
        if not s.low:
            for d in (.401,.529):
                s.line([cap(.446+t*.018,d+abs(t-3)*.029)+V((.043*f,0,0)) for t in range(7)],.018,sand,6)
        relief(s,f,(1.932,7.471,.211),(-.043,1.292),.396,.471,2,smoke,.139,.059)
        for i in range(3):
            y=6.462+i*.159
            spindle(s,(f*1.451,y,-.06),(f*1.428,y+.086,-.053),.442,slate,.446,n=18)
        spindle(s,upper*.697+joint*.303,upper*.244+joint*.756,.421,olive,.346,.852,18)
        relief(s,f,(1.777,6.536,.062),(-.07,1.399),.321,.376,3,glaze,.112,.043,-.198)
        s.joint('elbow'+h,'arm'+h,joint)
        o(joint,(.356,.358,.356),rubber,16)
        jewel(s,joint+V((f*.297,0,0)),(f,0,0),.267,olive,slate,4)
        spindle(s,joint,palm,.312,graphite,.237,n=18)
        for i in range(2):
            w=.386-.042*i
            p=joint.lerp(palm,.174+.358*i)
            q=joint.lerp(palm,.491+.347*i)
            spindle(s,p,q,w,olive if i==1 else sand,w-.054,.776,20)
        for t in [.189,.535,.86]:
            pos=joint.lerp(palm,t)
            a=.392-.072*t
            spindle(s,pos,pos+(palm-joint)*.059,a,smoke,a+.021,n=22)
        relief(s,f,(1.833,5.399,.428),(-.68,1.32),.218,.376,2,olive,.107,.044)
        hand(s,h,f,'long',slate)
        s.use('hand'+h)
        relief(s,f,(1.88,4.857,.941),(-.317,1.341),.183,.181,3,olive,.08,.017)
    android_helm(s,slate,olive,smoke,sand)
    # Ease the helmet towards the chest. Only the shell projects beyond
    # the pivot, so glances still originate at the top of the neck.
    labels=list(s.bones)
    for i,(joint,*_) in enumerate(s.joints):
        name=labels[joint]
        x,y,z=vec(s.xyz[i])
        if name=='head':
            x*=1.098
            z=z*1.139+.249
            y-=.09
        elif name=='chest' and z<-.669:
            t=min(1,(-z-.669)*1.073)
            z+=t*(.108+.137*(y-6.46))
            x*=1-.133*t
        elif name.startswith('thigh'):
            f=-1 if name.endswith('L') else 1
            x=.632*f+(x-.541*f)*.942
            z=.014+1.186*z
        elif name.startswith('foot'):
            z=.027+1.18*z
            x*=1.093
        s.xyz[i]=blender((x,y,z))
    s.joint('held','handR',(1.64,4.84,.93))
    # Continuous silhouette of the painted prop, with two luminous inlays.
    shell(s,(1.64,5.022,1.316),(.461,.537,4.132),graphite,cut=.218)
    spindle(s,(1.64,5.006,1.309),(1.64,5.006,4.974),.168,slate,n=16)
    shell(s,(1.64,5.047,3.192),(.423,.421,1.412),smoke,(.08,0,0),.119)
    for f in (-1,1):
        s.line([(1.863,5.088+f*.131,2.646),(1.864,5.036+f*.131,3.686),
                (1.819,5.013+f*.071,4.061)],.021,coal,6)
    for i in range(3):
        z=2.463+i*.31
        shell(s,(1.64,5.061,z),(.474,.551,.242),slate,(.099,0,0),.178,steps=14)
    shell(s,(1.64,5.263,1.178),(.326,.334,1.114),smoke,(.107,0,0),.291)
    for f in (-1,1):
        shell(s,(1.831,5.027,1.54+.372*f),(.061,.102,.192),cyan,cut=.17)
        shell(s,(1.462,5.027,1.54+.372*f),(.061,.102,.192),glass,cut=.17)

    for f in (-1,1):
        s.line([(1.639+.221*f,5.194,1.053),(1.639+.226*f,5.216,2.007),
                (1.639+.249*f,5.117,2.536)],.032,smoke,7)
        shell(s,(1.64+.244*f,5.074,2.149),(.066,.134,.486),'3c5b5d',(.231,0,0),.229)
        s.line([(1.639+.274*f,5.04,1.991),(1.639+.274*f,5.082,2.232)],.024,cyan,6)
    shell(s,(1.64,5.038,4.311),(.396,.394,.721),graphite,(.036,0,0),.251,curve=.704)
    for i in range(5):
        z=3.183+.169*i
        shell(s,(1.64,5.259,z),(.431,.118,.073),slate,(.068,0,0),.13)
    s.joint('support','held',(1.498,4.606,2.611))

def android_helm(s,slate,olive,smoke,sand):
    s.use('chest')
    l=s.loft
    spindle(s,(0,7.684,0),(0,8.63,.106),.467,slate,.374,n=18)
    for i in range(3):
        y=7.802+.187*i
        spindle(s,(0,y,0),(0,y+.112,0),.474-i*.031,coal,n=20)
    s.joint('head','chest',(0,8.196,.069))
    l([(8.169,.277,.379,.245),(8.394,.533,.667,.245),(8.822,.741,.787,.103),
       (9.212,.711,.789,.051),(9.516,.545,.621,.041),(9.684,.367,.451,.013),
       (9.719,.139,.183,.017)],slate,32)
    # A shallow continuous mask, set into overlapping cheek guards. The
    # luminous slit turns round the face and narrows at the temple hinges.
    def crown(x,y,z,q,j):
        f=max(0,z)
        return x,y-.083*f+.042*abs(x)-.062*max(0,-z),z+.047*f**3
    brow=[(8.937,.702,.818,.037),(9.059,.827,.959,.053),(9.179,.836,.984,.048),
       (9.413,.772,.927,.031),(9.616,.642,.781,.004),(9.773,.494,.607,-.006),
       (9.862,.304,.416,-.021),(9.907,.13,.216,-.028),(9.917,.036,.044,-.027)]
    l(brow,olive,48,.005,crown)
    # Raised seams split the olive crown from the graphite temple panels.
    for f in (-1,1):
        for a,c in ((.828,graphite),(.888,sand)):
            path=[crown(f*(w+.012)*sin(a),y,z+(d+.012)*cos(a),a,i)
                  for i,(y,w,d,z) in enumerate(brow[1:-1])]
            s.line(path,.021 if c==graphite else .012,c,6)
    chin=enamel('686350',metal=.641)
    def visor(a,v,d):
        t=abs(a)/1.11
        reach=d+1.003+.027*cos(2*a)
        y=8.857+.016*t*t+.016*abs(sin(a))-.021*cos(a*2)
        return V(((.802+d)*sin(a),y+v*(1-.69*t**4),.092+reach*cos(a)))
    def glass_band(half,lower,upper,offset,color):
        n=18 if s.low else 46
        for v in [lower,upper]:
            for i in range(n+1):
                a=half*(i*2/n-1)
                s.point(visor(a,v,offset),color)
                if i and v==upper:
                    k=len(s.xyz)-1
                    s.faces.append((k-n-2,k-n-1,k,k-1))
    glass_band(1.113,-.117,.141,.009,coal)
    glass_band(1.076,-.076,.101,.017,'193034')
    glass_band(.886,-.009,.067,.031,cyan)
    glass_band(.741,.014,.042,.037,ice)
    s.line([visor(a/21,.151,.016) for a in range(-23,24)],.031,slate,7)
    s.line([visor(a/21,-.119,.024) for a in range(-23,24)],.033,graphite,7)
    def face(u,v):
        a=2*u-1
        top=visor(1.067*a,-.143,.033)
        bottom=V((.459*a,8.159+.277*abs(a)**1.446,.867-.333*a*a))
        p=top.lerp(bottom,v)
        p.z+=.061*sin(pi*v)+.037*(1-abs(a))**3
        return p
    casting(s,face,chin,V((0,0,1)),32,16)
    for f in (-1,1):
        # The cheek and ear meet along a recessed, angled seam.
        def guard(u,v):
            a=.556+.395*u+.129*v
            pt=face(.5+.5*a*f,v*.933)
            return pt+V((.072*f*u+.043*v*f,-.032*v,.032-.016*u))
        casting(s,guard,olive,V((.691*f,0,.662)),15,11)
        for u in [.056,.127] if not s.low else [.066]:
            s.line([guard(u,j/13) for j in range(14)],.015,slate,6)
        # A triple concentric hinge and radial fasteners in brushed brass.
        joint=V((.724*f,8.887,.028));out=V((f,0,.029))
        for a,b,r,hue in ((-.151,.021,.422,slate),(.017,.089,.366,olive),
                          (.081,.116,.269,coal),(.11,.163,.224,smoke),(.16,.181,.142,slate)):
            spindle(s,joint+a*out,joint+b*out,r,hue,r*.973,n=28)
        jewel(s,joint+.168*out,out,.106,sand,graphite,6)
        if s.low:continue
        for i in range(8):
            a=tau*i/8
            loc=joint+.097*out+V((0,.31*cos(a),.31*sin(a)))
            s.orb(loc,(.029,.024,.024),sand,8)
        for k in range(3):
            u=.5+f*(.056+.052*k)
            s.line([face(u,.477+.211*t/5)+V((0,0,.026)) for t in range(6)],.013,slate,6)
        # Surface seams follow the same sections as the stamped outer shell.
        def node(j,a):
            y,w,d,z=brow[j]
            return V(crown(f*w*sin(a),y,z+d*cos(a),a,j))
        def on_cap(u,a):
            j=int(u)
            return node(j,a).lerp(node(j+1,a),u-j)
        s.line([on_cap(j,q) for j,q in [(6.81,1.296),(6.19,1.232),(5.12,1.103),
                (4.18,1.094),(3.661,.983),(2.171,.955),(1.763,.958)]],.016,'554f42',6)
        for k in range(3):
            a=.19+.097*k
            s.line([on_cap(2.313+.171*j,a+.017*j) for j in range(6)],.018,'4b493e',6)
            s.line([on_cap(2.381+.171*j,a+.024+.017*j) for j in range(5)],.009,sand,6)
