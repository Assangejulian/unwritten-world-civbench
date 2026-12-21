"""Raked steel hulls, open decks, flared funnels and recessed galleries."""
from forge import *
from regalia import hanging
from hangar import tube,band,vane
from deckhands import lookout

DARK=enamel('404652',metal=.746)
LIGHT=enamel('959aa0','adb3af',metal=.645)
TAR='272931'
RAIL='b0a996'
BRIDGE='2d4454'
OAK='ab8a61'

def submarine(s):
    """A curved weather deck and a flush, later hull share only the rib builder."""
    advanced=s.key=='nuclearsubmarine'
    c=enamel('364a5b' if advanced else '566a67',metal=.719,finish=215)
    light=enamel('6e8395' if advanced else '8d9991',metal=.696,finish=221)
    trim='d2a96c' if advanced else 'b39b71'
    # Keep the forward shell round through the last four stations. The
    # waterline, keel and dorsal stripe follow the same elliptic sections.
    if advanced:
        rows=[(-11.14,.162,.166),(-10.749,.381,.389),(-9.977,.612,.638),
              (-8.281,1.112,1.037),(-6.363,1.433,1.358),(-4.681,1.567,1.497),
              (-2.791,1.6,1.548),(.824,1.605,1.55),(4.183,1.592,1.521),
              (7.107,1.592,1.497),(8.991,1.57,1.459),(9.47,1.499,1.374),
              (9.917,1.314,1.197),(10.274,1.04,.934),(10.546,.68,.61),
              (10.676,.334,.318),(10.712,.078,.081)]
    else:
        rows=[(-10.641,.157,.194),(-10.082,.381,.424),(-8.61,.742,.746),
              (-6.321,1.181,1.119),(-4.083,1.411,1.372),(-2.643,1.491,1.563),
              (.087,1.552,1.662),(3.142,1.524,1.611),(5.411,1.373,1.543),
              (7.647,1.031,1.379),(9.197,.632,1.246),(9.863,.431,1.104),
              (10.322,.269,.898),(10.574,.144,.536),(10.653,.052,.18)]
    y0=1.557 if advanced else 1.613
    def rib(z):
        for (a,x,y),(b,w,h) in zip(rows,rows[1:]):
            if a<=z<=b:
                t=(z-a)/(b-a)
                return x+(w-x)*t,y+(h-y)*t
        return .04,.046
    def point(f,z,a,k=.013):
        w,h=rib(z)
        return (f*(w+k)*cos(a),y0+(h+k)*sin(a),z)
    s.water=dict(length=10.62,steel=True,submerged=True,
                 breadths=[round(.747*rib(10.62*(i/12-1))[0],3) for i in range(25)])
    tube(s,[(d,w,h,y0) for d,w,h in rows],c,steps=56)
    # The painted boot stripe breaks up the long dark cylinder. Use the
    # same ribs as the shell so it tapers away at the bow and stern.
    for f in (-1,1):
        def boot(u,v):
            z=rows[0][0]+(rows[-1][0]-rows[0][0])*u
            return point(f,z,.021+.105*v,.018)
        hanging(s,boot,2,32 if s.low else 66,lambda i,j:'212f39' if i==0 else '455455')
        if not s.low:
            s.line([boot(i/65,1) for i in range(66)],.014,light,6)
    # Separate painted plate runs and fine crescent seams. A closed band
    # would obscure the curvature of the bow with a pair of flat end caps.
    for f in [-1,1]:
        for i in range(3):
            angle=.108+(.46 if advanced else .418)*i
            if i==0 and not advanced:continue
            s.line([point(f,-9.688+19.531*j/46,angle) for j in range(47)],
                   .013 if i else .018,tint(c,.721),6)
        if not s.low:
            for j in range(18):
                z=-8.663+1.032*j
                s.line([point(f,z,.114+1.436*k/13,.006) for k in range(14)],.013,DARK,5)
                s.line([point(f,z+.038,.114+1.436*k/13,.009) for k in range(14)],.009,light,5)
            for j in range(67):
                z=-8.33+j*.269
                p=point(f,z,.476 if not advanced else .806)
                s.orb(p,(.025,.026,.034),light,6)
        if not advanced:
            for j in range(62):
                z=-7.78+j*.267
                p=V(point(f,z,.671,.012))
                shell(s,p,(.079,.147,.187),TAR,(.031,0,-.685*f),.396,curve=.709,steps=8)
            for j in range(9):
                z=-7.31+j*1.743
                p=V(point(f,z,.764))
                s.rod(p,p+V((0,.224,0)),.021,light,n=6)
        vane(s,f,[(.282,-8.643,-10.477,y0,.132),(1.672,-9.018,-10.692,y0,.096),
                  (2.847 if advanced else 2.039,-9.626,-10.713,y0+.027,.052)],c)
        if f<0:continue
        if advanced:
            vane(s,f,[(.354,-8.893,-10.534,0,.167),(2.391,-9.124,-10.727,0,.132),
                      (3.372,-9.337,-10.738,0,.086)],c,True)
        else:
            vane(s,f,[(1.142,-9.311,-10.287,0,.147),(1.882,-9.416,-10.436,0,.133),
                      (2.548,-9.557,-10.686,0,.059)],c,True)
    if advanced:
        for d in [-1,1]:
            def rudder(u,v):
                return (.04*d,1.112-1.627*v,-9.531-1.047*u-.161*v)
            hanging(s,rudder,3,5,c)
    s.joint('prop0','root',(0,y0,-11.186))
    spindle(s,(0,y0,-10.414),(0,y0,-11.625),.342,brass,.191,n=18)
    for j in range(7):
        q=tau*j/7
        def petal(u,v):
            a=q-.786*v*(.681+.292*u)+.104*sin(pi*u)
            r=.158+(.687+.128*sin(u*pi))*v
            return (r*sin(a+u*.584),y0+r*cos(a+u*.584),-11.197-.336*u+.194*sin(v*pi))
        hanging(s,petal,5,5,brass)
        if not s.low:s.line([petal(t/7,1) for t in range(8)],.023,'dbc08a')
    s.use('root')
    if advanced:
        z0=4.669
        def spine(u,v):
            z=-7.311+13.321*v
            return (.997*sin(pi*v)**.212+.082)*(2*u-1),y0+rib(z)[1]-.066*abs(2*u-1)+.061,z
        hanging(s,spine,28,13,c)
        for f in (-1,1):
            # Close the gap below the overhanging weather deck on each rib.
            def fairing(u,v):
                x,y,z=spine(1 if f>0 else 0,u)
                w,h=rib(z)
                foot=y0+h*sqrt(max(0,1-(x/w)**2))-.041
                return x,y+(foot-y)*v,z
            hanging(s,fairing,2,28,c)
            s.line([fairing(j/28,0) for j in range(29)],.036,light,7)
        for j in range(6):
            z=-4.426+1.059*j
            y=y0+rib(z)[1]
            shell(s,(0,y+.062,z),(1.683,.143,.934),DARK,cut=.241)
            shell(s,(0,y+.154,z),(1.311,.103,.741),trim,cut=.24,taper=.914)
            for f in [-1,1]:
                s.box((f*.411,y+.214,z),(.237,.036,.624),'dab077')
                if not s.low:
                    s.box((f*.197,y+.196,z),(.044,.025,.561),DARK)
        shell(s,(0,3.656,z0),(1.184,2.416,2.722),c,(-.109,0,0),.127,.821,.444)
        for dy,height,hue in [(4.582,.316,BRIDGE),(4.773,.188,light),(4.874,.089,DARK)]:
            shell(s,(0,dy,z0-.117),(.994,height,2.362),hue,cut=.086,curve=.471)
        for f in [-1,1]:
            vane(s,f,[(.422,z0+1.048,z0-.241,3.706,.115),(2.402,z0+.652,z0-.048,3.996,.061)],light)
            for j in range(6):
                s.box((.482*f,4.596,z0+.524-.287*j),(.064,.229,.045),light)
        for i in range(3):
            h=6.287+i*.186
            z=z0-.68+i*.497
            spindle(s,(0,4.844,z),(0,h,z),.116,iron,.091,n=12)
            spindle(s,(0,h,z),(0,h+.119,z),.103,light,n=10)
    else:
        def walkway(u,v):
            z=-9.827+20.206*v
            w,h=rib(z)
            return .523*w*(2*u-1),y0+h+.132+.041*cos((2*u-1)*pi),z
        hanging(s,walkway,44,11,lambda i,j:tint('938370',.941+.063*cos(j*2.212)))
        for f in [-1,1]:
            def coaming(u,v):
                x,y,z=walkway(1 if f>0 else 0,u)
                return x*(1.222-.222*v),y-.452*(1-v),z
            hanging(s,coaming,6,44,c)
            s.line([coaming(i/44,1) for i in range(45)],.034,trim,7)
            for j in range(27):
                p=V(coaming(.044+j*.035,1))
                s.rod(p,p+V((0,.281,0)),.017,light,n=6)
            s.line([V(coaming(.044+j*.035,1))+V((0,.281,0)) for j in range(27)],.017,iron)
        s.loft([(2.784,.825,2.264,.794),(3.208,.831,1.899,.896),(4.837,.704,1.357,1.081),
                (5.431,.726,1.281,1.134)],c,38)
        for y,w,hue in [(5.014,.765,BRIDGE),(5.263,.788,LIGHT),(5.517,.654,TAR)]:
            s.loft([(y-.161,w,1.292,1.134),(y,w+.043,1.329,1.147)],hue,35)
        for j in range(19):
            q=tau*j/19
            spindle(s,(.761*cos(q),4.8,1.131+1.267*sin(q)),(.823*cos(q),5.37,1.131+1.323*sin(q)),.021,light,n=6)
        for i in range(4):
            x=.223*(-1)**i
            z=.317+.484*i
            h=[7.942,8.761,7.899,6.674][i]
            spindle(s,(x,5.39,z),(x,h,z),.058,iron,.039,n=10)
            spindle(s,(x,h-.424,z),(x,h-.312,z),.081,light,n=8)
            s.rod((x,h,z),(x,h,z+.135),.049,TAR,n=9)
        spindle(s,(0,3.134,4.492),(0,3.637,4.492),.307,c,.231,n=13)
        shell(s,(0,3.668,4.641),(.408,.312,.712),light,cut=.177)
        for d in [-5.41,-3.289,6.427]:
            jewel(s,(0,walkway(.5,(d+9.827)/20.206)[1]+.047,d),(0,1,0),.289,iron,TAR,8)

def painted_plate(s,profile,c,carrier):
    """Scale comes from the fittings, the seams at the bow and the two rail levels."""
    old=s.key in ('destroyer','battleship')
    for f in [-1,1]:
        for v,hue,width in [(.067,'752e22',.031),(.672,'787b7b',.013),(.813,'778395',.021),(.936,'68533e' if old else DARK,.042)]:
            if (s.low or not old) and v<.8:continue
            s.line([profile(f,i/53,v) for i in range(54)],width,hue,6)
        for t in [.048,.109,.171,.821,.887,.926]:
            x,y,z=profile(f,t,1)
            foot=V((.836*x,y,z))
            if carrier:continue
            for n in [-1,1]:
                p=foot+V((0,-.025,n*.157))
                spindle(s,p,p+V((0,.187,0)),.086,DARK,n=8)
                spindle(s,p+V((0,.168,0)),p+V((0,.214,0)),.106,iron,n=8)
        if s.low:continue
        for i in range(32):
            for v in ([.289,.682] if old else [.452]):
                x,y,z=profile(f,(i+1)/34,v)
                s.orb((x+.006*f,y,z),(.026,.031,.033),LIGHT,6)
        for i in range(3,17) if old else [3,4,5,14,15,16]:
            u=i/18
            x,y,z=profile(f,u,.636 if old else .698)
            p=V((x+.01*f,y,z))
            normal=V((f,.008,0))
            spindle(s,p-normal*.031,p+normal*.061,.111,RAIL if old else LIGHT,.102,n=10)
            spindle(s,p+normal*.054,p+normal*.073,.076,TAR,n=10)
            s.orb(p+normal*.071+V((0,.03,.011)),(.009,.017,.043),'7998a8',7)
        if not carrier:
            s.line([V(profile(f,i/48,1))+V((0,.117,0)) for i in range(49)],.013,RAIL,5)
            for j in range(9):
                def board(u):
                    x,y,z=profile(f,u,1)
                    return x*(j+.207)/9,y+.029,z
                s.line([board(i/27) for i in range(28)],.012,'765536' if old else '4b535e',5)
            for n in [-1,1]:
                x,y,z=profile(f,.483+.348*n,1)
                base=V((x*.824,y+.021,z))
                shell(s,base,(.207,.187,.589),DARK,(.061,0,0),.092)
                for j in [-1,1]:
                    s.orb(base+V((0,.112,j*.169)),(.083,.047,.089),RAIL,8)
            # Cleats, rope turns and two coiled mooring lines.
            for i in range(2):
                x,y,z=profile(f,.721 if i else .089,1)
                x*=.493
                for j in range(3):
                    stripe=.115+.047*j
                    s.line([(x+stripe*sin(k*.314),y+.042,
                             z+stripe*cos(k*.314)) for k in range(21)],.023,'bf9662',6)

def signal(s,x,h,z,radius,c,old,colours):
    """Open rail, masthead lights and a pair of flags at a cabin roof."""
    spindle(s,(x,h-.047,z),(x,h+.207,z),radius,c,radius*1.037,n=19)
    spindle(s,(x,h+.171,z),(x,h+.277,z),radius*1.042,iron,n=19)
    for j in range(13):
        p=V((x+radius*cos(j*tau/13),h+.268,z+radius*sin(j*tau/13)))
        s.rod(p,p+V((0,.341,0)),.022,RAIL,n=5)
    s.line([(x+radius*cos(j*tau/23),h+.591,z+radius*sin(j*tau/23)) for j in range(24)],.023,RAIL,6)
    for i in [-1,1]:
        p=(x+radius*i,h+.511,z+.114)
        s.orb(p,(.071,.08,.075),'397771' if i<0 else 'c73526',8)
    if old:
        spindle(s,(x,h+.233,z),(x,h+.738,z),radius*.529,LIGHT,radius*.48,n=13)
        shell(s,(x,h+.759,z),(radius*1.796,.168,radius*.686),c)
    else:
        spindle(s,(x,h+.247,z),(x,h+.631,z),.167,iron,n=11)
        s.orb((x,h+.888,z),(.449,.463,.481),'d6d6d2',17)
    if not colours:return
    for j in range(2):
        def flag(u,v):
            return (x+.117*sin(u*7.711+v),h+1.683-.267*v-.398*j-.209*u,z-.756*u)
        hanging(s,flag,5,9,lambda i,k:('9a2726' if j else '314b77') if (i+k)//3%2 else 'ddba71')

def boatswain(s,profile,classic):
    """Vary the silhouette at human scale. Canvas, vents and deck ladders."""
    for f in [-1,1]:
        for i in range(5 if classic else 3):
            u=.139+.137*i if classic else .128+.289*i
            x,y,z=profile(f,u,1)
            if abs(x)<1.281:continue
            if s.low and i%2:continue
            lookout(s,x*.883,z,lambda a,v:y+.017,.56 if classic else .431,
                    '2a3e53' if i%2 else '846242',i+f)
        if s.low:continue
        for u in [.32,.699]:
            x,y,z=profile(f,u,1)
            for d in [-1,1]:
                spindle(s,(x*.814,y,z+d*.114),(x*.814,y+.401,z+d*.114),.099,iron,.128,n=9)
                spindle(s,(x*.814,y+.381,z+d*.114),(x*.814,y+.441,z+d*.114),.142,LIGHT,n=9)
        x,y,z=profile(f,.3,1)
        for d in [-1,1]:
            s.rod((x+.054*f,y*.19,z+d*.195),(x+.054*f,y+.177,z+d*.195),.036,DARK,n=7)
        for i in range(8):
            s.rod((x+.084*f,y*(.191+.119*i),z-.193),(x+.084*f,y*(.191+.119*i),z+.193),.021,RAIL,n=6)

def strake(s,points,width,hue):
    # The short edges on a long curve must survive the field mesh simplifier.
    if s.low:
        s.contour([(*p,width) for p in [*points[:-1:2],points[-1]]],hue,6)
    else:
        s.line(points,width,hue,6)

def deck(s,length,width,h,c,surface,carrier):
    def edge(t):
        v=t*2-1
        if v<0:return width*(1-(.377 if carrier else .576)*abs(v)**2.639)
        return width*(1-.111*v*v-.876*v**(4.816 if carrier else 2.513))
    s.water=dict(length=length,steel=True,breadths=[round(edge(i/24)*.82,3) for i in range(25)])
    def profile(f,u,v):
        z=length*(2*u-1)
        a=.751+.281*sin(v*1.457)
        y=.031+(h-.071)*v+(.177 if carrier else .719)*max(z/length,0)**3.317*v
        return f*edge(u)*a,y,z-(1-v)*(.271+.977*(z/length)**3)
    def plank(u,v):
        x,y,z=profile(1,v,1)
        return (1-2*u)*x,y+.017,z
    hanging(s,plank,42 if not s.low else 21,8 if not s.low else 5,
            lambda i,j:tint(surface,.979-.086*(j%2)+.031*sin(i*4.19)))
    for f in [-1,1]:
        classic=s.key in ('battleship','destroyer')
        def shade(i,j):
            if i<2:return '8f3529' if i==0 else '71302b'
            exposure=.753+.035*i+.029*cos(i*2.631+j*.691)
            return tint(c,exposure-.036*((j+i//2)%4==0))
        start=len(s.metal)
        rows=[0,.138,.164,.233,.378,.517,.632,.721,.813,.936,1]
        hanging(s,lambda u,v:profile(f,u if f<0 else 1-u,rows[round(10*v)]),10,55 if not s.low else 22,shade)
        # Keep the antifouling pigment and the long steel plates independent of
        # small, unpainted metalwork, even at distant detail levels.
        for k in range(start,len(s.metal)):
            s.metal[k]=104 if classic else 111
            s.surface[k]=191 if classic else 219
        for v in [.163,.194,.961,1]:
            tint0='382624' if v<.18 else 'ac7f4d' if classic and v<.8 else 'd7cebc' if v<.8 else LIGHT
            strake(s,[profile(f,i/50,v) for i in range(51)],.029 if v<.8 else .049,tint0)
        if not s.low:
            for j in range(2,21):
                s.line([profile(f,j/22,i/8) for i in range(9)],.013,tint(c,.846 if classic else .964),5)
        # A broad sheer strake sits directly under the timber deck on
        # steam vessels. Later hulls have a cool, recessed rubbing strip.
        def ribbon(u,v):
            x,y,z=profile(f,u,.876+.057*v)
            return x+.021*f,y,z
        hanging(s,ribbon,2,26 if s.low else 55,'be935b' if classic else '566979')
        if not s.low:
            for j in range(2,20):
                s.orb(ribbon(j/21,.53),(.032,.037,.034),LIGHT,7)
        # Guard cables and stanchions, with short gaps at the bow.
        limit=14 if s.low else 29
        for j in range(limit):
            u=(j+.08)/limit
            a=V(profile(f,u,1))
            if s.low:spindle(s,a,a+V((0,.233,0)),.032,RAIL,n=5,keep=True)
            else:s.rod(a,a+V((0,.233,0)),.026,RAIL,n=5)
            if j%2==0 and (classic or j%3==0):
                x,y,z=profile(f,u,.811)
                s.orb((x+.014*f,y,z),(.065,.083,.11),TAR,8)
        strake(s,[V(profile(f,i/38,1))+V((0,.227,0)) for i in range(39)],.026,RAIL)
    for edge0 in (0,1):
        hanging(s,lambda u,v:V(profile(1,edge0,v)).lerp(V(profile(-1,edge0,v)),u),7,4,c)
    hanging(s,lambda u,v:V(profile(1,v,0)).lerp(V(profile(-1,v,0)),u),31,4,TAR)
    painted_plate(s,profile,c,carrier)
    if not carrier:boatswain(s,profile,s.key in ('destroyer','battleship'))
    return profile

def stack(s,p,h,c,twin=False):
    x,y,z=p
    r=.901 if twin else .729
    rake=.197 if twin else .521
    spindle(s,(x,y-.036,z),(x,y+h,z-rake),r,'acbacb' if twin else '8e9dae',r*.876,n=26)
    spindle(s,(x,y+h-.816,z-rake*(1-.816/h)),(x,y+h,z-rake),r*.938,TAR,r,n=26)
    for j in range(6):
        v=.11+.149*j
        t=y+h*v
        a=r*(1-.124*v)
        spindle(s,(x,t,z-rake*v),(x,t+.043,z-rake*v),a*1.048,iron,n=24)
    for f in [-1,1]:
        for sign in [-1,1]:
            p=V((x+.292*f*r,y+.439,z-rake*.439/h+r*sign*.938))
            s.rod(p,(x+.282*f*r,y+h-.772,z-rake*(1-.772/h)+r*sign*.865),.032,iron,n=8)
        if f==1:
            for i in range(9):
                t=.148+.063*i
                d=z-rake*t+r*(.966-.112*t)
                s.rod((x-.341*r,y+t*h,d),(x+.341*r,y+t*h,d),.023,RAIL,n=6)
    for v,hue in [(.81,'877353'),(.978,'80684a' if twin else '565962')]:
        t=y+h*v
        spindle(s,(x,t-.061,z-rake*v),(x,t+.019,z-rake*v),1.032*r,hue,1.023*r,n=32)
    jewel(s,(x,y+h,z-rake),(0,1,0),r,iron,'18191b')
    s.water.setdefault('funnels',[]).append([x,y+h+.121,z-rake,r*.759])

def conning_deck(s,x,h,z,size,body,arched):
    """Curved gallery and canvas screens on the steam-era silhouettes."""
    rim='b3a689'
    coaming='586275'
    p=V((x,h,z))
    def pos(u,v,w):return p+V((u,v,w))*size
    # Drum-shaped bridge with wraparound glazing recessed between the ledges.
    for y0,y1,r0,r1,color in [(-.062,.161,1.281,1.285,coaming),(.139,1.229,1.241,1.138,body),
                              (1.209,1.358,1.162,1.264,'627181'),(1.354,1.463,1.306,1.31,LIGHT),
                              (1.451,2.096,1.018,.979,body),(2.073,2.343,1.021,1.033,BRIDGE),
                              (2.33,2.409,1.123,1.114,rim),(2.407,2.474,1.073,1.018,LIGHT)]:
        spindle(s,pos(0,y0,0),pos(0,y1,0),r0*size,color,r1*size,n=39)
    def round_at(q,v,r):return pos(r*cos(q),v,r*sin(q))
    n=12 if s.low else 20
    for i in range(n):
        t=tau*i/n
        s.rod(round_at(t,2.053,1.018),round_at(t,2.369,1.038),.034*size,LIGHT,n=7)
        a=round_at(t,1.449,1.242)
        s.rod(a,a+V((0,.342*size,0)),.021*size,RAIL,n=6)
        if not s.low:
            dot=round_at(t,.784,1.182)
            s.orb(dot,(.081*size,.087*size,.081*size),'33383c',10)
    s.line([round_at(tau*i/32,1.793,1.239) for i in range(33)],.026*size,RAIL,6)
    signal(s,x,h+2.471*size,z,.757*size,body,True,False)
    if arched:
        for f in (-1,1):
            a=pos(f*1.028,.17,-.14)
            spindle(s,a,pos(f*1.533,1.394,-.569),.118,coaming,.153,n=12)
            shell(s,pos(f*1.329,1.351,-.485),(1.087,.263,1.299),LIGHT,cut=.293)
            shell(s,pos(f*1.471,1.55,-.553),(.689,.213,1.139),body,cut=.164)

def mizzen(s,y,z,c):
    """A single tall tripod and rear platform, clear of the forward deckhouse."""
    conning_deck(s,0,y+.776,z,.896,c,False)
    spindle(s,(0,y+.874,z),(0,13.432,z-.177),.138,TAR,.051,n=14)
    for h,r in ((7.839,.479),(10.739,.344),(12.398,.203)):
        pos=z-.177*(h-y)/(13.432-y)
        spindle(s,(0,h-.156,pos),(0,h+.053,pos),r*.562,DARK,r,n=18)
        spindle(s,(0,h+.019,pos),(0,h+.101,pos),r,iron,r,n=19)
        for f in [-1,1]:
            tip=(f*(.91+1.363*r),h+.078,pos)
            s.rod((0,h-.054,pos),tip,.053,DARK,.032,n=8)
            s.rod(tip,(0,h+.733,pos-.066),.016,'706551',n=5)
    for f in [-1,1]:
        s.rod((f*1.348,y+.842,z-.091),(0,8.573,z-.076),.082,DARK,.047,n=9)
        s.rod((f*1.437,y+.12,z+2.493),(0,10.761,z-.138),.025,iron,n=5)
        s.rod((f*1.268,y-.041,z-2.399),(0,11.172,z-.143),.021,'574d42',n=5)
        s.rod((0,10.839,z-.117),(f*.171,6.028,2.389),.021,'5a554c',n=5)
        if not s.low:
            for j in range(16):
                h=y+2.06+.177*j
                left=f*1.348*(8.573-h)/(8.573-y-.842)
                s.rod((left-.113,h,z-.102),(left+.113,h,z-.102),.019,'696660',n=5)
    s.orb((0,13.424,z-.177),(.089,.119,.096),'7d6251',12)

def steam_bridge(s,p,c,wide):
    x,y,z=p;r=s.rod
    shell(s,(x,y+.837,z),(wide*2.19,1.944,2.716),c,(-.08,0,0),.203,.776)
    spindle(s,(x,y+.712,z),(x,y+1.849,z),wide*1.36,LIGHT,wide*1.211,n=24)
    spindle(s,(x,y+1.851,z),(x,y+2.109,z),wide*1.202,BRIDGE,n=24)
    spindle(s,(x,y+2.112,z),(x,y+2.188,z),wide*1.239,LIGHT,n=24)
    for j in range(16):
        q=tau*j/16
        s.rod((x+wide*1.24*cos(q),y+1.816,z+wide*1.24*sin(q)),
              (x+wide*1.24*cos(q),y+2.169,z+wide*1.24*sin(q)),.028,RAIL,n=5)
    signal(s,x,y+2.169,z,.687,c,True,False)
    spindle(s,(x,y+2.142,z-.847),(x,y+6.203,z-1.271),.098,DARK,.041,n=11)
    for j in range(3):
        h0=y+3.149+j*.886;v=z-.889-j*.114
        shell(s,(x,h0,v),(1.729-.229*j,.059,.315),DARK)
        for f in [-1,1]:
            r((x,h0+.39,v-.049),(x+f*(.84-.132*j),h0,v),.019,iron)
            if not j:r((x+f*.673,y-.019,z-2.182),(x,h0+1.742,v-.182),.023,iron)
    spindle(s,(x,y+2.911,z),(x,y+3.136,z),.209,LIGHT,.223,n=14)
    jewel(s,(x,y+3.117,z),(0,1,0),.283,TAR,iron,9)

def watch(s,x,h,z,width,depth,glass,roof):
    """One continuous wraparound bridge window under an overhanging lip."""
    shell(s,(x,h-.172,z),(width-.096,.363,depth-.134),roof,cut=.083,curve=.319)
    shell(s,(x,h+.103,z),(width,.257,depth),glass,cut=.086,taper=1.034,curve=.354)
    shell(s,(x,h+.267,z),(width+.183,.113,depth+.17),roof,cut=.111,curve=.346)
    shell(s,(x,h-.341,z),(width+.078,.094,depth+.127),DARK,cut=.135,curve=.361)
    for f in (-1,1):
        # Small bridge wings break up the stacked outline.
        shell(s,(x+f*width*.47,h-.151,z+.211*depth),(.418,.196,.441*depth),roof,cut=.225,taper=1.26)
        p=V((x+f*(width*.477+.121),h+.012,z+.394*depth))
        spindle(s,p-V((0,.171,0)),p+V((0,.139,0)),.071,DARK,n=9)
        s.orb(p+V((0,.139,0)),(.081,.077,.082),'be3e2f' if f>0 else '2c6651',9)
        if s.low:continue
        for j in range(-3,4):
            x0=width*j*.113
            s.rod((x+x0,h-.013,z+f*depth*.494),(x+x0,h+.247,z+f*depth*.492),.033,LIGHT,n=6)
        for j in range(-5,6):
            z0=depth*j*.076
            s.rod((x+width*.496*f,h-.018,z+z0),(x+width*.519*f,h+.243,z+z0),.036,LIGHT,n=6)
        for j in (-1,1):
            a=V((x+f*width*.437,h-.03,z+j*depth*.427))
            s.rod(a,a+V((f*.046,.293,0)),.043,roof,n=6)

def beacon(s,x,y,z,scale):
    """A light pedestal, dark seat and pearl dome with a narrow equator."""
    spindle(s,(x,y-.091,z),(x,y+.276*scale,z),.181*scale,DARK,.211*scale,n=14)
    t=y+.51*scale
    s.orb((x,t,z),(.362*scale,.367*scale,.362*scale),'a9aeb3',21)
    if not s.low:spindle(s,(x,t-.052*scale,z),(x,t-.021*scale,z),.371*scale,'899398',n=21)

def yardarm(s,x,y,z,half):
    shell(s,(x,y,z),(.941,.241,.768),DARK,cut=.213,taper=1.179)
    for f in [-1,1]:
        end=V((x+f*half,y+.149,z))
        s.rod((x,y+.073,z),end,.086,DARK,.067,n=8)
        s.rod((x,y-.349,z),end,.052,iron,.032,n=7)
        s.rod(end,end+V((0,.583,0)),.033,iron,.016,n=6)
        if s.low:continue
        s.rod((x,y+.638,z),end,.016,TAR,n=5)
        for j in range(3):
            p=end+V((-.141*f*(1+j),0,0))
            s.rod(p,p+V((0,.231+.07*j,0)),.023,RAIL,n=5)
        s.orb(end+V((0,.013,0)),(.101,.097,.092),'8d4531' if f>0 else '445e54',10)

def sweep(s,x,y,z):
    s.joint('scanner','root',(x,y,z))
    spindle(s,(x,y-.057,z),(x,y+.187,z),.216,DARK,.29,n=14)
    shell(s,(x,y+.23,z),(1.583,.174,.431),'606671',cut=.213)
    s.box((x,y+.327,z),(1.454,.103,.213),LIGHT)
    s.use('root')

def lattice(s,x,h,z,rise,base,tip):
    """Taper all three legs, bracing and galleries against the same stations."""
    def section(j,at):
        r=base+(tip-base)*at
        t=tau*j/3
        return V((x+r*sin(t),h+rise*at,z+r*cos(t)-.181*at))
    for j in range(3):
        s.rod(section(j,0),section(j,1),.094,DARK,.051,n=10)
        count=4 if s.low else 7
        for i in range(count):
            a0,a1=i/count,(i+1)/count
            s.rod(section(j,a0),section(j+1,a1),.039,iron,.024,n=6)
            if s.low:continue
            s.rod(section(j+1,a0),section(j,a1),.029,'726e65',.02,n=6)
            s.rod(section(j,a0),section(j+1,a0),.037,LIGHT,n=6)
    spindle(s,(x,h,z),(x,h+rise,z-.181),.107,TAR,.071,n=10)
    shell(s,(x,h+rise-.051,z-.181),(.836,.227,.794),DARK,cut=.134,taper=1.418)

def airwing(s,x,y,z,facing,color):
    """A dark folded wing and a warm lamp pick out each aircraft on the deck."""
    s.use('root')
    def local(a,h,d):
        return V((x+a,y+h,z+facing*d))
    # The fuselage tapers to a slender radome rather than a straight box.
    rows=[(-1.143,.047,.058,.231),(-.986,.186,.128,.287),(-.496,.217,.177,.317),
          (.161,.211,.197,.334),(.633,.162,.156,.341),(1.053,.092,.083,.308),(1.338,.018,.019,.276)]
    tube(s,[(z+facing*d,w,h,y+a) for d,w,h,a in rows[::facing]],color,x,steps=15)
    s.orb(local(0,.451,.422),(.131,.122,.298),'253951',14)
    s.orb(local(0,.512,.458),(.082,.082,.217),'526a84',11)
    for f in [-1,1]:
        def panel(points,hue):
            s.panel([local(f*a,h,d) for a,h,d in points],hue)
        panel([(.096,.348,.631),(1.072,.361,-.198),(1.047,.316,-.597),(.097,.286,-.591)],color)
        panel([(1.072,.361,-.198),(1.263,.701,-.357),(1.212,.674,-.688),(1.047,.316,-.597)],DARK)
        panel([(.087,.292,-.479),(.613,.317,-1.13),(.533,.334,-1.198),(.043,.323,-.989)],color)
        panel([(.131,.323,-.411),(.269,.869,-.874),(.309,.823,-1.093),(.178,.291,-.972)],color)
        if not s.low:
            panel([(.251,.802,-.847),(.262,.862,-.901),(.291,.824,-1.08),(.316,.748,-1.061)],'a99a57')
            s.rod(local(.264*f,.283,-.387),local(.286*f,.091,-.264),.036,iron,n=6)
            s.orb(local(.286*f,.092,-.264),(.061,.098,.096),TAR,8)
            spindle(s,local(.114*f,.283,-.547),local(.107*f,.303,-1.101),.134,iron,.114,n=11)
            spindle(s,local(.107*f,.303,-1.099),local(.104*f,.304,-1.118),.091,TAR,n=9)
    if not s.low:
        s.rod(local(0,.271,.784),local(0,.057,.767),.041,iron,n=7)
        s.orb(local(0,.078,.767),(.045,.081,.077),TAR,7)

def deck_crew(s,x,y,z):
    """A parked rotorcraft with a glazed cabin and a folded pair of blades."""
    p=V((x,y,z))
    hue='71869a'
    shell(s,p+V((0,.594,-.039)),(.988,.853,2.115),hue,cut=.39,curve=.773)
    s.orb(p+V((0,.691,.719)),(.466,.417,.562),'293c50',16)
    s.line([p+V((0,.537,1.236)),p+V((0,.889,1.177)),p+V((0,1.062,.812))],.033,LIGHT)
    spindle(s,p+V((0,.64,-.59)),p+V((0,1.241,-2.693)),.281,hue,.096,n=13)
    s.panel([p+V(d) for d in [(0,1.144,-2.139),(0,1.924,-2.721),(0,1.871,-2.864),(0,1.041,-2.606)]],hue)
    spindle(s,p+V((0,.887,0)),p+V((0,1.417,0)),.117,DARK,.064,n=11)
    for f in [-1,1]:
        for j in range(2):
            a=.38*j+.125
            shell(s,p+V((f*sin(a)*1.052,1.389+j*.063,f*cos(a)*1.052)),(.146,.057,2.231),DARK,(0,a,0),.114)
        s.line([p+V((.412*f,.389,d)) for d in (-.766,.638)],.051,hue)
        for d in [-.611,.581]:
            s.rod(p+V((.311*f,.389,d)),p+V((.473*f,.121,d)),.043,iron,n=8)
            s.orb(p+V((.473*f,.118,d)),(.083,.129,.136),TAR,8)
        shell(s,p+V((.466*f,.691,-.073)),(.046,.308,.623),'91a4bb')
        s.line([p+V((.514*f,.472,-.559)),p+V((.521*f,.482,.374))],.021,'cca03b')

def flight_surface(s,w,y,carrier,c):
    # Top, underskin and gallery lip share an asymmetric contour. The top
    # is planar, including the two overhanging elevator platforms.
    if carrier:
        rows=[(-12.147,-2.916,2.612),(-11.666,-3.641,3.296),(-10.431,-3.667,3.716),
              (-6.34,-3.667,3.737),(-5.697,-3.861,4.273),(-.281,-3.861,4.273),
              (1.261,-4.29,4.231),(3.679,-4.342,4.094),(6.112,-3.827,3.813),
              (7.138,-3.097,3.813),(8.012,-2.896,3.136),(10.696,-2.826,2.978),
              (11.691,-2.331,2.497),(12.245,-1.381,1.629)]
    else:
        rows=[(-12.36,-1.947,1.839),(-11.997,-2.917,2.734),(-10.416,-3.121,3.069),
              (-4.597,-3.132,3.074),(-3.451,-3.481,3.079),(1.491,-3.481,3.079),
              (2.662,-3.132,3.079),(9.472,-3.131,3.079),(11.391,-2.932,2.986),
              (12.013,-2.386,2.466),(12.319,-1.733,1.689)]
    def rim(index,t):
        z,left,right=rows[index]
        return V((left+(right-left)*t,y+.282,z))
    lower=V((0,-.419,0))
    for j in range(len(rows)-1):
        def skin(u,v):
            return rim(j,u).lerp(rim(j+1,u),v)
        # Broad, quiet anti-skid plates. Keep some of the sun bleached
        # shoulders in the distance mesh, without gridding the entire deck.
        cols=10 if s.low else 27
        hanging(s,skin,1 if s.low else 3,cols,lambda i,k:tint('526575' if carrier else '526e6b',
                .973+.048*sin(j*.74+k*.19)-.045*(k%7==0)))
        hanging(s,lambda u,v:skin(1-u,v)+lower,1,4,DARK)
        for f in [0,1]:
            a=rim(j,f);b=rim(j+1,f)
            s.panel([a,b,b+lower,a+lower],'354658' if carrier else '313e42')
            s.rod(a,b,.075,'e6c781' if carrier else 'e5dcba',n=7)
            s.rod(a+lower,b+lower,.047,'96a6a8',n=7)
            # A dashed row of glazed gallery lights, set flush into the fascia.
            n=int((b-a).length/.79)
            for i in range(n):
                def frame(t,v):
                    return a.lerp(b,(i+t)/n)+lower*v+V(((2*f-1)*.031,0,0))
                s.panel([frame(.12,.34),frame(.8,.34),frame(.8,.62),frame(.12,.62)],
                        'f6b75a' if (i+j)%5==2 else '172533')
            if not s.low:
                windows=int((b-a).length/.407)
                for i in range(windows):
                    p=a.lerp(b,(i+.5)/windows)+lower*.516
                    s.orb(p+V((.027*(2*f-1),0,0)),(.067,.069,.114),TAR,8)
    for i in [0,-1]:
        a=rim(i,0);b=rim(i,1)
        s.panel([a,a+lower,b+lower,b],DARK)
        s.rod(a,b,.062,RAIL,n=7)
    if carrier:
        for f,z in [(1,-6.648),(1,.239),(-1,4.024),(-1,-8.231)]:
            x=(w+.267)*f
            shell(s,(x,y+.018,z),(1.871,.516,2.693),c,cut=.131)
            shell(s,(x,y+.284,z),(1.873,.082,2.714),DARK,cut=.127)
            for j in [-1,1]:
                s.box((x,y+.346,z+1.234*j),(1.634,.054,.084),'c49c51')
                s.rod((x+f*.794,y-.239,z+j*1.016),(x-1.022*f,y-1.347,z+j*.873),.129,iron,n=8)
            for i in range(7):
                p=V((x+.961*f,y+.252,z-1.139+i*.371))
                if not s.low or i in (0,3,6):s.rod(p,p+V((0,.226,0)),.056 if s.low else .023,RAIL)
            s.rod((x+.961*f,y+.443,z-1.179),(x+.961*f,y+.443,z+1.187),.017,RAIL)
            s.box((x+.941*f,y+.349,z),(.079,.036,2.561),'c49c51')

def deck_paint(s,y,carrier):
    """Flat paint survives the rod/box cutoff. Work in final (flared) beam
    coordinates. Top of the runway is y+.282; parked tyres start at y+.347."""
    cream='fff1cf'
    gold='ffb637'
    pitch='223341'
    def mark(x,z,w,d,color,h=.316,slope=0):
        s.panel([(x+a+v*slope,y+h,z+v) for a,v in
                 ((-w/2,-d/2),(-w/2,d/2),(w/2,d/2),(w/2,-d/2))],color)
    if not carrier:
        # Three circular landing areas. The flight line jogs outboard past
        # the bridge. Leave the pads empty, even in the studio model.
        for x,z,r in [(0,-8.95,1.98),(.79,-3.67,1.53),(0,6.88,2.08)]:
            n=24 if s.low else 48
            def arc(i,r,h):
                return (x+r*cos(i*tau/n),y+h,z+r*sin(i*tau/n))
            for i in range(n):
                s.panel([(x,y+.299,z),arc(i+1,r,.299),arc(i,r,.299)],'334c50')
                inner=r-(.24 if s.low else .148)
                s.panel([arc(i,r,.313),arc(i+1,r,.313),arc(i+1,inner,.313),arc(i,inner,.313)],gold)
            stroke=r*(.183 if s.low else .14)
            for f in [-1,1]:
                mark(x+f*.302*r,z,stroke,r,cream)
                mark(x,z+f*r,.18*r,.335*r,cream,.329)
            mark(x,z,.61*r-stroke,stroke,cream)
        for f in [-1,1]:
            for a,b in ([(-11.35,11.15)] if f>0 else [(-11.35,-5.6),(1.35,11.15)]):
                mark(2.639*f,(a+b)/2,.145 if s.low else .092,b-a,cream)
            for j in range(3):
                tip=10.05+j*.561
                s.panel([(f*u,y+.315,tip+v) for u,v in
                         [(0,0),(0,.266),(1.607,-.391),(1.607,-.657)]],gold if j==0 else cream)
            if not s.low:
                for j in range(22):
                    mark(f*2.831,-10.348+j*.978,.058,.328,'cec297')
            for i in range(5):
                mark(2.238*f,-11.467+.59*i,.35,.24,'e47636' if i%2==0 else cream,.319,.7*f)
        for i in range(5):
            mark(1.863,-1.354+i*1.244,.178,.673,cream)
        return
    # Continuous oblique recovery lane, lead-in ladder and rubber-darkened
    # arrestor cables. The two launch tracks run parallel to the keel.
    rake=.097
    mark(0,0,2.96,22.68,'304352',.299,rake)
    for f in [-1,1]:
        mark(1.46*f,0,.238 if s.low else .148,22.74,cream,.317,rake)
        mark(3.35*f,5.345,.54,9.76,pitch,.305)
        mark(3.35*f,5.345,.143 if s.low else .074,9.63,'d3d4c9')
        mark(3.35*f,.877,.386,.661,gold,.325)
        for j in range(3):
            mark(3.35*f,.527-.196*j,.502,.099,cream,.334,.654*f)
        for i in range(4):
            mark((3.975+.13*i)*f,-10.716+.387*i,.939,.221,gold if i==0 else cream,.312,.34*f)
        for i in range(8):
            mark(f*(2.47 if f>0 else 3.07),-8.741+1.054*i,.15,.508,'e1d7bd')
        if not s.low:
            # Fine expansion joints, paired track fastenings and the recessed
            # shuttle run are close details, not extra field-scale stripes.
            for i in range(13):
                z=1.76+i*.657
                mark(3.35*f,z,.25,.055,'738592',.324)
            for i in range(14):
                z=-10.33+i*1.57
                mark(2.33*f+.097*z,z,1.414,.025,'3c4f5e',.302)
        # Flush lift tops, with a safety chevron on each outboard edge.
        for z in ((-6.648,.239) if f>0 else (4.024,-8.231)):
            mark(5.105*f,z,2.44,2.513,'354856',.348)
            for k in (-1,1):
                mark(5.105*f,z+k*1.17,2.46,.138,gold,.384)
            for i in range(6):
                mark(6.024*f,z-.868+i*.346,.412,.157,gold,.362,.919*f)
    for j in range(13):
        z=-9.17+j*1.608
        mark(rake*z,z,.293 if s.low else .208,.958,gold,.321,rake)
    for i in range(5):
        z=-11.043+i*.233
        mark(rake*z,z,2.119,.126,cream,.322,rake)
    for j in range(4):
        z=-7.71+.635*j
        mark(z*rake,z,3.949,.097 if s.low else .065,TAR,.339)
    # Stencilled bow number 27. Segment ends butt together without overlap.
    for x,segments in [(-2.627,'abged'),(-1.277,'abc')]:
        for letter,dx,dz,w,h in [('a',0,.975,1.12,.251),('b',.431,.49,.258,.719),
                                ('g',0,0,1.12,.262),('e',-.431,-.49,.258,.719),
                                ('d',0,-.975,1.12,.251),('c',.431,-.488,.258,1.237)]:
            if letter in segments:mark(x+dx,10.157+dz,w,h,cream,.326)

def tractor(s,x,y,z):
    """An ochre deck tug and a short row of crew give the island a scale."""
    paint='ce9331'
    shell(s,(x,y+.218,z),(.837,.242,1.361),paint,cut=.226)
    shell(s,(x,y+.397,z+.346),(.679,.223,.547),paint,cut=.152)
    shell(s,(x,y+.458,z-.29),(.438,.283,.461),TAR,cut=.114)
    s.rod((x-.279,y+.316,z+.011),(x-.279,y+.726,z+.139),.047,DARK)
    for f in [-1,1]:
        for d in [-1,1]:
            center=V((x+.371*f,y+.164,z+.461*d))
            spindle(s,center,center+V((.143*f,0,0)),.166,TAR,n=12)
            spindle(s,center+V((.136*f,0,0)),center+V((.152*f,0,0)),.096,paint,n=10)
    for i in [-1,1]:
        s.orb((x+.224*i,y+.336,z+.681),(.074,.073,.063),'eec690',9)

def island(s,x,y,z,carrier,c):
    """Asymmetric silhouette. The through deck keeps a broad empty foredeck."""
    cap='cfcbbb'
    glass='193948'
    depth=5.337 if carrier else 4.729
    shell(s,(x,y+1.093,z),(2.216,1.704,depth),c,cut=.081,taper=.921,curve=.247)
    shell(s,(x,y+1.821,z-.323),(2.041,1.498,depth-.71),c,cut=.114,taper=.927,curve=.358)
    # Ventilation in a sunken pocket below the forward bridge wings. Warm
    # bronze rain sheds break the silhouette against the dark armour glass.
    for f in (-1,1):
        x0=x+1.043*f
        s.box((x0,y+.87,z+1.102),(.149,.677,1.379),'263846')
        for j in range(3 if s.low else 6):
            a=y+.673+j*(.202 if s.low else .083)
            s.rod((x0+.081*f,a,z+.446),(x0+.081*f,a,z+1.746),.057 if s.low else .026,'7d9296',n=6)
        s.box((x0,y+1.281,z+1.099),(.302,.127,1.547),'dfa454')
    if carrier:
        # Narrow landings between two wraparound window bands.
        for j in range(2):
            watch(s,x,y+1.979+j*.704,z+.073*j,2.436+.319*j,5.128+.186*j,glass,
                  'cfc7ae' if j else '8a9798')
        shell(s,(x,y+3.193,z-.096),(2.031,.461,3.954),'637783',cut=.21,taper=.873,curve=.347)
        for f in (-1,1):
            shell(s,(x+f*1.029,y+1.423,z-.049),(.47,.147,4.177),'b1bac0',cut=.203)
            beacon(s,x+f*.834,y+3.214,z+1.126,1.386 if f<0 else .863)
            beacon(s,x+f*.822,y+3.141,z-1.261,.817)
            for i in range(9):
                s.orb((x+f*1.079,y+1.217,z-1.892+i*.457),(.067,.106,.09),TAR,8)
        # A narrow balcony and aft service racks cast shadows below both windows.
        for f in (-1,1):
            x0=x+1.288*f
            shell(s,(x0,y+2.246,z-.743),(.436,.145,3.23),cap,cut=.157)
            a=V((x0+f*.179,y+2.488,z-2.187))
            s.rod(a,a+V((0,0,2.883)),.026,RAIL,n=6)
            for i in range(7):
                b=a+V((0,0,i*.479))
                s.rod(b,b-V((0,.21,0)),.024,RAIL,n=6)
            for i in range(3):
                b=V((x+f*1.066,y+1.033,z-2.231+i*.471))
                shell(s,b,(.326,1.154,.329),'879198',cut=.231,taper=.811)
                s.rod(b,b+V((.209*f,1.118,-.15)),.096,iron,n=7)
        h=y+3.291;m=z-.127
        # Twin forward ears and an angled aerial face, aft of the domes.
        for f in [-1,1]:
            a=V((x+.776*f,h-.086,m-1.686))
            s.rod(a,a+V((.251*f,2.306,-.189)),.066,'536871',.033,n=7)
            s.rod(a+V((.251*f,2.306,-.189)),a+V((.259*f,2.647,-.198)),.057,'db7434',n=7)
            s.rod(a,a+V((-.501*f,3.107,1.33)),.033,iron,n=6)
        shell(s,(x,h+1.842,m-.472),(1.367,.963,.361),'a5b2b6',(-.172,0,0),.104,curve=.29)
        s.box((x,h+1.842,m-.645),(1.162,.743,.109),'2e4857',(-.172,0,0))
        s.box((x,h+1.549,m-.742),(1.119,.112,.085),'d19e4c',(-.172,0,0))
        lattice(s,x,h,m,3.51,.848,.166)
        yardarm(s,x,h+.981,m-.056,1.617)
        yardarm(s,x,h+2.721,m-.141,1.862)
        spindle(s,(x,h+3.324,m-.177),(x,h+4.742,m-.191),.103,DARK,.039,n=11)
        sweep(s,x,h+3.703,m-.191)
    else:
        # A single bright pilot house and short aft engine trunk. The
        # adjacent industrial catwalks leave the forward windows unobscured.
        shell(s,(x,y+1.989,z+1.29),(2.22,1.829,2.304),'aeb9b0',cut=.185,taper=.852,curve=.411)
        shell(s,(x,y+1.696,z-1.621),(1.857,2.797,2.194),'738889',cut=.093,taper=.854)
        shell(s,(x,y+2.998,z-1.746),(1.973,.562,2.313),'c05226',cut=.119,taper=.912,curve=.331)
        shell(s,(x,y+3.281,z-1.747),(2.024,.155,2.332),'312f32',cut=.091,curve=.332)
        for i in (-1,0,1):
            tail=z-1.731+i*.653
            spindle(s,(x,y+3.296,tail),(x,y+3.742,tail-.097),.341,'5a6665',.331,n=15)
            spindle(s,(x,y+3.712,tail-.097),(x,y+3.773,tail-.097),.253,'121b20',n=15)
        watch(s,x,y+2.844,z+1.303,2.382,2.139,glass,cap)
        shell(s,(x,y+2.392,z+1.292),(2.548,.131,2.414),'ae7e42',cut=.182,curve=.319)
        for f in (-1,1):
            beacon(s,x+f*.693,y+3.114,z+1.149,1.141 if f>0 else .817)
            d=x+f*.843
            s.rod((d,y+2.203,z-1.271),(d,y+4.756,z-1.586),.059,DARK,.024,n=8)
            s.rod((d,y+1.641,z-1.602),(d,y+2.831,z-1.28),.094,LIGHT,n=8)
            for i in range(4):
                shell(s,(x+f*1.028,y+1.631,z-1.461+i*.427),(.223,1.543,.294),c,cut=.212,taper=.774)
        h=y+2.697;m=z+.011
        shell(s,(x,h-.177,m),(1.638,.517,1.351),c,cut=.156)
        lattice(s,x,h,m,3.461,.601,.129)
        yardarm(s,x,h+1.368,m-.069,1.571)
        yardarm(s,x,h+2.483,m-.13,1.337)
        spindle(s,(x,h+3.374,m-.169),(x,h+4.314,m-.182),.091,DARK,.034,n=10)
        sweep(s,x,h+3.473,m-.181)
        # The curved fairing on the leading face is read against the grey deck.
        spindle(s,(x,y+.225,z+2.79),(x,y+1.128,z+2.79),.609,cap,.407,n=24)
        s.orb((x,y+1.127,z+2.79),(.441,.518,.453),cap,19)
        s.rod((x,y+.917,z+2.792),(x,y+.768,z+3.453),.068,cap,n=9)
    if s.low:return
    for f in (-1,1):
        a=V((x+f*1.108,y+.319,z-1.681))
        for t in [-1,1]:
            b=a+V((0,0,.184*t))
            s.rod(b,b+V((-.079*f,1.632,0)),.027,cap,n=6)
        for j in range(10):
            b=a+V((-.006*f*j,.156*j,0))
            s.rod(b-V((0,0,.184)),b+V((0,0,.184)),.024,LIGHT,n=6)
        for j in range(3):
            shell(s,(x+1.046*f,y+.776,z-.881+j*.939),(.164,.861,.514),'7f8994',cut=.166)

def deck_fittings(s,y):
    """Recessed orange rescue boats, glazed cabins and white davits."""
    s.use('root')
    for f in [-1,1]:
        for z in [-4.161,-1.664,1.386]:
            x=4.944*f
            shell(s,(x,y-1.266,z),(1.042,.471,2.331),'cc4b1d',cut=.32,taper=1.13,curve=.812,steps=16)
            shell(s,(x,y-1.01,z),(.994,.159,2.288),'ff9934',curve=.839,steps=16)
            shell(s,(x,y-.824,z),(.716,.315,1.473),'ffcb74',cut=.341,taper=.738,steps=16)
            for p in (-1,1):
                s.box((x+.352*f,y-.81,z+p*.296),(.051,.175,.443),'263744')
                a=V((f*4.21,y-.323,z+p*.851))
                s.line([a,(f*5.489,y-.466,z+p*.877),(f*5.492,y-1.146,z+p*.877),
                        (f*4.683,y-1.621,z+p*.877)],.069,'dccfb4',7)
        for z in [-8.239,4.137]:
            coast=f*(5.389 if z<0 else 5.753)
            lip=V((coast+f*.763,y-.325,z))
            s.rod(lip-V((0,0,.92)),lip+V((0,0,.92)),.058,'b69b68',n=6)
            for j in range(5):
                p=V((coast,y-.234,z+(j-2)*.449))
                s.line([p,p+V((f*.842,-.091,0)),p+V((-.486*f,-.935,0))],.077,'647887',6)
        if s.low:continue
        for j in range(18):
            z=-9.689+j*1.059
            x=(4.76 if z<6 else 3.945)*f
            spindle(s,(x,y+.281,z),(x,y+.303,z),.088,TAR,n=6)
            s.rod((x-.071,y+.317,z),(x+.071,y+.317,z),.021,RAIL,n=5)
    tractor(s,4.181,y+.346,-.051)
    for j in range(3):lookout(s,3.017,-.671+.433*j,lambda a,v:y+.282,.574,'ca592e' if j else 'e7ab36',j)

def stern_gallery(s,y,carrier,c):
    """A shallow transom hangar on the carrier; a deeper landing well and
    ribbed slip on the assault ship. Set the rear bulkhead behind the jambs."""
    half=1.744 if carrier else 1.093
    bottom=y-(1.748 if carrier else 2.923)
    top=y-.177
    h=top-bottom
    edge=-11.989 if carrier else -12.204
    s.box((0,top-.5*h,-11.69),(2*half+.171,h,.152),'172533')
    for f in [-1,1]:
        x=f*(half+.268)
        shell(s,(x,top-.5*h,edge+.417),(.688,h+.041,1.132),c,cut=.134,taper=1.157,curve=.291,steps=16)
        s.rod((f*half,bottom,edge),(f*half,top,edge),.091,'ebcf89',n=7)
        s.box((x,top-.43,edge-.151),(.246,.205,.092),'e27134')
        if carrier:
            s.rod((f*2.98,top,-11.778),(x,bottom+.147,-11.567),.115,LIGHT,n=8)
        else:
            s.rod((x,bottom+.221,-11.816),(f*1.85,top,-10.854),.14,'657979',n=8)
    s.box((0,bottom,edge+.309),(2*half+.697,.187,.858),'738185')
    s.box((0,top-.097,edge+.103),(2*half+.657,.212,.412),LIGHT)
    for i in range(3):
        s.box((0,top-.265-.142*i,-11.793),(2*half,.109,.094),'57626a')
    for i in range(-2,3):
        x=i*.365*half
        s.panel([(x+dx,bottom+.109,edge+dz) for dx,dz in
                 [(-.155,-.104),(.051,-.104),(.212,.372),(.006,.372)]],'e0ac4d')
    if carrier:return
    # Cutters in side cradles under the starboard and port gallery.
    for f in [-1,1]:
        x=f*2.803
        for z in [1.436,4.15]:
            shell(s,(x,y-1.466,z),(.589,.566,2.378),'c55a26',cut=.304,taper=1.19,curve=.772,steps=16)
            shell(s,(x,y-1.179,z),(.587,.173,2.299),'ffbb54',curve=.819,steps=16)
            shell(s,(x,y-.995,z),(.492,.366,1.572),'e9dab6',cut=.33,taper=.692,steps=16)
            s.box((x+f*.222,y-1.021,z),(.058,.211,1.026),'294654')
            for p in [-1,1]:
                a=V((x,y-.256,z+p*.697))
                b=V((f*3.055,y-1.413,z+p*.748))
                s.line([a,b,b+V((-.572*f,-.686,0))],.074,RAIL,7)

def runway(s,carrier):
    c=enamel('9da7ae' if carrier else 'a3b5af',metal=.487)
    w=3.158 if carrier else 2.717
    y=3.246 if carrier else 3.819
    profile=deck(s,11.694,w,y-.069,c,'5c646f',True)
    flight_surface(s,w,y,carrier,c)
    for f in (-1,1):
        for z in ([-7.613,-4.318,-.96,4.066] if carrier else [-10.403,-5.872,-2.216,6.239]):
            if not carrier and z==6.239 and f>0:continue
            x=(w-(.299 if abs(z)<8 else .574))*f
            shell(s,(x,y-.714,z),(.629,.996,2.193),c,cut=.103,taper=1.168)
            s.box((x+.326*f,y-.694,z),(.12,.721,1.868),'162430')
            for i in range(3):
                s.box((x+.397*f,y-.721,z-.641+.622*i),(.155,.714,.094),c)
            s.box((x+.367*f,y-1.094,z),(.282,.116,2.19),'d9ba83')
            if carrier and z<0:
                shell(s,(x+.296*f,y-.396,z),(.972,.47,2.618),LIGHT,cut=.094,taper=1.174)
                s.rod((x,y-1.781,z),(x+.662*f,y-.392,z),.12,iron,.168,n=9)
            if s.low:continue
            for i in [-1,1]:
                s.rod((x+.226*f,y-.051,z+.841*i),(x-.347*f,y-.848,z+i),.059,LIGHT,n=6)
        for i in range(5):
            z=-9.731+4.041*i
            shell(s,(f*w*.932,y-.069,z),(.667,.367,1.317),LIGHT,cut=.274)
            s.rod((f*w*.793,y-.217,z),(f*w*1.127,y-.173,z),.089,iron,n=7)
    if not carrier:
        tractor(s,.583,y+.282,1.373)
        for i in range(3):
            lookout(s,.088+i*.467,-.561,lambda a,v:y+.282,.589,'cd5f2a' if i else 'd0a947',i)
        x=-w+.642
        z=-2.271
    else:
        # Expand the deck before building the island so that radar, crew and
        # rescue gear retain their own proportions. Real units occupy the apron.
        beam=1.49
        s.xyz=[(u*beam,v,h) for u,v,h in s.xyz]
        s.water['breadths']=[round(b*beam,3) for b in s.water['breadths']]
        deck_fittings(s,y)
        x=-4.478
        z=-1.486
    deck_paint(s,y,carrier)
    stern_gallery(s,y,carrier,c)
    island(s,x,y,z,carrier,c)
    if carrier:return profile
    for j in range(7):
        lookout(s,(-1.493 if j%2==0 else 1.718),7.994+.415*j,lambda a,v:y+.282,.448,
                'ae4128' if j%3 else 'bb9425',j)
    return profile

def casing(s,p,scale,c,facing):
    x,y,z=p
    spindle(s,(x,y-.153,z),(x,y+.344*scale,z),1.163*scale,iron,1.016*scale,n=25)
    shell(s,(x,y+.651*scale,z),(2.149*scale,1.261*scale,2.584*scale),c,cut=.194,taper=.771,curve=.373)
    shell(s,(x,y+.284*scale,z),(2.286*scale,.163*scale,2.493*scale),iron,cut=.152)
    shell(s,(x,y+1.291*scale,z),(1.45*scale,.153*scale,1.917*scale),LIGHT,cut=.243)
    for f in (-1,1):
        s.rod((x+f*.414*scale,y+.886*scale,z+.727*scale*facing),
              (x+f*.414*scale,y+1.029*scale,z+3.287*scale*facing),.099*scale,iron,.066*scale,9)
        if not s.low:jewel(s,(x+.919*f*scale,y+.787*scale,z-.174*scale*facing),(f,0,0),.24*scale,c,DARK,6)

def cutter(s,y,c):
    """Long pale hull, clipped bridge, open lattice and offset aft uptakes."""
    light='99a6af'
    # The glacis runs to the foot of the forward gallery. Its ends are at
    # different heights to keep the ship's sheer visible from the side.
    shell(s,(0,y+.422,-.981),(3.68,1.082,9.314),'8896a6',cut=.122,taper=.931,curve=.219)
    shell(s,(0,y+1.216,1.653),(3.498,1.744,4.393),c,cut=.097,taper=.869,curve=.304)
    shell(s,(0,y+1.117,-2.361),(3.184,1.075,3.883),'6f818d',cut=.138,taper=.946)
    shell(s,(0,y+2.081,2.421),(3.194,.946,3.132),light,cut=.139,taper=.856,curve=.438)
    watch(s,0,y+2.79,2.607,3.313,3.006,'283540',light)
    for f in [-1,1]:
        shell(s,(1.423*f,y+1.49,1.614),(.73,1.924,.842),'8a9aaa',(-.12,.07,-.053*f),.192,.741)
        shell(s,(1.619*f,y+1.22,1.876),(.371,1.479,2.663),c,(.071,0,.083*f),.167,.84)
        shell(s,(1.54*f,y+2.373,1.632),(.549,.382,2.006),light,cut=.238)
        shell(s,(1.737*f,y+1.122,-1.916),(.532,.986,3.89),'8a99a6',(-.084,0,.086*f),.152,.762)
        spindle(s,(1.611*f,y+1.929,.556),(1.611*f,y+2.676,.556),.241,c,.198,n=12)
        beacon(s,1.611*f,y+2.684,.556,.749)
        for i in range(5):
            z=-.691-i*.574
            shell(s,(1.928*f,y+1.066,z),(.212,.612,.414),DARK,cut=.231,taper=.826)
        if not s.low:
            for j in range(7):
                s.orb((f*1.742,y+.612,1.247+j*.329),(.066,.101,.076),TAR,9)
            p=V((f*1.733,y+.926,.964))
            s.rod(p,p+V((0,0,2.646)),.034,LIGHT,n=6)
            for j in range(9):
                a=p+V((0,.032,j*.331))
                s.rod(a,a-V((0,.336,0)),.022,iron,n=5)
        # Slim aerials growing out of the after stack.
        shell(s,(f*.628,y+1.526,-4.709),(.947,2.988,2.024),c,(-.161,0,.058*f),.134,.688)
        spindle(s,(.51*f,y+2.838,-5.046),(.443*f,y+3.294,-5.117),.338,TAR,.314,n=15)
        for j in (-1,1):
            q=V((.784*f,y+2.703,-4.917+.674*j))
            s.rod(q,q+V((.101*f,3.184+.513*j,0)),.033,iron,.018,n=5)
    shell(s,(0,y+1.871,-4.79),(2.218,2.431,1.923),'8393a2',(-.16,0,0),.132,.817)
    shell(s,(0,y+3.062,-4.971),(1.874,.429,1.718),DARK,cut=.096,taper=.846)
    for j in range(5):
        s.box((0,y+3.283,-5.59+.271*j),(1.209,.088,.14),TAR)
    for f in [-1,1]:
        for j in range(3):
            p=V((f*1.268,y+1.069,-4.91+.619*j))
            shell(s,p,(.586,1.529,.624),'7c8b9c',(-.076,0,f*.114),.197,.807)
            s.rod(p,p+V((0,1.309,-.32)),.116,iron,.084,n=7)
        p=V((f*1.527,y+1.509,-.356))
        spindle(s,p,p+V((0,1.372,-.129)),.219,LIGHT,.186,n=15)
        s.orb(p+V((0,1.339,-.129)),(.206,.263,.216),LIGHT,14)
    shell(s,(0,y+2.041,-.769),(2.468,1.862,2.711),'707f8f',cut=.134,taper=.871)
    shell(s,(0,y+2.988,-.818),(2.222,.126,2.583),light)
    lattice(s,0,y+2.991,-.782,4.796,1.009,.18)
    for f in (-1,1):
        s.rod((1.419*f,y+.832,-2.607),(.074*f,y+7.899,-.937),.029,iron,n=5)
    for i,level in enumerate([4.21,5.788,7.192]):
        z=-.782-.181*(level-2.991)/4.796
        yardarm(s,0,y+level,z,1.946-.396*i)
        side=1 if i%2 else -1
        v=1.244-.273*i
        beacon(s,v*side,y+level+.135,z,1.111-.206*i)
    for f in (-1,1):
        beacon(s,.848*f,y+3.086,2.284,.942 if f<0 else .677)
    spindle(s,(0,y+7.493,-.956),(0,y+8.989,-.966),.078,DARK,.034,n=11)
    sweep(s,0,y+7.987,-.966)
    # After landing area, vents and shadow under its raised edge.
    shell(s,(0,y+.269,5.162),(3.088,.837,2.413),c,cut=.121)
    shell(s,(0,y+.681,5.174),(2.647,.187,1.739),DARK,cut=.158)
    for j in range(5):
        for i in range(3):s.box((.477*(j-2),y+.768,4.608+i*.563),(.409,.097,.461),LIGHT)
    casing(s,(0,y+.271,7.657),.951,light,1)
    shell(s,(0,y+.103,-6.383),(3.403,.411,1.781),c,cut=.139,taper=.9)
    s.line([(1.417*cos(tau*i/36),y+.041,-8.984+1.41*sin(tau*i/36)) for i in range(37)],.046,'bfae86',6)
    for j in (-1,1):
        s.box((.286*j,y+.048,-8.961),(.102,.049,1.339),LIGHT)
    s.box((0,y+.048,-8.981),(.576,.048,.093),LIGHT)
    for i in range(3):
        shell(s,(.147,y+.168,-10.594+.517*i),(1.261,.329,.392),DARK)

def ship(s):
    key=s.key
    if key in ('submarine','nuclearsubmarine'):return submarine(s)
    if key in ('aircraftcarrier','assaultship'):return runway(s,key=='aircraftcarrier')
    fast=key=='destroyer';old=key=='battleship'
    c=enamel('6d8195' if fast else '8596a8' if old else '98adbf',metal=.541)
    y=1.984 if fast else 2.893 if old else 2.625
    length=12.947 if fast else 12.381 if old else 12.139
    w=1.813 if fast else 2.727 if old else 2.207
    profile=deck(s,length,w,y,c,'ce8844' if old else 'a0714a' if fast else '786f66',False)
    for f in [-1,1]:
        for j in range(2 if fast else 0):
            z=-4.641+1.754*j
            p=(w*.756*f,y+.333,z)
            shell(s,p,(.639,.529,1.453),LIGHT,cut=.381,curve=.644)
            shell(s,(p[0],p[1]+.226,z),(.439,.246,1.251),DARK,cut=.371)
        x,a,z=profile(f,.887,.704)
        jewel(s,(x+.033*f,a,z),(f,0,.637),.241 if fast else .314,DARK,TAR,10)
        if old:
            # The bright brass stud in the dark bow recess picks out the sheer.
            s.orb((x+.112*f,a-.061,z+.113),(.141,.138,.112),brass,14)
    if fast:
        steam_bridge(s,(0,y,4.658),c,1.126)
        for t in (.991,-1.828):stack(s,(0,y,t),3.804,c)
        for i in range(3):
            z=-6.559-i*1.277
            shell(s,(0,y+.274,z),(2.277,.697,.947),c)
            jewel(s,(0,y+.649,z),(0,1,0),.357,'82828a',iron,7)
        shell(s,(0,y+.281,-8.341),(2.021,.689,3.47),'5e6974',cut=.132,taper=.758)
        for j in range(3):
            z=-10.221+1.562*j
            h=y+.093 if not j else y+.561
            spindle(s,(0,h-.119,z),(0,h+.773,z),.701,c,.666,n=22)
            spindle(s,(0,h+.752,z),(0,h+.851,z),.686,'929aa2',.636,n=22)
            if s.low:continue
            for i in range(9):
                a=tau*i/9
                s.orb((.68*cos(a),h+.574,z+.68*sin(a)),(.057,.054,.051),TAR,8)
        casing(s,(0,y+.078,8.461),.921,c,1)
        spindle(s,(0,y,-6.212),(0,6.247,-6.733),.043,TAR,.031,n=8)
        for f in [-1,1]:
            s.rod((0,5.91,-6.683),(f*.894,y-.046,-8.291),.013,TAR,n=6)
            s.rod((0,5.353,-6.647),(f*.949,y-.041,-4.062),.012,iron,n=6)
            s.rod((0,6.083,-6.708),(f*.726,5.79,-6.653),.019,RAIL)
            s.rod((0,5.708,-6.677),(f*.827,5.708,-6.677),.021,iron)
            for j in range(2):
                z=-.663-3.649*j
                spindle(s,(f*.846,y-.052,z),(f*.846,y+.849,z),.336,steel,.293,n=14)
                shell(s,(f*.846,y+.786,z),(.873,.303,1.476),c,cut=.327,taper=.934,curve=.509)
    elif old:
        shell(s,(0,y+.418,-.381),(3.794,.941,10.842),c,cut=.181,taper=.939)
        conning_deck(s,0,y+.796,2.369,.846,c,True)
        stack(s,(0,y+.862,-.274),4.497,c,True)
        stack(s,(0,y+.879,-3.171),4.266,c,True)
        mizzen(s,y,-5.671,c)
        spindle(s,(0,y-.266,5.28),(0,y+.686,5.28),1.242,c,1.134,n=29)
        # Ivory highlights are concentrated on the foredeck in the painting.
        for j in range(2):
            casing(s,(0,y+.086+.68*j,8.648-3.368*j),1.137 if not j else 1.03,'9ca5af',1)
        casing(s,(0,y+.064,-8.826),.872,'626e7a',-1)
        for f in (-1,1):
            x=1.617*f
            for j in range(3):
                z=1.417-2.914*j
                spindle(s,(x,y+.298,z),(x,y+1.101,z),.773,c,.687,n=21)
                spindle(s,(x,y+1.089,z),(x,y+1.201,z),.718,LIGHT,.731,n=21)
                spindle(s,(x,y+1.204,z),(x,y+1.406,z),.515,'626d79',.467,n=17)
                if s.low:continue
                for i in range(7):
                    a=(i-3)*.373
                    s.orb((x+f*.731*cos(a),y+.864,z+.721*sin(a)),(.043,.066,.062),TAR,9)
            s.rod((x,y+.689,1.022),(x*.161,6.094,2.431),.054,iron,n=7)
        spindle(s,(0,y+.291,11.593),(0,y+2.746,11.701),.06,TAR,.03,n=10)
        s.orb((0,y+2.771,11.701),(.074,.09,.076),brass,10)
    else:
        cutter(s,y,c)
    s.use('root')
