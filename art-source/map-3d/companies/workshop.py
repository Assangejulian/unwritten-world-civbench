"""Painted carts, cloth roofs, rigged crews and period woodwork."""
from forge import *
from regalia import hanging
from ensemble import extra
from boats import pennant

OAK='93623b'
PINE='ac7945'
GOLD=enamel('bb8a48',metal=.741)
BAND=enamel('473930','765e4e','656061',metal=.731)

def timber(s,p,size,c=OAK,rot=(0,0,0),lines=3):
    start=len(s.xyz)
    shell(s,p,size,c,rot,cut=.164,taper=.998,curve=.221,steps=14)
    # Vary each cut of wood, preserving the continuous highlight on the arris.
    # The grain follows the local long axis even on a sloping post.
    grain=max(range(3),key=lambda i:size[i])
    seed=3.27*p[0]+1.34*p[1]+3.71*p[2]
    reverse=Euler(rot).to_matrix().transposed()
    center=V(p)
    for i in range(start,len(s.xyz)):
        q=reverse@(V(vec(s.xyz[i]))-center)
        end=abs(2*q[grain]/size[grain])
        streak=sin(q[(grain+1)%3]*26+q[(grain+2)%3]*12+seed)
        tone=.939+.105*sin(seed)+.078*streak-.164*end**6
        if i in s.edge:tone+=.102
        s.colors[i]=tuple(min(65535,round(k*tone)) for k in s.colors[i])
    if s.low:return
    w,h,d=V(size)*.5
    basis=Euler(rot).to_matrix()
    def world(x,y,z):return V(p)+basis@V((x,y,z))
    for f in [-1,1]:
        for i in range(lines):
            j=i/(lines+1)-.219
            dark=tint(c,.686+.126*i)
            if d>h and d>w:
                s.line([world(w*f,j*h+h*.026*sin(4.301*n),d*(n*.313-.914)) for n in range(7)],.013,dark,5)
            if h>d and h>w:
                s.line([world(w*f,h*(n*.311-.903),j*d+.021*d*cos(n)) for n in range(7)],.013,dark,5)
        for g in [-1,1]:
            if d>h or h>w:
                s.orb(world(w*f,(h-.129)*g if h>d else .1*h,(d-.119)*g if d>h else -.091*d),(.044,.054,.054),BAND,7)

def axle(s,z,radius,track,color=OAK,spokes=10,steelrim=True):
    s.use('root')
    y=radius+.031
    spindle(s,(-track,y,z),(track,y,z),radius*.137,BAND,n=14)
    for f in (-1,1):
        x=track*f;origin=V((x,y,z));axis=V((f,0,0))
        s.joint('wheel'+str(sum(key.startswith('wheel') for key in s.bones)),'root',origin)
        def ring(t,scale,off=0):
            return origin+axis*off+radius*scale*V((0,cos(t),sin(t)))
        profile=[(-.175,.804),(.151,.804),(.173,.857),(.175,.932),(.19,.948),
                 (.172,.986),(.132,1),(-.151,1),(-.183,.97),(-.19,.843),(-.175,.804)]
        n=19 if s.low else 44
        for i,(off,w) in enumerate(profile):
            for k in range(n):
                # Separate the iron tyre, polished lip and alternating wood blocks.
                block=int(k*spokes/n)
                c=tint(color,.946+.117*cos(2.691*block)+(.107 if i==1 else 0))
                if steelrim and 4<=i<=8:c='9e9076' if i==5 else '554f45' if i in (4,7) else '726b5f'
                s.point(ring(k*tau/n,w,off*min(1.397,radius)),c,.919+.091*cos(k*4.691))
                if i:
                    a=len(s.xyz)-1;b=a+1 if k<n-1 else a+1-n
                    q=(a-n,b-n,b,a)
                    s.faces.append(q if f<0 else tuple(reversed(q)))
        for j in range(spokes):
            t=tau*j/spokes
            spindle(s,ring(t,.18),ring(t,.88),.096*radius,color,.066*radius,.635,n=9)
            if not s.low:
                spindle(s,ring(t,.697),ring(t,.841),.072*radius,tint(color,.681),.09*radius,n=8)
                # Offsets use the same axial scale as the rim on small wheels.
                flange=.173*min(1.397,radius)
                s.orb(ring(t,.894,flange),(.032,.044,.044),brass,8)
                seam=t+pi/spokes
                s.rod(ring(seam,.823,flange-.017),ring(seam,.934,flange),.015,'513324',n=5)
        spindle(s,origin-axis*.354,origin+axis*.354,.312*radius,color,.234*radius,n=21)
        jewel(s,origin+axis*.352,axis,.275*radius,iron,BAND,8)
        if not s.low:
            s.line([ring(i*tau/44,.826,.16*min(1.397,radius)) for i in range(45)],.019,'b58d5d',6)
    s.use('root')

def cart(s,z1,z2,width,h):
    for f in [-1,1]:
        x=f*width
        timber(s,(x,h,(z1+z2)/2),(.414,.649,z2-z1+.961))
        for z in (z1,z2):
            shell(s,(x,h,z),(.478,.721,.433),BAND,cut=.109)
            jewel(s,(x+.214*f,h,z),(f,0,0),.217,brass,iron)
    for i in range(7):
        v=z1+(z2-z1)*i/6
        timber(s,(0,h+.183,v),(width*2.036,.313,(z2-z1)/6-.041),tint(PINE,.836+.176*sin(i*1.548)),lines=0)

def cord(s,a,b,r=.058,c='c29257',n=8):
    s.rod(a,b,r,c,n=n)
    if s.low or r<.053:return
    start=V(a);end=V(b);u,d,v=frame(end-start)
    steps=min(60,max(6,int((end-start).length*12)))
    for j in [0,2.09,4.19]:
        s.line([start.lerp(end,k/steps)+r*.821*(cos(j+1.581*k)*u+sin(j+1.581*k)*v)
                for k in range(steps+1)],.333*r,tint(c,1.141),5)

def brace(s,x,a,b,width,col):
    height=math.hypot(b[0]-a[0],b[1]-a[1])
    q=math.atan2(b[1]-a[1],b[0]-a[0])
    timber(s,(x,(a[0]+b[0])/2,(a[1]+b[1])/2),(width,height,width*.956),col,(q,0,0))
    for v in [.127,.877]:
        p=V((x,a[0],a[1])).lerp(V((x,b[0],b[1])),v)
        shell(s,p,(width+.076,.173,width+.046),BAND,(q,0,0),cut=.119)

def wagon(s):
    high=s.key=='trebuchet'
    r,o=s.rod,s.orb
    axle(s,-3.299,1.313 if high else 1.49,2.223,PINE,9)
    axle(s,3.214,1.282,2.14,PINE,9)
    cart(s,-3.562,3.412,1.619,1.469)
    y=6.912 if high else 4.682
    z=-1.118 if high else 2.273
    for f in [-1,1]:
        x=1.264*f
        brace(s,x,(1.766,z),(y+.341,z),.573,OAK)
        for g in [-1,1]:
            brace(s,x,(1.839,-3.548 if g<0 else 3.45),(y-.329,z),.427,PINE)
        jewel(s,(x+.331*f,y-.134,z),(f,0,0),.43,BAND,brass,6)
        if not s.low:
            for j in range(6):
                t=y-.753+j*.094
                shell(s,(x,t,z),(.662,.071,.684),'b47f49',cut=.27)
    spindle(s,(-2.016,y,z),(2.016,y,z),.216,iron,n=16)
    for f in (-1,1):
        timber(s,(1.596*f,1.986,-2.328),(.277,.819,1.027),OAK)
        jewel(s,(1.879*f,2.337,-2.319),(f,0,0),.38,BAND,brass,7)
    spindle(s,(-1.849,2.337,-2.319),(1.892,2.337,-2.319),.476,OAK,n=18)
    for j in range(14):
        x=(j-7)*.119
        spindle(s,(x,2.337,-2.319),(x+.124,2.337,-2.319),.511,'bb884e' if j%2 else '9b6634',n=14)
    if high:
        extra(s,'C',(-.834,.04,-5.276),'tunic','kettle','873626','b29a6c',.424,'foreman')
        extra(s,'D',(-2.538,1.742,.596),'tunic','kettle','416383','d5ae74',.421,'workman')
    s.use('root')
    if high:
        for j in range(5):
            timber(s,(-2.351,1.653,-.359+.48*j),(1.727,.174,.458),tint(PINE,.951+.13*cos(j*4.66)))
        for x in [-3.277,-1.833]:
            spindle(s,(x,1.762,1.541),(x,4.109,1.541),.079,BAND,n=10)
        cord(s,(-1.478,5.469,.24),(-1.529,4.137,1.611))
        spindle(s,(-1.529,4.137,1.611),(-1.842,4.127,1.554),.069,BAND,n=9)
        for lo,hi,h,v in [(-3.349,-1.752,4.11,1.541),(-1.716,.082,2.594,-4.316)]:
            spindle(s,(lo,h,v),(hi,h,v),.071,tint(PINE,1.114),n=14)
            for x in [lo,hi]:
                spindle(s,(x-.061,h,v),(x+.059,h,v),.098,BAND,n=13)
        for x in (-1.641,.027):
            brace(s,x,(1.671,-3.564),(2.591,-4.319),.116,OAK)
    if not high:
        # Attenuated shadows and scuffing on individual plank ends.
        for f in [-1,1]:
            for v in [-3.259,-2.68,-1.494,1.396,2.411,3.144]:
                x=f*1.846
                s.rod((x-.039*f,1.538,v),(x+.041*f,1.538,v),.058,iron,n=9)
            timber(s,(f*1.744,1.411,0),(.277,.537,6.614),PINE,lines=4)
            for i in [-1,0,1]:
                z=i*1.922
                shell(s,(f*1.751,1.421,z),(.346,.587,.241),BAND,cut=.166)
                jewel(s,(f*1.935,1.428,z),(f,0,0),.114,brass,iron)
    s.joint('armature','root',(0,y,z))
    if high:
        timber(s,(0,y-.698,1.248),(.486,.563,10.746),PINE,(.252,0,0))
        for v in [-3.831,-2.879,-1.137,1.832,4.923,6.276]:
            shell(s,(0,y-.252*(v-z),v),(.567,.644,.218),BAND,(.252,0,0))
        for f in [-1,1]:r((.513*f,7.498,-3.566),(.806*f,5.323,-3.726),.09,BAND)
        shell(s,(0,5.698,-3.647),(2.787,2.398,1.774),'766a5c',(-.151,0,0),.117)
        for f in [-1,1]:
            shell(s,(.927*f,5.673,-3.621),(.123,2.497,1.886),BAND,(-.141,0,0))
            cord(s,(.11*f,4.971,6.351),(.496*f,2.116,6.479))
        o((0,2.022,6.504),(.714,.626,.733),'68574a',20)
    else:
        timber(s,(0,4.011,-1.379),(.531,.523,8.616),PINE,(-.179,0,0))
        for z0 in [-4.731,-2.406,1.403,2.261]:
            shell(s,(0,4.011+.181*(z0+1.379),z0),(.611,.703,.228),BAND,(-.179,0,0))
        s.loft([(3.091,.588,.655,-5.593),(3.506,1.121,1.146,-5.591),(3.868,1.272,1.218,-5.615)],
             '764827',26,.039,warp=lambda x,y,z,q,k:(x,y+.208*(z+5.592),z))
        start=len(s.xyz)
        o((0,4.121,-5.616),(.928,.968,.953),'858584',38)
        center=V((0,4.121,-5.616))
        for i in range(start,len(s.xyz)):
            u=V(vec(s.xyz[i]))-center
            pit=sin(9.112*u.x+3.04*u.y)*cos(8.314*u.z)+.449*cos(12.41*u.y-.833*u.z)
            s.xyz[i]=blender(center+u*(1+.034*pit+.016*sin(7.7*u.z+9.6*u.x)))
            s.colors[i]=tuple(min(65535,round(x*(1+.275*pit+.19*sin(i*4.941)))) for x in s.colors[i])
        for z in [-4.05,-3.87,-3.69,-3.51]:
            h=4.011+.181*(z+1.379)
            shell(s,(0,h,z),(.637,.719,.169),'bc8c4e',(-.179,0,0),.201,curve=.302)

    s.use('root')

def workshop(s):
    if s.key in ('catapult','trebuchet'):wagon(s)
    elif s.key in ('siegetower','batteringram'):rampart(s)
    elif s.key=='hwacha':guards(s)
    elif s.key=='balloon':balloon(s)
    else:carriage(s)

def masque(s):
    """One continuous bronze casting from the collar to the squared snout."""
    warm=enamel('a56b38','99562b','be8b52',metal=.638)
    gilt=enamel('bf8b4b','d7a669',metal=.687)
    dark=enamel('533624','704527',metal=.588)
    # Broad brows above the recesses for the almond-shaped eyes.
    rows=[(4.02,.82,.819,3.431),(4.25,.946,.915,3.449),(4.51,1.021,1.013,3.453),
          (4.918,1.055,1.103,3.437),(5.155,1.04,1.097,3.441),(5.369,.957,1.036,3.432),
          (5.491,.862,.956,3.422),(5.692,.803,.834,3.367),(5.819,.756,.773,3.312),
          (5.922,.719,.703,3.262),(6.064,.708,.632,3.192),(6.231,.739,.538,3.072),
          (6.361,.722,.479,3.008),(6.532,.667,.389,2.978),(6.611,.609,.339,2.967),
          (6.66,.387,.292,2.936)]
    def profile(x,z,y,q,j):
        w,h,cy=rows[j][1:]
        snout=max(0,(z-5.467)/1.193)
        x=w*signed(cos(q),.939-.328*snout)
        y=cy-h*signed(sin(q),.956-.337*snout)
        orbit=math.exp(-((y-3.71)/.217)**2-((z-5.747)/.343)**2)
        x*=1-.126*orbit
        y+=.086*math.exp(-((z-5.57)/.499)**2-((abs(x)-.652)/.233)**2)*(1 if y>3.91 else 0)
        return x,y,z
    s.loft([(z,w,h) for z,w,h,_ in rows],warm,56,warp=profile)
    spindle(s,(0,3.455,4.04),(0,3.455,4.31),1.037,dark,n=38)
    spindle(s,(0,3.455,4.083),(0,3.455,4.176),1.071,gilt,n=42)
    s.contour([(0,4.521,4.444,.071),(0,4.567,5.116,.156),
               (0,4.422,5.436,.167),(0,4.208,5.689,.078),(0,3.913,5.953,.016)],gilt,18)
    for f in [-1,1]:
        def ridge(knots,c=gilt,n=12):
            s.contour([(x*f,y,z,r) for x,y,z,r in knots],c,n)
        # The eye is a shallow inset between chiseled upper and lower lids.
        ridge([(.938,3.884,5.356,.021),(.817,3.784,5.598,.074),(.756,3.731,5.753,.109),
               (.688,3.703,5.912,.087),(.554,3.671,6.03,.012)],ink)
        ridge([(.873,3.864,5.482,.028),(.785,3.739,5.695,.045),(.717,3.693,5.829,.036),
               (.566,3.646,6.017,.008)],'d7a669')
        ridge([(.894,3.939,5.181,.037),(.859,3.989,5.382,.142),(.786,3.951,5.644,.172),
               (.708,3.884,5.832,.149),(.512,3.756,6.028,.075),(.281,3.743,6.111,.017)],gilt,16)
        ridge([(.926,3.566,5.408,.013),(.814,3.491,5.676,.063),(.655,3.506,5.897,.074),
               (.47,3.535,6.157,.014)],'99562b')
        ridge([(.94,3.217,5.199,.053),(.896,3.372,5.472,.086),(.793,3.391,5.646,.049),
               (.746,3.336,5.714,.026)],gilt)
        ridge([(.641,3.198,6.368,.073),(.548,3.173,6.507,.093),(.42,3.118,6.617,.076),
               (.229,3.062,6.655,.009)],dark)
        ridge([(.661,3.205,6.399,.017),(.583,3.253,6.519,.047),(.432,3.221,6.644,.046),
               (.343,3.146,6.652,.027)],gilt)
        # Swept-back horns, with a grooved root and a tapered turned tip.
        def curl(t):
            a=-.252+2.427*t
            return V((f*(.933+.361*sin(a)),3.825+.821*sin(t*1.791),
                      4.692+.446*cos(a)-.318*t*t))
        def rad(t):return .023+.339*(1-t)**1.072
        s.contour([(*curl(i/21),rad(i/21)) for i in range(22)],gilt,20)
        for i in range(3 if s.low else 9):
            t=.102+i*.067
            spindle(s,curl(t),curl(t+.026),rad(t)*1.052,dark if i==0 else warm,rad(t+.026)*1.034,n=16)
        for j in range(3):
            ridge([(1.012,3.639-.258*j,4.425,.06),(.987,3.701-.254*j,4.729,.098),
                   (1.07,3.49-.204*j,4.992,.079),(.956,3.301-.192*j,5.274,.017)],gilt)
        for j in range(5):
            a=j*pi/5-.436
            s.orb((f*1.021*cos(a),3.455+1.019*sin(a),4.272),(.066,.069,.064),gilt,10)
    s.contour([(sin(q)*.694,2.828-.044*cos(3*q),6.086+.557*cos(q),.036+.017*cos(q))
               for q in [(i-17)*pi/34 for i in range(35)]],dark,10)


def roof(s,y,w,d,stripes=False):
    rise=.326 if stripes else .628
    n=5 if stripes else 13
    step=2*d/n
    rot=math.atan(rise)
    for f in [-1,1]:
        h=y+.5*w*rise
        length=w*sqrt(1+rise*rise)
        for i in range(n):
            z=(i+.5)*step-d
            c=('9d2d20' if i%2!=1 else 'e1c499') if stripes else tint('b87442',1+.143*sin(i*3.068))
            shell(s,(.497*w*f,h,z),(length+.023,.132,step-.013),c,
                  (0,0,-rot*f),.21,curve=.172,steps=12)
            if stripes:
                if not s.low:
                    # Narrow raised seams break up the painted linen panels.
                    for edge in (-1,1):
                        z0=z+edge*(step*.5-.048)
                        s.line([(f*.072,y+rise*(w-.072)+.074,z0),
                                (f*w,y+.074,z0)],.021,'b58a5a',6)
                def point(u,v):
                    return (f*(w+.042+.061*sin(5.496*u)*v),y+.04-(.362+.087*sin(pi*u))*v,z+step*(u-.5))
                hanging(s,point,3,8,lambda k,j:tint(c,.872+.118*cos(.947*j)))
                s.line([point(j/8,1) for j in range(9)],.023,brass,5)
            elif i%2==0:
                timber(s,(.491*w*f,h+.133,z-step*.476),(length+.176,.086,.126),OAK,(0,0,-rot*f),0)
        timber(s,(w*f,y-.12,0),(.167,.25,d*2.062),OAK)
        for z in [-d,d]:
            brace0=(.482*w*f,h-.162,z)
            timber(s,brace0,(length+.143,.237,.232),OAK,(0,0,-rot*f))
    timber(s,(0,y+w*rise,0),(.283,.272,d*2.194),OAK)

def rampart(s):
    tall=s.key=='siegetower'
    y=10.834 if tall else 5.291
    x=1.712 if tall else 1.872
    end=1.778 if tall else 3.223
    for g in (-1,1):axle(s,g*end,1.032 if tall else 1.111,x+(.808 if tall else .541),PINE,8)
    cart(s,-end,end,x,1.152)
    for f in (-1,1):
        for g in (-1,1):
            brace(s,f*x,(1.128,end*g),(y+.169 if tall else y+.368,(end-.246)*g),.446,PINE)
            timber(s,(f*x,y-.042,(end-.243)*g),(.512,.368,.522),OAK)
            if not tall:
                brace(s,x*f,(1.469,(end-1.641)*g),(y-.349,(end-.202)*g),.309,OAK)
            if g>0:timber(s,(f*x,y-.187,0),(.442,.367,end*2+.204),OAK)
            for h in ([2.281,6.512,7.113,8.755] if tall else [1.82,4.412]):
                t=g*(end-.246*(h-1.128)/(y-1.128))
                shell(s,(f*x,h,t),(.477,.232,.539),BAND,cut=.123)
                jewel(s,(f*(x+.23),h,t),(f,0,0),.119,GOLD,brass)
    if tall:
        # A wider skirt of sloping slats and heavy corner buttresses.
        for f in [-1,1]:
            for g in [-1,1]:
                timber(s,(f*1.998,4.203,g*1.702),(.376,5.438,.384),'ac7441',(-g*.05,0,f*.094))
                for h in [2.448,4.098,6.281]:
                    x0=1.996-.094*(h-4.205)
                    z0=1.701-.05*(h-4.205)
                    shell(s,(f*x0,h,g*z0),(.477,.227,.467),BAND,(-g*.05,0,f*.094),.174)
                    jewel(s,(f*(x0+.248),h,g*z0),(f,0,0),.099,brass,GOLD)
            timber(s,(f*1.972,1.493,0),(.557,.463,3.945),PINE)
            timber(s,(0,1.789,1.89*f),(4.361,.323,.292),PINE)
        for h in [6.882,8.708]:
            for f in (-1,1):
                timber(s,(f*x,h,0),(.391,.346,3.543),OAK)
                timber(s,(0,h,f*1.665),(3.822,.364,.391),PINE)
        for i in range(8):
            v=i*.412-1.44
            timber(s,(0,6.818,v),(3.376,.211,.39),OAK,lines=0)
            for f in [-1,1]:
                c=tint('b47848',1+.152*cos(i))
                shell(s,(x*f,4.10,v),(.151,5.508,.39),c,cut=.066,curve=.133)
                if f>0:shell(s,(v,4.1,1.659),(.39,5.481,.138),c,cut=.086,curve=.164)
        for f in [-1,1]:
            for i in range(8):
                v=i*.412-1.44
                if f>0:
                    shell(s,(v,4.128,-1.681),(.394,5.437,.126),tint('b47848',1+.156*cos(i*3.466)),cut=.091,curve=.104)
                if s.low:continue
                for t in [-1,1]:
                    s.line([(f*1.788,1.583+j*.45,v+t*.091+.037*sin(j*2.7+i)) for j in range(12)],.013,'774326',5)
            for z in (-1.32,0,1.32):
                timber(s,(f*1.823,7.816,z),(.187,1.622,.184),PINE)
                timber(s,(z,7.816,f*1.768),(.178,1.622,.187),PINE)
            for h in (1.988,6.334):
                timber(s,(f*1.791,h,0),(.349,.298,3.737),PINE)
                timber(s,(0,h,f*1.679),(3.534,.298,.312),PINE)
            brace(s,(x+.131)*f,(2.11,-1.508),(6.818,1.493),.349,OAK)
            brace(s,.797*f,(.924,-2.832),(7.126,-2.078),.157,OAK)
            timber(s,(.797*f,6.864,-1.957),(.221,.219,.898),OAK)
            timber(s,(.797*f,1.133,-2.174),(.219,.21,1.441),PINE)
        for i in range(12):
            h=1.384+.468*i
            spindle(s,(-.85,h,-2.779+.055*i),(.85,h,-2.779+.055*i),.083,PINE,n=10)
        # The two-colour tabard sits outside the cross brace. The heavy
        # lower corner hangs clear of the planks and catches the side light.
        def point(u,v):
            fold=.083*cos(12.566*u+.63*v)+.049*sin(19.1*u-2*v)
            return (-2.226-fold-.144*v*v,6.79-(3.072+1.09*(1-abs(u*2-1)))*v,
                    2.248*(u-.5)*(1-.14*v)+.136*v*v)
        hanging(s,point,14,24,lambda i,j:tint('ecd3a4' if j>=12 else 'ab3024',.946+.116*sin(.71*j+.121*i)))
        if not s.low:
            for u in [.021,.497,.979]:
                s.line([point(u,j/30) for j in range(31)],.025,'bf9350',6)
            s.line([point(j/24,.986) for j in range(25)],.026,'be8f54',6)
            for j in range(6):
                u=.062+.176*j
                x0,y0,z0=point(u,0)
                s.rod((x0,y0,z0),(-1.817,7.012,z0),.052,'7b4925',n=8)
        # A dark sill and iron straps frame the lookouts above the ladder.
        for f in (-1,1):
            timber(s,(f*1.817,7.131,0),(.391,.451,3.897),'774326')
            timber(s,(0,7.131,f*1.66),(3.938,.451,.372),'865531')
            for g in (-1,1):
                shell(s,(f*1.794,7.139,g*1.647),(.552,.513,.511),BAND,cut=.11)
                jewel(s,(f*2.081,7.149,g*1.647),(f,0,0),.088,GOLD,brass)
        roof(s,y,2.408,2.429,True)
        for f in [-1,1]:
            for x,z in [(f*1.003,-1.517),(-1.561,f*1.062)]:
                spindle(s,(x,8.768,z),(x,8.973,z),.061,BAND,n=11)
        spindle(s,(-1.561,8.978,-1.063),(-1.561,8.978,1.144),.048,'be884d',n=11)
        spindle(s,(-1.039,8.978,-1.517),(1.061,8.978,-1.517),.049,'c19861',n=11)
        extra(s,'D',(.279,6.973,-.784),'lamellar','kettle','af4534','ead4b2',.327,'sentry')
        extra(s,'E',(-.826,6.971,.449),'lamellar','kettle','a84b33','eee0be',.326,'sentry')
    else:
        for g in [-1,1]:
            timber(s,(0,y-.166,end*g),(2*x+.436,.431,.418),OAK)
            for f in [-1,1]:
                timber(s,(f*x*.5,y+.569,end*g),(2.44,.292,.402),PINE,(0,0,-.57*f))
        for z in [-1.573,1.521]:
            timber(s,(0,5.25,z),(3.912,.42,.352),OAK)
            for f in [-1,1]:cord(s,(1.355*f,5.259,z),(.735*f,3.322,z),.099,'423932')
        for f in [-1,1]:
            for i in [0,1]:
                z=(2*i-1)*1.795
                timber(s,(f*1.841,3.241,z),(.236,3.925,.284),PINE)
                for h in (1.938,4.649):shell(s,(f*1.843,h,z),(.304,.198,.319),BAND,cut=.223)
            timber(s,(f*1.842,1.861,0),(.328,.217,6.711),PINE)
            for g in [-1,1]:
                brace(s,1.918*f,(3.006,3.013*g),(5.124,1.371*g),.238,'a16d3c')
                for h in (1.686,2.087):
                    s.orb((2.081*f,h,3.172*g),(.087,.079,.103),GOLD,10)
        # The painted roof has a deep fringe of split cedar shingles.
        for f in [-1,1]:
            for i in range(13):
                z=(i-6)*.584
                h=.417+.083*sin(7.241*i)
                timber(s,(f*2.347,y-h*.5-.04,z),(.157,h+.13,.571),tint('935226',.944+.136*sin(2.419*i)),lines=0)
                if not s.low:s.orb((f*2.421,y-.218,z),(.036,.043,.043),BAND,7)
        roof(s,y,2.441,3.86)
        s.joint('effigy','root',(0,3.455,0))
        spindle(s,(0,3.455,-3.406),(0,3.455,4.617),.758,'905e34',.893,n=26)
        for i,z in enumerate([-2.948,-1.573,1.521,2.883,3.878]):
            spindle(s,(0,3.455,z-.162),(0,3.455,z+.162),.801+i*.045,BAND,n=28)
            for f in [-1,1]:jewel(s,((.801+i*.045)*f,3.455,z),(f,0,0),.113,GOLD,brass)
        spindle(s,(0,3.455,.793),(0,3.455,2.841),.896,'786656',.932,n=26)
        for z in (.757,1.344,2.426,2.81):spindle(s,(0,3.455,z-.053),(0,3.455,z+.039),.957,iron,n=29)
        s.origin=V((0,-.327,-.443))
        s.size=1.095
        start=len(s.xyz)
        masque(s)
        for n in range(start,len(s.xyz)):
            a,b,c=vec(s.xyz[n])
            s.xyz[n]=blender((a-.39*max(0,c-4.123),b,c+.361*a))
        s.origin=V((0,0,0))
        s.size=1
        s.use('root')
    z=-end-(1.284 if tall else 1.236)
    h=2.807 if tall else 3.04
    for f in [-1,1]:
        x=(1.682 if tall else 1.997)*f
        brace(s,x,(1.159,-end+.145),(h,z),.186,OAK)
        shell(s,(x,h,z),(.184,.231,.242),BAND,cut=.161)
    w=1.733 if tall else 2.114
    spindle(s,(-w,h,z),(w,h,z),.083,'af7442',n=16)
    spindle(s,(-.109,h,z),(.109,h,z),.112,BAND,n=13)
    scale=.429 if tall else .466
    extra(s,'C',(-.809 if tall else -1.16,.046,z-(1.12 if tall else 1.182)),'tunic','kettle','ad3321','c8b490',scale,'porter')
    if not tall:extra(s,'D',(1.16,.041,z-1.182),'tunic','kettle','d8c09e','962b21',scale,'portage')


def lookout(s,a):
    s.use('head')
    peak=enamel('3b4557',metal=.547)
    s.loft([(9.075,.763,.892,-.052),(9.125,.789,.929,-.074),(9.236,.717,.796,-.032),
            (9.518,.701,.779,-.076),(9.776,.531,.593,-.039),(9.918,.296,.323),
            (9.968,.081,.076)],peak,31,.017,warp=lambda x,y,z,q,j:(x,y+.159*z*max(0,1-j/4),z))
    s.loft([(9.043,.772,.889,-.041),(9.078,.827,.946,-.071),
            (9.122,.817,.958,-.069)],'242a36',28,warp=lambda x,y,z,q,j:(x,y+.166*z,z))
    jewel(s,(0,9.446,.753),(0,0,1),.146,GOLD,'edc780')
    for f in (-1,1):
        s.line([(f*.706,9.166,.098),(f*.608,8.75,.142),(f*.485,8.372,.266),
                (f*.223,8.13,.381),(0,8.043,.399)],.031,hide,6)
    s.use('chest')
    for f in [-1,1]:
        s.line([(.84*f,7.787,.461),(.811*f,7.538,.73),(.533*f,7.084,.969),
                (.291*f,6.697,1.042),(-.217*f,6.079,.966),(-.571*f,5.747,.807),
                (-.864*f,5.21,.483)],.098,'815033',9)
        s.line([(.821*f,7.761,.485),(.793*f,7.544,.67),(.566*f,7.108,1.061)],.025,'ae8253',6)
        s.orb((.508*f,7.038,1.057),(.074,.079,.06),GOLD,10)
    s.use('pelvis')
    for f in (-1,1):
        shell(s,(.798*f,4.952,.724),(.501,.623,.337),'7e4c29',(0,.343*f,0),.19)
        shell(s,(.802*f,5.124,.818),(.521,.288,.229),'94613a',(0,.343*f,0),.134)
        s.orb((.832*f,5.045,.934),(.052,.054,.041),brass,10)

def observer(s):
    from people import dress
    from ensemble import compose
    man=Sculpt('observer',s.low)
    dress(man,dict(family='foot',main='465f7c',trim='a88054',hat='steelcap',coat='coat',prop='none',attire=lookout))
    c=V((0,6.78,1.536))
    man.joint('fieldglass','chest',c)
    def p(x,y,z):return c+V((x,y,z))
    spindle(man,p(-.535,0,.117),p(.535,0,.117),.078,iron,n=14)
    for f in (-1,1):
        x=.259*f
        for a,b,r,hue in [(-.583,-.438,.143,ink),(-.439,-.249,.134,GOLD),(-.27,.341,.213,'3d352e'),
                          (-.208,-.121,.224,GOLD),(.341,.512,.226,iron),(.478,.661,.239,GOLD)]:
            spindle(man,p(x,0,a),p(x,0,b),r,hue,n=16)
        spindle(man,p(x,0,.653),p(x,0,.678),.187,'2a434b',n=18)
        man.orb(p(x,.031,.684),(.076,.047,.013),'819793',10)
        spindle(man,p(.583*f,-.379,.107),p(.583*f,.199,.107),.081,hide,n=11)
    compose(s,man,'C',(-3.451,.051,-.234),.512)
    helper=Sculpt('attendant',s.low)
    dress(helper,dict(family='foot',main='465d78',trim='aa865b',hat='steelcap',coat='coat',prop='none',attire=lookout))
    compose(s,helper,'D',(4.602,.048,.61),.477)


def balloon(s):
    """Hand-woven basket, a low two-wheel winch and sewn linen gores."""
    weave='ab753f';rim='765030'
    spindle(s,(0,.076,0),(0,.326,0),1.017,OAK,1.181,n=27)
    s.loft([(.189,1.124,1.131),(.427,1.176,1.186),(1.527,1.246,1.239),
            (2.082,1.205,1.205),(2.199,1.148,1.146)],weave,32,.033)
    for j in range(16):
        a=tau*j/16
        s.rod((1.167*cos(a),.241,1.159*sin(a)),(1.249*cos(a),2.183,1.267*sin(a)),.044,rim,n=9)
        if j%2==0:
            x,z=1.295*cos(a),1.295*sin(a)
            s.loft([(.588,.135,.12,z,x),(.692,.193,.207,z,x),(1.018,.211,.223,z,x),
                    (1.238,.164,.184,z,x),(1.37,.084,.079,z,x),(1.456,.144,.128,z,x)],
                   'c59154',17,.092,warp=lambda x,y,z,q,k:(x,y+.031*sin(4*q),z))
            s.rod((x,1.388,z),(x,2.194,z),.043,hide,n=9)
            s.rod((x,1.334,z),(x,1.402,z),.111,leather,n=9)
    for j in range(21):
        v=j/20
        if s.low and j%4!=0:continue
        h=.334+1.799*v
        def wicker(u):
            a=u*tau
            r=1.184+.089*sin(pi*v)+.059*v+.039*cos(8*a+j*pi)
            return (r*cos(a),h+.018*sin(a*11+v*5),r*sin(a))
        s.line([wicker(i/64) for i in range(65)],.054 if j<20 else .107,
               '956232' if j%2 else 'b88243',6)
    spindle(s,(0,2.094,0),(0,2.149,0),1.19,'483324',n=33)
    # The visible brake rail remains fixed relative to the carriage.
    for x in (1.689,3.303):
        for f in (-1,1):brace(s,x,(.449,.612+f*.823),(1.508,.612),.184,OAK)
        timber(s,(x,.461,.612),(.262,.247,1.918),PINE)
        for z in (-.251,1.464):
            p=V((x,.484,z))
            spindle(s,p-V((.201,0,0)),p+V((.217,0,0)),.109,BAND,n=12)
            s.joint('wheelTrolley'+str(len(s.bones)),'root',p)
            for r,c,w in [(.474,BAND,.123),(.418,PINE,.133),(.331,'75411f',.137),(.123,GOLD,.177)]:
                spindle(s,p-V((w,0,0)),p+V((w,0,0)),r,c,n=14)
            for i in range(5):
                a=i*tau/5
                u=p+V((.149,.356*cos(a),.356*sin(a)))
                s.rod(u,u+V((.022,0,0)),.032,brass,n=6)
            s.use('root')
    for z in (-.112,1.366):
        timber(s,(2.478,.593,z),(1.809,.241,.206),OAK)
        spindle(s,(3.38,.623,z),(3.809,2.506,z),.081,iron,n=11)
    spindle(s,(3.809,2.506,-.376),(3.809,2.506,1.678),.076,PINE,n=14)
    for z in (-.155,1.524):spindle(s,(3.809,2.506,z-.062),(3.809,2.506,z+.062),.096,BAND,n=10)
    s.joint('wheelReel','root',(2.493,1.481,.612))
    spindle(s,(1.397,1.481,.612),(3.481,1.481,.612),.25,BAND,n=22)
    for i in range(14):
        x=1.787+.101*i
        def reel(u):
            a=u*tau
            t=.632+.012*sin(5*a+1.124*i)
            return x+.101*u,1.481+t*cos(a),.612+t*sin(a)
        if s.low:spindle(s,(x,1.481,.612),(x+.108,1.481,.612),.675,'a57846' if i%2 else 'c19158',n=14)
        else:s.line([reel(j/33) for j in range(34)],.073,tint('bb8648',1+.194*sin(i*3.529)),7)
    for x in [1.739,3.223]:
        spindle(s,(x-.072,1.481,.612),(x+.072,1.481,.612),.817,OAK,n=24)
        s.line([(x+.086,1.481+.798*cos(i*tau/29),.612+.798*sin(i*tau/29)) for i in range(30)],.042,BAND,6)
        for i in range(7):
            a=i*tau/7
            s.rod((x+.063,1.481,.612),(x+.063,1.481+.756*cos(a),.612+.756*sin(a)),.069,PINE,n=9)
            s.orb((x+.094,1.481+.692*cos(a),.612+.692*sin(a)),(.041,.053,.056),brass,9)
    s.joint('envelope','root',(0,2.141,0))
    lat=18 if s.low else 36
    lon=12
    def globe(u,v,seam=0):
        a=u*tau;b=v*pi*.803+.018
        w=4.031*sin(b)**.989*(1+.067*cos(b))
        # Tension depresses the cloth under each meridian and cross rope.
        wrinkle=.012*sin(3.38*a+2.56*b)+.007*cos(11*a-8.31*b)
        fluting=.026*sin(u*lon*pi)**2+.004*cos(2*lon*a+1.917*b)
        belt=min(abs(v-t) for t in (.333,.604,.866))
        rr=w*(1+fluting-.0067*math.exp(-(belt/.015)**2))+seam*sin(b)
        return V((rr*cos(a),9.719+(3.713+seam)*cos(b)+wrinkle,rr*sin(a)))
    for k in range(lon):
        def field(u,v):return globe((k+u)/lon,v)
        cols=5 if s.low else 12
        def panel(i,j):
            v=i/lat
            piece=1+.054*sin(k*23.631)+.016*cos(i*.791+j*.69)+.046*cos(j*2.53+k+int(v*7)*.32)
            light=.882+.079*sin(pi*j/cols)+.053*sin(v*pi*1.5)-.152*v*v
            return tint('dec5a5',piece*light)
        hanging(s,field,lat,cols,panel)
        s.line([globe(k/lon,i/lat,.011) for i in range(lat+1)],.022 if s.low else .029,'936440',7)
        if not s.low:
            s.line([globe((k+.489)/lon,i/lat,.004) for i in range(4,lat)],.011,'b29171',5)
            for j in range(24):
                v=.079+.037*j
                s.rod(globe((k-.048)/lon,v,.018),globe((k+.045)/lon,v+.006,.019),.012,'aa7850',n=5)
        x,y,z=field(0,1)
        a=k*tau/lon
        for sign in [-1,1]:
            b=a+sign*pi/lon
            s.rod((x,y,z),(1.051*cos(b),5.673,1.051*sin(b)),.024,'9b633b',n=7)
        for v in [.333,.604,.866]:
            s.orb(globe(k/lon,v,.04),(.102,.103,.1),'794a27',10)
            if not s.low:
                # Two cords fan into each sewn patch on the silk.
                for side in (-1,1):
                    s.line([globe((k+side*.092*(1-t))/lon,v-.045*(1-t),.037)
                            for t in (0,.34,.67,1)],.016,'936239',5)
                s.line([globe((k-.036)/lon,v-.009,.049),globe(k/lon,v,.097),
                        globe((k+.031)/lon,v+.008,.046)],.025,'ce9a68',6)
        start=V((1.061*cos(a),5.671,1.061*sin(a)))
        end=V((1.201*cos(a),2.154,1.201*sin(a)))
        s.rod(start,end,.031 if k%3==0 else .023,'a87850',n=7)
        if k%2==0:
            # Lashings cross at the upper collar and return to the basket.
            s.rod(start,end.lerp(V((1.164*cos(a+.601),2.154,1.164*sin(a+.601))),.761),.017,'ab7345',n=6)
            spindle(s,end,end.lerp(start,.142),.066,'925729',n=8)
    for v in [.094,.333,.604,.866,.991]:
        n=48 if s.low else 144
        s.line([globe(i/n,v,.014) for i in range(n+1)],.021 if v!=.604 else .03,'9a683f',7)
    s.orb((0,13.43,0),(.291,.073,.302),rim,18)
    s.loft([(5.549,1.128,1.128),(5.86,1.052,1.052),(6.198,1.658,1.658),(6.797,2.416,2.416)],
           '90603e',36,.043)
    for h in [5.608,5.862]:spindle(s,(0,h-.052,0),(0,h+.063,0),1.147,'b78249',n=31)
    s.use('root')
    for j in [-1,0,1]:
        a=V((1.023,5.621,.367*j))
        b=V((2.324+.331*j,2.101,.612))
        start=len(s.xyz)
        s.line([a.lerp(b,i/16)+V((-.161,.018,.035))*sin(i*pi/16) for i in range(17)],.024,'9a6a42',6)
        for i in range(start,len(s.xyz)):
            w=max(0,min(255,round(255*(vec(s.xyz[i])[1]-b.y)/(a.y-b.y))))
            s.joints[i]=(s.bones['envelope'][2],s.bones['root'][2],0,0)
            s.weights[i]=(w,255-w,0,0)
    observer(s)


def court_dress(actor,a):
    """Indigo wrap, white cuffs, tied baji and a double ribbon at the nape."""
    l,o,r=actor.loft,actor.orb,actor.rod
    blue,red,white=a['main'],a['trim'],'f0e6d1'
    guard=actor.key.endswith('D')
    actor.use('head')
    # Leave the brow and the topknot visible under a small folded cap.
    l([(9.135,.709,.714),(9.218,.754,.733),(9.463,.733,.726,-.049),
       (9.631,.592,.588,-.112),(9.827,.381,.473,-.166)],'161a2b',26,.024,
      warp=lambda x,y,z,q,j:(x,y-.137*x*x+.139*min(0,z),z))
    l([(9.131,.718,.712),(9.18,.76,.749),(9.275,.768,.736)],'273458',27,
      warp=lambda x,y,z,q,j:(x,y-.143*x*x+.143*min(0,z),z))
    actor.line([(-.391,9.423,-.72),(-.066,9.238,-.837),(.248,9.281,-.735)],.106,red,10)
    for side in [-1,1]:
        sweep=side*(1 if guard else -1)
        def bow(u,v):
            drift=(-.325 if guard else .392)*v
            q=sweep*(.117+.174*v+.134*sin(4.883*v))+.154*(u-.5)+drift
            return q,9.219-v*(1.343+.143*side)+.082*sin(8*v+u*2),-.776-.369*v-.289*v*v+.056*sin(u*pi+6*v)
        hanging(actor,bow,11,4,lambda i,j:tint(red,.977+.175*sin(.797*i+1.649*j)))
        actor.line([bow(.025,i/11) for i in range(12)],.019,'de6042',5)
        actor.line([(side*.123,9.277,.649),(side*.406,9.238,.635),(side*.67,9.124,.286),
                    (side*.718,9.037,-.193),(side*.215,9.15,-.782)],.021,'677299',6)
    o((0,9.808,-.122),(.315,.315,.343),'161526',24)
    o((0,10.017,-.092),(.157,.256,.183),'211e28',18)
    r((-.37,9.929,-.152),(.384,9.929,-.152),.04,GOLD,n=9)
    o((0,9.267,.734),(.081,.081,.026),GOLD,10)
    actor.use('chest')
    # A folded ivory collar beneath a single diagonal overlap.
    for f in [-1,1]:
        border=[(.486*f,7.906,.354),(.491*f,7.735,.58),(.371*f,7.446,.757),
                (.211*f,7.137,.898),(.004*f,6.878,.981)]
        for p,q in zip(border,border[1:]):
            actor.panel([p,q,(q[0]-.142*f,q[1]+.119,q[2]-.002),(p[0]-.142*f,p[1]+.119,p[2]-.002)],white)
        actor.line(border,.045,'5177ad',7)
    actor.line([(-.421,7.721,.637),(-.223,7.254,.881),(.019,6.858,.974),(.46,6.385,.852),(.796,6.116,.596)],.05,'142544',7)
    actor.line([(.512,7.813,.565),(.413,7.523,.756),(.187,6.965,.969),(-.229,6.397,.894),(-.57,5.986,.749),
                (-.757,5.561,.584),(-.833,5.17,.466)],.063,red,8)
    actor.use('pelvis')
    for i in range(3):
        y=4.951+.103*i
        l([(y,1.051,.781),(y+.087,1.064,.819),(y+.131,1.046,.792)],tint(red,.866+i*.132),28,
          warp=lambda x,y,z,q,j:(x,y+.071*x+.066*sin(2*q+1.414*i),z))
    for f in [-1,1]:
        actor.use('pelvis')
        def tie(u,v):
            return -.641+.176*(u-.5)+.241*f*v,5.088-(.864+f*.278)*v+.046*sin(u*4.4),.714+.137*v+.087*sin(pi*(v*1.7+u*.456))
        hanging(actor,tie,8,4,lambda i,j:tint(red,1+.224*sin(.69*i+.74*j)))
        o((-.59+f*.081,5.064,.766),(.148,.166,.143),red,12)
        actor.use('shin'+('L' if f<0 else 'R'))
        x=.536*f
        l([(.331,.354,.41,.031,x),(.439,.372,.448,.016,x),(.762,.342,.379,-.026,x),
           (.938,.367,.386,-.067,x),(1.024,.385,.418,-.057,x)],'322929',20)
        l([(.999,.397,.418,-.03,x),(1.094,.409,.439,-.039,x),(1.291,.428,.449,-.014,x),
           (1.432,.384,.412,-.013,x),(1.628,.462,.475,-.023,x),(1.738,.455,.482,-.036,x),
           (1.894,.481,.511,-.041,x),(2.384,.454,.487,.067,x),(2.667,.358,.389,.075,x)],white,26,.042,
          warp=lambda x,y,z,q,j:(x,y+.047*sin(3*q+.577*j),z))
        for i in [-1,1]:
            actor.line([(x+.454*cos(t*tau/28),1.362+i*.211*sin(t*tau/28),.486*sin(t*tau/28))
                        for t in range(29)],.023,'8c836b',6)
    actor.use('root')


def guards(s):
    from people import dress
    from ensemble import compose
    navy='163f86';red='a52226'
    for slot,x,z in [('C',-.128,-5.268),('D',-1.032,4.723)]:
        actor=Sculpt('custodian'+slot,s.low)
        dress(actor,dict(family='foot',main=navy if slot=='C' else '234b89',trim=red,hat='cotton',
                         prop='none',coat='wrap',attire=court_dress))
        actor.use('handR')
        p=actor.bones['handR'][1]+V((-.001,-.155,.246))
        if slot=='D':
            spindle(actor,p-V((0,1.988,0)),p+V((0,2.869,0)),.097,hide,.069,n=13)
            for y in [-1.556,-.41,.416,1.477,1.685,2.281]:
                spindle(actor,p+V((0,y,0)),p+V((0,y+.094,0)),.083,GOLD,n=10)
            actor.contour([(*p+V((0,y,0)),r) for y,r in [(1.71,.07),(1.94,.139),(2.29,.156),(2.962,.037)]],red,12)
            actor.orb(p+V((0,2.866,0)),(.079,.137,.079),GOLD,10)
        compose(s,actor,slot,(x,.038,z),.683)
    axle(s,0,1.839,1.707,PINE,13,False)
    brace(s,-1.189,(2.683,-3.127),(3.671,-3.976),.211,PINE)
    spindle(s,(-1.189,3.665,-6.369),(-1.189,3.665,-3.897),.094,'9e673c',n=14)
    for z in [-6.411,-5.295,-3.914]:spindle(s,(-1.189,3.665,z-.058),(-1.189,3.665,z+.058),.141,BAND,n=12)
    for f in [-1,1]:
        timber(s,(1.186*f,2.688,-.351),(.244,.504,5.921))
        for g in (-1,1):brace(s,1.119*f,(1.947,.018),(3.764,2.217*g),.238,PINE)
    for i in range(5):timber(s,(0,2.894,i*.897-1.791),(2.431,.251,.876),tint(OAK,1+.116*sin(i)))
    base=V((0,4.29,.49));q=-.242
    mat=Euler((q,0,0)).to_matrix()
    def p(x,y,z):return base+mat@V((x,y,z))
    s.joint('lattice','root',base)
    shell(s,base,(2.841,2.648,3.779),'623e28',(q,0,0),.086,curve=.113)
    for i in range(7):
        x=(i-3)*.411
        timber(s,p(x,1.352,0),(.377,.104,3.788),tint(OAK,1+.135*cos(2.72*i)),(q,0,0),0)
        if not s.low:
            for z in (-1.721,1.721):s.orb(p(x,1.424,z),(.041,.022,.04),GOLD,9)
    for i in range(9):
        x=(i-4)*.323
        s.rod(p(x,1.395,.016),p(x,1.715,1.767),.046,'61392b',n=7)
        s.rod(p(x,1.674,1.553),p(x,1.794,1.872),.066,'af3325',.029,n=7)
    for z in (-1.471,.018,1.472):shell(s,p(0,1.415,z),(2.959,.075,.114),BAND,(q,0,0))

    for f in (-1,1):
        x=1.482*f
        for i in range(7):
            h=1.158-i*.381
            timber(s,p(x,h,0),(.114,.173,3.792),tint(PINE,1+.115*cos(i)),(q,0,0),0)
            for j in range(10):
                z=1.733-.381*j
                spindle(s,p(x-.027*f,h-.175,z-.106),p(x+.113*f,h+.22,z+.123),.045,BAND,n=6)
        for z in [-1.892,0,1.892]:timber(s,p(x,0,z),(.173,2.822,.129),PINE,(q,0,0),1)
    for j in range(6):
        x=(j-2.5)*.467
        for i in range(6):
            y=(i-2.5)*.417
            spindle(s,p(x,y,1.784),p(x,y,2.156),.103,BAND,.028,n=6)
            spindle(s,p(x,y,-1.594),p(x,y,-2.641),.079,OAK,n=6)
            if not s.low:s.rod(p(x,y,-2.621),p(x,y,-2.177),.127,'91301d',.063,n=6)
    s.use('root')
    timber(s,(-.908,2.672,-2.477),(.746,.353,.372),PINE)
    spindle(s,(-.756,2.716,-2.479),(-.756,3.122,-2.479),.163,BAND,.111,n=13)
    pole=(-.756,10.042,-2.479)
    spindle(s,(-.754,2.49,-2.477),pole,.084,'6a412a',.063,n=14)
    s.orb(pole,(.117,.253,.117),GOLD,14)
    s.joint('canvasFlagGuard','root',pole)
    def point(u,v):
        wave=sin(7.559*u+1.243*v)
        return (-.756+.359*u*wave,9.841-2.193*v-.621*u-.119*sin(6.32*u),-2.484-2.753*u+.134*v*wave)
    hanging(s,point,16,21,lambda i,j:tint('203f87' if i not in (0,15) and j!=20 else '84201e',
                                          1.036+.174*sin(.533*j+.241*i)))
    for f in [-1,1]:
        def flower(a,r):
            x,y,z=point(.5+.403*sin(a)*r,.507+.457*cos(a)*r-.136*sin(a)*r)
            return x+f*.031,y,z
        for k in range(8):
            a=k*tau/8
            def petal(u,v):
                r=.214+.394*v+.082*sin(pi*u)
                return flower(a+(u-.5)*(.179+.55*sin(pi*v))+.183*v,r)
            hanging(s,petal,5,6,lambda i,j:tint('e9e3d1',.919+.141*cos(j*2.583)))
            s.line([flower(a+.061*sin(j),.342+.068*j) for j in range(5)],.017,GOLD,6)
        s.line([flower(i*tau/28,.781) for i in range(29)],.013,'b4abb2',6)
        s.line([flower(i*tau/24,.276) for i in range(25)],.036,'dbcaa8',6)
        s.orb(flower(0,0),(.076,.221,.221),'efe0ca',12)
        def streamer(u,v):
            return (-.744+.148*sin(8*u+v),9.966-.344*u-.196*v+.139*sin(6.88*u),-2.457-3.943*u+.214*v)
        if f>0:hanging(s,streamer,3,18,lambda i,j:tint(red,.967+.166*sin(.613*j+1.11*i)))
    s.use('root')


def carriage(s):
    """Painted display silhouettes. All metallic props are solid ornamental shells."""
    early=s.key=='bombard'
    brasswork=s.key=='cannon'
    field=not (early or brasswork)
    gilt=enamel('bf9858','8b683a',metal=.798)
    bronze=enamel('827769','706d66','817e77',metal=.714)
    sage=enamel('717457','535139',metal=.511)
    hue=sage if field else '7b5741' if brasswork else '866344'
    rim='989277' if field else hue
    radius=1.611 if field else 1.979 if brasswork else 1.858
    axle(s,.513,radius,1.922 if early else 1.471,rim,14 if field else 10)
    if not field:
        for f in [-1,1]:
            x=.973*f
            timber(s,(x,1.677,-1.647),(.429,.915,6.471),hue,(-.316,0,0))
            for z in [-4.327,-3.681,-.876,.98]:
                h=1.677+.328*(z+1.647)
                shell(s,(x,h,z),(.504,1.013,.394),BAND,(-.316,0,0),.136)
                jewel(s,(x+f*.252,h,z),(f,0,0),.131,iron,brass)
            y=2.74 if early else 3.059
            outline=[(-2.546,-1.235),(-1.481,.092),(-.922,.132),(-.475,.47),
                     (.967,.438),(1.144,.22),(1.071,-.291),(-.72,-.816)]
            plate(s,(x*1.044,y,0),[(u*f,v) for u,v in outline],.183,hue,(0,-pi/2*f,0),.033,.046)
            jewel(s,(x*1.245,y+.22,.177),(f,0,0),.296,BAND,GOLD,8)
        for i,z in enumerate([-4.622,-3.206,-2.509,.899]):
            timber(s,(0,1.677+.334*(z+1.647),z),(2.343,.585,.553),BAND if i==0 else hue,(-.316,0,0))
    else:
        for f in [-1,1]:
            x=f*.877
            shell(s,(x,1.075,-2.657),(.349,.568,6.996),sage,(-.251,0,0),.119,curve=.158)
            shell(s,(x,.317,-5.824),(.571,.498,.701),BAND,(-.121,0,0),.137)
            for i in range(7):
                z=-5.105+.714*i
                h=1.076+.257*(z+2.657)
                jewel(s,(x+.193*f,h,z),(f,0,0),.122,'817957',BAND)
            plate(s,(x*.894,2.229,-.029),[(-.593,-.369),(-.84,.554),(-.632,.817),(.797,.868),
                (1.067,-.281)],.233,sage,(0,-.642*f,0),.054,.061)
        shell(s,(0,2.061,.254),(2.522,.655,2.817),'535139',cut=.138,curve=.24)
    if field:
        for f in [-1,1]:
            for y in [1.693,1.978,2.233]:
                spindle(s,(.763*f,y,.114),(.991*f,y,.114),.207,'504c3e',n=14)
            for z in [-4.419,-3.012,-1.407]:
                h=1.073+.257*(z+2.657)
                shell(s,(.88*f,h,z),(.431,.641,.216),'4d503d',(-.251,0,0),.171,curve=.202)
                jewel(s,(1.106*f,h,z),(f,0,0),.116,brass,BAND)
    else:
        for f in [-1,1]:
            for g in [-1,1]:
                x=.974*f+.219*g
                for h in [-.222,.216]:
                    s.line([(x,h+1.677+.327*(v+1.647)+.04*sin(i*2.376),v)
                            for i,v in enumerate(-4.512+j*.432 for j in range(12))],.022,tint(hue,.743),7)
            jewel(s,(f*1.192,1.185,-3.227),(f,0,0),.193,BAND,iron,6)
    y=3.297 if early else 3.557 if brasswork else 2.644
    s.joint('pivot','root',(0,y,.266))
    def p(z):return (0,y+.114*(z-.266),z)
    if early:
        paint=bronze
        profile=[(-2.537,.449),(-2.277,.666),(-1.65,.763),(-.799,.973),(3.336,1.114),(4.011,1.157),(4.264,1.222)]
    elif brasswork:
        paint=gilt
        profile=[(-2.445,.074),(-2.214,.209),(-1.927,.172),(-1.647,.533),(-1.382,.595),(-.77,.614),
                 (1.943,.412),(4.064,.379),(4.874,.526)]
    else:
        paint='717457'
        profile=[(-1.82,.323),(-1.524,.397),(.878,.349),(1.923,.23),(5.538,.186),(5.834,.197)]
    for (z,r),(z1,r1) in zip(profile,profile[1:]):spindle(s,p(z),p(z1),r,paint,r1,n=34,roll=.052)
    for index,(z,r) in enumerate(profile):
        if index==0:continue
        trim='817e77' if early else '8b683a' if brasswork else '535139'
        spindle(s,p(z-.059),p(z+.078),1.081*r,trim,n=30)
        if not s.low and index%2==0:
            spindle(s,p(z-.193),p(z-.135),r*1.035,paint,n=31)
    z,r=profile[-1]
    spindle(s,p(z+.064),p(z+.102),.758*r,'1a1817',n=22)
    if early:
        for z in [-1.718,1.794]:
            for f in [-1,1]:
                x=.777*f
                pt=V(p(z))+V((x,.387,0))
                s.line([pt,pt+V((0,.34,.12)),pt+V((.047*f,.37,.45)),pt+V((0,0,.537))],.09,BAND,9)
            spindle(s,p(z-.113),p(z+.113),1.156 if z>0 else .912,BAND,n=31)
    if brasswork:
        s.use('root')
        for f in [-1,1]:
            x=.729*f
            shell(s,(x,3.219,.158),(.479,.844,.627),hue,cut=.221,curve=.224)
            shell(s,(x,3.601,.136),(.518,.116,.781),BAND,cut=.211)
            for z in [-.126,.364]:
                s.orb((x,3.696,z),(.068,.056,.081),brass,12)
    if field:
        s.use('root')
        plate(s,(0,2.664,-.659),[(-.853,-.736),(-.853,.736),(-.651,.991),(.619,.992),(.827,.774),(.883,-.73)],
              .071,sage,(.261,0,0),.023,.026)
        for x in (-.613,0,.613):spindle(s,(x,3.367,-.412),(x,4.061,-.42),.021,BAND,n=6)
    s.use('root')
