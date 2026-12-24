"""Period silhouettes from the vehicle miniatures on the local sheets."""
from forge import *

TYRE='292826'
SHOE=enamel('514d41','373735','45433b',metal=.556)
HATCH=enamel('4d4a39','837957','58543f',metal=.451)
LENS=enamel('203235','43514e','a0b4ac',metal=.772)
STRIPE=enamel('948963','8c805d','b6a578','8b815a','9a906b','989476',metal=.352,finish=70)
MOSS=enamel('5b5f50','545748','737761','6f6b43','736b3e','58563d',metal=.479)

# Lower-sheen paint for large areas; keep the hard highlights on the rims.
# Hull, turret, trim, shadow, wheel face. Register only for the current build.
LIVERY={
    'tank':        ('4e613b','829451','b5b977','293727','899154'),
    'modernarmor': ('997447','ccb282','ead19b','554534','ad996e'),
    'mechanized':  ('385958','699387','adbea2','23363b','799184'),
    'rocketartillery': ('354657','627885','c8b68e','212d38','657887'),
}
IVORY='f6e5b9'
GASKET='22282a'

def road_wheel(s,o,f,k,r,track):
    """One continuous turned rim from the back of the tyre to the hub cap."""
    hue,paint,trim,shade,rim=LIVERY[s.key]
    a=V((f,0,0))
    size=.805 if track else .672
    # Broad bead, light steel lip, deep dish and stepped hub. The radial
    # colour breaks carry to the field model without overlapping discs.
    rings=[(-k,.86,TYRE),(-k*.74,1,TYRE),(.76*k,1,TYRE),(k,.879,'393737'),
           (k,size,TYRE),(k+.035,size-.02,trim),(k+.053,size-.09,rim),
           (k+.024,size-.15,shade),(k+.04,.34,rim),(k+.103,.26,paint),
           (k+.114,.206,GASKET),(k+.146,.161,trim)]
    n=(12 if track else 16) if s.low else (32 if track else 40)
    start=len(s.xyz)
    for j,(off,scale,c) in enumerate(rings):
        for i in range(n):
            t=tau*i/n
            s.point(o+a*off+V((0,cos(t),f*sin(t)))*r*scale,c)
        if j:
            for i in range(n):
                u=start+(j-1)*n+i;v=start+(j-1)*n+(i+1)%n
                s.faces.append((u,v,v+n,u+n))
    s.faces.append(tuple(reversed(range(start,start+n))))
    s.faces.append(tuple(range(len(s.xyz)-n,len(s.xyz))))
    if not track:
        count=16 if s.low else 28
        for i in range(count):
            t=i*tau/count
            u=V((0,cos(t),sin(t)))
            # Keep the rounded tyre shoulders clear of the recessed hubs.
            for e in ([0] if s.low else [-1,1]):
                rot=Euler((t,0,0)).to_matrix()@Euler((0,.34*e,0)).to_matrix()
                s.box(o+a*(k*.43*e)+u*(r-.024),(.53 if s.low else .31,.081,.17 if s.low else .117),
                      '393838',rot.to_euler(),.09)
    if s.low:return
    for radius,off,color in ((size-.04,.052,trim),(.268,.103,shade),(.161,.147,rim)):
        s.line([o+a*(k+off)+V((0,cos(tau*i/n),sin(tau*i/n)))*r*radius for i in range(n+1)],
               .017,color,5)
    for i in range(8):
        t=tau*i/8
        p=o+a*(k+.028)+V((0,cos(t),sin(t)))*r*(size-.194)
        s.rod(p,p+a*.032,r*.075,GASKET,n=9)
        p=o+a*(k+.061)+V((0,cos(t+.39),sin(t+.39)))*r*.308
        s.rod(p,p+a*.043,.042,'b5a17a',n=6)

def axle(s,order,z,r,span,paint,track=False,tyres=.589,up=0):
    h=r+.024+up
    if not track:
        spindle(s,(-span,h,z),(span,h,z),.167,SHOE,n=14)
    for f in (-1,1):
        o=V((span*f,h,z));axis=V((f,0,0))
        k=tyres/2
        s.joint('wheel'+str(order)+('L' if f<0 else 'R'),'root',o)
        if s.key in LIVERY:
            road_wheel(s,o,f,k,r,track)
            continue
        spindle(s,o-axis*k,o+axis*k,r,TYRE,n=21 if track else 34,roll=.226 if not track else .135)
        spindle(s,o+axis*k*.876,o+axis*(k+.043),r*(.78 if track else .65),paint,n=25)
        spindle(s,o+axis*(k+.027),o+axis*(k+.051),r*.593,HATCH,n=24)
        spindle(s,o+axis*(k+.036),o+axis*(k+.082),r*.504,paint,n=18)
        spindle(s,o+axis*(k+.071),o+axis*(k+.122),r*.292,SHOE,n=16)
        spindle(s,o+axis*(k+.118),o+axis*(k+.144),r*.216,paint,n=15)
        # Worn concentric rings pick out the recessed face in profile.
        # All paint and relief share the wheel's local transform.
        radius=.773 if track else .641
        spindle(s,o+axis*(k+.026),o+axis*(k+.047),r*radius,'4c4537',r*(radius-.013),n=18)
        spindle(s,o+axis*(k+.045),o+axis*(k+.054),r*(radius-.051),paint,n=18)
        if s.low:continue
        for size,off,c in ((.503,.079,'94866b'),(.207,.14,'746750')):
            s.line([o+axis*(k+off)+V((0,cos(j*tau/22),sin(j*tau/22)))*size*r
                    for j in range(23)],.013,c,5)
        if not track:
            for size,off in [(.706,.009),(.848,.001)]:
                s.line([o+axis*(k+off)+V((0,cos(j*tau/36),sin(j*tau/36)))*size*r
                        for j in range(37)],.017,'514b40',5)
        for i in range(0 if s.key=='ambulance' else 7):
            t=tau*i/7
            u=V((0,cos(t),sin(t)))
            p=o+axis*(k+.084)+u*r*.403
            s.rod(p,p+axis*.039,.044,steel,n=6)
            if track:
                p=o+axis*(k+.045)+u*r*.667
                s.rod(p,p+axis*.018,.054,'363429',n=6)
                a=t+.411
                u=V((0,cos(a),sin(a)))
                p=o+axis*(k+.091)+u*r*.412
                s.rod(p-axis*.039,p+axis*.013,.095*r,'322f2b',n=9)
            if track and i==0:
                for radius,off,c in [(.913,k-.012,'524d42'),(.744,k+.038,'b4a373'),(.536,k+.081,'49433b')]:
                    s.line([o+axis*off+V((0,cos(j*tau/34),sin(j*tau/34)))*radius*r for j in range(35)],.019,c,6)
        if not track:
            for i in range(29):
                a=i*tau/29
                u=V((0,cos(a),sin(a)))
                # The shoulder blocks follow the same circular rolling surface.
                for sign in [-1,1]:
                    p=o+axis*tyres*sign*.216+u*(r-.013)
                    basis=Euler((a,0,0)).to_matrix()@Euler((0,.329*sign,0)).to_matrix()
                    s.box(p,(tyres*.456,.062,.131*r),'383734',basis.to_euler(),.051)
            if s.key=='ambulance':
                for off,w in [(k+.016,.886),(k+.031,.754),(k+.071,.593)]:
                    s.line([o+axis*off+V((0,cos(i*tau/36),sin(i*tau/36)))*w*r for i in range(37)],.021,'474644' if w>.625 else 'aa956b',7)
                for i in range(8):
                    a=i*tau/8
                    p=o+axis*(k+.092)+V((0,cos(a),sin(a)))*r*.391
                    spindle(s,p,p+axis*.022,.091,'443f33',n=9)
                    spindle(s,p+axis*.023,p+axis*.057,.056,'bdac87',n=8)
    s.use('root')

def tread(s,w,length,paint,count=6,r=.586,old=False):
    """One pair of rigid shoes per joint. A link travels on two flats and two arcs."""
    half=length*.5
    span=half-.849
    end=.762
    base=.136
    perimeter=4*span+tau*end
    links=round(perimeter/.314)
    pitch=perimeter/links
    travel=round(tau*r/pitch)
    r=travel*pitch/tau
    s.tracks=dict(span=span,radius=end,base=base,links=links,travel=travel)
    cleat=enamel('756d5f',metal=.306) if s.key in LIVERY else SHOE
    for i in range(count):
        z=span*(2*i/(count-1)-1)
        axle(s,i,z,r,w,paint,True,.596,base+end-r-.024)
    for i in range(links):
        t=i*pitch
        if t<2*span:
            z,y,q=t-span,base,0
        elif t<2*span+pi*end:
            q=-(t-2*span)/end
            z,y=span-end*sin(q),base+end*(1-cos(q))
        elif t<4*span+pi*end:
            z,y,q=3*span+pi*end-t,base+2*end,-pi
        else:
            q=-pi-(t-4*span-pi*end)/end
            z,y=-span-end*sin(q),base+end*(1-cos(q))
        s.joint('link'+str(i),'root',(0,y,z))
        turn=Euler((q,0,0)).to_matrix()
        for f in (-1,1):
            def point(u,v,t=0):return V((f*w,y,z))+turn@V((f*u,v,t))
            s.box(point(0,0),(.878,.139,pitch*.968),'353536',(q,0,0),.123)
            s.box(point(0,-.091),(.923,.079,pitch*.429),cleat,(q,0,0),.107)
            if s.low:continue
            s.rod(point(.422,-.006,.119),point(.479,-.006,.119),.066,'807869',n=8)
            s.rod(point(.463,-.006,.119),point(.489,-.006,.119),.034,'433f38',n=7)
            s.box(point(0,.034,-.12),(.628,.097,.079),SHOE,(q,0,0),.115)
            for edge in [-1,1]:
                s.box(point(.267*edge,-.102),(.173,.052,pitch*.623),'514f49',(q,0,0),.105)
    s.use('root')
    for f in (-1,1):
        x=w*f
        if not old:
            shell(s,(x,1.948,-.026),(1.074,.359,length-.109),paint,cut=.246,taper=.88,curve=.149)
        else:
            shell(s,(x,1.873,-.023),(1.174,.161,length-.42),paint,cut=.218,curve=.199)
            for g in [-1,1]:
                shell(s,(x,1.831,(half-.405)*g),(1.15,.164,1.067),paint,(.403*g,0,0),.149,curve=.189)
        if s.low:continue
        # A narrow folded lip catches the sun above the exposed wheels.
        for h,c in [(1.839,'3a3831'),(1.909,'968866')]:
            s.line([(x+.561*f,h-.163,-half+.182),(x+.576*f,h,-half+.495),
                    (x+.576*f,h,half-.535),(x+.546*f,h-.174,half-.192)],.034,c,7)
    s.use('root')

def form(s,rings,hue,n=28,flat=.317):
    """Follow a chamfered outline, preserving flat faces between rolled edges."""
    if flat>.726:
        def warp(x,y,z,t,i):
            h,w,d,a=rings[i]
            return (w*signed(cos(t),flat),y,a+d*signed(sin(t),flat))
        s.loft(rings,hue,n,warp=warp)
        return
    bevel=min(.472,max(.117,flat*.719))
    cut=1-bevel
    points=[(1,cut),(cut,1),(-cut,1),(-1,cut),(-1,-cut),(-cut,-1),(cut,-1),(1,-cut)]
    rim=[]
    for i,p in enumerate(points):
        for delta in ([0] if s.low else [-1,0,1]):
            q=points[(i+delta)%8]
            r=.017/max(.18,math.dist(p,q)) if delta else 0
            rim.append(tuple(x+(u-x)*r for x,u in zip(p,q)))
    rows=[]
    for i,p in enumerate(rings):
        for delta in ([0] if s.low else [-1,0,1]):
            k=i+delta
            if not 0<=k<len(rings):continue
            q=rings[k];r=.041/max(.122,math.dist(p,q)) if delta else 0
            rows.append(tuple(x+(u-x)*r for x,u in zip(p,q)))
    start=len(s.xyz)
    def warp(x,y,z,t,i):
        h,w,d,a=rows[i]
        u,v=rim[round(t*len(rim)/tau)%len(rim)]
        return w*u,h,a+d*v
    s.loft(rows,hue,24,warp=warp)
    if not s.low:
        for j in range(len(rows)):
            for k in range(24):
                if k%3==1 or j%3==0:s.edge[start+j*24+k]=133 if k%3==1 else 95

def casing(s,p,size,rot,color,fasteners=4):
    """Inset border, stippled edge and flush fasteners on a single panel."""
    origin=V(p);w,h,d=size
    frame=Euler(rot).to_matrix()
    def local(x,y,z):return origin+frame@V((x*w,y*h,z*d))
    s.box(origin,size,'383831',rot,.117)
    s.box(local(0,.392,0),(w*.963,h*.734,d*.949),color,rot,.178)
    if s.low:return
    x=.448;z=.422
    for a,b in [(-x,-z),(x,-z),(x,z),(-x,z)][:fasteners]:
        s.rod(local(a,.662,b),local(a,.799,b),.037,'a89975',n=8)
    s.line([local(-.467,.742,.444),local(-.467,.756,-.393)],.014,'a39170',5)

def glacis(s):
    """One folded glacis and a recessed vision block, in the plane of the bow."""
    old=s.key=='tank'
    carrier=s.key=='mechanized'
    hue,paint,trim,shadow,_=LIVERY[s.key]
    if old:
        y,z,angle,w,h=2.234,3.16,.42,1.14,.689
    elif carrier:
        y,z,angle,w,h=2.764,3.76,.531,1.25,.741
    else:
        y,z,angle,w,h=2.599,4.11,.411,1.33,.629
    rot=(angle-pi/2,0,0)
    basis=Euler(rot).to_matrix()
    def at(x,t,d):
        return V((0,y,z))+basis@V((x,t,d))
    apron=[(-w,-.53*h),(-.79*w,-h),(.79*w,-h),(w,-.53*h),
           (.92*w,.71*h),(.69*w,h),(-.69*w,h),(-.92*w,.71*h)]
    plate(s,at(0,0,0),apron,.143,shadow,rot,.012,.043)
    plate(s,at(0,0,.085),[(.972*x,.953*t) for x,t in apron],.104,paint,rot,.014,.055)
    # The stencil follows the clipped nose instead of sitting on two raised boxes.
    if old:
        for f in (-1,1):
            s.panel([at(x*f,t,.165) for x,t in [(.712,.39),(.914,.28),(.732,-.419),(.51,-.419)]],IVORY)
    else:
        for f in (-1,1):
            s.panel([at(x*f,t,.162) for x,t in [(0,-.545),(1.087,.023),(1.031,.279),(0,-.266)]],IVORY)
    # The lip of the brow overhangs a single inset slit.
    width=.94 if old else 1.27 if carrier else .841
    shell(s,at(0,.333,.179),(width,.459,.249),shadow,rot,cut=.232,curve=.325)
    glass=enamel('4798a0',metal=.677,finish=225)
    s.box(at(0,.199,.286),(width*.828,.153,.062),glass,rot)
    s.box(at(0,.413,.329),(width*1.013,.361,.103),hue,rot,.287)

def wheel_brows(s,f,centers):
    """Fixed flared mudguards folded over the four moving tyres."""
    hull,paint,trim,shadow,_=LIVERY[s.key]
    for z in centers:
        # A single bent strip with a dark return and a contrasting rolled lip.
        # The outboard edge clears the shoulders even when the wheels spin.
        for radius,depth,color in ((1.032,.118,shadow),(1.129,.068,paint)):
            rim=[(f*2.593,.941+radius*cos(a),z+radius*sin(a))
                 for a in (-1.014,-.693,-.397,.397,.693,1.014)]
            for p,q in zip(rim,rim[1:]):
                a,b=V(p),V(q)
                angle=math.atan2(a.y-b.y,b.z-a.z)
                s.box((a+b)*.5-V((f*.139,0,0)),(.354,depth,(a-b).length+.032),
                      color,(angle,0,0))
            if radius>1.1:s.line(rim,.041,trim,7)
        if not s.low:
            for g in (-1,1):
                p=V((f*2.618,1.747,z+g*.699))
                s.rod(p-V((f*.095,0,0)),p+V((f*.041,0,0)),.047,trim,n=6)

def skirt(s,f):
    """Overlapping ceramic leaves; one continuous two-colour desert pattern."""
    _,paint,trim,shadow,_=LIVERY[s.key]
    rot=(0,f*pi/2,0)
    for i in range(6):
        z=-3.883+i*1.557
        outline=[(-.752,.518),(.752,.518),(.752,-.279),(.531,-.529),(-.601,-.529),(-.752,-.376)]
        plate(s,(f*2.791,1.756,z),outline,.268,shadow,rot,.008,.024)
        plate(s,(f*2.827,1.756,z),[(a*.978,b*.923) for a,b in outline],
              .087,paint,rot,.012,.034)
        # Carry the dune silhouette from one tile to the next over the seams.
        heights=(.16,-.08,.317,.089,-.217,.236,-.094)
        s.panel([(f*2.884,1.756+b,z+a) for a,b in [
            (-.67,heights[i]),(.67,heights[i+1]),(.67,-.246),
            (.49,-.436),(-.49,-.436),(-.67,-.249)]],'835431')
        for g in (-1,1):
            s.box((2.856*f,2.154,z+g*.454),(.103,.146,.246),shadow)
            if not s.low:s.rod((f*2.893,2.154,z+g*.454),(f*2.913,2.154,z+g*.454),.048,trim,n=6)
        if i==4:
            for g in (-1,1):
                s.panel([(f*2.901,1.752+b*g,z+a) for a,b in
                         [(-.491,.348),(-.191,.348),(.414,0),(.092,0)]],IVORY)

def fittings(s,hue,w,floor,d):
    """Painted skirting, deck plates, grab loops and corner lamps."""
    old=s.key=='tank';carrier=s.key=='mechanized';wide=s.key=='modernarmor'
    pack=s.key=='rocketartillery'
    y=floor
    trim=enamel('746b57','725d4c','a69c7e',metal=.632)
    shade='393c35'
    armor=s.key in LIVERY and not pack
    if armor:_,paint,rim,shade,_=LIVERY[s.key]
    for f in (-1,1):
        if old:
            # Packed canvas above the rear wheels, folded over the leather belts.
            p=V((f*1.838,2.149,-2.841))
            spindle(s,p-V((0,0,.896)),p+V((0,0,.791)),.295,'8d5036',.274,n=23)
            for z in [-.674,-.315,.513]:
                spindle(s,p+V((0,0,z)),p+V((0,0,z+.095)),.312,hide,.312,n=16)
            if not s.low:
                for i in range(5):
                    a=.311+i*.528
                    s.line([p+V((f*.288*sin(a+.013*cos(j)),.288*cos(a),-.803+.196*j)) for j in range(9)],
                           .022,tint('ad6846',.92+.132*sin(i*3.16)),5)
            casing(s,(f*1.852,2.078,-1.263),(.449,.58,1.027),(0,0,-1.571*f),'615143')
            for z in (.276,1.823,2.987):
                casing(s,(1.951*f,1.951,z),(.402,.079,1.026),(0,0,0),hue)
            s.line([(1.347*f,2.627,1.877),(1.48*f,2.12,3.387),(1.424*f,1.119,4.075)],.055,HATCH,8)
        else:
            x=2.574 if carrier else 2.723
            if carrier:
                for i in range(5):
                    z=-3.461+i*1.497
                    casing(s,(f*2.506,2.209,z),(.974,.14,1.473),(0,0,-1.307*f),paint if i!=2 else shade)
                    if i in (1,3):s.line([(2.062*f,2.839,z-.24),(2.405*f,2.999,z-.212),
                                         (2.405*f,2.999,z+.232),(2.062*f,2.839,z+.261)],.029,HATCH,7)
                for z in (-3.357,-1.704,.208):
                    casing(s,(1.767*f,3.228,z),(.469,.079,1.297),(0,0,-.071*f),hue)
            elif not wide and not pack:
                for i in range(5):
                    z=-3.72+i*1.783
                    casing(s,(2.553*f,2.322,z),(.752,.207,1.734),(0,0,-1.441*f),hue)
                    casing(s,(2.184*f,2.892,z),(.641,.104,1.682),(0,0,-.083*f),hue)
            else:
                for i in range(6):
                    z=-3.736+i*1.386
                    casing(s,(f*2.388,2.731,z),(.541,.107,1.374),(0,0,-.456*f),hue)
                if wide:
                    skirt(s,f)
            if not s.low:
                for i in range(4):
                    z=-3.343+1.753*i
                    for j in (-1,1):
                        s.orb((f*(x-.029),2.211,z+.604*j),(.042,.058,.056),trim,9)
            if not armor:
                casing(s,(f*.628,2.586,4.109),(1.296,.109,1.19),(.411,0,0),hue)
                if not s.low:
                    for g in [-1,1]:
                        xx=f*(.604+.42*g)
                        s.line([(xx,2.824,3.756),(xx,2.936,3.777),(xx,2.847,4.034),
                                (xx,2.694,4.042)],.026,trim,7)
            casing(s,(f*.474,y-.029,d-2.073),(.904,.107,1.086),(.054,0,0),hue)
            if pack:
                for k in range(7):
                    z0=d-2.216+.116*k
                    s.box((f*.482,y+.067,z0),(.703,.078,.07),shade,(.133,0,0))
            rail=.062 if armor else .047
            s.line([(f*(w+.412),1.786,d-.078),(f*(w+.461),2.352,d-.19),
                     (f*(w+.247),2.752,d-1.071),(f*(w+.087),y,d-1.812)],rail,rim if armor else 'a69c7e',7)
            if not carrier:
                casing(s,(f*1.669,2.89,-3.408),(.761,.135,1.375),(0,0,0),hue)
        if s.low:continue
        # Headlights are hooded, with a narrow amber edge and cool glass.
        x=f*(w-.52);h=floor-.672;v=d-.019
        spindle(s,(x,h,v-.218),(x,h,v),.198,'353733',.183,n=18)
        spindle(s,(x,h,v),(x,h,v+.034),.157,'a69c7e',.158,n=18)
        s.orb((x,h,v+.018),(.124,.128,.067),'d2c692',20)
        s.orb((x-.042,h+.042,v+.086),(.039,.033,.012),'ece5cb',10)
        s.orb((x+.216*f,h-.136,v-.024),(.057,.064,.075),'bd5d36',12)
        if carrier:shell(s,(f*(w-.442),1.788,-d+.321),(.613,.421,.41),HATCH,cut=.167)
        for z in [-d+.164,-d+.318]:
            s.rod((f*(w-.425),1.479,z),(f*(w-.425),1.873,z),.052,HATCH,n=7)

def louvre(s,p,dims,c,amount=10):
    x,y,z=p;w,h,d=dims
    shell(s,p,dims,SHOE,cut=.168,curve=.223,steps=16)
    if s.low:return
    for i in range(amount):
        t=z+d*((i+.5)/amount-.5)
        s.box((x,y+h*.47,t),(w*.943,.041,d*.671/amount),c,(.249,0,0),.032)

def antenna(s,p,h):
    x,y,z=p
    spindle(s,p,(x,y+.136,z),.141,HATCH,n=14)
    if not s.low:
        s.rod((x,y+.124,z),(x,y+h,z-.105),.028,SHOE,.013,7)
        s.orb((x,y+h,z-.105),(.027,.051,.031),'857f71',8)


def lookout(vehicle,x,y,z):
    """The hatch rim is a fixed hand rest. The neck and arms move separately."""
    from people import face
    from portrait import nape
    from hands import arm,hand
    from ensemble import compose
    heavy=vehicle.key=='modernarmor'
    s=Sculpt('crewchief' if heavy else 'driver',vehicle.low)
    s.joint('chest','root',(0,5.191,0))
    hue='5b604b' if heavy else '857554'
    shirt='393e34' if heavy else '56513a'
    skin='ad704b' if heavy else 'c08358'
    s.loft([(4.589,.905,.681),(5.391,1.075,.721),(6.054,1.164,.767),
            (6.869,1.286,.819),(7.369,1.284,.695),(7.659,1.086,.516),
            (7.831,.627,.486),(7.906,.434,.409)],hue,32,.023)
    s.loft([(7.526,.717,.593),(7.671,.66,.542),(7.911,.55,.479)],shirt,26,.023,
           warp=lambda x,y,z,q,j:(x,y-.348*max(0,z),z))
    for f,side in [(-1,'L'),(1,'R')]:
        s.use('chest')
        s.line([(f*.733,7.674,-.427),(f*.772,7.775,.121),(f*.79,7.559,.527),
                (f*.733,7.18,.717),(f*.573,6.441,.804),(f*.589,5.554,.713)],.103,shirt,9)
        shell(s,(f*.649,6.828,.833),(.291,.239,.082),HATCH,(0,.19*f,-.133*f))
        s.line([(f*.403,7.812,.319),(f*.32,7.44,.632),(.098*f,7.211,.843)],.049,'ac965d',7)
        shell(s,(f*.717,6.193,.647),(.722,.751,.394),tint(hue,.717),(0,f*.399,0))
        shell(s,(f*.734,6.441,.766),(.734,.266,.321),hue,(0,f*.399,0))
        s.joint('arm'+side,'chest',(f*1.197,7.237,.019))
        wrist=arm(s,side,f,f*1.477,hue,skin,False,False,'jacket',False,1,hue)
        hand(s,side,f,'team',skin,wrist)
    s.use('chest')
    face(s,'flightcap',skin,'34231e',hue,shirt)
    s.use('head')
    nape(s,skin)
    lid='4b5642' if heavy else '725d39'
    s.loft([(9.088,.733,.823,-.067),(9.228,.792,.867,-.059),
            (9.503,.804,.854,-.056),(9.752,.666,.717,-.064),
            (9.941,.386,.446,-.077),(9.983,.183,.228,-.076)],lid,34,.013,
            warp=lambda x,y,z,q,j:(x,y+.162*z*max(0,1-j/4),z))
    s.loft([(9.092,.762,.844,-.076),(9.169,.802,.892,-.061)],'2e3029',34,
           warp=lambda x,y,z,q,j:(x,y+.158*z,z))
    for f in [-1,1]:
        spindle(s,(.559*f,8.922,-.021),(.861*f,8.922,-.021),.348,'2d2824',.321,n=19)
        spindle(s,(.825*f,8.922,-.021),(.93*f,8.922,-.021),.261,HATCH,.231,n=18)
        shell(s,(.343*f,9.504,.739),(.703,.427,.219),'322f26',(.03,.381*f,0),.243,curve=.577)
        shell(s,(.353*f,9.526,.797),(.622,.335,.224),LENS,(.03,.382*f,0),.332,curve=.677)
        s.line([(.719*f,8.936,.124),(.527*f,8.539,.289),(.082*f,8.116,.39)],.042,hide,7)
    s.line([(-.928,8.917,.051),(-.843,8.673,.356),(-.551,8.431,.753),(-.14,8.46,.76)],.034,'211e1c',8)
    s.orb((-.141,8.452,.761),(.137,.087,.093),'2d2926',12)
    compose(vehicle,s,'cab',(x,y-1.017,z),.248,'pivot')
    for f in [-1,1]:
        spindle(vehicle,(x+f*.463,y+.273,z+.283),(x+f*.463,y+.561,z+.431),.043,HATCH,n=9)
    vehicle.rod((x-.49,y+.558,z+.429),(x+.49,y+.558,z+.429),.033,'655443',n=11)


def overlook(s,p,r,c):
    x,y,z=p
    for j,(w,d,color) in enumerate([(1,.091,SHOE),(.989,.128,c),(.902,.138,HATCH),(.734,.069,c)]):
        t=y+j*.096
        spindle(s,(x,t,z),(x,t+d,z),r*w,color,n=25)
    if s.low:return
    for i in range(11):
        a=tau*i/11
        s.orb((x+r*.865*cos(a),y+.321,z+r*.865*sin(a)),(.048,.03,.046),steel,8)
    shell(s,(x,y+.398,z),(.128,.113,r*.823),HATCH,cut=.231,steps=12)

def cupola(s,p,r,c,crew=False):
    x,y,z=p
    _,paint,trim,shade,_=LIVERY[s.key]
    for j,(w,d,color) in enumerate([(1,.121,GASKET),(.969,.128,trim),(.914,.139,shade),(.716,.083,c)]):
        t=y+j*.096
        spindle(s,(x,t,z),(x,t+d,z),r*w,color,n=36 if s.low else 28)
    if crew:lookout(s,x,y,z)
    else:
        # Recessed split leaves, a bridge handle and the two hinge knuckles.
        for f in (-1,1):
            s.box((x+f*.278*r,y+.389,z),(.486*r,.088,.929*r),paint)
            s.rod((x+f*.621*r,y+.366,z-.254*r),(x+f*.621*r,y+.366,z+.254*r),.068,trim,n=10)
        s.line([(x+u*r,y+h,z) for u,h in [(-.294,.404),(-.294,.561),(.294,.561),(.294,.404)]],
               .056,GASKET,8)
    if s.key=='tank':
        for i in range(6):
            a=i*tau/6
            center=V((x,y+.232,z))+V((sin(a),0,cos(a)))*r*.923
            s.box(center,(.343,.142,.163),GASKET,(0,a,0))
    if s.low:return
    for i in range(11):
        a=tau*i/11
        s.orb((x+r*.865*cos(a),y+.321,z+r*.865*sin(a)),(.048,.03,.046),steel,8)

def bedding(s,p,w,color):
    """A thick roll of folded canvas; wide webbing survives the field reduction."""
    x,y,z=p
    spindle(s,(x-w/2,y,z),(x+w/2,y,z),.287,color,n=26,roll=.276)
    for f in (-1,1):
        u=x+f*w*.306
        spindle(s,(u-.072,y,z),(u+.072,y,z),.308,'473628',n=24)
        if not s.low:
            s.box((u,y+.293,z-.063),(.127,.062,.119),'b99863')
            spindle(s,(x+f*w*.497,y,z),(x+f*w*.516,y,z),.163,tint(color,.739),n=18)

def slats(s,p,width,length,paint,count=5):
    """Blades stand proud of a continuous dark well, also at field distance."""
    x,y,z=p
    s.box(p,(width,.119,length),GASKET)
    for j in range(count):
        v=z+((j+.5)/count-.5)*length*.923
        s.box((x,y+.064,v),(width*.916,.123,length*.493/count),paint,(.228,0,0))

def sun_badge(s,f,y):
    """Cast round turret boss, with a hand-painted eight-ray compass."""
    p=V((1.164*f,y+.576,.044))
    axis=V((f,0,0))
    for d,r,c in ((.196,.54,'38432a'),(.267,.477,IVORY),(.287,.405,'983c22')):
        spindle(s,p,p+axis*d,r,c,n=32,roll=.046)
    for j in range(8):
        a=tau*j/8
        s.panel([p+axis*.302+V((0,r*cos(t),r*sin(t))) for t,r in
                 [(a-.393,.153),(a,.379 if j%2==0 else .269),(a+.393,.153),(a,0)]],IVORY)

def wedge(s,f,y):
    """Two raked planes meeting at the ridge of a spaced turret cheek."""
    hue,paint,trim,shadow,_=LIVERY[s.key]
    # Sections run from the gun cradle to the outboard smoke dischargers.
    rows=[(.574,2.635),(1.372,2.269),(2.117,1.481)]
    for a,b in zip(rows,rows[1:]):
        def section(k):
            x,z=(v+(w-v)*k for v,w in zip(a,b))
            return [V((f*(x-.103),y+.217,z-.587)),V((f*x,y+.556,z)),
                    V((f*(x-.119),y+1.349,z-.548)),V((f*(x-.241),y+.918,z-1.003))]
        left,right=section(.014),section(.986)
        for i,c in enumerate((hue,paint,trim,shadow)):
            j=(i+1)%4
            s.panel([left[i],right[i],right[j],left[j]],c)
        for end in (left,right):s.panel(end,shadow)
        s.rod(left[1],right[1],.046,trim,n=7)
        if not s.low:
            for edge in (section(.117),section(.883)):
                p=edge[1].lerp(edge[2],.693)
                s.rod(p,p+V((f*.023,.031,.044)),.055,shadow,n=6)

def field_gear(s,y,old,carrier):
    """Mesh stowage basket, smoke canisters, paired optics and roof hardware."""
    # These pieces belong to the turret, including the basket floor. The
    # fender-mounted tools and spare tracks stay on the hull.
    hue,paint,trim,frame,_=LIVERY[s.key]
    ochre='c3944d'
    khaki=trim
    slate='323733'
    wool='ab794d' if old else '946447' if carrier else '867150'
    sky=enamel('347585',metal=.721,finish=222)
    extent=.934 if old else 1.218 if carrier else 1.728
    rear=-1.676 if old else -2.039 if carrier else -3.004
    bottom=y+.299
    shell(s,(0,bottom,rear),(extent*2,.149,1.171),frame,cut=.21,curve=.255,steps=12)
    for j in ([0,2] if s.low else range(3)):
        height=bottom+.176+j*.229
        s.line([(-extent,height,rear+.46),(-extent,height,rear-.513),
                (extent,height,rear-.513),(extent,height,rear+.46)],.056,frame,7)
    for i in range(7):
        x=extent*(i-3)/3
        s.rod((x,bottom,rear-.513),(x,bottom+.639,rear-.513),.058 if s.low else .044,frame,n=7)
    # Canvas rolls, dark leather bindings and two ribbed side cases.
    for j in range(2 if old else 3):
        x=(-.49+.981*j if old else (j-1)*.622)*extent
        z=rear-.079
        w=extent*(.819 if old else .549)
        shell(s,(x,bottom+.412,z),(w,.701,.732),wool if j!=1 else '7e7d5a',
              cut=.305,taper=.912,curve=.55,steps=14)
        for sign in [-1,1]:
            a=x+sign*w*.297
            s.line([(a,bottom+.413,z+.377),(a,bottom+.742,z+.231),(a,bottom+.784,z),
                    (a,bottom+.742,z-.23),(a,bottom+.412,z-.377)],.056,hide,6)
    if old:
        bedding(s,(0,y+1.262,-1.863),1.648,'bd814b')
    elif carrier:
        bedding(s,(0,y+1.261,-2.238),1.927,'ba7143')
    else:
        bedding(s,(.614,y+1.288,-3.203),1.904,'708063')
        casing(s,(-1.103,y+1.113,-2.981),(.995,.503,.853),(0,0,0),frame)
        slats(s,(0,y+1.431,-2.009),1.349,1.093,hue)
    for side in (-1,1):
        if not old:
            x=(1.317 if carrier else 1.948)*side
            for i in range(3):
                # Each tilted canister has a cap, gasket and coloured seal.
                p=V((x,y+.612,.608+.281*i))
                q=p+V((side*(.323+.034*i),.561-.046*i,.238))
                spindle(s,p,q,.148,frame,.125,n=11)
                spindle(s,p.lerp(q,.754),p.lerp(q,.855),.145,khaki,n=9)
                spindle(s,q,q+(q-p)*.051,.123,slate,.093,n=10)
            if not carrier:wedge(s,side,y)
        else:
            sun_badge(s,side,y)
            continue
        # Back the enamel marks with a dark tablet fitted to the cheek.
        x=(1.469 if carrier else 2.26)*side
        z=-.651
        h=y+.694
        s.box((x,h,z),(.186,.743,.989),frame)
        x+=.108*side
        for sign in [-1,1]:
            s.panel([(x,h+.291*sign,z-.351),(x,h+.291*sign,z-.068),
                     (x,h,z+.328),(x,h,z+.045)],IVORY)
    # Raised observation hood and twin blue prisms.
    x=.642 if old else -.686 if carrier else .728
    h=y+(1.014 if old else 1.061 if carrier else 1.39)
    z=.361 if old else .466 if carrier else .381
    shell(s,(x,h+.113,z),(.548,.433,.541),frame,cut=.23,taper=.861,steps=12)
    s.box((x,h+.235,z+.236),(.526,.236,.1),slate)
    for f in (-1,1):s.box((x+.118*f,h+.245,z+.294),(.19,.146,.05),sky)
    s.box((x,h+.371,z+.109),(.584,.078,.537),khaki)
    if old:
        # A hooded searchlight on a fork beside the rounded mantlet.
        p=V((-.843,y+1.123,.869))
        for side in (-1,1):
            q=p+V((side*.324,0,0))
            s.rod(q-V((0,.476,.107)),q,.066,frame,n=8)
        spindle(s,p-V((0,0,.311)),p+V((0,0,.182)),.299,hue,.352,n=22)
        jewel(s,p+V((0,0,.177)),(0,0,1),.346,trim,'f9cd76',6)
        s.box(p+V((0,.292,.158)),(.552,.084,.446),paint)
        # Separate collars distinguish the short cast mantlet from the barrel.
        shell(s,(0,y+.615,1.369),(1.435,.998,.648),paint,cut=.173,curve=.591)
        for d,r,c in [(1.675,.478,trim),(1.847,.43,frame),(4.876,.216,IVORY),(5.15,.203,IVORY)]:
            spindle(s,(0,y+.636,d),(0,y+.636,d+.16),r,c,n=21)
    elif carrier:
        # Slim stepped shroud and a tall offset sight above the angled nose.
        shell(s,(0,y+.658,1.951),(.797,.695,.673),frame,cut=.23,curve=.24)
        spindle(s,(0,y+.636,2.192),(0,y+.636,3.361),.216,paint,.165,n=18)
        for i in range(4):
            z=2.346+i*.237
            spindle(s,(0,y+.636,z),(0,y+.636,z+.099),.239,frame,n=14)
        # Hooded reconnaissance optics, one large prism and a small rangefinder.
        shell(s,(-.743,y+1.302,.642),(.747,.6,.696),hue,cut=.172,curve=.241)
        jewel(s,(-.747,y+1.324,.995),(0,0,1),.281,trim,'459db3',5)
        s.box((-.743,y+1.621,.719),(.806,.087,.854),frame)
        shell(s,(.789,y+1.246,.543),(.533,.634,.736),frame,cut=.149,curve=.26)
        s.box((.789,y+1.394,.923),(.428,.216,.063),sky)
        s.box((.789,y+1.561,.59),(.587,.129,.778),trim)
    elif not carrier:
        # Roof gun, cradle, ammunition tin and feed visible above the cupola.
        x=1.254;h=y+1.387
        spindle(s,(x,h-.417,.044),(x,h+.59,.044),.136,frame,.096,n=11)
        shell(s,(x,h+.619,.188),(.303,.291,1.003),slate,cut=.211,curve=.201,steps=10)
        spindle(s,(x,h+.644,.568),(x,h+.644,1.905),.064,iron,.048,n=10)
        spindle(s,(x,h+.644,1.801),(x,h+.644,1.971),.086,slate,n=9)
        shell(s,(x+.319,h+.466,.159),(.391,.409,.589),'6e6542',cut=.114,steps=10)
        for i in range(6):s.rod((x+.153+i*.054,h+.625+.126*sin(i*.57),.084),
                                (x+.153+i*.054,h+.625+.126*sin(i*.57),.324),.031,ochre,n=6)
        shell(s,(0,y+.689,2.241),(1.264,.997,.937),frame,cut=.154,curve=.213)
        spindle(s,(0,y+.636,2.47),(0,y+.636,3.291),.383,hue,.293,n=21)
        spindle(s,(0,y+.636,4.441),(0,y+.636,5.418),.306,frame,.261,n=21)
        for d in [4.431,5.341,6.535,6.891]:
            spindle(s,(0,y+.636,d),(0,y+.636,d+.168),.318 if d<6 else .218,
                    hue if d<6 else IVORY,n=21)
    s.use('root')
    # Towing eyes and the bow-mounted spare track shoes are fixed.
    front=4.039 if old else 3.913 if carrier else 4.494
    for side in (-1,1):
        center=V(((.941 if old else 1.134)*side,1.273,front))
        s.line([center+V((.191*cos(tau*j/11),.161*sin(tau*j/11),.107)) for j in range(12)],.059,iron,7)
        s.rod(center+V((0,0,-.516)),center+V((0,.154,.097)),.138,frame,n=9)
    if not carrier:
        h=1.751 if old else 1.819
        for i in range(5):
            x=(i-2)*.352
            s.box((x,h,front+.054),(.323,.637,.118),slate,(.176,0,0))
            for j in (-1,1):s.box((x,h+.169*j,front+.121-.031*j),(.344,.079,.058),frame)

def crown(s,old,carrier):
    hue,earth,trim,shade,_=LIVERY[s.key]
    y=2.562 if old else 3.013 if carrier else 2.826
    s.joint('pivot','root',(0,y,.214))
    spindle(s,(0,y-.139,.214),(0,y+.124,.214),1.471 if old or carrier else 1.979,HATCH,n=32)
    if old:
        form(s,[(y,.961,1.454,-.036),(y+.083,1.294,1.587,-.117),
                (y+.289,1.331,1.599,-.127),(y+.956,1.199,1.391,-.188),
                (y+1.086,1.016,1.213,-.144)],earth,n=34,flat=.798)
        for h,w,depth,c in [(y+.171,1.337,.086,shade),(y+.807,1.267,.177,IVORY)]:
            form(s,[(t,w,1.222*w,-.142) for t in [h,h+depth]],c,n=42,flat=.81)
        for i in range(19):
            a=tau*i/19
            v=V((signed(cos(a),.804),0,signed(sin(a),.804)))
            p=V((v.x*1.277,y+.605,-.132+v.z*1.512))
            if not s.low:s.rod(p-v*.099,p+v*.085,.047,brass,n=8)
        cupola(s,(-.194,y+1.022,-.227),.731,earth)
        antenna(s,(.748,y+.994,-.761),1.269)
        for f in [-1,1]:
            casing(s,(1.238*f,y+.524,.056),(.508,.096,.762),(0,.062*f,-1.401*f),earth)
            spindle(s,(.825*f,y+1.062,-.346),(.825*f,y+1.207,-.346),.144,HATCH,n=16)
            s.line([(.705*f,y+1.078,.537),(.676*f,y+1.181,.536),
                    (.266*f,y+1.179,.614),(.239*f,y+1.044,.629)],.043,'a39170',7)
    elif carrier:
        form(s,[(y,1.036,1.601,.041),(y+.301,1.412,1.906,.051),
                (y+.423,1.449,1.966,.047),(y+.921,1.29,1.781,-.192),(y+1.138,.932,1.363,-.343)],
             earth,24,.443)
        cupola(s,(.114,y+1.054,-.408),.663,earth,True)
        antenna(s,(-.86,y+.858,-1.134),1.697)
        for f in [-1,1]:
            for i in range(3):
                z=-1.457+i*.736
                casing(s,(f*1.383,y+.637,z),(.442,.133,.697),(0,0,-1.403*f),hue)
            s.line([(1.298*f,y+.857,-1.392),(1.392*f,y+1.069,-1.189),
                    (1.266*f,y+1.082,-.627),(1.228*f,y+.897,-.48)],.048,HATCH,7)
            casing(s,(.952*f,y+1.01,-.383),(.301,.089,1.176),(0,0,-.316*f),earth)
    else:
        form(s,[(y,1.644,2.33,-.27),(y+.161,2.003,2.904,-.286),(y+.396,2.217,2.931,-.371),
                (y+.815,2.058,2.807,-.456),(y+1.284,1.659,2.324,-.639),(y+1.418,1.521,2.083,-.641)],
             earth,28,.487)
        for f in [-1,1]:
            shell(s,(1.87*f,y+.751,-1.12),(.683,.897,3.612),shade,(0,.091*f,-.184*f),.124,curve=.283)
            for i in range(4):
                z=-2.618+.749*i
                s.box((2.087*f,y+.864,z),(.242,.114,.384),'615840')
                if not s.low:jewel(s,(2.168*f,y+.549,z),(f,0,0),.112,'837957',SHOE)
            antenna(s,(1.059*f,y+1.24,-1.651),1.542-.366*f)
            cupola(s,(.767*f,y+1.363,-.705),.658 if f<0 else .529,hue,f<0)
            for i in range(3):
                v=-2.587+i*.779
                casing(s,(2.126*f,y+.778,v),(.856,.142,.724),(0,-.108*f,-1.513*f),STRIPE)
                s.box((2.228*f,y+.972,v),(.112,.214,.466),SHOE)
            for i in range(2):
                casing(s,(f*1.209,y+1.374,-2.317+i*.561),(.74,.097,.528),(0,0,0),hue)
        shell(s,(-.647,y+1.671,.386),(.346,.549,.392),'837957')
        shell(s,(-.596,y+1.83,.55),(.252,.118,.152),LENS)
    z=.668;level=y+.636
    end=7.337 if not old and not carrier else 5.752 if old else 4.857
    spindle(s,(0,level,z),(0,level,2.221),.456 if not carrier else .327,earth,.37 if old else .316,n=22)
    spindle(s,(0,level,1.996),(0,level,end),.223 if not carrier else .144,shade,.164 if not carrier else .106,n=24)
    for i in [2.144,2.394,end-.274]:
        r=.296 if i<3 else .204
        if carrier:r*=.637
        spindle(s,(0,level,i),(0,level,i+.149),r,HATCH,n=18)
    spindle(s,(0,level,end-.323),(0,level,end),.245 if old else .166 if carrier else .217,hue,n=24)
    spindle(s,(0,level,end-.054),(0,level,end+.021),.168 if not carrier else .104,'151719',n=18,keep=True)
    field_gear(s,y,old,carrier)
    s.use('root')

def upper(s,kind):
    sam=kind=='sam'
    pack=kind=='rocketartillery'
    enamel('837c63','94876b',metal=.451,finish=70)
    y=2.817;hue='989476' if pack else '545748'
    s.joint('pivot','root',(0,y,0))
    spindle(s,(0,y-.113,0),(0,y+.115,0),1.917,hue,n=32)
    if pack:
        hue,paint,trim,shadow,_=LIVERY[s.key]
        amber=enamel('e89838',metal=.214)
        begin=len(s.xyz)
        shell(s,(0,3.332,-.417),(2.307,1.039,2.508),HATCH,cut=.117)
        for f in [-1,1]:
            x=f*.993
            shell(s,(x,4.687,-.918),(1.873,1.977,5.462),shadow,cut=.092,curve=.137)
            for i in range(4):
                z=-2.927+1.311*i
                tone=paint if i%2 else hue
                casing(s,(f*1.919,4.689,z),(1.71,.089,1.264),(0,0,-f*pi/2),tone)
                casing(s,(x,5.678,z),(1.748,.093,1.267),(0,0,0),tone)
                shell(s,(1.936*f,4.654,z-.649),(.142,1.966,.076),SHOE,cut=.233)
                if i!=2:
                    a=1 if i%2 else -1
                    s.rod((f*1.994,3.943,z-.549*a),(f*1.994,5.461,z+.549*a),.086,trim,n=8)
                if not s.low:
                    for g in (-1,1):
                        s.box((x+g*.648,5.744,z),(.137,.094,1.193),shadow)
            for v in [-3.311,1.454]:
                s.box((x,5.685 if s.low else 5.752,v),(1.956,.101,.314),amber)
                s.box((f*2.031,4.718,v),(.134,1.911,.314),amber)
            if not s.low:
                for i in range(5):
                    s.box((x,5.751,-2.013+.193*i),(1.023,.055,.103),shadow,(.228,0,0))
            for g in [-1,1]:
                z=1.794 if g>0 else -3.643
                outline=[(-.867,-.957),(.816,-.957),(.928,-.863),(.927,.869),
                         (.826,.955),(-.834,.956),(-.928,.864),(-.928,-.867)]
                plate(s,(x,4.686,z),outline,.162,hue,(0,0 if g>0 else pi,0),.012,.042)
                for dx in [-.437,.437]:
                    for dy in [-.451,.451]:
                        p=V((x+dx,4.686+dy,z+.081*g))
                        u=V((0,0,g))
                        spindle(s,p,p+u*.129,.437,trim,.409,n=26)
                        spindle(s,p+u*.076,p+u*.135,.367,ink,.356,n=26)
                        spindle(s,p+u*.129,p+u*.138,.291,'191915',n=22)
            for g in [-1,1]:
                v=.691*g-.512
                shell(s,(f*1.226,3.334,v),(.453,.696,.629),SHOE,cut=.156,curve=.235)
                jewel(s,(f*1.483,3.354,v),(f,0,0),.256,HATCH,'272520',8)
            casing(s,(f*1.861,4.16,-.412),(.867,.253,.957),(0,0,-f*pi/2),hue)
            shell(s,(f*1.932,3.636,-.379),(.324,.966,.329),hue,(-.241,0,.714*f),cut=.119)
        shell(s,(0,5.489,-.741),(.283,.197,5.105),SHOE,cut=.127)
        for i in range(begin,len(s.xyz)):
            x,h,z=vec(s.xyz[i])
            s.xyz[i]=blender((x,2.863+(h-2.863)*.927,z))
        return s.use('root')
    form(s,[(y,1.433,1.987,-.392),(y+.118,1.663,2.049,-.331),(y+.514,1.699,2.138,-.455),
            (y+1.175,1.416,1.692,-.626)],hue,27,.572 if not sam else .286)
    for f in [-1,1]:
        for k in range(3):
            v=-.446+(.827 if sam else .699)*(k-1)
            casing(s,(1.633*f,3.482,v),(.768,.144,.711),(0,0,-1.306*f),hue)
        shell(s,(1.538*f,3.412,-1.656),(.761,.671,1.014),MOSS,cut=.143,curve=.213)
        casing(s,(1.518*f,3.768,-1.642),(.719,.128,.86),(0,0,0),HATCH)
        s.line([(1.874*f,3.632,-1.849),(2.022*f,3.649,-1.813),(2.016*f,3.649,-1.464),
                (1.878*f,3.626,-1.46)],.043,SHOE,7)
        s.rod((1.493*f,3.066,-1.149),(1.427*f,3.919,-1.229),.081,'807a55',n=10)
    if sam:
        porcelain=enamel('9daeba','9caaae',metal=.492)
        for x in [-1.38,-.459,.459,1.38]:
            a=V((x,3.961,-.61));b=V((x,6.676,3.892))
            spindle(s,a,b,.291,hue,n=24)
            c=b+V((0,1.294,1.823))
            spindle(s,b,c,.288,'c5c7ca',.027,n=22)
            spindle(s,a.lerp(b,.538),b,.298,porcelain,.282,n=21)
            for u,w in [(.181,.309),(.324,.337),(.541,.317),(.577,.307),(.932,.298)]:
                spindle(s,a.lerp(b,u),a.lerp(b,u+.029),w,HATCH if u<.577 else '9caaae',n=17)
    else:
        overlook(s,(.173,y+1.004,-.331),.737,hue)
        for f in [-1,1]:
            shell(s,(1.474*f,3.773,.966),(.766,.866,1.986),hue,(-.622,0,0),taper=.814)
            a=(1.518*f,3.808,.897);b=(1.518*f,6.059,5.756)
            spindle(s,a,b,.134,SHOE,.098,n=16)
            spindle(s,a,V(a).lerp(V(b),.401),.218,HATCH,.146,n=16)
    shell(s,(0,3.34,-2.336),(1.387,.872,1.893),hue,cut=.147,curve=.206)
    spindle(s,(0,3.661,-2.911),(0,4.076,-2.911),.416,HATCH,.311,n=16)
    p=(0,3.429,-2.909)
    s.joint('sensor','pivot',p)
    spindle(s,p,(0,5.131,-2.91),.193,hue,n=14)
    for h,r in [(4.078,.298),(4.371,.243),(4.818,.32)]:
        spindle(s,(0,h-.114,-2.91),(0,h,-2.91),r,HATCH,r*.931,n=18)
    if sam:
        shell(s,(0,5.571,-2.883),(3.127,1.697,.472),hue,(.188,0,0),cut=.311,curve=.307)
        for f in [-1,1]:
            casing(s,(0,5.571,-2.883+.232*f),(2.924,.116,1.508),(1.571*f+.188,0,0),'5c614b')
            for i in range(6):
                s.box((i*.512-1.282,5.561,-2.883+.312*f),(.055,1.437,.078),HATCH,(.188,0,0))
        s.line([(0,5.163,-3.258),(0,5.953,-3.298),(0,6.487,-3.117)],.06,HATCH,7)
    else:
        spindle(s,(0,5.593,-3.493),(0,5.479,-2.8),.358,hue,1.081,n=36)
        s.orb((0,5.479,-2.816),(1.033,1.012,.121),'666b59',31)
        for d,r in [(-2.886,1.032),(-2.769,1.081)]:
            s.line([(r*cos(i*tau/46),5.479+r*sin(i*tau/46),d+.171*sin(i*tau/46)) for i in range(47)],
                   .042,'b2a87f' if d> -2.812 else SHOE,8)
        spindle(s,(0,5.479,-2.757),(0,5.43,-2.441),.097,HATCH,.043,n=13)
        s.orb((0,5.421,-2.442),(.064,.069,.062),brass,10)
    s.use('root')

def coachwork(s,d,w):
    """Deck ventilation, recognition stripes and the different rear profiles."""
    hue,paint,rim,shadow,_=LIVERY[s.key]
    old=s.key=='tank'
    carrier=s.key=='mechanized'
    glacis(s)
    if old:
        # Short exposed transverse silencer with a turned-down outlet.
        spindle(s,(-1.194,2.083,-3.987),(1.194,2.083,-3.987),.256,'855437',n=26)
        s.line([(.992,2.083,-3.987),(1.328,2.083,-3.987),(1.328,1.811,-4.163)],.126,SHOE,10)
        for f in (-1,1):
            x=f*.792
            spindle(s,(x-.079,2.083,-3.987),(x+.079,2.083,-3.987),.275,shadow,n=21)
            slats(s,(f*.634,2.641,-3.092),1.193,1.213,paint)
            # Painted flashes on the broad, rolled mudguards.
            for z,c in [(2.722,IVORY),(3.032,'9c3f27'),(3.341,IVORY)]:
                s.box((1.851*f,2.018,z),(.809,.061,.289),c)
            s.box((1.217*f,1.97,3.911),(.581,.492,.436),shadow)
    elif carrier:
        # Recessed troop door with a folding step and split rear windows.
        s.box((0,2.063,-4.51),(2.987,1.988,.256),shadow)
        s.box((0,1.164,-4.626),(3.186,.19,.321),GASKET)
        for f in (-1,1):
            x=f*.702
            casing(s,(x,2.108,-4.632),(1.332,.166,1.757),(-pi/2,0,0),paint)
            s.box((x,2.488,-4.778),(.949,.383,.103),GASKET)
            s.box((x,2.488,-4.846),(.792,.213,.064),'447d86')
            s.box((x,1.921,-4.78),(1.277,.203,.057),IVORY)
            for y in (1.439,2.302):
                s.box((f*1.315,y,-4.758),(.224,.241,.213),shadow)
            s.box((f*1.758,2.17,-4.547),(.328,.627,.194),GASKET)
            s.box((f*1.758,2.282,-4.661),(.219,.256,.07),'cd4b29')
            slats(s,(f*.677,3.318,-3.397),1.269,.979,paint,4)
            slats(s,(f*.649,3.305,2.335),1.163,.891,paint,4)
            for i in (0,2,3):
                z=-3.265+1.414*i
                s.box((2.362*f,2.899,z),(.169,.307,.807),GASKET,(0,0,f*.42))
                s.box((2.447*f,2.948,z),(.047,.161,.681),'518895',(0,0,f*.42))
            # Pale diagonal sash on the central armour cassette.
            s.panel([(f*(2.658-.247*b),2.187+b,-.436+a+.598*b)
                     for a,b in [(-.181,-.401),(.181,-.401),(.181,.401),(-.181,.401)]],IVORY)
            s.box((f*1.417,2.479,4.029),(.642,.346,.613),shadow,(.464,0,0))
    else:
        for f in (-1,1):
            slats(s,(f*.729,2.948,-3.948),1.391,.899,hue,4)
            s.box((f*.915,2.064,-4.637),(1.712,.938,.288),GASKET)
            for j in range(3):
                s.box((f*.915,1.815+.246*j,-4.806),(1.584,.139,.169),hue,(-.213,0,0))
            # Strakes break up the shoulder without speckling the flat plates.
            for z in (-2.761,-1.299,.167,1.613):
                s.box((f*2.339,2.805,z),(.498,.089,1.351),paint,(0,0,-.378*f))
            s.box((f*1.714,2.31,4.386),(.816,.371,.588),shadow,(.388,0,0))
    # A solid mounting behind each hood keeps the lamps attached at either LOD.
    for f in (-1,1):
        x=f*(w-.511);h=1.964 if old else 2.558 if carrier else 2.265
        s.box((x,h,d-.208),(.533,.498,.482),shadow)
        s.rod((x,h,d-.018),(x,h,d+.065),.206,GASKET,n=16)
        s.rod((x,h,d+.054),(x,h,d+.092),.142,'f1ca78',n=16)

def motor(s):
    if s.key=='ambulance':return ambulance(s)
    old=s.key=='tank'
    carrier=s.key=='mechanized'
    heavy=s.key=='modernarmor'
    pack=s.key=='rocketartillery'
    hue='736b3e' if old else STRIPE if heavy or carrier else '989476' if pack else '737761' if s.key=='sam' else '545748'
    if s.key in LIVERY:
        hue=enamel(*LIVERY[s.key],metal=.238)
        enamel(IVORY,metal=.122)
    length=8.367 if old else 8.832 if carrier else 9.468
    w=1.693 if old else 1.992 if carrier else 2.177
    if carrier:
        centers=(-3.076,-1.056,1.131,3.134)
        for i,z in enumerate(centers):axle(s,i,z,.917,w,hue,False,.712)
        s.use('root')
        for f in (-1,1):wheel_brows(s,f,centers)
    else:tread(s,w,length,hue,6 if old or heavy else 7,.634 if old else .691 if heavy else .599,old)
    d=length/2
    if carrier:
        form(s,[(.766,1.596,3.386,-.213),(1.449,1.86,4.211,-.236),
                (1.832,2.425,4.419,-.133),(2.326,2.539,4.515,-.064),
                (3.137,2.097,3.726,-.66),(3.296,1.832,3.206,-.746)],hue,30,.263)
    elif old:
        form(s,[(.525,1.396,3.655,-.046),(1.116,1.556,4.069,.121),(1.924,1.587,3.896,-.116),
                (2.497,1.846,3.128,-.632),(2.639,1.489,2.883,-.71)],hue,29,.314)
    else:
        form(s,[(.536,1.887,3.971,-.414),(1.216,2.01,4.492,-.12),(1.896,2.418,4.729,.112),
                (2.303,2.729,4.691,.001),(2.813,2.418,4.061,-.536),(2.942,2.258,3.577,-.741)],hue,32,.224)
    floor=3.213 if carrier else 2.619 if old else 2.92
    if pack:
        for f in (-1,1):
            x=f*1.158
            shell(s,(x,2.957,3.003),(1.713,.756,1.302),hue,cut=.166,taper=.786,curve=.245)
            s.box((x,3.039,3.624),(1.367,.427,.167),GASKET,(.211,0,0))
            s.box((x,3.043,3.717),(1.139,.221,.062),'5896a7',(.211,0,0))
            slats(s,(x,3.328,2.981),1.124,.689,'627885',4)
            s.box((x,3.287,3.586),(1.472,.128,.479),'c8b68e')
    elif s.key in LIVERY:coachwork(s,d,w)
    else:louvre(s,(0,floor,-(d-.941)),(2.376,.121,1.296),hue)
    for f in [-1,1]:
        if carrier:
            for i in range(5):
                z=-3.265+1.414*i
                shell(s,(f*2.281,2.658,z),(.193,.87,1.386),hue,(0,0,f*.453),.112,curve=.18)
            antenna(s,(f*1.626,3.084,-3.176),1.876+.359*f)
        elif heavy or pack:
            n=6 if heavy else 7
            for i in range(n):
                z=(-.5+(i+.5)/n)*(length-.201)
                shell(s,(f*2.655,1.779,z),(.293,1.109 if heavy else .678,length/n-.064),hue,(0,0,-.163*f),.134,curve=.126)
                if not s.low:
                    s.box((f*2.828,1.978,z),(.043,.187,.651),HATCH)
                    for g in [-1,1]:
                        s.orb((f*2.837,1.633 if heavy else 1.828,z+.46*g),(.043,.052,.052),SHOE,8)
        elif old:
            for i in range(9):
                s.orb((1.653*f,2.164,-2.693+.623*i),(.074,.061,.061),HATCH,10)
            shell(s,(1.721*f,2.323,-2.458),(.863,.41,1.597),'845537',cut=.147)
            for z in [-2.969,-1.947]:s.box((1.72*f,2.318,z),(.893,.474,.097),SHOE)
        else:
            shell(s,(2.244*f,2.733,-1.729),(.734,.578,3.124),hue,cut=.14,curve=.286)
            for i in range(7):
                z=-3.426+1.131*i
                s.box((2.681*f,2.123,z),(.139,.416,.128),HATCH)
        if not old:
            shell(s,(f*1.487,floor-.134,d-1.291),(.782,.383,.841),hue,(.267,0,0))
            shell(s,(f*1.487,floor-.061,d-.915),(.559,.162,.173),LENS,(.267,0,0))
        p=(f*(w-.511),floor-.655,d-.091)
        jewel(s,p,(0,0,1),.226,HATCH,'d5cb9a',5)
        if not s.low:
            x,y,z=p
            s.line([(x-.286,y-.164,z),(x-.253,y+.286,z+.011),(x+.253,y+.286,z+.011),(x+.286,y-.164,z)],.041,HATCH,8)
            for i in range(5):
                p=V((x+.157*f,y-.479,z+.043))
                q=tau*i/5
                s.orb(p+V((.129*cos(q),.123*sin(q),.075)),(.063,.065,.071),SHOE,8)
        jewel(s,(f*(w-.477),1.987,-d+.129),(0,0,-1),.22,HATCH,'a63923',5)
    for f in [-1,1]:
        if not carrier:
            for g in [-1,1]:
                shell(s,(w*f,1.556,g*(d-.32)),(1.023,.447,.58),hue,(g*.321,0,0),.128,curve=.251)
        if not old:
            shell(s,(f*(w-.48),floor-.681,d-.349),(.708,.591,.657),hue,(.176,0,0),cut=.129)
    fittings(s,hue,w,floor,d)
    # Broken highlights along the rolled lip, with a darker folded return.
    # The rub rail is bodywork and stays still as the wheels turn.
    for f in (-1,1):
        x,h=(2.586,2.189) if carrier else (2.276,1.887) if old else (2.708,2.086)
        run=d-(.52 if carrier else .319)
        shell(s,(x*f,h,0),(.102,.126,run*2),HATCH,cut=.216,curve=.132)
        if s.low:continue
        for i in range(7):
            z=run*((i+.5)*2/7-1)
            size=run*(.086+.039*cos(i*5.376))
            s.line([(f*(x+.037),h+.056,z-size),(f*(x+.049),h+.052,z),
                    (f*(x+.037),h+.054,z+size)],.014,tint('ad9f78',.88+.16*cos(2.55*i)),5)
            s.rod((f*(x+.037),h,z),(f*(x+.079),h,z),.034,SHOE,n=7)
    if old or carrier or heavy:crown(s,old,carrier)
    else:upper(s,s.key)

def sprig(s,p,r,basis):
    """A leaf with a curved stem on the canvas panel and the satchel."""
    leaf='315933';m=Euler(basis).to_matrix()
    def at(x,y,d=.01):return V(p)+m@V((x,y,d))*r
    points=[(-.181,-.337),(-.419,-.241),(-.522,-.027),(-.623,.136),(-.449,.103),
            (-.409,.407),(-.244,.339),(-.123,.581),(.039,.414),(.359,.563),(.316,.374),
            (.636,.548),(.513,.271),(.62,.346),(.518,.062),(.481,-.132),(.227,-.349),(.032,-.393)]
    for i,(x,y) in enumerate(points):
        b=points[(i+1)%len(points)]
        s.panel([at(x,y),at(*b),at(.014,.036,.019)],tint(leaf,1.058+.134*cos(2.699*i)))
    s.line([at(-.314,-.623,.032),at(-.183,-.313,.033),at(.09,.032,.034),at(.449,.405,.024)],.033*r,'314627',6)
    if s.low:return
    for x,y,z,h in [(-.144,-.266,-.416,.128),(-.033,-.133,-.125,.369),
                    (.075,.026,.168,.396),(-.123,-.214,.259,-.175),(.041,-.014,.44,.103)]:
        s.line([at(x,y,.025),at((x+z)/2,(y+h)/2-.04,.029),at(z,h,.026)],.011*r,'9b9a61',5)

def clinic(s,olive,canvas):
    steelwork=enamel('888262','a6a384','656041',metal=.582)
    seam='3c402d'
    shell(s,(0,4.482,-2.107),(3.797,.198,4.258),canvas,cut=.113,curve=.283)
    sprig(s,(0,4.594,-2.119),1.362,(-pi/2,0,0))
    for f in [-1,1]:
        x=f*1.944
        # Folded canvas rails, rear split doors and hinges.
        for h in (2.033,4.276):
            shell(s,(x,h,-2.157),(.109,.101,4.037),steelwork,cut=.193)
        for z in (-3.487,-.362):
            for h in (2.118,4.24):
                spindle(s,(x,h,z),(x+.087*f,h,z),.048,steelwork,n=10)
        shell(s,(f*.885,3.043,-4.261),(1.734,2.616,.098),seam,cut=.138)
        shell(s,(f*.885,3.029,-4.313),(1.657,2.504,.076),olive,cut=.144)
        shell(s,(f*.871,3.669,-4.373),(1.39,.904,.098),steelwork,cut=.241)
        shell(s,(f*.871,3.687,-4.424),(1.277,.79,.082),LENS,cut=.219)
        for h in (2.417,3.986):
            shell(s,(f*1.737,h,-4.365),(.209,.141,.119),steelwork,cut=.176)
            spindle(s,(f*1.729,h-.126,-4.421),(f*1.729,h+.127,-4.421),.052,olive,n=10)
        for g in [-1,1]:
            shell(s,(1.123*f,1.231,4.091*g),(.377,.277,.693),HATCH,cut=.114)
        shell(s,(f*1.741,1.988,-4.247),(.261,.712,.251),HATCH,cut=.219)
        for h,c in [(1.91,'b7261a'),(2.201,'ce7029')]:
            spindle(s,(f*1.743,h,-4.313),(f*1.743,h,-4.439),.096,c,n=13)
            s.orb((f*1.732,h+.024,-4.439),(.047,.038,.016),tint(c,1.468),10)
        # Vertical door seal and the latch on the cab face.
        for z in (.076,1.766):
            s.line([(x,2.885,z),(x,1.684,z),(x,1.618,z+(.084 if z<1 else -.084))],.022,seam,6)
        s.line([(x,1.636,.14),(x,1.636,1.71)],.024,seam,6)
        s.line([(x,2.655,.327),(x+.104*f,2.67,.381),(x+.104*f,2.688,.661),(x,2.658,.703)],.037,steelwork,8)
        for h in (3.006,3.936):
            s.line([(x-.137*f,h,.102),(x-.137*f,h,1.814)],.042,olive,7)
        spindle(s,(f*1.665,2.845,2.093),(f*1.665,4.122,1.784),.11,olive,n=9)
        s.line([(1.69*f,2.872,2.12),(0,2.872,2.12)],.058,steelwork,7)
        if s.low:continue
        # Sky reflected by the upper edge of each pane, shadowed by the roof.
        glass=enamel('526365','425256','798688',metal=.287)
        def pane(y,z):return f*1.845,y,z
        s.panel([pane(3.027,.139),pane(3.314,.134),pane(3.676,1.651),pane(3.045,1.775)],'425256')
        s.panel([pane(3.327,.137),pane(3.354,.143),pane(3.738,1.621),pane(3.69,1.645)],glass)
        s.panel([pane(3.602,.979),pane(3.648,.944),pane(3.821,1.382),pane(3.716,1.279)],glass)
        for z in (.204,1.588):s.rod(pane(3.042,z),pane(3.867,z),.034,olive,n=8)
        s.line([pane(3.099,1.781),pane(3.807,1.61),pane(3.913,1.462)],.076,olive,8)
        def screen(x,y):return x*f,y,1.975-(y-3.41)*.23
        s.panel([screen(.084,2.944),screen(.09,3.306),screen(1.536,3.528),screen(1.489,2.959)],'425256')
        s.panel([screen(.099,3.316),screen(.093,3.375),screen(1.516,3.599),screen(1.536,3.553)],'526365')
        def rear(x,h):return x*f,h,-4.481
        s.panel([rear(.339,3.412),rear(1.467,3.416),rear(1.459,3.812),rear(.334,3.604)],'425256')
        # The two thin wiper blades sit on the sloping windscreen.
        s.line([(.469*f,2.86,2.139),(.896*f,3.304,2.036),(1.197*f,3.471,1.995)],.031,'363730',7)
        s.line([(.896*f,3.186,2.059),(1.447*f,3.743,1.944)],.044,'282828',7)
        for z in (-2.795,2.958):
            shell(s,(f*2.141,2.299,z),(.097,.097,2.27),steelwork,cut=.24)
        for i in range(4):
            z=2.554+i*.198
            s.line([(f*1.401,2.337,z),(f*1.412,2.688,z-.036)],.031,SHOE,6)
        for z in (.111,.678,1.123):
            s.rod((f*1.908,1.403,z-.131),(f*2.203,1.419,z-.131),.026,steelwork,n=6)
        for z in [-4.029,-2.088,-.212]:
            shell(s,(f*1.438,4.676,z),(.619,.436,.089),steelwork,cut=.226)
            shell(s,(f*1.698,4.649,z),(.142,.137,.201),SHOE,cut=.147)

def ambulance(s):
    from ensemble import compose
    from people import dress
    from belongings import bag
    olive=enamel('74774e','77795a','5b603e',metal=.334)
    canvas='e5dac0'
    for i,z in enumerate([-2.788,2.955]):axle(s,i,z,.999,1.713,olive,False,.711)
    shell(s,(0,1.159,.001),(3.274,.478,8.069),SHOE,curve=.146)
    shell(s,(0,1.996,.016),(3.542,1.164,8.331),olive,cut=.134,curve=.097)
    shell(s,(0,3.097,-2.127),(3.842,2.751,4.233),olive,cut=.103,curve=.132)
    shell(s,(0,2.499,3.094),(2.791,.927,2.321),'5f664c',cut=.231,curve=.339)
    shell(s,(0,4.091,.956),(3.659,.394,2.178),'444934',cut=.189,curve=.238)
    shell(s,(0,3.411,1.876),(3.193,1.369,.143),LENS,(-.224,0,0),.172,curve=.152)
    shell(s,(0,3.406,1.937),(.116,1.429,.137),olive,(-.22,0,0))
    shell(s,(0,2.068,4.208),(2.583,1.021,.247),SHOE,cut=.191)
    for i in range(12):
        s.box((1.151-.208*i,2.058,4.338),(.062,.907,.069),olive)
    for g in [-1,1]:
        shell(s,(0,1.223,4.275*g),(3.941,.331,.324),HATCH,cut=.124,curve=.232)
    for f in [-1,1]:
        for z in [-2.788,2.955]:
            shell(s,(f*1.691,2.26,z),(1.086,.276,2.326),'5f664c',cut=.226,curve=.255)
            for g in [-1,1]:
                shell(s,(f*1.686,1.934,z+1.256*g),(.935,.843,.276),olive,(-.418*g,0,0),.151)
        x=f*1.816
        shell(s,(x,2.37,.934),(.207,1.321,1.913),'5f664c',cut=.159,curve=.169)
        shell(s,(x*.975,3.459,.934),(.086,1.086,1.65),LENS,cut=.179)
        for z in [.074,1.796]:
            s.box((f*1.788,3.448,z),(.147,1.337,.114),olive)
        s.line([(x,3.06,1.711),(f*2.221,3.237,1.753),(f*2.267,3.457,1.744)],.043,SHOE,7)
        shell(s,(f*2.26,3.579,1.736),(.268,.403,.13),LENS,(0,-.189*f,0))
        for z in [-4.111,-.263]:
            shell(s,(1.962*f,3.349,z),(.159,2.532,.176),'444934',cut=.193)
            s.orb((f*1.857,4.639,z),(.173,.19,.113),olive)
        s.box((f*1.934,3.374,-2.134),(.083,1.765,1.957),canvas)
        sprig(s,(f*1.994,3.421,-2.125),1.109,(0,f*pi/2,0))
        if not s.low:
            for g in [-1,1]:
                s.line([(f*1.979,h,-2.134+g*.918) for h in (2.556,4.191)],.016,'a69169',6)
                for h in (2.562,4.184):
                    s.rod((f*1.954,h,-2.134+g*.914),(f*2.001,h,-2.134+g*.914),.052,HATCH,n=9)
        shell(s,(f*1.97,1.341,-.116),(.53,.112,2.791),HATCH)
        shell(s,(f*1.941,2.573,.417),(.089,.112,.393),SHOE)
        for h in [1.998,2.766]:shell(s,(f*1.937,h,1.671),(.092,.132,.186),HATCH)
        jewel(s,(f*1.46,2.47,4.167),(0,0,1),.291,HATCH,'e4cda0',7)
        jewel(s,(f*1.477,1.809,-4.252),(0,0,-1),.217,HATCH,'b43b21')
        s.box((f*1.589,4.524,-2.146),(.307,.264,4.277),'444934')
        for i in range(3):
            z=-.571-1.439*i
            shell(s,(f*1.412,4.662,z),(.611,.372,1.261),olive,cut=.36,curve=.486)
            s.box((f*1.433,4.673,z),(.63,.412,.107),'39352a')
    clinic(s,olive,canvas)
    spindle(s,(0,2.443,-4.367),(0,2.443,-5.117),.939,TYRE,n=32,roll=.199)
    jewel(s,(0,2.443,-5.117),(0,0,-1),.71,olive,HATCH,9)
    if not s.low:
        for i in range(27):
            a=i*tau/27
            s.box((.942*cos(a),2.443+.942*sin(a),-4.736),(.076,.151,.584),TYRE,(0,0,a))
    medic=Sculpt('fieldmedic',s.low)
    medic.crew_role='ambulance_medic'
    dress(medic,dict(coat='medic',main='808361',trim='b8aa79',hat='orderly',family='foot',prop='none'))
    medic.use('handR')
    p=medic.bones['handR'][1]+V((-.001,-.155,.246))
    medic.joint('case','handR',p)
    bag(medic,p+V((0,-1.227,0)),(1.757,1.582,1.114),'81805a')
    medic.line([p+V((x,y,0)) for x,y in [(-.474,-.384),(-.368,-.016),(.356,-.016),(.449,-.384)]],.085,hide)
    sprig(medic,p+V((0,-1.174,.721)),.662,(0,0,0))
    for f in [-1,1]:
        medic.use('arm'+('R' if f>0 else 'L'))
        arm=medic.bones[medic.current][1]+V((.174*f,-.585,0))
        spindle(medic,arm+V((.037*f,-.247,0)),arm+V((-.034*f,.247,0)),.534,canvas,n=21)
        sprig(medic,arm+V((.542*f,0,0)),.343,(0,pi/2*f,0))
        sprig(medic,arm+V((0,0,.543)),.289,(0,0,0))
    compose(s,medic,'C',(3.644,.024,-1.478),.492)
