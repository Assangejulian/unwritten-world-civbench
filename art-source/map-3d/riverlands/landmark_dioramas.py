"""Build the five landmark dioramas against the Riverlands texture atlas.

Run with Python 3 after any atlas rebuild or reduce-plots.py pass.
All surfaces are baked into one indexed primitive per model, including lights.
"""
import json
import math
import random
import struct
from pathlib import Path
from math import sin, cos, pi

FOLDER = Path(__file__).resolve().parents[3] / "web/assets/map-3d"
# Safe sampling bands within the shared 256 x 512 atlas, top downward.
BANDS = {"cloth": (24, 67), "tile": (150, 198), "stone": (224, 290),
         "rock": (299, 333), "earth": (383, 418), "wood": (429, 480)}
OAK, ASH, IRON, BRASS = "875136", "c18d54", "39404a", "e9a74b"
MARBLE, LIME, SAND, SHADE = "ffefd3", "e5c997", "b79367", "41332e"
SLATE, JADE, RED, INK = "41474c", "33837d", "af3521", "211f23"


def atlas():
    data = next(FOLDER.glob("017-*.glb")).read_bytes()
    end = 20 + struct.unpack_from("<I", data, 12)[0]
    doc = json.loads(data[20:end])
    view = doc["bufferViews"][doc["images"][0]["bufferView"]]
    start = end + 8 + view.get("byteOffset", 0)
    return data[start:start + view["byteLength"]]


def tint(rgb, amount):
    return "".join(f"{min(255, round(c * amount)):02x}" for c in bytes.fromhex(rgb))


def ellipse(x, z, rx, rz, n, angle=0):
    return [(x + rx*cos(angle+i*2*pi/n), z + rz*sin(angle+i*2*pi/n)) for i in range(n)]


def rect(x, z, w, d, angle=0):
    return [(x+i*cos(angle)-j*sin(angle), z+i*sin(angle)+j*cos(angle))
            for i, j in [(-w/2, -d/2), (w/2, -d/2), (w/2, d/2), (-w/2, d/2)]]


class Scene:
    def __init__(self, number):
        self.rng = random.Random(number)
        self.num = number
        self.v = []
        self.faces = []

    def face(self, points, rgb, mat, lamp=0, finish=0, cap=False):
        a, b, c = points[:3]
        u, v = [b[i]-a[i] for i in range(3)], [c[i]-a[i] for i in range(3)]
        normal = [u[(i+1)%3]*v[(i+2)%3] - u[(i+2)%3]*v[(i+1)%3] for i in range(3)]
        length = math.hypot(*normal)
        assert length > 1e-8
        norm = tuple(q/length for q in normal)
        start = len(self.v)
        pigment = [(q/255)**2.2 for q in bytes.fromhex(rgb)]
        lo, hi = BANDS[mat]
        top = max(p[1] for p in points)
        height = top-min(p[1] for p in points)
        scale = min(9, (hi-lo)/max(height, .01))
        base = self.rng.random()
        for x, y, z in points:
            uv = (base + (x*normal[2]-z*normal[0])/length*.035, (lo+(top-y)*scale)/512)
            if cap:
                uv = (base+x*.026, ((lo+hi)/2+(hi-lo)*.47*sin(z*.23))/512)
            dark = 1 if cap else .77+.23*(y-top+height)/max(height, .01)
            rgba = tuple(round(255*q*dark) for q in pigment)+(255,)
            self.v.append(((x,y,z), norm, uv, rgba, (lamp,), (finish,)))
        for i in range(1, len(points)-1):
            self.faces.extend((start, start+i, start+i+1))

    def stack(self, levels, mat="stone", lamp=0, finish=0, cap_color=None):
        # Each upper ring supplies the colour for its wall and top surface.
        for (y, ring, _), (h, upper, rgb) in zip(levels, levels[1:]):
            for i, (x,z) in enumerate(ring):
                def p(pts, j, height):
                    return (pts[j][0],height,pts[j][1])
                self.face([p(ring,i-1,y), p(upper,i-1,h), (upper[i][0],h,upper[i][1]), (x,y,z)],
                          rgb,mat,lamp,finish)
        y, ring, rgb = levels[-1]
        self.face([(x,y,z) for x,z in reversed(ring)], cap_color or rgb,mat,lamp,finish,True)

    def box(self, x,z,w,d,y,h,rgb,mat="stone", angle=0,taper=1,**kw):
        self.stack([(y,rect(x,z,w,d,angle),rgb),(h,rect(x,z,w*taper,d*taper,angle),rgb)],mat,**kw)

    def drum(self,x,z,r,y,h,rgb,mat="rock",n=8,end=None,angle=0,**kw):
        end = r if end is None else end
        self.stack([(y,ellipse(x,z,r,r,n,angle),rgb),(h,ellipse(x,z,end,end,n,angle),rgb)],mat,**kw)

    def rail(self,x,z,a,b,width,y,h,rgb,mat="wood",**kw):
        self.box((x+a)/2,(z+b)/2,math.hypot(a-x,b-z),width,y,h,rgb,mat,math.atan2(b-z,a-x),**kw)

    def write(self):
        path = next(FOLDER.glob(f"{self.num:03}-*.glb"))
        data, views, accessors, attrs = bytearray(), [], [], {}

        def store(contents):
            data.extend(bytes(-len(data)%4))
            views.append(dict(buffer=0, byteOffset=len(data), byteLength=len(contents)))
            data.extend(contents)
            return len(views)-1

        for col, (key, dim) in enumerate([("POSITION",3),("NORMAL",3),("TEXCOORD_0",2),
                                          ("COLOR_0",4),("_LAMP",1),("_FINISH",1)]):
            values = [p[col] for p in self.v]
            if dim == 1 and not any(q[0] for q in values):
                continue
            color = key == "COLOR_0"
            encode = struct.Struct("<"+str(dim)+("B" if color else "f")).pack
            view = store(b"".join(encode(*p) for p in values))
            accessor = dict(bufferView=view, type="SCALAR" if dim == 1 else f"VEC{dim}",
                            componentType=5121 if color else 5126, count=len(values))
            if key == "POSITION":
                actual = list(struct.iter_unpack("<3f", data))
                accessor.update(min=list(map(min,zip(*actual))),max=list(map(max,zip(*actual))))
            if color:
                accessor["normalized"] = True
            attrs[key] = len(accessors)
            accessors.append(accessor)
        assert len(self.v) < 65536
        index = store(struct.pack(f"<{len(self.faces)}H",*self.faces))
        accessors.append(dict(bufferView=index,type="SCALAR",componentType=5123,count=len(self.faces)))
        image = store(atlas())
        data.extend(bytes(-len(data)%4))
        surface = dict(baseColorTexture={"index":0},metallicFactor=0,roughnessFactor=.94)
        doc = dict(asset={"version":"2.0"},scene=0,scenes=[{"nodes":[0]}],
                   nodes=[dict(name=path.stem,mesh=0)],
                   meshes=[dict(name=path.stem,primitives=[dict(attributes=attrs,indices=index,material=0)])],
                   materials=[dict(doubleSided=True,pbrMetallicRoughness=surface)],
                   images=[dict(bufferView=image,mimeType="image/jpeg",name="Reed, timber and river cloth")],
                   textures=[dict(source=0)],buffers=[dict(byteLength=len(data))],
                   bufferViews=views,accessors=accessors)
        header = json.dumps(doc,separators=(",",":")).encode()
        header += b" "*(-len(header)%4)
        path.write_bytes(struct.pack("<4sIII4s",b"glTF",2,28+len(header)+len(data),len(header),b"JSON") +
                         header + struct.pack("<I4s",len(data),b"BIN\0") + data)
        print(path.name,len(self.faces)//3,"triangles",path.stat().st_size,"bytes")


def verge(m,x,z,r):
    # Broken outlines and dark clumps merge foundations with the relief mesh.
    for i in range(3):
        w = r*m.rng.uniform(.52,.95)
        x1,z1 = x+r*.71*cos(2.1*i),z+r*.68*sin(2.1*i)
        m.drum(x1,z1,w,-.34,m.rng.uniform(.57,1.33)*r,
               m.rng.choice(["776e35","89a042","52632a","9c923b","878235"]),"earth",5,.38*w,i)


def outpost():
    m = Scene(18)
    # Stagger the palisade heights so the fire remains visible from low angles.
    m.stack([(-1.7,ellipse(0,0,13,11,20),None),(.15,ellipse(0,0,13.7,11.8,20),"96704a")],"earth")
    for x,z in [(13,-4),(14,1),(8,10),(-10,9),(-14,-2),(9,-9),(-12,-6)]:
        verge(m,x,z,1.14)
    for i in range(39):
        x,z = m.rng.uniform(-11,11),m.rng.uniform(-7,9)
        m.drum(x,z,m.rng.uniform(.31,1.14),.14,m.rng.uniform(.18,.31),
               m.rng.choice(["ab845e","695039","b98141","8e5738"]),"earth",5,angle=i)
    for i in range(71):
        a = i*2*pi/71
        if sin(a)>.91:
            continue
        x,z = 13.8*cos(a),11.8*sin(a)
        h = 3.7-1.48*sin(a)+m.rng.uniform(-.56,.66)
        m.stack([(0,ellipse(x,z,.68,.68,6),None),(h,ellipse(x,z,.55,.55,6),m.rng.choice([OAK,"70472e",ASH])),
                 (h+1.25,ellipse(x,z,.05,.05,6),"e2b578")],"wood")
        if i%4==0 and sin(a)<.75:
            m.rail(x,z,13.8*cos(a+.35),11.8*sin(a+.35),.44,1.4,1.8,SHADE)
    for sign in [-1,1]:
        x = sign*5
        m.drum(x,11,1,0,6.4,OAK,"wood")
        for y in [2,5.2,6]:
            m.drum(x,11,1.07,y,y+.3,ASH,"cloth")
    m.rail(-6,11,6,11,1.1,5.5,6.3,SHADE)
    for sign in [-1,1]:
        m.rail(sign*5,11,sign*6.7,10,.46,6.17,6.62,ASH)
        m.drum(sign*5,11,.71,6.39,7.81,"d7ac69","wood",6,.06)
    m.face([(-1.4,7.4,11.71),(-1.4,5.62,11.71),(0,4.42,11.71),(1.4,5.62,11.71),(1.4,7.4,11.71)],
           "9d1512","cloth")
    m.face([(0,7,11.75),(-.65,6.23,11.75),(0,5.3,11.75),(.65,6.23,11.75)],BRASS,"cloth",finish=3)
    for x,z,r,h in [(-5,-3,5,9.1),(5.8,-4,4,6.9),(-8,4.2,3,5.2)]:
        m.stack([(.1,ellipse(x,z,r,r,12),None),(2,ellipse(x,z,r*.94,r*.94,12),"791b19"),
                 (2.42,ellipse(x,z,r*.86,r*.86,12),BRASS),(h,ellipse(x,z,.36,.36,12),"cb5a26")],"cloth")
        for j in range(6):
            dx,dz = cos(pi*j/3),sin(pi*j/3)
            if j not in (1,2):
                m.face([(x+dx*r+.1*dz,.2,z+dz*r-.1*dx),(x,h+.4,z),(x+dx*r-.1*dz,.2,z+dz*r+.1*dx)],ASH,"wood")
        m.face([(x-r*.38,.18,z+r),(x,h*.52,z+r*.67),(x+r*.38,.18,z+r)],INK,"cloth")
        m.drum(x,z,.135,h-.35,h+3.6,ASH,"wood",6)
        for i in range(5):
            x1 = x+i*.78
            l,rr = z+sin(i*1.2)*.43,z+sin((i+1)*1.2)*.43
            for floor,ceil,color in [(1.45,1.72,BRASS),(1.72,3.45,"ba1b19")]:
                m.face([(x1,h+floor,l),(x1,h+ceil,l),(x1+.78,h+ceil,rr),(x1+.78,h+floor,rr)],color,"cloth")
    for x,z in ellipse(.5,2,2.6,2.6,12):
        m.drum(x,z,.81,.1,m.rng.uniform(.7,1.1),"867567",n=5,end=.68)
    for i in range(6):
        a = pi*i/3
        m.rail(.5+cos(a)*2,2+sin(a)*2,.5,2,.55,.21,.9,SHADE)
    for x,z,r,h,c in [(0,2,1.45,5.3,"ff6513"),(1.6,2,.91,4.14,"ffa618"),(.32,3,1.02,3.4,"ffe34d")]:
        m.stack([(.7,ellipse(x,z,r,r,7),None),(1.7,ellipse(x+.22,z,r*.91,r*.91,7),c),
                 (h,ellipse(x-.32,z,.05,.05,7),c)],"cloth",1.55)
    for x,z in [(8,2),(6.4,3),(8,4.6)]:
        m.drum(x,z,1,.1,2.4,ASH,"wood")
        for y in [.43,1.96]:
            m.drum(x,z,1.05,y,y+.2,IRON,finish=2)
    m.write()


def lighthouse():
    m = Scene(178)
    # Seawall and breakwater. Keep the footprint of the original island.
    m.stack([(-4,ellipse(0,0,14,11.8,24),None),(.87,ellipse(0,0,13.7,11.6,24),"96816d"),
             (1.3,ellipse(0,0,13.4,11.3,24),LIME)])
    for i,(x,z) in enumerate(ellipse(0,0,13.82,11.8,38)):
        if z>9 and abs(x)<4:
            continue
        r = m.rng.uniform(.94,1.95)
        m.drum(x,z,r,-.94,m.rng.uniform(.64,2.05),m.rng.choice(["625750","847567","b79a7a"]),n=6,end=r*.72,angle=i*.9)
    m.box(0,-1.4,16,15,1.3,2.1,SAND)
    m.box(0,-1.4,15,14,2.1,2.62,MARBLE)
    for i in range(9):
        m.box(0,10.63-.56*i,5.1,.59,-.4,1.39+i*.28,LIME)
    for side in [-1,1]:
        for i in range(7):
            m.box(side*2.94,10.16-.65*i,.72,.69,1,1.96+i*.39,SAND)
    m.box(0,-1.4,13,13,2.6,15.92,"efd3a7",taper=.74)
    # Four facades with sloping doorposts, staggered windows and projecting lintels.
    for j in range(4):
        a = j*pi/2
        def block(x,z,w,d,y,h,color,**kw):
            m.box(x*cos(a)-z*sin(a),-1.4+z*cos(a)+x*sin(a),w,d,y,h,color,angle=a,**kw)
        for side in [-1,1]:
            for i in range(3):
                y = 4.17+3.63*i
                z = 6.5-(y-2.6)*.126
                x = 2.92*side
                block(x,z,.99,.46,y,y+2.07,"34415a")
                block(x,z+.22,.45,.08,y+.28,y+1.86,"d49752",lamp=.32)
                block(x,z+.07,1.3,.68,y-.21,y+.12,MARBLE)
                block(x,z-.15,1.32,.65,y+2.07,y+2.32,SAND)
        block(0,6.28,2.75,.59,3.51,7.37,SHADE)
        for s in [-1,1]:
            block(s*1.49,6.42,.53,.94,3.39,7.44,MARBLE)
        block(0,6.41,3.88,1.14,7.4,7.97,MARBLE)
        block(0,6.41,3.17,1.11,7.96,8.39,BRASS,finish=3)
        block(0,5.61,.82,.62,9.68,13.54,"257f83")
        for i in range(-4,5):
            block(i*1.16,5.05,.58,.87,15.41,16.03,LIME)
    for y,h,w,c in [(15.86,16.27,11.7,SAND),(16.25,16.92,12.25,MARBLE),(16.91,17.14,11.8,JADE)]:
        m.box(0,-1.4,w,w,y,h,c)
    for x in [-5,5]:
        for z in [-6.4,3.6]:
            m.drum(x,z,.72,17.1,17.96,MARBLE,n=6)
            m.drum(x,z,.52,17.9,19.6,BRASS,n=6,end=.07,finish=3)
    m.drum(0,-1.4,4.58,17.1,24.61,"ffe6c5","stone",8,3.85,pi/8)
    for i in range(8):
        a = i*pi/4
        x,z = 4*cos(a),-1.4+4*sin(a)
        m.box(x,z,1.2,1,18.82,23.04,"214c57","cloth",a)
        m.box(x,z,.61,1.52,18.4,18.99,BRASS,"stone",a,finish=3)
    m.drum(0,-1.4,4.32,24.36,24.93,SAND,n=16)
    m.drum(0,-1.4,4.73,24.91,25.58,MARBLE,n=16)
    m.drum(0,-1.4,4.2,25.57,25.91,JADE,n=16,finish=4)
    for x,z in ellipse(0,-1.4,3.32,3.32,10):
        for y,h,r,c in [(25.8,26.41,.48,BRASS),(26.39,30.08,.3,MARBLE),(30,30.55,.51,LIME)]:
            m.drum(x,z,r,y,h,c,n=7)
    m.drum(0,-1.4,1.48,25.86,27.04,"b97630",end=2.49,finish=3)
    for i,(x,z) in enumerate(ellipse(0,-1.4,1,1,6)):
        m.drum(x,z,1.06,27,29.18+m.rng.random()*1.07,"ff9a1f",n=7,end=.22,lamp=2.56)
    m.drum(0,-1.4,4.28,30.45,31.02,BRASS,n=24,finish=3)
    m.stack([(31,ellipse(0,-1.4,4,4,24),None),(32.41,ellipse(0,-1.4,3.28,3.28,24),JADE),
             (33.45,ellipse(0,-1.4,1.78,1.78,24),"43a29a"),(33.8,ellipse(0,-1.4,.5,.5,24),JADE)],"tile",finish=4)
    for i in range(12):
        a = i*pi/6
        def rib(r,y,t):
            return r*cos(a+t),y,r*sin(a+t)-1.4
        rings = [(4.08,31),(3.36,32.41),(1.83,33.48),(.54,33.81)]
        for (r,y),(q,h) in zip(rings,rings[1:]):
            m.face([rib(r,y,-.03),rib(q,h,-.03),rib(q,h,.03),rib(r,y,.03)],BRASS,"wood",finish=3)
    m.drum(0,-1.4,.86,33.76,34.81,BRASS,end=.09,finish=3)
    m.write()


def canal():
    m = Scene(134)
    # The three chambers share two upstream-facing mitres, with a spill lip at each gate.
    for left,right,h in [(-24,-10,1.42),(-10,10,1.04),(10,24,.67)]:
        for band in range(-3,4):
            color = ["2d8997","277582","225762","203d49"][abs(band)]
            m.box((left+right)/2,band*1.9,right-left,1.9,-1,h-.008*abs(band),color,"cloth")
        for _ in range(26):
            x = m.rng.uniform(left+1,right-1)
            z = m.rng.uniform(-5.65,5.65)
            m.box(x,z,m.rng.uniform(.62,2.18),.14,h,h+.034,m.rng.choice(["629ea0","86c2bd","41949a"]),"cloth")
    for side in [-1,1]:
        # Vegetated earth slopes into the foot of each stone revetment.
        for i in range(11):
            x = (i-5)*3.95
            z = side*m.rng.uniform(9.24,10.71)
            r = m.rng.uniform(2.23,3.33)
            m.drum(x,z,r,-1.61,m.rng.uniform(.9,2.34),"877961","earth",7,r*.76,i)
            if side>0 or abs(x)>6:
                verge(m,x,z+side*1.81,m.rng.uniform(.93,2.37))
        # Double stone walks with coping, bollards and gate drums.
        for i in range(12):
            x = i*3.8-20.9
            m.box(x,side*8.64,3.78,4.32,-2.53,3.06,m.rng.choice(["88765e","ab8f71","a49982"]))
            m.box(x,side*8.6,3.76,4.62,3.05,3.51,"e9d4ad")
            if i%2:
                m.drum(x,side*7.14,.43,3.49,4.22,IRON,n=6,finish=2)
                m.drum(x,side*7.14,.57,4.18,4.44,BRASS,n=6,finish=3)
            if i%3:
                m.box(x,side*10.32,3.79,.65,3.44,4.26,LIME)
            else:
                m.box(x,side*10.32,1.32,1.32,3.37,4.83,SAND)
        for gate in [-10,10]:
            q = gate-1.6
            z = side*6.48
            m.rail(q,0,gate+1.58,z,.71,.55,3.84,"623e28")
            for i in range(10):
                t = (i+.5)/10
                m.rail(q+.46+3.18*(t-.045),z*(t-.045),q+.46+3.18*(t+.045),z*(t+.045),.25,.8,3.78,
                       m.rng.choice([OAK,ASH,"aa7444"]))
            for y in [1.64,3.52]:
                m.rail(q,0,gate+1.58,z,1.31,y,y+.37,IRON,finish=2)
            m.rail(q,0,gate+1.58,z,.81,3.86,4.07,ASH)
            m.drum(gate+1.58,z,.75,.6,4.4,IRON,finish=2)
            m.drum(gate+1.58,z,.79,4.32,4.69,BRASS,finish=3)
            m.box(gate+1.58,side*8.58,4.4,4.43,-1,4,SAND)
            m.box(gate+1.58,side*8.58,4.63,4.58,4,4.48,MARBLE)
            m.drum(gate+1.58,side*8.58,1.34,4.48,5.14,IRON,finish=2)
            m.drum(gate+1.58,side*8.58,.72,5.14,5.66,BRASS,finish=3)
            m.rail(gate+1.58,z,gate-1.33,side*9.75,.62,4.74,5.13,ASH)
    for s in [-1,1]:
        for i in range(5):
            x, z = s*m.rng.uniform(11,20),m.rng.uniform(11.5,13)
            m.drum(x,z,1.01,-.74,m.rng.uniform(.89,2.51),"a29678",n=5,end=.72,angle=i)
    # Lock keeper's house, hipped tile roof and balcony.
    m.box(-1,-10.4,10,6.43,-2,3.93,"88735a")
    m.box(-1,-10.4,8.7,5.34,3.92,7.7,LIME)
    for x in [-4.25,-2.13,.02,2.11]:
        m.box(x,-7.68,1.2,.31,4.89,6.74,"293f42")
        m.box(x,-7.51,.15,.07,4.89,6.71,SAND)
    m.stack([(7.5,rect(-1,-10.4,10,6.71),None),(9.83,rect(-1,-10.4,7,.45),JADE)],"tile")
    m.box(-1,-10.4,7.8,.48,9.82,10.11,BRASS,finish=3)
    for x in [-3,3]:
        m.box(x,8.9,1.52,1.52,3.4,5,SAND)
        m.drum(x,8.9,.34,5,7.1,IRON,finish=2)
        m.drum(x,8.9,.55,7.08,7.89,"ffd675",lamp=.84)
        m.drum(x,8.9,.75,7.82,8.59,JADE,end=.14,finish=4)
    m.write()


def terracotta():
    m = Scene(182)
    # Cut away the front of a rammed-earth mound. Keep open sightlines to the files.
    m.stack([(-4,ellipse(0,0,20.6,20.6,24),None),(.32,ellipse(0,0,20.3,19.8,24),"886037"),
             (.73,ellipse(0,0,19.7,19.4,24),"b88b51")],"earth")
    for i, (x,z) in enumerate(ellipse(0,0,19.35,19,49)):
        if abs(x)<4 and z>0:
            continue
        r = m.rng.uniform(.88,1.67)
        m.drum(x,z,r,-1.25,m.rng.uniform(.41,1.3),
               m.rng.choice(["ad7649","826046","b9955c","807842"]),"earth",6,.86*r,i)
        if m.rng.random()<.27:
            verge(m,x,z,r*1.2)
    m.box(0,-12.81,25.9,9.45,.18,4.3,"a56c46","earth",taper=.88)
    m.box(0,-13.37,21,8.08,4.16,5.81,"728243","earth",taper=.84)
    m.box(0,-13.37,14.66,6.63,5.6,7.29,"798247","earth",taper=.74)
    for i in range(6):
        m.box(0,-10.64-i*.74,4.5,.76,5.02,5.72+.32*i,"ad8252")
    m.box(0,-10.34,26,2.55,.68,4.67,"905837","stone")
    m.box(0,-10.34,26.48,2.96,4.66,5.02,LIME)
    for i in range(8):
        m.box(0,-6.35-i*.42,4.93,.45,.72,1.18+i*.54,"c4a07b")

    def que(x,z):
        m.box(x,z,6.2,6.2,.22,1.47,SLATE)
        m.box(x,z,5.86,5.86,1.46,7.74,"be814e","stone",taper=.76)
        m.box(x,z,5.49,5.49,7.27,7.8,LIME)
        m.box(x,z,4.84,4.84,7.79,9.28,"a63119","wood")
        for side in [-1,1]:
            for t in [-1.7,0,1.7]:
                m.box(x+t,z+side*2.37,.52,.43,7.76,9.74,ASH,"wood")
                m.box(x+side*2.37,z+t,.43,.52,7.76,9.74,ASH,"wood")
            m.box(x,z+side*2.29,6.12,.48,8.82,9.28,BRASS,"wood")
            m.box(x+side*2.29,z,.48,6.12,8.82,9.28,BRASS,"wood")
        for y,w in [(9.33,8.74),(11.48,6.91)]:
            m.box(x,z,w*.88,w*.88,y-.15,y+.29,SHADE,"wood")
            m.stack([(y,rect(x,z,w,w),None),(y+.51,rect(x,z,w*.73,w*.73),"55625e"),
                     (y+1.52,rect(x,z,w*.53,.44),"384149")],"tile")
            m.box(x,z,w*.72,.41,y+1.42,y+1.78,"9c784a","wood")
            for side in [-1,1]:
                m.box(x+side*w*.34,z,.44,.46,y+1.76,y+2.12,BRASS,finish=3)
                for k in [-1,1]:
                    m.face([(x+side*w*.51,y+.61,z+k*w*.51),
                            (x+side*w*.28,y+.33,z+k*w*.4),(x+side*w*.43,y-.05,z+k*w*.43)],"475b58","tile")
        m.box(x,z,3.97,3.97,10.2,11.5,RED,"wood")
    for sign in [-1,1]:
        que(sign*12,-10.87)
        for i in range(5):
            x = sign*(16.24+.48*sin(i))
            z = 8-i*3
            m.drum(x,z,1.41,.4,m.rng.uniform(1.81,3.41),m.rng.choice(["687b3c","706e31","879247"]),n=7,end=.5,angle=i)

    for i in range(19):
        x,z = m.rng.uniform(-17,17),m.rng.uniform(11,19)
        if math.hypot(x,z)<18 and abs(x)>4:
            verge(m,x,z,1.58)
    for j in range(13):
        z = 13.83-j*1.65
        m.box(0,z,2.88,1.56,.7,.79,"bd8f68")
        for s in [-1,1]:
            m.box(s*1.39,z,.23,1.56,.71,.96,SAND)
    for i in range(4):
        m.box(0,14.27+i*.96,4.7+i*.81,1,.63,.91-i*.04,"b59976")
    for sign in [-1,1]:
        for j in range(4):
            m.box(sign*(5.6+j*2.04),-9.17,1.9,.43,4.95,5.63,"b07c52")
        m.box(sign*4,13.49,1.73,1.73,.63,1.41,"705437")
        m.box(sign*4,13.49,1.36,1.36,1.38,3.72,"9e7244","stone",taper=.74)
        m.box(sign*4,13.49,1.59,1.59,3.69,4.24,"b58b57")
        m.box(sign*4,13.49,1.93,1.93,4.22,5.22,SLATE,"tile",taper=.29)
    # A lighter band at each cut lip distinguishes packed fill from the floor.
    for sign in [-1,1]:
        for i in range(4):
            x = (2.08+i*4.12)*sign
            m.box(x,1.45,1.32,20.82,.42,3.22,"975f3e","earth",taper=.82)
            m.box(x,1.45,1.17,17.16,3.21,3.45,"d49e61","earth")
        for i in range(3):
            x = sign*(4.14+i*4.12)
            m.box(x,1.46,3.36,19.48,.74,.92,"63412f","earth")
            for row in range(6):
                z = 9-row*3.09
                armor = m.rng.choice(["915a3b","ad7350","93614c","ae8767"])
                m.box(x,z,1.61,1.13,.91,2.26,armor,"earth",taper=.87)
                m.box(x,z,1.49,1.09,2.2,3.69,armor,"stone",taper=1.25)
                m.box(x,z,1.69,1.26,2.37,2.66,"56362a","wood")
                m.drum(x,z,.67,3.67,4.85,tint(armor,1.28),"earth",7,.6)
                m.drum(x,z,.71,4.62,5.07,"4a3830","earth",7,.58)
                m.drum(x,z-.17,.34,5.06,5.49,SHADE,"cloth",5,.24)
                m.rail(x-.92,z+.25,x-.31,z+.96,.46,2.88,3.43,armor)
                m.rail(x+.92,z+.25,x+.41,z+.96,.46,2.88,3.43,armor)
                if row%2==0:
                    m.drum(x+.82,z+.84,.102,.94,6.44,SHADE,"wood",5)
                    m.drum(x+.82,z+.84,.214,6.44,7.34,"9e905c","rock",5,.03,finish=2)
    m.write()


def causeway():
    m = Scene(256)
    # A tidal staircase, not a rectangular extrusion. Unequal boundaries and
    # cap bevels let individual shafts read even when neighbouring tops align.
    for j in range(-6,7):
        for i in range(-8,9):
            x,z = (i+j%2*.5)*2.53,j*2.191
            edge = math.hypot((x+.73*z)/13.74,z/12.81)
            if edge>1.05+m.rng.uniform(-.16,.146) or abs(x)>17:
                continue
            ridge = 7.81*math.exp(-((x-5.5)**2+(z+5.61)**2)*.0097)
            h = (1+(1-min(edge,1))*3.66+ridge+1.39*sin(x*.35+z*.46)+m.rng.uniform(-.87,.87))
            h = max(.41,h)
            if edge>1 and m.rng.random()<.43:
                h *= .41
            r = m.rng.uniform(1.445,1.462)
            angle = pi/6+m.rng.uniform(-.03,.03)
            def ring(f):
                return ellipse(x,z,r*f,r*f,6,angle)
            column = m.rng.choice(["5f5f65","655e5d","6b6765","505459","655f59","636267"])
            cap = m.rng.choice(["b39d85","847a6d","a29b8c","867b71","857d72"])
            if z>5:
                cap = m.rng.choice(["556260","535959","5c6869","74706d"])
            if h>6 and m.rng.random()<.16:
                cap = "868055"
            base = [(-3,ring(1),None)]
            if h>5:
                base += [(h*.29,ring(1),tint(column,.67)), (h*.33,ring(.97),tint(column,.78))]
            m.stack(base+[(h-.19,ring(1),column),(h,ring(.895),cap)],"rock")
            if edge>.88 and h<4:
                m.drum(x+.82,z+.8,.95,-1.8,h*.41,"515257",n=6,end=.81,angle=angle)
    m.write()


def distant_meshes():
    # Cluster reduction collapses the open lock, the trench ranks and the spires.
    # Author their distant profiles separately, using the same local coordinates.
    m = Scene(18)
    m.stack([(-1,ellipse(0,0,14,12,14),None),(.2,ellipse(0,0,14,12,14),"96704a")],"earth")
    p = ellipse(0,0,13.5,11.5,14)
    for (x,z),(a,b) in zip(p,p[1:]+p[:1]):
        if z+b<21:
            m.rail(x,z,a,b,1.28,.18,4.1-(z+b)*.08,ASH)
    for x,z,r,h in [(-5,-3,5,9.1),(5.8,-4,4,6.9),(-8,4.2,3,5.2)]:
        m.drum(x,z,r,.2,2.12,"ac3517","cloth",7)
        m.drum(x,z,r,2.12,h,"cd5224","cloth",7,.46)
        m.face([(x-r*.38,.22,z+r),(x,h*.52,z+r*.67),(x+r*.38,.22,z+r)],INK,"cloth")
        m.box(x,z,.36,.36,h-.3,h+3.6,ASH)
        m.box(x+1.92,z,3.96,.43,h+1.4,h+3.5,RED)
    for x in [-5,5]:
        m.box(x,11,1.8,1.8,.2,6.48,OAK)
    m.box(0,11,12,1.4,5.47,6.5,RED)
    m.drum(.5,2,2.17,.2,4.87,"ff9b23",n=6,end=.12)
    yield "outpost",m

    m = Scene(134)
    m.box(0,0,48,13.4,-1,1,"328e9d")
    for sign in [-1,1]:
        m.box(0,sign*8.69,45,4.42,-2,3.45,LIME)
        m.box(0,sign*11,45,2.3,-1,1.8,"767c36")
        for q in [-10,10]:
            m.rail(q-1.6,0,q+1.58,sign*6.5,1.24,.78,4.2,OAK)
            m.box(q+1.58,sign*8.6,4.62,4.62,3.42,4.5,MARBLE)
            m.drum(q+1.58,sign*8.6,1.45,4.5,5.74,IRON,n=6)
        for x in [-19,-4,2,20]:
            m.box(x,sign*7.3,1.17,1.17,3.4,4.63,SHADE)
    m.box(-1,-10.4,9,6.2,.1,7.6,SAND)
    m.stack([(7.5,rect(-1,-10.4,10,6.71),None),(9.83,rect(-1,-10.4,7,.45),JADE)])
    yield "canal",m

    m = Scene(178)
    m.stack([(-4,ellipse(0,0,14.6,12,16),None),(1.3,ellipse(0,0,13.4,11.3,16),LIME)])
    m.box(0,-1.4,16,15,1.2,2.6,MARBLE)
    m.box(0,-1.4,13,13,2.6,15.92,LIME,taper=.74)
    for i in range(4):
        m.box(0,10.29-i*1.18,5.32,1.23,1.22,1.86+i*.61,LIME)
    m.box(0,4.76,2.74,1,3.1,7.55,SHADE)
    for x in [-2.9,2.9]:
        for i in range(3):
            m.box(x,4.93-i*.45,1.41,1.02,4.2+i*3.78,6.36+i*3.78,IRON)
    m.box(0,-1.4,12.2,12.2,15.82,17,MARBLE)
    for x in [-5,5]:
        for z in [-6.4,3.6]:
            m.drum(x,z,.9,17,19.6,BRASS,n=4,end=.1)
    m.drum(0,-1.4,4.58,17,24.67,MARBLE,n=8,end=3.71,angle=pi/8)
    m.drum(0,-1.4,4.67,24.66,25.87,LIME,n=12)
    for x,z in ellipse(0,-1.4,3.46,3.46,6):
        m.drum(x,z,.51,25.81,30.56,MARBLE,n=4)
    m.drum(0,-1.4,2.38,25.84,30.48,"ffb533",n=8)
    m.drum(0,-1.4,4.3,30.42,31.13,BRASS,n=12)
    m.drum(0,-1.4,4.2,31.1,33.5,JADE,n=12,end=1.45)
    m.drum(0,-1.4,.9,33.43,34.8,BRASS,n=6,end=.08)
    yield "great_lighthouse",m

    m = Scene(182)
    m.stack([(-4,ellipse(0,0,20.8,20.8,16),None),(.73,ellipse(0,0,20.2,20.1,16),"be8856")])
    m.box(0,-12.81,26,9.45,.6,4.3,"ad754e",taper=.88)
    m.box(0,-13.37,19,8.06,4,7.22,"8d9250",taper=.69)
    for sign in [-1,1]:
        x = sign*12
        m.box(x,-10.87,6,6,.64,8,SAND,taper=.74)
        m.box(x,-10.87,5.3,5.3,7.9,11.62,RED)
        for y,w in [(9.33,8.74),(11.48,6.91)]:
            m.box(x,-10.87,w,w,y,y+1.87,SLATE,taper=.44)
        for i in range(4):
            m.box(sign*(2.08+4.12*i),1.45,1.33,20,.72,3.22,"d39459")
        for i in range(3):
            x = sign*(4.14+i*4.12)
            m.box(x,1.46,3.03,18.51,.72,3.61,"6c4737")
            for j in range(6):
                m.box(x,9-j*3.09,1.81,1.78,3.6,5.42,"bb815a",taper=.6)
    yield "terracotta_army",m

    m = Scene(256)
    for j in range(-3,4):
        for i in range(-5,6):
            x,z = (i+j%2*.5)*4.04,j*3.5
            if math.hypot((x+.73*z)/13.8,z/13.11)>1.13 or abs(x)>16:
                continue
            h = max(.58,4.1-.39*z+4.56*math.exp(-((x-6)**2+(z+5)**2)/96)+m.rng.uniform(-1.44,1.31))
            ring = ellipse(x,z,2.3,2.3,6,pi/6)
            # Flat lichen or wet stone top.
            color = m.rng.choice(["b39d85","847a6d","a29b8c","867b71"]) if z<6 else "566864"
            m.stack([(-3,ring,None),(h,ring,"606064")],cap_color=color)
    yield "giants_causeway",m


def refresh_relief():
    # Repack only the five named primitives; preserve unrelated byte ranges verbatim.
    path = FOLDER.parent/"relief-miniatures.glb"
    contents = path.read_bytes()
    end = 20+struct.unpack_from("<I",contents,12)[0]
    doc = json.loads(contents[20:end])
    nodes = {n["name"]:n for n in doc["nodes"]}
    updates = {}
    for name,m in distant_meshes():
        node = nodes[name]
        primitive = doc["meshes"][node["mesh"]]["primitives"][0]
        attrs = primitive["attributes"]
        # Flat shading needs no per-face normal splits in the distant mesh.
        seen = {}
        indices = [seen.setdefault((m.v[i][0],m.v[i][3]),len(seen)) for i in m.faces]
        points,colors = zip(*seen)
        for index,fmt,values in [(attrs["POSITION"],"<3f",points),(attrs["COLOR_0"],"<4B",colors),
                                 (primitive["indices"],"<H",[(i,) for i in indices])]:
            accessor = doc["accessors"][index]
            accessor["count"] = len(values)
            encode = struct.Struct(fmt).pack
            payload = b"".join(encode(*v) for v in values)
            updates[accessor["bufferView"]] = payload
            if index == attrs["POSITION"]:
                actual = list(struct.iter_unpack(fmt,payload))
                accessor.update(min=list(map(min,zip(*actual))),max=list(map(max,zip(*actual))))
        detailed = next(FOLDER.glob(f"{m.num:03}-*.glb")).read_bytes()
        header = json.loads(detailed[20:20+struct.unpack_from("<I",detailed,12)[0]])
        box = header["accessors"][0]
        node["extras"]["span"] = [struct.unpack("<f",struct.pack("<f",b-a))[0] for a,b in zip(box["min"],box["max"])]
        assert len(m.faces)//3 <= (440 if m.num in (18,134) else 830)
        print(name,"distant",len(m.faces)//3)
    blob = bytearray()
    for i,v in enumerate(doc["bufferViews"]):
        offset = end+8+v["byteOffset"]
        payload = updates.get(i, contents[offset:offset+v["byteLength"]])
        blob.extend(bytes(-len(blob)%4))
        v.update(byteOffset=len(blob),byteLength=len(payload))
        blob.extend(payload)
    blob.extend(bytes(-len(blob)%4))
    doc["buffers"][0]["byteLength"] = len(blob)
    header = json.dumps(doc,separators=(",",":")).encode()
    header += b" "*(-len(header)%4)
    path.write_bytes(struct.pack("<4sIII4s",b"glTF",2,28+len(header)+len(blob),len(header),b"JSON")+
                     header+struct.pack("<I4s",len(blob),b"BIN\0")+blob)


if __name__ == "__main__":
    outpost()
    canal()
    lighthouse()
    terracotta()
    causeway()
    refresh_relief()
