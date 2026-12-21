"""Derived travel poses. No additional rule entities or gameplay IDs."""
from atelier import *
from boats import rig_line, transmission
from regalia import hanging

def vessel(s,cargo):
    l,b,o,r=s.loft,s.box,s.orb,s.rod
    s.water=dict(length=8.37,breadths=[round(2.527*sqrt(max(0,1-(i/12-1)**2)),3) for i in range(25)])
    def rise(z):return (.48 if cargo else 1.43)*(z/9.7)**4
    def keel(x,y,z,a,j):return x,y+rise(z),z
    # The deck crown, sheer rail and rope fairleads use the same section.
    # A ring cap would cut a straight chord through the raised ends.
    steelblue=enamel('536676',metal=.46,finish=209)
    rail=enamel('c6c2ab',metal=.51) if cargo else 'a16b3f'
    l([(-.617,1.611,7),(.378,2.61,8.548),(1.436,3.091,9.162),(2.336,3.228,9.671)],
      steelblue if cargo else hide,60,warp=keel)
    s.faces.pop()
    l([(.481,2.718,8.686),(.752,2.833,8.871)],'883128' if cargo else '31231d',60,warp=keel)
    l([(1.884,3.264,9.66),(2.018,3.331,9.671)],rail if cargo else gold,60,warp=keel)
    l([(2.294,3.321,9.771),(2.526,3.25,9.728)],steelblue if cargo else wood,60,warp=keel)
    s.faces.pop()
    def deck(u,v):
        a=(v-.5)*pi
        z=9.728*sin(a)
        return 3.25*cos(a)*(2*u-1),2.526+rise(z),z
    hanging(s,deck,10 if s.low else 30,8 if s.low else 22,
            lambda i,j:tint('788088' if cargo else 'b8804d',.973-.081*(j%2)+.033*sin(i*.747+j)))
    if not s.low:
        for i in range(1,11):
            s.line([deck(i/11,j/28) for j in range(29)],.016,'545a5e' if cargo else '784627',5)
    for side in [-1,1]:
        def edge(z,h=0):
            return (side*3.19*sqrt(1-(z/9.728)**2),2.509+rise(z)+h,z)
        for h in ([.307,.618] if cargo and not s.low else [.618]):
            s.line([edge(j,h) for j in range(-8,9)],.04 if cargo else .061,rail,7)
        for z in range(-8,9,2):
            r(edge(z),edge(z,.62),.052 if cargo else .073,rail,n=7)
            if not s.low:o(edge(z,.621),(.092,.089,.095),brass,8)
        for j in range(7):
            z=-6+j*2
            if cargo:
                x=side*(3.091*sqrt(1-(z/9.162)**2)+.026)
                o((x,1.456,z),(.086,.168,.181),rail,12)
                o((x+.069*side,1.456,z),(.062,.116,.129),'202936',10)
            else:
                # Rest the oar on its rail fork, above the gunwale.
                p=V(edge(z,.629));end=V((side*5.357,.134,z-.891))
                r(p.lerp(end,-.227),end,.075,'d4aa71',.096,n=8)
                o(p,(.142,.158,.148),brass,10)
                if not s.low:
                    def blade(u,v):
                        return p.lerp(end,.718+.295*v)+V((0,0,(2*u-1)*(.069+.159*sin(v*2.169))))
                    hanging(s,blade,5,3,lambda i,j:'c28e58' if i<3 else teal)
    if cargo:
        b((0,3.792,-4.927),(4.456,2.782,3.514),bone)
        b((0,4.721,-4.938),(4.625,.571,3.639),enamel('294454',metal=.68,finish=222))
        for f in (-1,1):
            for j in range(7):
                b(((j-3)*.706,4.721,-4.938+f*1.824),(.061,.604,.093),bone)
            for j in range(5):
                b((f*2.318,4.721,-4.938+(j-2)*.796),(.09,.618,.069),bone)
            b((f*2.224,3.271,-4.871),(.092,1.397,.773),rail)
        b((0,5.272,-4.927),(4.857,.396,3.871),teal)
        r((0,5.317,-5.028),(0,7.426,-5.068),.827,ink)
        r((0,6.226,-5.052),(0,7.129,-5.062),.843,red)
        r((0,7.382,-5.068),(0,7.479,-5.068),.865,steelblue,n=24)
        r((0,7.471,-5.068),(0,7.503,-5.068),.683,black,n=24)
        for f in [-1,1]:
            for j in range(3):
                z=-1.275+j*2.525
                pigment=['a64332','236976','c29547'][(f+j)%3]
                b((f*1.197,3.479,z),(2.245,1.921,2.418),pigment)
                for k in (-1,1):
                    b((f*2.325,3.479,z+k*1.122),(.084,1.936,.114),rail)
                if not s.low:
                    for k in range(-3,4):
                        b((f*2.325,3.479,z+k*.281),(.056,1.777,.084),tint(pigment,.704))
                        b((f*1.197,4.443,z+k*.281),(2.01,.044,.066),tint(pigment,1.17))
    else:
        r((0,2.461,0),(0,13.62,0),.143,wood)
        s.joint('canvas0','root',(0,2.51,0))
        r((-4.31,12.477,0),(4.31,12.477,0),.122,wood)
        def point(u,v):
            k=2*u-1;wind=sin(pi*v)
            return (4.049*k*(1+.082*wind-.061*v),12.39-6.648*v+(.62*v-.216)*(1-k*k),
                    .104+wind*(1.563-.542*k*k+.067*cos(37*u+v))+.299*v)
        start=len(s.xyz)
        cols=16 if s.low else 40
        hanging(s,point,9 if s.low else 23,cols,lambda i,j:
                tint(teal if .252<abs((j+.5)/cols-.5)<.375 else bone,.93+.064*cos(j*2.138+i*.126)))
        transmission(s,start)
        for f in (0,1):
            s.line([point(f,i/16) for i in range(17)],.052,'bc9662')
            s.line([point(i/20,f) for i in range(21)],.052,'bc9662')
            rig_line(s,point(f,1),((2*f-1)*3.12,3.116,2),'b89057',.037)
        if not s.low:
            for i in range(1,12):
                s.line([point(i/12,j/15) for j in range(16)],.016,'a98157',6)
                r(point(i/12,0),((i/6-1)*4.049,12.538,0),.033,hide,n=6)
        s.use('root')
        for f in (-1,1):
            r((0,13.351,0),(0,2.511+rise(f*9.124),f*9.124),.046,hide,n=7)
            o((0,2.511+rise(f*9.124),f*9.124),(.215,.187,.217),brass,12)
        for z in [-4.938,4.938]:
            b((0,3.102,z),(3.872,1.167,2.639),wood)
            if not s.low:
                for i in range(-3,4):
                    b((i*.516,3.691,z),(.049,.043,2.612),'654129')
            for f in [-1,1]:b((f*.818,3.102,z),(.106,1.211,2.658),hide)
