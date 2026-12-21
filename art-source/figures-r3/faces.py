"""Apply the CivBench portrait sculpt to the two MPFB / Rigify export tiers.

Run with Python 3 and NumPy. Supply the input and output directories containing
gallery/ and field/. The input also serves as the rest-pose landmark reference.
The original skin weights, rest transforms and seven clips are never resampled.
"""
from __future__ import annotations

import argparse
import json
import struct
from pathlib import Path
from typing import NamedTuple

import numpy as np


# Derived from the source atlas and embedded turnarounds. Shape values are
# signed art controls: +jaw is square, +cheek is full, +nose is aquiline,
# +brow raises the outer brow, +lid focuses the gaze, +smile lifts the corners.
# Cut is a grooming style. Beard sets the chin extension and greying is local.
ART = """
builder                b97851 4c3021 704124 36   6  2  3  4  1  2   3  0 band
settler                bf8259 76452d 805536 34  -2  4  4  3  0  5   8  0 wave
militaryengineer       b57851 463224 5a432c 46   8  3  5  8  5 -4   1  2 helmet
archaeologist          d59b72 462f25 856344 32  -9 -1  1  1  3  4   0  0 neat
naturalist             be855d 664327 6f5233 47   1  5  2 -3  5  8   2  4 neat
missionary             bb805c 6d5949 564939 59  -2 -2  6  4  3  0   8  6 wave
apostle                bc8765 bdb3a2 7f7961 76  -1 -3  9  0  7 -1  11  9 elder
inquisitor             a56844 2f2018 502c18 51  -7 -5  7  8  8 -6   6  5 hood
guru                   a16745 d0c7b5 664535 80  -5 -4  6 -2  6  1  15 10 elder
envoy                  b57b57 32211c 764935 40  -4  0  4  2  1  5  -3  1 wave
surgeon                bb835c 48332b 6d4d35 46   4  2  3  2  3  1   0  3 wave
fieldmedic             c48e65 392a23 634931 28   0  3 -2  4  0  3   0  0 crew
rockband               c08b67 693b26 835a35 34  -1 -5  6  7  6  6   0  0 rocker
journalist             dfaa85 734733 73523a 27 -10  5 -4  1  5  9   0  0 bob
great_person           be8664 c4bcac 775536 78   4  0  7 -2  7 -2   9 10 elder
visitor_general        b47a4e 523224 634123 47   9 -1  6  7  5 -5   3  3 helmet
visitor_writer         c38961 251b17 533721 48  -5 -5  0  3  6  1   6  2 scholar
visitor_artist         e1a67e 934e30 688067 31  -7  2 -2 -2  3  8   0  0 braid
visitor_musician       c18456 50301f 846537 40  -6  1  5 -3  2  7  -2  0 neat
visitor_engineer       a9673f 36231c 573521 47   6  2  7  1  3  0   2  3 neat
visitor_merchant       985b39 33211a 6c4123 56   4  8  3 -4  5  5   3  5 neat
visitor_scientist      b87c52 34251f 6a583e 44  -2 -3  1 -6  0  2   1  1 curl
visitor_scientist_renaissance b47b55 714328 806141 54  -1 -3  7  2  5 -1   3  3 neat
visitor_scientist_modern cc9b7d 65574b 6a6559 62  -8 -7  7 -2  6  2   0  8 professor
scout                  b57951 49301f 6a482c 36   0 -2  4  8  5 -3   6  0 wave
warrior                a9673f 543321 573219 39   8 -2  6  7  3 -5   5  0 helmet
archer                 af744b 47301e 866037 39   2 -3  5  8  7 -4   8  1 hood
spearman               b4754a 38251d 613a1c 37   4  1  1  4  5 -3   3  0 helmet
swordsman              ad734d 4e392b 61492f 42   7 -2  4  6  4 -6   7  3 helmet
crossbow               b1754e 473024 704725 37   0 -1  3  4  3 -2   1  2 helmet
musket                 b77951 3e281e 654430 39   3  0  4  5  2  3  -4  1 neat
rifleman               be855e 402922 6c4c33 34   2  0  5  4  3 -1  -4  0 neat
slinger                b67a50 4f301c 764220 29  -3  3 -1  2  1  2   4  0 band
pikeman                b57953 554435 6b543a 45   4 -4  4  8  7 -4   0  4 helmet
manatarms              aa704b 39271f 654223 43   7  2  5  6  6 -4   4  2 helmet
infantry               c18b66 39281f 5a513b 27   8 -6  1  8  6 -6   0  0 crew
skirmisher             a56c42 40291e 5f3820 34   3 -2  8  5  5 -3   4  0 hood
ranger                 b97e55 694631 79643a 41   1 -4  6  2  6  3  -4  3 neat
specops                a16843 32231d 514635 36   9 -4  1  9  8 -7   1  1 crew
pikeandshot            b47750 422d22 724932 42   4  1  3  5  4 -3  -5  1 helmet
warriormonk            bc814e 352116 482d1b 35  -3 -3 -3  6  8 -1   0  0 bald
qin_crossbow           b47b53 271915 492c1b 40   1 -3 -2  8  8 -6   3  0 helmet
wuju_guard             b87c54 2a1b16 51321e 38   6  0 -1  7  7 -4  -4  0 helmet
hatamoto_samurai       a7714a 211715 432d1d 42   4 -4  0  9  7 -5   0  0 helmet
roman_legion           b6794e 3e2b20 644420 32  10  1  5  7  6 -5  -5  0 helmet
praetorian_guard       a76945 2c2019 603819 41   8  3  4  6  5 -2   2  1 helmet
persian_immortal       9e5d38 302019 59331d 46   4  5  6  3  5 -3   6  1 neat
janissary              af744b 40291b 603c21 45  -2  1  5  5  4 -1  -4  3 neat
zulu_impi              83482e 251a15 4e2d1a 31   3  3 -3  6  4 -3   0  0 crop
warakaq                9f603a 271b16 57321b 33  -1  6 -2  5  4 -4   0  0 band
"""


class Profile(NamedTuple):
    skin: str
    hair: str
    iris: str
    age: int
    jaw: int
    cheek: int
    nose: int
    brow: int
    lid: int
    smile: int
    beard: int
    grey: int
    cut: str


def profiles():
    result = {}
    for row in ART.strip().splitlines():
        name, skin, hair, iris, *params, cut = row.split()
        result[name] = Profile(skin, hair, iris, *map(int, params), cut)
    return result


class Model:
    """Operate on the first skinned draw and leave all other data intact."""
    def __init__(self, path):
        raw = path.read_bytes()
        magic, ver, total, size, kind = struct.unpack_from('<4sIII4s',raw)
        if (magic,ver,total,kind)!=(b'glTF',2,len(raw),b'JSON'):
            raise ValueError(f'Invalid glb header at {path}')
        self.doc=json.loads(raw[20:20+size])
        if raw[24+size:28+size]!=b'BIN\0':
            raise ValueError(f'Invalid binary chunk at {path}')
        self.buf=bytearray(raw[28+size:])
        prim=self.doc['meshes'][0]['primitives'][0]
        self.attr=prim['attributes']
        self.xyz=self.array(self.attr['POSITION'])
        self.norm=self.array(self.attr['NORMAL'])
        self.tint=self.array(self.attr['COLOR_0'])
        self.tags=self.array(self.attr['_ALLOY'])[:,1]
        self.joints=self.array(self.attr['JOINTS_0'])
        self.index=prim['indices']
        self.faces=self.array(self.index).reshape(-1,3)
        nodes=[self.doc['nodes'][i] for i in self.doc['skins'][0]['joints']]
        self.bones=[n['name'] for n in nodes]
        self.landmarks={b['name']:np.asarray(b['translation']) for b in nodes}
        if self.xyz.dtype!=np.float32 or self.tint.dtype!=np.uint16:
            raise ValueError('Expected R2 vertex streams')

    def array(self, idx):
        a=self.doc['accessors'][idx]
        v=self.doc['bufferViews'][a['bufferView']]
        dim={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
        dtype=np.dtype({5126:'<f4',5121:'u1',5123:'<u2',5125:'<u4'}[a['componentType']])
        stride=v.get('byteStride',dim*dtype.itemsize)
        return np.ndarray((a['count'],dim),dtype=dtype,buffer=self.buf,
                          offset=v.get('byteOffset',0)+a.get('byteOffset',0),
                          strides=(stride,dtype.itemsize))

    def add_sweep(self,p,tri,rgb):
        # The game loads one skinned draw per character. Insert the new locks
        # into its existing attribute streams and remap all later buffer views.
        direction=np.cross(p[tri[:,1]]-p[tri[:,0]],p[tri[:,2]]-p[tri[:,0]])
        n=np.zeros_like(p)
        for i in range(3):
            np.add.at(n,tri[:,i],direction)
        n/=np.maximum(1e-12,np.linalg.norm(n,axis=1,keepdims=True))
        head=self.bones.index('DEF-spine.006')
        values={
            'POSITION':p,'NORMAL':n,
            'COLOR_0':np.c_[np.rint(65535*np.clip(rgb/255,0,1)**2.2),np.full(len(p),65535)],
            'JOINTS_0':np.tile([head,0,0,0],(len(p),1)),
            'WEIGHTS_0':np.tile([255,0,0,0],(len(p),1)),
            '_ALLOY':np.tile([0,119,0,235],(len(p),1)),
        }
        if set(values)!=set(self.attr):
            raise ValueError('Unexpected R2 vertex channels')
        edits={}
        views=self.doc['bufferViews']
        def replace(idx,arr):
            a=self.doc['accessors'][idx]
            if a.get('byteOffset') or views[a['bufferView']].get('byteStride'):
                raise ValueError('Expected one packed stream per view')
            a['count']=len(arr)
            if 'min' in a:
                a.update(min=arr.min(axis=0).tolist(),max=arr.max(axis=0).tolist())
            edits[a['bufferView']]=arr.tobytes()
        for key,idx in self.attr.items():
            stream=self.array(idx)
            replace(idx,np.vstack((stream,values[key].astype(stream.dtype))))
        tri=np.vstack((self.faces,tri+len(self.xyz)))
        wide=tri.max()>=65536 or self.faces.dtype.itemsize==4
        self.doc['accessors'][self.index]['componentType']=5125 if wide else 5123
        replace(self.index,tri.astype('<u4' if wide else '<u2').reshape(-1,1))
        buf=bytearray()
        for i,v in enumerate(views):
            offset=v.get('byteOffset',0)
            content=edits.get(i)
            if content is None:
                content=self.buf[offset:offset+v['byteLength']]
            v.update(byteOffset=len(buf),byteLength=len(content))
            buf.extend(content)
            buf.extend(bytes((-len(buf))%4))
        self.buf=buf
        self.doc['buffers'][0]['byteLength']=len(buf)
        self.xyz=self.array(self.attr['POSITION'])
        self.faces=self.array(self.index).reshape(-1,3)

    def save(self, path, discard, sweep):
        if discard.any():
            keep=self.faces[~discard[self.faces].any(axis=1)]
            self.faces[:len(keep)]=keep
            self.faces[len(keep):]=0
            self.faces=self.faces[:len(keep)]
        if sweep is not None:
            self.add_sweep(*sweep)
        for idx,data in [(self.index,self.faces.reshape(-1,1)),(self.attr['POSITION'],self.xyz)]:
            a=self.doc['accessors'][idx]
            a['count']=len(data)
            if 'min' in a:
                a.update(min=data.min(axis=0).tolist(),max=data.max(axis=0).tolist())
        if not np.isfinite(self.xyz).all() or not np.isfinite(self.norm).all():
            raise ValueError(f'Invalid sculpt at {path}')
        meta=json.dumps(self.doc,ensure_ascii=False,separators=(',',':')).encode()
        meta+=b' '*(-len(meta)%4)
        buf=self.buf
        path.parent.mkdir(exist_ok=True,parents=True)
        path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(buf),len(meta),b'JSON')+
                         meta+struct.pack('<I4s',len(buf),b'BIN\0')+buf)


def mix(a,b,t):
    return a+(b-a)*np.asarray(t)[...,None]


def swatch(hexrgb):
    return np.array(list(bytes.fromhex(hexrgb)),dtype=float)


def gauss(x,w):
    return np.exp(-.5*(x/w)**2)


def ramp(start,end,x):
    v=np.clip((x-start)/(end-start),0,1)
    return v*v*(3-2*v)


def keep_winding(before,p,faces):
    # The newest tresses include tiny tapered end triangles. Project only the
    # few inverted corners onto a positive signed area in their bind plane.
    tri=before[faces]
    base=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    area=np.linalg.norm(base,axis=1)
    direction=base/np.maximum(area[:,None],1e-12)
    def failures(test):
        q=p[faces[test]]
        cross=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0])
        signed=np.sum(cross*direction[test],axis=1)
        bad=(area[test]>1e-11)&(signed<.035*area[test])
        return test[bad],signed[bad]
    active=np.arange(len(faces))
    for i in range(20):
        bad,measure=failures(active)
        if not len(bad):
            break
        vertices=faces[bad]
        u,v,w=p[vertices].transpose(1,0,2)
        n=direction[bad]
        g1=np.cross(w-u,n)
        g2=np.cross(n,v-u)
        gradient=np.stack((-g1-g2,g1,g2),axis=1)
        coeff=(.105*area[bad]-measure)/np.maximum(np.sum(gradient**2,axis=(1,2)),1e-21)
        np.add.at(p,vertices,gradient*coeff[:,None,None]*.83)
        moved=np.zeros(len(p),dtype=bool)
        moved[vertices]=True
        active=np.flatnonzero(moved[faces].any(1))


def normals(model, before, changed):
    # Rotate each authored normal by the local normal change. A raw normal
    # replacement would erase the exporter's smooth / hard edge treatment.
    tris=model.faces
    tris=tris[changed[tris].any(1)]
    vert,rev=np.unique(tris.ravel(),return_inverse=True)
    def directions(v):
        p=v[tris]
        fn=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0])
        sums=np.stack([np.bincount(rev,weights=np.repeat(f,3)) for f in fn.T],axis=1)
        return sums/np.maximum(1e-12,np.linalg.norm(sums,axis=1,keepdims=True))
    old=directions(before)
    new=directions(model.xyz)
    cross=np.cross(old,new)
    dot=np.sum(old*new,axis=1,keepdims=True)
    n=model.norm[vert].astype(float)
    v=np.cross(cross,n)
    n+=v+np.cross(cross,v)/np.maximum(1+dot,1e-8)
    blank=(np.linalg.norm(n,axis=1)<1e-8)&(np.linalg.norm(new,axis=1)>.5)
    n[blank]=new[blank]
    model.norm[vert]=n/np.maximum(1e-8,np.linalg.norm(n,axis=1,keepdims=True))


def components(p,faces):
    # Each Blender spline, brow, eyelash or mesh occupies a contiguous interval.
    # Cut only where no triangle straddles the boundary between two vertices.
    n=len(p)
    begins=np.bincount(faces.min(1),minlength=n)
    ends=np.bincount(faces.max(1),minlength=n)
    cut=np.flatnonzero(np.cumsum(begins-ends)==0)+1
    start=np.r_[0,cut[:-1]]
    size=cut-start
    mean=np.add.reduceat(p,start,axis=0)/size[:,None]
    return np.repeat(start,size),np.repeat(size,size),np.repeat(mean,size,axis=0)


def ease_fibres(positions,faces,selected,amount):
    tris=faces[selected[faces].all(1)]
    if not len(tris):
        return
    i=tris.ravel()
    j=tris[:,[1,2,0]].ravel()
    weight=np.bincount(i,minlength=len(positions))+np.bincount(j,minlength=len(positions))
    active=weight>0
    for _ in range(2):
        for v in positions.T:
            target=np.bincount(i,weights=v[j],minlength=len(v))+np.bincount(j,weights=v[i],minlength=len(v))
            v[active]+=amount*(target[active]/weight[active]-v[active])


def swept_crown(uid,eye,field):
    # Front-to-back locks follow the packed MPFB turnarounds. The artist's
    # ribbon and the apostle's circlet each have a separate clearance limit.
    # Distances are expressed in the original Rigify bind coordinate system.
    settings={
        'visitor_artist':(.606,.759,.671,-.402,.403,2.17,.019,.155,'7d3e21'),
        'visitor_scientist_modern':(.566,.696,.633,-.419,.477,2.51,.015,-.116,'5b5048'),
        'apostle':(.579,.704,.644,-.425,.648,2.48,.012,.015,'ac9880'),
        'visitor_writer':(.560,.697,.642,-.437,.472,2.25,.013,-.024,'241917'),
        'journalist':(.610,.760,.705,-.412,.463,2.53,.017,.104,'683d2b'),
    }
    if uid not in settings:
        return None
    rx,ry,rz,cz,lo,hi,lift,part,color=settings[uid]
    count,across,rows=(12,3,8) if field else (22,6,16)
    along=count*across
    t,u=np.meshgrid(np.linspace(0.,1.,rows+1),np.linspace(0.,1.,along+1),indexing='ij')
    h=u*2.-1.
    a=(u+.015*np.sin(24*u+3*t)+.012*np.sin(18*u-4.5*t)+.006*np.sin(46*u+2*t))*count
    q=(a%1)
    crest=np.sin(np.pi*q)
    phase=h*12+.65*np.sin(h*8)
    parting=np.tanh((h-part)*5)
    # Make latitude the independent variable, including the turn of the
    # part. This keeps neighbouring locks ordered even across a deep wave.
    lat=lo+.05*np.sin(phase)+.023*np.cos(phase*1.6)+.014*np.sin(3*phase+.9)
    lat=lat*(1.-t)+hi*t
    v=(lat-lo)/(hi-lo)
    flow=np.sin(np.pi*v)
    sweep=.184*parting*flow
    if uid in {'visitor_artist','visitor_scientist_modern','journalist'}:
        sweep+=.249*flow*(-1 if uid=='visitor_artist' else 1)
        sweep+=.061*np.cos(h*2+9*v)*flow
    sweep+=.081*flow*np.sin(4.*v+parting*.82)
    sweep+=.014*np.sin(h*12-3*v)*flow
    x=.951*np.tanh(np.arctanh(.957*h)+sweep)
    w=np.sqrt(1-x*x)
    rxp=np.sin(lat)
    rzp=np.cos(lat)
    p=np.stack([rx*x,ry*w*rxp,rz*w*rzp+cz],axis=-1)
    normal=np.stack([x/rx,w*rxp/ry,w*rzp/rz],axis=-1)
    normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
    cover=ramp(1.,.84,abs(h))*ramp(0.,.16,t)*ramp(1.,.83,t)
    stripe=crest**1.7*(.50+.28*np.sin(phase*1.57+4*t))
    curl=.75*np.cos(phase*1.2+6*t)+.47*np.cos(phase*.82-4*t)
    elevation=lift*(.32+stripe+curl)*cover-.069*(1-cover)
    p+=normal*elevation[...,None]
    if uid=='visitor_artist':
        # The band crosses from ear to ear. Sink the hair below its ridge.
        p[...,1]-=.101*gauss(p[...,2]+.283+.153*p[...,0]**2,.091)
    tone=.84+.13*stripe+.069*np.cos(phase)+.044*np.sin(2*phase+7*t)+.033*np.sin(q*2*np.pi)
    if uid=='visitor_scientist_modern':
        tone+=.32*ramp(.40,.91,abs(h))
    rgb=tone[...,None]*swatch(color)
    if uid=='visitor_scientist_modern':
        rgb=mix(rgb,swatch('a09a91'),(.16+.118*np.sin(5*phase))*crest)
    ix=np.arange((along+1)*(rows+1)).reshape(rows+1,along+1)
    lt=ix[:-1,:-1].ravel()
    rt=lt+1
    lb=lt+along+1
    tri=np.vstack([np.stack((lt,rt,lb),axis=1),np.stack((rt,lb+1,lb),axis=1)])
    p=p.reshape(-1,3)+eye*[0,1,1]
    return p,tri,rgb.reshape(-1,3)


def portrait(uid, profile, model, landmarks, field):
    # Samples in the reflected Rigify bind frame, positive Z facing the camera.
    before=model.xyz.astype(float)
    p=before.copy()
    rgb=255*np.power(model.tint[:,:3]/65535.,1/2.2)
    original=rgb.copy()
    tags=model.tags
    eye=landmarks['DEF-eye.L']
    ex=abs(eye[0])
    origin=eye*[0,1,1]
    scale=np.clip((eye[1]-landmarks['DEF-chin'][1])/.660,.92,1.10)
    local=(before-origin)/scale
    x,y,z=local.T
    ax=np.abs(x)
    ex/=scale
    lip=((landmarks['DEF-lip.T.L'][1]+landmarks['DEF-lip.B.L'][1])*.5-eye[1])/scale
    female=uid in {'journalist','visitor_artist','archaeologist'}
    legacy=bool(np.any(tags==90))
    start,num,mid=components(local,model.faces)
    mx,my,mz=mid.T
    tight=(ax<.96)&(y> -1.34)&(y<1.23)&(z> -1.50)&(z<.54)
    scalp=(tags==119)&tight
    skin=tags==38
    tissue=skin&tight
    # In the older twelve casts brows share an alloy with facial hair. The
    # newer generation uses a separate vertex block directly after the eyes.
    if legacy:
        brow=scalp&(my>.025)&(my<.23)&(mz>.015)&(abs(mx)<.4)
        balls=tags==90
    else:
        if field:
            shell=(tags==95)&(abs(abs(mx)-ex)<.074)&(abs(my)<.055)&(abs(mz)<.16)
            balls=shell&(abs(ax-ex)<.17)&(abs(y)<.15)&(abs(z)<.16)
        else:
            balls=np.isin(model.joints[:,0],[model.bones.index('DEF-eye.L'),model.bones.index('DEF-eye.R')])
        brow=(tags==95)&(~balls)&(my>.033)&(my<.155)&(mz>.021)&(abs(mx)<.41)&(rgb[:,0]<126)&(ax<.41)
        # Some helmets and glasses cross the same region. Keep the brow
        # adjustment on the initial MPFB brow block only.
        if balls.any():
            lo=np.flatnonzero(balls)[0]
            hi=np.flatnonzero(scalp)
            hi=hi[hi>lo]
            brow&=(start>=lo)&(start<(hi[0] if len(hi) else lo+(3800 if field else 11772)))
    hair=scalp&~brow
    beard=hair&(my<-.21)&(mz>-.135)
    tache=beard&(my>-.49)&(mz>.06)&(abs(mx)<.27)
    whiskers=np.zeros(len(x),bool)
    if not legacy:
        # Positive identification of the 17 extra grey locks, when present.
        if uid in {'great_person','guru','apostle','visitor_writer','visitor_merchant','persian_immortal'}:
            whiskers=(tags==95)&(my<-.49)&(my>-.95)&(abs(mx)<.47)&(mz>-.16)&(mz<.29)&(num==70 if not field else ((num>3)&(num<24)))
            if field:
                whiskers&=np.linalg.norm(rgb-swatch(profile.hair),axis=1)<36
            # Hair follows the head directly, in contrast to collar and hood.
            whiskers&=model.joints[:,0]==model.bones.index('DEF-spine.006')
            hair|=whiskers
            beard|=whiskers
    locks=hair&~beard
    region=tissue|brow|hair
    face=region&(z>-.30)&(y>-.93)&(y<.60)
    front=ramp(-.29,.09,z)*ramp(-1.,-.66,y)
    age=np.clip((profile.age-27.)/50,0.,1.)
    tension=profile.lid/10
    smile=profile.smile/10
    brow_angle=profile.brow/10
    jaw=profile.jaw/10
    cheek=profile.cheek/10
    nose=profile.nose/10
    # Bone-space sculpt fields keep the upper lip, beard and chin moving as
    # one surface. No motion channel modification or transfer of weights.
    dx,dy,dz=np.zeros((3,len(p)))
    jaw_area=gauss(y+.53,.209)*ramp(.03,.26,ax)*ramp(.60,.43,ax)
    cheek_pad=gauss(ax-.282,.117)*gauss(y+.189,.104)
    eye_arc=gauss(ax-ex,.092)*gauss(y+.01,.056)
    nose_bridge=gauss(x,.059)*gauss(y+.137,.131)
    nose_tip=gauss(x,.071)*gauss(y+.237,.077)
    chin=gauss(x,.193)*gauss(y+.583,.105)
    corners=gauss(ax-.137,.061)*gauss(y-lip,.060)
    lipfield=gauss(x,.137)*gauss(y-lip,.070)
    ridge=gauss(ax-ex,.131)*gauss(y-.094,.052)
    dx+=x*.165*jaw*jaw_area
    dx+=np.sign(x)*cheek_pad*(.036*cheek-.011*age)
    dz+=.053*cheek*cheek_pad+.027*jaw*chin+.012*chin
    dy+=chin*(.042*(-jaw if female else -.54*jaw)-.024*age)
    dx+=.108*nose*x*nose_tip
    dz+=nose*(.034*nose_bridge+.046*nose_tip)
    dy-=nose*.029*nose_tip
    dy+=corners*((.015 if smile>0 else .012)*smile-.001-.003*age+.002*np.sign(x))
    dx+=x*(.117*smile+.022*jaw)*lipfield
    dz+=.008*lipfield+.011*smile*corners
    # Accent the upper eyelid without shrinking the cornea or changing the
    # lid seam. Aim for intent in soldiers and curiosity in the civilian set.
    dy-=(y+.012)*eye_arc*(.05+.136*tension if not legacy else .064*tension-.043)
    dy+=.010*ramp(ex-.06,ex+.1,ax)*eye_arc*brow_angle
    brow_shape=(.017*brow_angle*np.clip((ax-ex)/.15,-1,1)-
                .005*tension+.004*np.sign(x)*(1.-abs(brow_angle))+
                .012*gauss(ax-.252,.062)*(1. if female else .35))
    dy+=ridge*brow_shape
    dz+=ridge*(.014*brow_angle-.007*smile)
    dy+=cheek_pad*(.023*smile-.019*age)
    dz-=.026*age*gauss(y+.284,.138)*gauss(ax-.314,.09)
    delta=np.stack((dx,dy,dz),axis=1)
    p[face]+=scale*delta[face]*front[face,None]

    # Start from the baked skin, retaining the freckles, knuckle shading and
    # warm/cool variation. The source swatches differ by atlas and exporter.
    sampling=tissue&(ax<.27)&(y>.169)&(y<.365)&(z>.015)
    if sampling.sum()<8:
        sampling=tissue&(ax<.39)&(abs(y)<.32)&(z>0.)
    if sampling.sum():
        base=np.median(rgb[sampling],axis=0)
        rgb[skin]*=np.clip(swatch(profile.skin)/np.maximum(base,1),.74,1.38)**.65
    paint=tissue&(z>-.18)
    front=ramp(-.145,.045,z)
    # Soft cheek highlights and a warm outer cheek. Preserve different skin
    # values on each character, including shadowed hoods and military helmets.
    tint=(.048+.038*smile)*cheek_pad
    tint+=.065*nose_bridge+.035*chin-.08*gauss(ax-.066,.035)*gauss(y+.25,.019)
    tint-=(.069+.098*age)*gauss(ax-.204,.1)*gauss(y+.075,.024)
    tint-=(.021+.152*age)*gauss(ax-.14,.018)*gauss(y+.326,.062)
    tint-=.091*gauss(ax-.115,.094)*gauss(y-.049,.025)
    tint+=.049*gauss(x,.155)*gauss(y-.165,.063)
    tint-=.11*gauss(ax-.112,.079)*gauss(y+.461,.025)
    rgb[paint]*=(1+(tint*front)[paint,None])
    blush=gauss(ax-.284,.088)*gauss(y+.168,.062)
    rgb[paint]+=blush[paint,None]*front[paint,None]*[7,-1,0]
    # Precisely darken the upper lash margin. A broad dark stripe across the
    # socket becomes a black bar when seen on the game board.
    ease=gauss(ax-ex,.061)
    arch=.031-.040*((ax-ex)/.11)**2-(.003 if female else .012)
    lashes=gauss(y-arch,.011)*ease*ramp(.061,.096,z)
    rgb[paint]*=(1-lashes[paint,None]*(.29 if female else .19))
    lips=gauss(y-lip,.030)*gauss(x,.092)
    lipcolor=swatch('aa5149' if female else '8d4a39')*(swatch(profile.skin)[0]/190)**.7
    rgb[paint]=mix(rgb[paint],lipcolor,(lips*front)[paint]*(.412 if female else .22))
    line=gauss(y-lip-.005,.007)*gauss(x,.112)
    rgb[paint]*=(1-(line*front)[paint,None]*.26)
    if age>.36:
        crow=gauss(y+.028+.155*(ax-.281),.009)*gauss(ax-.291,.032)
        crow+=.6*gauss(y+.05+.327*(ax-.292),.009)*gauss(ax-.306,.032)
        forehead=gauss(x,.18)*(gauss(y-.147-.19*x*x,.013)+.58*gauss(y-.192-.23*x*x,.012))
        rgb[paint]*=1-((.23*crow+.10*forehead)*front*age)[paint,None]

    # Brows in the old and new bakes are separate brushes and must be
    # repositioned with their own arch, never darkened across the whole lid.
    hair_tone=swatch(profile.hair)
    if brow.any():
        target=hair_tone*(.55 if profile.grey>5 else .77)
        rgb[brow]=mix(rgb[brow],target,.63)
        if female:
            rgb[brow]*=1.08
            y0=np.median(y[brow])
            p[brow,1]-=.28*scale*(y[brow]-y0)
        else:
            rgb[brow]*=.96 if profile.brow>=5 else 1.

    # Hairline paint lies on the cranial skin. This closes gaps between
    # compressed hair ribbons while leaving eyelids, ears and headwear alone.
    if profile.cut!='bald':
        hairline=.357-.137*ramp(.20,.46,ax)-.21*ramp(.015,-.34,z)-.213*ramp(-.47,-.86,z)
        hairline+=.025*np.sin(x*12+.7)+.014*np.sin(x*29-2)+.03*age
        if profile.cut in {'bob','wave','scholar','curl','professor','crop','rocker'}:
            hairline-=.042 if not legacy else .012
        marker=ramp(hairline-.034,hairline+.026,y)
        marker*=1-.91*gauss(ax-.49,.064)*gauss(y+.14,.159)*gauss(z+.24,.135)
        streak=.74+.104*np.cos(x*86+9*y+z*12)+.092*np.sin(y*71+z*20)
        rgb[tissue]=mix(rgb[tissue],streak[tissue,None]*hair_tone,marker[tissue])

    if legacy and profile.beard>0:
        # The older strand patches stop below the jaw. Stipple the skin in
        # the gap between moustache and beard, tapering up to both sideburns.
        u=np.minimum(ax/.43,1.)
        v=lip-.082+.153*u+.079*u**3+.012*np.sin(x*27)
        coverage=ramp(v+.031,v-.047,y)*ramp(-.33,-.105,z)*ramp(-.81,-.59,y)
        coverage*=1-.96*gauss(x,.092)*gauss(y-lip,.061)
        na=.80+.19*np.cos(x*116+y*63)+.13*np.sin(x*151-y*47)
        fill=.48+.026*profile.beard
        rgb[tissue]=mix(rgb[tissue],na[tissue,None]*hair_tone,fill*coverage[tissue])
    discard=np.zeros(len(p),dtype=bool)
    if hair.any():
        # Replace the all-purpose beard with the grooming of the turnaround.
        # Cut entire spline components so no open slivers remain.
        if uid in {'visitor_scientist_modern','rockband','janissary','wuju_guard','pikeandshot','roman_legion'}:
            candidates=(tags==119)&(my<-.215)&(mz>-.415)&(my>-.97)
            candidates&=((num!=63)&(num!=77)) if not field else True
            if uid in {'rockband','janissary','wuju_guard','pikeandshot'}:
                candidates&=~((mz>.055)&(my>-.49)&(abs(mx)<.27))
            discard|=candidates
        if profile.cut in {'crew','crop','helmet'} and not legacy:
            # Hair peeking through fitted steel, goggles and contemporary caps.
            strands=(tags==119)&(my>-.57)&(my<.72)&(abs(mx)>.31)&(mz<-.045)&(mz>-.87)
            strands&=(num<22 if field else num==63)
            if field:
                band=np.flatnonzero((tags==119)&(my<-.38)&(num>29)&(abs(mx)<.11))
                if band.size:
                    strands&=start<band[0]
            if profile.cut=='crop':
                strands|=(tags==119)&(my>-.55)&(mz<.08)&(num<22 if field else num==63)
            discard|=strands
        beard_area=beard&~discard
        if beard_area.any():
            long=profile.beard/10
            drape=ramp(-.428,-.829,y)*(.58+.42*gauss(x,.107))
            extension=.184*long*drape
            p[beard_area,1]-=scale*extension[beard_area]
            p[beard_area,0]*=1-(.22*max(0,long)+.044*age)*drape[beard_area]
            p[beard_area,2]+=scale*(.12*extension[beard_area]+.024*smile*corners[beard_area])
            if uid=='visitor_writer':
                p[beard_area,0]*=1-.29*drape[beard_area]
        # Sculpt broad waves from individual curls. Apply a low-pass filter
        # on each isolated ribbon before changing the silhouette of the group.
        coarse=profile.cut in {'bob','curl','wave','braid','scholar','rocker','professor'}
        if not field:
            ease_fibres(p,model.faces,locks&~discard,.285 if coarse else .145)
        lock_area=locks&~discard
        crown=ramp(.15,.77,y)
        side=ramp(.334,.733,ax)
        mass={'crew':.156,'crop':.137,'helmet':.093,'hood':.025,'neat':.056,'bob':.079,
              'wave':.066,'curl':.037,'rocker':.018,'professor':.112,'scholar':.088,
              'braid':.048,'band':.022,'elder':.027}.get(profile.cut,.03)
        p[lock_area,0]*=1-mass*side[lock_area]
        p[lock_area,1]-=scale*(mass*.74*crown)[lock_area]
        if coarse and not legacy:
            swoop=.037*np.sin(5*y+2*z)*ramp(.13,.55,ax)
            sweep=.063*gauss(y-.42,.27)*ramp(-.3,.023,z)
            if profile.cut=='scholar':
                sweep*=-.67
                # The writer's hair is tied back under the pin.
                tuck=ramp(.255,.559,ax)*ramp(.247,-.342,y)
                p[lock_area,2]-=.181*scale*tuck[lock_area]
                p[lock_area,0]*=1-.13*tuck[lock_area]
            if profile.cut=='bob':
                swoop+=.031*np.sin(y*9-.6)*ramp(.245,.58,ax)
                sweep+=.053*gauss(y-.44,.22)
            if profile.cut=='professor':
                slick=ramp(-.42,.22,z)*ramp(.075,.59,y)
                p[lock_area,2]-=.122*scale*slick[lock_area]
            p[lock_area,0]+=scale*(np.sign(x)*swoop+sweep)[lock_area]
            p[lock_area,2]+=scale*(.034*np.sin(6*y+1.5*x)*ramp(.34,.58,ax))[lock_area]
        sample=locks if locks.sum()>14 else hair
        median=np.maximum(np.median(rgb[sample],0),8.)
        rgb[hair]*=np.clip(hair_tone/median,.53,1.84)**.46
        # Subtle highlights follow the wave, with selective greying at the
        # temples and chin instead of desaturating the entire hair mass.
        strand_phase=x*45-y*7+z*30+np.sin(9*y)*1.7
        rib=.094*np.cos(strand_phase)+.070*np.cos(strand_phase*1.81)
        rgb[hair]*=(.925+rib[hair,None]+.083*crown[hair,None])
        silver=(profile.grey/10)**1.42*(.39*gauss(y-.02,.27)*ramp(.25,.47,ax)+
                .15*gauss(y+.571,.14)+.155*np.power(np.maximum(0,np.cos(strand_phase)),4))
        rgb[hair]=mix(rgb[hair],swatch('b8aca0'),silver[hair])
        if profile.cut=='elder':
            rgb[hair]*=.87
        if profile.cut=='rocker':
            rgb[tache]*=.78

    if not field:
        # The two bakes have different corneal radii. Read the pupil centroid
        # in the bind pose so that the iris and highlight keep following the
        # original eye rotations, including an interrupted attack or blink.
        for side in ('L','R'):
            which='DEF-eye.'+side
            center=landmarks[which]
            mask=balls&(model.joints[:,0]==model.bones.index(which))
            sel=np.where(mask)[0]
            if not len(sel):
                raise ValueError(f'{uid}: missing eyeball {side}')
            rel=before[sel]-center
            col=original[sel]
            dark=(col[:,0]<39)&(rel[:,2]>.058)
            if not dark.any():
                continue
            light=(col[:,0]>179)&(rel[:,2]>.067)&(np.linalg.norm(rel[:,:2],axis=1)<.036)
            centre=rel[dark].mean(0)[:2]
            dxy=rel[:,:2]-centre
            radius=np.linalg.norm(dxy,axis=1)
            edge=np.percentile(radius[dark],97)
            r=radius/max(.024,edge)
            inside=(rel[:,2]>.045)&(r<1.06)&~light
            # Dark inner pupil, warm lower ring, cooler limbal edge.
            fleck=np.sin(37*np.arctan2(dxy[:,1],dxy[:,0]))
            iris=swatch(profile.iris)
            reflect=np.clip(1.-.32*dxy[:,1]/edge+.081*fleck,.52,1.43)
            target=mix(np.array([14,10,9]),reflect[:,None]*iris,ramp(.41,.61,r))
            target=mix(target,np.array([33,22,19]),ramp(.67,.96,r))
            rgb[sel[inside]]=mix(col[inside],target[inside],.61)
            if light.any():
                cluster=sel[light]
                pos=p[cluster].mean(0)
                p[cluster,:2]=pos[:2]+(p[cluster,:2]-pos[:2])*1.56
                rgb[cluster]=[255.,247.,227.]
            shift=np.array([-.0008*np.sign(center[0]),.0021 if female else .0011])
            if legacy:
                shift[0]-=.44*centre[0]
            p[sel,:2]+=shift
            # Ease contrast towards the rim. This avoids two bright white
            # dots when the portrait is viewed at lower pixel densities.
            sclera=(r>1.08)&~light
            rgb[sel[sclera]]*=.92 if female or legacy else .96
    changed=np.any(np.abs(p-before)>1e-8,axis=1)
    active=model.faces[changed[model.faces].any(1)&~discard[model.faces].any(1)]
    keep_winding(before,p,active)
    model.xyz[:]=p
    normals(model,before,changed)
    changed_tint=np.any(np.abs(rgb-original)>1e-6,axis=1)
    model.tint[changed_tint,:3]=np.rint(65535*np.clip(rgb[changed_tint]/255,0,1)**2.2).astype(np.uint16)
    result={'shape':int(changed.sum()),'paint':int(changed_tint.sum()),
            'skin':int(tissue.sum()),'hair':int(hair.sum()),'brow':int(brow.sum()),
            'cut':int(discard.sum())}
    return discard,result


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('dest',type=Path)
    parser.add_argument('ids',nargs='*')
    parser.add_argument('--report',type=Path)
    args=parser.parse_args()
    if args.source.resolve()==args.dest.resolve():
        parser.error('Use a distinct output directory')
    book=profiles()
    report={}
    for uid in args.ids or book:
        if uid not in book:
            parser.error(f'Unknown figure {uid}')
        report[uid]={}
        for tier in ('gallery','field'):
            rel=Path(tier)/(uid+'.glb')
            model=Model(args.source/rel)
            if tier=='gallery':
                landmarks=model.landmarks
            discard,entry=portrait(uid,book[uid],model,landmarks,tier=='field')
            sweep=swept_crown(uid,landmarks['DEF-eye.L'],tier=='field')
            model.save(args.dest/rel,discard,sweep)
            entry['triangles']=len(model.faces)
            report[uid][tier]=entry
    if args.report:
        args.report.write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(f'Applied {len(report)} portrait profiles to both tiers.')


if __name__=='__main__':
    main()
