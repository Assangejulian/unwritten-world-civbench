"""Stone portraits. Work in half-head units, with the eyes at z=0."""
from math import cos, exp, pi, sin, sqrt, tau

from mathutils import Vector

from atelier import tint
from monuments import stair
from wildlands import grove, margin, peak


def ridge(k, points, radius, color, sides=6):
    """Taper a chisel stroke along a polyline, carrying its normal around bends."""
    path = list(map(Vector, points))
    prev = None
    for i, p in enumerate(path):
        direction = (path[min(i+1,len(path)-1)]-path[max(i-1,0)]).normalized()
        if not i:
            u = direction.orthogonal().normalized()
        v = direction.cross(u).normalized()
        u = v.cross(direction)
        f = i/(len(path)-1)
        r = radius*(.14+.86*sin(pi*f)**.52)
        row = []
        for j in range(sides+1):
            a = j*tau/sides
            row.append(k.point(p+r*(cos(a)*u+sin(a)*v),color,j/sides*.024,f,'canvas'))
        if prev:
            k.strip(prev,row)
        prev = row


# Jaw, temples, bridge length, breadth of nose, eye separation and mouth.
PORTRAITS = {
    'washington': (1.115,1.01,1.02,1.02,.309,.282),
    'jefferson':  (.92,.964,1.04,.89,.296,.259),
    'roosevelt':  (1.21,1.128,.91,1.21,.318,.324),
    'lincoln':    (.884,.941,1.14,.93,.294,.309),
    'cristo':     (.93,.96,1.03,.91,.299,.246),
    'helios':     (.98,.985,.968,.94,.31,.273),
    'liberty':    (.946,.968,1.06,.876,.316,.233),
}


def portrait(k, name, color, tilt):
    jaw,temples,length,breadth,eye,mouth = PORTRAITS[name]
    abe,teddy,george,thomas,christ = (name==n for n in ('lincoln','roosevelt','washington','jefferson','cristo'))
    hair = tint(color,.71 if abe or christ else .81 if teddy else .92)
    first = len(k.points)
    # Horizontal sections: elevation, radius, facial plane and back of skull.
    shape = [(-1.02,.12,.65,.39),(-.976,.27,.798,.15),(-.89,.39,.861,-.12),
             (-.77,.502,.826,-.35),(-.69,.549,.797,-.47),(-.62,.57,.822,-.54),
             (-.55,.593,.833,-.59),(-.45,.62,.828,-.68),(-.35,.66,.818,-.75),
             (-.22,.699,.798,-.83),(-.12,.718,.801,-.869),(-.063,.715,.797,-.899),
             (0,.71,.784,-.932),(.064,.714,.81,-.95),(.122,.728,.846,-.951),
             (.19,.744,.838,-.937),(.28,.748,.812,-.91),(.42,.739,.794,-.887),
             (.56,.699,.744,-.856),(.72,.623,.654,-.758),(.87,.513,.518,-.606),
             (.986,.334,.304,-.414),(1.054,.103,.066,-.162)]
    def gauss(x):
        return exp(-x*x)
    def section(z):
        for a,b in zip(shape,shape[1:]):
            if z<=b[0]:
                f = max(0,(z-a[0])/(b[0]-a[0]))
                w,front,back = (l+(r-l)*f for l,r in zip(a[1:],b[1:]))
                w *= temples+(jaw-temples)*min(1,max(0,(-z-.22)*2.4))
                return w,front,back
        return shape[-1][1:]

    def relief(x,z):
        a = abs(x)
        orbit = gauss((a-eye)/.205)
        hollow = gauss((a-.505)/.149)*gauss((z+.417)/.193)
        cheek = gauss((a-.434)/.18)*gauss((z+.177)/.136)
        fold = gauss((a-.195+(.378+z)*.56)/.038)*gauss((z+.523)/.19)
        brow = gauss((z-.151+.14*(a-eye)+.47*(a-eye)**2)/.076)*gauss((a-.287)/.282)
        return ((.127 if abe or teddy else .081)*brow-.11*orbit*gauss(z/.107)+.091*cheek
                -(.137 if abe else .017 if teddy else .064)*hollow-.049*fold
                +(.062 if george else -.017 if abe else .012)*gauss((z+.52)/.22)*gauss((a-.35)/.205)
                +(.067 if abe else .015)*gauss((z+.833)/.127)*gauss(a/.255)
                +.046*gauss(a/.152)*gauss((z-.068)/.18)
                -.024*gauss(a/.049)*gauss((z+.444)/.106))

    def depth(x,z):
        w,f,b = section(z)
        c = sqrt(max(0,1-(x/w)**2))
        return (f+b)*.5+(f-b)*.5*c**.71+relief(x,z)*c

    def on(x,z,offset=0):
        return x,-depth(x,z)-offset,z

    # Spend the angular resolution on the front half. The back blends into rock.
    angles = [i*pi/44 for i in range(-22,23)]+[pi/2+j*pi/12 for j in range(1,13)]
    last = None
    for z,*_ in shape:
        w,f,b = section(z)
        row = []
        for a in angles:
            x = w*sin(a)
            v = depth(x,z) if cos(a)>0 else (f+b)*.5+(f-b)*.5*cos(a)
            c = 1+.049*sin(4*z)-.156*gauss((abs(x)-eye)/.23)*gauss(z/.105)
            row.append(k.point((x,-v,z),tint(color,c),.046*a+.018*z,.48+z*.45,'canvas'))
        if last:k.strip(last,row)
        else:k.faces.append(tuple(reversed(row[:-1])))
        last = row
    k.faces.append(tuple(last[:-1]))
    # Continuous bridge, both wings and the underside of the nose.
    nose = [(-.393,.076,.038),(-.358,.156,.213),(-.319,.198,.345),
            (-.266,.178,.338),(-.195,.134,.284),(-.088,.123,.212),
            (.024,.139,.119),(.12,.177,.063),(.23,.202,.002)]
    last = None
    for z,width,extension in nose:
        z *= length
        row = []
        for i in range(-8,9):
            u = i/8
            x = width*breadth*u
            wing = .127*gauss((abs(u)-.7)/.285)*gauss((z/length+.311)/.064)
            rise = extension*max(0,1-u*u)**(2.46 if z<-.185 else 1.26)+wing-.012
            rise *= 1.11 if abe else .91 if george else 1
            row.append(k.point(on(x,z+.031*u*u,rise),tint(color,.82 if z<-.335*length else 1.04),u*.025,z+.59,'canvas'))
        if last:k.strip(last,row)
        last = row
    for s in [-1,1]:
        x = s*.111*breadth
        ridge(k,[on(x+s*(i-3)*.014,-length*.347+.015*sin(i*pi/6),.105+.031*sin(i*pi/6)) for i in range(7)],.019,tint(color,.46))
        # An almond cut into the orbit; the drilled iris is a stone recess,
        # not a painted eyeball. The projecting lid casts a real shadow.
        def lid(t,up):
            x = s*(eye+.167*t)
            z = (-.039 if abe else -.016 if george else .014)*t+(1-t*t)*(.052 if up else -.042)-(.022 if christ else 0)
            return on(x,z,.044*(1-t*t)+.001)
        for up in [True,False]:
            ridge(k,[lid(i/6,up) for i in range(-6,7)],.025 if up else .015,tint(color,1.025))
        k.oval(s*eye,-depth(eye,0)-.034,-.014 if christ else 0,.139,.057,.053,tint(color,.95),12)
        gaze = -.018 if george or abe else .015
        k.oval(s*eye+gaze,-depth(eye,0)-.09,-.023 if christ else .007,.042,.012,.04,tint(color,.64),10)
        k.oval(s*eye+gaze-.009,-depth(eye,0)-.103,.016,.009,.007,.013,color,6)
        ridge(k,[on(s*(.09+.061*j),.111+.038*sin(.57*j)-.0038*j,.004) for j in range(9)],
              .038 if abe or teddy else .021,tint(hair,.97))
        ridge(k,[on(s*(.157+.052*j),-.052-.069*sin(.39*j),-.002) for j in range(9)],.011,tint(color,.87))
        k.oval(s*.708*temples,-.003,-.108,.101,.164,.217,tint(color,.86),10)
        ridge(k,[(s*.791*temples,-.092+.14*cos(i*.49),-.102+.18*sin(i*.49)) for i in range(12)],.028,color)
        if not christ:
            ridge(k,[on(s*(.187+.023*j),-.35-.042*j,-.004) for j in range(8)],.012,tint(color,.87))
    lip = -.576 if abe else -.54 if thomas else -.552
    for dz,r,c in [(.021,.028,.89),(-.024,.032,1.015),(0,.009,.51)]:
        line = []
        for i in range(-10,11):
            u = i/10
            z = lip+dz*(1-u*u)-(.058 if george else .011)*u*u+.006*sin(7*abs(u))
            line.append(on(mouth*u,z,(.031 if dz==0 else .012)*(1-u*u)))
        ridge(k,line,r,tint(color,c))
    if teddy:
        for s in [-1,1]:
            # Pince-nez, including the bridge and the undercut beneath the rim.
            ridge(k,[(s*(.321+.221*cos(a*.21)),-.915+.081*cos(a*.21),-.02+.166*sin(a*.21)) for a in range(32)],.018,tint(color,.75))
            ridge(k,[(s*.087,-.99,-.031),(s*.087,-1.028,.03),(0,-1.041,.057)],.023,color)
    if teddy or christ:
        for s in [-1,1]:
            for j in range(7):
                ridge(k,[on(s*(.017+f*(.423-.008*j)),lip+.145-.019*j-f*f*.177,.043+.052*sin(f*pi))
                         for f in (0,.21,.49,.76,1)],.052,tint(hair,1-j*.021))
    if abe or christ:
        # Lincoln's chin curtain leaves the upper lip completely bare.
        for s in [-1,1]:
            for j in range(15):
                u = (j+.42)/15
                z = -.713+.64*u**3+.038*sin(j*2.61)
                x = .605*u
                top = depth(x,z)
                ridge(k,[(s*x*(1-.27*f)+.023*sin(7*f+j),-top-.029-.052*sin(f*pi),
                          z-f*(.417+.104*sin(pi*u)-.086*u)) for f in (0,.24,.51,.81,1)],
                      .083,tint(hair,.9+.12*sin(2.4*j)))
    # Swept hair masses. Vary the actual part, silhouette and length, not just
    # the colour of the forehead. The stone locks merge into the parent cliff.
    start = 0 if christ or name=='liberty' else .345 if abe else -.264 if thomas else -.105
    # Receding hairlines and a flat, short crop are carved into the crown
    # rather than attached at the ears. Keep the silhouette from above.
    if george or teddy:
        for i in range(-8,9):
            u = i/8
            edge = (.781 if george else .455)+.046*cos(12*u)-.129*u*u
            path = []
            for j in range(10):
                q = j/9
                x = u*(.51+.166*q)+(.118 if george else -.15)*sin(q*pi)+.029*sin(q*7+2*i)
                y = -.646+.167*u*u+q*1.14
                z = sqrt(max(.03,1-(x/(.79*temples))**2-((y+.058)/.985)**2))*1.065
                if j<4:
                    z = edge+(z-edge)*j/3
                    y = -depth(x,z)+.08-.067*sin(j*.98)
                path.append((x,y,z+.038*sin(q*11+i*1.739)))
            ridge(k,path,.089 if george else .108,tint(hair,.99+.053*cos(i*4)))
    if abe:
        for j in range(7):
            ridge(k,[(.39,-.52+j*.036,.75),(.11,-.69+j*.048,.831+.035*j),
                     (-.33,-.74+j*.049,.615+.051*j),(-.56,-.58+j*.038,.49+.051*j),
                     (-.66,-.317,.554+.03*j),(-.61,-.23,.747)],.104,tint(hair,.91+.03*j),8)
    for s in [-1,1]:
        for i in range(0 if george or teddy else 13):
            t = i/12
            w = .751*temples
            y = (-.74 if abe and s<0 else -.651 if thomas else -.681)+t*.99
            lift = (.32 if abe else .25 if thomas else .106 if teddy else .182)
            strand = []
            for j in range(10):
                q = j/9
                angle = q*(1.72+.39*t)
                x = start*(1-q)+s*w*sin(angle)*(.94+.087*t+.047*sin(i*1.6+q*6))
                z = (.592+lift*(1-t)+.34*sin(t*2.69)+.041*sin(i*2.2))*cos(angle)
                z += (.146 if abe and s<0 else .075)*sin(q*pi)+.059*sin(q*6+i)
                if abe and s<0:
                    z -= .244*gauss((q-.491)/.145)*(1-t)**2
                    x += .19*(1-q)*sin(5*q)
                strand.append((x,y+.32*q+.094*sin(4*q+i*.51),z))
            ridge(k,strand,.087 if teddy else .126,tint(hair,.99+.072*cos(i*2.31)),7)
        if george:
            for j in range(4):
                ridge(k,[(s*(.582+.16*sin(f*pi)+.137*j/4),-.464+.776*f-.029*j,
                          .336-.133*j-.254*sin(f*pi)+.114*f+.05*sin(7*f+j)) for f in (0,.18,.45,.61,.86,1)],
                      .149,hair)
        if teddy:
            for j in range(6):
                ridge(k,[(s*.435,-.53+.144*j,.66),(s*.695,-.508+.135*j,.54),
                         (s*.778,-.383+.141*j,.369),(s*.771,-.285+.136*j,.054)],.101,hair)
        if thomas or christ:
            for i in range(10):
                start_y = -.38+.107*i
                strand = []
                for j in range(10):
                    q = j/9
                    x = s*(.658+.112*sin(pi*q)+.069*sin(q*9+i*.7)+q*(.148 if christ else .05))
                    z = .62-q*(1.96 if christ else 1.21 if thomas else .97)+.071*cos(i+q*8)
                    strand.append((x,start_y+.24*q+.095*sin(7*q+i*.4),z))
                ridge(k,strand,.119 if christ else .147,tint(hair,.97+.084*cos(i*1.73)))
    for i in range(first,len(k.points)):
        x,y,z = k.points[i]
        z *= .929 if teddy else 1.065 if thomas else 1
        k.points[i] = (x,y*cos(tilt)+z*sin(tilt),z*cos(tilt)-y*sin(tilt))


def rushmore(k):
    k.bank(20,15,'728349',False)
    # A single stepped granite outcrop. The western shoulder projects well
    # past the spectacle recess. Keep the scree below the four jaw lines.
    def crag(x,y,z,w,d,h,c):
        n = 14
        ribs = [k.rng.uniform(.8,1.124) for _ in range(n)]
        last = None
        for f,r,tone in [(0,1.19,.61),(.2,1.1,.71),(.36,1,.77),(.51,.945,.82),(.68,.89,.91),(.77,.84,.85),(.87,.82,.98),(.975,.68,1), (1,.31,1.14)]:
            row = []
            for j in range(n+1):
                a = j*tau/n+.09*f
                q = r*ribs[j%n]*(1+.082*sin(19*f+4*j))
                p = (x+w*q*cos(a),y+d*q*sin(a)+.12*d*f,z+h*(f+.027*sin(a*3+f*3)))
                row.append(k.point(p,tint(c,tone*(.97+.08*sin(a*4.6))),.43*j/n,(f*4)%1 if f<1 else 1,'rock'))
            if last:k.strip(last,row)
            last = row
        k.faces.append(tuple(k.point(k.points[i],c,k.points[i][0]*.021,.48+(k.points[i][1]-y)*.121,'rock') for i in last[:-1]))
    for x,y,w,d,h in [(-13,3,5.9,6.9,19),(-7,5.1,6.1,6.8,21),(-1,6.1,6.2,5.1,18.2),
                        (5,6,5.7,5.2,15.8),(11,5.2,6,6.3,16.8),(15,3.6,4.1,6.7,19.1),
                        (-14,-2,4.9,5,12.6),(14,-1,4.2,5,11.6)]:
        crag(x,y,-1.6,w,d,h+1.6,'b8aa97')
    figures = [('washington',-9.45,-4.19,16.46,5.04,-.231,.298),
               ('jefferson',-2.06,-1.79,14.72,4.46,.389,.346),
               ('roosevelt',4.05,-.08,11.68,4.03,.54,.208),
               ('lincoln',11.03,-2.36,12.75,4.38,-.401,.231)]
    for index,(name,x,y,z,s,yaw,tilt) in enumerate(figures):
        crag(x,y+.48,-.69,s*1.24,s*1.081,z-2.09,'c5b7a4')
        if index in (0,3):
            side = -1 if not index else 1
            crag(x+side*4.67,y+.54,-1.51,3.83,4.41,z+.27,'bcae9c')
        crag(x,y+s*.39,2,s*1.14,s*.94,z+s*.77-2,'cec0af')
        with k.local(x,y,z,angle=yaw,s=s):
            k.turn((0,-.19,0),[(1.09,-2.35,'afa593'),(.88,-1.51,'d4c8b6'),(.678,-1.08,'c5bba9'),(.57,-.48,'a69a8e')],16,'rock',repeat=.48)
            if not index:
                for side in (-1,1):
                    a,b,c,d=(side*.568,-.489,-.75),(side*.536,-1.03,-1.327),(0,-1.34,-2.14),(side*1.16,-.93,-1.58)
                    for pts in [[a,b,c],[a,d,b],[d,c,b]]:
                        k.face(pts if side<0 else pts[::-1],'e0d6c6','earth')
                    ridge(k,[a,b,c],.054,'e5dbcc')
                k.turn((0,-.891,0),[(.17,-2.08,'b7ad9d'),(.28,-1.57,'d6ccba'),(.287,-1.38,'cac2b2'),(.31,-1.23,'e1d7c6'),(.144,-1.102,'ded5bf')],10,'canvas',stretch=(1,1.03),repeat=.27)
            portrait(k,name,['ebdfcd','e7dccb','ddcdb8','dfd6c8'][index],tilt)
    for x,y,h in [(-12,-7.5,8.6),(-7,-7,9.6),(-3,-6,9.7),(1,-5.5,6.1),(6,-4.7,5.3),(10,-5.1,6.3),(14,-4,7.7)]:
        crag(x,y,-.64,5.3,4.55,h,'b5a898')
    for i in range(190):
        x = k.rng.uniform(-15,15)
        f = k.rng.random()
        y = -12.6+f*5+.014*x*x
        k.stone((x,y,.16+f*(3.47-1.82*sin(x*.23))),.24+.96*k.rng.random(),
                k.rng.choice(['c7bbaa','b8aa99','a69984','d1c2ad']),1.24,5)
    margin(k,43,True,rx=18,ry=13)
    for i in range(26):
        a = i*2.4
        grove(k,16.8*cos(a),12.2*sin(a),.14,k.rng.uniform(1.22,3.71),True)


def corcovado(k):
    k.bank(16,14,'668043',False)
    peak(k,0,1,14,6.58,'758567','dome',1.4,0,26)
    margin(k,31,True,rx=14,ry=12)
    for i in range(49):
        a = i*2.4
        x,y = 11.81*cos(a),10.74*sin(a)
        if y>0 or abs(x)>4.8:grove(k,x,y,2.34,2.21+k.rng.random()*2.2)
    k.drum(0,0,3.4,9.1,3.26,'7e7661',n=32,squash=.84)
    k.drum(0,0,6.66,9.27,.38,'cbb9a1',n=32,squash=.84)
    stair(k,0,-14,.05,5,7.3,6.99,26)
    for i in range(42):
        a = tau*i/42
        if abs(cos(a))<.29 and sin(a)<0:continue
        k.beam((9*cos(a),7.55*sin(a),6.99),(9*cos(a),7.55*sin(a),7.81),.063,'4c5253',n=4)
    k.ring(0,0,7.77,9.11,.16,.119,'bbb6a5',.84,48,tau-.64,-pi/2+.32)
    # Sanctuary dimensions: 30 m of statuary on 8 m of pedestal, span 28 m.
    with k.local(z=7.04,s=.73):
        k.block(0,0,0,10.2,9.23,1.3,'87776a',(9.61,8.78))
        k.block(0,0,1.3,9.61,8.78,5.67,'9c8d7b',(8.56,7.69))
        k.block(0,0,6.97,8.78,7.95,1.03,'d2cbbd')
        for i in range(7):
            k.block(0,0,1.5+i*.75,9.68-i*.14,8.84-i*.14,.062,'706359')
        k.block(0,-4.43,.06,2.29,.55,3.36,'443932')
        for s in [-1,1]:k.block(s*1.29,-4.47,.06,.29,.49,3.61,'c8b89c')
        k.block(0,-4.51,3.67,2.96,.52,.29,'d3c8b7')
        with k.local(z=8):
            redeemer(k)


def anatomy(k, sections, color, relief=None, sides=32):
    """Horizontal sections (height, x, y, two radii); front meridian at a=0."""
    prev = None
    for j,(z,x,y,w,d) in enumerate(sections):
        row = []
        for i in range(sides+1):
            a = tau*i/sides-pi
            u,v = sin(a),cos(a)
            r,h,value = relief(a,z,u,v) if relief else (0,0,1)
            row.append(k.point((x+u*(w+r),y-v*(d+r),z+h),tint(color,value),
                               .41+i/sides*.035,j/(len(sections)-1),'canvas'))
        if prev:k.strip(prev,row)
        else:k.faces.append(tuple(reversed(row[:-1])))
        prev = row
    k.faces.append(tuple(prev[:-1]))


def sweep(k, sections, c, n=18):
    """Carry a section frame along the deltoid, elbow and forearm."""
    path = [Vector(p[:3]) for p in sections]
    last = None
    for j,p in enumerate(path):
        axis = (path[min(j+1,len(path)-1)]-path[max(j-1,0)]).normalized()
        if not j:u=axis.orthogonal().normalized()
        v = axis.cross(u).normalized()
        u = v.cross(axis)
        w,d = sections[j][3:]
        row = []
        for i in range(n+1):
            a = tau*i/n
            row.append(k.point(p+w*cos(a)*u+d*sin(a)*v,tint(c,.965+.04*cos(3*a)),
                               .41+i/n*.035,j/(len(path)-1),'canvas'))
        if last:k.strip(last,row)
        else:k.faces.append(tuple(reversed(row[:-1])))
        last=row
    k.faces.append(tuple(last[:-1]))


def helios(k):
    # No contemporary likeness of the Colossus survives. The shading gesture
    # is borrowed from Rhodian Helios reliefs, not the later harbour legend.
    bronze,edge,shade,cloak = 'bf8456','e5b777','724937','4e746a'
    def soft(x):
        return exp(-x*x)
    for s in (-1,1):
        weight = s<0
        x,y = (-1.14,-.34) if weight else (1.624,.676)
        knee = 1.13*s
        def leg(a,z,u,v):
            tendon = .082*soft((z-3.3)/1.54)*soft((u-.26*s)/.24)
            cap = .114*soft((z-5.24)/.48)*soft(u/.5)
            thigh = .096*soft((z-7.68)/1.87)*cos(4*a-.6*s)
            return max(0,v)*(tendon+cap)+thigh,0,.96+.04*v+.036*sin(a*3+z)
        anatomy(k,[(.38,x,y,.399,.419),(.89,x,y,.437,.471),(1.37,x,y,.395,.387),
                   (2.05,x,y,.451,.486),(2.81,x*.962,y*.93,.598,.639),(3.56,x*.894,y*.782,.708,.728),
                   (4.08,x*.864,y*.36,.664,.62),(4.79,knee,-.234,.529,.549),
                   (5.23,knee,-.397,.632,.639),(5.56,knee,-.404,.637,.676),
                   (6.21,knee,-.274,.778,.831),(7.61,knee,.022,.99,1.046),
                   (8.89,.928*s,.074,1.069,1.131),(9.826,.837*s,.042,.962,.989)],bronze,leg)
        with k.local(x,y,angle=.17*s if weight else .51):
            anatomy(k,[(.025,0,-.647,.59,1.169),(.146,0,-.646,.621,1.216),
                       (.289,0,-.493,.583,1.022),(.483,0,-.26,.52,.786),(.89,0,0,.391,.44)],bronze)
            for j in range(5):
                k.oval((j-2)*s*.219,-1.577+.059*j,.213,.134-j*.009,.365,.161,edge,9)
            for q in (-1,1):
                ridge(k,[(q*.54,-.957,.127),(q*.42,-.844,.376),(0,-.833,.51),
                         (-q*.422,-.661,.437),(-q*.547,-.543,.124)],.063,shade)
    # Ribcage and abdomen share a surface. Relief tapers away at the
    # sternum, clavicles and flanks rather than attaching separate muscles.
    def torso(a,z,u,v):
        x = abs(u)
        pectoral = .284*soft((z-15.08-.136*x)/.76)*soft((x-.44)/.401)
        crease = -.094*soft((z-14.43-.13*x)/.152)*soft((x-.431)/.38)
        midline = -.111*soft(u/.071)*soft((z-13.85)/2.22)
        oblique = .15*soft((x-.796+.045*(z-12))/.12)*soft((z-12.81)/1.23)
        abdomen = sum(.138*soft((z-h)/.42)*soft((x-.214)/.196) for h in (11.89,12.77,13.62))
        relief = max(0,v)*(pectoral+crease+midline+oblique+abdomen)
        return relief,-.222*u*soft((z-16.16)/2.87),.966+.39*relief+.034*cos(5*a+z)
    shape=[(8.67,.04,0,1.77,1.12),(9.48,.069,.092,1.914,1.226),
           (10.54,.09,.028,1.876,1.205),(11.56,.044,0,1.731,1.135),
           (12.91,-.047,0,1.984,1.192),(14.31,-.116,0,2.38,1.355),
           (15.42,-.122,.046,2.604,1.453),(15.945,-.132,.072,2.666,1.284),
           (16.31,-.115,.091,2.235,1.03),(16.751,-.105,.087,1.112,.811),
           (17.18,-.129,.054,.732,.736),(18.12,-.165,-.039,.724,.721)]
    samples=[]
    for lo,hi in zip(shape,shape[1:]):
        n=max(2,round((hi[0]-lo[0])*5))
        samples.extend(tuple(a+(b-a)*i/n for a,b in zip(lo,hi)) for i in range(n))
    anatomy(k,samples+[shape[-1]],bronze,torso,64)
    for s in (-1,1):
        ridge(k,[(s*.086,-1.283,15.81),(s*.872,-1.221,16.037),
                 (s*1.53,-.935,16.18),(s*2.36,-.34,16.142)],.084,edge)
        ridge(k,[(s*.093,-.826,16.042),(s*.29,-.769,16.7),
                 (s*.512,-.526,17.293),(s*.65,-.216,17.931)],.091,bronze)
    # The right elbow projects out from the face, palm over the brows.
    sweep(k,[(-1.89,.093,15.62,.73,.876),(-2.59,-.045,15.935,.982,.992),
             (-3.136,-.274,16.228,.994,.878),(-3.62,-.655,16.528,.856,.772),
             (-4.21,-1.153,16.948,.821,.741),(-4.706,-1.596,17.344,.668,.624),
             (-4.99,-1.94,17.617,.567,.549),(-4.867,-2.157,17.96,.622,.57),
             (-4.338,-2.291,18.572,.658,.591),(-3.766,-2.288,18.942,.59,.533),
             (-2.999,-2.187,19.327,.451,.409),(-2.162,-1.97,19.62,.329,.291),
             (-1.81,-1.907,19.743,.328,.281)],bronze)
    sweep(k,[(-2.16,-1.976,19.598,.296,.281),(-1.702,-1.928,19.806,.34,.337),
             (-1.308,-1.938,19.958,.409,.311),(-.85,-1.979,20.008,.459,.246)],bronze)
    for i in range(4):
        y=-2.326+i*.219
        length=(.927,1.196,1.283,1.118)[i]
        sweep(k,[(-1.048,y,19.979,.145,.129),(-.58,y,20.078,.134,.118),
                 (-.911+length*.8,y-.049,20.062,.108,.097),
                 (-.911+length,y-.102,19.987,.071,.066)],bronze,9)
    ridge(k,[(-1.812,-1.99,19.591),(-1.381,-1.659,19.429),(-1.07,-1.47,19.34),
             (-.873,-1.38,19.2)],.191,bronze,10)
    # A bent left arm gathers the loose end of the mantle at the hip.
    sweep(k,[(1.947,.06,15.761,.673,.87),(2.539,.117,15.388,.913,.959),
             (2.916,.149,14.836,.885,.871),(3.117,.261,14.247,.697,.747),
             (3.489,.275,13.317,.742,.779),(3.727,.274,12.596,.58,.535),
             (3.934,.135,11.926,.527,.543),(3.846,-.27,11.611,.584,.51),
             (3.516,-.839,11.403,.647,.598),(2.924,-1.283,11.328,.556,.478),
             (2.188,-1.549,11.257,.37,.36),(1.738,-1.581,11.058,.311,.283)],bronze)
    k.oval(1.519,-1.55,10.831,.49,.354,.566,bronze,12)
    for i in range(4):
        ridge(k,[(1.272+.18*i,-1.656,11.01),(1.291+.183*i,-1.926,10.72),
                 (1.25+.177*i,-1.934,10.364),(1.148+.184*i,-1.675,10.213)],.106,edge,8)
    # Wind turns the chlamys out behind the elbow. Carve broad folds and
    # a chased border, with the cloth gathered high on one side.
    def skirt(a,z,u,v):
        f=(z-7.184)/3.54
        fold=cos(12*a-f*1.94+.8*sin(3*a))+.49*sin(19*a+f)
        return .096*fold,.762*u-.419*v+.12*sin(5*a),.93+.124*fold
    anatomy(k,[(7.184,0,0,2.501,1.747),(7.27,0,0,2.547,1.775),(7.426,0,0,2.505,1.737),
               (8.02,0,0,2.427,1.685),(9.288,.05,0,2.288,1.581),
               (9.952,.07,0,2.226,1.507),(10.312,.05,0,2.084,1.494),
               (10.637,.061,0,1.96,1.326)],cloak,skirt,72)
    for j in range(4):
        line=[]
        for i in range(30):
            a=-1.87+i*.11
            line.append((.039+2.16*sin(a),-1.56*cos(a),10.515-.276*j+.866*sin(a)-.41*cos(a+j*.21)))
        ridge(k,line,.136,'78a08b' if j else edge,8)
    for j in range(4):
        ridge(k,[(1.513,-.894,15.984),(1.741+.171*j,-.53,16.21),
                 (2.256+.146*j,.01,16.442-.071*j),(2.784+.175*j,.615,16.166-.172*j),
                 (3.108+.091*j,.872,15.454-.293*j),(3.256,1.048,14.367-j*.319),
                 (3.821,.689,13.69-j*.37)],.243,cloak)
    k.oval(1.586,-.967,16.014,.341,.156,.369,edge,20)
    k.oval(1.586,-1.046,16.014,.247,.13,.272,shade,18)
    k.oval(1.586,-1.128,16.014,.155,.102,.167,edge,16)
    prev=None
    for j in range(23):
        t=j/22
        row=[]
        for i in range(33):
            u=i/32
            fold=sin(27*u+2.6*t)+.36*cos(44*u-5*t)
            x=2.38+.89*t+(u-.5)*(1.17+3.24*t)+.198*fold+.86*sin(t*pi)
            y=.628+2.114*t+.49*sin(pi*u)+.256*fold
            z=16.158-t*(13.94-2.34*u+.65*cos(9*u))-.99*u
            row.append(k.point((x,y,z),tint(edge if i in (1,31) or j==21 else cloak,.93+.16*fold),u*.052,t,'canvas'))
        if prev:k.strip(prev,row)
        prev=row
    with k.local(-.16,-.237,18.478,angle=-.165,s=1.27):
        portrait(k,'helios',bronze,.092)
        for i in range(18):
            a=tau*i/18
            z=.652+.135*sin(3*a)
            ridge(k,[((.766+.123*cos(f))*sin(a+f*.095),-(.772+.151*cos(f))*cos(a+f*.095),
                      z+.174*sin(f)) for f in (0,1,2,3,4,5,6)],.137,tint(shade,1.26),8)
        with k.local(finish='gilt'):
            k.ring(0,0,.691,.857,.132,.108,edge,1.04,40)
            for j in range(-5,6):
                a=j*.314
                u,v=sin(a),cos(a)
                r=2.342+.368*(1-abs(j)%2)
                root=(u*.709,.34,.22+v*.703)
                tip=(u*r,.393,.22+v*r)
                for s in (-1,1):
                    mid=(1.032*u+s*.152*v,.299,.22+1.032*v-s*.152*u)
                    for t in (-1,1):
                        p=(1.265*u,.293+.133*t,.22+1.265*v)
                        k.face([root,mid,tip,p] if s*t>0 else [root,p,tip,mid],edge,'canvas')


def redeemer(k):
    soap,edge,shadow = 'e6ebe1','faf9e8','b2c3bd'
    # The long centre plumb of the mantle is flanked by deeply stepped
    # flutes. The shoulders flow into two broad, almost level, draped sleeves.
    last = None
    for z,w,d in [(0,3.61,2.46),(.36,3.74,2.54),(.69,3.66,2.41),(2.3,3.38,2.24),
                  (6.7,3.07,2.04),(13,2.92,1.91),(17,2.89,1.85),(20,3.19,1.89),
                  (22.6,3.79,1.91),(24,3.96,1.86),(25.32,3.38,1.72),(25.96,1.84,1.25),(26.33,1.14,1.04)]:
        row = []
        for i in range(81):
            a = tau*i/80
            fold = cos(16*a+.18*sin(z*.26+a*4)+.33*cos(3*a))
            r = 1+(.043*fold+.027*cos(a*8))*min(1,(26.5-z)*.41)
            row.append(k.point((w*r*sin(a),-d*r*cos(a),z),tint(soap,.971+.05*fold),i/80,z/27,'canvas'))
        if last:k.strip(last,row)
        last = row
    k.drum(0,0,25.4,1.026,1.84,shadow,.91,20)
    for s in [-1,1]:
        ring = None
        for u,top,bottom,depth in [(1.75,25.81,17.43,1.55),(3.73,25.61,19.37,1.63),
                                  (6.97,25.5,20.13,1.45),(9.4,25.33,21.12,1.21),
                                  (10.85,25.16,21.94,1.03),(11.2,25.18,22.06,1.07),
                                  (11.23,24.86,22.44,.777),(10.54,24.78,22.61,.63)]:
            row = []
            for j in range(33):
                a = tau*j/32*s
                v = sin(a)
                r = 1+.059*cos(8*a+u*.21)
                z = (top+bottom)*.5+(top-bottom)*.5*v*r
                row.append(k.point((s*(u+.31*v),depth*cos(a)*r,z),
                                   tint(shadow if u==10.54 else soap,.959+.078*v),j/32,u/13,'canvas'))
            if ring:k.strip(ring,row)
            ring = row
        for j in range(3):
            ridge(k,[(s*x,-y,z-j*.39) for x,y,z in [(1.15,1.76,23.41),(2.77,1.47,23.32),
                  (4.8,1.56,23.44),(7.94,1.37,23.67),(10.98,1.01,23.89)]],.11,edge)
        ridge(k,[(s*x,-y,z) for x,y,z in [(.11,2,23.67),(1.47,1.81,24.38),(2,1.44,25.55),
                                             (1.61,1.03,25.98),(.88,.66,26.19)]],.195,edge)
        for j in range(3):
            top = 20-j*1.29
            ridge(k,[(s*x,-y,z) for x,y,z in [(2.67,1.01,top+1.5),(2.17-.26*j,1.35+.117*j,top),
                    (1.91-.296*j,1.48+.127*j,top-3.04),(1.77-.269*j,1.68+.104*j,7),
                    (1.91-.246*j,2.056+.085*j,.27)]],.139,edge)
        # The palms face slightly forward; individual fingers taper down
        # towards the tips instead of forming a second sleeve.
        k.oval(11.61*s,-.04,23.58,1.07,.41,.658,soap,16)
        for i in range(4):
            z = 23.98-i*.271
            x = [13.89,14,13.89,13.56][i]
            k.beam((s*11.95,-.08,z),(s*(x-.39),-.153,z-.035),.174,soap,.143,9)
            k.beam((s*(x-.39),-.153,z-.035),(s*x,-.274,z-.122),.14,soap,.082,8)
        ridge(k,[(11.32*s,-.18,23.65),(11.82*s,-.4,24.08),(12.26*s,-.36,24.4),(12.72*s,-.3,24.49)],.24,soap)
        k.oval(.24*s,-2.005,22.57,.388,.133,.42,edge,12)
        k.oval(1.21*s,-2.33,.26,.72,.59,.288,soap,12)
    k.face([(-.595,-2.06,22.45),(0,-2.152,21.67),(.595,-2.06,22.45)],edge)
    with k.local(0,-.279,28.07,s=1.61):
        portrait(k,'cristo',soap,-.19)
