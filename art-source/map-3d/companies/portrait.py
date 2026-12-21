"""Anatomical head planes, eyelids and hair locks modeled in bind space."""
from atelier import *

def lock(s,path,out,color,depth=.74):
    """Sweep a tapered curl using a transported frame so bends keep their flow."""
    count=5 if s.low else 11
    if not s.low:
        curve=[]
        src=[V(p) for p in path]
        for i,(a,b) in enumerate(zip(src,src[1:])):
            prev=src[max(i-1,0)];nxt=src[min(i+2,len(src)-1)]
            curve.append(tuple(a))
            curve.append(tuple(.5625*(a+b)-.0625*(prev+nxt)))
        path=curve+[path[-1]]
    points=[V(p[:3]) for p in path]
    outer=V(out).normalized()
    start=len(s.xyz)
    axis=None
    accent=start*.537
    trails=[[],[]]
    for j,p in enumerate(points):
        tangent=points[min(j+1,len(points)-1)]-points[max(0,j-1)]
        tangent.normalize()
        if axis is None:
            cross=tangent.cross(outer)
            if cross.length_squared<.001:cross=tangent.orthogonal()
        else:cross=axis.rotation_difference(tangent)@cross
        cross.normalize()
        normal=cross.cross(tangent).normalized()
        axis=tangent
        u=j/(len(points)-1)
        w=path[j][3]*(1-.576*u**8)*(1-.283*(1-u)**7) if not s.low else path[j][3]
        def trace(a,sw=1):
            crease=.072*math.sin(3*a+6*u+accent)+.051*math.cos(6*a-3*u)
            return p+w*sw*(1+crease)*(cross*cos(a)+normal*sin(a)*depth)
        for i in range(count):
            a=tau*i/count+.094*sin(5.29*u+accent)
            streak=(.663+.143*max(sin(a),0)+.247*sin(pi*u)+.134*sin(3.79*i+accent))
            streak+=.081*cos(6*a-3.7*u+accent)
            s.point(trace(a),color,streak*(1-.231*(j==0)))
            s.surface[-1]=119
            s.edge[len(s.xyz)-1]=round(127+117*cos(a)+7*sin(5.27*u+accent))
        if j:
            for i in range(count):
                k=start+(j-1)*count+i
                v=start+(j-1)*count+(i+1)%count
                s.faces.append((k,k+count,v+count,v))
        if not s.low:
            for k in range(len(trails)):
                side=.717+.886*k+.241*sin(accent+4.42*u)+.081*u
                point=trace(side,.84+.244*sin(u*3.38)+u**2*(.505+.124*k))
                trails[k].append((*point,min(.009,.081*w)*(.414+.586*sin(pi*u))))
    end=len(s.xyz)
    s.faces.append(tuple(range(start,start+count)))
    s.faces.append(tuple(reversed(range(end-count,end))))
    if not s.low and max(p[3] for p in path)>.061:
        for i,trail in enumerate(trails):
            if i and len(path)<15:break
            n=len(s.xyz)
            s.contour(trail,tint(color,1.176+.084*i),5)
            s.surface[n:]=[119]*(len(s.xyz)-n)
    if not s.low and max(p[3] for p in path)>.045 and len(path)>10:
        # Pull a small number of fine strands across the edge of a curl.
        # They start under the parent lock and taper to an irregular tip.
        split=[]
        width=max(t[3] for t in path)
        primary=V(path[-1][:3])-V(path[0][:3])
        side=outer.cross(primary.normalized()).normalized()
        for i,pt in enumerate(path):
            u=i/(len(path)-1)
            w=pt[3]
            spread=sin(pi*u)**.742
            d=(.223+.157*cos(accent+4*u))*spread
            q=V(pt[:3])+outer*w*(depth+d-.079)+side*w*(.518+.162*sin(4*u+accent))
            q+=side*width*u**4*(.466+.57*cos(accent))+.286*outer*width*u**6
            split.append((*q,.0008+min(.0058,width*.074)*spread))
        n=len(s.xyz)
        s.contour(split,tint(color,1.465+.331*cos(accent)),5)
        s.surface[n:]=[119]*(len(s.xyz)-n)

def waves(s,hair,key,part,seed):
    """Build the back and sides in loose layers above a common hairline."""
    # Angle at the temple, nape, width, curl radius, backward sweep.
    params={
        'apostle':(1.119,7.262,.914,.104,.714),
        'rockband':(1.022,7.219,.984,.191,.622),
        'reporter':(.953,7.874,.864,.158,.355),
        'surgeon':(1.107,7.881,.804,.105,.299),
        'herbalist':(1.083,7.983,.832,.139,.233),
        'envoy':(1.518,8.206,.695,.064,.117),
        'visitor_scientist_modern':(1.624,8.167,.669,.059,.078),
        'visitor_scientist':(1.143,7.891,.828,.136,.257)
    }
    a0,end,radius,frizz,sweep=params[key]
    shoulder=key in ('apostle','rockband')
    old=key=='apostle'
    cropped=key in ('envoy','visitor_scientist_modern')
    crop=key=='visitor_scientist_modern'
    incurl=key in ('reporter','visitor_scientist','herbalist')
    def back(a,t,offset=0,layer=0):
        # Start below the part, sweep away from the cheek, then turn in
        # as the hair meets the base of the neck.
        side=sin(a)
        front=cos(a)
        dang=.193*side*sin(t*pi*.78)
        q=a+dang+.044*sin(9*t+6*a+seed)+.05*cos(7*t+8*a)*t
        z=cos(q);x=sin(q)
        height=8.911+.218*front+.041*sin(5*a+seed)
        bottom=end+(.321 if cropped else .179)*side**2+.114*cos(a*8+seed)+.368*max(0,front)
        bottom+=.153*layer+.191*(1-t)*abs(side)
        if cropped:bottom+=.118*side**2
        curl=(13.89 if incurl else 11.523)*t+3.082*cos(4*a)+3*a+seed*.211
        d=.771+.229*cos(3*q+seed)
        turn=sin(t*pi)**.67
        flow=(frizz*sin(curl)*d+frizz*.311*cos(11*q+7*t))*(.268+.732*turn)
        shift=frizz*.712*cos(curl)*(.394+.606*turn)
        w=radius-.073+.068*sin(pi*t)+offset
        w+=flow+.067*layer-.113*t*t*abs(z)
        if incurl:w-=(.066 if key=='reporter' else .117)*t**4
        if key=='reporter':w+=.07*abs(x)*sin(pi*t)
        if cropped:w-=.137*t*t+.043*t*abs(x)
        if shoulder:w+=.128*t*t
        if key=='rockband':
            w+=.086*turn*sin(7.114*a+13*t)
            yoke=.142*t*t*side
            bottom+=yoke+.094*sin(13*a)
        y=height+(bottom-height)*t+.096*cos(2.712*q+3*curl/4)*(.24+.76*turn)
        p=V((x*w+z*shift,y,z*w-x*shift-.049-sweep*t**1.616))
        root=part(a,.314+.072*sin(q*4),-.074)
        v=min(1,t*3.89)
        return root.lerp(p,v*v*(3-2*v))
    n=27 if s.low else 88
    m=9 if s.low else 18
    for j in range(m+1):
        t=j/m
        for i in range(n+1):
            a=a0+(tau-2*a0)*i/n
            v=min(1,1.86*min(i,n-i))
            dye=.738+.163*cos(a*27+3*t)+.088*sin(41*a+7*t)
            p=back(a,t,-.156+.128*v-.116*t**9)
            s.point(p,hair,dye)
            s.surface[-1]=119
            s.edge[len(s.xyz)-1]=round(255*i/n)
            s.sheet.add(len(s.xyz)-1)
            if i*j:
                h=len(s.xyz)-1
                s.faces.append((h-n-2,h-n-1,h,h-1))
    n=15 if s.low else 37 if cropped else 49
    for i in range(n):
        a=a0+(tau-2*a0)*(i+.34)/n
        out=V((sin(a),-.036,cos(a)))
        layer=.296+.431*cos(i*4.18)+.237*sin(i*2.12)
        r=(.157 if s.low else .083 if shoulder else .069)*(1+.252*cos(i*3.221))
        count=10 if s.low else 17
        path=[]
        light=1.045+.218*sin(i*3.319)+.157*cos(seed+2.938*i)
        if old:light*=.831
        if crop and abs(sin(a))>.821:light*=1.226+.268*sin(i)
        for j in range(count+1):
            t=j/count
            q=a+.077*sin(7*t+3.374*i)*t
            d=.061*sin(12*t+i*4.5)*sin(pi*t)-.037*(1-t)**4
            point=back(q,t,d,layer)
            point.y+=.106*sin(5.71*i+9*t)*t
            point.x+=frizz*.417*sin(3.27*i+13*t)*sin(pi*t)
            w=.006+r*(.348+.67*sin(pi*t)**.746)*(1-.914*t**6)
            path.append((*point,w))
        lock(s,path,out,tint(hair,light),.527 if incurl else .49)
    if s.low:return
    # Fine, irregular edge hairs break up the outline at a close camera.
    for i in range(42):
        a=a0+(tau-2*a0)*(i+.7)/42
        out=V((sin(a),-.216,cos(a)))
        path=[]
        for j in range(12):
            t=.369+.627*j/11
            p=back(a,t,-.042+.153*sin(pi*(j/11))**.766)
            p.z-=.117*(j/11)**3
            path.append((*p,.002+.009*sin(pi*j/11)**.718))
        lock(s,path,out,tint(hair,1.175+.317*sin(i*5.271)),.391)

def shoulder_hair(s,start,old):
    """Let the ends settle over the collar while the roots turn with the head."""
    def ramp(t):
        t=max(0,min(1,t))
        return t*t*(3-2*t)
    head=s.bones['head'][2]
    chest=s.bones['chest'][2]
    for i in range(start,len(s.xyz)):
        x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
        if y>=8.624:continue
        # Side locks curl up onto the shoulder. The centre lengths fall
        # behind the upper edge of the cape, even at the deepest pleat.
        bend=ramp((8.624-y)/.851)
        back=ramp((-z-.384)/.647)
        curl=.046*cos(x*8.77+2.46*z)
        lift=(1-back)*(.513 if old else .581)
        length=0 if old else ramp((-z-.946)/.514)
        y+=bend*(lift+curl-.301*length)
        z-=bend*((.401 if old else .204)*(.356+.644*back)-.236*length)
        x*=1-.082*bend*back
        s.xyz[i]=blender(s.origin+s.size*V((x,y,z)))
        w=round(211*bend*(.778+.222*back))
        s.joints[i]=(head,chest,0,0)
        s.weights[i]=(255-w,w,0,0)

COMBED=('apostle','rockband','reporter','envoy','visitor_artist','visitor_writer','visitor_scientist','visitor_scientist_modern','herbalist','surgeon')

def combed(s,hair,key,seed,profile,ridge):
    """Sweep from the true hairline into a tied knot or a parted crown."""
    braids=key=='visitor_artist'
    knot=key=='visitor_writer'
    if key not in COMBED:return False
    wave=not (braids or knot)
    crown=key=='visitor_scientist'
    start=len(s.xyz)
    # A continuous cap runs from the nape to the vertex of the head. The
    # hairline starts under the skin and rises out of it over three rings.
    sweep=1 if key in ('visitor_scientist_modern','herbalist') else -1
    crop=key=='visitor_scientist_modern'
    wild=key in ('rockband','surgeon','herbalist')
    swept=key in ('envoy','apostle','reporter') or crown or crop
    def part(q,t,frizz=0):
        side=sin(q);front=cos(q)
        turn=(.293 if braids else .186 if knot else .253 if swept else .406*sweep)
        if swept or wild:turn+=(.697 if swept else .528)*side*(.802+.161*sin(6*q+seed))
        a=q+turn*sin(t*pi*.667)+.036*sin(q*3+5*t)*sin(pi*t)
        temple=max(0,min(1,(front-.136)*3.98))
        hairline=8.938+(.534 if swept else .489 if knot else .43)*max(0,front)+.668*min(0,front)
        hairline-=.143*math.exp(-((abs(side)-.836)/.171)**2)*temple
        hairline+=.026*cos(14*q+seed)+.014*sin(23*q-seed)
        if braids:hairline+=.047*sin(4*q+.1)*temple
        if key=='apostle':hairline+=.134*temple-.061*cos(4*q)*front
        if key=='surgeon':hairline+=.099*front-.082*sin(3*q)
        if wild or swept:hairline+=.042*sin(6*q+seed)+.026*cos(9*q+.437*seed)
        if swept:hairline+=.077*max(0,front)+.042*sin(4*q)
        if key=='reporter':hairline-=.033*front+.136*side*front
        if knot:hairline+=.116*temple+.087*max(0,front)
        if crop:hairline+=.029*front-.137*side*temple-.134*max(0,-front)
        e=math.asin(max(-.846,min(.878,(hairline-8.963)/.921)))
        ang=e+(pi/2-e)*t
        rise=max(0,min(1,t/.084))
        mass=.078 if key=='surgeon' else .113 if key=='herbalist' else .146 if wild else .117 if crown else .061 if crop else .067 if wave else .082
        ripple=.012*cos(16*q+3*t)+.008*sin(24*q-6*t)+.006*cos(41*q+5*t)
        if wild:ripple+=.037*cos(8*q+6*t)*sin(11*t+3*q)
        relief=rise*(mass+ripple)*(.84+.161*sin(pi*t))-.048*(1-rise)+frizz
        if key=='reporter':
            relief+=rise*(.073+.031*sin(q*7+t*4))*(1-.928*max(0,front))
        if wave:
            relief+=(.064 if wild else .031)*rise*sin(6*q-6*t+seed)*sin(8*t+q)
            relief-=.029*max(0,front)*max(0,1-3.011*t)
        # Follow the same sections as the head. A spherical projection dives
        # back into the broad temples and leaves gaps in swept-back hair.
        base=8.963+.855*sin(ang)
        w,d,c=profile(base)
        cx=w*sin(a);co=cos(a)
        cz=c+d*co
        if co>0:
            cz+=ridge(cx,base,co,d)
        else:
            radius=sqrt(max(.259,1-((base-9.153)/.68)**2))
            cz+=(-.066-.729*radius-c+d)*co*co*min(1,max(0,(9.831-base)/.102))
        nz=cos(ang)
        f=sin(pi*max(0,min(1,t))*.5)
        dx=sin(a)*relief*nz
        dz=co*relief*nz
        x=cx+dx+(.047*sweep if wave else -.029)*f**3
        y=base+.863*relief*sin(ang)
        z=cz+dz-(.124 if braids or knot else .071)*f**4
        if wave:y+=(.099 if crop else .132 if key=='rockband' else .06)*max(0,front)*sin(pi*t)**2
        return V((x,y,z))
    count=52 if s.low else 134
    div=13 if s.low else 37
    for j in range(div):
        t=j/div
        for i in range(count):
            a=tau*i/count
            k=.843+.119*cos(19*a)+.087*sin(44*a-.142*j)+.066*sin(24*a+.272*j)
            s.point(part(a,t),hair,k*min(1,.734+2*t))
            s.surface[-1]=119
            s.edge[len(s.xyz)-1]=round(255*i/count)
            if j:
                u=len(s.xyz)-1
                v=u+1 if i<count-1 else u+1-count
                s.faces.append((u-count,v-count,v,u))
    s.faces.append(tuple(range(len(s.xyz)-count,len(s.xyz))))
    n=14 if s.low else 46
    for i in range(n):
        a=tau*i/n
        width=(.069 if s.low else .049 if wild else .033)*(.912+.149*cos(3*a))
        path=[]
        for j in range(15):
            t=(.031+.031*cos(i*6.843)+j/14*.873)
            q=a+(.084 if wild else .063 if swept else .023)*sin(7*t+3*i)
            point=part(q,t,-.019+.024*sin(t*pi))
            w=.005+width*sin(j*pi/14)**.826
            path.append((*point,w))
        lock(s,path,(sin(a),.694,cos(a)),tint(hair,1.014+.281*cos(4.134*i-.59*seed)),.433)
    if braids:
        # Each of the three plaits crosses in relief, sweeping clear of the temple.
        for f in (-1,1):
            for k in range(3):
                pts=[]
                for j in range(37):
                    t=j/36
                    a=k*tau/3+t*7*pi
                    x=f*(.023+.644*sin(2.543*t)+.055*sin(a)*sin(pi*t))
                    y=9.587-.502*t+.058*sin(a)+.055*cos(t*pi*3)
                    z=.502-1.133*t+.117*sin(6*t)*sin(pi*t)+.056*cos(a)
                    pts.append((x,y,z,.067-.032*t*t))
                lock(s,pts,(.693*f,.501,.177),tint(hair,1.11+.19*cos(k*2.56)),.847)
            for j in range(3):
                a=j*.044
                path=[(f*(.521+a),9.476,.345,.05),(f*(.586+a),9.171,.217,.052),
                      (f*(.611+a),8.918,.124,.044),(f*(.647+a),8.691,.097,.032),
                      (f*(.583+a),8.523,.153,.017),(f*(.637+a),8.369,.181,.004)]
                lock(s,path,(f,.217,.631),tint(hair,1.023+j*.24),.637)
        # Loose fine hair around one temple keeps the braided mass legible
        # from either side of the face, including against the pale caul.
        if not s.low:
            for f in [-1,1]:
                for i in range(11):
                    a=.626+.058*i
                    first=part(f*a,.174,.018)
                    pts=[]
                    for j in range(12):
                        v=j/11
                        p=first.lerp(V((f*(.68+.051*cos(i*7.82)),8.495+.144*sin(2*i),
                                         .083+.079*sin(3.47*i))),v)
                        p.z+=.124*sin(pi*v)+.047*sin(8*v+i)*v
                        p.x+=f*.08*sin(v*pi)
                        pts.append((*p,.002+.012*sin(v*pi)))
                    lock(s,pts,(f,.319,.416),tint(hair,1.141+.411*cos(1.58*i)),.443)
    if wave:
        fall=len(s.xyz)
        waves(s,hair,key,part,seed)
        if key in ('apostle','rockband'):shoulder_hair(s,fall,key=='apostle')
        count=9 if s.low else 24
        for i in range(count):
            a=-1.167+2.389*i/(count-1)
            plume=[]
            for j in range(11):
                t=.032+.592*j/10-.046*cos(i*4.71)
                b=a-(.137 if swept else .218)*sweep*sin(t*4.17)
                b+=(.133 if wild else .068)*sin(i*2.54+t*9.471)*sin(t*pi)
                k=sin(pi*j/10)**.854
                point=part(b,t,-.038+(.051 if crop else .071)*k)
                point.x+=.043*sweep*k
                point.y+=(.048 if wild else .023)*k*(1+.795*cos(i*3.629))
                point.z+=.034*k
                plume.append((*point,.002+(.051 if wild else .037)*k))
            lock(s,plume,(sin(a),.446,cos(a)),tint(hair,.952+.291*cos(4.594*i)),.513)
        if not crop:
            count=8 if s.low else 28
            for i in range(count):
                q=tau*i/count
                c=V((sin(q),.267,cos(q))).normalized()
                dx=V((cos(q),0,-sin(q)))
                dy=dx.cross(c)
                origin=part(q,.154+.28*sin(i*4.126)**2,.004)
                if key=='herbalist' and cos(q)<-.08:origin.y-=.042
                spin=1.832*i
                points=[]
                for j in range(12):
                    a=spin+j*(.386+.091*cos(6*i))
                    t=j/11
                    delta=.069+.038*sin(6.531*i)
                    if not s.low:delta+=.014*cos(j*1.418+i*5.13)
                    p=origin+dx*delta*cos(a)+c*(.073*sin(pi*t)-.052)+dy*(delta*sin(a)+.067*t)
                    points.append((*p,.002+.037*sin(pi*t)**.688))
                lock(s,points,c,tint(hair,.963+.334*cos(4.437*i)),.85)
    s.surface[start:]=[119]*(len(s.xyz)-start)
    return True

def trail_cut(s,scalp,hair,key,seed):
    """Gather the nape behind the ears and press the hair under the head wrap."""
    sun=key=='warakaq'
    n=11 if s.low else 23
    for i in range(n):
        t=i/(n-1)
        a=pi+(t-.5)*3.149
        upper=sin(a)
        end=7.473+.416*upper**6 if sun else 7.849+.229*upper**4
        end+=.098*cos(i*2.74)+.089*sin(i*.917)
        w=(.176 if s.low else .099)*(.94+.12*sin(i*3.916))
        path=[]
        for j in range(10):
            v=j/9
            if sun:
                q=a+.191*upper*sin(pi*v*.72)+.057*sin(5.72*v+t*17)+.035*cos(9*v)
                radius=.618+.174*sin(v*pi*.879)
                sweep=.278*v**2+.043*sin(8*v+.612*i)
            else:
                turn=v*9.105+t*15+.73*cos(5*t)
                q=a+.232*upper*sin(pi*v*.734)+.156*sin(turn)+.051*cos(12*v+t*28)
                radius=.663+.137*sin(pi*v)+.068*cos(turn)
                sweep=.273*v**1.816
            y=9.372-(9.372-end)*v
            knot=w*(.91+.213*sin(pi*v)-.976*v**6)
            path.append((sin(q)*radius,y,cos(q)*radius-.046-sweep,max(.008,knot)))
        lock(s,path,(upper,.072,cos(a)),tint(hair,1.093+.249*sin(i*5.1)),.721 if sun else .945)
    for f in (-1,1):
        for k in range(2 if s.low else 6):
            q=k*.067
            x=.551+.022*sin(4.71*k)
            w=.127 if s.low else .047+.017*cos(k*1.42)
            # Sweep forward of the ear. Some wisps return onto the cheekbone.
            arc=[(x*f,9.416,.291-q,w*.69),((x+.04)*f,9.196,.325-q,w),
                 ((x+.076)*f,9.021,.303-q*.6,w*1.157),((x+.081)*f,8.881,.244-q*.288,w*1.193),
                 ((x+.043)*f,8.734+.019*k,.214-q*.316,w*.593),
                 ((x+.003)*f,8.646+.016*k,.236-q*.461,.006)]
            if sun:
                arc[-2]=((x+.065)*f,8.705+.014*k,.188-q*.421,w*.738)
                arc[-1]=((x+.016)*f,8.541+.016*k,.148-q*.341,.008)
            lock(s,arc,(f,.076,.338),tint(hair,.931+.074*k),.676)
    for i in range(scalp,len(s.xyz)):
        x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
        u=z+.048
        radius=math.sqrt(x*x+u*u)
        if radius<.103:continue
        p=x/radius
        q=u/radius
        delta=y-(9.048+(.109 if sun else .138)*q+(.053 if sun else .026)*p)
        upper=.257 if sun else .204
        over=max(0,delta-upper)
        limit=.728+.025*q*q-.019*abs(p)
        limit+=.449*max(0,-delta)**.744+(.167 if sun else .308)*over**.548
        r=min(limit,radius*(1.037 if 0<over<.231 else 1))
        y-=.424*max(0,y-9.319)*abs(p)**3+.109*max(0,y-9.298)
        if sun:y-=.026*max(0,y-9.329)
        # Part the locks around the helix, following the curve to the lobe.
        ear=((y-8.767)/.328)**2+((q*r-.033)/.297)**2
        if ear<1 and abs(p)>.771:
            cut=min(1,(1-ear)*2.759)
            r-=max(0,r-.536)*cut
        s.xyz[i]=blender(s.origin+s.size*V((p*r,y,q*r-.048)))

def coiffure(s,hat,hair,seed,female,profile,ridge):
    if hat=='bald':return
    key=s.key
    if combed(s,hair,key,seed,profile,ridge):return
    scalp=len(s.xyz)
    long=key in ('warakaq','slinger','archaeologist','visitor_musician','visitor_artist','inquisitor','apostle','great_person','reporter')
    shorn=hat not in ('curls','band','brim','crest','cavalier','bork','knot','beret')
    bare=hat in ('curls','band','crest','knot')
    length=.772 if long else .355 if key in ('herbalist','surgeon','musket','envoy') else .084
    shadow=tint(hair,.81)
    s.loft([(8.476-length*.381,.468,.39,-.289),(8.673,.593,.478,-.243),(9.079,.659,.616,-.089),
            (9.356,.701,.667,-.04),(9.647,.618,.628,-.052),(9.812,.398,.482,-.048),
            (9.843,.084,.139,-.046)],shadow,32,.014)
    count=9 if s.low else 14 if shorn else 24
    for i in range(count):
        t=i/(count-1)
        start=1.312 if key in ('slinger','warakaq') else 1.033
        a=start+t*(tau-2*start)
        u=sin(a);v=cos(a)
        side=abs(u)
        wave=sin(14*t+seed)
        k=.991+.246*cos(5.38*i)+.162*sin(3.912*i)+.091*side
        w=.184 if s.low else .092 if shorn else .101
        tip=8.447+.149*cos(8.112*i)-length+.403*side**4
        if not long:tip+=max(0,v)*.485
        if key in ('fieldmedic','infantry','ranger'):tip+=.153*(1-max(0,v))
        path=[]
        for j in range(8):
            f=j/7
            y=9.536*(1-f)+tip*f
            radius=.59+.077*sin(f*pi)-.051*f+.106*length*f
            q=a+(.091+.073*length)*sin(6.99*f+t*22)+wave*f*.067+.097*sin(18.74*f+i*2)*length
            if key in ('fieldmedic','infantry'):q=a+.036*sin(t*9+6*f)
            if key=='archaeologist':
                q+=.237*sin(a)*f-.058*sin(12*f+i*.672)
                z0=.051*sin(pi*f)
                radius+=z0
            if key=='slinger':q+=.19*sin(a)*f+.093*sin(12*f+i*.469)
            x=sin(q)*radius;z=cos(q)*radius-.021-.084*f
            d=w*(.78+.267*sin(pi*f)-.702*f**6)
            path.append((x,y,z,d))
        if not long and v>.11:
            # Leave room around the tragus and side of the face.
            path[-1]=(path[-1][0]*.925,tip-.076,path[-1][2],.019)
        lock(s,path,(u,.103,v),tint(hair,k),.91 if long else .677)
    if key in ('archer','skirmisher'):
        # Any hair above the temples sits inside the hood, including the seam.
        for i in range(scalp,len(s.xyz)):
            x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
            shrink=min(1,max(0,(y-8.818)/.466))
            s.xyz[i]=blender(s.origin+V((x*(1-.178*shrink),y-.193*shrink,
                                           z*(1-.203*shrink)-.048))*s.size)
    if hat=='turban':
        # Keep the temples under the silk wraps.
        for i in range(len(s.xyz)-1,-1,-1):
            if s.surface[i]!=119:break
            x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
            if y>9.01:s.xyz[i]=blender(s.origin+V((.864*x,9.01+(y-9.01)*.772,z*.837))*s.size)
    if bare:
        # Wind the hairline from a part above one brow to the opposite temple.
        n=9 if s.low else 23
        curl=key in ('slinger','envoy','reporter','apostle')
        for i in range(n):
            t=i/(n-1)
            a=(t-.5)*2.89
            u=sin(a);v=cos(a)
            side=1 if t<.718 else -1
            k=.929+.19*sin(i*3.93+seed)+.168*sin(15.4*t)
            q=sin(i*6.934+seed)
            crest=.059*sin(9.8*t+seed)+.029*q
            w=.213 if s.low else .114+.017*q
            low=9.393+.073*cos(t*4.676)-.059*q
            if hat=='band':low=9.321
            path=[(.226*u,9.714+crest,-.205,w*.636),
                  (.531*u+.113*side,9.833+crest,-.056+.167*v,w*.861),
                  (.629*u+.054*side,9.73+crest,.376*v,w*1.12),
                  (.689*u,9.584+crest,.547*v,w*1.139),
                  (.645*u-.068*side,9.446+crest,.613*v,w),
                  (.602*u-.082*side,low,.59*v,w*.534),
                  (.624*u-.164*side,low-.035-.049*q,.542*v,w*.087)]
            if curl:
                path[3]=(u*.702+.068*side,9.557+crest,.631*v,w*1.322)
                path[4]=(.651*u-.052*side,9.471+crest,.688*v,w*1.171)
            lock(s,path,(u,.229,v),tint(hair,k),.874 if curl else .595)
        if curl and not s.low:
            for i in range(17):
                a=tau*(i+.4)/17
                p=V((.621*sin(a),9.313+.181*i%1*.352,.673*cos(a)))
                x=V((cos(a),0,-sin(a)));y=V((0,1,0))
                out=V((sin(a),.12,cos(a)))
                path=[]
                for j in range(9):
                    q=j*.596+.154*(i%6)
                    h=.091+.039*cos(i)
                    pt=p+x*(h*cos(q))+y*(h*sin(q))+out*(.074-.012*j)
                    path.append((*pt,.065-.0071*j))
                lock(s,path,out,tint(hair,1.14+.32*sin(i*4.5)),.789)
    if bare and not s.low:
        # Narrow locks drift away from the part. A few wisps break the temple
        # silhouette at a closer camera, without a separate alpha pass.
        for i in range(16):
            t=i/15
            a=(t-.5)*2.86;v=cos(a);u=sin(a)
            side=-1 if t<.678 else 1
            flick=.063*sin(i*4.173+seed)
            top=9.704+.07*cos(i*1.94)
            low=9.377+.082*math.sin(14*t)+flick
            path=[(.597*u-.141*side,top,.502*v,.027),
                  (.696*u-.116*side,top-.012,.664*v,.044),
                  (.726*u,top-.111,.738*v,.049),(.704*u+.075*side,low+.069,.731*v,.04),
                  (.664*u+.086*side,low,.673*v,.028),(.603*u+.061*side,low-.081,.609*v,.009)]
            lock(s,path,(u,0,v),tint(hair,1.037+.212*sin(3.14*t*3)),.619)
    if key=='archaeologist':
        for i in range(13):
            u=(i-6)*.063
            tips=[(u,8.99,-.497,.154),(u*1.187,8.549,-.646,.163),
                  (u*.828-.042,8.123,-.798,.152),(u+.111,7.892,-.879,.112),
                  (u*1.006+.142,7.706,-.979,.044)]
            lock(s,tips,(0,.632,-1),tint('62391e',.972+.293*sin(i*5.11)),.911)
    elif female:
        for i in range(6):
            q=(i-2.5)*.128
            lock(s,[(q,9.17,-.572,.093),(q*1.11,8.858,-.6,.134),(q*.737,8.412,-.778,.131),
                    (q*.96-.101,7.876,-.713,.087),(q*.796-.181,7.695,-.834,.024)],(0,0,-1),tint(hair,.911+.077*i))

    if key in ('slinger','warakaq'):trail_cut(s,scalp,hair,key,seed)

def beard(s,hair,face,seed,length,elder,profile):
    """Carry hair from the sideburns around the chin in one continuous surface."""
    n=24 if s.low else 88 if elder else 64
    rows=8 if s.low else 37 if elder else 21
    pointed=s.key in ('visitor_writer','qin_crossbow','wuju_guard','hatamoto_samurai')
    clipped=s.key in ('visitor_general','visitor_merchant','visitor_musician','visitor_engineer','herbalist','rifleman','envoy','musket','crossbow','specops','militaryengineer','pikeman')
    def curl(t,v):
        return .032*sin(21*t+5*v+seed)+.019*cos(9*t-6*v)-.031*sin(pi*v)*sin(8*t)
    def tip(t):
        if pointed:return 8.134+.377*t*t-length*(1-abs(t)**.923)*(.978+.076*cos(13*t))
        if clipped:return 8.109+.336*t*t-length*(1-.842*t*t)+.009*cos(19*t)
        return 8.126+.304*t*t-length*(1-.746*t*t)*(.933+.048*sin(11*t)+.041*sin(17*t+seed))
    def at(u,v,raise_by=0):
        a=(u-.5)*2.718
        a+=(.041 if elder else .029)*sin(3.31*a+5.463*v+seed)*sin(pi*v)
        t=sin(a)
        unit=cos(a)
        front=unit**.81
        origin=8.382+.352*t*t-.077*math.exp(-((abs(t)-.468)/.212)**2)
        if pointed:origin-=.067*abs(t)
        if clipped:origin+=.034*t*t-.041
        origin+=.011*sin(39*a+seed)+.006*cos(99*a+2*seed)-.017*cos(seed*.437)*t
        bottom=tip(t)-(.026 if elder else .009)*cos(29*a)*front
        y=origin+(bottom-origin)*v
        y+=(.016 if elder else .007)*sin(21*a+seed)*v**6
        taper=(.114 if length<.4 else .178 if not elder else .109)
        width=.498+.066*t*t-taper*v**1.48
        if pointed:width*=1-.386*v**1.315
        if clipped:width*=1-.206*v*v
        x=t*width
        lift=.017*cos(23*a+3.819*v+seed)+.011*sin(39*a-1.481*v)
        if elder:lift+=curl(t,v)*sin(pi*v)
        lift*=.287+.713*max(0,sin(pi*v))**.613
        z=.081+front*.508+(.111 if elder else .061)*v+.053*sin(pi*v)*front
        if elder:
            # Keep the mass below the jaw broad, with a wavy tapered edge.
            fullness=max(0,sin(pi*v))**.76
            x+=.057*cos(v*5+seed)*v+.131*t*fullness
            z+=(.357*v+.127*v**1.246+.098*fullness)*front+.029*sin(3*v+seed)
            z+=.056*sin(6.127*v+3.116*t+seed)*v
            y+=.073*cos(9.352*t+seed)*v*v+.089*t*v*sin(seed)
            if s.key=='guru':
                x+=.096*t*fullness
                y+=.101*t*t*v+.038*cos(12*t)*v
            elif s.key=='apostle':
                x+=.064*t*fullness-.046*v*v
                z-=.069*v**2*front
        z-=.062*v**4
        # Fade from the actual curved cheek to hanging strands at the chin.
        # The temple stays inside the cheek width to avoid a hooked profile.
        contact=min(1,max(0,(y-8.205)/.187))*min(1,2.88*abs(t)+.397)
        if contact>0:
            px=profile(y)[0]*t
            x+=(px-x)*contact
            z+=(face(px,y)+.019*unit-z)*contact
        if y>8.146 and abs(x)<profile(y)[0]*.995:
            z=max(z,face(x,y)+.013*unit)
        # At the cheek line the beard grows out of the skin. Soften the
        # abrupt border that a second, offset jaw mesh would leave there.
        runin=min(1,v*7.421)
        depth=lift+raise_by-.018*(1-runin)*contact
        x+=(depth+.014*contact)*t
        z+=(depth+.008*contact)*unit
        return x,y,z
    for j in range(rows+1):
        v=j/rows
        for i in range(n+1):
            u=i/n
            w=u*83.317+v*3.16+seed
            shine=.827+.099*cos(w)+.138*sin(w*1.667)+.081*cos(w*3.191+.682)
            shine*=.696+.231*sin(pi*v)+.154*v
            if elder:shine*=1.148-.097*abs(2*u-1)
            if clipped:shine*=1.132+.427*(1-v)**3
            s.sheet.add(len(s.xyz))
            s.point(at(u,v),hair,shine)
            s.surface[-1]=119
            s.edge[len(s.xyz)-1]=round(255*u)
            if i*j:
                t=len(s.xyz)-1
                s.faces.append((t-n-2,t-1,t,t-n-1))
    # A bevel rolls the beard under the jaw. Keep the tips irregular.
    for j in range(1,5):
        for i in range(n+1):
            x,y,z=at(i/n,1)
            a=pi*j/8
            s.point((x*(.867+.133*cos(a)),y+.096*(1-cos(a)),
                     z-(.277 if elder else .212)*sin(a)),hair,.724-.071*j)
            s.surface[-1]=119
            if i:
                t=len(s.xyz)-1
                s.faces.append((t-n-2,t-1,t,t-n-1))
    for f in (-1,1):
        n=4 if s.low else 12
        for i in range(n):
            t=i/(n-1)
            points=[]
            for j in range(9):
                a=j/8
                y=9.172-.764*a-.143*t+.036*cos(i*4.564+seed*.331)
                w=profile(y)[0]
                q=1.424-.133*a-.231*t+.023*sin(7.6*a+seed+i*1.477)
                x=f*w*sin(q)
                radius=(.052 if s.low else .025)*(.811+.146*sin(7*t+seed))*(.416+.717*sin(pi*a)**.683)
                x0=x+f*(.009+.009*sin(pi*a)-.024*(1-a)**3)
                points.append((x0,y,face(x,y)+.002+.006*sin(i),radius))
            lock(s,points,(f,.04,.167),tint(hair,1.032+.272*cos(4.97*i)),.727)
    if not s.low:
        count=67 if elder else 47
        for i in range(count):
            u=(i+.473)/count
            if abs(u-.5)<.158 and not elder:continue
            a=(u-.5)*2.722
            t=u*9.812+seed
            points=[]
            for j in range(7):
                v=j/6
                p=V(at(u+.006*sin(3.7*v+t),.184*v,.005))
                p.y+=(.022+.019*cos(4*t))*(1-v)**1.618
                p+=V((sin(a),0,cos(a)))*(.015*sin(pi*v)-.008*(1-v))
                points.append((*p,.0029+.005*sin(pi*v)))
            start=len(s.xyz)
            s.contour(points,tint(hair,1.067+.352*sin(4.327*i)),5)
            s.surface[start:]=[119]*(len(s.xyz)-start)
    if s.low:return
    count=54 if elder else 38
    for i in range(count):
        u=(i+.541)/count
        v0=.024+.083*sin(2.34*i)**2
        end=1.007+.027*cos(3.742*i) if elder else .873+.128*sin(i*5.244)
        points=[]
        for j in range(11):
            v=v0+(end-v0)*j*.1
            atU=u+.004*sin(v*7+seed+i)+.006*cos(2*v+i*2.91)*v
            w=(.023 if elder else .017)*(.314+.778*sin(pi*j/10)**.699)
            p=V(at(atU,v,.006+.009*sin(3*v+i)))
            p.x+=.022*sin(11*v+3*i)*v*(1.42 if elder else .664)
            p.y-=(.051 if elder else .018)*sin(9.171*u+seed+2.67*i)*v**4
            points.append((*p,w))
        q=(u-.5)*2.89
        lock(s,points,(sin(q),-.026,cos(q)),tint(hair,.956+.118*sin(4*i)),.661)

def facial_hair(s,hat,hair,female,face,seed,bearded,profile):
    key=s.key
    if female:return
    veteran=key in ('guru','great_person','apostle')
    long={
        'guru':1.309,'great_person':1.056,'apostle':1.031,'visitor_scientist':.294,
        'visitor_general':.054,'visitor_writer':.324,'visitor_scientist_renaissance':.128,
        'visitor_engineer':.122,'visitor_merchant':.092,'visitor_musician':.067,
        'surgeon':.252,'naturalist':.218,'persian_immortal':.406,'mamluk_knight':.429,
        'inquisitor':.388,'slinger':.192,'herbalist':.162,'envoy':.042,
        'specops':.099,'machinegun':.136,'crossbow':.092,'musket':.083,'archer':.274,'skirmisher':.283,
        'pikeman':.104,'manatarms':.095,'ranger':.159,'keshig':.303,'mandekalu_cavalry':.354,
        'cavalry':.171,'courser':.19,'militaryengineer':.143,'rifleman':.104,'han_cavalry':.136,'xuanjia_knight':.382
    }.get(key,.216)
    mustache=bearded or key in ('custodianC','custodianD','foreman','crewchief','observer','porter','rockband','visitor_writer','envoy','cavalry','janissary','qin_crossbow','wuju_guard','hatamoto_samurai','pikeandshot','hetairoi')
    if not mustache:return
    if key=='infantry':return
    if key=='rockband':
        for f in (-1,1):
            for i in range(3 if s.low else 7):
                u=i*.029
                tuft=[(f*u,8.347+.033*cos(i),face(u,8.347)-.006,.033),
                      (f*(u+.013),8.237,.659-.057*i/7,.048),
                      (f*(u*.842),8.118+.033*sin(i*3.91),.623-.039*i/7,.039),
                      (f*(u*.64),8.013+.119*u/.21,.531-.095*i/7,.006)]
                lock(s,tuft,(f*.3,-.2,1),tint(hair,.815+.084*i))
    if key=='visitor_writer':
        # The scholar wears a narrow divided beard below the lip.
        n=9 if s.low else 27
        for j in range(n):
            u=2*j/(n-1)-1
            x=.185*u
            y=8.348-.043*abs(u)+.021*math.sin(39*u)
            width=.057 if s.low else .021+.012*cos(u*11)
            tuft=[(x,y,face(x,y)-.009,width*.521),
                  (x*1.128,y-.061,face(x*1.12,y-.061)+.014,width*1.243),
                  (x*1.101,8.171,.663-.137*u*u,width*1.473),
                  (x*.93,8.056,.715-.09*u*u,width*1.198),
                  (x*.681,7.889+.048*abs(u),.741-.047*u*u,width),
                  (x*.563+.019*sin(51*u),7.737+.172*abs(u)+.034*sin(3.761*j),.719,.002)]
            lock(s,tuft,(u*.512,-.183,1),tint(hair,.923+.211*cos(j*7)))
        for f in [-1,1]:
            for i in range(4):
                path=[]
                for j in range(7):
                    u=j/6
                    y=9.231-.678*u+.023*cos(i*2.983)
                    x=f*profile(y)[0]*sin(1.218+.053*i-.088*u)
                    path.append((x+f*.007,y,face(x,y)+.009,.038*(1-.867*u*u)))
                lock(s,path,(f,0,.187),tint(hair,.937+.074*i),.867)
    if bearded:beard(s,hair,face,seed,long,veteran,profile)
    for f in (-1,1):
        for i in range(2 if s.low else 7):
            d=(i-(.5 if s.low else 3))*(.022 if s.low else .009)
            curl=.146 if key in ('musket','janissary','envoy','cossack','visitor_merchant') else .034 if key=='visitor_writer' else -.021 if bearded else -.008
            path=[(.013*f,8.557+d,.657,.031),(.102*f,8.539+d,.689,.043),
                  (.182*f,8.511+d,.647,.039),(.238*f,8.487+d,.621,.033),
                  (.317*f,8.458+d+curl*.629,.549,.023),(.364*f,8.444+curl+d,.513,.005)]
            if key=='visitor_writer':
                path=[(x*.948,y+.011-.03*abs(x),z+.004,w*.518) for x,y,z,w in path]
            if key=='rockband':
                path=[(x*.918,y+.021-.058*abs(x),z+.024,w*.898) for x,y,z,w in path[:5]]
            if veteran:
                path=[(x*1.026,y-.006-.046*abs(x),z+.009,w*1.108) for x,y,z,w in path]
            if key in ('visitor_general','visitor_musician'):
                path=[(x,y,z,w*.693) for x,y,z,w in path[:5]]
            if key=='envoy':path=[(x,y,z-.023,w*.562) for x,y,z,w in path[:4]]+[(.283*f,8.432,.556,.009)]
            style=.794 if key in ('herbalist','cavalry','slinger','visitor_merchant') else .948 if veteran else .858
            strands=[]
            for j,(x,y,z,w) in enumerate(path):
                t=j/(len(path)-1)
                x+=.017*f*cos(i*4.219+seed)*t
                y+=t*(.012*sin(3.18*j+i+seed)+f*.009*math.cos(seed))
                # Let the moustache roll along the lip, ending above the
                # beard rather than extending two pointed corners past it.
                if bearded and not veteran:
                    x*=1-.126*t*t
                    y+=.019*t-.015*sin(pi*t)
                    w*=.861
                z=max(z+.004*i,face(x,y)+.014+.003*i)
                strands.append((x,y,z,w*style*(1-.037*i)))
            lock(s,strands,(.37*f,.081,1),tint(hair,.779+.06*i),.708)

def nape(s,skin):
    """Blend the throat into the sternum and wrap the nape under the skull."""
    wide=s.key in ('roman_legion','praetorian_guard','warriormonk','zulu_impi')
    thin=s.key in ('reporter','archaeologist','visitor_artist')
    def muscle(x,y,z,a,j):
        q=abs(cos(a))
        t=max(0,min(1,(y-7.628)/.834))
        band=(.068 if thin else .131)*math.exp(-((q-.356-.606*t)/.137)**2)*sin(pi*t)
        ridge=(.017 if thin else .034)*math.exp(-((y-7.986)/.069)**2)*max(0,sin(a))**18
        factor=1+band*max(0,.693+.817*sin(a))
        factor+=.122*math.exp(-((q-.71)/.259)**2)*max(0,-sin(a))*(1-t)
        y+=.107*(1-t)*max(0,-sin(a))-.055*max(0,sin(a))*(1-t)
        depth=1.054 if wide else .896 if thin else 1
        return x*factor*depth,y,z*factor*depth+ridge
    levels=[(7.457,.877,.448,-.099),(7.625,.716,.441,-.088),
            (7.715,.597,.437,-.059),(7.806,.518,.411,-.047),
            (7.896,.455,.396,-.047),(7.964,.405,.374,-.058),(8.061,.386,.375,-.068),
            (8.168,.389,.393,-.087),(8.302,.391,.385,-.091),
            (8.421,.391,.397,-.077),(8.576,.413,.396,-.063),(8.737,.39,.389,-.052)]
    if s.key=='apostle':
        # Keep the buried section of the nape inside the high robe collar.
        levels[:3]=[(7.497,.569,.369,-.064),(7.625,.561,.381,-.051),(7.715,.531,.398,-.052)]
    base=len(s.xyz)
    s.loft(levels,skin,46,warp=muscle,blend=lambda j:max(0,min(1,(8.511-levels[j][0])/.812)))

    for i in range(base,len(s.xyz)):
        x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
        f=.864-.209*math.exp(-((y-8.191)/.293)**2)*max(0,z+.332)
        f+=.162*math.exp(-((abs(x)-.199-(y-7.851)*.383)/.103)**2)
        s.colors[i]=tuple(round(v*f) for v in s.colors[i])
        s.surface[i]=38

# Jaw width, cheek projection, nose bridge, tip, tip height, eye slant,
# mouth half width and lift at the corner. The relief and its painted
# landmarks use the same measurements at both levels of detail.
LIKENESS={
    'flagofficer':(1.004,.064,.128,.148,-.018,.011,.252,-.007),
    'archaeologist':(.811,.032,.072,.107,.031,.011,.206,.014),
    'herbalist':(.957,.047,.108,.124,.006,.004,.211,.008),
    'surgeon':(.899,.068,.142,.145,-.019,-.007,.214,-.008),
    'fieldmedic':(.952,.052,.107,.116,.008,.003,.194,-.004),
    'envoy':(.904,.054,.105,.142,-.014,-.002,.22,.016),
    'archer':(.927,.067,.108,.113,-.009,.007,.203,-.006),
    'crossbow':(1.026,.047,.132,.156,-.019,.001,.225,-.009),
    'musket':(1.021,.042,.131,.167,.001,-.004,.239,.011),
    'rifleman':(.943,.068,.122,.137,-.014,.003,.199,-.004),
    'slinger':(.922,.048,.117,.129,-.011,.008,.212,.007),
    'pikeman':(1.009,.049,.131,.161,-.015,-.003,.244,-.011),
    'manatarms':(1.058,.059,.107,.132,.008,-.006,.222,-.004),
    'infantry':(.898,.062,.099,.105,.017,.006,.212,.003),
    'apostle':(.977,.068,.133,.138,-.023,-.009,.227,.004),
    'inquisitor':(.943,.074,.135,.153,-.018,-.003,.206,-.014),
    'skirmisher':(.947,.061,.086,.134,-.01,.008,.191,-.007),
    'ranger':(1.031,.051,.115,.122,.007,-.004,.219,-.009),
    'pikeandshot':(.992,.056,.132,.146,-.008,.001,.223,-.008),
    'militaryengineer':(1.068,.046,.113,.151,-.006,.003,.237,-.002),
    'naturalist':(.896,.055,.107,.123,.003,.005,.202,.006),
    'rockband':(.922,.066,.113,.13,-.006,-.006,.228,.012),
    'guru':(.928,.053,.111,.135,-.017,-.002,.229,.008),
    'warriormonk':(.995,.058,.069,.092,.006,.009,.217,-.002),
    'reporter':(.809,.057,.107,.114,.01,.006,.215,-.003),
    'journalist':(.944,.048,.087,.117,.01,.007,.215,.007),
    'qin_crossbow':(.927,.062,.091,.127,-.006,.011,.198,-.003),
    'wuju_guard':(1.029,.052,.076,.107,.008,.009,.225,-.006),
    'hatamoto_samurai':(.926,.069,.091,.102,-.003,.011,.222,-.008),
    'roman_legion':(1.049,.063,.138,.149,-.009,.001,.231,-.007),
    'praetorian_guard':(.969,.077,.107,.122,.003,.009,.213,-.01),
    'persian_immortal':(.943,.058,.115,.145,-.018,.005,.212,-.005),
    'janissary':(1.031,.059,.135,.152,-.008,-.003,.24,.005),
    'zulu_impi':(1.006,.074,.063,.091,.015,.004,.253,-.007),
    'warakaq':(.931,.067,.105,.136,-.009,.007,.219,.005),
    'great_person':(1.007,.056,.123,.142,-.016,-.008,.234,.006),
    'visitor_artist':(.872,.057,.086,.112,.012,.011,.215,.024),
    'visitor_writer':(.899,.065,.108,.11,.002,.004,.219,-.003),
    'visitor_general':(1.064,.066,.131,.151,-.018,.002,.239,-.007),
    'visitor_engineer':(1.027,.054,.123,.153,-.007,-.002,.236,.003),
    'visitor_musician':(.968,.049,.093,.12,.009,.003,.226,.012),
    'visitor_merchant':(.964,.044,.112,.143,-.011,.004,.212,.013),
    'visitor_scientist':(.923,.066,.117,.113,.003,-.005,.201,-.006),
    'visitor_scientist_modern':(.906,.057,.116,.124,-.009,.004,.213,.002),
    'visitor_scientist_renaissance':(.958,.061,.123,.144,-.01,-.005,.231,-.004),
}

# Inner brow lift, tail lift, eye aperture, lower lid rise, lip corner lift
# and sideways glance. Distances are in the unscaled portrait frame.
EXPRESSION={
    'apostle':(.039,-.008,.947,.132,.011,-.007),
    'guru':(.018,-.038,.802,.187,-.007,.003),
    'great_person':(.033,-.021,.907,.108,.009,-.003),
    'inquisitor':(-.009,.021,.846,.117,-.008,.009),
    'warriormonk':(-.008,.019,.807,.119,-.014,.006),
    'rockband':(.024,.013,.891,.114,.006,-.009),
    'reporter':(.016,.029,1.041,.125,.019,.013),
    'journalist':(-.003,.022,.924,.06,.009,-.01),
    'visitor_artist':(.013,.032,1.067,.116,.018,.012),
    'visitor_scientist':(.028,.009,1.034,.077,.009,.008),
    'visitor_scientist_modern':(.022,.013,.943,.087,-.009,-.009),
    'visitor_scientist_renaissance':(.001,.024,.938,.094,.013,.007),
    'visitor_general':(-.006,.018,.879,.123,-.008,.001),
    'visitor_writer':(.004,.015,.873,.143,.009,-.012),
    'visitor_merchant':(.027,.009,.912,.129,.024,.011),
    'visitor_engineer':(-.004,.03,.913,.076,.003,.01),
    'visitor_musician':(.017,.024,.916,.153,.022,-.007),
    'herbalist':(.017,-.012,.954,.102,.016,-.007),
    'surgeon':(.019,-.013,.921,.071,-.006,.006),
    'fieldmedic':(-.003,.017,.941,.108,-.011,-.002),
    'archaeologist':(.009,.019,1.051,.096,.006,.01),
    'envoy':(.019,.024,1.017,.08,.008,.006),
    'naturalist':(.011,.022,.934,.156,.012,-.007),
    'slinger':(.003,.007,1.057,.061,-.009,.006),
    'warakaq':(-.005,.016,.902,.073,.006,-.004),
    'zulu_impi':(-.003,.014,.976,.1,-.017,.003),
}

def carve(s,hat,skin,hair):
    from roster import cards,visitors
    walking=cards.get(s.key,{}).get('family')=='foot' or s.key in visitors or s.key in ('reporter','assistant')
    hair={'apostle':'a39a8b','guru':'d2c9bd','great_person':'b7aba0',
          'rockband':'43271c','visitor_artist':'793d20','visitor_musician':'4c3224',
          'fieldmedic':'432f21','visitor_scientist_modern':'443d38'}.get(s.key,hair)
    l,o,r=s.loft,s.orb,s.rod
    female=s.key in ('archaeologist','reporter','nurse','patron','visitor_artist')
    veteran=s.key in ('inquisitor','apostle','guru','great_person','surgeon')
    wide=s.key in ('warriormonk','militaryengineer','roman_legion','zulu_impi','pikeman','janissary')
    angular=s.key in ('archer','slinger','skirmisher','archaeologist','fieldmedic','envoy')
    shadow=tint(skin,.65);lip=tint('ac5046' if s.key in ('archaeologist','reporter') else 'b15c58' if female else 'a96656',.66 if s.key=='zulu_impi' else .858 if skin in ('ac6347','ba744c','79452f') else 1)
    # Recess the orbital bowl into the skull. Lips and eyelid margins follow
    # this same surface, including on narrow and broad cheekbones.
    seed=sum((i+3)*ord(v) for i,v in enumerate(s.key))
    jaw=(.864 if female else 1.023 if wide else .938 if angular else .973)+.042*sin(seed)
    aquiline=s.key in ('roman_legion','praetorian_guard','pikeman','inquisitor','visitor_general')
    spacing=.244+.014*sin(seed*3)
    brow=.019 if female else .056 if wide else .043+.014*cos(seed)
    stern=wide or aquiline or s.key in ('qin_crossbow','wuju_guard','hatamoto_samurai','han_cavalry','xuanjia_knight','archer','crossbow','musket','knight','visitor_general','cavalry','slinger','manatarms')
    shape=(jaw,.038 if female else .056+.009*cos(seed),.114 if aquiline else .097+.012*sin(seed),
           .109 if female else .129+.021*cos(seed),.012*sin(seed*2),.004+.006*cos(seed),
           (.204 if female else .223)+.013*sin(seed),-.005 if stern else .004)
    jaw,cheek,bridge,nose,tip,cant,mouth_span,smile=LIKENESS.get(s.key,shape)
    lip_shape=1.238 if s.key=='zulu_impi' else 1.19 if female else .86 if veteran else .933+.158*sin(seed)
    soft=s.key in ('visitor_scientist','envoy','herbalist','visitor_artist','archaeologist','reporter')
    lean=s.key in ('surgeon','great_person','inquisitor','guru','apostle','visitor_engineer','musket','rockband','visitor_writer')
    hooded_eye=s.key in ('visitor_writer','visitor_general','wuju_guard','qin_crossbow','xuanjia_knight','warriormonk','han_cavalry')
    rugged=wide or s.key in ('infantry','specops','musket','fieldmedic','scythed_chariot','cossack','manatarms')
    brow*=1.191 if rugged else .962 if female else 1.086
    spacing+=.006 if wide else -.009 if lean else .004
    tip+=.011 if soft else -.013 if lean else 0
    smile+=.012 if soft else -.002 if stern else .001 if rugged else .006
    # The broken symmetry of the mouth, brows and cheeks survives a mirror.
    slant=.006*sin(seed*.71)+.0035*cos(seed*2.832)
    zygoma=1.078 if wide else 1.047 if rugged else .922 if lean else .986
    hollow=.026 if lean else .014 if rugged else .007 if female else .011
    inner,tail,aperture,squint,corner_lift,glance=EXPRESSION.get(s.key,
        (-.004,.012,.938,.074,-.006,0) if walking and stern else (0,0,1,0,0,0))
    if walking:
        # Keep the orbital rim and jaw distinct from the cheek at map zoom.
        # The mouth, nose and eyelids all sample this same surface.
        jaw*=.977 if female else 1.047 if rugged else .992 if lean else 1.018
        zygoma*=1.006 if female else 1.023
        hollow+=.003 if soft or female else .013 if lean else .008
        brow*=1.063 if stern or rugged else .944
        cheek+=.007 if soft else .012
        mouth_span*=1.045 if female or soft else 1.015
        smile+=corner_lift+(.004 if soft or female else -.003 if stern else .002)
        slant+=.007 if s.key in ('rockband','envoy','visitor_merchant','visitor_artist') else 0
    # Broad portrait planes survive the turntable light better than deep
    # creases. Keep distinct silhouettes under the hats and at the chin.
    jaw=jaw*.951 if female else 1+(jaw-1)*.78
    cant*=.68
    slant*=.58
    brow*=.77
    inner*=.69
    tail*=.66
    squint*=.82
    mouth_span*=1.063 if female or rugged else 1.012
    smile=min(.041,max(-.013,.84*smile))
    nasal=8.677+tip
    eyeY=8.918+.008*cos(seed*5)
    scale=.916 if female else 1.232 if s.key=='zulu_impi' else 1.08 if s.key in ('warriormonk','wuju_guard') else .991+.065*sin(seed)
    key=s.key
    bearded=hat in ('turban','tiara','fur','hood','cavalier','brim') or key in (
      'surgeon','herbalist','slinger','envoy','militaryengineer','crossbow','rifleman','specops','machinegun','manatarms','pikeman','apostle','great_person','cossack','keshig','scythed_chariot','heavychariot','caravan_guard','cavalry','courser','maurya_war_elephant','dharma_elephant','han_cavalry','xuanjia_knight','archer','visitor_general','visitor_scientist','visitor_scientist_renaissance','visitor_writer')
    bearded=bearded and not female and key not in ('infantry','visitor_writer')
    stubble=s.key in ('militaryengineer','roman_legion','manatarms','praetorian_guard','infantry','slinger','rifleman','fieldmedic','specops','modernat','atcrew','machinegun')
    rings=[(8.074,.127,.204,.249),(8.103,.217*jaw,.323,.223),(8.157,.326*jaw,.417,.164),
           (8.22,.409*jaw,.468,.136),(8.312,.469*jaw,.505,.099),(8.411,.503*(.06+.94*jaw),.531,.083),
           (8.54,.529*(.522+.478*jaw),.55,.061),(8.662,.551*(.776+.224*jaw),.567,.039),
           (8.767,.581*(.907+.093*jaw),.583,.021),
           (8.849,.585,.584,.009),(8.934,.579,.582,-.004),(9.034,.591,.608,-.002),
           (9.163,.611,.636,-.025),(9.31,.621,.658,-.069),(9.468,.587,.618,-.078),
           (9.605,.515,.554,-.093),(9.715,.37,.411,-.093),(9.776,.226,.277,-.081),
           (9.811,.087,.124,-.071),(9.82,.039,.061,-.066)]

    for i,(h,w,d,c0) in enumerate(rings):
        cheekbone=math.exp(-((h-8.709)/.184)**2)
        width=w*(1+cheekbone*(zygoma-1))
        if h>9.168:width*=1+.027*cos(seed)*min(1,(h-9.168)*2.137)
        if female:
            c0-=.049*math.exp(-((h-8.193)/.185)**2)
            width*=1-.033*math.exp(-((h-8.247)/.182)**2)
        rings[i]=(h,width,d,c0)

    # Interpolate the jaw and cranial sections continuously. Linear segments
    # create visible transverse breaks, especially on uncovered temples.
    @functools.lru_cache(maxsize=512)
    def between(y):
        for i,(a,b) in enumerate(zip(rings,rings[1:])):
            if y>b[0]:continue
            c=rings[max(0,i-1)]
            d=rings[min(len(rings)-1,i+2)]
            h=b[0]-a[0];t=max(0,(y-a[0])/h)
            fields=[]
            for u,v,w,z in zip(c[1:],a[1:],b[1:],d[1:]):
                slopeA=(w-u)*h/(b[0]-c[0]);slopeB=(z-v)*h/(d[0]-a[0])
                fields.append(v+(w-v)*t*t*(3-2*t)+t*(1-t)*((1-t)*slopeA-t*slopeB))
            return fields
        return rings[-1][1:]

    def gaussian(x,y,w,d):
        return math.exp(-((x/w)**2+(y/d)**2))
    def relief(x,y):
        u=abs(x)
        def g(a,h,w,d):return gaussian(u-a,y-h,w,d)
        fold=.168-.473*(y-8.586)
        corner=.449-.214*min(0,y-8.821)
        # Orbital rim, inner tear trough, malar fat pads, temple and masseter.
        socket=g(spacing,eyeY+.018,.181,.11)
        orbit=(.018 if female else .025)*g(spacing-.008,eyeY-.074,.154,.044)
        orbit-=(.014 if veteran else .006)*g(spacing-.062,eyeY-.105,.135,.033)
        cheek_plane=(cheek+.014)*g(.329,8.724+u*.099,.231,.194)
        cheek_plane+=(.009 if female else .019)*g(.476,8.757,.087,.076)
        cheek_plane-=hollow*g(corner,8.552,.143,.151)
        cheek_plane+=(.023 if female else .057 if wide else .038)*g(.442,8.394,.142,.156)
        cheek_plane-=.028*g(.492,8.971,.129,.113)
        cheek_plane+=.006*math.sin(seed)*x*g(.391,8.636,.182,.312)
        supraorbital=brow*g(.203,9.001+.112*u,.199,.073)
        supraorbital+=.016*g(.067,9.046,.094,.117)
        if stern or rugged:
            supraorbital-=.011*g(.048,9.1,.019,.068)
            supraorbital+=.009*g(.078,9.108,.017,.073)
        # The nose bridge tapers into the glabella. The wings transition
        # through a shallow crease to the two planes beside the upper lip.
        offset=x+.013*sin(seed+2)*g(.0,nasal+.03,.14,.144)
        bridge_line=bridge*gaussian(offset,y-8.863,.098*scale,.231)
        bridge_line+=.035*gaussian(offset,y-8.754,.071*scale,.137)
        bridge_line+=nose*gaussian(offset,y-nasal,.098*scale,.087)
        bridge_line+=(.071 if female else .091)*g(.097*scale,nasal-.029,.055*scale,.047)
        bridge_line-=(.013 if female else .019)*g(.16*scale,nasal-.024,.026,.041)
        bridge_line+=.043*g(.002,nasal-.065,.037,.041)
        bridge_line-=.038*g(.071*scale,nasal-.058,.032,.023)
        philtrum=.034*g(.039,8.561,.129,.096)+.014*g(.042,8.556,.026,.052)
        philtrum-=.013*g(.0,8.558,.021,.056)
        jaw_plane=(.022 if female else .041 if wide else .033)*g(.052,8.236,.196,.097)
        jaw_plane-=(.013 if female else .027)*g(.022,8.348,.135,.044)
        jaw_plane-=(.017 if rugged else .004)*g(.0,8.233,.061,.048)
        mouth=.048*g(.061,8.446,.161,.094)
        mouth-=.019*g(mouth_span,8.452+smile,.042,.069)
        mouth-=(.012 if veteran else .003 if female else .007)*g(fold,8.523,.042,.139)
        mouth+=.011*g(fold+.043,8.548,.053,.139)
        if walking:
            orbit+=(.012+.069*squint)*g(spacing+.03,eyeY-.089,.146,.039)
            orbit-=(.004+.034*squint)*g(spacing+.04,eyeY-.124,.154,.019)
            if veteran:
                orbit-=.013*g(spacing+.042,eyeY-.158,.141,.031)
                supraorbital+=.013*g(.079,9.126,.026,.099)-.012*g(.043,9.084,.022,.117)
            cheek_plane+=.017*g(.375,8.714+.145*u,.127,.082)
            cheek_plane-=.009*g(.322,8.617,.13,.065)
            cheek_plane+=max(0,smile)*.63*g(.301,8.614+smile,.117,.096)
            jaw_plane+=(.009 if female else .026)*g(.122,8.218,.19,.096)
            jaw_plane-=.011*g(.249,8.366,.08,.098)
            # Nasolabial folds sweep outwards from the alar crease.
            mouth-=(.016 if veteran else .004 if female else .008)*g(fold+.018,8.556,.027,.121)
            bridge_line+=.006*g(.026,nasal+.024,.051,.068)
        return (.66*cheek_plane+.53*orbit+supraorbital+.86*bridge_line+
                .78*philtrum+.73*jaw_plane+.71*mouth-(.049 if female else .061)*socket)

    def ridge(x,y,co,d):
        # Flatten the front of the maxilla and the outer corners of the eyes.
        # Flattening ends before the ear to preserve the profile.
        spread=.182+.059*math.exp(-((y-8.939)/.21)**2)
        rel=relief(x,y)
        roundness=.041*math.exp(-((y-8.59)/.258)**2) if female else .014
        return co*(rel+(spread*d+roundness)*(1-co*co))
    def face(x,y):
        w,d,z=between(y)
        co=sqrt(max(0,1-(x/w)**2))
        return z+d*co+ridge(x,y,co,d)
    def planes(x,y,z,q,j):
        w,d,center=between(y)
        # Allocate narrow loops to the front, where the lips and nostrils are.
        q+=(.512 if s.low else .486)*cos(q)
        front=sin(q);x=w*cos(q);z=center+d*front
        lift=(1-max(0,front))**2*.145*math.exp(-((y-8.104)/.297)**2)
        lift+=max(0,-front)**1.5*.172*math.exp(-((y-8.304)/.426)**2)
        if front>0:
            z+=ridge(x,y,front,d)
            if not s.low:z-=.01*gaussian(x,y-8.45,.178,.045)
        else:
            # The occipital curve is a single arc above the nape.
            radius=sqrt(max(.259,1-((y+lift-9.153)/.68)**2))
            back=-.066-.729*radius
            blend=min(1,max(0,(y-8.108)/.293))*min(1,max(0,(9.831-y)/.102))
            z+=(back-center+d)*front*front*blend
        # Ease the cheek line into the side of the jaw.
        soften=(.032 if female else .016+.009*cos(seed))*math.exp(-((y-8.104)/.167)**2)
        return x,y+lift+soften,z
    first=len(s.xyz)
    levels=(sorted([row[0] for row in rings]+[8.352,8.454,nasal-.035,nasal,eyeY,eyeY+.052]) if s.low else
            [8.074,8.092,8.115,8.143,8.187,8.224,8.261,8.293,8.319,8.339,8.365]+
            [8.385+.011*i for i in range(64)]+
            [9.096,9.128,9.166,9.214,9.261,9.31,9.368,9.419,9.469,9.519,
             9.573,9.619,9.667,9.711,9.746,9.773,9.795,9.811,9.82])
    l([(y,*between(y)) for y in levels],skin,72 if s.low else 144,warp=planes)
    for index in range(first,len(s.xyz)):
        x,y,z=(V(vec(s.xyz[index]))-s.origin)/s.size
        s.surface[index]=38
        if key=='warriormonk':
            # The shaved scalp continues behind the ears and down the nape.
            scalp=max(0,min(1,(y-9.369+.451*abs(x)-.412*z)/.246))
            scalp=scalp*scalp*(3-2*scalp)
            s.colors[index]=tuple(round(v*(1-k*scalp)) for v,k in zip(s.colors[index],(.194,.103,.034)))
        if z<.034:continue
        def g(a,h,w,d):return gaussian(abs(x)-a,y-h,w,d)
        blush=g(.337,8.731,.142,.14)+.43*g(.035,8.691,.094,.131)
        socket=g(spacing,eyeY+.028,.177,.085)
        plane=g(.382,8.812,.147,.076)+.7*g(.131,9.182,.17,.194)
        glint=g(.011,8.821,.059,.177)
        flank=g(.119,8.775,.053,.112)
        under=g(.067,nasal-.068,.101,.031)
        crease=g(.176-.489*(y-8.587),8.531,.022,.099)
        chin=g(.034,8.351,.158,.031)
        hollow_mask=g(.424,8.56,.107,.156)
        f=max(0,min(1,(8.702-y+abs(x)**2*.88)*4.3)) if stubble else 0
        f*=(1-.53*g(.066,8.46,.174,.056))*(1-.52*g(.266,8.73,.205,.105))
        s.edge[index]=int(247*f)
        value=(1-.334*socket+.044*plane+.063*glint-.156*flank-.312*under-.117*chin
               -(.244 if veteran else .059 if female else .139)*crease-.186*f-(.028 if female else .093 if lean else .057)*hollow_mask)
        if veteran:
            for i in range(3):
                value-=.141*g(.184,9.106+.054*i-.028*sin(9*x+i*.47),.184,.011)
        # Warm cheeks, a cooler broken tone around the jaw, and a
        # slightly violet half-tone where the lower lid meets the cheek.
        patina=g(.291,8.776,.179,.053)
        bridge_high=g(.017,nasal+.008,.044,.038)
        forehead=g(.163,9.212,.253,.092)
        lip_shadow=g(.031,8.379,.146,.031)
        value*=1+.068*bridge_high+.052*forehead-.154*lip_shadow
        value*=1-.126*g(.427,8.895,.127,.092)-.093*g(.126,8.882,.05,.104)
        pigment=(1+.046*blush-.057*f-.057*patina,1-.081*blush-.028*f-.094*patina,
                 1-.066*blush+.055*f+.037*patina)
        variation=.022*sin(seed+43*x+3*cos(y*29))+.019*cos(x*63+y*34+seed)
        value*=1+.34*variation+.019*sin(seed+14*x+11*y)
        if walking:
            high=g(.332,8.761,.153,.076)+.516*g(.053,8.254,.159,.073)
            shade=g(.409,8.538,.123,.137)+.784*g(.443,9.087,.104,.143)
            value*=1+.093*high+.086*socket-.062*shade+.02*glint
            pigment=(pigment[0]*(1+.041*blush),pigment[1]*(1-.041*blush+.054*plane),
                     pigment[2]*(1+.091*shade+.044*plane))
            if key=='fieldmedic':
                # Close stubble hugs the jaw and fades before the cheek ridge.
                line=8.364+.376*(abs(x)/.551)**2+.019*sin(39*x+seed)
                grain=.83+.137*sin(87*x+5*sin(53*y))
                shade=min(1,max(0,(line-y+.061)/.112))+.438*g(.121,8.528,.119,.041)
                value*=1-.714*grain*shade
                pigment=(pigment[0]-.191*shade,pigment[1]-.021*shade,pigment[2]+.074*shade)
        s.colors[index]=tuple(int(max(0,min(65535,v*value*k))) for v,k in zip(s.colors[index],pigment))
        if bearded:
            side=min(1,abs(x)/.564)
            rim=8.398+.342*side**2-.076*math.exp(-((side-.298)/.246)**2)
            rim-=.012*cos(37*x+seed)+.009*sin(106*x)
            coverage=min(1,max(0,(rim-y)/.087+.5))*min(1,max(0,(z-.047)*11))
            coverage*=1-.948*g(0,8.442,.187,.068)
            root_tone=.855+.174*cos(122*x+13*y)
            shade=tuple(c*65535*root_tone for c in rgb(hair))
            s.colors[index]=tuple(round(c+(d-c)*coverage) for c,d in zip(s.colors[index],shade))
            s.edge[index]=max(s.edge.get(index,0),round(237*min(1,coverage*1.389)))

    if hat!='bald':
        # A root layer follows the actual cranium under parted locks. The
        # cropped hairline drops around the ears and meets the nape.
        for i in range(first,len(s.xyz)):
            x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
            threshold=9.363 if z>.273 else 9.082+.976*z if z>.004 else 9.062+min(.0,z*1.82)
            threshold=max(threshold,8.409)+.027*sin(x*21)+.012*cos(z*49)
            if s.key in COMBED:
                # The sculpted hairline emerges from the skin. A painted fringe
                # here would extend it down the forehead in square steps.
                threshold+=.345*max(0,min(1,(z+.147)*5.114))
            coverage=min(1,max(0,(y-threshold+.047)/.108))
            if not coverage:continue
            v=.582+.253*sin(87*x+61*z)**2
            s.colors[i]=tuple(round(base*(1-coverage)+c*65535*v*coverage)
                              for base,c in zip(s.colors[i],rgb(hair)))
            if coverage>.987:
                s.surface[i]=119
                s.edge[i]=round(120+102*cos(x*16+z*5))
    if not s.low:
        # Anchor cheek weights to the hinge under the ear. The upper lip
        # remains with the skull and the chin carries the lower lip.
        s.joint('jaw','head',(0,8.757,.019))
        s.use('head')
        jaw_index=s.bones['jaw'][2]
        head_index=s.bones['head'][2]
        def lower(i,value):
            w=round(255*min(1,max(0,value)))
            if w:
                s.joints[i]=(head_index,jaw_index,0,0)
                s.weights[i]=(255-w,w,0,0)
        for i in range(first,len(s.xyz)):
            x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
            if y>8.542:continue
            center=.489+.085*(1-min(1,abs(x)/.421))
            t=min(1,max(0,(8.509-y)/.111))
            lower(i,t*t*(3-2*t)*min(1,max(0,(z+.183)*2.741))*(center+.456*min(1,max(0,(8.49-y)*10))))
    for f,h in [(-1,'L'),(1,'R')]:
        if s.low:
            # At field scale short rods and small beads get culled. Follow
            # the shaped cheek with continuous arcs so all profiles keep eyes,
            # a brow, an ear and a lip line without adding facial bones.
            def seam(knots,hue,offset=.015):
                line=[]
                for t,(x,y,w) in enumerate(knots):
                    d=offset if t and t+1<len(knots) else -.014
                    line.append((f*x,y,face(f*x,y)+d,w))
                s.contour(line,hue,6)
            x=spacing
            y=eyeY+slant*f
            high=y+(.088 if stern else .109)
            seam([(.098,high-.025+inner,.016),(.182,high+.65*inner,.039),(.326,high+.034+.37*tail,.032),
                  (.407,high+.014+.81*tail,.023),(.476,high-.029+tail,.006)],tint(hair,.849))
            seam([(x-.146,y-.016,.012),(x-.073,y+.007,.043),
                  (x+.054,y+.012,.038),(x+.142,y+.017,.006)],'b19a84',.034)
            seam([(x-.136,y-.007,.006),(x-.082,y+.041,.021),
                  (x+.038,y+.056,.028),(x+.136,y+.022,.012)],'433127',.047)
            seam([(x-.064,y+.009,.034),(x-.006,y+.009,.046),(x+.055,y+.009,.031)],'33251c',.055)
            y0=8.452
            seam([(-.041,y0,.015),(.063,y0+.004,.023),(.781*mouth_span,y0+.003+.46*smile,.019),
                  (mouth_span,y0+smile,.007)],tint(lip,.626),.012)
            o((.592*f,8.766,-.012),(.079,.174,.117),tint(skin,.92),15)
            continue
        # A swept external ear, with the far edge folding back towards the skull.
        earStart=len(s.xyz)
        folds=[(8.562,.038,.049,.036,.559),(8.61,.062,.089,.033,.578),
               (8.666,.069,.101,.014,.582),(8.747,.066,.119,-.012,.586),
               (8.814,.073,.134,-.026,.595),(8.877,.07,.123,-.033,.598),
               (8.918,.054,.098,-.042,.598),(8.957,.034,.061,-.038,.596),
               (8.968,.017,.025,-.037,.589)]
        def ear(x,y,z,q,j):
            bowl=math.exp(-((y-8.761)/.115)**2-((z+.023)/.081)**2)
            return x-f*.042*bowl*max(0,f*cos(q)),y+.029*cos(q),z-.022*bowl
        s.loft([(y,w,d,z,x*f) for y,w,d,z,x in folds],tint(skin,.963),26,.003,ear)
        s.orb((f*.633,8.745,-.024),(.017,.081,.056),tint(skin,.677),14)
        outer=[(.597,8.578,.055,.011),(.634,8.626,.012,.019),(.655,8.672,-.046,.019),
               (.666,8.765,-.119,.024),(.667,8.823,-.138,.024),(.662,8.889,-.128,.026),
               (.65,8.932,-.084,.022),(.645,8.942,-.041,.016),(.638,8.929,.019,.022),
               (.632,8.904,.051,.019),(.626,8.877,.057,.016),(.63,8.842,.046,.009)]
        s.contour([(x*f,y,z,w) for x,y,z,w in outer],tint(skin,1.049),12)
        s.contour([(f*x,y,z,w) for x,y,z,w in [
            (.634,8.668,.022,.008),(.651,8.71,-.054,.017),(.662,8.765,-.069,.019),
            (.661,8.811,-.051,.017),(.654,8.852,-.016,.014),(.643,8.884,.022,.011)]],tint(skin,.993))
        s.orb((f*.635,8.729,.058),(.026,.05,.037),tint(skin,1.017),12)
        for i in range(earStart,len(s.xyz)):s.surface[i]=38

        def browPoint(t,d):
            x=f*(.109+.352*t)
            y=eyeY+(.084+.021*t if stern else .096+.013*t)+(.042 if female else .031)*sin(3.644*t-.169)+f*slant
            if rugged:y-=.006*(1-t)
            if veteran:y+=.018*t+.009*cos(11*t+seed)
            y+=inner*(1-t)**2+tail*t**1.35+f*slant*sin(pi*t)
            return (x,y,face(x,y)+.008,d)
        s.joint('brow'+h,'head',browPoint(.418,0)[:3])
        browDepth=.888 if female else 1.543 if stern else 1.197+.166*cos(seed)
        if walking:browDepth*=1.373 if veteran else 1.124 if rugged else .921 if female else 1.045
        s.contour([browPoint(i/12,(.004+.019*sin(pi*(i/13+.071)))*browDepth) for i in range(13)],tint(hair,.787 if veteran else 1.078))
        for i in range(9):
            t=.106*i
            x,y,z,_=browPoint(t,0)
            dy=.028-.041*t
            s.contour([(x,y-.012,z+.018,.003),(x+.029*f,y+dy*.54,z+.019,.006),
                       (x+.068*f,y+dy,face(x+.068*f,y+dy)+.006,.001)],tint(hair,1.07+.343*sin(i*1.307)**2),5)
        s.use('head')
        def landmark(coords,c):
            s.contour([(f*x,y,face(x,y)+lift,w) for x,y,lift,w in coords],c,8)
        landmark([(a*scale,nasal+b,.004,d) for a,b,d in (
            (.039,-.064,.002),(.057,-.058,.009),(.076,-.053,.012),
            (.092,-.052,.008),(.109,-.057,.002))],tint(skin,.393))
        landmark([(.084*scale,nasal-.018,.002,.002),(.106*scale,nasal-.017,.003,.005),
                  (.123*scale,nasal-.025,.002,.003)],tint(skin,1.064))
        if not female and s.key!='warriormonk':
            landmark([(.155,8.853,.001,.001),(.223,8.833,.002,.003),(.315,8.839,.002,.003),
                      (.374,8.864,.003,.001)],tint(skin,.943))
        if veteran:
            for n in range(3):
                landmark([(.296,8.819-.019*n,.003,.003),(.405,8.841-.019*n,.004,.005),
                          (.477,8.896-.04*n,.003,.001)],tint(skin,.756))

        # Shared rows keep normals continuous at the orbital margins.
        def ribbon(count,layers,sample):
            for top,bot,hue in layers:
                i=len(s.xyz)
                for j in range(count+1):
                    t=j/count
                    for v in (top,bot):
                        s.point(sample(t,v),hue)
                        s.surface[-1]=38
                    if j:
                        corners=(i,i+1,i+3,i+2)
                        s.faces.append(corners if f>0 else tuple(reversed(corners)))
                        i+=2
        width=(.128 if female else .117 if lean else .121)+.004*cos(1.75*seed)
        opening=(.044 if female else .034 if hooded_eye else .032 if stern else .039+.003*cos(seed))
        opening*=min(1.065,max(.912,aperture))*(1.119 if stern or hooded_eye else 1.01)
        def eye(t,k):
            a=2*t-1
            x=spacing+width*a
            v=max(0,1-a*a)**(.795 if female else .922 if stern else .873)
            y0=eyeY+a*(cant+.004 if hooded_eye else cant)-.006*a*a-.004*a*v+slant*.44*f
            y=y0+opening*k*v*(1-.159*a if k>0 else .909+.138*a)
            y+=opening*squint*v*min(1,max(0,-k))
            bow=(.039 if female else .043)*v
            z=face(x,y0)+.011+bow-.008*min(2.,k*k)*v
            # A rounded lid margin, a recessed upper fold and a tear duct.
            z+=v*(.011*math.exp(-((k-1.14)/.38)**2)+.007*math.exp(-((k+.968)/.371)**2))
            smooth=min(1,max(0,(abs(k)-.974)/1.265))
            return f*x,y,z+(face(x,y)+.002-z)*smooth
        eyeBone='lid'+h
        s.joint(eyeBone,'head',(f*spacing,eyeY,face(spacing,eyeY)))
        ribbon(42,[(2.31,2.103,tint(skin,.912)),(2.103,1.985,tint(skin,.73 if hooded_eye else .526)),
                   (1.985,1.521,tint(skin,.831)),(1.521,1.207,tint(skin,1.023)),
                   (1.207,.903,'493329' if veteran else '35221d'),
                   (.903,.642,'735e50'),(.642,.213,'ae9985'),(.213,-.441,'c0afa0'),
                   (-.441,-.749,'bfae9a'),(-.749,-.922,tint(lip,.739)),
                   (-.922,-1.11,tint(skin,1.103)),(-1.11,-1.575,tint(skin,.968)),
                   (-1.575,-2.256,tint(skin,.892))],eye)
        # Anchor the lash to the upper lid, including during a blink.
        margin=[]
        for i in range(17):
            t=.057+.932*i/16
            x,y,z=eye(t,1.009)
            margin.append((x,y,z+.002,(.0074 if female else .0052)*sin(pi*t)**.7))
        s.contour(margin,'422d24' if veteran else '2d201a',6)
        if female or soft or rugged:
            for i in range(9 if female else 5):
                t=.417+(.065 if female else .113)*i
                x,y,z=eye(t,1.053)
                s.contour([(x,y,z,.0038),(x+f*.012,y+.003,z+.012,.0029),
                           (x+f*.028,y+(.013 if female else .008),z+.017,.0009)],tint(hair,.612),5)
        irisHue={'herbalist':'644321','archaeologist':'735737','visitor_artist':'5a765d',
                 'rockband':'425767','fieldmedic':'77613d','cossack':'506872',
                 'infantry':'65432d','visitor_scientist_modern':'586671'}.get(
                     s.key,['59492f','613511','645031','50271c','513226'][seed%5])
        lateral=-.001+f*(.002*sin(seed)+glance)
        ix=f*(spacing+lateral)
        s.joint('pupil'+h,eyeBone,(ix,eyeY,face(ix,eyeY)-.114))
        # Carve a darker limbal ring, a flecked iris and a single glint
        # inside the lid. Keeping them on this branch also closes the glint.
        def iris(u,w):
            x=lateral+u
            t=(x/width+1)/2
            v0=eye(t,0);lim=eye(t,1)[1]-v0[1]
            k=max(-.797,min(.913,w/max(.001,lim)))
            x,y,z=eye(t,k)
            return x,y,z+.003
        for radius,dz,hue in [(.061,0,'2c201b'),(.053,.0017,irisHue),(.031,.0033,'191514')]:
            i=len(s.xyz)
            for t in range(23):
                dx=radius*(2*t/22-1)
                halfChord=sqrt(max(.000001,radius**2-dx*dx))
                # Parameterize inside the visible aperture even on riders.
                # Clamping after subdivision leaves collapsed rows at both lids.
                gap=opening*max(0,1-((dx+lateral)/width)**2)**(.795 if female else .922 if stern else .873)
                gap*=1-.159*(dx+lateral)/width
                lo=max(.003-halfChord,-.792*gap)
                hi=min(.003+halfChord,.909*gap)
                for q in range(9):
                    x,y,z=iris(dx,lo+(hi-lo)*q/8)
                    light=.646+.079*(8-q)+.081*sin(9*t+1.832*q)
                    if hue==irisHue:light*=1.04+.118*sin(t*7.72+q*.791)+.59*(1-q/9)
                    s.point((x,y,z+dz),hue,light)
                    if t*q:
                        z=len(s.xyz)-1
                        corners=(z-10,z-1,z,z-9)
                        s.faces.append(corners if f>0 else tuple(reversed(corners)))
        x,y,z=iris(-f*.021,.012)
        o((x,y,z+.009),(.008,.007,.004),'fcf2da',8)
        x,y,z=iris(f*.019,-.012)
        o((x,y,z+.008),(.0048,.0031,.002),'c49464',6)
        s.use('head')
        # Both lips emerge gradually from the same cheek surface. Colours
        # interpolate into the skin at the vermilion line and mouth corners.
        def mouth(u,k):
            x=f*mouth_span*u
            arch=.003*sin(6.267*u-.372)+slant*f*u*.93+smile*u*u
            if walking:arch+=corner_lift*sin(pi*u)*(.22+.27*f)*u
            h=max(.003,1-u*u)**.7
            top=(.053 if female else .047)-.014*math.exp(-(u/.207)**2)+.005*sin(u*5.437)
            if walking:top+=.008*sin(3.36*u)*(.72 if stern else 1)-.006*squint
            y=8.453+arch+h*k*lip_shape*(top if k>0 else .048)
            t=min(1,abs(k))
            curl=(.006+(.013 if k>0 else .014)*sin(t*pi))*(1-.99*u*u)
            lift=(1-t*t)*.007+curl*max(0.,1.35-abs(k))
            return x,y,face(x,y)+.002+lift-.007*math.exp(-(k/.146)**2)*(1-u*u)
        lines=[(1.36,0,1.0),(1.18,.196,1.01),(.959,.54,1.012),(.688,.85,.944),
               (.368,.913,.827),(.115,.923,.697),(.056,.948,.199),(.039,.959,.126),(-.034,1.,.113),(-.052,1.,.204),
               (-.119,.966,.659),(-.368,.896,1.016),(-.527,.843,1.071),
               (-.757,.667,1.033),(-1,.298,1.001),(-1.278,0,.988)]
        speaking=key in ('reporter','rockband','envoy','apostle','inquisitor')
        if speaking:
            # Narrow rings fan open with the jaw. Preserve a dark lip line
            # at rest and reveal the upper teeth gradually as speech opens it.
            lines[8:8]=[(.032,1,.04),(.024,1,.09),(.019,1,.09),(.004,1,.08),
                        (-.004,1,.07),(-.011,1,.04),(-.021,1,.04),(-.029,1,.11)]
        m=len(lines)
        for i in range(32):
            u=i/31
            for j,(v,paint,light) in enumerate(lines):
                alpha=paint*(1-u**6)*(.994 if female else .812)
                mix=tuple((a+(b-a)*alpha)*light for a,b in zip(rgb(skin),rgb(lip)))
                tongue=(1-.893*u*u) if v<0 else 0
                pos=mouth(u,v)
                if speaking and 8<=j<16:
                    t=(.044,.113,.169,.333,.393,.48,.659,.847)[j-8]
                    tongue=t*(1-.893*u*u)
                    shade=(.018,.059,.49,.64,.435,.052,.019,.073)[j-8]
                    ivory=(.971-.154*sin(u*11.828)**34)*shade*(1-u**3)**1.623
                    mix=tuple((a+(b-a)*ivory) for a,b in zip(mix,(.735,.629,.518)))
                    # Slight occlusion under the upper lip prevents a white
                    # flash at rest while retaining the opening in profile.
                    pos=pos[:2]+(pos[2]-.0035*sin(pi*t)*(1-u*u),)
                s.point(pos,skin)
                lower(len(s.xyz)-1,tongue)
                s.surface[-1]=38
                s.colors[-1]=tuple(round(65535*min(1,max(0,c))) for c in mix)
                if i*j:
                    last=len(s.xyz)-1
                    face_row=(last-m-1,last-m,last,last-1)
                    s.faces.append(face_row if f>0 else tuple(reversed(face_row)))
        landmark([(mouth_span-.013,8.453+smile,.005,.002),
                  (mouth_span,8.452+smile,.004,.006),
                  (mouth_span+.016,8.437+smile,.003,.001)],tint(skin,.59))
    coiffure(s,hat,hair,seed,female,between,ridge)
    whiskers=len(s.xyz)
    facial_hair(s,hat,hair,female,face,seed,bearded,between)
    if not s.low:
        for i in range(whiskers,len(s.xyz)):
            x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
            if y<8.473:lower(i,(8.473-y)*8.63)
    if s.key in ('archaeologist','envoy','herbalist','warriormonk','slinger','warakaq'):
        for f in (-1,1):
            if s.low:continue
            for n in range(9):
                x=.181+.236*(.5+.5*sin(3.981*n+f*.66))
                y=8.743+.049*cos(n*1.717+seed*f)
                a=.002+.004*(.56+.43*sin(seed+n*5.794))
                # Shallow freckles stay attached to the cheek in a side view.
                start=len(s.xyz)
                o((x*f,y,face(x*f,y)+.0004),(a,a,a*.27),tint(skin,.91),6)
                for i in range(start,len(s.xyz)):s.surface[i]=38
