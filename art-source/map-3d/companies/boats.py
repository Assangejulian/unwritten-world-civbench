"""Open clinker-built hulls, painted galleries, sweeps and visible deck crews."""
from forge import *
from regalia import hanging
from deckhands import lookout, planks, rower

GILT=enamel('d5a449',metal=.657)
OAK='784427'
TAR='362721'
HEMP='ae8955'
SAND='ddba79'
DECK='ad7548'

def plank(s,point,u,v,color,depth=.034):
    hanging(s,point,u,v,color)
    if not s.low:
        for edge in [0,1]:
            s.line([point(i/21,edge) for i in range(22)],depth,'76422a',6)

def hull(s,length,width,height,hue,t,keel=TAR,board=DECK,high=False,reed=False,boat=False):
    def half(z):
        r=z/length
        if s.key=='ironclad':return width*max(.019,1-.081*r-.499*r*r-.511*abs(r)**5.216)
        if high:return width*(1-.121*r-.373*r*r-.439*max(0,r)**3.236+.106*min(0,r))
        return width*(1-.119*r-.867*abs(r)**2.571)
    def deck(z):
        r=z/length
        if s.key=='ironclad':return height+.159*abs(r)**3.8
        if s.key=='sea_dog':return height+.952*r*r+1.046*r**4-.178*r
        if s.key=='privateer':return height+.592*r*r-.461*r+.233*r**4
        if s.key=='frigate':return height+.464*r*r-.228*r+.112*r**4
        if s.key=='caravel':return height+.937*r**4-.137*r
        return height+height*((.689 if not high else .41)*abs(r)**3.416-.121*r)
    def span(z,v):
        return max(.037,half(z))*(.196+.884*sin(v*1.186)+.153*sin(3*v))
    # At the waterline the stems rake inward under the galleries. Measure
    # breadth in the same frame as the planking, including the cutwater.
    def stem(z,v):
        r=z/length
        if s.key=='ironclad':
            return z+(1-v)**1.191*abs(r)**4*(1.227 if r>0 else .318)
        if s.key=='sea_dog':
            return z-(1-v)**1.39*r**3*(2.51 if r>0 else 1.967)
        if high:return z-(1-v)**1.43*r**3*(1.543 if r>0 else 1.376)
        if s.key=='caravel':return z-(1-v)*r**3*.713
        return z
    def breadth(target):
        z=target
        for _ in range(9):z+=target-stem(z,.284)
        if abs(z)>length:return .04
        return round(span(z,.284),3)
    s.water=dict(length=length,breadths=[breadth(length*(i/12-1)) for i in range(25)])
    def outer(f,u,v):
        z=(u*2-1)*length
        return f*span(z,v),.041+v*(deck(z)-.041)+(.108 if high else .227)*(z/length)**2,stem(z,v)
    n=24 if s.low else 51
    for f in [-1,1]:
        for i in range(8):
            def strake(u,v):
                x,y,z=outer(f,u if f<0 else 1-u,(v+i)/8)
                return x+f*v*.027,y,z
            col=keel if i<3 else hue
            if i==7:col=t
            if i==6 and reed:col='225177'
            hanging(s,strake,1,n,lambda row,j:tint(col,.984+.102*sin(i*3.86+j*.891)+.046*cos(i*1.87)))
            if not s.low and i in (1,2,3,4,5,6):
                s.line([strake(k/n,1) for k in range(n+1)],.024,tint(col,.641),6)
        for i in [0,.504,.853,1]:
            s.line([outer(f,k/n,i) for k in range(n+1)],.067 if i<.98 else .103,
                   t if i>.849 else '32201a',7)
        if not s.low:
            # Stagger plank ends from one course to the next. Both rows
            # of nail heads are placed on the outer face, following its rake.
            if s.key!='ironclad':
                for course in (2,3,5):
                    for j in range(5):
                        u=.081+.183*j+.059*(course%2)
                        def seam(v):
                            return V(outer(f,u,(course+v)/8))+V((f*v*.026,0,0))
                        s.rod(seam(.03),seam(.956),.017,'3a281e',n=5)
                        for v in (.267,.721):
                            s.orb(seam(v)+V((f*.018,0,.043)),(.026,.034,.035),'c39760',7)
            for i in range(17):
                x,y,z=outer(f,.043+i*.056,.719)
                s.orb((x+f*.029,y,z),(.047,.051,.054),brass,7)
        # Rib ends and hand rail.
        for i in range(13 if not high else 21):
            z=length*(2*i/(12 if not high else 20)-1)
            x=f*span(z,1)
            y=outer(f,.5+z/(2*length),1)[1]
            h=.286 if boat else .531 if high else .354
            spindle(s,(x,y-.084,z),(x,y+h,z),.071,keel,.063,n=8)
        def rail(i):
            x,y,z=outer(f,i/n,1)
            return x,y+h,z
        s.line([rail(j) for j in range(n+1)],.079,brass if high else hue,7)
    def surface(u,v):
        y=2*v-1
        a=outer(1,v,1);z=y*length
        return (1-u*2)*span(z,1),a[1]-.059-.041*(2*u-1)**2,z
    hanging(s,surface,n,10,lambda i,j:tint(board,.863+.081*sin(3.661*j+.447*i)))
    if not s.low:
        for j in range(1,10):s.line([surface(j/10,k/n) for k in range(n+1)],.013,tint(board,.611),5)
    # Return the planks across the cut ends and round the sternpost.
    for tip in [0,1]:
        sign=1 if tip else -1
        def transom(u,v):
            w,h,z=outer(1,tip,v)
            a=sign*(2*u-1)
            return a*w,h,z+sign*(1-a*a)*(.057+.29*w)
        hanging(s,transom,12,10,lambda i,j:t if i>9 else hue if i>3 else keel)
        for v in [.492,.856,1]:
            s.line([transom(j/10,v) for j in range(11)],.065,t if v>.8 else keel,7)
    def floor(x,z):return planks(outer,length,x,z)
    outer.floor=floor
    return half,deck,outer

def transmission(s,start):
    # Use a single packed surface value for the translucent canvas only.
    for i in range(start,len(s.xyz)):
        if i in s.sheet:s.surface[i]=253

def rig_line(s,cloth,fixed,hue=TAR,r=.034):
    # Interpolate attachment weights, so the line is taut when the boom swings.
    start=V(cloth);end=V(fixed);mid=start.lerp(end,.5)
    s.contour([(*start,r),(*mid,r*.937),(*end,r)],hue,7,lambda j:j*.5)

def pennant(s,p,hue,w,h,slot,cross=False):
    s.joint('canvasFlag'+str(slot),'root',p)
    def point(u,v):
        x,y,z=p
        taper=.579 if s.key in ('quadrireme','caravel','privateer') else .022
        tail=u*taper
        torn=s.key=='privateer'
        lift=(.127 if slot==0 else .216)*sin(14*u-2.7*v)*u if torn else 0
        drop=(.681 if slot!=1 else 2.607) if torn else 2.51 if taper>.5 else .289
        if torn:
            if slot==0:drop=.716
            lift+=.216*u*sin(27*u+1.932*v)
        if s.key=='quadrireme':
            drop=2.794
            lift=.323*sin(17*u-1.6*v)*u
        if s.key=='caravel':
            drop=4.137
            lift=.253*sin(-17*u-1.26*v)*u+.176*cos(25*u)*u
        if torn and slot==0:x+=u*.689
        return (x+(.347+.283*taper)*sin(8.13*u+.357*v)*u,
                y-h*v*(1-tail)-.382*sin(u*6.047)*u-drop*u+lift,z-w*u+.117*sin(v*6.411+u)*u)
    hanging(s,point,8,18,lambda i,j:tint('ae2928' if cross and (i in (3,4) or j in (6,7,8)) else hue,
                                       1+.157*sin(j*.713+i*.119)))
    for edge in (0,1):s.line([point(i/15,edge) for i in range(16)],.021,hue,6)
    s.use('root')

def fore_and_aft(s,slot,z,high,hue):
    """A narrow aft sail and an asymmetric forward triangle on the bowsprit."""
    aft=slot==0
    peak=high-(1.613 if aft else 1.717)
    s.joint('canvas'+str(slot),'root',(0,peak,z))
    def patch(u,v):
        fill=sin(pi*v)
        if aft:
            # The short sail fills the bay between the two masts. Its
            # leech stays behind the jib throughout the full yaw cycle.
            edge=z+4.072-.216*v+1.359*fill
            span=3.084+.122*v-.344*fill
            x=-1.201-.611*sin(pi*u)*fill-.376*u+.028*cos(32*u)*fill
            return x,peak-(peak-2.962)*v-1.278*u*(1-v)+1.121*u*v,edge+span*u
        width=.129+6.811*v
        x=-.103-1.043*sin(pi*u)*sin(pi*.791*v)-.128*fill+.059*v*cos(21*u)
        y=peak-(peak-3.523)*v+1.968*u*v-.22*sin(u*pi)*v
        return x,y,z+width*u+.947*fill+.567*v
    cols=11 if s.low else 24
    def canvas(i,j):
        tuck=abs(2*j/cols-1)
        base=.986 if aft else .946
        return tint(hue,base-.213*tuck**9+.061*cos(2.47*j)+.025*cos(.89*i))
    start=len(s.xyz)
    hanging(s,patch,10 if s.low else 24,cols,canvas)
    transmission(s,start)
    if aft:
        s.contour([(*patch(1,i/29),.069) for i in range(30)],'764327',8)
    for u in (0,1):
        s.line([patch(u,j/22) for j in range(23)],.039,HEMP)
    for v in (0,1):
        if not aft and v==0:continue
        s.line([patch(j/22,v) for j in range(23)],.049,HEMP)
    for i in range(1,6):
        s.line([patch(i/6,j/17) for j in range(18)],.013,tint(hue,.667),6)
    if aft:
        spindle(s,patch(-.057,0),patch(1.158,0),.083,OAK,.054,n=11)
        rig_line(s,patch(-.047,0),(0,peak,z),TAR,.05)
        rig_line(s,patch(-.029,0),(0,peak+.612,z),HEMP,.029)
        rig_line(s,patch(1.131,0),(0,peak+.933,1.923))
        rig_line(s,patch(.987,1),(0,3.113,1.923),HEMP)
        rig_line(s,patch(0,1),(-1.431,2.086,.512),HEMP)
    else:
        spindle(s,patch(-.138,1),patch(1.044,1),.089,OAK,.053,n=10)
        rig_line(s,patch(1.041,1),(0,peak+.216,z))
        rig_line(s,patch(-.132,1),(0,3.336,z),HEMP)
        rig_line(s,patch(1.033,1),(0,3.847,8.855),HEMP)
    s.use('root')

def mizzen_jib(s,z,peak):
    """A russet aftersail in the shadow behind the two pale, full sails."""
    s.joint('canvas2','root',(0,peak,z))
    def panel(u,v):
        ease=sin(pi*v)
        return (-.129-.574*sin(pi*u)*ease-.216*v,peak-6.73*v+.528*v*(1-u),
                z-.128-(1.858*v-.334*ease)*(1-u)-.11*sin(pi*u)*ease)
    hanging(s,panel,12,11,lambda i,j:tint('6a4739',.851+.149*cos(2.57*j-1.168*i)))
    for u in (0,1):s.contour([(*panel(u,i/17),.052) for i in range(18)],HEMP,6)
    spindle(s,panel(-.074,1),panel(1.112,1),.093,OAK,.066,n=11)
    rig_line(s,panel(0,1),(0,3.712,-8.323))
    rig_line(s,panel(1,1),(0,3.456,z))
    s.use('root')

def sail(s,slot,base,w,h,hue,mark='',lateen=False,sun=False):
    x,y,z=base
    s.joint('canvas'+str(slot),'root',base)
    wind={
        'quadrireme':(.854,), 'athenian_trireme':(.572,), 'ptolemaic_flagship':(.274,),
        'punt_expedition_ship':(.543,), 'frigate':(.892,.689,.572,.441,.761,.625,.787),
        'sea_dog':(.716,1.073,.806,.957,.718)
    }[s.key][slot]
    def patch(u,v):
        k=2*u-1
        high=y+h
        billow=sin(pi*v)
        if lateen:
            return (x-.211-.443*billow+.161*u*v,high-h*v+.533*u*v-.271*billow,
                    z+.053*k+v*(1.796+w*u)+.311*billow)
        gust=wind
        rigged=s.key in ('sea_dog','frigate')
        tuck=1+(.034 if rigged else -.083)*v+(.112 if rigged else .099)*billow
        arc=.119+.029*w
        tension=.052*sin(34*k+2.614*v)*billow+.026*cos(14*k-2*v) if rigged else .027*sin(34*k+2.614*v)*billow+.017*cos(14*k-2*v)
        shift=0
        y0=high-v*h-arc*(1-k*k)*(.55+.328*v)+.091*k
        crown=.721 if rigged else .221 if mark=='sun' else .478
        d=z+gust*(.285*h+.371)*billow+crown*(1-k*k)*billow+.173*k+tension+.106*v*(1-k*k)
        if s.key=='punt_expedition_ship':
            y0+=v*(.986*(1-k*k)+.141*k)
            d-=v*(.691+.386*k*k)
        elif mark=='sun':
            y0+=.281*v*(1-k*k)
            shift=1.423*billow-.215*v
            d+=.276*v
        elif not rigged:
            y0+=v*(.523*(1-k*k)+.177*k)
            d-=v*(.516 if mark else .181)
        return x+w*k*tuck+shift,y0,d
    start=len(s.xyz)
    if mark in ('sun','owl'):
        from inlay import weave
        weave(s,mark,lambda u,v,p:V(patch(u,v))+V((0,0,.019*p)),hue,
              'be8638' if mark=='sun' else '224e87',123,102)
        if mark=='sun':
            for v in (.076,.095):
                s.line([patch(i/42,v) for i in range(43)],.047,'9a291d',8)
    else:
        rows=10 if s.low else 28
        columns=16 if s.low else 51
        def canvas(i,j):
            crest=sin(pi*i/rows)
            warm=.926+.064*cos((j+.45)*1.744)+.031*cos(i*.786)
            stripe=1-.107*abs(cos(j*pi*8/columns))**12
            warm-=.132*(i/rows)**6+.074*(abs(2*j/columns-1))**7
            if s.key=='quadrireme':
                warm+=.145 if j%5 in (1,2) and i%6==2 else .042
            return tint(hue,warm*stripe*(.922+.143*crest))
        hanging(s,lambda u,v:patch(1-u,v),rows,columns,canvas)
    transmission(s,start)
    for u in (0,1):
        s.line([patch(u,i/24) for i in range(25)],.061,HEMP,7)
    for v in (0,1):
        s.line([patch(i/32,v) for i in range(33)],.05,HEMP,7)
    if not s.low:
        for u in range(1,10):
            s.line([patch(u/10,i/17) for i in range(18)],.016,tint(hue,.846),6)
        if not mark and not lateen and h>3.1:
            # The reef band follows the filled surface, including its
            # transverse folds. The reef points hang from reinforced patches.
            v=.713
            s.line([patch(i/34,v) for i in range(35)],.021,tint(hue,.727),6)
            for j in range(9):
                u=(j+.5)/9
                p=V(patch(u,v))
                s.orb(p,(.051,.054,.043),HEMP,7)
                s.rod(p,V(patch(u+.012,v+.227/h))+V((0,0,.057)),.019,HEMP,n=5)
    if lateen:
        spindle(s,patch(-.09,1),patch(1.09,1),.112,OAK,.079,n=10)
        s.line([patch(.936,i/14) for i in range(15)],.059,HEMP)
        rig_line(s,patch(.518,0),(0,11.679,5.281),TAR,.044)
        rig_line(s,patch(.973,1),(0,4.766,11.765),TAR,.041)
        rig_line(s,patch(-.081,1),(0,3.221,8.953),HEMP,.042)
    else:
        spindle(s,(x-w*1.11,y+h-.044,z-.17),(x+w*1.11,y+h+.111,z+.177),.108,OAK,.094,n=11)
        if s.key in ('sea_dog','frigate'):
            for f in (-1,1):
                # Loose hemp drops carry the lee corners down to the mast.
                rig_line(s,patch(.017 if f<0 else .983,.974),(f*.073,y-.108,z),HEMP,.021)
        for f in [-1,1]:
            top=(x+f*w*1.076,y+h+.078*f,z+f*.178)
            stay=.171 if s.key in ('sea_dog','frigate') else .598
            s.line([(x,y+h+stay,z),top,patch(.997 if f>0 else .003,.114)],.027,TAR)
        if not s.low:
            for i in range(15):
                u=(i+.357)/15
                s.line([patch(u,.035),(x+(2*u-1)*w,y+h+.133,z+(2*u-1)*.169),patch(u+.007,.024)],.017,HEMP,6)
    s.use('root')

def spanker(s,z,hue):
    """Diagonal late sail behind the elevated mizzen topsail."""
    s.joint('canvas7','root',(0,6.761,z))
    def patch(u,v):
        puff=sin(pi*v)
        curve=sin(u*pi)
        height=8.417-1.968*u
        bottom=4.826-.747*u
        return (-.351-.517*curve-.661*puff-.064*v,
                height+(bottom-height)*v-.276*curve*v,
                z-.364-(1-u)*(2.947+1.99*v)+.694*puff)
    start=len(s.xyz)
    hanging(s,patch,13 if s.low else 23,15 if s.low else 38,
            lambda i,j:tint(hue,.793+.069*cos(2.61*j)+.062*sin(.643*i)))
    transmission(s,start)
    spindle(s,patch(-.212,0),patch(1.273,0),.078,OAK,.084,n=11)
    for u in [.003,.345,.671,.997]:
        s.contour([(*patch(u,i/17),.024 if u>.1 else .039) for i in range(18)],HEMP,7)
    for v in [0,1]:
        s.contour([(*patch(i/19,v),.046) for i in range(20)],HEMP,7)
    rig_line(s,patch(1.273,0),(0,5.712,z))
    rig_line(s,patch(-.212,0),(0,10.611,z))
    rig_line(s,patch(0,1),(-1.391,4.422,-10.551))
    rig_line(s,patch(1,1),(0,3.921,z))
    s.use('root')

def corsair(s,slot,z,high):
    """Aft gaff, broad main and a swept triangular foresail from the painted pose."""
    from inlay import weave
    s.joint('canvas'+str(slot),'root',(0,high-1.667,z))
    def patch(u,v):
        billow=sin(pi*v);k=2*u-1
        hem=.107*sin(26*u+slot)+.053*cos(53*u)
        fold=.084*sin(35*u+2.3*v)+.051*sin(17*u-1.9*v)+.037*sin(58*u)
        fullness=sin(pi*u)*billow
        if slot==0:
            x=.19-.845*fullness-.933*(1-u)+fold
            y=high-2.541+1.862*(1-u)
            end=6.382+.189*(1-u)
            d=z-.086-(1-u)*(4.149+1.07*v)+.681*billow
        elif slot==1:
            x=.287+k*(1.793+.811*v)+.902*fullness+fold
            y=high-2.61+.178*k
            end=4.932+.276*u-.344*abs(k)
            d=z-.536+k*(1.529+.829*v)-.783*fullness+.129*billow
        else:
            x=.318+(.42+2.911*u)*v+.491*fullness+fold
            y=high-1.893+.297*k
            end=4.102+1.237*u
            d=z+k*(1.426+1.637*v)+.794*v-.326-.736*billow
        return V((x,y+(end-y)*v+hem*v**5-.233*sin(pi*u)*billow,d))
    if slot==0:
        # Separate tattered streamers follow the sweep of the aft boom.
        for j in (0,1):
            a=patch(.026+j*.025,.054+j*.296)
            def shred(u,v):
                width=(.919+.216*sin(37*u))*max(.01,1-u**2.31)+.024
                return a+V((.146*sin(11*u+v)*u,-(.519+.094*j)*v*width-u*(4.802-1.12*j),
                            -.512-.893*sin(u*1.621)-.214*sin(16*u)-.212*v))
            hanging(s,shred,5,34,lambda i,k:tint('8f242a',.972+.18*sin(k*.911+i*.815)))
            s.rod(a,shred(0,.084),.057,TAR,n=7)
    tags=['marque_aft','marque','marque_fore']
    weave(s,tags[slot],lambda u,v,w:patch(u,v)+V((-.026*w,.007*w,.018*w)),'383039','cc353d',
          71 if slot!=1 else 85,67 if slot!=1 else 94)
    for u in (0,1):
        s.contour([(*patch(u,i/21),.029) for i in range(22)],TAR,7)
    s.line([patch(j/53,1) for j in range(54)],.027,'614139',7)
    yardA=patch(-.091,0);yardB=patch(1.071,0)
    spindle(s,yardA,yardB,.093,OAK,.076,n=12)
    rig_line(s,yardA,(0,high-(1.22 if slot==0 else 1.109),z))
    rig_line(s,yardB,(0,high-1.194,z))
    rig_line(s,patch(.493 if slot else .96,0),(0,high-(2.412 if slot==1 else 1.835),z),HEMP,.081)
    if not s.low:
        for i in range(1,10):
            s.line([patch(i/10,v/18)+V((.009,0,.004)) for v in range(19)],.012,'322a2e',6)
        for u in [.023,.277,.682,.981]:
            p=patch(u,.031)
            s.contour([(*p,.027),(*(yardA.lerp(yardB,(u+.091)/1.162)+V((0,.113,0))),.024),
                       (*patch(u+.011,.032),.022)],HEMP,7)
    s.use('root')

def sweeps(s,n,length,width,outer,light,hue):
    s.water['rowHandles']=[.149,.024]
    s.water['oars']=[n,width+2.346,-1.619 if light else -1.792]
    for f in (-1,1):
        for i in range(n):
            aft=-5.026 if s.key=='ptolemaic_flagship' else -7.083
            z=aft+(5.721-aft)*i/(n-1)
            if n==17 and i==16:z+=.214
            x,y,z=outer(f,.5+z/(length*2),1)
            # A slightly flared last lock clears the return of the blue prow.
            ledge=.124 if not light and i==n-1 else .073
            base=V((x+ledge*f,y+.397+.021*max(0,z-2),z))
            name=('L' if f<0 else 'R')+str(i)
            s.use('root')
            s.rod((x,y-.148,z),base,.082,hide,.099,8)
            s.orb(base,(.127,.14,.153),brass,9)
            s.joint('sweep'+name,'root',base)
            end=V((f*(width+2.346),.085,z+s.water['oars'][2]))
            mid=base.lerp(end,.84)
            s.rod(base.lerp(end,-.189),mid,.056,'a87743' if light else '80522c',.079,9)
            spindle(s,mid,end,.153,'9e2e24' if light and s.key=='ptolemaic_flagship' else 'c8a481' if light else '56311f',.153,.577,10)
            rower(s,name,f,i,base,end,outer,hue)
    s.use('root')

def eye(s,f,front,blue):
    first=len(s.xyz)
    center=V(front)+V((.267*f,-.159,.248))
    out=V((.869*f,0,.495)).normalized()
    tip=V((-.495*f,0,.869))
    up=V((0,1,0))
    def point(u,v,k):
        x=2*u-1
        return center+tip*(1.05*x)+up*((.344+.124*x)*sin(pi*u)**.76*(2*v-1)+.067*x)+out*k
    # Carve a solid backing between the painted eye and the curved prow.
    for sign in [0,1]:
        def cheek(u,v):
            return point(u,sign,.119)-out*(.58*v)+up*((2*sign-1)*(.044-.126*v)*sin(pi*u))
        hanging(s,cheek,4,21,lambda i,j:brass if not i else blue)
    lotus=s.key=='punt_expedition_ship'
    hanging(s,lambda u,v:point(u,v,.121),6,22,'d09752' if lotus else 'f2e9cf')
    for sign in [0,1]:
        s.line([point(i/26,sign,.128) for i in range(27)],.064,'281e1f',8)
    for i,(radius,c) in enumerate([(.289,'211b1d'),(.21,'395570'),(.146,black)]):
        p=center+out*(.156+.046*i)
        spindle(s,p,p+out*.062,radius,c,n=23)
    s.orb(center+out*.341+up*.078+tip*.066,(.052,)*3,'fff2d9',9)
    s.line([point(i/24,1,.114)+up*(.107+.086*sin(i*.168)) for i in range(25)],.063,blue,8)
    if lotus:
        s.line([point(.637,0,.16),point(.454,0,.157)-.294*up,
                point(.289,0,.154)-.669*up,point(.241,0,.151)-.286*up],.051,ink,8)
        s.line([point(.764,0,.149),point(.946,0,.152)-.593*up],.039,ink,8)
    for i in range(first,len(s.xyz)):
        v=V(vec(s.xyz[i]))-center
        s.xyz[i]=blender(center+v*(1.127 if lotus else .946 if blue!='9d251b' else .767)-out*.051)

def sternscroll(s,length,deck,hue,trim,wide=False):
    """A carved scroll growing out of the counter with a turned inner lip."""
    h=deck(-length)+.191
    scale=1.049 if wide else 1.221 if s.key=='quadrireme' else 1.319
    wide=.161 if wide else .214
    knots=[(0,h-2.68,-length+.471,.399),(0,h-1.65,-length+.014,.46),
           (0,h-.694,-length-.22,.529),(0,h+.017,-length-.377,.444)]
    for i in range(1,26):
        a=i*.135
        x=(1.19-.016*i)*scale
        knots.append((0,h+scale*(.381+.891*sin(a)-.347*cos(a)), -length-.361+scale*.761-x*.719*cos(a),
                      .373-.005*i))
    # Split the lip into two fluted leaves. A gilt edge catches top light on the curl.
    for f in [-1,1]:
        arc=[(f*wide,y,z,r*.873) for x,y,z,r in knots]
        s.contour(arc,hue,14)
        s.contour([(x+f*r*.906,y,z,.087) for x,y,z,r in arc],trim,10)
        for i in range(8,27,3):
            x,y,z,r=arc[i]
            s.orb((x+f*r,y,z),(.065,.077,.08),GILT,8)
        x,y,z,r=arc[-1]
        jewel(s,(x+f*r*.871,y,z),(f,.05,.061),.284,trim,hue,7)
    if s.key=='quadrireme':
        for f in [-1,1]:
            s.contour([(f*.327,2.187,8.399,.164),(f*.239,3.522,9.176,.199),
                       (f*.12,4.189,9.717,.184),(f*.09,4.847,9.572,.133),
                       (f*.07,5.251,9.123,.051)],hue,14)
            s.contour([(f*.46,2.252,8.392,.067),(f*.367,3.551,9.248,.071),
                       (f*.239,4.217,9.742,.064),(f*.207,4.844,9.567,.048),
                       (f*.128,5.246,9.122,.03)],GILT,9)

def foredeck(s,deck,outer,hue,trim):
    """Fold the carved cheeks up to the stem. The painted eye sits on top."""
    blue=s.key=='athenian_trireme'
    egypt=s.key=='ptolemaic_flagship'
    for f in [-1,1]:
        def cheek(u,v):
            x,y,z=outer(f,.845+.144*u,.053+.837*v)
            flare=u**2*(1-v)
            return (x+.041*f+f*(.184+.046*u)*flare,y-.191*flare,z+2.119*flare)
        hanging(s,cheek,7,21,lambda i,j:tint('433230' if i<3 else hue,.841+.084*sin(4*i+.671*j)))
        for t in [.036,.289,.862,.984]:
            s.contour([(*cheek(i/23,t),.063) for i in range(24)],trim if t>.233 else TAR,7)
        s.contour([(f*.196,.655,10.692,.079),(f*.407,.833,9.62,.121),
                   (f*.358,1.712,9.312,.143),(f*.361,2.911,9.134,.133),
                   (f*.141,4.074,9.303,.076)],'af8134' if not blue else '395780',9)
    if egypt:
        # Narrow rear pediment, lapis doors, inlaid sun disc and raised finials.
        for f in [-1,1]:
            def panel(u,v):
                return (f*1.386,5.942+1.265*v-.868*abs(2*u-1),-8.369+2.009*u)
            hanging(s,panel,7,18,lambda i,j:'9c2720' if i<2 else '2e3c71')
            for t in (0,1):
                s.contour([(*panel(i/18,t),.069) for i in range(19)],GILT,7)
            jewel(s,(f*1.462,6.408,-7.37),(f,0,0),.211,GILT,'b93222',11)
            jewel(s,(f*1.397,4.763,-7.368),(f,0,0),.427,brass,'416890',12)
            for z0 in (-8.706,-6.066):
                spindle(s,(f*1.301,5.952,z0),(f*1.301,7.063,z0),.082,brass,.054,n=10)
                s.orb((f*1.301,7.099,z0),(.108,.178,.112),GILT,12)
        lookout(s,-.678,7.064,outer.floor,2.017,'4a5162',2,True)
        lookout(s,.352,7.553,outer.floor,1.715,'cfc4a6',5)
    elif blue:
        # A blue lip rolls back into a gilded inner crest above the prow.
        s.contour([(0,2.34,8.591,.174),(0,3.584,9.084,.227),(0,5.279,9.453,.221),
                   (0,5.899,9.52,.166),(0,5.955,9.28,.109)],hue,14)
        for f in [-1,1]:
            s.contour([(f*.368,2.497,8.739,.086),(f*.279,3.966,9.102,.071),
                       (f*.194,5.379,9.453,.058)],brass,8)
            lookout(s,.583*f,7.31,outer.floor,1.724,'f3ddbb',4+f)
    else:
        shell(s,(0,2.978,7.269),(2.467,.394,2.047),'754129',cut=.142)
        for f in [-1,1]:
            for i in [-1,1]:
                p=V((f*.786,3.145,7.388+.533*i))
                s.rod(p,p+V((f*.279,.989,-.071)),.131,OAK,.112,n=9)
            s.line([outer(f,i/47,.581) for i in range(48)],.043,'e5ad51',6)
        shell(s,(0,4.141,7.271),(2.87,.201,1.859),'74452d',cut=.257)
        for j in range(4):
            s.box((0,4.231,6.757+j*.351),(2.551,.141,.261),'8e6437')
        lookout(s,-.617,-7.263,outer.floor,1.899,'922323',5,True)

def galley(s):
    key=s.key
    blue=key=='athenian_trireme';egypt=key=='ptolemaic_flagship';punt=key=='punt_expedition_ship'
    hue='193765' if blue else '68291c' if egypt else '9a5629' if punt else '9d251b'
    w=2.063 if not punt else 2.551
    length=9.246 if not punt else 8.613
    y=2.257 if not punt else 2.21
    trim='cd9341' if not blue else 'bf8c46'
    o,l,r=s.orb,s.loft,s.rod
    half,deck,outer=hull(s,length,w,y,hue,trim,'4d3426' if not punt else '80582e',DECK,False,punt)
    if not punt:
        sweeps(s,12 if blue else 9 if egypt else 17,length,w,outer,not blue,hue)
        foredeck(s,deck,outer,hue,trim)
        for f in (-1,1):
            if blue or egypt:
                def painted(u,v):
                    x,y,z=outer(f,.023+u*.951,.526+.365*v)
                    return (x+.079*f,y,z)
                hanging(s,painted,5,46,'265287' if blue else '93241d')
                s.line([painted(i/42,.836) for i in range(43)],.069,'284781' if blue else '9d231b',8)
            side=outer(f,.92,.71)
            eye(s,f,side,hue)
            for u in (.094,.886):
                x,a,z=outer(f,u,.928)
                jewel(s,(x,a+.287,z),(f,0,.061),.299,GILT,hue,9)
            s.line([outer(f,i/40,.911) for i in range(41)],.101,hue,8)
        s.contour([(0,.978,7.426,.698),(0,.731,8.898,.486),(0,.367,10.47,.346),
                   (0,.277,11.348,.034)],'805228' if egypt or blue else '733923',20)
        s.contour([(0,1.132,8.229,.428),(0,2.263,8.871,.286),(0,3.292,9.171,.208),
                   (0,4.511,9.291,.159),(0,5.396,9.53,.091)],'214174' if blue else GILT,16)
        if egypt:
            # Gold animal figurehead and a canopied ceremonial platform.
            o((0,4.763,9.53),(.729,.789,.958),GILT,26)
            s.contour([(0,1.338,8.292,.542),(0,2.231,8.679,.541),(0,3.126,8.967,.491),
                       (0,4.13,9.184,.534),(0,4.718,9.421,.614)],GILT,26)
            s.contour([(0,4.781,9.898,.471),(0,4.722,10.143,.464),(0,4.475,10.546,.366),
                       (0,4.232,10.656,.229),(0,4.018,10.55,.082)],GILT,16)
            for f in [-1,1]:
                o((f*.411,5.148,9.239),(.301,.473,.304),GILT,18)
                eyeAt=V((f*.661,4.904,9.848))
                jewel(s,eyeAt,(f,.147,.38),.183,brass,ink)
                o((f*.708,4.939,9.877),(.032,.034,.037),white)
                for j in range(8):
                    a=.23*j
                    s.contour([(f*.511,4.691+.411*cos(a),9.753-.417*sin(a),.127),
                               (f*(.731-.013*j),4.712-.145*j,9.231-.329*cos(a),.134),
                               (f*(.573-.006*j),4.172-.218*j,8.632+.126*sin(a),.049)],tint('d5a449',.791+.096*(j%3)),9)
                s.contour([(f*.574,4.961,9.426,.257),(f*.681,4.442,9.159,.296),
                           (f*.759,3.889,8.941,.319),(f*.671,3.706,8.597,.097)],brass)
            shell(s,(0,3.039,-7.342),(3.091,.41,3.042),hue,cut=.124)
            for f in (-1,1):
                for g in (-1,1):
                    x=1.272*f;z=-7.365+1.209*g
                    spindle(s,(x,2.964,z),(x,6.729,z),.119,GILT,n=12)
                    for y0 in [3.411,5.669,6.273]:o((x,y0,z),(.209,.283,.209),GILT,12)
            for f in (-1,1):
                shell(s,(f*1.234,4.817,-7.349),(.121,3.524,1.866),'1e304e',cut=.183)
                for j in range(3):
                    jewel(s,(f*1.322,5.574-.89*j,-7.347),(f,0,0),.383,GILT,'2e4566',8)
                shell(s,(f*1.381,3.473,-7.38),(.157,.914,2.834),'802323',cut=.131)
            for f in [-1,1]:
                for j in range(4):
                    x=f*1.302;z0=-7.914+j*.361
                    shell(s,(x,4.97,z0),(.124,1.407,.302),'244569',cut=.093)
                    for u in (0,1):
                        s.rod((x,4.281,z0+(u-.5)*.358),(x,5.683,z0+(u-.5)*.358),.033,GILT,n=7)
                shell(s,(f*1.341,3.63,-7.373),(.321,.243,2.751),'32577f')
                jewel(s,(f*1.477,3.666,-7.352),(f,0,0),.207,brass,'bd8235',7)
            shell(s,(0,6.357,-7.367),(3.163,.367,3.383),'aa2520',cut=.219)
            shell(s,(0,6.837,-7.367),(3.163,.686,3.383),'b87c32',cut=.064,taper=.237)
            jewel(s,(0,7.759,-7.329),(1,0,0),.701,GILT,'bc862e',8)
            jewel(s,(0,7.759,-7.329),(-1,0,0),.701,GILT,'bc862e',8)
        else:
            sternscroll(s,length,deck,hue,trim)
    else:
        for f in [-1,1]:
            for j in range(9):
                x=f*.936;z=(j-4)*1.139;y=outer.floor(x,z)-.029
                if j%2==0:
                    l([(y,.296,.353,z,x),(y+.173,.458,.419,z,x),(y+.921,.473,.456,z,x),
                       (y+1.092,.244,.214,z,x),(y+1.18,.235,.248,z,x)],'b98439' if j%3 else 'ac6d2e',20,.041)
                    l([(y+.926,.478,.462,z,x),(y+1.017,.426,.41,z,x)],HEMP,17)
                    l([(y+1.14,.238,.241,z,x),(y+1.221,.273,.268,z,x)],'d1a164',15)
                    l([(y+1.201,.194,.193,z,x),(y+1.249,.176,.182,z,x)],hide,14)
                    for n in [-1,1]:
                        s.contour([(x+.327*n,y+1.064,z,.055),(x+.553*n,y+1.12,z,.065),
                                   (x+.582*n,y+.924,z,.054),(x+.361*n,y+.704,z,.045)],OAK,9)
                else:
                    shell(s,(x,y+.472,z),(1.089,.894,1.036),HEMP,cut=.287)
                    for n in [-1,1]:shell(s,(x+n*.263,y+.47,z),(.071,.928,1.063),hide)
            lookout(s,.807*f,6.467*f,outer.floor,2.548,'814d39',6+f)
        lookout(s,-.716,5.914,outer.floor,2.374,'ead8a6',8)
        lookout(s,.116,-5.898,outer.floor,2.646,'79472b',1)
        for f in (-1,1):
            for j in range(17):
                def band(u,v):
                    x,y,z=outer(f,.084+.0489*(j+u),.581+.239*v)
                    return x+.073*f,y,z
                hanging(s,band,2,4,'733c29' if j%2 else '305479')
            for h in [.559,.857]:
                s.line([outer(f,j/43,h) for j in range(44)],.076,'d7a14e',7)
            v=length*f
            lip=len(s.xyz)
            l([(1.427,.471,.742,v*.941),(3.199,.541,.596,v),(5.238,.584,.649,v+f*.291),
               (6.076,.811,.954,v+f*.471)],'a86421',24,.024)
            for j in range(5):
                ht=3.838+j*.414
                l([(ht,.631+j*.041,.743+j*.049,v+(.177+.061*j)*f),
                   (ht+.231,.636+j*.053,.751+j*.066,v+(.201+.061*j)*f)],hue if j==2 else '273965' if j%2 else red,26)
            for i in range(lip,len(s.xyz)):
                q=V(vec(s.xyz[i]));q.z+=f*.073*max(0,q.y-2.669)**1.979
                s.xyz[i]=blender(q)
            eye(s,f,outer(f,.921,.755),'241914')
        for f,h in [(-1,'L'),(1,'R')]:
            s.joint('sweep'+h+'0','root',(f*1.427,2.731,-6.068))
            spindle(s,(f*.574,4.406,-5.549),(f*3.883,.488,-7.881),.088,wood,n=12)
            spindle(s,(f*2.963,1.471,-7.264),(f*4.187,.134,-8.197),.268,OAK,.176,.574,13)
    s.use('root')
    z,high,base,span={
        'quadrireme':(1.824,13.686,4.282,3.819),
        'athenian_trireme':(.671,13.237,4.334,5.757),
        'ptolemaic_flagship':(.961,11.394,4.393,5.333),
        'punt_expedition_ship':(-.253,10.563,3.988,4.128)
    }[key]
    spindle(s,(0,1.998,z),(0,high,z),.188,OAK,.106,n=14)
    for f in [-1,1]:
        v=-7.691 if not egypt else -5.428
        r((f*.072,high-.537,z),(f*half(v)*.227,deck(v),v),.017,TAR,n=5)
    if not egypt:
        r((0,base+.518,z),(.238,deck(7.769),7.769),.018,TAR,n=6)
    if not s.low:
        for j in range(9):r((-.169,3.737+j*.621,z),(+.14,3.737+j*.621,z),.027,HEMP,n=5)
    for h in [high-.794,high-.497,high-.126]:
        spindle(s,(0,h,z),(0,h+.11,z),.169,brass,n=11)
    mark='owl' if blue else 'sun' if egypt else ''
    sail(s,0,(0,base,z),span,high-base-(2.152 if key=='quadrireme' else 1.371 if egypt else .997 if punt else 1.635),
         'c4c6cb' if blue else 'bea886' if punt else 'c6baaa' if egypt else 'e2c6ad',mark)
    if key=='quadrireme':pennant(s,(0,high,z),'a52724',6.826,1.149,0)
    if blue or punt:
        peak=V((0,high,z))
        s.orb(peak,(.178,.209,.182),brass,12)
        spindle(s,peak,peak+V((0,.617,0)),.147,OAK,.057,n=10)
        spindle(s,peak+V((0,.177,0)),peak+V((0,.277,0)),.183,trim,.152,n=11)

def launch(s,half,deck,outer):
    """Lapstrake launch with rising sheer, stern rail and lashed stempost."""
    oak='714323'
    def rim(f,u):
        x,y,z=outer(f,u,1)
        v=2*u-1
        return V((x,y+.231+.864*max(0,v)**3.746+.047*v*v,z))
    for f in (-1,1):
        # A narrow return inside the rail and two darker bands of tar.
        def wall(u,v):
            a=V(outer(f,u,.937))
            return a.lerp(rim(f,u),v)
        hanging(s,wall,4,43,lambda i,j:tint(oak,.927+.091*sin(j*1.17+i*.32)))
        s.contour([(*rim(f,i/44),.107) for i in range(45)],'b28042',9)
        s.contour([(*rim(f,i/44).lerp(V(outer(f,i/44,.849)),.491),.064) for i in range(45)],'442d20',9)
        for j in range(12):
            u=.029+.085*j
            p=V(outer(f,u,.799))
            end=rim(f,u)
            s.rod(p,end,.058,oak,.094,n=9)
            if s.low:continue
            s.orb(end+V((f*.051,.017,0)),(.065,.06,.062),brass,9)
        for sign in [-1,1]:
            a=V((0,1.97,6.22*sign))
            b=V((0,4.393 if sign<0 else 5.818,6.387*sign))
            # Fluted stem and parallel loops of hemp binding the gunwale.
            off=V((f*.128,0,0))
            spindle(s,a+off,b+off,.181,oak,.144,n=11)
            for j in range(4):
                p=b+off-V((0,.391+.099*j,.039*sign))
                spindle(s,p,p+V((0,.088,0)),.179,HEMP,.181,n=11)
            d=rim(f,1 if sign>0 else 0)
            for i in range(2):
                p=b+off+V((0,-.547-.098*i,-.048*sign))
                q=rim(f,.931 if sign>0 else .142)+V((0,.177,0))
                s.rod(q,p,.042,'af8759',n=7)
                s.rod(q,q+V((0,-.407,0)),.073,oak,n=7)
                s.rod(p,d,.047,HEMP,n=7)
        if s.low:continue
        for z in (-4.145,-2.337,1.642,4.629):
            p=V((f*half(z)*.927,deck(z)-.149,z))
            shell(s,p,(.194,.482,.633),'644222',cut=.116)
            for j in (-1,1):
                s.orb(p+V((.093*f,.026,j*.218)),(.067,.069,.07),brass,9)

def tricorn(a):
    """An upturned edge, gilt binding and cockade on the port fold."""
    a.use('head')
    navy='182336'
    a.loft([(9.264,.718,.727,-.061),(9.441,.786,.751,-.042),(9.789,.731,.723,-.054),
            (9.941,.638,.656,-.067),(9.997,.413,.407,-.033)],navy,44,.011)
    def brim(u,v):
        q=tau*u
        notch=cos(3*q+.219)
        r=.696+.249*v+(.139+.087*cos(q))*v*notch
        rise=sin(v*1.791)
        w=sin(q)
        return (r*w,9.312+rise**3*(.125+.139*(1-notch)+.126*cos(q))-.059*w+.219*cos(q),
                r*cos(q)*1.114-.032)
    hanging(a,brim,11,46 if a.low else 91,lambda i,j:tint(navy,.77+.09*sin(2.11*j)+.172*(i>2)))
    for v,r,hue in [(1,.042,'c3994e'),(.91,.024,'836544')]:
        a.contour([(*brim(i/61,v),r) for i in range(62)],hue,8)
    point=V(brim(.774,.739))+V((-.014,.051,-.054))
    for i in range(10):
        q=tau*i/10
        pos=point+V((0,.139*cos(q),.124*sin(q)))
        a.orb(pos,(.051,.077,.065),'49302d' if i%2 else brass,10)
    jewel(a,point+V((-.037,0,0)),(-1,.271,0),.147,GILT,'8f1c28',9)

def breeches(a,f,h):
    """Round the bent knee with a single sleeve of linen across the joint."""
    a.use('shin'+h)
    def fold(x,y,z,q,j):
        puff=.053*sin(2.7*j+.61*sin(q*3))*sin(q+1.67)*sin(q+1.67)
        musc=max(0,1-abs(y-3.36))
        bunch=max(0,1-abs(y-2.606)*1.546)
        puff*=.611
        t=y+.058*cos(q)*sin(j*1.139)*musc+bunch*.041*cos(q*2+.63*j)
        return x+f*(.038*musc+puff*bunch),t,z+puff*.519*musc
    bands=[(1.954,.32,.36,.017,.544,0),(2.094,.343,.389,.061,.538,0),
           (2.221,.418,.452,.098,.531,0),(2.308,.412,.444,.109,.527,.059),
           (2.471,.451,.523,.125,.512,.346),(2.591,.462,.553,.115,.509,.554),
           (2.717,.466,.539,.096,.516,.718),(2.791,.485,.566,.086,.514,.834),
           (2.901,.478,.546,.076,.509,.931),(3.046,.489,.562,.063,.508,1),
           (3.143,.468,.551,.052,.51,1),(3.276,.481,.581,.037,.497,1),
           (3.691,.519,.614,.047,.49,1),(4.012,.536,.606,.059,.457,1),
           (4.273,.519,.588,.033,.451,1),(4.507,.506,.492,.013,.452,1),
           (4.666,.428,.444,.006,.44,1)]
    a.loft([(y,w,d,z,f*x) for y,w,d,z,x,_ in bands],'c0aa8c',29,.022,fold,lambda i:bands[i][5])
    if a.low:return
    for dy in (2.237,2.309):
        a.loft([(dy,.446,.463,.119,.524*f),(dy+.027,.438,.469,.119,.524*f)],'9e8667',29,.013)
    # Tailored side seam and closure buttons above the turned-down boot top.
    a.use('thigh'+h)
    a.contour([(f*1.03,2.851,.129,.026),(f*1.017,3.367,.127,.019),
               (f*1.033,3.773,.121,.02),(.901*f,4.234,.122,.019)],'ad9273',6)
    for i in range(4):a.orb((f*1.027,2.876+.119*i,.121),(.039,.042,.043),brass,9)

def tailcoat(a):
    """An open front, deeply cut lapels and a split windward tail."""
    a.use('pelvis')
    for f in (-1,1):
        def cloth(u,v):
            split=.276*sin(v*pi*.57)*v
            q=1.033+1.074*v+u*(pi-1.033-1.074*v-split)
            fold=.132*sin(17*u-1.351*v)*v
            width=1.107+.176*v+.183*sin(pi*v)+fold
            flare=.108*cos(7*q)*v+.091*sin(q*4+v)*v
            y=5.041-(3.461+.416*(1-u)**1.36-.439*u)*v+flare
            z=(1.017+.285*v)*cos(q)-v*(.454+1.422*v)+.038*sin(19*u-.316*v)
            return (f*width*sin(q),y,z)
        hanging(a,cloth,17,33,lambda i,j:tint('1e2d47',.982+.101*sin(j*1.316+i*.061)))
        for u in [0,.034]:
            stripe=[(*cloth(u,i/19),.047 if not u else .019) for i in range(20)]
            a.contour(stripe,'bb9457' if not u else '685135',7)
        for i in range(7):
            p=V(cloth(.049,.087+.117*i))+V((.035*f,0,.029))
            a.orb(p,(.066,.071,.069),'c59948',10)
        a.contour([(*cloth(i/33,1),.037) for i in range(34)],'887140',7)
    a.loft([(4.621,1.048,.858),(4.777,1.131,.917),(4.949,1.129,.936),
            (5.137,1.084,.901)],'891922',39,.036)
    for i in range(2):
        def sash(u,v):
            x=.133-.194*i+.206*(u-.5)+.118*v+.042*sin(4*v+.347*i)
            y=4.928-(2.629-.267*i)*v+.048*cos(7*u)
            z=1.069+.721*v+.053*i+.057*sin(u*7.1+1.661*v)+.075*sin(v*7)
            return x,y,z
        hanging(a,sash,17,7,lambda j,k:tint('a31b27',1.046+.135*sin(k*2.119+j*.316)))
        a.contour([(*sash(j/11,.943),.022) for j in range(12)],'bd7043',7)
        a.orb((.282-.197*i,4.812,1.004),(.221,.216,.18),'891823',16)
    for k in range(4):
        a.contour([(.116+.041*k,4.668,1.039,.023),(.132+.039*k,4.894,1.179,.027),
                   (.154+.037*k,4.975,1.093,.017)],'a21f26',6)

def admiral(s):
    from ensemble import compose
    from people import dress
    half,deck,outer=hull(s,6.316,2.094,1.914,'774c2e','b38456','543529',boat=True)
    launch(s,half,deck,outer)
    shell(s,(.12,1.851,-.844),(3.733,.22,2.024),DECK,cut=.173)
    shell(s,(-.133,2.312,2.284),(3.422,.986,1.667),'5b3726',cut=.116)
    shell(s,(-.133,2.836,2.284),(3.476,.238,1.893),'815538',cut=.137)
    for f in [-1,1]:
        shell(s,(-.133+f*1.179,2.301,2.284),(.127,1.079,1.736),brass)
        jewel(s,(-.132+f*1.181,2.534,3.172),(0,0,1),.121,brass,ink)
    for k in range(5):
        v=-3.683+1.807*k
        shell(s,(0,1.724,v),(half(v)*2.016,.169,.616),DECK,cut=.116)
    for f,h in [(-1,'L'),(1,'R')]:
        x=2.082*f
        for j in range(2):
            z=-2.074+j*1.524
            h0=2.46+.035*(1-j)
            s.use('root')
            shell(s,(x*.958,h0-.156,z),(.28,.367,.463),TAR,cut=.149)
            for g in [-1,1]:
                p=V((x*.977,h0-.183,z+g*.171))
                s.rod(p,p+V((.024*f,.381,0)),.064,brass,n=8)
            s.joint('sweep'+h+str(j),'root',(x,h0,z))
            mid=V((x,h0,z))
            tip=V((5.67*f,.085,z-2.03))
            s.rod(mid.lerp(tip,-.184),mid.lerp(tip,.826),.086,'835731',.102,n=10)
            spindle(s,mid.lerp(tip,.644),tip,.151,'7c4c2d',.237,.468,13)
            for g in range(3):
                u=.583+.032*g
                p=mid.lerp(tip,u)
                s.rod(p,mid.lerp(tip,u+.019),.121,HEMP,n=7)
    s.water['oars']=[2,5.67,-2.03]
    s.use('root')
    for f in (-1,1):
        for v in [.289,.845,.981]:
            s.line([outer(f,i/31,v) for i in range(32)],.053,GILT if v>.518 else OAK)
        for i in range(8):
            v=.118+.109*i
            x,y,z=outer(f,v,.693)
            jewel(s,(x+.083*f,y,z),(f,0,0),.103,brass,TAR,8)
    a=Sculpt('flagofficer',s.low)
    dress(a,dict(family='foot',prop='none',coat='coat',hat='tricorn',main='1e314f',trim='dda957'))
    tricorn(a)
    for f in [-1,1]:
        for i in range(5):
            p=V((f*.482,8.912-.114*i,-.276-.021*i))
            a.orb(p,(.131,.099,.269),'b6a896',15)
            if not s.low:
                for j in range(5):
                    q=p+V((.154*f,.021*sin(j*1.26),.032*j-.166))
                    a.rod(q,q+V((0,.078,.149)),.016,'d3c3ac',.009,5)
        a.orb((f*.368,8.294,-.677),(.199,.233,.252),'948675',14)
    a.orb((0,8.422,-.625),(.431,.379,.243),'7c6e61',15)
    spindle(a,(0,8.256,-.67),(0,7.846,-.837),.265,'45372b',.172,n=14)
    a.use('chest')
    def silk(u,v):
        x=(u*2-1)*(.339+.093*v+.101*sin(pi*v))
        return (x,5.109+2.79*v,.774+.143*sin(v*pi*.967)-.205*x*x+.017*cos(v*37.32)*(1-u**2))
    hanging(a,silk,36,17,'e8d2b2')
    for i in range(7):
        x,y,z=silk(.498,.098+.094*i)
        a.orb((x,y,z+.04),(.051,.069,.039),GILT,9)
    for j in range(6):
        f=(-1)**j
        a.line([(-.21,7.773-.121*j,.752+.026*j),(.061*f,7.634-.114*j,.864+.026*j),
                (.212,7.753-.107*j,.759+.026*j)],.059,'f0e6d1',8)
    a.loft([(7.66,.652,.673,.069),(7.815,.571,.654,.082),(8.118,.476,.504,.054)],'ead6b8',24,
           warp=lambda x,y,z,q,i:(x,y-.061*max(0,z),z))
    for f,h in [(-1,'L'),(1,'R')]:
        def trim(u,v):
            return (.354+.102*sin(v*pi)+.287*v+.123*u)*f,5.158+2.721*v,.746+.172*sin(v*pi)-.083*u+.021*cos(21*v)
        hanging(a,trim,22,3,'514232')
        a.line([trim(.031,i/23) for i in range(24)],.037,GILT)
        a.line([trim(.857,i/23) for i in range(24)],.023,GILT)
        for j in range(7):
            x,y,z=trim(.119,.091+.109*j)
            a.orb((x,y,z+.061),(.066,.071,.067),GILT,10)
        a.line([(f*.138,7.258,.937),(f*.506,7.755,.648),(f*.317,7.929,.463)],.085,'d3c29d',9)
        a.use('arm'+h)
        a.orb((1.427*f,7.469,.045),(.532,.128,.451),'704626',19)
        for i in range(13):
            q=.089+.229*i
            x=f*(1.398+.534*sin(q))
            z=.051+.431*cos(q)
            a.rod((x,7.437,z),(x+.045*f,7.263+.061*sin(4*q),z),.037,'ae7941',.047,7)
        a.use('elbow'+h)
        spindle(a,(1.609*f,5.064,.748),(1.549*f,5.487,.398),.343,'902d21',.483,n=16)
        for d in [.074,.149,.867]:
            p=V((1.609*f,5.064,.748)).lerp(V((1.549*f,5.487,.398)),d)
            spindle(a,p,p+V((0,.043,-.034)),.364+.139*d,GILT,n=18)
        breeches(a,f,h)
        a.use('chest')
    tailcoat(a)
    a.use('chest')
    for j in range(3):
        p=V((-.804-.068*j,7.137-.131*j,.679-.013*j))
        a.box(p,(.114,.178,.067),'b94529' if j==1 else '3b5476')
        jewel(a,p+V((0,-.137,.041)),(-.39,0,1),.098,GILT,'bf8054',8)
    # The grip lies down the four curled fingers. In the bind pose -Y
    # runs from the eye cup, through the palm, to the large glass.
    a.joint('scope','handR',(1.579,4.859,1.047))
    def at(d):
        return (1.579,4.859-d,1.047)
    for lo,hi,r,hue in [(-.881,-.811,.12,TAR),(-.817,-.513,.078,brass),
                        (-.526,-.261,.093,'64462b'),(-.272,.273,.081,TAR),
                        (.274,.666,.123,'9c6e34'),(.649,1.215,.149,GILT),
                        (1.197,1.946,.179,'9f7131'),(1.937,2.117,.221,GILT)]:
        spindle(a,at(lo),at(hi),r,hue,n=22)
        for d in [lo,hi-.023]:
            spindle(a,at(d),at(d+.028),r+.019,GILT,n=20)
    spindle(a,at(2.117),at(2.128),.198,TAR,n=24)
    spindle(a,at(2.126),at(2.136),.171,'25455b',n=22)
    a.orb((1.607,2.717,1.132),(.069,.012,.029),'81bace',9)
    compose(s,a,'C',(0,1.86,-.332),.983)

def ladder(s,base,tip,w,n):
    base=V(base);tip=V(tip)
    for x in [-1,1]:
        a=base+V((0,0,w*x));b=tip+V((0,0,.133*x))
        s.rod(a,b,.036,TAR,n=6)
    if not s.low:
        for j in range(n):
            t=j/n
            p=base.lerp(tip,t)
            e=V((0,0,w*(1-t)+.144*t))
            s.rod(p-e,p+e,.018,HEMP,n=5)

def paddleboat(s):
    length=10.379;width=2.735
    half,deck,outer=hull(s,length,width,3.256,'6c737e','8b5f39','5a5151','c8945b',True)
    s.water['steel']=True
    for j,d in enumerate(s.water['breadths']):
        z=length*(j/12-1)
        roll=max(0,1-((z+1.021)/3.168)**2)
        s.water['breadths'][j]=round(max(d,4.716*roll**.41),3)
    o,r,b=s.orb,s.rod,s.box
    plates=['837d78','79787b','807e7c']
    enamel(*plates,metal=.584,finish=191)
    for f in [-1,1]:
        def plating(u,v):
            x,y,z=outer(f,u if f<0 else 1-u,.058+.851*v)
            return x+f*.212,y,z
        hanging(s,plating,9,44,lambda i,j:plates[(i+j//3)%3])
        for i in range(4):
            s.line([plating(j/44,.328*i) for j in range(45)],.014,'555e6e',6)
        if not s.low:
            for i in range(21):
                for v in [.133,.491,.867]:o(plating(i/21,v),(.058,)*3,steel,8)
        for i in range(15):
            x,y,z=outer(f,.063+.061*i,.667)
            if abs(z+1.021)>2.693:
                p=V((x+.244*f,y,z))
                jewel(s,p,(f,0,.041),.26,'907b61',ink,9)
                if i%3==2:
                    spindle(s,p,p+V((.342*f,0,0)),.166,iron,.137,n=11)
                    jewel(s,p+V((.34*f,0,0)),(f,0,0),.143,'898684',TAR,10)
        for step in [0,.308,.929,1]:
            s.contour([(*plating(k/39,step),.044 if step>.51 else .029) for k in range(40)],steel if step in (.308,1) else iron,7)
        center=V((f*3.572,1.329,-1.021))
        start=V((f*.758,0,0))
        # Cover only the upper half, leaving the turning paddles visible.
        def arch(u,v):
            q=pi*(.038+.924*u)
            return center+V((f*(-1.521+2.623*v),2.841*sin(q),2.821*cos(q)))
        hanging(s,arch,8,26,lambda i,j:tint('716f71',.997+.063*cos(.829*j+i*.128)))
        for v in (0,1):s.line([arch(k/32,v) for k in range(33)],.091,'aba08a',8)
        for u in range(1,10):s.line([arch(u/10,v) for v in (0,1)],.024,'554d44')
        for k in range(18):
            p=arch(k/18,1)
            if not s.low:o(p,(.055,.068,.069),'b6a379',8)
        def cheek(u,v):
            a=pi*u
            r=1.662+1.16*v
            return center+V((f*1.074,r*sin(a),r*cos(a)))
        hanging(s,cheek,9,48,lambda i,j:tint('7f7979',.863+.077*cos(j*.371)))
        s.line([cheek(k/47,.046) for k in range(48)],.053,'352523',7)
        for k in range(19):
            q=pi*k/18
            for radius in [1.73,2.593]:
                p=center+V((f*1.091,radius*sin(q),radius*cos(q)))
                o(p,(.054,.061,.063),brass if k%2 else iron,7)
        # Protect the lower opening with a box sill, clear of the rotating rim.
        shell(s,(f*4.833,1.101,-1.021),(.384,.314,6.217),iron,cut=.118)
        shell(s,(f*5.002,1.202,-1.021),(.071,.095,6.029),steel,cut=.091)
        for d in [-1,1]:
            p=center+V((f*1.126,.137,d*2.177))
            shell(s,p,(.183,.57,1.367),'687786',cut=.106)
            for j in range(3):
                o(p+V((f*.091,.014,(j-1)*.48)),(.054,.048,.049),brass,7)
        for i in [0,1]:s.line([cheek(k/33,i) for k in range(34)],.053,'8e806a',7)
        for k in range(13):s.line([cheek(k/12,i) for i in (0,1)],.028,iron,7)
        spindle(s,center-V((f*1.429,0,0)),center-V((f*.763,0,0)),.587,iron,.461,n=18)
        s.joint('paddle'+('L' if f<0 else 'R'),'root',center)
        spindle(s,center-start,center+start,.374,iron,.42,n=18)
        def edge(k,d=0):
            q=tau*k/18
            return center+V((f*d,2.168*sin(q),2.168*cos(q)))
        for j in range(18):
            x,y,z=edge(j)
            s.rod(edge(j,.783),edge(j,.219),.073,'9a3224',.094,8)
            shell(s,(x,y,z),(1.046,.483,.243),'ab3d2e',(-tau*j/18,0,0),.121)
            if j%2==0:
                spindle(s,center+start,edge(j,.798),.168,'e5281b',.216,n=10)
                if not s.low:spindle(s,center+start*1.093,edge(j,.869),.064,'ee3f27',.096,n=8)
        for x in [-.413,.813]:s.line([edge(k,x) for k in range(19)],.117,iron,9)
        jewel(s,center+1.097*start,(f,0,0),.431,brass,iron,8)
        s.line([center.lerp(edge(k,1.314),.66) for k in range(19)],.059,'ad231d',8)
        s.use('root')
    shell(s,(0,3.33,.69),(2.251,.473,2.676),'464951',cut=.172)
    shell(s,(0,3.581,.689),(2.424,.137,2.871),'82766a')
    z=.716
    spindle(s,(0,3.054,z),(0,7.925,z),.811,'575359',.736,n=28)
    for j in range(7):
        y=3.581+j*.651
        spindle(s,(0,y,z),(0,y+.087,z),.848-.013*j,'473f3b',n=28)
    for f in (-1,1):
        s.rod((.781*f,3.529,z),(.732*f,7.768,z),.033,steel,n=8)
        s.rod((.34*f,3.382,z+.702),(.334*f,7.571,z+.681),.057,brass,n=9)
    if not s.low:
        for k in range(12):
            s.rod((-.341,3.921+.307*k,z+.704),(.341,3.921+.307*k,z+.704),.033,iron,n=7)
    spindle(s,(0,7.674,z),(0,7.968,z),.835,TAR,.891,n=28)
    spindle(s,(0,7.881,z),(0,8.038,z),.862,iron,.79,n=21)
    jewel(s,(0,7.961,z),(0,1,0),.923,iron,'121315')
    for f in [-1,1]:
        for j in [-1,1]:
            s.rod((f*.736,7.618,z),(f*1.571,outer.floor(f*1.571,z+3.137*j),z+3.137*j),.019,iron)
        spindle(s,(f*1.014,3.222,z),(f*1.014,4.627,z),.132,brass,.101,n=12)
        spindle(s,(f*1.014,4.427,z),(f*1.014,4.714,z),.191,iron,.212,n=15)
    s.water['funnels']=[[0,8.075,z,.691]]
    for j in [-1,1]:
        z=j*4.878;h=15.012 if j>0 else 10.318
        spindle(s,(0,2.988,z),(0,h,z),.196,'573628',.121,n=14)
        for f in [-1,1]:
            for u in (-2.646,2.293):
                x=f*1.311
                r((0,h-.398,z),(x,outer.floor(x,z+u),z+u),.016,TAR,n=6)
        spindle(s,(0,h-2.119,z),(0,h-1.934,z),.412,iron,.636,n=16)
        spindle(s,(0,h-1.938,z),(0,h-1.786,z),.721,OAK,n=17)
        for dy in [.17,.441,.666]:
            spindle(s,(0,h-dy,z),(0,h-dy+.073,z),.164,brass,n=10)
    s.contour([(0,.13,11.571,.171),(0,.783,11.219,.232),
               (0,1.707,10.867,.181),(0,3.343,10.418,.092)],'3f3532',12)
    for f in [-1,1]:
        s.line([outer(f,i/41,.057) for i in range(42)],.103,'6d3228',8)
        for z in [-8.916,-3.223,3.524,9.031]:
            x=f*half(z)*.478;y=outer.floor(x,z)
            spindle(s,(x,y-.071,z),(x,y+.312,z),.139,iron,.156,n=11)
            spindle(s,(x,y+.302,z),(x,y+.381,z),.223,brass,.225,n=13)
    for z in [-7.616,-3.353,3.338,7.278]:
        spindle(s,(0,deck(z),z),(0,deck(z)+.484,z),.713,iron,.681,n=20)
        shell(s,(0,deck(z)+.48,z),(.971,.417,1.437),'66594b',cut=.264)
        s.orb((0,deck(z)+.662,z),(.454,.206,.483),'493e39',13)
    for f in [-1,1]:
        for i in range(7):
            z=-7.739+i*2.433
            if abs(z)<2.414:continue
            if abs(abs(z)-4.62)<1.095:z+=.627 if z>0 else -.593
            x=half(z)*.698*f
            lookout(s,x,z,outer.floor,.989,'25314b',i+f)
        for z in [-4.667,4.618]:
            x=half(z)*.611*f;y=deck(z)
            shell(s,(x,y+.226,z),(.937,.569,1.663),OAK,cut=.15,curve=.269)
            for k in range(4):s.box((x,y+.549,z-.614+.384*k),(.838,.037,.207),iron)
    for k in [-1,1]:
        for i in range(9):
            x,y,z=outer(k,.089+.102*i,.953)
            if abs(z+1.021)<3.127:continue
            s.rod((x,y,z),(x,y+.403,z),.046,OAK,.043,6)
        for z in [-2.95,2.667]:
            a=V((1.122*k,outer.floor(1.122*k,z)-.025,z))
            for p in [a,a+V((0,0,.538))]:
                spindle(s,p,p+V((0,.33,0)),.127,steel,n=9)
                spindle(s,p+V((0,.312,0)),p+V((0,.401,0)),.186,steel,n=9)
    s.joint('canvasFlagRibbon','root',(0,15.013,4.878))
    def ribbon(u,v):
        cyc=14.411*u-.26*v
        return (u*(.41*sin(cyc)+.099*cos(3*cyc)),
                15.023-.199*sin(6.341*u)-(.178+.17*u)*sin(cyc*1.127)-.837*v*(1-.693*u)-4.651*u,4.878-9.643*u)
    hanging(s,ribbon,6,34,lambda i,j:tint('ab2523',.934+.214*sin(j*.382+.14*i)))
    for v in (0,1):s.line([ribbon(i/36,v) for i in range(37)],.024,'cf4937',5)
    s.use('root')

def boarding(s,f,outer,sea,blackship):
    """Work the upper strakes and edge of the transom as one painted frieze."""
    def panel(u,v):
        x,y,z=outer(f,u,.773+.175*v)
        return (x+f*.072,y,z)
    paint='27406c' if sea else '322326' if blackship else '402d21'
    hanging(s,panel,3,49,paint)
    for v in [0,1]:
        s.line([panel(i/42,v) for i in range(43)],.04,'bd8d35' if not blackship else '805c3a')
    for j in range(15):
        u=.027+j*.043 if sea else .025+j*.028
        x,y,z=panel(u,.518)
        radius=.182 if sea else .127
        jewel(s,(x+.032*f,y,z),(f,0,-.25),radius,GILT if not blackship else '805c3a',
              'a22d21' if sea else '343130',7)
    if sea:
        for j in range(8):
            x,y,z=outer(f,.076+.083*j,.99)
            shell(s,(x+.104*f,y+.261,z),(.152,.544,.465),'a4291e',(.113,0,0),.043)
            jewel(s,(x+.181*f,y+.274,z),(f,0,0),.127,brass,'4e5e6c',9)
        for v in [.138,.217]:
            s.line([outer(f,j/36,v) for j in range(37)],.045,'7b4b31',7)
    if blackship:
        # Tar-black planking above a pale, salt-stained waterline.
        for v in [.134,.182,.289]:
            s.line([outer(f,j/37,v) for j in range(38)],.069,'4c4140' if v>.15 else '534848',7)

def counter(s,sea,blackship,main,trim,deck,half,length):
    """Finish the after cabin and the two curved side galleries."""
    c=deck(-length)+.68
    w=half(-length)*1.072
    shell(s,(0,c,-length),(2*w+.278,1.637,.252),main,(.047,0,0),.089)
    for f in [-1,1]:
        for j in range(4):
            x=f*(.078+(j+.25)*w/4)
            shell(s,(x,c+.024,-length-.143),(.314,.891,.181),trim,(0,0,-.046*f),.042)
            shell(s,(x,c+.027,-length-.221),(.221,.737,.119),'253341' if sea else '24191a',(0,0,-.046*f),.033)
            if not s.low:
                s.box((x,c+.037,-length-.284),(.248,.044,.021),GILT)
    if sea:
        for i in range(3):
            s.line([(f*w,c+.762+.092*i,-length-.109) for f in [-1.135,1.135]],.055,'184672' if i==1 else GILT)
    else:
        s.line([(-w,c+.765,-length),(w,c+.765,-length)],.078,trim)
    for f in [-1,1]:
        cap=deck(-length)+1.576
        r=f*w
        base=(r,cap,-length)
        s.rod(base,(r,cap+.632,-length),.071,brass,.103,8)
        s.orb((r,cap+.781,-length),(.189,.238,.189),'c9924f' if blackship else GILT,9)
        s.orb((r,cap+1.001,-length),(.212,.087,.212),brass,9)
        for e in [-1,1]:
            s.rod((r+.154*e,cap+.631,-length),(r+.173*e,cap+1.001,-length),.036,TAR)
    for v,d in [(1.456,.159),(1.607,.102)]:
        def roof(u,t):
            z=-length+t*3.243
            return (u*2-1)*half(z)*1.114,deck(z)+v,z
        hanging(s,roof,12,9,trim if d<.128 else main)
        for f in [0,1]:
            s.line([roof(f,k/13) for k in range(14)],d,main if d>.11 else trim,8)
    z=-length+3.148
    w=half(z)
    shell(s,(0,deck(z)+.828,z),(2*w*1.114,1.556,.191),main,(.071,0,0),.083)
    for f in [-1,1]:
        s.box((f*.29,deck(z)+.679,z+.141),(.516,1.286,.116),'4f3222' if sea else '281e1e')
        s.orb((f*.097,deck(z)+.619,z+.217),(.048,.051,.046),GILT,7)
    if sea or blackship:
        for f in [-1,1]:
            for v in [1.727,2.08]:
                s.line([(f*half(z)*1.04,deck(z)+v,z)
                        for z in [-length+j*3.024/20 for j in range(21)]],.067,GILT,8)
            for i in range(8):
                z=-length+i*.423
                s.rod((f*half(z)*1.04,deck(z)+1.656,z),(f*half(z)*1.04,deck(z)+2.141,z),.055,trim)

def rigging(s):
    k=s.key
    cara=k=='caravel';blackship=k=='privateer';sea=k=='sea_dog'
    width=2.059 if cara else 2.754 if sea else 2.641 if blackship else 2.287
    length=8.596 if cara else 10.614
    y=2.168 if cara else 2.922 if sea else 3.068 if blackship else 2.397
    main='4f3529' if blackship else '853c1c' if sea else '813e28' if cara else '825537'
    trim='835a38' if blackship else 'bd8742' if sea else 'ad7a49' if not cara else 'c78431'
    silk='e5d3bd' if sea else 'e2c8a2' if not cara else 'eddbcb'
    half,deck,outer=hull(s,length,width,y,main,trim,'393334' if blackship else '453023','795136',not cara)
    o,b,r,l=s.orb,s.box,s.rod,s.loft
    if not cara:
        for f in (-1,1):
            for j in range(13):
                u=.062+j*.0691
                x,h,z=outer(f,u,.598)
                yaw=f*.78*(u-.5)
                shell(s,(x,h,z),(.186,.656,.752),trim,(0,yaw,0),.091)
                shell(s,(x+.099*f,h,z),(.147,.432,.559),'2a2420',(0,yaw,0),.057)
                shell(s,(x+.183*f,h+.361,z),(.394,.091,.614),main,(0,yaw,-.35*f))
            if not s.low:
                for u in range(23):
                    x,h,z=outer(f,.057+.039*u,.3)
                    o((x+.04*f,h,z),(.057,.064,.064),trim,9)
            # Gallery windows, counters and the elevated quarterdeck.
            for j in range(3):
                z=-length+.587+j*1.036
                y1=deck(z)
                x=half(z)*f*1.089
                shell(s,(x,y1+.619,z),(.233,1.538,1.117),main,(.132,.117*f,0),.096)
                for n in range(3):
                    b((x+.116*f,y1+.746,z-.356+n*.357),(.218,.561,.287),trim,(.123,.163*f,0))
                    b((x+.234*f,y1+.746,z-.356+n*.357),(.082,.427,.179),'33252b',(.123,.163*f,0))
                for dy in [.184,1.224]:
                    b((x+.18*f,y1+dy,z),(.167,.073,1.106),trim,(.144,.116*f,0))
            boarding(s,f,outer,sea,blackship)
        if k=='frigate':
            # Port lights and the lower stripe restore the two-tone ochre hull.
            for f in (-1,1):
                for v in [.372,.791]:
                    s.line([outer(f,i/46,v) for i in range(47)],.039,'382924',6)
                for j in range(12):
                    u=.097+j*.0718
                    x,h,z=outer(f,u,.267)
                    yaw=f*.687*(u-.477)
                    shell(s,(x,h,z),(.254,.413,.587),'926037',(0,yaw,-.537*f),.067)
                    shell(s,(x+.107*f,h,z),(.135,.279,.348),'241d1b',(0,yaw,-.51*f),.083)
        counter(s,sea,blackship,main,trim,deck,half,length)
        stem=(0,6.022,12.719) if sea else (0,5.642,12.838) if blackship else (0,5.341,13.196)
        spindle(s,(0,deck(7.54),7.526),stem,.177,OAK,.082,n=14)
        for f in [-1,1]:
            r(stem,(f*.773,2.816,8.815),.026,TAR,n=6)
            anch=outer(f,.883,.839)
            s.contour([(*anch,.162),(f*.993,deck(9.363)+.024,9.413,.158),
                       (f*.792,stem[1]-.967,10.894,.138),(f*.06,stem[1]-.679,11.726,.072)],trim)
        if sea:
            # A curling cutwater meets the upswept frieze below the bowsprit.
            s.contour([(0,.176,7.689,.112),(0,1.184,9.482,.284),(0,2.632,10.567,.391),
                       (0,3.511,10.934,.312),(0,4.586,11.271,.19),(0,5.414,11.866,.112)],main,13)
            for f in (-1,1):
                s.contour([(f*.431,1.287,9.117,.092),(f*.863,2.546,9.459,.231),
                           (f*.626,3.814,10.374,.189),(f*.337,4.611,11.122,.117),
                           (f*.292,5.531,11.766,.103)],trim,11)
                jewel(s,(f*.312,5.462,11.761),(f,0,.151),.339,brass,'405064',8)
        s.contour([(0,.811,9.209,.166),(0,1.873,10.271,.239),(0,3.216,10.791,.218),
                   (0,stem[1]-.741,11.429,.154),(0,stem[1]-.457,11.835,.079)],main,12)
    else:
        for f in [-1,1]:
            for j in range(21):
                u=.122+.0371*j
                x,h,z=outer(f,u,.503)
                yaw=f*(u-.5)*.761
                shell(s,(x,h,z),(.194,.911,.559),'6b432d',(0,yaw,-.19*f),.089)
                shell(s,(x+.098*f,h,z),(.162,.786,.438),'413638',(0,yaw,-.18*f),.046)
                shell(s,(x+.204*f,h,z),(.053,.621,.053),brass,(0,yaw,-.179*f),.015)
            s.line([outer(f,i/36,.873) for i in range(37)],.078,'ab3121',8)
            s.contour([(f*.259,1.641,8.003,.141),(f*.513,1.813,7.993,.209),
                       (f*.91,1.91,7.738,.269),(f*.983,1.981,7.392,.174),
                       (f*.712,1.939,6.613,.081)],trim)
            jewel(s,(f*.915,1.92,7.734),(f,0,.628),.313,brass,'184381',14)
        for j in range(11):
            z=-6.512+1.312*j
            for f in (-1,1):
                x=f*half(z)*(.799 if j not in (2,6,8) else .476)
                lookout(s,x,z,outer.floor,1.608+.091*sin(j*3),['713328','bca16c','821e17'][j%3],j+f,j%4==0)
        s.contour([(0,1.683,7.608,.496),(0,1.212,9.088,.339),(0,.481,10.296,.036)],'794528')
        for f in [-1,1]:
            neck=[(.701,8.857,.237),(1.546,8.427,.324),(2.393,8.595,.317),
                  (3.194,8.911,.318),(3.866,8.917,.281),(4.52,8.633,.219),(4.787,8.249,.096)]
            s.contour([(f*.16,y,z,r) for y,z,r in neck],main,14)
            s.contour([(f*(.151+r*.927),y,z,.104) for y,z,r in neck],brass,9)
            s.contour([(f*.269,1.66,8.388,.186),(f*.194,1.107,9.099,.171),(f*.038,.518,10.222,.052)],'76432d',12)
            eye0=V((f*1.064,2.333,7.427))
            s.orb(eye0,(.358,.269,.58),'9d6e3d',14)
            jewel(s,eye0+V((.254*f,0,.049)),(f,.091,.441),.271,'d6c5a2','1e3247',13)
        sternscroll(s,length,deck,main,trim,True)
    if sea or blackship:
        for j in range(4):
            z=-length+.837+1.398*(j//2)
            x=(.959 if j%2 else -.773)
            lookout(s,x,z,lambda a,v:deck(v)+1.603,1.538,'922828' if sea else '642429',j,j==2)
    if sea:
        spindle(s,(0,4.934,-9.983),(0,8.649,-9.983),.081,OAK,n=10)
        pennant(s,(0,8.521,-9.983),silk,2.718,1.618,5,True)
    # Short mizzen, tall main and a distinct forward mast.
    if cara:spars=[(-2.541,10.786,2.664),(1.923,13.779,4.244)]
    elif sea:spars=[(-6.893,10.886,2.198),(-.869,14.837,3.393),(5.947,13.218,2.697)]
    elif blackship:spars=[(-5.828,11.63,0),(.746,15.726,0),(5.129,12.487,0)]
    else:spars=[(-6.744,12.872,2.877),(-.582,14.678,3.938),(5.281,11.879,3.624)]
    slot=0
    for i,(z,high,w) in enumerate(spars):
        spindle(s,(0,1.606,z),(0,high,z),.161,OAK,.09,n=14)
        for h in ([.036,.29] if cara else [.091,.262,.504]):
            spindle(s,(0,high-h-.118,z),(0,high-h,z),.162,brass if h<.2 else TAR,n=10)
        for f in (-1,1):
            if cara:
                if not i:
                    d=-length*.834
                    r((0,high-.69,z),(f*.226,deck(d),d),.021,TAR,n=6)
                continue
            ladder(s,(f*half(z),deck(z),z-.144),(0,high-.921,z),.791,17)
            # End stays fan out to the adjacent rail. Running them across
            # the whole ship would bisect the next sail as it fills.
            if i in (0,2):
                d=length*(-.903 if i==0 else .855)
                x=f*half(d)*.76
                r((0,high-.44,z),(x,deck(d),d),.016,TAR,n=5)
        if sea and i==1:
            spindle(s,(0,high-2.249,z),(0,high-.848,z),.166,OAK,.129,n=14)
        if i==1 or not cara:
            spindle(s,(0,high-1.436,z),(0,high-.948,z),.491,OAK,.632,n=16)
            spindle(s,(0,high-1.076,z),(0,high-.942,z),.644,brass,n=16)
        if cara:
            fore_and_aft(s,slot,z,high,silk)
            slot+=1
            if i:pennant(s,(0,high,z),'972327',7.987,.771,i)
            else:mizzen_jib(s,z,high-.749)
        elif blackship:
            corsair(s,slot,z,high)
            if i==1:
                spindle(s,(0,high-2.711,z),(0,high-2.394,z),.947,TAR,1.199,n=21)
                spindle(s,(0,high-2.389,z),(0,high-2.293,z),1.232,brass,n=23)
            if i==0:
                spindle(s,(0,high-.198,z),(0,high+.936,z),.097,OAK,.05,n=9)
                pennant(s,(0,high+.921,z),'8d242c',3.473,.654,i)
            elif i==1:
                pennant(s,(0,high,z),'a8242e',7.421,.981,i)
            slot+=1
        else:
            tiers=3 if i==1 and not sea else 1 if i==0 else 2
            bottom=([5.78,4.529,4.731] if sea else [7.432,3.789,3.724])[i]
            cloth=high-bottom-.982
            for j in range(tiers):
                if tiers==3:part=[0,.409,.823,1]
                elif tiers==2:part=[0,.673 if sea else .508,1]
                else:part=[0,1]
                span=w*[1,.827,.551][j]
                h=cloth*(part[j+1]-part[j])
                sail(s,slot,(0,bottom+part[j]*cloth,z),span,h-(.467 if j<tiers-1 else .181),silk)
                slot+=1
            if sea and i==1:
                spindle(s,(0,high-.116,z),(0,high+1.597,z),.073,OAK,.064,n=11)
                pennant(s,(0,high+1.534,z),'e8dabe',3.276,1.788,i,True)
    if k=='frigate':
        sail(s,slot,(0,4.283,7.949),2.614,5.327,silk,lateen=True)
        spanker(s,-6.744,'c7af8a')
    if not cara:
        for j in range(11):
            z=-6.312+1.442*j
            for f in [-1,1]:
                hue=['9b2b1b','6d3129','362b29','b03223' if sea else '67402e'][j%4]
                x=f*half(z)*(.698 if j%3 else .483)
                lookout(s,x,z,outer.floor,1.737 if sea else 1.431,hue,j+f,j%3==0)
