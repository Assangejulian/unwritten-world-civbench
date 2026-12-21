"""Relief studies, 232-266. Heights are local to the game's existing contact surface."""
from math import cos, pi, sin, tau

from atelier import WHEAT, tint

SHALE='626276'
SALT='fff3d8'
SNOW='f6fcff'
ICE='85d3e6'
PINE='477342'
TURF='94ad55'
OCHRE='d08046'
TEAL='28bfbb'
POOL='147e9b'


def pool(k,x,y,z,w,d,colors=(TEAL,POOL),rough=.1,angle=0,water=True):
    # Concentric mineral deposits follow the same irregular shoreline.
    with k.local(x,y,z,angle):
        n=36
        rings=[(w*.86,-3.7,'72664e'),(w,-.46,colors[0])]
        rings.extend((w*(1-.58*i/len(colors)),.054*i,c) for i,c in enumerate(colors))
        start=len(k.points)
        k.turn((0,0,0),rings,n,'canvas' if water else 'earth',rough,(1,d/w))
        if not water:return
        # The lathe displaces both radius and height. Keep the irregular banks
        # but level the water so the underlying ground never breaks through.
        for i in range(start,len(k.points)):
            u,v,_=k.points[i]
            k.points[i]=(u,v,rings[min((i-start)//(n+1),len(rings)-1)][1])
        for i in range(8):
            a=2.4*i
            u=w*.63*cos(a)
            v=d*.67*sin(a)
            level=rings[-1][1]+.025
            k.face([(u-1.15,v,level),(u+.33,v-.097,level),(u+.86,v,level)],'a1e7e2')


def grove(k,x,y,z,s,conifer=False):
    k.beam((x,y,z-.5),(x,y,z+s*.75),.085*s,'624830',n=4)
    if conifer:
        for i in range(2):
            k.turn((x,y,z+s*(.24+i*.28)),[(s*(.31-i*.07),0,'214a3c'),(.02,s*.58,PINE)],5,'leaf')
    else:
        for j in range(3):
            a=j*2.39+x
            k.turn((x+.21*s*cos(a),y+.22*s*sin(a),z+s*(.47+.14*j)),
                   [(.15*s,-.17*s,'315630'),(.32*s,.07*s,PINE),(.16*s,.32*s,TURF)],5,'leaf',.19)


def margin(k,count=23,trees=False,c='988476',rx=16,ry=13):
    for j in range(count):
        a=j*2.4
        x,y=rx*cos(a),ry*sin(a)
        size=k.rng.uniform(.51,1.48)
        k.stone((x,y,-.14),size,c,1.1,6)
        if trees and j%2 and not (y<0 and abs(x)<5):
            grove(k,x,y,.14,k.rng.uniform(1.85,4.05),True)


def peak(k,x,y,r,h,c,shape='spire',snow=.68,lean=0,n=24):
    cone=shape in ('cone','crater')
    mesa=shape in ('table','karst')
    rounded=shape=='dome'
    ribs=[k.rng.uniform(-1,1) for _ in range(n)]
    levels=[-.19,0,.09,.21,.32,.43,.51,.58,.65,.71,.77,.83,.91,.956,1.]
    rows=[]
    # Snow feathers down the gullies instead of stopping at a horizontal ring.
    line=[snow-(.138*ribs[j]+.046*cos(j*5))*(.83 if cone else 1) for j in range(n)]
    for i,f in enumerate(levels):
        t=max(0,f)
        if rounded:q=(1-t**2.47)**.42*.94+.025
        elif mesa:q=1-.34*t**.28+.043*sin(t*13)+(.019 if i%2 else -.019)
        elif cone:q=.18+.82*(1-t)**1.46
        else:q=.014+(1-t)**1.11
        row=[]
        for j in range(n):
            a=j*tau/n
            ridge=sin(5*a+1.8*t)*.49+.4*ribs[j]+.26*cos(3*a)
            cut=.066 if cone else .095 if rounded else .289 if mesa else .37
            radius=r*q*(1+ridge*cut+k.rng.uniform(-1,1)*cut*.19)
            dz=(.056 if cone else .067 if rounded else .092)*sin(t*pi)*ridge
            row.append((x+radius*cos(a)+lean*t,y+.83*radius*sin(a)+t*t*r*.1,
                        (f+dz)*h if i else -max(4,h*.19)))
        if rows:
            for j in range(n):
                a,b=rows[-1][j-1],rows[-1][j]
                d,e=row[j-1],row[j]
                light=.84+.135*ribs[j]+.063*sin(i*2.8)+t*.24
                col=c
                if shape=='karst':
                    if t>.89 or t<.12 or (i+j)%11==1 and j%4==1:col=PINE
                    elif i in (4,9):col=tint(c,.73)
                if shape=='crater' and i>=len(levels)-3:col='ad724c'
                for m,(tri,channels) in enumerate([([a,b,e],[j-1,j,j]),([a,e,d],[j-1,j,j-1])]):
                    k.face(tri,tint(col,light+.05*m),'rock')
                    if snow>=1:continue
                    for idx,v,channel in zip(k.faces[-1],tri,channels):
                        frost=v[2]/h-line[channel]
                        if frost<=-.045:continue
                        blend=min(1,(frost+.045)*10)
                        ice=tint('bbd7e6' if frost<.064 else SNOW,light+.05*m)
                        k.colors[idx]=tuple(base+(snowy-base)*blend for base,snowy in zip(k.colors[idx],ice))
        rows.append(row)
    if cone:
        for j in range(n):
            a,b=rows[-1][j-1],rows[-1][j]
            k.face([a,b,(x+lean,y+.1*r,h*.86)],'573831' if shape=='crater' else '9aabbc','rock')
    else:
        cap=TURF if shape=='karst' else SNOW if snow<1 else c
        for j in range(n):
            k.face([row[j-1],row[j],(x+lean,y+r*.1,h*1.003)],cap,'grass' if shape=='karst' else 'rock')


def alpine(k,key):
    fuji=key=='mount_fuji'
    kili=key=='mount_kilimanjaro'
    patagonia=key=='torres_del_paine'
    k.bank(18,15,'a69b71' if kili else '678357',False)
    if fuji:
        peak(k,0,3,16.9,21.7,'4d6489','cone',.695,-.48,40)
        pool(k,-4,-11,.31,8.4,2.68,('97cdd1','3e7caa'))
        for i in range(5):
            x,y=5.3+i*2.23,-9.9+1.24*sin(i*3.51)+i*.38
            top=2.38+.61*cos(i*2.31)
            k.beam((x,y,-.24),(x-.27,y,top),.31,'653d37',.15,5)
            for j in range(4):
                a=i+j*2.4
                u,v=x+1.04*cos(a),y+.89*sin(a)
                k.beam((x,y,top*.53),(u,v,top),.14,'774733',.08,4)
                k.oval(u,v,top+.31*j,1.29,1.08,1.11,('cb7284','fcacc0','ffcad1','ffe0d8')[j],6,.21)
        for x in (-8,-4):
            k.beam((x,-11,.28),(x,-11,4.2),.21,'bf3b2a',n=5)
        for h,w in [(3,5.8),(4.2,7.4)]:k.block(-6,-11,h,w,.79,.4,'d74324')
        k.block(-6,-11,4.59,7.89,1,.22,SHALE)
    elif kili:
        peak(k,-8,4,9,13,'795e55','spire',1.2,2)
        peak(k,2,1,17,21.8,'795957','cone',.79,1,32)
        peak(k,3,1,8,21.7,'847068','table',.87,0,24)
        k.turn((3,1,21.52),[(5.19,-.57,'91a4b2'),(5.34,.86,SNOW),(3.79,1.1,SNOW),
                             (2.84,.26,ICE),(2.13,.15,'b3cbdb')],36,'rock',.14,(1,.76))
        for x,y in [(-11,-6),(-8,-10),(6,-10),(12,-6)]:
            k.beam((x,y,0),(x+.5,y,4),.36,'885b37',n=5)
            k.oval(x+.51,y,4.33,3.33,2.32,.86,'838e33',8,.23)
    else:
        peaks=[(-9,3,6.5,24,1),(0,5,7,32,-1),(8,2,6.6,22,-2)] if patagonia else [
            (-9,1,10.6,23,1),(6,5,11.3,26,-2),(-1,2,14.8,34,1.7),(9,-4,8,15,1),(-7,-6,7,12,-1)]
        for x,y,r,h,l in peaks:
            peak(k,x,y,r,h,'706669' if patagonia else '50627b','spire',.8 if patagonia else .55,l,19 if patagonia else 32)
        if not patagonia:
            for i in range(22):
                y=-12+i*.81
                x=1.36*sin(i*.43)
                h=.69+.041*i*i
                k.oval(x,y,h,3.34-i*.08,1.48,.91,ICE if i%3 else SNOW,9,.18)
                for side in (-1,1):
                    k.stone((x+side*(3-i*.059),y,h-.14),1.46,SHALE,1.6)
        if patagonia:pool(k,1,-8,.28,13,4.92,('b8ebe1',TEAL,POOL))
    margin(k,28,not kili)


def karst(k,key):
    bay=key in ('ha_long_bay','milford_sound')
    forest=key=='zhangjiajie'
    river=key=='li_river_karst'
    if not bay:
        k.bank(18,15,'75934c',False)
    if key=='milford_sound':
        pool(k,0,0,.14,14,11,('518784','286374','155475'),.19)
        for x,y,h in [(-9,4,24),(-13,-3,11),(8,7,17),(12,-2,12)]:
            peak(k,x,y,9,h,'406156','spire',.86,2)
        for i in range(9):
            u=-8.3+.16*i
            with k.local(motion=9):k.beam((u,3,16),(u+3.6,-1.1,.49),.104,ICE if i%3 else SNOW,n=4)
            with k.local(motion=8):k.oval(u+3.6,-1.1,.53,.56,.6,.33,'cde8ec',6)
        for j in range(11):
            x=-9-j*.6
            k.beam((x,-2,.16),(x+2,-2,.16),.077,'b2ece2',n=3)
        return
    if river:
        pool(k,0,-4,.16,15.1,6.8,('94d5ac','4a998c','48898b'))
    if forest:
        rows=[(-13,2,4.3,21),(-8,7,4.2,28),(-5,0,3.7,13),(.5,4,4.92,32),(8,7,4,18),
              (12,1,4.1,23),(7,-5,3.2,11),(-10,-6,3,8),(-2,-8,3.9,6)]
    elif river:
        rows=[(-12,4,6,12),(-5,6,5.8,16),(1,7,6,10),(9,6,7,19),(14,-2,4,8),(-12,-6,3,5)]
    else:
        rows=[(-11,4,5.6,12),(-3,8,6,17),(11,3,7,13),(7,-3,3,6),(-9,-6,4,6),(-3,-8,2.4,3)]
    for i,(x,y,r,h) in enumerate(rows):
        style='karst' if forest or i%2 else 'dome'
        lean=sin(i*4)*.98
        peak(k,x,y,r,h,'a18362' if forest else '5d795e',style,1.5,lean,12)
        for j in range(4):
            a=j*2.4+.83
            t=k.rng.uniform(.19,.83)
            u,v=x+r*.59*cos(a)+lean*t,y+r*.46*sin(a)
            k.oval(u,v,t*h,.79,.67,.71,PINE,5,.14)
            if forest:
                k.oval(u+.21,v,t*h+.42,.66,.54,.38,'98b546',5,.18)
        if forest:
            for a in (-1.07,-2.13):
                peak(k,x+.8*r*cos(a),y+.72*r*sin(a),r*.31,h*.62,'957050','karst',1.5,lean*.44,6)
        for j in range(3):
            a=j*2.4
            grove(k,x+lean+.7*cos(a),y+.1*r+.7*sin(a),h-.66,2.1+j*.57)
        for j in range(4):
            a=2.4*j
            k.stone((x+.91*r*cos(a),y+.72*r*sin(a),.1),1.23,'998875',.93,5)
    if bay or river:
        with k.local(.3,-5,.61,-.22,.58 if bay else .47):
            k.turn((0,0,0),[(3.7,0,'533e32'),(5,1.2,'d18d4d')],10,stretch=(1,.27))
            k.beam((0,0,0),(0,0,7),.14,'7a4631',n=4)
            for j in range(4):
                k.face([(-.2,0,1.7+j*1.22),(2.86-.3*j,0,1.84+j*1.22),
                        (2.63-.31*j,0,2.91+j*1.22),(-.2,0,2.75+j*1.22)],'e1793e','cloth')


def falls(k,key):
    niagara=key=='niagara_falls'
    iguazu=key=='iguazu_falls'
    k.bank(18,15,'7d954a',False)
    pool(k,0,-5,.36,15,8.45,('a5d8bf',TEAL,POOL))
    def lip(u):
        if niagara:return 13*sin(u*1.82),8*cos(u*1.82)-1.12,10
        if iguazu:return 15*u,2.05+2*sin(u*6),8+3*cos(u*6)
        return 15*u,1.46+sin(u*3.1),15+.77*sin(u*4.1)
    for j in range(42):
        def point(v):
            x,y,h=lip(v/21-1)
            return [(x,-1.4+y,.35),(x,y-.12,2),(x,y,h),(x*.88,11,h+.13),(x*.88,11,-2)]
        a,b=point(j),point(j+1)
        for i in range(4):
            k.face([a[i],b[i],b[i+1],a[i+1]],'3aafa6' if i==2 else '705546','canvas' if i==2 else 'rock')
        x,y,h=a[2]
        if not j%4 or j in [1,41]:
            bank=9+sin(j*2.19)
            k.turn((x,bank,0),[(2.64,-3,'6e6055'),(2.55,h,'736b4b'),(2,h+.48,PINE)],7,'rock',.13)
            grove(k,x,bank,h+.29,2.66+k.rng.random()*3.21,niagara)
        if (not niagara and j in (7,8,18,28,29,33)) or j in (0,41):
            k.turn((x,y,0),[(2.06,-.2,'463e39'),(1.36,h,'9e8463'),(1.24,h+.45,TURF)],7,'rock',.18)
            continue
        def curtain(p,t):
            u,v,H=p
            return u*(1+.04*t),v-.13-t*2.83,H*(1-t*t)+.21+.46*t
        for i in range(6):
            u,v=i/6,(i+1)/6
            with k.local(motion=9):
                k.face([curtain(a[2],v),curtain(b[2],v),curtain(b[2],u),curtain(a[2],u)],
                       tint(('a1f4ed','70d6e6','e6fdff','b4e9f1')[j%4],.91+.09*sin(i+j)),'canvas')
            if j%3==0:
                k.beam(curtain(a[2],u),curtain(a[2],v),.052+.041*cos(j*2.34+i*.63),SNOW,n=4)
        with k.local(motion=8):
            k.oval(x*1.04,y-3.17,.88,1.28,1.62,.35+k.rng.random()*.86,'c6f6fa',6,.19)
            k.oval(x,y-3.42+.43*sin(j),1.16,.73,.78,.44+.36*cos(j*3.8),SNOW,5,.13)
            if j%3==1:k.oval(x,y-5.32+.67*sin(j*1.6),.56,1.2,.44,.16,'b6f5ed',5)
    for s in [-1,1]:
        x,y,h=lip(s)
        for j in range(5):
            k.turn((x,2+j*1.9,0),[(3.22,-3,SHALE),(2.61,h-.31*j,'93816a'),(2.15,h-.31*j+.25,PINE)],8,'rock',.11)
            grove(k,x,2+j*1.9,h-.31*j,3,niagara)
    margin(k,18)


def canyon(k,key):
    red=key=='grand_canyon'
    yosemite=key=='yosemite_valley'
    k.bank(18,15,'ba7643' if red else '879259',False)
    for i in range(22):
        def river(j,side):
            y=(j-11)*1.31
            return (3.64*sin(y*.32)+side*(1.58 if red else 2.1),y,.42)
        k.face([river(i,-1),river(i,1),river(i+1,1),river(i+1,-1)],TEAL if red else POOL,'canvas')
    if red:
        strata=['8e3c2e','ba5933','ef9455','a74f32','bc6739','edab6b','a7593b','df8754','f4bf85']
        # Sample the same meander as the river. Talus, bedding planes and
        # the back of the plateau all share a single continuous cross section.
        for s in (-1,1):
            def ledge(i,j):
                y=i*.67-13.4
                river=3.64*sin(y*.32)
                cut=1.42*cos(i*.61+s)+.61*sin(i*.94+j*.24)
                v=j/9
                x=river+s*(2.29+5.11*v+cut*.73+.42*sin(j*2.41+i*.17))
                h=(11+i*.15+1.44*cos(i*.39)+1.62*sin(i*.71+s))*v
                return (x,y,h-.16)
            for i in range(40):
                for j,c in enumerate(strata):
                    a,b,u,v=ledge(i,j),ledge(i+1,j),ledge(i,j+1),ledge(i+1,j+1)
                    k.face([a,b,v,u],tint(c,1+.096*cos(i*.51)),'rock')
                    if j in (2,5,8):k.beam(u,v,.16,'f2b272',n=4)
                u,v=ledge(i,9),ledge(i+1,9)
                def rim(p):return (s*(16.2+.69*cos(p[1])),p[1],p[2]-.47)
                a,b=rim(u),rim(v)
                k.face([u,v,b,a],'d18b58','earth')
                k.face([a,b,(*b[:2],-.61),(*a[:2],-.61)],'aa603f','rock')
            for i in (0,40):
                for j in range(9):
                    a,b=ledge(i,j),ledge(i,j+1)
                    k.face([a,b,(s*16,b[1],b[2]),(s*16,a[1],a[2])],strata[j],'rock')
            for j in range(31):
                x,y,z=ledge(j+2,0)
                k.stone((x+s*.67,y,z+.46),.81,'efae64')
        return
    if yosemite:
        for i in range(12):
            y=i*2.1-11
            grove(k,3.64*sin(y*.32)+3.41,y,.53,2.72+sin(i),True)
        for i in range(5):
            with k.local(motion=9):k.beam((-7+i*.27,7,15),(-1.1+i*.16,4,.42),.16,'def9ff',n=4)
            with k.local(motion=8):k.oval(-1.1+i*.16,4,.46,.52,.77,.31,'dbf4f7',6)
    for s in [-1,1]:
        for i in range(6):
            y=-10+4*i
            x=2.43*sin(y*.32)+s*(8.79+1.5*cos(i))
            h=6+i*1.83+sin(i*s*3)+2*sin(i)
            if yosemite:
                peak(k,x,y,5.51,h*1.34,'ab9f92','dome' if s>0 else 'table',1.2,0,11)
            else:
                rings=[(6,-4,SHALE)]
                for j in range(6):
                    r=6.5-.6*j+.4*sin(i+j)
                    col=(['92432e','dd7944','f8bb72','b85c3e','db8951','f6bc83'] if red else
                         ['584d49','95725e','b98766','865349','9e805c',TURF])[j]
                    rings.extend([(r,h*j/6,tint(col,.73)),(r-.13,h*(j+.93)/6,col)])
                k.turn((x,y,0),rings,10,'rock',.21,(1,.89))
            if not red:grove(k,x*.54,y,.21,3.58,True)
    margin(k,18,not red,OCHRE if red else SHALE)


def brine(k,key):
    sea=key in ('lake_baikal','lake_titicaca','dead_sea')
    if key=='pamukkale':
        k.bank(18,15,'e8d6bb',False)
        for j in range(5):
            for i in range(3):
                x,y,z=(i-1)*9+sin(j)*2,j*4.6-9,1.4+j*2.22+i*.45+.49*sin(i+j*2)
                k.turn((x,y,0),[(6.31,-4,'cfbea8'),(5.6,z-.51,SALT),(5.41,z+.1,SNOW)],32,'rock',.17,(1,.65))
                pool(k,x,y,z+.15,5.13,3.41,(SNOW,'ccefea','69dbdc'),.17,.17*sin(i+j))
        return
    if sea:
        frozen=key=='lake_baikal'
        dry=key=='dead_sea'
        for i in range(10):
            a=i*.36-.02
            x,y=14.75*cos(a),10.2*sin(a)
            r=5.5 if not dry else 3.6
            peak(k,x,y,r,(4+6*sin(a)**2)*(.57 if dry else 1),
                 'd6a672' if dry else SHALE,'table' if dry else 'spire',.32 if frozen else 1.6,0,10)
        if frozen:
            pool(k,0,-3,.14,16.8,10.2,(SNOW,'8bdde5','479fbe','277d9e'),.09)
            for j in range(19):
                a=j*tau/19
                x,y=14.7*cos(a),-3+8.44*sin(a)
                k.oval(x,y,.3,1.75,1.8,1.2,ICE,7,.24)
                for i in range(4):
                    u,v=x*.72+k.rng.uniform(-.8,.8),-3+(y+3)*.72+k.rng.uniform(-.65,.65)
                    k.beam((x,y,.42),(u,v,.42),.142-i*.031,SNOW,n=3)
                    k.beam((x,y,.42),(x*.86,y+sin(j+i),.44),.064,ICE,n=3)
                    x,y=u,v
        elif dry:
            for j in range(44):
                a=j*.25
                k.oval(11*cos(a)*1.29,9*sin(a),.18,1.87,1.16,.69,SALT,6,.17)
            for i in range(3):pool(k,-8+i*8,-3+sin(i)*3,.03,3,1.8,(SALT,'a0e8dc',TEAL))
        else:
            for x,y in [(-7,-2),(4,1),(7,-6)]:
                k.drum(x,y,-.7,4.6,1.32,WHEAT,4.4,16,.73)
                k.house(x,y,3.7,2.85,1.96,WHEAT,'d8a44c',.63)
                for j in range(6):k.grass(x-2.4+.41*j,y-1.3,.58,1.93)
        return
    if key=='grand_prismatic_spring':
        k.bank(18,15,'df9443',False)
        pool(k,0,0,.26,16.53,12.8,('a04c23','ec7136','ffb532','fed951','cae357','55e1bb','1ec4d6','137cb7','1543a4'),.047)
        for i in range(40):
            a=i*2.4
            k.face([(15*cos(a),11*sin(a),.64),(18*cos(a+.07),14*sin(a+.07),.17),
                    (15*cos(a+.037),11*sin(a+.037),.67)],'ffc055')
        margin(k,13,True,'c3844a')
    elif key=='eye_of_the_sahara':
        pool(k,0,0,.08,18,15,('986343','dda25b','894c34','eebc73','b97e54','574f56',
                               'daa85e','765442','ad7349','d4a96b'),.039,water=False)
        for i in range(5):
            for j in range(45):
                a=j*tau/45
                r=(15.9-2.89*i)*(1+.057*cos(3*a)+.021*sin(9*a))
                if j%13: k.stone((r*cos(a),r*.82*sin(a),.37),1.09-i*.13,'97634b',.78,5)
        margin(k,19,False,'be773e',18,14)
    elif key=='dallol':
        k.bank(18,15,'e6a037',False)
        for j in range(15):
            a=j*2.4
            pool(k,j*.99*cos(a),j*.82*sin(a),.22+.15*j,5.12,3.71,
                 ('df6526','f9cf20','c7e31e','61b143' if j%3 else 'ef9211'),.23)
        for j in range(9):
            peak(k,j-9,5+sin(j),1.62,4+sin(j*5),'e6a429','karst',1.4,.53,7)
    else:
        k.bank(18,15,'ebe9db',False)
        pool(k,0,0,.16,17,13,('f4ede3','d6f1ee','98c4da'),.08)
        for j in range(-3,4):
            for i in range(-3,4):
                x,y=i*4.75+j%2*2.4,4.12*j
                if (x/16)**2+(y/12)**2<1:k.ring(x,y,.69,2.73,.13,.09,SNOW,1,6,tau,pi/6)
        peak(k,0,9,6,6,'966449','spire',.75,0,12)


def strata(k,key):
    if key=='uluru':
        pool(k,0,0,-.18,17.72,12.28,('cc925e','b57337'),.14,water=False)
        start=len(k.points)
        peak(k,0,1,15.6,12,'cf5829','dome',1.7,-1.9,88)
        for i in range(start,len(k.points)):
            x,y,z=k.points[i]
            k.points[i]=(x,y*(.7+.039*sin(x*1.87+z*.18)),z*(1-.12*cos(x*.34))+.13*x)
        margin(k,24,False,'c78347')
    elif key in ('mount_vesuvius','mount_bromo','mount_etna','mount_roraima'):
        mesa=key=='mount_roraima'
        k.bank(18,15,'749246' if mesa else '8d785e',False)
        if mesa:
            peak(k,0,2,16,20,'876546','karst',1.2,-.82,34)
            pool(k,-2,3,20.18,7.2,4.2,('aac26b',PINE,TEAL))
            for i in range(7):grove(k,i*2.1-6,6,20,2)
            for j in range(9):
                a=j*2.4
                peak(k,11*cos(a),9*sin(a)+2,4.37,7+6*k.rng.random(),'7e694e','karst',1.7,.6,9)
        else:
            bromo=key=='mount_bromo'
            etna=key=='mount_etna'
            if bromo:peak(k,-7,5,10,22,'847057','cone',1.4,-1.4)
            if not etna:peak(k,9,4,9,13,'597152','spire',1.5,0)
            peak(k,2 if bromo else -2,-2,15,13 if bromo else 26 if etna else 19,
                 '555166' if etna else '997564','crater',.73 if etna else 1.46,.4,54)
            for i in range(21):
                a=tau*i/21
                r=3.6 if bromo else 2.77
                k.stone(((2 if bromo else -2)+r*cos(a),-.5+r*.78*sin(a),
                         12.39 if bromo else 25.48 if etna else 18.27),.86,'655347' if not etna else SNOW)
            if not etna and not bromo:
                for j in range(6):
                    a=j*.66
                    peak(k,12*cos(a),8*sin(a)+3,4.51,7+4*sin(a),'68734d','spire',1.2,.6,9)
        margin(k,27,key!='mount_etna')
    elif key in ('giants_causeway','lena_pillars','tsingy_de_bemaraha'):
        lava=key=='giants_causeway'
        spires=key=='tsingy_de_bemaraha'
        if not lava:k.bank(18,15,'80796b',False)
        if lava:
            for j in range(-4,5):
                for i in range(-6,7):
                    x,y=i*2.58+j%2*1.29,j*2.23
                    if abs(x-.71*y)>10.4:continue
                    h=.64+.34*(y+9)+1.31*cos(x*.61)+1.8*k.rng.random()
                    with k.local(x,y,0,pi/6):
                        k.turn((0,0,0),[(1.49,-3,'404557'),(1.46,h,'6e6970'),(1.3,h+.21,'a5988c')],6,'rock')
        elif spires:
            for i in range(48):
                a=i*2.4
                peak(k,2.35*i**.5*cos(a),1.91*i**.5*sin(a),2.71,8+11*k.rng.random(),'87877e','spire',1.34,1.29,6)
        else:
            pool(k,1,-7,.14,14,4,('739a80','4f819c'))
            for j in range(18):
                x=j*1.74-15
                peak(k,x,3+2*sin(x*.24),2.97,12+4*sin(j)+k.rng.random()*3,'a28567','table',1.33,.35,8)
                grove(k,x,-1.62,.21,4.35,True)
    elif key=='chocolate_hills':
        k.bank(18,15,'8f9b44',False)
        for j in range(12):
            a=2.4*j
            peak(k,4.42*j**.5*cos(a),3.72*j**.5*sin(a),5.06,8.8+2.4*cos(j),
                 ['af823d','90702d','979438','6d8b40'][j%4],'dome',1.55,.59*sin(j),23)
        margin(k,19,True)
    elif key in ('namib_sand_sea','lencois_maranhenses','vatnajokull_glacier'):
        ice=key=='vatnajokull_glacier'
        lakes=key=='lencois_maranhenses'
        pool(k,0,0,-.36,18.6,15.2,(ICE,SNOW) if ice else ('dcb888','ffe4ab'),.085,water=False)
        for i in range(5):
            def point(j,f):
                u=j/36
                amp=sin(u*pi)**.52
                w=1.86 if lakes else 3.66
                z=(4.3+1.55*sin(i*4+u*4))*(1.71 if ice else .62 if lakes else 1.32)
                fold=abs(f)**(1.84 if ice else 1.11 if f<0 else .68)
                crack=1.51*abs(sin(j*.67+f*1.19+i))**12 if ice else 0
                return ((u-.5)*32+1.12*sin(i),5.17*i-10+2.64*sin(u*6+i*.69)+w*f,
                        -.07+amp*z*(1-fold)+(2.46+i*.56 if ice else 0)-crack)
            for j in range(36):
                for m in range(-5,5):
                    a,b=m/5,(m+1)/5
                    c=('89d4ea' if m<0 else SNOW) if ice else ('e7d6ab' if m<0 else 'fff5d9') if lakes else ('c66a31' if m<0 else 'f4b158')
                    k.face([point(j,a),point(j+1,a),point(j+1,b),point(j,b)],tint(c,1.13-.038*abs(m)),'rock' if ice else 'earth')
                if ice:
                    for side in (-1,1):
                        x,y,h=point(j,side)
                        u,v,z=point(j+1,side)
                        k.face([(x,y,-2),(u,v,-2),(u,v,z),(x,y,h)],ICE if j%4 else POOL,'rock')
            if lakes:
                pool(k,7*sin(i*4),i*5-8.1,.34,7.51,2.61,('82e9df',TEAL,POOL),.13,.14)
            if not lakes and not ice:
                for j in range(36):k.beam(point(j,0),point(j+1,0),.088,'ffcb68',n=4)
            if ice:
                for j in [0,36]:
                    for m in range(-5,5):
                        a,b=point(j,m/5),point(j,(m+1)/5)
                        k.face([a,b,(*b[:2],-1),(*a[:2],-1)],ICE,'rock')
    else:
        raise KeyError(key)


def coral(k):
    for i in range(16):
        a=tau*i/16
        with k.local(14.6*cos(a),11.38*sin(a),.1,a):
            for j in range(5):
                k.turn((cos(j*2.4),sin(j*2.4),-.46),
                       [(.66,0,'59659e'),(.57,1.7+j*.23,'af8dd7'),(.39,1.84+j*.23,'e7beeb'),
                        (.24,1.67+j*.23,'68518f')],7)
    for j in range(24):
        a=j*2.4
        x,y=2.86*j**.5*cos(a),2.38*j**.5*sin(a)
        k.oval(x,y,-.42,3.81,2.86,1.27,'359b8c',8,.18)
        col=['e77d57','e5b349','799ddb','fa9582','d48c9b'][j%5]
        if j%3:
            for i in range(4):
                dx,dy=cos(i*1.57),sin(i*1.57)
                mid=(x+.87*dx,y+.87*dy,1.58+.6*k.rng.random())
                k.beam((x,y,0),mid,.43,col,.31,5)
                for s in [-1,1]:
                    tip=(mid[0]+.7*dx-.53*s*dy,mid[1]+.7*dy+.53*s*dx,mid[2]+.86)
                    k.beam(mid,tip,.29,col,.14,4)
        else:
            for i in range(3):
                k.turn((x+cos(i*2.4),y+sin(i*2.4),.53+i*.48),
                       [(.63,0,'b84b36'),(1.82,.42,col),(1.71,.64,'ffcc87')],11,'leaf',.15)


def landscape(k,key):
    if key=='great_barrier_reef':coral(k)
    elif key in ('mount_fuji','mount_everest','mount_kilimanjaro','torres_del_paine'):alpine(k,key)
    elif key in ('zhangjiajie','ha_long_bay','li_river_karst','milford_sound'):karst(k,key)
    elif key.endswith('_falls'):falls(k,key)
    elif key in ('grand_canyon','yosemite_valley','blyde_river_canyon'):canyon(k,key)
    elif key in ('eye_of_the_sahara','dallol','grand_prismatic_spring','salar_de_uyuni',
                 'pamukkale','lake_baikal','lake_titicaca','dead_sea'):brine(k,key)
    else:strata(k,key)
