"""Sculpt the Work R2 MPFB characters after R3 tailoring.

Input directories contain gallery/ and field/ GLBs. Run with NumPy and
Pillow, plus the unmodified MPFB 2.0.18 data and packed turnaround images.
This pass writes bind-space attributes, never skin weights or animation keys.
"""
from __future__ import annotations

import argparse
import gzip
import io
import json
from pathlib import Path
import sys
from typing import NamedTuple

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE.parent / 'figures-r3'))
from faces import Model, components, keep_winding, normals, mix, swatch, gauss, ramp


# The first five numbers register the eyes, nose base and lip seam on each
# frontal turnaround panel, in pixels relative to (165, 15). They also align
# the painted age cues with the moving skin instead of a rigid face overlay.
# Face shape S square, L rectangular, O oval, D diamond, T triangular,
# I inverted triangle and R round. The remaining values are art controls
# in tenths. Unlike character height these are independent of the body rig.
PORTRAITS = """
builder          109 141 81 102 115 bc815c 523726 38 S   7 -3  2  5  7  6  5 -2 -2 -1  4  6  3 -3  0 trim
settler          106 138 72  94 106 c38a61 784a2b 34 D  -2  5  7 -4 -2  1  5  4  2 -2  7  5 -1  2  0 full
militaryengineer 106 141 90 111 124 a66d49 463125 55 T   6  1  2  8  3  8  4 -3 -4 -3  3  2  4  5 -3 full
archaeologist    108 141 83 103 117 d29c77 493328 31 O  -4  6 -2 -3 -3 -3  4  3  5  4 -1 -6  1 -1  2 smooth
naturalist       120 151 97 117 130 c08a64 674934 51 R   6 -3  6  5 -4  2  0  3 -4 -5 -3 -2  5  4  8 trim
missionary       101 128 71  91 104 bf8d70 655346 61 L  -3  7 -4  2  2 -4  6 -1 -3 -5 -6 -5  0 -6  0 point
apostle          101 131 68  86 100 b98356 d4cabc 76 T   4  0 -5  7  3  6  9 -4 -3 -2  6  2  5 -6 -4 sage
inquisitor        96 124 83 103 116 9f6848 2e211c 47 D  -5  8 -8 -4  8 -2  9 -2 -7  4  9  1 -3 -6 -7 point
guru             117 148 102 126 141 915334 e2d8c6 85 L -4  4 -6 -2  4  5  6  1 -6 -5  4  6  0 -5 -5 saint
envoy             99 132 71  92 105 bd865f 352921 36 I   2  4 -3 -6  5  1  3  3  4  5  6  6  3 -1  2 fork
surgeon          111 143 81 101 115 b07a59 4b3c31 48 R   8 -4  6  4 -4  5  4 -2 -2 -4  0  5  3  2  0 full
fieldmedic        99 132 70  90 102 cb9674 3e3026 26 I  -3  0  3 -3  3 -2 -2  0  5  4  5  0  3  4  1 shadow
rockband         100 129 70  90 103 c5906e 69391d 35 L  -5  8 -6  3  6 -5  4 -3 -1  1  6  8  2 -4 -1 chevron
journalist       107 139 74  93 106 e2b292 613e26 29 I  -5  1  0 -7  2 -4 -2  2  3  4  0 -6  6  2  5 lip
great_person      90 117 80  97 112 bf8e68 c6beb1 79 R   6 -3  5  4 -5  6  2  5 -5 -6 -3  1 -1 -3 -2 sage
visitor_general  107 135 111 131 142 ad744c 493225 45 S   9 -2 -3  8  8  7  1 -3 -5  2  9  7  3 -4 -5 trim
visitor_writer   101 130 87 106 118 c08963 282021 51 D  -6  5 -6 -6  7 -4  2  5 -7  7  6  3  1 -6 -3 scholar
visitor_artist   105 135 81 100 111 d7a37a 914e29 37 R   5 -7  8 -1 -3  1 -6  1 -1 -2 -2 -6  5 -3  8 lip
visitor_musician 103 133 101 120 134 bb8056 473022 42 S   2 -4  5  3  2  6  6  3 -1 -3 -4  7  1  4  3 fork
visitor_engineer 106 136 91 111 123 a56741 36271e 46 T   5  1 -1  8  2  7  8 -2 -3  1  4  6 -2 -2 -3 full
visitor_merchant 112 142 81 100 113 9c603e 2c201d 53 R   9 -5  9  5 -4  8 -1  5 -3 -4 -5  4  7  2  4 full
visitor_scientist 100 130 81 100 111 b57951 33271e 46 O -4  7 -5 -1  2  4  7 -2  3 -6 -5  4 -1 -2  1 full
visitor_scientist_renaissance 98 129 80 102 115 c18c67 815235 49 D  2  1 -3 -4  6 -3  6  1 -3  2  4  1 -3  3  0 point
visitor_scientist_modern 106 136 85 107 120 c49376 716052 65 L -8  8 -8 -4  5 -5  9  0 -2 -7 -3 -8 -5 -9 -3 smooth
scout            108 141 79 101 114 b47850 39271d 33 D  -2  2 -5 -2  6 -1  4 -2 -2  5  8  4  1  3 -5 trim
warrior           89 120 121 141 154 a36845 503421 43 S  8 -1 -2  9  8  6  5 -2 -5  2  9  8  4 -6 -6 trim
archer            97 129 76  97 110 aa7350 402a1c 38 D  -4  4 -6 -1  7 -5  8  2 -5  6  7  5 -5 -4 -4 point
spearman         85 116 122 141 153 b37952 3a261a 36 O   1  5 -2  0 -4  1  3  3  4  2  3 -3  2  2 -2 full
swordsman          98 130 80 102 116 9e694a 584634 48 T  7  2  2  8  5  6  4 -4 -4 -6  5  2  5  2 -6 full
crossbow           95 130 83 104 118 b27c52 543c27 40 R  4 -5  5  2  1  4  0  1  1 -2  4  2  3  1  2 trim
musket            102 132 78  99 113 b98059 453024 43 I  3  3 -3 -6  6 -4  8 -2 -1  0  5  5  6 -4  2 fork
rifleman          100 130 82 100 112 b88761 382a24 30 S  4 -4  1  4  2 -2 -1  0  4  4  3  3  2  2 -1 trim
slinger           101 133 79  99 112 b3784f 543525 28 O -4  0  2 -5 -2  2 -1  6  5  0  0  4  4  6  1 full
pikeman            92 126 153 174 188 ab7755 675447 53 L  6  3 -2  4  3  5  8  0 -4 -4 -1  1  3 -2 -5 trim
manatarms          98 130 87 106 120 a26b48 33251c 41 T  5 -1 -4  7  8  4  3 -5 -4  4  6  4  1  2 -7 full
infantry         101 136 81 102 115 cc9b77 3e3023 26 L -5  7 -7  7  8 -4  5  3 -2  0  1 -5  6 -9 -2 shadow
skirmisher        99 133 121 143 157 99613d 3f2c21 43 T  8 -2  3  8  2  8  0  4 -5  2  8  8  3  2 -6 full
ranger           101 132 79 100 113 b57b51 724632 44 I   6 -2  5 -3  4  3  7  5 -3 -2  3  6  7 -3  3 trim
specops           91 123 81 102 115 9b633e 33261e 35 S   7  0 -4  8  4 -1  3 -3 -1  4  9  7 -1  1 -6 full
pikeandshot        97 130 193 212 225 a86f47 422a1f 44 D -1  5 -5  2  7  1  7  2 -4  1  4  2 -3 -2 -3 goatee
warriormonk       97 128 69  88 102 bf8150 34221a 34 I   0 -2 -7 -3  5  3 -3  6 -7  8  8  0 -4 -5 -4 smooth
qin_crossbow     110 142 101 120 134 b2764e 2a1913 42 L  3  4 -5  3  5 -1  1  5 -8  7  9  5  3 -5 -3 scholar
wuju_guard       107 139 94 113 125 b97c54 301d16 37 S   7 -4  1  8  4  1 -4  3 -4  5  6  5  4 -4 -3 fine
hatamoto_samurai  94 124 197 214 230 af7655 28201b 40 D  1  2 -4  2  3 -3  3  3 -3  7  8  0 -3  2 -3 smooth
roman_legion      90 120 84 104 118 b97b50 47311e 34 L   2  5 -4  6  5  1  8 -5 -4 -3  6  5 -2 -6 -4 shadow
praetorian_guard 107 138 114 135 146 a77150 443226 51 S  8  0 -2  8  5  7  8  1 -4  0  6  4  0 -3 -4 trim
persian_immortal 105 134 122 143 156 995e3f 30211a 47 R  7 -2  5  5 -3  5  1  2  3 -5 -5  7  4  8  0 full
janissary         99 129 114 134 148 a86a46 3b241b 41 T  5  4 -1  7  4  5  9 -1 -3 -2  5  3  5 -2 -4 chevron
zulu_impi        101 132 92 110 122 7f472e 291c16 32 S   4 -2  3  6  5  9 -6  5 -3 -2  8  3  8  9 -4 smooth
warakaq          106 139 81 102 117 a56440 251a16 33 D   8 -4  2  1  0  4  0  6 -6  3  6  2  2  3 -2 smooth
"""


class Identity(NamedTuple):
    left: int
    right: int
    eye: int
    nose: int
    lip: int
    skin: str
    hair: str
    age: int
    skull: str
    width: int
    length: int
    cheeks: int
    jaw: int
    chin: int
    bridge: int
    depth: int
    spacing: int
    aperture: int
    tilt: int
    expression: int
    brow: int
    mouth: int
    lips: int
    smile: int
    grooming: str


def profiles():
    result={}
    for row in PORTRAITS.strip().splitlines():
        name,*entries=row.split()
        result[name]=Identity(*map(int,entries[:5]),*entries[5:7],int(entries[7]),entries[8],
                              *map(int,entries[9:-1]),entries[-1])
    return result


class TargetField:
    """Convert MPFB targets to smooth frontal displacement fields.

    The original bodies have different hidden-under-costume masks. Blender's
    field simplification also discards canonical indices. Transfer in a frame
    centred on the eyes instead, including detached brows and attached beards.
    """
    WIDTH=97
    HEIGHT=121
    STEP=.014

    def __init__(self, data):
        raw=(data/'3dobjs'/'base.obj').read_text(encoding='utf8')
        verts=np.array([list(map(float,l.split()[1:4]))
                        for l in raw.splitlines() if l.startswith('v ')])
        shell=(verts-[0.,7.32,1.247])*[-.572,.572,.572]
        idx=np.arange(len(verts))
        self.pick=idx[(idx<13380)&(shell[:,2]>-.24)&(shell[:,1]>-.82)&(shell[:,1]<.60)]
        x,y,z=shell[self.pick].T
        xx,yy=self.xy(x,y)
        self.splat=[]
        for dx in (0,1):
            u=xx.astype(int)+dx
            for dy in (0,1):
                v=yy.astype(int)+dy
                self.splat.append((v*self.WIDTH+u, (1.-abs(xx-u))*(1.-abs(yy-v))*ramp(-.27,.01,z)))
        self.weights=self.diffuse(np.ones((len(x),1)))
        self.targets={p.name[:-10]:p for d in ['head','chin','cheek','eyes','eyebrows','nose','mouth']
                      for p in (data/'targets'/d).glob('*.target.gz')}
        self.vertices=len(verts)
        self.cache={}

    def xy(self,x,y):
        return (np.clip(x/self.STEP+(self.WIDTH-1)*.5,0,self.WIDTH-1.001),
                np.clip(y/self.STEP+65,0,self.HEIGHT-1.001))

    def diffuse(self,samples):
        h,w=self.HEIGHT,self.WIDTH
        img=np.zeros((h*w,samples.shape[1]))
        for indices,weights in self.splat:
            for i in range(samples.shape[1]):
                img[:,i]+=np.bincount(indices,weights=weights*samples[:,i],minlength=len(img))
        img=img.reshape(h,w,-1)
        for axis in [0,1]:
            img=img.swapaxes(axis,0)
            pad=np.pad(img,((5,5),(0,0),(0,0)),mode='edge')
            img=sum(np.exp(-.5*((i-5)/1.79)**2)*pad[i:i+len(img)] for i in range(11))
            img=img.swapaxes(axis,0)
        return img

    def target(self,name):
        if name not in self.cache:
            delta=np.zeros((self.vertices,3))
            for n in ([name] if name in self.targets else ['l-'+name,'r-'+name]):
                path=self.targets[n]
                tab=np.loadtxt(io.BytesIO(gzip.decompress(path.read_bytes())))
                delta[tab[:,0].astype(int)]+=tab[:,1:4]*[-.572,.572,.572]
            field=self.diffuse(delta[self.pick])/np.maximum(self.weights,.10)
            # Preserve the sagittal seam even with a slightly asymmetrical OBJ.
            mirrored=field[:,::-1]*[-1.,1.,1.]
            self.cache[name]=(field+mirrored)*.5
        return self.cache[name]

    def compose(self,p):
        age=np.clip((p.age-30.)/50.,0.,1.)
        shape=dict(S='square',L='rectangular',R='round',D='diamond',T='triangular',
                   I='invertedtriangular',O='oval')[p.skull]
        result=self.target('head-'+shape)*(.38 if shape=='diamond' else .52)
        def apply(name,value,positive='incr',negative='decr'):
            if abs(value)<.001:
                return
            target=name+'-'+(positive if value>0 else negative)
            result[:]+=abs(value)*self.target(target)
        apply('head-age',age*.82)
        apply('head-fat',p.cheeks*.061)
        apply('chin-width',p.jaw*.060)
        apply('chin-height',p.length*.043)
        apply('chin-prominent',p.chin*.077)
        apply('chin-cleft',max(0,p.chin)*.055)
        apply('cheek-bones',.28-p.cheeks*.04)
        apply('cheek-volume',p.cheeks*.030)
        apply('cheek-trans',age*.55,'down','up')
        apply('eye-bag',.9*age)
        apply('eye-eyefold',age*.62,'down','up')
        apply('nose-scale-depth',p.depth*.064)
        apply('nose-scale-horiz',p.bridge*.089)
        apply('nose-nostrils-width',p.bridge*.062)
        apply('nose-point',p.depth*.034,'down','up')
        apply('nose-curve',p.depth*.052,'convex','concave')
        apply('nose-hump',.17*age+.022*p.depth)
        apply('mouth-scale-horiz',p.mouth*.088)
        apply('mouth-upperlip-volume',p.lips*.050)
        apply('mouth-lowerlip-height',p.lips*.036)
        apply('mouth-angles',p.smile*.052,'up','down')
        apply('mouth-laugh-lines',age*.52,'in','out')
        if p.grooming=='lip':
            apply('mouth-cupidsbow',.49)
        return result

    def evaluate(self,field,x,y):
        xx,yy=self.xy(x,y)
        u=xx.astype(int)
        v=yy.astype(int)
        weights=np.array([((1-abs(xx-u-dx))*(1-abs(yy-v-dy))) for dx in (0,1) for dy in (0,1)])
        return sum(field[v+dy,u+dx]*weights[2*dx+dy,:,None] for dx in (0,1) for dy in (0,1))


def reference(path,p,x,y,lip):
    # Bilinear sampling is restricted to the face. Keep material and light
    # response from the GLB. Transfer low frequency pigments and a controlled
    # amount of local value contrast, excluding eyes, headwear and background.
    with Image.open(path) as im:
        crop=np.asarray(im.convert('RGB'))[15:315,165:405,:].astype(float)
    px=(p.left+p.right)*.5-x*((p.right-p.left)/.352)
    py=np.interp(y,[lip-.30,lip,-.253,-.010,.195,.455],
                 [p.lip+25,p.lip,p.nose,p.eye,p.eye-17,p.eye-38])
    px=np.clip(px,1,238)
    py=np.clip(py,1,298)
    i,j=px.astype(int),py.astype(int)
    return mix(mix(crop[j,i],crop[j,i+1],px-i),
               mix(crop[j+1,i],crop[j+1,i+1],px-i),py-j)



class Tresses:
    """Rounded locks swept along freely edited cubic splines in head space."""

    def __init__(self,origin,unit,tier):
        self.origin=origin
        self.unit=unit
        self.low=tier=='field'
        self.positions=[]
        self.triangles=[]
        self.colors=[]

    def strand(self,knots,color,aspect=.73,twist=0.):
        path=np.array(knots,dtype=float)
        pad=np.vstack([2*path[0]-path[1],path,2*path[-1]-path[-2]])
        n=(len(path)-1)*(1 if self.low else 3)
        s=np.linspace(0,len(path)-1,n+1)
        k=np.minimum(s.astype(int),len(path)-2)
        q=(s-k)[:,None]
        a,b,c,d=[pad[k+i] for i in range(4)]
        samples=b+.5*q*((c-a)+q*(2*a-5*b+4*c-d+q*(3*(b-c)+d-a)))
        xyz=samples[:,:3]
        radii=np.maximum(samples[:,3],.004)
        tangent=np.gradient(xyz,axis=0)
        tangent/=np.maximum(np.linalg.norm(tangent,axis=1)[:,None],1e-7)
        across=np.cross([0,0,1],tangent)
        across/=np.maximum(np.linalg.norm(across,axis=1)[:,None],1e-7)
        normal=np.cross(tangent,across)
        rings=6 if self.low else 12
        angles=np.arange(rings)*2*np.pi/rings
        j=angles[None,:]+twist*np.sin(.86*s[:,None])
        band=1+.048*np.cos(4*j+.66*s[:,None])
        offsets=(across[:,None,:]*np.cos(j)[:,:,None]+aspect*normal[:,None,:]*np.sin(j)[:,:,None])
        vtx=xyz[:,None,:]+offsets*(radii[:,None]*band)[:,:,None]
        gloss=1.+.056*np.sin(j)+.078*np.cos(4*j+.66*s[:,None])+.034*np.cos(2.3*s[:,None])
        start=sum(len(v) for v in self.positions)
        faces=[]
        for r in range(n):
            for t in range(rings):
                i=start+r*rings+t
                h=start+r*rings+(t+1)%rings
                faces.extend([[i,h,h+rings],[i,h+rings,i+rings]])
        end=start+n*rings
        for t in range(1,rings-1):
            faces.extend([[start,start+t+1,start+t],[end,end+t,end+t+1]])
        self.positions.append(vtx.reshape(-1,3))
        self.triangles.extend(faces)
        self.colors.append(gloss.reshape(-1,1)*np.asarray(color)[None,:])

    def finish(self):
        if not self.positions:
            return None
        return (np.vstack(self.positions)*self.unit+self.origin,
                np.array(self.triangles),np.vstack(self.colors))


def waved_bob(locks,tone):
    # A side part with swept bangs, tucked temples and finger waves at the
    # ear. Near and far sides intentionally differ in both lift and length.
    for side in (1,-1):
        sign=1. if side>0 else -1.
        for i in range(4):
            f=i/3
            a=-.113-.048*f
            long=1. if side>0 else .35
            locks.strand([
                [a,.298+.079*f,.115-.02*f,.038],
                [a+sign*(.114+.023*f),.395+.177*f,.158-.083*f,.089+.023*f],
                [a+sign*.293*long,.435+.193*f,.155-.179*f,.101],
                [sign*(.31-.006*f),.332+.228*f,.097-.251*f,.119],
                [sign*(.44+.019*f),.214+.146*f,.057-.365*f,.136],
                [sign*(.509+.012*f),.118+.091*f,-.046-.447*f,.111],
                [sign*.5,.032+.041*f,-.121-.45*f,.034],
            ],tone*(1.025-.061*i+.056*sign),.77,.09)
        for i in range(5):
            f=i/4
            locks.strand([
                [sign*.427,.249,.019-.52*f,.076],
                [sign*(.502+.019*f),.096,-.032-.52*f,.106],
                [sign*(.524+.052*f),-.056,-.089-.521*f,.104],
                [sign*(.489+.085*f),-.202,-.156-.535*f,.119],
                [sign*(.541+.041*f),-.402,-.179-.521*f,.139],
                [sign*(.525+.018*f),-.532,-.152-.484*f,.129],
                [sign*(.421+.026*f),-.643-.04*f,-.101-.55*f,.088],
                [sign*.351,-.66-.04*f,-.16-.52*f,.009],
            ],tone*(.94-.018*i+.061*sign),.88,.13)


def elder_beard(locks,uid,tone):
    # The old facial hair ended deep inside the high scarf. Lead the curls
    # out over its rolled hem. The back of the beard overlaps the original.
    if uid=='guru':
        length,width,hem,depth=1.64,.97,.425,.606
    elif uid=='apostle':
        length,width,hem,depth=1.301,1.17,.465,.635
    else:
        length,width,hem,depth=1.19,1.04,.597,.681
    count=8 if locks.low else 12
    for i in range(count):
        t=2*i/(count-1)-1.
        wobble=np.sin(t*8.25)
        x=t*.266*width
        amp=1.-.32*t*t
        low=length-(length-.823)*(.61*t*t+.109*wobble)
        shade=(.694+.088*np.cos(i*2.44)+.043*wobble)
        locks.strand([
            [x*.85,-.411,.134-.079*t*t,.03],
            [x*.92,-.506,.177-.081*t*t,.101],
            [x+.028*wobble,-.602,.29-.076*t*t,.104],
            [x*.96-.024*wobble,-.748,hem-.045*t*t,.106*amp],
            [x*1.03+.033*wobble,-.80-.30*(low-.8),.49*hem+.51*depth-.034*t*t+.018*wobble,.093*amp],
            [x*.91+.014*wobble,-.80-.69*(low-.8),depth-.018-.032*t*t-.025*wobble,.081*amp],
            [x*.72-.031*wobble,-low,depth+.029*wobble-.04*t*t,.014],
        ],tone*shade,.89,.21)


def portrait(uid,m,p,guide,fields,field,refdir,tier):
    # Work's flat Rigify export stores all bone origins in model space. The
    # full rig provides the same landmarks for the reduced field version.
    eye=guide['DEF-eye.L']
    ex=abs(eye[0])
    origin=eye*[0,1,1]
    unit=np.clip((eye[1]-guide['DEF-chin'][1])/.658,.91,1.10)
    lip=((guide['DEF-lip.T.L'][1]+guide['DEF-lip.B.L'][1])*.5-eye[1])/unit
    before=m.xyz.astype(float)
    local=(before-origin)/unit
    x,y,z=local.T
    ax=np.abs(x)
    ex/=unit
    old=bool(np.any(m.tags==90))
    begin,size,centers=components(local,m.faces)
    mx,my,mz=centers.T
    tags=m.tags
    body=tags==38
    face=body&(ax<.8)&(y> -1.125)&(y<.66)&(z>-.72)
    beard_hair=(tags==119)&(ax<.85)&(y> -1.39)&(y<.89)&(z>-.75)
    if old:
        eyes=(tags==90)&(ax<.32)&(abs(y)<.15)&(abs(z)<.16)
        if tier=='gallery':
            eyes&=np.isin(m.joints[:,0],[m.bones.index('DEF-eye.L'),m.bones.index('DEF-eye.R')])
        brows=beard_hair&(my>.025)&(my<.239)&(mz>.01)&(abs(mx)<.405)
    else:
        eyes=(tags==95)&(abs(abs(mx)-ex)<.072)&(abs(my)<.044)&(abs(mz)<.16)&(abs(ax-ex)<.16)&(abs(y)<.15)&(abs(z)<.16)
        if tier=='gallery':
            eyes=np.isin(m.joints[:,0],[m.bones.index('DEF-eye.L'),m.bones.index('DEF-eye.R')])
        brows=(tags==95)&~eyes&(my>.022)&(my<.163)&(mz>.01)&(abs(mx)<.401)&(ax<.438)
        if eyes.any():
            first=np.flatnonzero(eyes)[0]
            ids=np.flatnonzero(beard_hair)
            after=ids[ids>first]
            brows&=(begin>=first)&(begin<(after[0] if len(after) else first+(3800 if tier=='field' else 11772)))
    locks=beard_hair&~brows
    hair=locks&(my<-.233)&(mz>-.26)&(abs(mx)<.48)
    # Tapered beards in the original character projects include a second
    # layer of splines in the clothing material slot.
    if uid in {'great_person','apostle','guru','visitor_writer','visitor_merchant','persian_immortal'}:
        fine=(tags==95)&(my<-.47)&(my>-.99)&(abs(mx)<.46)&(mz>-.159)&(mz<.28)
        fine&=((size==70) if tier=='gallery' else ((size>=3)&(size<24)))
        fine&=m.joints[:,0]==m.bones.index('DEF-spine.006')
        hair|=fine
        locks|=fine

    # Anatomical coordinates mapped to the canonical MPFB facial surface.
    # Keep the projection continuous across the cheek, mouth and eyebrows.
    eligible=face|brows|locks|eyes
    idx=np.flatnonzero(eligible)
    xx=x[idx]
    yy=y[idx]
    zz=z[idx]
    ax=np.abs(xx)
    side=np.sign(xx)
    exnorm=.176/ex
    u=xx*exnorm
    au=np.abs(u)
    v=np.interp(yy,[-1.45,-.66,lip,-.01,.41,.9],[-1.45,-.66,-.406,-.01,.41,.9])
    # The target's y axis is up. Keep eye components moving together so
    # lids still touch the cornea and the rig's gaze can sweep independently.
    eye_mask=eyes[idx]
    brow_mask=brows[idx]
    hair_mask=hair[idx]
    skin=face[idx]
    female=uid in {'journalist','visitor_artist','archaeologist'}
    age=np.clip((p.age-27)/52,0.,1.)
    fxy=ramp(-.34,.084,zz)*ramp(-1.18,-.63,v)*ramp(.50,.245,v)
    fxy=np.where(brow_mask|eye_mask,1.,fxy)
    dx,dy,dz=fields.evaluate(field,u,v).T
    # Sculpt nostrils, cheek and lip volume without pinching the eye sockets.
    # The source jaws are already widened in the R3 wardrobe mesh.
    dx*=.76
    dy*=.77
    dz*=.72
    orbit=gauss(au-.176,.089)*gauss(v+.01,.073)
    pivot=fields.evaluate(field,np.array([-.176,.176]),np.array([-.01,-.01]))*[.76,.77,.72]
    stabilize=np.maximum(eye_mask.astype(float),orbit**1.31)
    for i,s in enumerate((dx,dy,dz)):
        s+=stabilize*(pivot[(xx>0).astype(int),i]-s)

    jaw=ramp(-.04,-.47,v)*ramp(-.92,-.70,v)
    zygoma=gauss(au-.32,.135)*gauss(v+.113,.181)
    cheek=gauss(au-.255,.119)*gauss(v+.201,.124)
    tip=gauss(u,.071)*gauss(v+.214,.098)
    bridge=gauss(u,.052)*gauss(v+.095,.155)
    chin=gauss(u,.195)*gauss(v+.55,.146)
    corners=gauss(au-.131,.063)*gauss(v+.406,.059)
    lips=gauss(u,.128)*gauss(v+.406,.066)
    # Anatomical head planes and soft tissue. The lower jaw has a different
    # width, angle and forward projection from the zygomatic arch.
    dx+=xx*(p.width*.0115+p.jaw*.0084*jaw)*ramp(.575,.39,ax)
    dx+=side*zygoma*(.010 if p.skull in 'DI' else -.005)
    dx+=side*cheek*p.cheeks*.0015
    dz+=cheek*(p.cheeks*.0020-.006*age)
    dz-=.019*gauss(au-.296,.098)*gauss(v+.315,.111)*(age-.061*p.cheeks)
    dy+=p.length*.0105*np.minimum(v-.013,0)
    dy+=(-.021*age+p.smile*.0020)*cheek
    dz+=p.chin*.0045*chin
    dx-=.073*xx*chin*(p.skull in 'DI')
    dz+=p.depth*.0027*tip+.011*bridge*(p.depth>5)
    dx+=.024*p.bridge*xx*tip
    dz+=p.lips*.0022*lips
    dx+=.009*p.mouth*xx*lips
    dy+=.0022*p.smile*corners+.003*np.sign(xx)*corners
    dy-=.012*age*corners
    # The three turnarounds use different mouth-to-nose ratios. These
    # subtle lip and nose offsets preserve that spacing in profile.
    dy+=np.clip((21-(p.nose-p.eye))*.006,-.014,.018)*tip
    dy+=np.clip((34-(p.lip-p.eye))*.005,-.015,.023)*lips
    # Avoid carrying a broad cheek deformation into an adjacent eyeball.
    # The same local offset carries both eyelids and the corneal highlight.
    near_eye=np.where(eye_mask,1.,gauss(au-.176,.118)*gauss(v+.006,.154))
    dx+=side*(.0020*p.spacing)*near_eye
    dy+=near_eye*(au-.176)*.014*p.tilt
    dz+=near_eye*(.0008*p.aperture)
    dy+=(v+.012)*orbit*(p.aperture*.023+(.065 if old else -.035))*(~eye_mask)
    dx+=side*(au-.176)*orbit*(.019*p.aperture)*(~eye_mask)
    # Brows are separate strand meshes. Move the brow ridge and its hair
    # together to avoid floating eyebrows at the extremes of the attack.
    ridge=gauss(au-.175,.157)*gauss(v-.088,.052)
    arch=np.clip((au-.173)/.129,-1,1)
    dy+=ridge*(.0025*p.expression*arch-.0010*p.expression+
               .008*side*(1.-.069*abs(p.expression)))
    dz+=ridge*(.013+.0022*p.expression)
    if brow_mask.any():
        brow_center=np.median(v[brow_mask])
        dy[brow_mask]+=(v[brow_mask]-brow_center)*(.027*p.brow)
        dy[brow_mask]+=.004*arch[brow_mask]*p.expression/10
        dz[brow_mask]+=.003
    # Keep lip hair integrated with the mouth. Apply extra length and
    # taper only below the jaw line, never to the collar.
    chin_end=ramp(-.43,-.84,v)
    if p.grooming in {'point','fork','scholar','sage','saint'}:
        pull={'point':.062,'fork':.021,'scholar':.115,'sage':.136,'saint':.225}[p.grooming]
        dy-=hair_mask*pull*chin_end*gauss(u,.185)
        dx-=hair_mask*xx*chin_end*(.21 if p.grooming=='scholar' else .09)
        dz+=hair_mask*.043*chin_end
    elif p.grooming=='trim':
        dy+=hair_mask*.048*chin_end
    # Only the front portion of an earlobe / sideburn should participate.
    # The rear of the head remains exactly underneath its custom headwear.
    fxy=np.where(hair_mask,np.maximum(fxy,ramp(-.26,.075,zz)),fxy)
    delta=np.stack([dx,dy,dz],axis=1)*fxy[:,None]
    delta*=np.minimum(1.,.202/np.maximum(1e-7,np.linalg.norm(delta,axis=1)))[:,None]
    if female:
        delta[:,2]*=.79
        delta[:,1]*=.84
        delta[:,0]*=.68
        # Upper lid coverage and a relaxed outer canthus in the portraits.
        delta[:,1]-=(~eye_mask)*orbit*(.007+.181*(v+.011))
        delta[:,1]+=brow_mask*.004
        if uid=='journalist':
            delta[:,0]-=side*.017*zygoma
            delta[:,2]-=.009*cheek
            delta[:,1]+=.005*lips
    if uid in {'inquisitor','scout','archer','warriormonk','visitor_writer','qin_crossbow'}:
        delta[:,1]-=ridge*.016*arch
        delta[:,0]*=.89
        delta[:,2]*=.82
    if uid in {'settler','slinger','fieldmedic','visitor_scientist'}:
        delta[:,1]-=ridge*.006
        delta[:,1]-=.006*orbit*(~eye_mask)
    output=before.copy()
    output[idx]+=unit*delta
    tresses=Tresses(origin,unit,tier)
    if uid=='journalist':
        # Consolidate stray curls into the underlying cap. Keep its original
        # attachment, then brush longer continuous waves across the hairline.
        high=locks&(my>-.16)&(size<(160 if tier=='gallery' else 57))
        high&=(abs(mx)<.76)&(mz>-.98)
        q=(output[high]-origin)/unit
        pivot=np.array([.038,.16,-.464])
        q=pivot+(q-pivot)*[.873,.917,.812]
        output[high]=origin+q*unit
        waved_bob(tresses,swatch(p.hair))
    if uid in {'guru','apostle','great_person'}:
        elder_beard(tresses,uid,swatch(p.hair))

    # Work in approximate sRGB and write back the original normalized linear
    # colours. Preserve the underlying garment dyes and skin variation.
    rgb=255*np.power(m.tint[:,:3].astype(float)/65535.,1/2.2)
    t=rgb[idx].copy()
    basis=skin&(zz>-.07)&(v>.095)&(v<.26)&(au<.28)
    if np.sum(basis)<5:
        basis=skin&(zz>-.07)&(v>-.23)&(au<.28)
    skin_tone=swatch(p.skin)
    hair_tone=swatch(p.hair)
    print_tone=np.median(t[basis],axis=0)
    if not np.isfinite(print_tone).all():
        raise ValueError('Missing skin on '+uid)
    tint=(skin_tone/np.maximum(65,print_tone))**.73
    rgb[body]*=tint
    t[skin]*=tint

    paint=reference(refdir/(uid+'.png'),p,u,v,-.406)
    light=paint@np.array([.25,.63,.12])
    frontal=ramp(-.11,.072,zz)*ramp(.456,.345,au)
    region=frontal*ramp(.313,.16,v)*ramp(-.707,-.567,v)
    region*=1.-gauss(au-.176,.092)*gauss(v+.002,.048)
    # Limit the projection of the printed light direction. The original
    # painted face supplies hue changes around the nose, cheek and chin.
    shade=np.clip((light-125)*.30,-26,21)
    local_tone=np.clip(paint-skin_tone,-54,54)
    sepia=paint-light[:,None]
    textured=skin_tone+mix(shade[:,None],local_tone,.56)+(sepia-[28,-6,-35])*.13
    t=mix(t,textured,region*skin*(.33+.20*age))
    # Sculpted planes around the orbit and the nose remain readable at
    # thumbnail size. The mouth has a separate vermilion and lip seam.
    orbit_tint=gauss(au-.171,.116)*gauss(v+.007,.072)
    undereye=gauss(v+.080+.075*(au-.16),.019)*gauss(au-.18,.072)
    fold=gauss(au-.122+(.46*(v+.26)),.019)*gauss(v+.339,.078)
    lid=gauss(v-.049+.78*(au-.17)**2,.013)*gauss(au-.174,.091)
    alar=gauss(au-.069,.029)*gauss(v+.256,.018)
    cupid=gauss(u,.093)*gauss(v+.339,.046)
    crease=gauss(u,.13)*gauss(v+.463,.018)
    line=gauss(v+.406-.009*np.clip((au/.139)**2,0,1)*p.smile/6,.014)*ramp(.178,.112,au)
    warmth=skin*frontal
    sculpt=-(.118+age*.10)*orbit_tint-(.04+.132*age)*undereye
    sculpt-=.17*lid+(.028+age*.127)*fold+.19*alar+.115*cupid+.142*crease
    sculpt+=.041*bridge+.035*zygoma+.042*chin+.073*gauss(u,.105)*gauss(v-.14,.15)
    sculpt-=.044*gauss(au-.34,.091)*gauss(v+.272,.122)*np.clip(.5-p.cheeks*.1,.0,1.)
    if female:
        sculpt*=.61
        t=mix(t,skin_tone,.129*skin*frontal)
    t*=(1+warmth*sculpt)[:,None]
    t+=(cheek*warmth)[:,None]*[8,-3,-2]
    lip_tone=skin_tone*([.84,.44,.51] if female else [.80,.56,.61])
    lip_tone+=np.array([14,-3,3]) if p.grooming=='lip' else 0
    t=mix(t,lip_tone,gauss(v+.407,.032)*ramp(.174,.089,au)*.75*warmth)
    t=mix(t,skin_tone*[.34,.23,.30],.83*line*warmth)

    # Follow the cheekline, philtrum and chin of each beard cut. This
    # underpainting provides continuity under the original detached curls.
    sideburn=ramp(.19,.316,au)*ramp(-.075,-.2,v)
    jawline=ramp(-.57+.33*au,-.64+.35*au,v)
    chin_pad=gauss(u,.146)*ramp(-.46,-.525,v)
    whiskers=gauss(v+.330+.385*au,.030)*ramp(.216,.147,au)
    whiskers*=1.-.65*gauss(u,.014)
    jaw_hair=ramp(-.34+.07*au,-.49+.19*au,v)*ramp(.138,.194,au)
    beard=np.maximum.reduce([sideburn,jawline,chin_pad,jaw_hair])
    style=p.grooming
    if style in {'chevron','fine'}:
        beard*=.075
        whiskers*=1. if style=='chevron' else .66
    elif style in {'scholar','goatee','point','fork'}:
        beard*=ramp(.32,.081,au)
        beard=np.maximum(beard,.68*chin_pad)
    elif style=='shadow':
        beard*=.29
        whiskers*=.26
    elif style in {'smooth','lip'}:
        beard*=0
        whiskers*=0
    elif style=='trim':
        beard*=.67
        whiskers*=.81
    else:
        beard=np.maximum(beard,.81*jaw_hair)
    grain=np.sin(149*u-28*v)*np.sin(117*u+13*v)
    chin_paint=np.maximum(beard,whiskers)*ramp(-.80,-.61,v)*ramp(.47,.36,au)
    chin_paint*=ramp(-.24,.04,zz)*skin
    t=mix(t,hair_tone+(grain*13+9)[:,None],chin_paint*.87)
    # Silver at the temples and a different value for brows vs. scalp.
    t[brow_mask]=mix(t[brow_mask],hair_tone*.76,.68)
    mane=locks[idx]
    if np.any(mane):
        shine=t[mane].mean(axis=1)
        shine-=np.median(shine)
        sweep=hair_tone+np.clip(shine,-47,58)[:,None]*.87
        silver=(gauss(au-.363,.101)*gauss(v-.035,.23)+.63*gauss(u,.105)*gauss(v+.62,.14))
        silver*=max(0.,age-.22)
        t[mane]=mix(t[mane],sweep,.75)
        t[mane]=mix(t[mane],np.array([173.,160.,145.]),silver[mane]*.57)
    if female:
        t[brow_mask]=mix(t[brow_mask],hair_tone,.42)
    rgb[idx]=t
    recolour=body|locks|brows
    m.tint[recolour,:3]=np.round(np.power(np.clip(rgb[recolour]/255,0,1),2.2)*65535).astype(np.uint16)
    changed=np.any(np.abs(output-before)>1e-8,axis=1)
    keep_winding(before,output,m.faces[changed[m.faces].any(axis=1)])
    m.xyz[:]=output
    normals(m,before,np.any(m.xyz!=before,axis=1))
    distance=np.linalg.norm(m.xyz[idx]-before[idx],axis=1)
    return tresses.finish(),dict(id=uid,tier=tier,age=p.age,shape=p.skull,grooming=style,
                vertices=int(len(m.xyz)),skin=int(np.sum(skin)),
                eyes=int(sum(eye_mask)),brows=int(sum(brow_mask)),beard=int(sum(hair_mask)),
                face_rms=float(np.sqrt(np.mean(distance[skin&(frontal>.5)]**2))),
                max_sculpt=float(distance.max()))


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('destination',type=Path)
    parser.add_argument('ids',nargs='*')
    parser.add_argument('--report',type=Path)
    parser.add_argument('--mpfb',type=Path,default=ROOT/'output/figures-r4/tools/addons/mpfb/data')
    parser.add_argument('--refs',type=Path,default=ROOT/'output/figures-r3/refs')
    args=parser.parse_args()
    if args.source.resolve()==args.destination.resolve():
        parser.error('Source and destination must differ')
    fields=TargetField(args.mpfb)
    report=[]
    identities=profiles()
    for uid in args.ids or identities:
        profile=identities[uid]
        field=fields.compose(profile)
        for tier in ['gallery','field']:
            filename=Path(tier)/(uid+'.glb')
            m=Model(args.source/filename)
            if tier=='gallery':
                guide=m.landmarks
            extra,row=portrait(uid,m,profile,guide,fields,field,args.refs,tier)
            m.save(args.destination/filename,np.zeros(len(m.xyz),bool),extra)
            row["added"]=len(m.xyz)-row["vertices"]
            report.append(row)
    if args.report:
        args.report.write_text(json.dumps({'targets':sorted(fields.cache),'assets':report},indent=2),encoding='utf8')
    print(f'Wrote {len(report)} assets, {len(fields.cache)} target fields')


if __name__=='__main__':
    main()
