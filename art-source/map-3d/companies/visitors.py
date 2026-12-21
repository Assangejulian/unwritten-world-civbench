"""Portraits for the class and era variants in web/assets/great-people."""
from weave import *
from inlay import weave as damask

DYE='e5cea5'
VELVET='671e21'
BLUE='243655'

def radial_surface(s,point,rows,cols,hue):
    """Share the centre vertex and close each ring without a duplicate seam."""
    start=len(s.xyz)
    s.point(point(0,0),hue(0,0) if callable(hue) else hue)
    for i in range(1,rows+1):
        ring=len(s.xyz)
        for j in range(cols):
            c=hue(min(i,rows-1),j) if callable(hue) else hue
            s.point(point(j/cols,i/rows),c,.963+.037*sin(1.734*j+.218*i))
        for j in range(cols):
            a,b=ring+j,ring+(j+1)%cols
            s.faces.append((start,b,a) if i==1 else (a-cols,b-cols,b,a))
    s.sheet.update(range(start,len(s.xyz)))

def codex(s,center,angle,color,size=1):
    x,y,z=center
    slant=(0,-.174,angle)
    w,h=1.472*size,1.756*size
    shell(s,(x,y,z),(w,h,.349),DYE,slant,cut=.12)
    for f in (-1,1):shell(s,(x-f*.036,y,z+f*.198),(w+.076,h+.091,.094),color,slant)
    start=V((x,y,z))+Euler(slant).to_matrix()@V((w*.51,0,0))
    up=V((-sin(angle),cos(angle),0))
    spindle(s,start-up*h*.528,start+up*h*.528,.231,color,n=16)
    for i in (-2,-1,1,2):
        at=start+i*up*h*.193
        spindle(s,at,at+up*.059,.246,brass,n=14)
    if s.low:return
    if color==BLUE:return
    center=V((x,y,z))
    for f in (-1,1):
        def corner(a,b):return center+Euler(slant).to_matrix()@V((a*w*.443,b*h*.449,.259*f))
        s.line([corner(u,v) for u,v in [(-1,-1),(-1,1),(1,1),(1,-1),(-1,-1)]],.018,brass)
        jewel(s,corner(0,0),(-.247*f,0,f),.281,brass,leather,9)

def roll(s,center,dir,length):
    a=V(center);q=V(dir).normalized()
    mounted=s.key=='visitor_general'
    writer=s.key=='visitor_writer'
    width=.163 if writer else .195 if mounted else .219
    u=q.cross(V((0,0,1))).normalized()
    v=q.cross(u)
    # Wind the end paper into each bore. Both cap normals face out and
    # the two ends touch the barrel even at the smaller field resolution.
    for f in (-1,1):
        def at(d):return a+q*f*d
        top=length*.5
        d=width if writer else .127
        spindle(s,at(-.004),at(.216),d,DYE,d,n=18,keep=True)
        spindle(s,at(.206),at(.367),d,DYE,width*.942,n=18,keep=True)
        spindle(s,at(.356),at(top),width*.933,'e0bc7c' if mounted else DYE,width,n=22)
        spindle(s,at(top-.032),at(top+.011),width*.926,'895729',n=20)
        def coil(t):
            r=width*(.96-.843*t)
            return at(top+.018)+r*(cos(tau*t*2.166)*u+sin(tau*t*2.166)*v)
        n=26 if s.low else 55
        s.line([coil(j/n) for j in range(n+1)],width*.134,'f0dda8',6)
        s.line([at(.188)+v*d,at(.352)+v*(width*.949),at(top)+v*width],.013,'bd9861')
        for j in range(2):
            t=top-.123-j*.066
            spindle(s,at(t),at(t+.027),width+.003,'b28749' if not mounted else 'bd782c',n=18)
        if writer:
            spindle(s,at(top-.074),at(top+.04),.184,'6c381f',n=20)
            spindle(s,at(top+.029),at(top+.149),.131,brass,.125,n=14)
        else:
            spindle(s,at(.349),at(.423),width+.012,VELVET if mounted else hide,n=18)
    if mounted:
        wax=a+q*.418+v*(width+.012)
        spindle(s,wax-.023*v,wax+.034*v,.153,'92321a',.144,n=16)
        jewel(s,wax+.031*v,v,.094,'872a14','cb5733',7)
        for f in (-1,1):
            s.line([wax+f*u*.067,wax+f*u*.19-.177*q,wax+f*u*.252-.374*q],.029,'9b3422',6)

def brush(s,at,dir):
    q=V(dir).normalized()*(.788 if s.key=='visitor_artist' else .974);p=V(at)
    spindle(s,p-q*.22,p+q*1.494,.039,'5f3723',.051,n=8)
    spindle(s,p+q*1.438,p+q*1.586,.062,brass,n=10,keep=True)
    spindle(s,p+q*1.563,p+q*1.881,.078,'311f18',.017,n=10,keep=True)

def astrolabe(s):
    """A pierced brass disk with gilt calendar rings and a star-shaped rete."""
    s.joint('dial','handR',(1.64,4.84,.93))
    c=V((1.641,5.974,1.021))
    def at(x,y,z=0):return c+V((x,y,z))
    enamel('c39242','9b6c2d','cba64f',metal=.81)
    spindle(s,at(0,-1.333),at(0,-.648),.062,'916431',.086,n=14)
    spindle(s,at(0,-.831),at(0,-.631),.131,'cba64f',.107,n=14,keep=True)
    spindle(s,at(0,0,-.047),at(0,0,.049),.689,'95642e',n=44)
    spindle(s,at(0,0,.041),at(0,0,.069),.612,'77501e',n=42)
    def pt(a,r,z=.079):return at(r*cos(a),r*sin(a),z)
    def rim(r,h,w,hue):
        s.line([pt(tau*i/42,r,h) for i in range(43)],max(.055,w) if s.low and r>.661 else w,hue,6)
    for r,h,w,hue in ((.68,.046,.048,'c39242'),(.637,.064,.02,'eed599'),(.518,.076,.024,'dca04f'),
                       (.331,.093,.026,'9b7122'),(.111,.113,.03,'d4b35d'),(.657,-.056,.039,'ce9c4d')):
        rim(r,h,w,hue)
    for i in range(12):
        a=tau*i/12
        r=.506 if i%3==0 else .447
        s.rod(pt(a,.102,.103),pt(a,r,.105),.023,'d5aa54',.016,n=8)
        s.orb(pt(a,.419,.103),(.043,.043,.048),'e5c373',8)
        s.panel([pt(a-.193,.218,.103),pt(a,.181,.106),pt(a,r,.112)],'ba8a37')
        s.panel([pt(a+.193,.218,.102),pt(a,.181,.107),pt(a,r,.112)],'ddbb60')
        if s.low:continue
        for j in range(6):
            b=a+tau*j/72
            s.line([pt(b,.536,.082),pt(b,.618 if j==0 else .578,.086)],.012,'ebc677',5)
    spindle(s,pt(.482,-.567,.124),pt(.482,.581,.124),.037,'dbad57',.014,n=9)
    jewel(s,at(0,0,.123),(0,0,1),.112,'cba64f','224552',8)
    for f in (-1,1):s.rod(at(f*.113,.606),at(0,.814),.051,'cc9949',n=10)
    s.line([pt(tau*i/24,.111,.011)+V((0,.861,0)) for i in range(25)],.031,'c39242',8)

def scholar(s,key):
    # The documents and the lute have two contact points. Their frame hangs
    # from the chest and the two palms meet it independently during animation.
    s.joint('study','chest',(0,6.187,1.423))
    o,l,r=s.orb,s.loft,s.rod
    if key=='engineer':
        # A tall roll unfurls diagonally over the near hand. Model the return
        # at each end as an actual curl, including the visible bore.
        def page(u,v):
            a=u-.5
            b=v-.5
            x=a*2.153+b*1.227+.044*cos(3.246*v)
            return (x*.918-.054,6.147+2.881*b-.144*a+.068*cos(5.611*u),
                    1.426+.232*x+.142*sin(5.847*v-1.72*u)+.113*sin(pi*u))
        hanging(s,page,23,23,lambda i,j:tint('dac59c',.952+.059*cos(.217*j+.611*i)))
        for v in (0,1):
            f=2*v-1
            def curl(u,t):
                a=t*tau*1.273
                radius=.227*(1-.592*t)
                return V(page(u,v))+V((.273*f*radius*sin(a),f*radius*sin(a),radius*cos(a)-.227))
            hanging(s,curl,16,17,lambda i,k:tint('ddc69c',.976-.021*i))
            for u in [0,1]:
                s.line([curl(u,i/26) for i in range(27)],.019,'9f825e',6)
        for u in (0,1):s.line([page(u,i/30) for i in range(31)],.018,'b69a72',6)
        if not s.low:
            def mark(u,v):return V(page(u,v))+V((-.006,0,.016))
            def rule(u,v,l):
                s.line([mark(u+l*i/7,v) for i in range(8)],.008,'957951',5)
            for i in range(7):
                rule(.134,.173+i*.047,.311+.135*cos(i*2.79))
            for j in range(4):
                u=.586+(j%2)*.168;v=.229+(j//2)*.278
                s.line([mark(u+.128*a,v+.219*b) for a,b in ((0,0),(0,1),(1,1),(1,0),(0,0))],.008,'987345',5)
            for v in (.089,.135,.884):rule(.121,v,.756)
            # Isometric roof lines with measured courses of masonry.
            for i in range(3):
                for j in range(2):
                    x=.186+i*.135;y=.616+j*.112
                    s.line([mark(x+.12*u,y+.084*v) for u,v in
                            ((0,0),(.6,-.33),(1,.01),(1,.71),(.6,1.27),(0,.946),(0,0))],.008,'ac8858',5)
                    s.line([mark(x+.12*u,y+.084*v) for u,v in
                            ((0,.946),(.472,.659),(1,.71))],.006,'bc9768',5)
                    s.line([mark(x+.12*.472,y+.084*.659),mark(x+.073,y-.025)],.006,'a3804e',5)
        s.use('handR')
        a=V((1.641,4.836,.932))
        for f in [-1,1]:
            b=a+V((.374*f,-1.471,.076))
            spindle(s,a,b,.079,brass,.042,n=12)
            spindle(s,b,b+V((.108*f,-.551,.022)),.043,'84654b',.009,n=9)
        spindle(s,a,a+V((0,.493,0)),.092,brass,.059,n=14)
        jewel(s,a+V((0,.078,.096)),(0,0,1),.178,brass,iron)
        jewel(s,a+V((0,.078,.234)),(0,0,1),.063,gold,hide)
    if key=='artist':
        # Sweep from the hand cut-out to the rim on both faces. The wooden
        # bridge across the opening runs through the curled fingers.
        def board(x,v,h=0):
            return 2.206+x,5.967-.667*v+.745*h,2.164+.745*v+.667*h
        def rim(u,v,h):
            q=u*tau
            a=-.819+.439*cos(q);b=-.322+.446*sin(q)
            return board(a*(1-v)+1.52*v*cos(q),b*(1-v)+1.097*v*sin(q),h)
        for f in (-1,1):
            hanging(s,lambda u,v:rim(u,v,f*.054),4,51,'a86739' if f>0 else '764427')
            hanging(s,lambda u,v:rim(u,(f+1)*.5,(v-.5)*.109),3,51,'834720')
        r(board(-1.296,-.322,-.084),board(-.312,-.322,-.084),.11,'70391d',n=16)
        for i,hue in enumerate(['952820','28456a','dfb36b','f6e1b1','593a2e','38513e','b4542f','563145','b7956d']):
            q=-1.891+i*.568
            x=(1.124+.07*cos(i*7.35))*cos(q);z=.807*sin(q)
            def pigment(u,v):
                a=u*tau
                radius=(.242+.039*cos(3*a+v*2)+.019*sin(5*a+i))*v
                height=.073+.097*(1-v)**1.43+.022*cos(3*a+i+4*v)*sin(pi*v)
                return board(x+cos(a)*radius+.034*i/9,z+radius*sin(a)*.754,height)
            radial_surface(s,pigment,7,22,hue)
            if not s.low:s.line([pigment(.21+.09*j,.34) for j in range(5)],.016,tint(hue,1.326),6)
        s.joint('reed','handL',(-1.64,4.84,.93))
        for i in range(2):
            brush(s,(-1.697+.097*i,4.84,1.019+.026*i),(-.117+.22*i,1,.037))
    if key=='merchant':
        codex(s,(-1.127,5.881,1.004),.167,'714329',.929)
        s.use('handR')
        l([(3.39,.25,.236,.974,1.641),(3.597,.534,.48,.934,1.641),(3.968,.55,.557,.902,1.641),
           (4.48,.241,.22,.903,1.641),(4.652,.367,.356,.933,1.641)],'6f4329',32,.061)
        for j in range(13):
            q=tau*j/13
            def pleat(v):
                d=.257+.337*sin(v*pi)+.067*cos(4.179*j)
                return (1.641+d*sin(q+.061*v),4.514-1.009*v,.937+d*cos(q+.061*v))
            s.contour([(*pleat(v),r0) for v,r0 in [(0,.043),(.17,.091),(.514,.118),(.832,.073),(1,.019)]],
                      tint('724328',.964+.236*cos(4.519*j)),8)
        l([(4.365,.321,.358,.928,1.641),(4.517,.31,.323,.929,1.641)],hide,24,.043)
        for i in range(3):
            y=4.404+.073*i
            l([(y,.327,.357,.926,1.641),(y+.039,.349,.375,.929,1.641)],'bd8540',24,.047)
        for f in (-1,1):
            s.line([(1.641+.306*f,4.453,.882),(1.641+.232*f,4.617,.957),
                    (1.641+.116*f,4.834,1.034),(1.641,4.973,1.037)],.051,'b1843d',7)
        for f in [-1,1]:
            s.line([(1.641+f*.364,3.726,.617),(1.641+f*.269,4.097,.531),
                    (1.641+f*.198,4.441,.771),(1.631,4.898,.944)],.044,brass)
    if key in ('scientist','scientist_modern'):
        codex(s,(-.86,6.069,1.027),-.191 if key=='scientist' else -.157,hide if key=='scientist' else BLUE,1.088 if key=='scientist' else .961)
        if key=='scientist':
            astrolabe(s)
    if key=='writer':
        roll(s,(.912,5.868,1.556),(1,.449,.143),3.126)
        s.joint('reed','handL',(-1.64,4.84,.93))
        brush(s,(-1.647,4.84,1.017),(0,1,0))
        for i in range(3):
            y=5.161+i*.096
            spindle(s,(-1.647,y,1.017),(-1.647,y+.041,1.017),.057,brass,n=10)
    if key in ('general','scientist_renaissance'):
        left=key!='general'
        center=V((-1.64 if left else 1.64,4.84,.93))
        s.joint('charter','handL' if left else 'handR',center)
        roll(s,center+V((0,0,.145)),(0,1,0),2.489 if left else 2.066)
    if key=='musician':lute(s)

def lute(s):
    """Construct the bowl, bent pegbox and soundboard in the playing frame."""
    p=V((-.422,5.972,1.257))
    along=V((.855,.519,.028)).normalized()
    up=V((-.519,.855,0)).normalized()
    out=along.cross(up)
    def loc(a,h,z):return p+a*along+h*up+z*out
    # Narrow toward the neck. Each rib follows the same join at the rim.
    def pear(q):
        return 1.263*cos(q)+.247*cos(q)**2,.954*sin(q)*(1-.216*cos(q))
    def body(u,v):
        a,h=pear(tau*u)
        d=.117+v*1.453
        return loc(a*sin(d),h*sin(d),.411-.676*cos(d))
    n=9 if s.low else 17
    for i in range(n):
        def rib(u,v):return body((i+u)/n,v)
        hanging(s,rib,5 if s.low else 11,4 if s.low else 7,tint('60311b' if i%2 else '763e22',1+.071*cos(3*i)))
        if not s.low:s.line([rib(0,k/11) for k in range(12)],.013,'a86c37',5)
    def board(u,v):
        a,h=pear(tau*u)
        return loc(a*v,h*v,.417+.019*(1-v*v))
    radial_surface(s,board,8 if s.low else 16,37 if s.low else 77,
            lambda i,j:tint('c88a48',1+.138*sin(j*2.184)+.069*cos(4.291*i+j*.924)))
    for v,r,c in [(1,.037,'472514'),(.943,.013,'efd08a'),(.916,.009,'935425')]:
        if not s.low or v==1:s.line([board(i/62,v) for i in range(63)],r,c,7)
    # Rosette lattice and a bridge under the strings.
    a=.491
    spindle(s,loc(a,0,.426),loc(a,0,.451),.336,'321d11',n=33)
    for rad in (.229,.313,.359):
        s.line([loc(a+rad*cos(tau*j/37),rad*sin(tau*j/37),.46) for j in range(38)],.019,'e4bb69',6)
    for i in range(9):
        q=tau*i/9
        def petal(t):
            r=.17+.093*cos(t)
            return loc(a+r*cos(q)-.067*sin(t)*sin(q),r*sin(q)+.067*sin(t)*cos(q),.461)
        s.line([petal(tau*j/17) for j in range(18)],.011,'bb7731',5)
    spindle(s,loc(-.624,-.377,.477),loc(-.624,.377,.477),.059,hide,n=12)
    for h in (-1,1):
        spindle(s,loc(-.624,.369*h,.477),loc(-.623,.543*h,.457),.069,'50301f',.013,n=8)
    def neck(u,v):
        a=1.071+2.386*v
        q=u*tau
        return loc(a,(.212-.072*v)*signed(sin(q),.762),.279+.143*signed(cos(q),.427))
    hanging(s,neck,9,16,'502616')
    for i in range(12):
        v=1-.961**i
        s.line([neck(u,v) for u in [.769,.847,1,1.153,1.231]],.012,'c69c61',5)
    for i in range(6):
        v=(i-2.5)*.056
        if not s.low:s.line([loc(-.622,v*1.256,.548),loc(1.38,v,.508),loc(3.411,v*.734,.458)],.009,DYE,5)
    spindle(s,loc(3.342,0,.277),loc(3.913,0,-.28),.167,wood,.109,n=11)
    for i in range(4):
        t=.163+.232*i
        w=.303-.073*t
        c=loc(3.342+.571*t,0,.276-.556*t)
        spindle(s,c-w*up,c+w*up,.039,brass,n=8)
        for f in (-1,1):s.orb(c+f*w*up,(.074,.048,.079),'62361e',12)

def silk(s,key,f,h,hue,trim):
    # A small pendulum below the forearm. Only the lining of the opening
    # rotates with the elbow. The gathered weight below it follows gravity.
    x=f*1.553
    if key=='artist' and f>0:x+=.094
    height={'artist':1.232,'writer':2.087,'scientist':1.761,'merchant':1.261,
            'musician':.748 if f<0 else 1.103,'engineer':1.104}[key]
    if (key=='artist' and f>0) or (key=='scientist' and f<0):
        height*=.791
    if key in ('merchant','engineer'):height*=.856 if key=='merchant' else .692
    s.joint('sleeve'+h,'elbow'+h,(x,5.526,.36))
    if key=='scientist' and f>0:
        # The long ivory sleeve falls behind the raised hand. Pleats share
        # a continuous hem and the forearm is visible through the opening.
        def sleeve(u,v):
            a=tau*u
            wave=.062*sin(8*a+2*v)+.024*sin(16*a-3*v)
            d=.384+.178*sin(pi*v)+wave
            return x+d*sin(a)+.161*v,5.899-1.786*v+.367*v*cos(a),.182-.617*v+d*cos(a)
        hanging(s,sleeve,19,36 if s.low else 72,lambda i,j:tint('e7d4ad',.918+.137*cos(.682*j+.074*i)))
        for v in (.847,.946,.982):
            s.line([sleeve(j/45,v) for j in range(46)],.028,'b18948' if v<.95 else 'e3cb94',7)
        return
    def shape(q,v):
        w=sin(pi*v)**.4
        drape=.427+.196*w-.212*v+.045*cos(8*q+v)
        cut=.614 if key=='engineer' else .832 if key=='merchant' else .79 if (key=='artist' and f>0) or (key=='scientist' and f<0) else 1
        return (x+f*.182*v+sin(q)*drape*cut,5.827-height*v+.137*cos(2*q)*v,
                .302-.34*v+(.511+.216*w-.256*v+.026*sin(9*q))*cos(q)*cut)
    rows=[1,.963,.814,.633,.381,.155,.07,0]
    s.loft([(v,1,1) for v in rows],hue,34,warp=lambda x,y,z,q,j:shape(pi*.5-q,rows[j]))
    def lip(u,offset=0):
        q=u*pi
        v=.167+.751*sin(q)
        dx=.203+.328*sin(q)
        a=.707 if key=='engineer' else .841 if key=='merchant' else 1
        return x+f*(dx*a+offset+.043*cos(11*u)),5.827-height*v,.271+.601*a*cos(q)-.332*v+.136*sin(q)
    if key=='engineer':return
    for d,col in [(-.147,tint(hue,.774)),(-.076,trim),(.04,tint(hue,1.112))]:
        s.line([lip(i/23,d) for i in range(24)],.068 if d<0 else .036,col,7)
    if not s.low:
        for i in range(9):
            u=(i+.5)/9
            s.orb(lip(u,-.071),(.061,.084,.061),tint(trim,1.186),9)

def sleeves(s,key,c,t):
    for f,h in [(-1,'L'),(1,'R')]:
        if key in ('writer','scientist','merchant','artist') and not (key=='scientist' and f>0):
            s.use('elbow'+h)
            hue=DYE if key in ('engineer','scientist','artist') else c
            ring=[(4.976,.311,.319,.702,f*1.627),(5.037,.559,.536,.618,f*1.628),
                  (5.111,.622,.641,.456,f*1.619),(5.243,.559,.639,.314,f*1.585),
                  (5.612,.49,.592,.178,f*1.559),(5.931,.444,.482,.041,f*1.505)]
            if key=='scientist' and f<0 or key=='artist' and f>0:
                ring=[(y+.239*(1-j/5),w*(.517+.092*j),d*(.517+.092*j),z-.237*(1-j/5),x)
                      for j,(y,w,d,z,x) in enumerate(ring)]
            elif key in ('writer','artist','engineer','merchant'):
                ring=[(y+.101*(1-j/5),w*(.722+.051*j),d*(.722+.051*j),z-.113*(1-j/5),x)
                      for j,(y,w,d,z,x) in enumerate(ring)]
            s.loft(ring,hue,34,.053,warp=lambda x,y,z,q,k:(x,y+.164*z+.086*sin(5*q),z-.161*cos(2*q)))
            for k in (1,2):
                s.loft(ring[k:k+2],t if k==1 else tint(hue,.79),34,.053,
                   warp=lambda x,y,z,q,j:(x+.033*cos(q),y+.164*z+.081*sin(5*q),z-.161*cos(2*q)+.034*sin(q)))
        if key=='engineer':
            # Linen is pushed up to the elbow, exposing a sun-browned forearm.
            s.use('elbow'+h)
            def crease(x,y,z,q,j):
                return x,y+.172*z+.037*sin(5*q+j*.496),z+.026*sin(4*q-2.26*j)
            s.loft([(5.649,.362,.416,.257,1.537*f),(5.708,.441,.504,.217,1.524*f),
                    (5.774,.459,.522,.147,1.501*f),(5.823,.397,.487,.113,1.498*f),
                    (5.938,.518,.554,.029,1.474*f),(6.133,.474,.458,-.033,1.461*f)],
                   'e1c395',32,.025,crease,blend=lambda k:min(1,.244*k))
        if key in ('scientist','writer','artist','merchant','musician','engineer'):
            lining=DYE if key in ('artist','scientist','engineer') else c
            silk(s,key,f,h,lining,DYE if key in ('writer','scientist') else t)
        if key in ('scientist_modern','scientist_renaissance','musician'):
            hue={'scientist_modern':'343337','scientist_renaissance':'362d25','musician':'47402b'}[key]
            s.use('shin'+h)
            x=f*.536
            f0=.061 if key=='musician' else .167 if key=='scientist_modern' else .259
            def crease(u,y,z,q,k):
                ripple=.068*sin(q*3.081+1.612*k)*math.exp(-((y-.899)/.572)**2)
                a=cos(q)
                return (u+.011*sin(q*7+1.432*y),y+ripple+.051*sin(2*q+k),
                        z+.043*math.exp(-(a/.146)**2)*max(0,sin(q)))
            lower=[(.487+f0,.407,.408,-.041,x),(.538+f0,.426,.419,-.047,x),
                   (.682+f0,.381,.376,-.052,x),(.881+f0,.46,.428,-.066,x),
                   (1.131+f0,.438,.451,-.011,x),(1.575,.423,.467,.006,x),
                   (1.931,.446,.454,.041,x),(2.364,.441,.457,.084,x),(2.59,.407,.423,.093,x)]
            s.loft(lower,hue,29,.027,crease,blend=lambda i:max(0,min(.787,(lower[i][0]-2.007)*1.351)))
            s.loft([(y,w+.014,d+.016,z,u) for y,w,d,z,u in lower[:2]],tint(hue,.718),27,.029,crease)
            if not s.low:
                seam=[crease(x+w*f,y,z+.009,0 if f>0 else pi,k)
                      for k,(y,w,d,z,_) in enumerate(lower[:7])]
                s.line(seam,.011,tint(hue,1.257),5)
            s.use('thigh'+h)
            s.loft([(2.197,.399,.406,.074,x),(2.422,.431,.478,.087,x),(2.781,.468,.471,.076,x),
                    (3.358,.489,.513,.036,x),(4.394,.515,.534,-.021,x)],hue,27,.022)

def travelling_coat(s,modern):
    # Cut centre-front and back vents. The sides fall behind the advancing knee.
    s.joint('coatTail','pelvis',(0,5.193,-.212))
    hue='d2d1cc' if modern else '5e2926'
    for f in (-1,1):
        def panel(u,v):
            slit=(.731 if f<0 else .803)*v*v
            a=.042+.139*v+slit+(pi-.103-.219*v-slit)*u
            ripple=sin(6*a-.671*v)+.4*cos(14*a+5*v)
            w=1.17+v*(.391+.068*ripple)
            rad=.915+v*(.518+.102*ripple)
            flare=.813 if modern else .872
            x=f*w*sin(a)
            y=5.367-v*(2.797+.137*(not modern))+.061*sin(6*a+2*v)*v+.057*v*u
            y+=.456*v*(1-u)**5 if f>0 else -.136*v*(1-u)**3
            z=rad*cos(a)-flare*v*v+.288*v*cos(a)-.148*v*f
            return x,y,z
        if modern:
            hanging(s,panel,15,29,lambda i,j:tint(hue,1.006+.067*cos(.777*j+.181*i)))
        else:
            damask(s,'mantle',lambda u,v,k:panel(.5*u,v),hue,'cd945b',32,47,f>0,f<0)
            hanging(s,lambda u,v:panel(.5+.5*u,v),15,19,hue)
        width=.023 if modern else .056
        trim='b1b1b1' if modern else 'af7751'
        for v in (.969,1):s.line([panel(i/34,v) for i in range(35)],width,trim,7)
        s.line([panel(.009,i/14) for i in range(15)],width,trim,7)
        if not modern:
            s.line([panel(.821,.049),(f*.484,5.239,-.681),(f*.056,5.241,-.778)],.124,hue,9)
            def velvet(u,v):
                x,y,z=panel(.018+u*.123,v)
                return x+.019*f,y,z+.022
            hanging(s,velvet,21,6,lambda i,j:tint('945e31',.87+.321*cos(.833*i+2.61*j)))
            for i in range(13):
                loc=velvet(.518,(i+.5)/13)
                jewel(s,loc,(.363*f,.039,1),.109,'79401d','c3844a',6)
        s.use('chest')
        if modern:
            def jacket(u,v):
                q=.31*(1-v)+u*(pi-.31+.31*v)
                y=7.877-2.929*v
                w=.593+.856*sin(min(v,.376)*4.41)-.322*v
                return (f*w*sin(q),y,(.513+.576*sin(min(.368,v)*4.774)-.172*v)*cos(q))
            hanging(s,jacket,22,25,lambda i,j:tint('d0d0ca',1.026+.044*sin(2*i+.382*j)))
            for j in range(4):
                s.orb((.063,5.155+.453*j,.981+.03*j),(.046,.048,.039),'b5b2aa',10)
            shell(s,(f*1.073,5.506,.577),(.647,.776,.162),'e6e1d8',(0,.774*f,.071*f),.166)
            s.line([(f*.845,5.882,.851),(f*1.041,5.836,.732),(f*1.271,5.779,.457)],.029,'b6b7ae',6)
            # The two folds of a notched collar sit on a continuous facing.
            # Its inner edge turns under the front, including in the field mesh.
            outline=[(.536,7.893,.341),(.872,7.591,.614),(.985,7.224,.845),
                     (.691,7.107,1.002),(.973,6.979,.893),(.691,6.662,1.004),
                     (.355,6.281,1.071),(.095,6.043,.942)]
            def facing(u,v):
                i=min(6,int(v*7))
                a,b,c=V(outline[i]).lerp(V(outline[i+1]),v*7-i)
                inner=V(jacket(.008,(7.877-b)/2.929))
                x,y,z=inner.lerp(V((a*f,b,c)),u)
                return x,y,z+.123*sin(pi*u)*sin(pi*v)**.4-.105*(1-u)**8
            hanging(s,facing,21,7,lambda i,j:tint('e2e2de',.922+.074*sin(j*.659+i*.158)))
            s.line([facing(1,j/14) for j in range(15)],.029,'bebeb7')
            s.line([(f*.247,7.819,.597),(f*.216,7.552,.883),(f*.116,7.142,1.08)],.078,'dedfdb')
            s.contour([(0,7.713,.821,.091),(0,7.178,1.064,.101),(0,6.677,1.102,.126)],BLUE)
        else:
            # A short cape over the shoulder, independent of the swinging skirts.
            def velvet(u,v):
                a=.733+u*2.522
                w=1.031+.989*v
                d=.757+.733*v+.063*sin(18*a)
                return (f*w*sin(a),7.817-v*(1.381+1.321*u)+.116*cos(5*a)*v,d*cos(a)-.519*v)
            hanging(s,velvet,14,25,lambda i,j:tint('532322',.961+.164*cos(j*2.143+i*.09)))
            for v in [.877,1]:s.line([velvet(i/26,v) for i in range(27)],.029,'996535')
        s.use('elbow'+('L' if f<0 else 'R'))
        # Turned linen cuffs lie over the wrist, with small crimps on the
        # older gown and a buttoned placket on the modern coat.
        def gather(x,y,z,q,k):
            return x,y+.274*(z-.478)+.033*sin(q*8),z
        s.loft([(5.041,.307,.332,.737,1.626*f),(5.132,.343,.357,.698,1.617*f),
                (5.282,.355,.364,.627,1.589*f),(5.343,.342,.407,.563,1.589*f)],
               'cbc7bd' if modern else 'd6c4a3',31,.024 if modern else .078,gather)
        if modern:
            s.orb((1.954*f,5.244,.659),(.043,.053,.059),'ada997',9)
        else:
            for j in range(18):
                a=j*tau/18
                s.contour([(f*1.609+.333*sin(a),5.274+.087*cos(a),.606+.329*cos(a),.058),
                           (f*1.637+.312*sin(a),5.033+.093*cos(a),.726+.341*cos(a),.062),
                           (f*1.641+.342*sin(a),4.966+.139*cos(a),.756+.349*cos(a),.022)],
                          tint('dfc7a0',.946+.131*cos(1.734*j)),6)
        s.use('coatTail')
    s.use('chest')
    if modern:
        s.loft([(7.636,.717,.614),(7.83,.573,.511),(8.086,.49,.478)],'e6e5df',33,.016,
               warp=lambda x,y,z,q,k:(x,y-.196*max(0,sin(q))**2,z))
        s.line([(0,7.681,.804),(0,7.282,1.068),(0,6.798,1.136)],.096,'172e47',8)
        shell(s,(0,7.57,.962),(.215,.218,.17),'25324c',(-.112,0,.721),.213)
    else:
        # A gathered ruff with scalloped edges and fine parallel bindings.
        def ruff(u,v):
            q=tau*u
            d=.446+.373*v+.029*sin(34*q)
            return (d*sin(q),8.074-v*.317-.124*max(0,cos(q))+.082*v*sin(31*q),d*cos(q)+.073)
        n=46 if s.low else 154
        hanging(s,ruff,11,n,lambda i,j:tint('ead6b3',.931+.106*cos(tau*31*(j+.411)/n)))
        s.line([ruff(j/n,1) for j in range(n+1)],.031,'e3c191',7)
        if not s.low:
            for i in range(31):
                s.line([ruff((i+.219)/31,j/8) for j in range(9)],.017,'f4dfbd',6)

def triumph(s,c):
    # The red fan follows the meridian of the bowl. The space below the
    # trailing edge keeps the mantle clear through the head turn.
    l,o,r=s.loft,s.orb,s.rod
    bronze='b68043'
    enamel(bronze,'c9924d','edc676',metal=.81)
    l([(8.993,.724,.801),(9.194,.831,.863),(9.486,.769,.836),
       (9.741,.614,.654),(9.88,.372,.443),(9.94,.114,.168)],bronze,40,.012,
      warp=lambda x,y,z,q,j:(x,y+.143*z,z))
    for i,col in enumerate(['6e4524','edc676',bronze]):
        y=9.058+i*.068
        l([(y,.811,.965),(y+.062,.846,.984),(y+.102,.824,.912)],col,42,.014,
          warp=lambda x,y,z,q,k:(x,y+.191*z,z))
    for f in (-1,1):
        o((.698*f,8.927,.135),(.134,.258,.265),bronze,18)
        jewel(s,(.805*f,8.91,.118),(f,0,.101),.136,gold,'754529')
        s.contour([(.183*f,9.28,.904,.025),(.415*f,9.51,.639,.057),(.491*f,9.594,.402,.054),
                   (.462*f,9.762,-.134,.026)],'edc676',8)
        s.panel([(.703*f,8.913,.193),(.702*f,8.738,.234),(.624*f,8.386,.057),(.71*f,8.513,-.206),
                 (.761*f,8.82,-.327)],bronze)
        s.line([(.731*f,8.722,.244),(.629*f,8.384,.061),(.729*f,8.513,-.206)],.028,gold,6)
    def plume(q,k,x=0):
        return x,9.441+k*cos(q)+min(0,1.813+q)*.471,-.209+k*1.087*sin(q)
    def metal_band(u,v):
        return plume(-2.12+3.116*u,.431+.367*v,.125)
    for f in (-1,1):
        hanging(s,lambda u,v:V(metal_band(u,v))*1+V(((f-1)*.125,0,0)),4,28,'754529')
        s.line([plume(-2.129+3.124*j/26,.772,.133*f) for j in range(27)],.082,'c9924d')
    from portrait import lock
    # Vary the lengths and curvature of the horsehair, splitting each band
    # into four wind-swept wisps as it emerges from the crest box.
    c='a01b13'
    n=21 if s.low else 64
    for j in range(n):
        q=-2.281+3.302*j/(n-1)
        h=1.359+.066*cos(q*2)+.029*sin(15*q)+.043*sin(j*6.124)
        def hair(t,x=0):
            a=q-.14*t*t+.051*sin(4*t-j*.084)*(1-t)
            return plume(a,.673+(h-.673)*t,x+(.036*sin(j*4.173)+.011)*t*t)
        s.contour([(*hair(k/6),.114-.087*(k/6)**3) for k in range(7)],
                  tint(c,1.016+.199*cos(.547*j)),9)
        if s.low:continue
        for f in (-1,1):
            for k in range(2):
                path=[]
                for i in range(9):
                    t=.16+.859*i/8+.037*cos(k*6.048+j*1.419)
                    x=f*((.095+.034*k)*(.93+.174*sin(t*pi*2))-.011*t*t)
                    p=V(hair(t,x))
                    p.y+=.036*k*sin(q)*t
                    p.z-=.034*k*cos(q)*t
                    path.append((*p,.002+(.027 if k else .046)*sin(pi*i/8)**.427))
                lock(s,path,(1,0,0),tint(c,1.031+.352*sin(2.17*j+3.177*k)),.722)
    # Embossed brow wings terminate at the temple hinges.
    for f in (-1,1):
        for i in range(4):
            points=[]
            for j in range(11):
                t=j/10
                q=.133+.136*i+.289*t
                points.append((f*.822*sin(q),9.427+.296*t-.059*i,.922*cos(q)-.259*t,.006+.033*sin(pi*t)))
            s.contour(points,'e0ab53',8)
    jewel(s,(0,9.447,.919),(0,.263,1),.107,bronze,gold,7)
    for j in range(9):
        x=(j-4)*.049
        s.contour([(x,8.969,-.873,.11),(x+.048,8.758,-1.224,.157),
                   (x+.083,8.181,-1.391,.111),(x-.063,7.918+.116*cos(4*j),-1.592,.027)],tint(c,1+.118*cos(4*j)),8)
    s.use('chest')
    def scarf(u,v):
        # Carry the red mantle across the breast and down the far side.
        # Pleats radiate from the brooch on the near shoulder.
        q=tau*(.5-u)
        t=sin(q)
        b=cos(q)
        slope=sin(2.271*q+.849)*.048+.077*cos(3*q-.331)
        y=7.961-.346*max(0,t)+.08*max(0,-b)+slope
        y-=v*(.769+.291*t-.147*max(0,-t)+.16*max(0,b))
        fold=.104*sin(14.3*v-2.231*q)+.021*sin(31.7*v-.814*q)
        size=.583+.557*sin(1.726*v)
        back=.312*max(0,-b)
        radius=size+fold
        x=(.753+1.266*sin(1.63*v)+fold)*t
        z=(radius+back+.211*v)*b-.084*(1-v)
        # The right shoulder bears the lower end of the wrap.
        sag=max(0,t)*sin(pi*v)
        return x+.232*sag,y-.168*sag,z+.133*sag
    hanging(s,scarf,28,68,lambda i,j:tint(c,1.044+.221*cos(.533*i-.211*j)+.057*sin(.4*i+.571*j)))
    for v in [.045,.859,.963,.998]:
        seam='bc6327' if v==.963 else tint(c,1.171 if v<.97 else .742)
        s.line([scarf(j/72,v) for j in range(73)],.018 if v<.97 else .033,seam,6)
    def fold(u,v):
        t=(u-.5)*pi*1.221
        r=.471+.608*sin(v*1.794)
        return (.618+.741*v+r*cos(t),7.879-.834*v+.073*sin(4*t+v*5)-.133*abs(sin(t)),
                r*sin(t)*.824-.035*cos(9*t))
    hanging(s,fold,19,42,lambda i,j:tint('971918',.912+.182*cos(1.221*i+.412*j)))
    s.line([fold(j/32,.977) for j in range(33)],.033,'8a2017',7)
    jewel(s,(-.818,7.518,1.104),(-.348,.092,1),.315,bronze,'edc676',12)
    jewel(s,(-.854,7.531,1.197),(-.348,.092,1),.168,'bd8441','ffd382',9)
    for i in range(8):
        q=i*tau/8
        z=1.144+.082*cos(q)
        o((-.835+.236*cos(q),7.521+.236*sin(q),z),(.036,.04,.041),'e6bd75',9)
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('elbow'+h)
        rows=[(5.129,.246,.249,.667,1.611*f),(5.183,.278,.291,.614,1.604*f),(5.458,.359,.414,.389,1.558*f),
              (5.593,.371,.447,.293,f*1.545)]
        l(rows,bronze,26,.021)
        for j in [0,2]:
            l([(y,w+.021,d+.029,z,x) for y,w,d,z,x in rows[j:j+2]],'edc676',26)
        s.use('shin'+h)
        a=f*.536
        l([(.836,.379,.446,.007,a),(1.316,.416,.493,.006,a),(1.877,.468,.532,.016,a),
           (2.218,.449,.589,.039,a),(2.442,.408,.567,.061,a),(2.568,.296,.455,.067,a)],bronze,28,.013,
          warp=lambda x,y,z,q,k:(x,y+.196*z,z+.042*max(z,0)*sin(13*q)))
        s.contour([(a,.547,.44,.019),(a,.966,.502,.062),(a,1.883,.577,.094),(a,2.54,.731,.043)],'edc676')
        jewel(s,(a,2.428,.623),(0,.141,1),.297,bronze,'edc676',10)
        a0=a
        for j in range(3):
            dy=.326*j
            for g in (-1,1):
                def stem(u):
                    a=.093+(.814+.243*j)*u
                    return (a0+g*(.423-.056*u)*sin(a),1.252+dy-.167*u+.157*sin(pi*u),
                            .041+.537*cos(a)+.027*sin(3*a))
                s.line([stem(k/11) for k in range(12)],.024,'edc676',6)
        for y,w,d in [(.884,.396,.457),(2.126,.458,.598)]:
            l([(y,w,d,.047,a),(y+.079,w+.014,d+.003,.048,a)],'c9924d',26,
              warp=lambda x,y,z,q,k:(x,y-.107*sin(q),z))
        s.use('foot'+h)
        for i in range(3):
            u=.471+.099*i
            s.line([(a-.381,.192,u+.048),(a-.304,.342,u+.094),(a,.396,u),
                    (a+.327,.317,u-.126),(a+.369,.143,u-.083)],.043,bronze,7)
    s.use('pelvis')
    l([(4.837,1.192,.958),(5.017,1.184,.954),(5.183,1.141,.972)],'693322',36)
    for i in range(18):
        q=tau*i/18
        jewel(s,(1.174*sin(q),4.953,.966*cos(q)),(sin(q),0,cos(q)),.169,bronze,'edc676',6)
    jewel(s,(0,5.008,1.033),(0,0,1),.324,'74421f',gold,12)
    s.contour([(-.842,4.947,.461,.091),(-1.102,5.029,.651,.123),
               (-1.248,4.971,.911,.101),(-1.127,4.688,.718,.093),(-.951,4.656,.449,.093)],'60291a',10)
    s.contour([(-1.169,5.219,.838,.137),(-1.224,4.716,.917,.18),(-1.452,3.192,1.246,.152),
               (-1.581,2.254,1.372,.131),(-1.604,2.121,1.423,.022)],'764327',14)
    for i in range(3):
        v=i*.196
        spindle(s,(-1.231-.116*v,5.062-v,.864),(-1.226-.116*v,5.133-v,.847),.197,bronze,n=14)
    s.use('head')

def shoulder_folds(s,key,c):
    """Draped shoulder seams share the arm weights along the turned hem."""
    draped=key in ('writer','merchant','engineer','scientist','musician')
    if not draped:return
    label,hue,edge={
        'writer':('writer','26344d','bb9567'),
        'merchant':('saffron','781b23','d69b45'),
        'engineer':('ochre','af7028','82502d'),
        'musician':('grove','253218','a8894b'),
        'scientist':('aqua','22454d','9b815c')}[key]
    cloak=key in ('musician','scientist')
    for f,h in [(-1,'L'),(1,'R')]:
        s.use('arm'+h)
        def fall(u,v,b=0):
            a=tau*u-.842
            gather=sin(v*pi)
            flare=(.036*sin(9*a+.839*v)+.019*sin(17*a-1.92*v))*(.467+.531*gather)+b*.017
            w=.174+.401*math.sin(min(1,1.766*v)*1.571)+flare
            d=.194+.432*math.sin(min(1,1.76*v)*1.571)+flare
            x=1.029+.396*v+.081*gather
            y=7.754-(1.407 if cloak else 1.703)*v-.31*v*max(0,-cos(a))
            y+=.059*v*max(0,cos(a))+.031*sin(a*5+v*.91)*v
            if key=='scientist':y+=.372*v
            if key=='musician':y-=.188*v-.11*v*max(0,cos(a))
            return f*(x+w*sin(a)),y,d*cos(a)-.089*v
        first=len(s.xyz)
        def seam(u,v,k):return fall(.559*u,v,k)
        damask(s,label,seam,hue,edge,29,27,f<0)
        hanging(s,lambda u,v:fall(.559+.441*u,v),15,23,
                lambda i,j:tint(hue,.719+.236*sin(.162*i+j*1.524)**2))
        def hem(u,v):return fall(u,.906+.095*v,1.01)
        hanging(s,hem,6,53,lambda i,j:tint(edge,.811+.218*sin(2.31*j+.51*i)))
        for v in (.917,.987):s.line([fall(j/49,v,.66) for j in range(50)],.029,tint(edge,1.098),6)
        if not s.low:
            for j in range(19):
                u=j/19
                s.panel([fall(u+dx,.959+dy,1.423) for dx,dy in [(-.021,0),(0,-.031),(.021,0),(0,.031)]],
                        gold if key=='merchant' else tint(hue,1.228))
        # Keep the seam on the clavicle while the sleeve follows the upper arm.
        for i in range(first,len(s.xyz)):
            x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
            w=round(255*max(0,min(1,(y-6.987)*1.314)))
            s.weights[i]=(255-w,w,0,0)
    s.use('chest')
    if cloak:
        # The large shoulder mantle turns into the folds of the back panel.
        for f in (-1,1):
            def mantle(u,v):
                a=.479+u*(pi-.45)
                w=.587+1.369*sin(1.737*v)+.055*cos(14*a-2.87*v)*v
                d=.491+.489*sin(1.681*v)+.116*cos(10*a+.55*v)*v
                low=1.108+.467*sin(a)+.767*max(-cos(a),0)
                return (f*w*sin(a),7.992-low*v+.077*cos(a*7)*v,
                        d*cos(a)-.291*v*max(0,sin(a))-.113*v)
            hanging(s,mantle,18,38,lambda i,j:tint(hue,.874+.211*cos(.941*j-.151*i)))
            for v in (.867,.951,.991):
                s.line([mantle(j/36,v) for j in range(37)],.026 if v<.96 else .044,edge if v>.94 else c,6)
            s.line([mantle(.01,j/13) for j in range(14)],.038,edge,6)
        jewel(s,(-.672,7.426,.818),(-.37,.097,1),.137,edge,'886027' if key=='musician' else '233132')

def brocaded_gown(s,key):
    """Turn the painted panels over the chest, neck roll and open overgown."""
    swatch,hue,edge,shirt={
        'merchant':('saffron','871b25','dc9d4d','d7ad75'),
        'engineer':('ochre','b47623','c99449','7c4022'),
        'musician':('grove','28361f','b69558','eee0c1'),
        'scientist':('aqua','214747','b69a58','e5cfaa')}[key]
    s.use('chest')
    def bib(u,v):
        q=1.586*(u-.5)
        w=.704+.529*sin(min(.391,v)*4.017)-.177*v
        d=.552+.541*sin(3.154*min(.489,v))-.121*v
        hollow=(1-v)**4*(1-abs(q))
        x=w*sin(q)
        y=7.962-2.861*v-.46*hollow+.039*sin(7*u)*v
        z=d*cos(q)+.246*hollow+.035*sin(u*27+1.43*v)
        return x,y,z
    hanging(s,bib,24,16,lambda i,j:tint(shirt,.873+.096*cos(1.35*j-.132*i)))
    def under(u,v):
        x,y,z=bib(u,0)
        return x*(1-.242*v),y+v*(8.022-y),z*(1-.446*v)
    hanging(s,under,11,19,lambda i,j:tint(shirt,.911+.073*cos(.736*j+.381*i)))
    if key in ('engineer','merchant'):
        def inset(u,v):
            q=u*2-1
            y=8.115-.259*q*q-.915*v+.108*abs(q)
            x=q*(.389-.343*v)
            z=.424+.572*sin(v*1.472)+.104*abs(q)-.081*q*q
            return x,y,z
        hanging(s,inset,19,13,'c38a62' if key=='merchant' else 'bd8058')
        for f in (0,1):s.line([inset(f,i/17) for i in range(18)],.043,'91562a',6)
    for f in (-1,1):
        def lapel(u,v):
            # Pin the collar behind the ear and let the open end break over
            # the shirtfront. Fold the outside tip back into the upper lapel.
            x=f*(.384-.347*v+.301*u+.214*sin(pi*v))
            y=8.083-.961*v-.284*u+.026*sin(9*u)
            z=.257+.784*sin(v*1.536)+.166*u-.109*x*x+.016*cos(7*u)
            return x,y,z
        lining='e4d9c9' if key in ('musician','scientist') else 'bd905d' if key=='merchant' else '77401f'
        hanging(s,lapel,16,8,lambda i,j:tint(lining,.916+.155*cos(i*.285+j*.327)))
        for b in (0,1):s.line([lapel(b,k/16) for k in range(17)],.026,edge if b else hue,6)
    if key=='musician':
        for j in range(5):
            p=bib(.51,.287+.129*j)
            jewel(s,p,(0,.037,1),.057,brass,hide,5)
        for f in (-1,1):
            s.line([(0,7.627,.897),(.241*f,7.313,1.04),(.327*f,7.671,.91),(.43*f,7.929,.611)],
                   .061,'ded4b9',7)
    if key=='merchant':
        s.line([(-.491,7.819,.494),(-.267,7.316,1.069),(.167,6.717,1.086),(.41,6.381,1.027)],.034,brass,6)
        jewel(s,(.144,6.787,1.128),(0,.017,1),.117,gold,'267276')
    for f in (-1,1):
        def outer(u,v,amount=0):
            loose=.117 if key=='musician' else .266 if key=='scientist' else .187
            gap=.418-.196*v+loose+.071*cos(4*v)
            q=gap+(pi-gap)*u
            folds=.056*sin(11*q-2.297*v)+.024*sin(24*q+2*v)
            w=.762+.743*sin(min(v,.364)*4.298)-.331*v+.024*amount
            d=.574+.637*sin(min(v,.371)*4.208)-.199*v+.038*amount
            return f*(w+folds)*sin(q),7.964-(2.949+.233*u)*v+.06*cos(3*q)*v,(d+folds)*cos(q)
        def front(u,v,a):return outer(u*.339,v,a)
        damask(s,swatch,front,hue,edge,26,36,f<0,f>0)
        hanging(s,lambda u,v:outer(.339+u*.661,v),17,22,
                lambda i,j:tint(hue,.857+.184*cos(2.249*j+1.669*i)))
        for u in (0,.082,.122):
            s.line([outer(u,i/23,1.2) for i in range(24)],.039 if u==0 else .022,
                   edge if u<.099 else tint(hue,.731),6)
        if not s.low:
            for i in range(11):
                x,y,z=outer(.04,(i+.5)/11,1.088)
                s.orb((x,y,z),(.024,.046,.034),edge,7)
    if key=='merchant':
        s.use('pelvis')
        s.loft([(4.727,1.213,1.049),(4.846,1.207,1.067),(5.083,1.221,1.031),(5.213,1.193,1.028)],
               '532921',36,.044,warp=lambda x,y,z,q,k:(x,y+.07*x+.068*sin(q*2+.211*k),z))
        jewel(s,(0,4.913,1.108),(0,0,1),.259,brass,'274844',8)
        for f in (-1,1):
            x=1.217*f
            if f<0:
                def shawl(u,v):
                    return (x-.551*v-.529*u-.127*cos(12*u+3.46*v)+.417*(1-v)**5,
                            5.147-2.723*v-.134*u,1.068-.551*u+.187*sin(pi*v)+.131*sin(15*u+4*v)-.446*(1-v)**7)
                hanging(s,shawl,17,14,lambda i,j:tint('722d25',.834+.213*sin(j*1.184+i*.331)))
                for u in (.026,.927):
                    s.line([shawl(u,i/23) for i in range(24)],.027,edge,6)
                continue
            shell(s,(x,4.486,.537),(.479,.929,.637),'69341e',(.013,.782*f,.183*f),.429)
            shell(s,(x,4.75,.662),(.506,.371,.623),'87472a',(.043,.782*f,.123*f),.37)
            jewel(s,(x+.139*f,4.624,.889),(f,.117,.749),.109,brass,gold)
    s.use('chest')

def portrait_costume(s,key,c,t,skin):
    l,o,r=s.loft,s.orb,s.rod
    if key=='artist':
        s.use('chest')
        def lace(x,y,z,q,j):
            return (x,y-.102*max(0,z)+.043*sin(12*q),z+.048*sin(q*18))
        l([(7.061,1.164,.902,.071),(7.317,1.206,.924,.041),(7.627,1.132,.728,.011),
           (7.795,.782,.587,.046),(7.914,.466,.449,.026)],'dfbf91',39,.017,lace)
        for i in range(2):
            l([(7.231+i*.09,1.306,.996,.074),(7.284+i*.09,1.312,.989,.079)],
              'bc884e' if i==0 else 'f0cea4',38,.018,lace)
        for j in range(11):
            a=(j-5)*.177
            o((.959*sin(a),7.63-.238*cos(a),.924*cos(a)),(.041,.05,.049),gold,8)
        for f,h in [(-1,'L'),(1,'R')]:
            def sash(u,v,side=f):
                a=.08+1.571*u
                w=.829+.394*sin(v*pi*.868)+.067*v
                return (side*w*sin(a),7.299+.302*u-2.199*v,
                        (.95+.157*sin((1-v)*4.162)+.154*(1-v)+.042*sin(10*a+v))*cos(a))
            hanging(s,sash,16,18,lambda i,j:tint(c,.833+.263*cos(1.835*j+.027*i)))
            p=[(.107*f,5.12,.841),(.193*f,6.058,.974),(.386*f,6.728,1.086),
               (.816*f,7.247,.922),(.951*f,7.671,.511),(.604*f,7.851,.372)]
            for d in [0,.09]:
                s.line([(a+d*f,b,z) for a,b,z in p],.042,'d9a25d' if d==0 else '6f2819',7)
            s.use('arm'+h)
            l([(6.487,.41,.406,.001,1.457*f),(6.641,.461,.454,.021,1.466*f),
               (6.809,.638,.621,.01,1.385*f),(7.173,.643,.637,.036,1.317*f),
               (7.537,.527,.501,.059,1.25*f),(7.669,.213,.207,.094,1.134*f)],c,36,.086,
              warp=lambda x,y,z,q,j:(x,y+.074*sin(7*q),z))
            l([(6.521,.495,.492,.011,1.443*f),(6.593,.521,.529,.018,1.437*f)],'b77c38',26,.036)
            s.use('chest')
        # Sew each tie into the same folds that form the bodice.
        for i in range(6):
            def eyelet(side):
                u=1/18
                y=5.437+i*.219+(.153 if side>0 else 0)
                p=V(sash(u,(7.299+.302*u-y)/2.199,side))
                if not s.low:spindle(s,p-V((0,0,.047)),p+V((0,0,.03)),.042,'be8d47',n=9)
                return p
            a,b=eyelet(-1),eyelet(1)
            s.line([a,a.lerp(b,.5)+V((0,0,.037)),b],.023,'cd8b3d',7)
        s.use('pelvis')
        brocade(s,(0,1.112,.012,.854),5.043,5.228,'701d16','c58741',29,-.019)
    if key=='writer':
        s.use('chest')
        # The overlapping right and left fronts cross above the belt and
        # turn into an off-white inner collar behind the nape.
        for f in (-1,1):
            def cross(u,v,k=0):
                x=f*(.378-1.199*v+.502*u+.161*sin(pi*v))
                y=8.032-2.495*v-.338*u+.049*sin(pi*v*4+.287*u)
                z=.329+.674*sin(min(.663,v)*2.382)+.227*u-.237*x*x+.107*(f<0)
                z+=.087*sin(5.888*v)+.008*k
                return x,y,z
            damask(s,'writer',lambda u,v,k:cross(u,v,k),'253459','b79c6f',16,32,f<0,f>0)
            def inner(u,v):
                x,y,z=cross(0,v*.448)
                return x-.079*f*u,y+.009*u,z+.03*u
            hanging(s,inner,16,4,'e6d4af')
            for u in [.036,.182,.921,1]:
                s.line([cross(u,j/23,1) for j in range(24)],.021,'bda379' if u<.09 or u>.9 and u<.96 else '232840',6)
        l([(7.761,.526,.461),(7.884,.498,.498),(8.017,.464,.455)],'e8d5b6',31,.026,
          warp=lambda x,y,z,q,j:(x,y-.234*max(0,z*2)**2,z))
        s.use('pelvis')
        for j in range(4):
            y=5.082+.136*j
            l([(y,1.159,.978),(y+.163,1.184,1)],'223451' if j%2 else '273955',28,.025,
              warp=lambda x,y,z,q,k:(x,y+.126*x*(-1)**j,z))
        for f,col in [(-1,'8c2b16'),(1,'b39752')]:
            x=f*.227
            pts=[(x,5.356,.916),(x,5.316,1.084),(x-.123,4.573,1.214),(x-.048,3.26+.441*f,1.404)]
            s.contour([(*p,.064) for p in pts],col,8)
            for i in range(6):
                dx=.087*cos(i*pi/3);dz=.087*sin(i*pi/3)
                s.contour([(*pts[-1],.054),(x-.048+dx,3.114+.441*f,1.401+dz,.076),
                           (x-.043+1.284*dx,2.582+.441*f,1.472+dz,.049)],tint(col,.896+.092*i),7)
        jewel(s,(-.179,5.361,1.121),(0,0,1),.201,brass,'35535b',8)

def head_wrap(s,engineer):
    """Layered bias-cut cloth turns over itself just above one temple."""
    hue='c2a071' if engineer else '971922'
    edge='a47a41' if engineer else 'c68845'
    width=.848 if engineer else .976
    offset=-.118 if engineer else -.143
    tilt=.251 if engineer else .108
    def coil(u,v,raised=0):
        q=tau*u
        h=sin(pi*v)
        x=sin(q)
        z=cos(q)
        # The lower edge clears the brow, but covers the far ear and the
        # occipital hairline. The narrower crown opens above the swept fold.
        y=9.104+(.112 if engineer else .097)*z+tilt*x+(.513 if engineer else .794)*v
        y+=.079*sin(q*2+.81-v*2.63)+.077*sin(2*q-.71)*h-.064*z*v
        r=width*(.867+.219*h-.071*v+.017*sin(6*q+.746*v))
        r+=raised
        return x*r, y+.027*h-.062*z*v+.049*v, z*(r+.064)+offset-.122*v
    s.orb((0,9.521,offset),(.887*width,.371 if engineer else .472,width-.039),'392a1f' if engineer else tint(hue,.847),31)
    # The wrap has a continuous shell below these overlapping folds.
    div=23 if s.low else 64
    hanging(s,lambda u,v:coil(u,v,-.044),10,div,tint(hue,.843))
    for i in range(5):
        base=.167*i
        def pleat(u,v):
            q=tau*u
            width=.341 if i<4 else .324
            m=base+width*v +.067*sin(q*2+.216*i)+.047*cos(q-1.4*i)
            m-=.172*sin(q)*sin(.944*i)*sin(pi*m)
            relief=.051*sin(pi*v)**.601+.006*sin(q*17+v*3)+.011*cos(7*q-1.414*i)
            relief+=.036*sin(pi*v*2-.471)*sin(q+.119*i)-.027*v
            relief+=.043*sin(v*2.68+.277)*math.exp(-((v-.224)/.133)**2)
            return coil(u,m,relief)
        steps=5 if s.low else 13
        hanging(s,pleat,steps,div,lambda k,j:tint(hue,(.827+.214*sin(3.54*k/steps)
                                       +.081*sin(12.33*k/steps))*(.97+.071*cos(i*2.214+j*.49))))
        if not s.low:
            tone=edge if i in (0,4) else tint(hue,1.213)
            s.line([pleat(j/div,.196) for j in range(div+1)],.012,tone,5)
    # Turn the last layer back into the crown. The dome follows the same
    # bias as the visible pleats so the high side stays filled in profile.
    def crown(u,v):
        x,y,z=coil(u,.812,-.025)
        w=cos(v*1.566)
        gather=(.026*cos(12*u*pi+3*v)+.021*sin(22*u*pi-5*v))*w
        y=9.78+(y-9.753)*w+((.253 if engineer else .286)+gather)*sin(v*1.566)
        return x*w,y,offset+(z-offset)*w
    if not engineer:hanging(s,crown,17,div,lambda i,j:tint(hue,.897+.067*sin(.247*i+.61*j)))
    # A single wide return crosses the bias at the front and tucks in on the left.
    def tuck(u,v):
        q=(u-.5)*3.697
        k=.339-.277*sin(q+.873)+.347*v+.037*sin(q*2+v*3)
        b=sin(pi*max(0,min(1,u)))**.59
        r=(.123+.046*sin(pi*v)+.021*sin(17*v+2*q))*b-.067*(1-b)
        return coil(q/tau,k,r)
    hanging(s,tuck,14,39,lambda i,j:tint(hue,.961+.126*cos(1.31*i+j*.119)+.097*sin(j*.259)))
    s.line([tuck(j/41,.093) for j in range(42)],.013,tint(hue,1.242),6)
    if not s.low:s.line([tuck(j/41,.168) for j in range(42)],.009,edge,5)
    if not engineer:
        # A rolled red return wraps over the ear and knots at the nape.
        def return_fold(u,v):
            q=-1.119+3.132*u
            k=.116+.307*v+.381*sin(pi*u)+.106*sin(3*q)
            p=V(coil(q/tau,k,.031+.104*sin(pi*v)))
            return p+V((0,-.124*sin(pi*u),.041*cos(q)))
        hanging(s,return_fold,13,41,lambda i,j:tint('84131b',.956+.123*cos(.71*i+.361*j)))
        for v in (.047,.917):s.line([return_fold(j/41,v) for j in range(42)],.019,'b63524',6)
    def turn(u,v):
        x,y,z=coil(.626+.094*u,.233+.103*u)
        return (x-.171*sin(v*pi)+.112*v, y-(.784 if engineer else .526)*v+.061*sin(u*6)*v,
                z-.282*v+.093*sin(8.291*u+v))
    hanging(s,turn,12,16,lambda i,j:tint(hue,.893+.188*cos(.832*j+.043*i)))
    if engineer:
        def tail(u,v):
            return (-.788+.473*u+.087*sin(6*v+u),9.093-1.661*v-.19*(u-.5),
                    -.671-.217*v+.061*sin(u*17+v*3)-.103*sin(pi*v))
        hanging(s,tail,21,19,lambda i,j:tint(hue,.892+.151*cos(.91*j+.193*i)))
        for d in (.092,.033):
            s.line([tail(j/23,1-d) for j in range(24)],.014,edge,5)

def scholar_cap(s):
    l=s.loft
    # Crushed velvet cap above the ear, gathered into a narrow headband.
    def crimp(x,y,z,q,k):
        fold=.033*cos(17*q+1.17*k)+.039*sin(11*q+.317*k)
        return x+.052*k/6+fold*cos(q),y+.13*x+.202*z+.628*fold+.052*sin(3*q),z-.068-.117*k/6+fold*sin(q)
    l([(9.109,.648,.722),(9.188,.752,.827),(9.318,.932,1.032),
       (9.413,1.023,1.094),(9.532,.978,1.028),(9.644,.839,.958),
       (9.756,.519,.578),(9.784,.172,.219)],'65262d',48,.02,crimp)
    l([(9.073,.638,.727),(9.133,.736,.806),(9.229,.791,.869)],'4b1b18',39,.011,crimp)
    for v in (0,1):
        s.line([crimp((.698+.084*v)*cos(q),9.121+.086*v,(.771+.094*v)*sin(q),q,v)
                for q in (tau*i/41 for i in range(42))],.026,'ac6731',6)
    from portrait import lock
    count=17 if s.low else 43
    for j in range(count):
        q=1.071+(tau-2.142)*j/(count-1)
        n=V((sin(q),0,cos(q)))
        b=V((cos(q),0,-sin(q)))
        p=V((0,8.913,-.076))+n*(.649+.057*sin(q*7))
        path=[]
        for i in range(15):
            t=i/14
            phase=(14.334+3.02*cos(q*7))*t+3.322*j
            w=sin(pi*t)
            point=p+b*.083*cos(phase)+n*(.037+.107*w*sin(phase))-.021*n*cos(q)
            point.y+=.387-(1.198-.313*cos(q))*t+.126*cos(8.78*t+j*.653)
            path.append((*point,.009+(.119 if s.low else .061)*w**.691))
        lock(s,path,(n.x,.22,n.z),tint('5d402b',.986+.267*cos(7.727*j)),.516)
    jewel(s,(-.828,9.126,.311),(-1,.098,.268),.102,brass,'ab7441',8)

def visitors(s,a,skin):
    key=s.key[8:]
    l,o,r=s.loft,s.orb,s.rod
    c,t=a['main'],a['trim']
    general=key=='general';modern=key=='scientist_modern'
    s.use('head')
    if key=='writer':
        o((0,9.862,-.321),(.388,.362,.412),'251d20',22)
        r((-.867,9.896,-.317),(.654,9.896,-.283),.043,brass,n=9)
        from portrait import lock
        count=5 if s.low else 13
        for i in range(count):
            x=.192*(2*i/(count-1)-1)
            path=[]
            for j in range(12):
                v=j/11
                path.append((x+.112*sin(6*v+3*x),9.728-(2.105+.188*sin(i*2.367))*v,
                             -.481-.369*math.sin(2.116*v)-.355*v**3+.101*cos(6*v+i*2),
                             (.117 if s.low else .067)*(1-.826*v**5)))
            lock(s,path,(x*3,.019,-1),tint('231c25',1+.203*sin(7*i)),.671)
    if key=='scientist_renaissance':
        scholar_cap(s)
    if modern:
        for f in [-1,1]:
            def rim(a):
                sign=lambda v:math.copysign(abs(v)**.806,v)
                return (f*(.264+.188*sign(cos(a))),8.922+.139*sign(sin(a))+.014*cos(a),
                        .712-.081*cos(a)+.018*sin(a))
            s.line([rim(tau*i/32) for i in range(33)],.019,'211e1f',7)
            s.line([rim(pi*i/20) for i in range(21)],.027,'271e1b',7)
            s.line([rim(.274),(f*.56,8.968,.539),(f*.633,8.926,.208),
                    (f*.623,8.913,-.071),(f*.604,8.841,-.173)],.018,'282326',7)
            s.orb(rim(.349),(.021,.014,.03),'ba9e74',7)
        s.line([(-.097,8.99,.785),(0,9.012,.778),(.097,8.99,.785)],.021,'322625')
        for f in (-1,1):
            s.line([(f*.104,8.978,.782),(f*.126,8.934,.724),(f*.119,8.883,.686)],.014,'976641',6)
    if key in ('merchant','engineer'):
        head_wrap(s,key=='engineer')
    if key=='artist':
        o((-.074,9.064,-.916),(.589,.573,.471),'c2a27c',32)
        for i in range(16):
            q=tau*i/16
            pts=[]
            for j in range(9):
                u=j/8
                a=q+1.293*u+.156*sin(q*5.61)
                pts.append((-.073+.586*cos(a)*sin(pi*u),9.155+.526*sin(a)*sin(pi*u),
                            -.891+.459*cos(pi*u),.054+.071*sin(u*pi)))
            s.contour(pts,tint('e6cc9f',.918+.147*sin(4.337*i)),9)
        for r0 in [.276,.451]:
            s.line([(-.074+r0*cos(i*pi/17),9.125+r0*sin(i*pi/17),-1.413+.412*r0*r0) for i in range(35)],.027,'be8442',6)
        for j in range(3):
            s.line([(.672*sin(q*pi/18),9.117+.076*j-.371*cos(q*pi/18),-.421+.365*cos(q*pi/18))
                    for q in range(37)],.026,'ac7835',7)
        for f in (-1,1):
            jewel(s,(f*.621,8.621,.021),(f,.043,.063),.082,brass,'cc9647',8)
            spindle(s,(f*.656,8.626,.021),(f*.669,8.411,.024),.021,brass,n=7)
            o((f*.676,8.418,.027),(.052,.071,.057),'f1ddb6',10)
    if key=='musician':
        l([(9.09,.923,.974),(9.216,.984,1.003),(9.46,.854,.873),
           (9.59,.729,.713),(9.797,.513,.537)],'364821',32,.029,
          warp=lambda x,y,z,q,k:(x,y+.159*x+.191*z,z-.158))
        s.line([(.918*sin(i*tau/38),9.273+.184*sin(i*tau/38)+.146*cos(i*tau/38),-.173+.954*cos(i*tau/38))
                for i in range(39)],.092,'253718')
        def plume(u):
            return V((-.693-.611*u,9.471+.598*sin(pi*u)-.614*u,-.396-1.657*u))
        s.line([plume(i/23) for i in range(24)],.039,'cb9b5b',7)
        for j in range(26):
            u=j/26
            for f in [-1,1]:
                w=(.215+.034*sin(j*5.7))*sin(.289+u*2.738)
                s.contour([(*plume(u),.056),(*(plume(u+.049)+V((0,f*w*.57,0))),.042),
                           (*(plume(u+.146)+V((0,w*f,0))),.011)],tint('cfac78',1.093+.176*cos(j*5.041)),6)
        jewel(s,(-.858,9.327,.063),(-1,.031,.314),.198,brass,gold,9)
    if general:
        triumph(s,c)
        s.use('chest')
        enamel('bd8441','dda24b',metal=.86)
        l([(5.11,1.048,.869),(5.268,1.098,.871),(5.732,1.151,.896),(6.432,1.354,.987),
           (6.964,1.479,1.1),(7.369,1.394,.954),(7.677,.884,.671)],'bd8441',40,.017)
        def plate(u,v,relief):
            a=(u-.5)*2.458
            w=1.477-.331*v+.082*cos(v*4.53)
            y=7.271-2.112*v
            muscle=max(0,cos((abs(a)-.431)*3.41))**2
            lines=sin(5.86*pi*v+.88*abs(a))
            bump=.041*relief+.104*muscle*(.721+.258*lines)
            return (w+bump)*sin(a),y+.108*abs(a),(.977+.128*(1-v)+bump)*cos(a)+.094
        damask(s,'parade',plate,'bd8441',gold,54,52)
        for f in (-1,1):
            for i in [0,1,2]:
                u=.081+.031*i
                s.line([plate(u if f<0 else 1-u,j/19,.978) for j in range(2,19)],.023,'c9924d',6)
        # Inlaid volutes follow the same curved relief as the embossed chest.
        for f in (-1,1):
            if s.low:continue
            def motif(x,y):
                return V(plate(.5+f*x,y,1.48))
            for i in range(3):
                path=[]
                for j in range(25):
                    t=j/24
                    a=1.742*pi-2.547*pi*t
                    u=.19+.034*i+.068*(1-t)*cos(a)
                    v=.367+.126*i+.099*(1-t)*sin(a)
                    if j<7:u-=.073*(1-j/7)**1.416
                    path.append((*motif(u,v),.006+.013*(1-t)))
                s.contour(path,'e5b358',7)
            for i in range(6):
                p=motif(.346,.254+.101*i)
                o(p,(.039,.043,.044),'c7924c',8)
            for i in range(3):
                s.line([motif(.039+k*.009,.657+.018*i+.033*cos(k*.231)) for k in range(21)],
                       .017,'996127' if i==1 else 'ddab58',6)
        for v in [.922,.982]:
            s.line([plate(i/40,v,1) for i in range(41)],.045,gold)
        for f,h in [(-1,'L'),(1,'R')]:
            s.use('arm'+h)
            for j in range(3):
                y=6.599+j*.226
                l([(y,.641,.622,-.009,f*1.404),(y+.306,.593,.594,-.009,f*1.363)],
                  'af7937' if j%2==1 else '663221',20,warp=lambda x,y,z,q,k:(x,y+.184*f*x-.341,z))
            for j in range(14):
                q=tau*j/14
                def guard(u,v):
                    a=q+(u-.5)*.423
                    w=.628+.049*v+.043*sin(v*pi)*sin(a)
                    return (f*(1.412+.074*v)+w*sin(a),6.996-.635*v+.139*abs(u-.5)**3+
                            .121*sin(a)*f+.109*(1-v)*cos(a),(.613+.091*v)*cos(a))
                hanging(s,guard,9,7,lambda i,k:tint('70351b',.872+.201*sin(.78*k+.2*i)))
                for u in (0,.976):
                    s.line([guard(u,v/7) for v in range(8)],.015,'af7842',6)
                x,y,z=guard(.51,.885)
                o((x+.024*sin(q),y,z+.024*cos(q)),(.071,.062,.067),'caa464',10)
                s.line([guard(i/7,.987) for i in range(8)],.022,'b47a46',6)
        s.use('pelvis')
        for j in range(19):
            q=j*tau/19
            def tab(u,v):
                a=q+(u-.5)*.324
                return (1.079+.323*v)*sin(a),4.985-1.399*v+.109*abs(u-.5)+.047*cos(4*q),(.973+.284*v)*cos(a)
            hanging(s,tab,6,6,tint('66301b',1+.049*cos(q*9)))
            for f in (0,1):s.line([tab(f,k/7) for k in range(8)],.022,'b37b41',6)
            jewel(s,tab(.5,.834),(sin(q),0,cos(q)),.094,'c9924d',gold,5)
            if not s.low:
                s.line([tab(u/7,.957-.055*sin(pi*u/7)) for u in range(8)],.018,'d49f4b',6)
                for u in (.194,.794):
                    s.line([tab(u,v/16) for v in range(3,12)],.011,'b97835',5)
    else:
        s.use('chest')
        for f in [-1,1]:
            if modern:
                if f<0:
                    shell(s,(f*.688,6.696,.823),(.638,.747,.181),'e1ded4',(0,-.379,0),.253)
                    for i in range(2):
                        r((-.597-.126*i,6.94,.965),(-.653-.132*i,7.323-.091*i,.93),.048,BLUE if i else '443e41')
                        r((-.639-.126*i,7.216-.091*i,.942),(-.648-.132*i,7.246-.091*i,.946),.053,steel)
                    s.line([(-.953,7.019,.819),(-.664,7.048,.997),(-.377,7.091,1.032)],.023,'c8c5c0',6)
                continue
            if key!='scientist_renaissance':continue
            hue=t
            collar=[(f*.191,5.177,.809),(f*.233,5.777,.876),(f*.354,6.408,.957),
                        (f*.435,7.054,.953),(f*.619,7.691,.63),(f*.601,7.913,.271)]
            s.line(collar,.085,hue,9)
            if not s.low:s.line([(x+.11*f,y,z) for x,y,z in collar],.026,brass,6)
        if key in ('engineer','merchant','musician','scientist'):brocaded_gown(s,key)
        portrait_costume(s,key,c,t,skin)
        if not modern and key not in ('writer','artist'):
            s.use('pelvis')
            brocade(s,(0,1.083,0,.854),4.838,5.161,'513021',t,21)
    if modern or key=='scientist_renaissance':travelling_coat(s,modern)
    if key in ('writer','artist','merchant','scientist','engineer','musician'):
        s.use('pelvis')
        hem,w={'writer':(1.207,1.623),'artist':(.589,2.321),'merchant':(.889,1.531),'scientist':(1.182,1.56),
               'engineer':(2.431,1.626),'scientist_renaissance':(2.168,1.471),'musician':(2.573,1.526)}[key]
        def coat(u,v):
            gap=.192+.327*v if key=='scientist' else .144 if key in ('artist','merchant') else .223
            q=gap+(tau-2*gap)*u
            radius=1.153+v*(w-1.113+.094*sin(16*q+v))
            sweep=(.952+.562*max(0,-sin(q))) if key=='artist' else .32 if key=='writer' else .227
            if key=='artist':radius+=.386*v**2*max(0,-sin(q))
            return (sin(q)*radius-.431*v*v*(key=='artist'),4.916+(hem-4.916)*v+.096*sin(q*4)*v+.061*cos(q*13)+(.23*v*max(0,-cos(q)) if key=='artist' else 0),
                    (radius*.762+.189+.093*sin(16*q))*cos(q)-sweep*v*v)
        def panel(u,v,k):
            x,y,z=coat(u,v)
            return (x*(1+.009*k),y,z*(1+.006*k))
        if key=='scientist':
            hanging(s,coat,14,60,lambda i,j:tint(c,.902+.129*sin(j*1.758+.282*i)))
            def lap(u,v,k):
                a=(u-.5)*(.589+.677*v)
                return (1.316+.212*v)*sin(a),4.981-v*4.242,(.902+.162*v+.051*cos(a*12)+.013*k)*cos(a)+.094
            damask(s,'scientist',lap,DYE,'bf935a',43,53)
        else:
            w0=.276 if key in ('artist','writer') else .24
            damask(s,key,lambda u,v,k:panel(u*w0,v,k),c,t,41,54,True)
            damask(s,key,lambda u,v,k:panel(1-w0+w0*u,v,k),c,t,41,54)
            hanging(s,lambda u,v:coat(w0+(1-2*w0)*u,v),13,47,lambda i,j:tint(c,.919+.133*sin(j*1.619+.122*i)))
        for f in (0,1):s.line([coat(f,i/12) for i in range(13)],.039,t,8)
        if not s.low:
            for i in range(59):
                u=(i+.5)/59
                s.panel([V(coat(u+a/59,v))+V((.027*sin(u*tau),0,.027*cos(u*tau))) for a,v in
                         [(-.401,.958),(0,.937),(.401,.958),(0,.988)]],t)
            if key in ('writer','merchant','artist','scientist_renaissance'):
                for u in [.017,.983]:
                    s.line([coat(u,i/12) for i in range(13)],.031,t,7)
        for v in [.936,.998]:s.line([coat(i/49,v) for i in range(50)],.036,t,6)
    sleeves(s,key,c,t)
    shoulder_folds(s,key,c)
    scholar(s,key)
