"""Exterior studies of ITER's striped halls and CERN's Science Gateway."""
from math import cos, pi, sin, tau

from atelier import INK, SLATE, tint

ALLOY='c8d8e1'
WHITE='edf3f5'
SMOKE='405769'
GLAZE='296299'
AMBER='f28d2d'


def apron(k):
    k.court(18.5,15.4)
    k.block(0,0,-.3,30,20,.71,'b3b8ba',tex='paving')
    for i in range(11):
        k.block(i*2.42-12.1,-10.86,.014,1.36,.17,.077,WHITE)
    for s in (-1,1):
        for j in range(4):
            k.block(s*15.74,-6+j*4.3,-.11,.21,3.41,.26,AMBER)
        k.block(s*9.44,-11.7,0,1.3,1.21,.43,SLATE)
        k.drum(s*9.44,-11.7,.4,.12,4.27,SMOKE,n=6)
        with k.local(light=.76):k.block(s*9.44,-11.7,4.62,.53,1.16,.28,WHITE)


def silver_hall(k,x,y,w,d,h):
    with k.local(x,y,.41):
        k.block(0,0,0,w,d,h,'8499ac',tex='canvas')
        for j in range(4):
            width,depth=(w,d) if j%2==0 else (d,w)
            with k.local(angle=j*pi/2):
                count=round(width/.74)
                pitch=width/count
                for i in range(count):
                    u=(i+.5)*pitch-width*.5
                    spec=[SMOKE,WHITE,'a0b6c6','7a97ab',ALLOY,'93a9be'][i%6]
                    k.block(u,-depth/2,1.84,pitch*.968,.18,h-2.26,spec,tex='canvas')
                    k.block(u,-depth/2-.113,1.84,pitch*.92,.076,h*.19,tint(spec,.76),tex='canvas')
                k.block(0,-depth/2-.11,1.13,width,.18,.71,GLAZE,tex='canvas')
                k.block(0,-depth/2-.09,h-1.28,width,.22,.64,SMOKE)
                for i in range(round(width/2)):
                    k.block(i*2-width/2+1,-depth/2-.22,h-1.18,1.78,.13,.39,'93cfec',tex='canvas')
                k.block(0,-depth/2,h-.28,width+.48,.36,.55,WHITE)
        k.block(0,0,h-.08,w-.31,d-.31,.17,'9aacb5',tex='canvas')
        for j in range(3):
            k.block(0,(j-1)*d*.26,h+.11,w*.82,d*.14,.41,SMOKE)
            for i in range(7):
                k.block((i-3)*w*.11,(j-1)*d*.26,h+.53,w*.097,d*.129,.13,'6390ab',tex='canvas')


def ducts(k,x,y,z,length):
    for j,c in enumerate([WHITE,'db712e',ALLOY]):
        v=y+(j-1)*.64
        k.beam((x,v,z),(x+length,v,z),.22,c,n=9)
        for u in (x,x+length):
            k.oval(u,v,z,.24,.24,.24,c)
            k.drum(u,v,.38,.22,z-.36,c,n=9)
        for i in range(6):
            u=x+length*(i+.5)/6
            k.beam((u-.056,v,z),(u+.056,v,z),.264,SMOKE,n=8)


def tokamak(k):
    apron(k)
    silver_hall(k,-5.72,4.37,15.22,10.61,14.7)
    silver_hall(k,8.28,6.2,11.92,7.08,8.12)
    silver_hall(k,-9.72,-4.82,8.16,6.04,5.41)
    # A cutaway roof on the exhibition side reveals a copper torus.
    with k.local(5.11,-4.18,.41):
        k.drum(0,0,0,6.48,5.32,'93a6b7',n=48)
        for i in range(32):
            with k.local(angle=tau*i/32):
                k.block(0,-6.41,.18,1.04,.34,4.89,ALLOY if i%3 else '829fb6',tex='canvas')
        for z in (.41,3.72,4.91):k.ring(0,0,z,6.74,.42,.32,SMOKE,n=48)
        k.drum(0,0,5.27,6.45,.18,'192d47',n=48)
        k.ring(0,0,5.48,6.57,.71,.4,WHITE,n=48)
        for j in range(4):
            k.ring(0,0,5.5+j*.41,4.8-.21*abs(j-1.5),1.96,.34,'cd6934' if j%2 else 'ffab59',n=48)
        for i in range(18):
            with k.local(angle=tau*i/18):
                k.block(0,3.61,7.048,.44,2.7,.22,ALLOY)
                for v in (2.29,4.87):k.block(0,v,5.42,.42,.31,1.7,'a6bed1')
                k.drum(0,5.77,5.52,.067,.95,WHITE,n=5)
        k.ring(0,0,6.41,5.84,.12,.13,AMBER,n=48)
        k.drum(0,0,5.43,1.54,2.13,ALLOY,n=24)
        with k.local(light=.51):k.ring(0,0,7.51,1.46,.23,.19,'68ddff',n=32)
    ducts(k,-13.16,-8.74,3.5,10.34)
    for i in range(3):
        x=12.26+i*1.32
        k.drum(x,-3,.42,.58,5.76,ALLOY,n=12)
        k.oval(x,-3,6.14,.58,.58,.53,WHITE)
        k.ring(x,-3,4.65,.61,.14,.55,GLAZE,n=12)
    # Diagonal web of the bright overhead assembly gantry.
    for x in (-2.03,13.43):
        for y in (-1.71,.02):
            k.block(x,y,.35,.46,.43,10.7,AMBER)
            k.block(x,y,.34,1,1,.84,SMOKE)
    for y in (-1.71,.02):
        for z in (10.68,12.01):k.block(5.7,y,z,16.48,.32,.27,AMBER)
        for i in range(12):
            k.beam((-2.15+i*1.31,y,10.74+(i%2)*1.36),(-.84+i*1.31,y,12.1-(i%2)*1.36),.112,AMBER,n=5)
    k.block(7.3,-.86,10.23,2.31,2.43,.56,SMOKE)
    for x in (6.83,7.77):k.drum(x,-.86,8.14,.07,2.18,INK,n=5)
    k.block(7.3,-.86,7.98,1.31,.58,.61,AMBER)


def gateway(k):
    apron(k)
    # The collider ring is a miniature landscape in its own right; keep
    # the hall on piers so the two concentric arcs are visible underneath.
    k.drum(0,0,.41,14.9,.41,'95a6ae',n=64,squash=.755)
    for j,c in enumerate([SMOKE,WHITE,'3378ca','efa840','428fce',WHITE,SMOKE]):
        k.ring(0,0,.86,14.65-j*.49,.46,.36,c,.755,64)
    for i in range(24):
        a=i*tau/24
        with k.local(13.1*cos(a),9.92*sin(a),1.2,a):
            k.block(0,0,0,2.41,.27,.15,ALLOY)
    for x in (-9.22,9.22):
        for y in (-5.47,1.69,6.74):
            for s in (-1,1):
                k.beam((x+s*2.76,y,.55),(x+s*1.16,y,4.44),.31,SMOKE,n=7)
        for j in range(22):
            v=-7.6+j*.74
            k.beam((x,v,7.17),(x,v+.74,7.17),3.48,'c6d7e5' if j%4 else '7f9bad',n=28)
        for y,s in [(-7.59,-1),(8.69,1)]:
            for j,(r,c) in enumerate([(3.57,WHITE),(3.29,SMOKE),(2.9,'4f97b9'),(2.48,'264970')]):
                k.beam((x,y+s*j*.15,7.17),(x,y+s*(j+1)*.15,7.17),r,c,n=36)
            for i in range(8):
                a=i*tau/8
                k.beam((x,y+s*.63,7.17),(x+cos(a)*2.95,y+s*.63,7.17+sin(a)*2.95),.088,ALLOY,n=5)
            with k.local(light=.34):k.beam((x,y+s*.61,7.17),(x,y+s*.71,7.17),.58,'71d7ff',n=12)
    # Glass pedestrian link and solar canopies.
    k.block(0,-1.33,5.04,13.32,2.18,2.8,GLAZE,tex='canvas')
    for z in [4.91,7.77]:k.block(0,-1.33,z,13.5,2.43,.25,WHITE)
    for i in range(10):k.block(i*1.24-5.58,-2.47,5.27,.13,.21,2.58,ALLOY)
    for j in range(3):
        y=1.1+j*2.83
        k.block(0,y,6.76,10.08,2.82,.43,WHITE)
        for i in range(6):k.block((i-2.5)*1.59,y,7.2,1.51,2.67,.13,'3d6286',tex='canvas')
    k.block(0,4,1.01,8.54,7.3,5.79,'95b9c9',tex='canvas')
    k.oval(0,-5.76,2.13,3.41,3.41,2.87,'cd803d',20)
    for j in range(4):k.ring(0,-5.76,2.36+j*.48,3.49-j*.33,.23,.16,'f1b764',n=24)
