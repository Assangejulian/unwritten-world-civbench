"""Tailor the packed Work R2 rigs in Blender and re-export their two game meshes.

Run in the private checkout with Blender -b --factory-startup --disable-autoexec
--python-exit-code 1 -P art-source/figures-r3/wardrobe.py -- [role ...]
The source projects and their embedded turnarounds are retained untouched.
"""
import sys
import os
from pathlib import Path
from math import pi, sin, cos, tau, exp
import bpy
import bmesh
import numpy as np
from mathutils import Vector as V
sys.path.insert(0, str(Path(__file__).resolve().parent))
from wardrobe_bake import bake, array

root = Path(os.getenv('CIV_WORK_R2','output/figures-r3')).resolve()
src = Path(os.getenv('CIV_WORK_GLB','output/work-r2-review-20261217')).resolve()
target = root/'wardrobe'
roles = ('journalist','surgeon','visitor_musician','visitor_artist','visitor_scientist_modern',
         'apostle','visitor_writer','visitor_engineer','visitor_merchant','visitor_scientist',
         'visitor_scientist_renaissance','envoy','rockband','guru','archaeologist','naturalist',
         'inquisitor','great_person','militaryengineer')
head = 'DEF-spine.006'
chest = 'DEF-spine.003'
hip = 'DEF-spine'
X,Y,Z = V((1,0,0)),V((0,1,0)),V((0,0,1))


def rgb(value):
    return np.array([int(value[i:i+2],16)/255 for i in [0,2,4]])**2.2


def ease(x):
    x = np.clip(x,0,1)
    return x*x*(3-2*x)


def coat_weight(p):
    z = p[2]
    for i,(bottom,top) in enumerate([(.968,1.075),(1.075,1.17),(1.17,1.29)]):
        if z < top:
            factor=float(ease((z-bottom)/(top-bottom)))
            return {hip if not i else hip+'.%03d'%i:1-factor, hip+'.%03d'%(i+1):factor}
    return {chest:1}


class Piece:
    """A continuous pattern cut from the master in normalized rest coordinates."""
    def __init__(self,name):
        self.obj=objects[name]
        self.mesh=self.obj.data
        self.v=array(self.mesh.vertices,'co',3).astype(float)/K
        self.color=self.mesh.color_attributes.get('Color')
        self.c=array(self.color.data,'color',4) if self.color else None
        self.remove=np.zeros(len(self.v),bool)
        self.name=name

    def parts(self):
        indices=list(range(len(self.v)))
        def find(i):
            while indices[i]!=i:
                indices[i]=indices[indices[i]]
                i=indices[i]
            return i
        for e in self.mesh.edges:
            a,b=e.vertices
            indices[find(a)]=find(b)
        groups={}
        for i in range(len(indices)):
            groups.setdefault(find(i),[]).append(i)
        return [np.asarray(g) for g in groups.values()]

    def dye(self,ix,hexcolor,fraction=1,texture=.15):
        if not len(self.c[ix]):return
        old=self.c[ix,:3]
        value=old.mean(axis=1,keepdims=True)
        detail=np.clip((value/max(.003,float(np.mean(value))))**texture,.58,1.45)
        self.c[ix,:3]=old*(1-fraction)+rgb(hexcolor)*detail*fraction

    def apply(self):
        self.obj['r3']=True
        self.mesh.vertices.foreach_set('co',np.asarray(self.v*K,'f').ravel())
        if self.c is not None:
            self.color.data.foreach_set('color',np.clip(self.c,0,1).astype('f').ravel())
        if self.remove.any():
            bm=bmesh.new()
            bm.from_mesh(self.mesh)
            bmesh.ops.delete(bm,geom=[v for v in bm.verts if self.remove[v.index]],context='VERTS')
            bm.to_mesh(self.mesh)
            bm.free()
        self.mesh.update()


class Trim:
    """Small sewn, carved and chased elements skinned in the same armature."""
    def __init__(self):
        self.pos=[];self.col=[];self.weights=[];self.faces=[]

    def grid(self,n,m,patch,color,bone,wrap=True,reverse=False):
        start=len(self.pos)
        w=m if wrap else m+1
        for i in range(n+1):
            for j in range(w):
                u,t=i/n,j/m
                p=V(patch(u,t))
                self.pos.append(p*K)
                self.col.append(rgb(color) if isinstance(color,str) else color(u,t))
                self.weights.append({bone:1} if isinstance(bone,str) else bone(p))
                if i<n and j<m:
                    a=start+i*w+j;b=start+i*w+(j+1)%w
                    quad=(a,b,b+w,a+w)
                    self.faces.append(quad[::-1] if reverse else quad)

    def oval(self,center,radius,color,bone,n=12,basis=(X,Y,Z)):
        p=V(center);a,b,c=basis
        def patch(u,t):
            theta=(u-.5)*(pi-.005)
            return p+a*(radius[0]*cos(theta)*cos(t*tau))+b*(radius[1]*cos(theta)*sin(t*tau))+c*(radius[2]*sin(theta))
        self.grid(max(4,n//2),n,patch,color,bone)

    def cord(self,points,r,color,bone,sides=7):
        points=[V(p) for p in points];axes=[]
        for i,o in enumerate(points):
            axis=(points[min(len(points)-1,i+1)]-points[max(0,i-1)]).normalized()
            b=axes[-1][0] if axes else (Z if abs(axis.z)<.79 else X)
            v=axis.cross(b).normalized()
            axes.append((v.cross(axis).normalized(),v))
        def patch(u,t):
            j=round(u*(len(points)-1));a,b=axes[j]
            size=r(u) if callable(r) else r
            return points[j]+(a*cos(t*tau)+b*sin(t*tau))*size
        self.grid(len(points)-1,sides,patch,color,bone)

    def ring(self,p,a,b,r,color,bone,n=28):
        self.cord([V(p)+a*cos(tau*i/n)+b*sin(tau*i/n) for i in range(n+1)],r,color,bone)

    def panel(self,lines,color,bone,steps=5):
        def patch(s,t):
            q=s*(len(lines)-1);j=min(int(q),len(lines)-2);f=q-j
            i0=V(lines[j][0]).lerp(V(lines[j][1]),t)
            i1=V(lines[j+1][0]).lerp(V(lines[j+1][1]),t)
            return i0.lerp(i1,f)
        self.grid((len(lines)-1)*steps,3,patch,color,bone,False)

    def finish(self):
        if not self.pos:return
        mesh=bpy.data.meshes.new('Atelier tailoring')
        mesh.from_pydata(self.pos,[],self.faces);mesh.update()
        ob=bpy.data.objects.new('Atelier details',mesh)
        bpy.context.collection.objects.link(ob);ob.parent=rig;ob['r3']=True
        color=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
        rgba=np.ones((len(self.pos),4),'f');rgba[:,:3]=self.col
        color.data.foreach_set('color',rgba.ravel())
        material=bpy.data.materials.new('Embroidery and enamel');material.use_nodes=True
        node=material.node_tree.nodes.new('ShaderNodeVertexColor');node.layer_name='Color'
        shader=material.node_tree.nodes.get('Principled BSDF')
        material.node_tree.links.new(node.outputs['Color'],shader.inputs['Base Color'])
        shader.inputs['Roughness'].default_value=.64
        mesh.materials.append(material)
        groups={}
        for i,weights in enumerate(self.weights):
            for name,v in weights.items():
                if v<.00001:continue
                if name not in groups:groups[name]=ob.vertex_groups.new(name=name)
                groups[name].add([i],float(v),'REPLACE')
        mod=ob.modifiers.new('Rigify deform','ARMATURE')
        mod.object=rig;mod.use_deform_preserve_volume=True
        mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),dtype=bool))
        mesh.update()


def tailor_hat():
    if role not in ('visitor_artist','visitor_musician','apostle','visitor_scientist_modern'):
        return
    h=Piece('Headwear')
    h.obj.hide_render=True
    h.obj.hide_set(True)
    if role=='visitor_musician':
        # Pleated velvet bonnet, a curled ostrich plume, and pin.
        def cap(u,t):
            a=t*tau
            w=.122+.040*sin(pi*min(1,u*1.43))-.1218*ease((u-.60)/.40)+.005*cos(13*a)*sin(u*pi)
            return (w*sin(a)+.037*u,-.039-w*1.086*cos(a),1.684+.104*sin(1.52*u)+(.031*sin(a+.36)+.008*cos(4*a)*u)*(1-u))
        trim.grid(16,56,cap,lambda u,t:rgb('434f2c')*(.92+.19*cos(t*tau*13)),head)
        for z,r,c in ((0,.016,'243625'),(.015,.005,'c5964e'),(-.009,.003,'e3bd63')):
            trim.cord([V(cap(0,j/44))+Z*z for j in range(45)],r,c,head)
        def plume(u):
            return V((-.104-.262*u,-.115+.142*u,1.667+.137*sin(pi*u*.97)+.019*u))
        for side in (1,-1):
            def feather(u,t):
                v=(plume(min(1,u+.005))-plume(max(0,u-.005))).normalized()
                p=plume(u)
                return p+v.cross(Y).normalized()*(side*.038*t*(sin(u*pi)**.53)*(.93+.07*cos(29*u*pi)))+v*(.029*t*sin(u*pi))+Y*(t*.008)
            trim.grid(38,4,feather,lambda u,t:rgb('f5dfa5')*(.72+.27*t+.08*cos(36*u*pi)),head,False,side<0)
        trim.cord([plume(j/28) for j in range(29)],lambda u:.004*(1-.86*u),'b38146',head)
        trim.oval(plume(0),(.023,.021,.023),'d9a84b',head)
        trim.oval(plume(0)-Y*.017,(.013,.01,.013),'912c23',head)
    elif role=='visitor_artist':
        # A linen caul behind the hairline with a crossed gold lattice.
        def net(u,t):
            a=t*tau
            rad=cos((u-.5)*pi)
            return (.129*rad*sin(a),.024-.103*rad*cos(a)+.032*(1-u),1.514+.253*u)
        trim.grid(18,36,net,lambda u,t:rgb('e9ce9e')*(.93+.07*cos(30*tau*t+2*u)),head)
        for direction in (-1,1):
            for j in range(11):
                trim.cord([net(u/17,j/11+direction*u/66) for u in range(1,17)],.0025,'ac7130',head,5)
        trim.cord([(.116*cos(a),-.059-.015*sin(a),1.598+.158*sin(a)) for a in np.linspace(0,pi,33)],.010,'be843b',head)
    elif role=='apostle':
        # Gold circlet with laurels replaces a cylindrical mitre.
        for z,r in [(1.677,.011),(1.694,.004),(1.661,.004)]:
            trim.ring((0,-.042,z),.117*X,.142*Y,r,'d9ab51',head)
        for j in range(18):
            a=tau*j/18
            trim.oval((.12*sin(a),-.042-.143*cos(a),1.686),(.011,.011,.021),'edc778',head,8)
        trim.oval((0,-.193,1.678),(.017,.009,.021),'86422a',head)
    else:
        # Anchor the spectacles to the eye centres rather than the brim.
        eye=db['DEF-eye.L'].head_local/K
        z=eye.z;dx=max(.033,eye.x);y=eye.y-.038
        for side in (-1,1):
            trim.ring((dx*side,y,z),X*.029,Z*.024,.0035,'3e2c21',head)
            trim.cord([(.061*side,y,z+.006),(.079*side,y+.025,z+.006),(.085*side,-.036,z-.004)],.0031,'48311c',head)
            trim.oval((.065*side,y,z+.006),(.005,.004,.005),'d2ac67',head,8)
        trim.cord([(-.009,y,z+.006),(0,y-.004,z+.009),(.009,y,z+.006)],.003,'48311c',head)


def cloth():
    formal=role in ('journalist','visitor_scientist_modern','visitor_artist','visitor_engineer',
                    'visitor_writer','visitor_merchant','archaeologist','rockband','visitor_scientist_renaissance')
    # Remove a generic rolled collar, hanging bib or sword belt where the
    # coat should have a flat front. Preserve straps leading to the satchel.
    belt=Piece('Belt and travelling equipment')
    for g in belt.parts():
        a=belt.v[g];cx,cy,cz=a.mean(0);h=np.ptp(a[:,2])
        if formal and a[:,2].min()>1.31 and h<.17:
            belt.remove[g]=True
        if g[0]<1060 and role in ('visitor_artist','visitor_scientist_modern','visitor_writer','rockband'):
            belt.remove[g]=True
        if role=='journalist' and g[0]<936:
            belt.dye(g,'906442',.95)
        if role=='visitor_musician' and a[:,2].min()>1.31:
            belt.remove[g]=True
    if belt.remove.all():
        belt.obj.hide_render=True
        belt.obj.hide_set(True)
    else:
        belt.apply()
    faces=objects.get('Facings and embroidery')
    if faces:
        cut=Piece(faces.name)
        for g in cut.parts():
            v=cut.v[g];x,y,z=v.T
            if role in ('visitor_scientist_modern','journalist','visitor_artist','visitor_musician'):
                if role!='visitor_artist' or z.max()>1.1 or len(g)<90:
                    cut.remove[g]=True
                else:
                    cut.v[g,0]*=1+.115*ease((1.055-z)/.29)
                    cut.v[g,1]*=1+.095*ease((1.055-z)/.29)
                    cut.dye(g,'952a18' if len(g)>250 else 'd49a51')
            elif role=='visitor_writer' and z.min()>1.21:
                cut.remove[g]=True
            elif role=='surgeon' and z.max()<1.09:
                cut.v[g,1]*=.91
                cut.dye(g,'652a22' if len(g)>250 else '8b5640')
        if cut.remove.all():
            cut.obj.hide_set(True);cut.obj.hide_render=True
        else:cut.apply()
    base=Piece('Tailored coat')
    for g in base.parts():
        x,y,z=base.v[g].T;lo,hi=z.min(),z.max()
        if role in ('journalist','visitor_scientist_modern') and g[0]>=3264 and lo>1.063:
            base.remove[g]=True
        if role in ('journalist','visitor_scientist_modern','surgeon','visitor_musician','visitor_artist') and hi<1.07:
            # Keep the waist fixed. Less cloth at the back prevents a
            # ballooned outline when both femurs rotate during kneeling.
            mode=role
            f=ease((1.055-z)/.29)
            depth={'surgeon':.105,'journalist':.125,'visitor_artist':-.065,'visitor_musician':.088,'visitor_scientist_modern':.18}[mode]
            width={'surgeon':.06,'journalist':.074,'visitor_artist':-.115,'visitor_musician':.075,'visitor_scientist_modern':.126}[mode]
            base.v[g,1]+=-depth*(y+.021)*f*(1+.46*np.tanh(15*y))
            base.v[g,0]*=1-width*f
            if role=='surgeon':
                base.v[g,2]-=.021*f
                if g[0]>4613:base.dye(g,'773426' if len(g)>650 else '79402b',.76)
                else:base.dye(g,'a37d57',.8)
            if role=='journalist':
                base.v[g,2]-=.104*f
                base.dye(g,'af8050' if len(g)>1000 else '97704a',.87,.46)
            if role=='visitor_scientist_modern':
                base.v[g,2]-=.044*f
                base.dye(g,'d8d2c5' if len(g)>900 else 'c6beaf',.95,.37)
            if role=='visitor_musician':
                a=np.arctan2(x,-y-.02);ridges=np.cos(16*a+.27*z)
                base.v[g,0]*=1+f*.042*ridges
                base.v[g,1]*=1+f*.042*ridges
                if len(g)>900:
                    base.dye(g,'424623',.94,.56)
                    filigree=(np.cos(17*a+z)>.91)&(z>.727)&(z<.934)
                    base.c[g[filigree],:3]=rgb('ac873f')*(.61+.29*np.cos(36*z[filigree,None]))
                elif len(g)>300:base.dye(g,'bc964f',.91)
            if role=='visitor_artist':
                a=np.arctan2(x,-y-.02)
                base.v[g,0]*=1+.032*np.cos(16*a)*f
                base.v[g,1]*=1+.032*np.cos(16*a)*f
                if len(g)>900:
                    base.dye(g,'a3361e',.97,.71)
                    band=(z<.241)&(z>.19)
                    base.c[g[band],:3]=rgb('c28238')*(.72+.23*np.cos(23*a[band,None]))
                else:base.dye(g,'cb9040',.88)
        elif g[0]==0:
            if role=='journalist':base.dye(g,'b38a60',.84,.4)
            if role=='visitor_scientist_modern':base.dye(g,'dfd9cc',.97,.42)
            if role=='visitor_musician':base.dye(g,'3b4124',.83,.44)
        elif g[0]==2376 and role in ('journalist','visitor_scientist_modern','visitor_artist'):
            base.dye(g,'ece1c8',.92)
    base.apply()
    legs=Piece('Sleeves and trousers')
    for g in legs.parts():
        x,y,z=legs.v[g].T;lo=z.min();hi=z.max()
        is_leg=hi<1.0
        if not is_leg:
            if role=='visitor_scientist_modern':
                legs.dye(g,'dbd5c9',.97,.34)
            if role=='journalist':
                legs.dye(g,'b58d61',.91,.52)
            if role=='visitor_artist':
                a=ease((1.30-z)/.14)
                if len(g)>300:legs.dye(g,'ebce9c',.89,.5)
            if role=='visitor_musician':legs.dye(g,'424928' if len(g)>290 else 'b98c43',.87,.46)
            continue
        # Give each role a recognisable ankle and footwear profile.
        side='L' if x.mean()>0 else 'R'
        ankle=np.array(db['DEF-foot.'+side].head_local)/K
        knee=np.array(db['DEF-shin.'+side].head_local)/K
        if role=='journalist':
            if hi<.21 and lo>.052:
                legs.remove[g]=True
            elif hi>.35:
                t=np.clip((z-ankle[2])/(knee[2]-ankle[2]),0,1)
                pivot=ankle[:2]+t[:,None]*(knee-ankle)[:2]
                offset=legs.v[g,:2]-pivot
                dist=np.maximum(.0001,np.linalg.norm(offset,axis=1))
                radius=.035+.018*t+.013*np.exp(-((t-.67)/.18)**2)
                if lo<.25:
                    legs.v[g,:2]=pivot+offset*(radius/dist)[:,None]
                    legs.v[g,2]-=.025*(1-t)**4
                legs.dye(g,'bc8a66',.98,.18)
            elif lo<.02:
                back=ease((y+.174)/.165)
                legs.v[g,0]=ankle[0]+(x-ankle[0])*(.82-.12*back)
                legs.v[g,1]=ankle[1]+(y-ankle[1])*.90
                legs.v[g,2]=-.013+(z+.013)*(.81-.12*back)+.031*back
                legs.dye(g,'41291c' if len(g)>165 else '533321',.96)
        elif role in ('visitor_scientist_modern','visitor_musician','visitor_artist','visitor_writer','apostle','rockband'):
            if hi<.21 and lo>.052 and role in ('visitor_scientist_modern','visitor_musician','rockband'):
                legs.remove[g]=True
            if hi>.35:
                if role in ('visitor_scientist_modern','rockband'):
                    c=ankle[:2]+np.clip((z-.08)/.41,0,1)[:,None]*(knee-ankle)[:2]
                    if lo<.25:
                        legs.v[g,:2]=c+(legs.v[g,:2]-c)*(.98+.42*ease((.29-z)/.18))[:,None]
                    legs.dye(g,'353332' if role=='visitor_scientist_modern' else '752420',.96)
                elif role=='visitor_musician':
                    legs.dye(g,'635433' if lo<.25 else '433622',.96,.42)
            if hi<.13:
                legs.v[g,0]=ankle[0]+(x-ankle[0])*.91
                legs.v[g,1]=ankle[1]+(y-ankle[1])*.94
                legs.dye(g,'31291f' if role in ('visitor_scientist_modern','rockband') else '54351e',.92)
        elif role=='surgeon' and hi>.35:
            if lo>.3:
                legs.v[g,0]=knee[0]+(x-knee[0])*.87
                legs.v[g,1]=knee[1]+(y-knee[1])*.91
            else:legs.dye(g,'684733',.87)
    legs.apply()


def accents():
    # Shaped lapels and point collar, custom rolled plackets and buttons.
    if role in ('journalist','visitor_scientist_modern'):
        press=role=='journalist'
        light='cdab7b' if press else 'eae3d6'
        for sign in (-1,1):
            def panel(lines,col):
                trim.panel([((a*sign,b,c),(d*sign,e,c)) for a,b,c,d,e in lines],col,coat_weight)
            panel([(.004,-.175,1.177,.010,-.176),(.03,-.195,1.31,.11,-.170),(.07,-.178,1.363,.133,-.149),(.09,-.146,1.386,.115,-.134)],light)
            panel([(.072,-.174,1.353,.143,-.157),(.066,-.148,1.397,.131,-.125),(.084,-.111,1.448,.112,-.092)],light)
            panel([(.028,-.192,1.346,.037,-.19),(.008,-.176,1.405,.079,-.162),(.007,-.142,1.448,.064,-.127)],'f6ebd7')
        trim.panel([((-.002,-.172,1.226),(.002,-.172,1.226)),((-.063,-.194,1.351),(.063,-.194,1.351)),
                    ((-.063,-.147,1.426),(.063,-.147,1.426))],'f1e8d0',coat_weight)
        if press:
            for side in ['L','R']:
                ankle=db['DEF-foot.'+side].head_local/K
                trim.oval((ankle.x,ankle.y+.019,.015),(.033,.032,.029),'422819','DEF-foot.'+side)
            for z,y in [(1.133,-.161),(1.225,-.168),(1.318,-.185),(.919,-.202),(.824,-.222),(.731,-.227)]:
                for i in (-1,1):
                    p=V((.068*i,y,z))
                    trim.oval(p,(.014,.010,.014),'59311e',hem_weight,10)
                    trim.oval(p-Y*.005,(.006,.003,.006),'a67b4e',hem_weight,8)
            trim.cord([(.065,-.165,1.091),(.066,-.176,1.235),(.079,-.193,1.316)],.0022,'876440',coat_weight)
        else:
            def tie(z,w,y):
                return ((-w,y,z),(w,y,z))
            trim.panel([tie(1.12,.002,-.17),tie(1.174,.026,-.175),tie(1.323,.014,-.199),
                        tie(1.377,.012,-.186),tie(1.40,.019,-.18)],'243348',coat_weight)
            trim.panel([((.072,-.176,1.202),(.151,-.141,1.202)),((.072,-.18,1.29),(.151,-.148,1.29))],
                       'c1b8a6',coat_weight)
            for dx in (0,.014):
                trim.cord([(.115+dx,-.169,1.283),(.115+dx,-.171,1.34)],.005,'353339',chest)
                trim.oval((.115+dx,-.171,1.337),(.006,.006,.006),'c7a057',chest,8)
            for z in (.965,1.072,1.168):
                trim.oval((-.009,-.193 if z<1 else -.171,z),(.011,.005,.011),'968c79',coat_weight)
    if role=='visitor_scientist_modern':
        for sign in (-1,1):
            for x0 in [.045,.130]:
                trim.cord([(sign*x0,-.19+.27*x0,.93),(sign*x0,-.204+.28*x0,.81)],.003,'aea998',hem_weight)
            trim.cord([(sign*.045,-.178,.93),(sign*.083,-.171,.925),(sign*.13,-.156,.93)],.005,'a39685',hem_weight)
        trim.cord([(0,-.19,1.03),(0,-.181,1.085),(0,-.173,1.19)],.004,'b3a68f',coat_weight)
    if role=='surgeon':
        for side in (-1,1):
            trim.oval((.092*side,-.173,1.027),(.011,.007,.011),'b98c4d',hip,10)
        # Weathered apron and asymmetrical folds under the sash.
        for i in range(6):
            p=(.126-.014*i,-.153-.005*i,1.073+.008*i)
            trim.oval(p,(.007,.006,.006),'815038',coat_weight,8)
    if role=='visitor_artist':
        for side in (-1,1):
            trim.cord([(.033*side,-.178,1.074),(.055*side,-.17,1.194),(.077*side,-.183,1.31),
                       (.097*side,-.161,1.373)],.008,'d49a47',coat_weight)
        for j in range(6):
            z=1.12+.038*j
            trim.oval((0,-.17-.021*ease((z-1.205)/.119),z),(.012,.009,.012),'e0b668',coat_weight,8)
        trim.cord([(.089*cos(a),-.058-.119*sin(a),1.427-.051*sin(a)) for a in np.linspace(0,pi,24)],
                  .005,'d1a149',chest)
    if role=='visitor_musician':
        # Retain the palm/neck anchors while exposing the rosette above the soundboard.
        m=Piece('Held lute L')
        groups=m.parts()
        plane=m.v[groups[2]];origin=V(plane.mean(0))
        normal=V(np.linalg.svd(plane-plane.mean(0),full_matrices=False)[2][-1])
        if normal.dot(V(m.v[groups[0]].mean(0))-origin)>0:normal=-normal
        center=V(m.v[groups[3]].mean(0))
        center+=normal*(.003-(center-origin).dot(normal))
        u=normal.orthogonal().normalized();v=normal.cross(u).normalized()
        bone='DEF-hand.L'
        trim.oval(center,(.059,.059,.003),'351b13',bone,24,(u,v,normal))
        for r in [.061,.070]:
            trim.ring(center+normal*.002,u*r,v*r,.0038,'713a17',bone)
        for j in range(8):
            a=j*pi/4;b=a+pi*.75
            trim.cord([center+normal*.007+.053*(u*cos(p)+v*sin(p)) for p in (a,b)],.002,'bc8447',bone,5)
        m.dye(groups[2],'c78b45',.82,.5)
        m.apply()



def outfit_fit():
    # Bind front details to the same local thigh blend as the tunic.
    if role=='visitor_artist':
        pal=Piece('Held palette L')
        # The R2 colour wells are horizontal. Tilt the outside edge upward and
        # toward the camera around the original left thumb contact, not the origin.
        from mathutils import Matrix
        rig.data.pose_position='POSE'
        bpy.context.scene.frame_set(1)
        bpy.context.view_layer.update()
        m=rig.pose.bones['DEF-hand.L'].matrix @ db['DEF-hand.L'].matrix_local.inverted()
        r=np.array(m.to_3x3())
        origin=pal.v[pal.parts()[0]].mean(0)-r.T @ np.array([.079,0,0])
        pal.v=(pal.v-origin)@r.T@np.asarray(Matrix.Rotation(.72,3,'X')).T@np.diag([1.32,1.27,1.26])@r+origin
        for g,c in zip(pal.parts(),['995629','c3421f','edb23a','894637','508053','346483','ebdba8']):
            pal.dye(g,c,.93)
        pal.apply()
        rig.data.pose_position='REST'
        bpy.context.scene.frame_set(1)
    if role in ('visitor_musician','surgeon','visitor_artist','journalist','visitor_scientist_modern'):
        # Rounded shoulder gussets bridge arm and chest as the clavicle rises.
        for side in [-1,1]:
            bone='DEF-upper_arm.'+('L' if side==1 else 'R')
            shoulder=db[bone].head_local/K
            fabric={'visitor_musician':'3f4522','surgeon':'a07a55','visitor_artist':'a12f19','journalist':'b99061','visitor_scientist_modern':'dbd5c9'}[role]
            def seam(p):
                w=.16+.71*float(ease((side*p.x-.098)/.114))
                return {bone:w,chest:1-w}
            trim.oval(shoulder-X*(.031*side)-Z*.020,(.092,.090,.087),fabric,seam,20)
    if role in ('visitor_artist','visitor_musician'):
        # Short pleated mantle covers the top of the armhole. Its two
        # forward edges meet the collar; the rest hangs behind the sleeves.
        dark=role=='visitor_musician'
        def drape(u,t):
            a=(.112+t*.776)*tau
            w=.087+(.198 if dark else .147)*u**.77
            w+=.008*cos(19*a+u*2)*u
            h=.091+.087*u**.9+.008*sin(15*a)*u
            return V((w*sin(a),-.036-h*cos(a),1.462-.129*u+.036*sin(a)**2*sin(pi*u)+.005*cos(a*6)*u))
        shade='46502a' if dark else 'ac5823'
        trim.grid(10,54,drape,lambda u,t:rgb(shade)*(.93+.11*cos(tau*t*13+u)),chest,False,True)
        trim.cord([drape(1,j/56) for j in range(57)],.005,'bc8f42',chest)
        for edge in (0,1):
            trim.cord([drape(j/15,edge) for j in range(16)],.004,'dfb257',chest)
        if dark:
            for sign in (-1,1):
                trim.panel([((sign*.102,-.152,1.368),(sign*.207,-.084,1.324)),
                            ((sign*.067,-.124,1.430),(sign*.213,-.072,1.393)),
                            ((sign*.067,-.038,1.470),(sign*.194,-.025,1.442)),
                            ((sign*.076,.043,1.445),(sign*.195,.031,1.402))],'454c28',chest)
            trim.panel([((-.016,-.169,1.345),(.016,-.169,1.345)),((-.065,-.164,1.389),(.065,-.164,1.389)),
                        ((-.063,-.151,1.444),(.063,-.151,1.444))],'e9cf9f',chest)
            for sign in (-1,1):
                trim.oval((sign*.098,-.168,1.365),(.014,.009,.014),'d4a24c',chest,10)
                trim.cord([(sign*.098,-.168,1.365),(sign*.057,-.191,1.34),(0,-.194,1.338)],.004,'d7a147',chest)
    if role=='apostle':
        # A narrow, long white beard is central to the original silhouette.
        beard=Piece('Trimmed beard')
        x,y,z=beard.v.T
        beard.v[:,2]-=.035*ease((1.568-z)/.09)*ease((.084-np.abs(x))/.046)
        beard.dye(np.arange(len(x)),'dfd5bb',.84,.67)
        beard.apply()


def hem_weight(p):
    x,y,z=p
    h=float(ease((1.017-z)/.37))*(.565+.24*min(1,abs(x)/.20))
    t=float(ease((x+.108)/.216))
    return {hip:1-h,'DEF-thigh.L':t*h,'DEF-thigh.R':(1-t)*h} if z<.98 else coat_weight(p)

def build(key):
    global role,rig,db,K,objects,trim
    role=key
    if role not in roles:
        raise ValueError('Unknown costume: '+role)
    bpy.ops.wm.open_mainfile(filepath=str(root/'blend'/(role+'.blend')), load_ui=False, use_scripts=False)
    scene=bpy.context.scene
    objects=scene.objects
    rig=objects['Rig']
    db=rig.data.bones
    K=db['DEF-upper_arm.L'].head_local.z/1.387
    rig.data.pose_position='REST'
    scene.frame_set(1)
    trim=Trim()
    tailor_hat()
    cloth()
    accents()
    outfit_fit()
    trim.finish()
    rig.data.pose_position='POSE'
    scene.frame_set(1)
    scene['costume_pass']='R3'
    bpy.context.preferences.filepaths.save_version=0
    (target/'blend').mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(target/'blend'/(role+'.blend')),compress=True)
    for tier in ['gallery','field']:
        bake(src,target,role,tier,10/(1.75*K))


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for name in args or roles:
        build(name)
