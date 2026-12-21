"""Native MPFB skin painting and fitted eye, brow and beard modelling.

Local dimensions are measured in millimetres from the midpoint of the eyes.
The geometry follows the actual Rigify lids, chin and lips, independent of
mesh indices. All new parts use a single rigid bind to the original head.
"""
import math
from typing import NamedTuple

import bpy
import faces_batch as batch
import faces2
import faces3
import numpy as np
from mathutils.bvhtree import BVHTree


class Look(NamedTuple):
    skin: str
    brow: str
    iris: str
    beard: str
    # Frontal turnaround eye centres, eye line, nose base, lip seam.
    panel: tuple
    # Distance, height and half-width of the brow profile.
    brow_knots: tuple
    look: tuple


STUDIES={
    'infantry': Look('c1906c','573e2c','85613b','584735',
        (266,301,96,117,130),
        ((10,13,1.),(17,14,3.6),(26,16,4.1),(38,18,3.7),(48,17,2.7),(57,12,.6)),
        (1.56,-1.58)),
    'hatamoto_samurai': Look('b6805a','2d211c','56311f','2c211a',
        (259,289,212,229,245),
        ((9,9,1.),(16,11,4.2),(27,14,5.2),(39,16,4.7),(49,15,3.),(59,13,.5)),
        (1.03,-1.87)),
    'roman_legion': Look('ad6f49','392b20','68422b','4c3727',
        (255,285,99,119,133),
        ((9,10,.6),(15,12,4.2),(27,15,5.5),(39,18,4.3),(50,17,2.6),(58,13,.5)),
        (1.79,-1.57)),
}


STUDIES.update(batch.looks(Look))
STUDIES.update(faces2.looks(Look))
STUDIES.update(faces3.looks(Look))

# Preserve the eight approved faces, including their original fitted pieces.
APPROVED={'infantry','hatamoto_samurai','roman_legion','manatarms','swordsman',
          'wuju_guard','militaryengineer','warakaq'}
STYLES={
    'resolve':('ranger','rifleman','specops','builder','scout','slinger','zulu_impi',
               'warrior','spearman','pikeman','pikeandshot','skirmisher','qin_crossbow',
               'warriormonk','musket','archer','crossbow'),
    'command':('janissary','praetorian_guard','persian_immortal','inquisitor','visitor_general'),
    'warm':('journalist','envoy','visitor_artist','visitor_musician','visitor_merchant'),
    'calm':('naturalist','visitor_scientist_modern','missionary','apostle','guru',
            'great_person','visitor_writer','visitor_scientist_renaissance'),
    'attentive':('journalist_operator','fieldmedic','rockband','archaeologist','settler',
                 'surgeon','visitor_engineer','visitor_scientist'),
}
STYLE={key:style for style,keys in STYLES.items() for key in keys}
assert set(STYLE)==set(STUDIES)-APPROVED

# Inner brow, outer brow, lid compression, lip corner and gaze elevation (mm).
# These are small deltas on the role-specific likeness fitted to the reference.
ACTING={
    'resolve':(-2.6,1.65,.37,-.97,.61),
    'command':(-2.95,.33,.46,-1.44,.24),
    'warm':(.75,1.55,.10,1.36,.51),
    'calm':(1.56,.22,-.21,.59,.30),
    'attentive':(-.61,1.72,-.28,.09,.85),
}
# Half jaw width, cheek projection, nasal bridge, ala width and skin warmth.
PLANES={
    'visitor_engineer':(-3.3,-1.1,3.7,-1.4,-3),
    'visitor_merchant':(4.7,3.1,-1.5,2.2,6),
    'warrior':(5.5,2.2,-1.8,1.8,5),
    'spearman':(-3.7,1.4,2.8,-1.3,-4),
    'visitor_general':(3.9,-2.6,4.,.33,-3),
    'praetorian_guard':(3.5,.9,1.2,.1,-1),
    'builder':(4.8,1.9,-2.1,1.8,4),
    'surgeon':(-3.8,-1.5,3.1,-1.1,-5),
    'ranger':(4.1,-1.4,1.1,1.7,5),
    'naturalist':(-2.1,2.7,3.4,.5,-2),
    'rifleman':(-3.8,-2.1,-1.4,-1.2,-5),
    'qin_crossbow':(-3.7,2.7,2.2,-1.1,-3),
    'warriormonk':(7.5,2.6,2.7,.92,2),
    'janissary':(5.4,1.3,1.7,1.1,3),
    'inquisitor':(-4.9,-2.9,3.7,-1.4,-5),
    'pikeandshot':(-2.2,-1.5,-1.,-.5,2),
    'visitor_scientist_renaissance':(1.6,3.1,2.4,.9,-4),
    'visitor_writer':(-.7,1.9,1.3,-.5,1),
    'settler':(3.,-.9,2.1,1.,3),
    'envoy':(1.2,-.91,2.6,-.3,-2),
    'archer':(2.5,-1.5,1.8,-.3,4),
    'crossbow':(1.7,1.1,-1.1,1.3,-2),
    'guru':(1.1,1.7,2.8,1.8,5),
}


def swatch(code):
    return np.array(list(bytes.fromhex(code)),dtype=float)


def fade(x,start,end):
    v=np.clip((x-start)/(end-start),0,1)
    return v*v*(3-2*v)


def bell(x,c,w):
    return np.exp(-.5*((x-c)/w)**2)


def blend(a,b,t):
    return a+(b-a)*np.asarray(t)[...,None]


def color_mesh(obj,name,rgb,roughness):
    mesh=obj.data
    linear=(np.clip(rgb,2,252)/255.)**2.2
    rgba=np.c_[linear,np.ones(len(mesh.vertices))]
    col=mesh.color_attributes.get('Color') or mesh.color_attributes.new(
        name='Color',type='FLOAT_COLOR',domain='POINT')
    col.data.foreach_set('color',np.ascontiguousarray(rgba,dtype=np.float32).ravel())
    mesh.color_attributes.active_color=col
    mat=bpy.data.materials.new(name)
    mat.diffuse_color=tuple(np.median(rgba,axis=0))
    mat.roughness=roughness
    mat.use_nodes=True
    bsdf=next(n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value=roughness
    bsdf.inputs['Specular IOR Level'].default_value=.26 if roughness>.4 else .42
    source=mat.node_tree.nodes.new('ShaderNodeVertexColor')
    source.layer_name=col.name
    source.location=(-420,300)
    mat.node_tree.links.new(source.outputs['Color'],bsdf.inputs['Base Color'])
    mesh.materials.clear()
    mesh.materials.append(mat)
    mesh.update()


class Sculpt:
    def __init__(self,uid,body,rig,xyz):
        self.uid=uid
        self.look=STUDIES[uid]
        self.body=body
        self.rig=rig
        p=lambda name: np.array(rig.data.bones['DEF-'+name].head_local)
        self.origin=(p('eye.L')+p('eye.R'))*.5
        self.axes=np.array([.001,-.001,.001])
        self.bone=lambda name:(p(name)-self.origin)/self.axes
        self.xyz=(xyz-self.origin)/self.axes
        self.ex=self.bone('eye.L')[0]
        self.lip=(self.bone('lip.T.L')[2]+self.bone('lip.B.L')[2])*.5
        if uid in batch.PRESS:
            batch.express(self,xyz)
        elif uid in faces2.PROFILES:
            faces2.express(self,xyz)
        elif uid in faces3.PROFILES:
            faces3.express(self,xyz)
        if uid in STYLE:
            self.model()
        self.tree=BVHTree.FromPolygons(self.xyz.tolist(),[poly.vertices[:] for poly in body.data.polygons])
        self.pieces={}

    def model(self):
        """Work in eye-centred millimetres. Keep the lid guide on the skin."""
        uid=self.uid
        inner,outer,pinch,smile,gaze=ACTING[STYLE[uid]]
        jaw,cheek,nose,ala,self.warmth=PLANES.get(uid,(0,)*5)
        mid=(self.bone('lid.T.L.002')[2]+self.bone('lid.B.L.002')[2])*.5
        def lids(pt):
            x,y,z=pt.T
            return -pinch*np.tanh((z-mid)/3.6)*fade(abs(abs(x)-self.ex),17,7)*fade(
                abs(z-mid),13,6)*fade(y,2,10)
        lift=lids(self.xyz)
        x,y,z=self.xyz.T
        a=abs(x)
        lips=z-self.lip
        front=fade(y,-15,13)
        cheekbone=bell(a,49,15)*bell(z,-32,13)*front
        masseter=bell(a,55,20)*bell(lips,-11,22)*fade(y,-71,-28)
        tip=bell(x,0,10)*bell(z,-35,15)*front*fade(z,-4,-17)
        wing=bell(a,13,6)*bell(z,-47,8)*front
        brow=bell(a,25,16)*bell(z,14,6)*front
        corner=bell(a,23,9)*bell(lips,-1,9)*fade(y,6,17)
        x+=np.sign(x)*(jaw*masseter+.65*cheek*cheekbone+ala*wing+.32*smile*corner)
        y+=cheek*cheekbone+nose*tip-.62*inner*brow
        z+=lift+smile*corner+.54*smile*cheekbone
        if uid=='warriormonk':
            # Tilt the pinna outwards from its root and lift the lobule.
            ear=fade(a,79,96)*fade(y,-123,-99)*fade(y,-46,-74)*fade(z,-65,-49)*fade(z,18,5)
            x+=np.sign(x)*(7.7*ear+4.9*bell(a,33,18)*bell(z,-106,14)*front)
            y+=10.8*ear+2.2*bell(x,0,21)*bell(z,-104,13)*front
            z+=ear*(4.9+.13*(z+23))
        source=self.bone
        def landmark(name):
            v=source(name)
            if name.startswith('lid.'):
                v[2]+=lids(v)
            return v
        self.bone=landmark
        self.body.data.vertices.foreach_set('co',np.ascontiguousarray(
            self.origin+self.xyz*self.axes,dtype=np.float32).ravel())
        self.body.data.update()

    def depth(self,x,z):
        loc=self.tree.ray_cast((x,150,z),(0,-1,0),300)[0]
        if loc is None:
            raise ValueError(f'{self.uid}: missing facial surface at {x}, {z}')
        return loc[1]

    def piece(self,name,pts,faces,colors,roughness):
        p=np.array(pts)*self.axes+self.origin
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(p.tolist(),[],faces)
        mesh.update()
        for f in mesh.polygons:
            f.use_smooth=True
        part=bpy.data.objects.new(name,mesh)
        bpy.context.scene.collection.objects.link(part)
        part['r5_face']=True
        part.parent=self.rig
        part.vertex_groups.new(name='DEF-spine.006').add(list(range(len(p))),1.,'REPLACE')
        mod=part.modifiers.new('Rig','ARMATURE')
        mod.object=self.rig
        color_mesh(part,name,np.asarray(colors),roughness)
        self.pieces[name]=sum(len(f.vertices)-2 for f in mesh.polygons)

    def pigment(self,x,z):
        # Register the paper illustration to the anatomical eye axis,
        # nose and lip seam. Read its local skin value, never its outlines.
        label='Sprite.' if self.uid=='journalist_operator' else 'Turnaround.'
        im=bpy.data.images[label+self.uid]
        w,h=im.size
        raw=np.empty(w*h*4,dtype=np.float32)
        im.pixels.foreach_get(raw)
        raw=raw.reshape(h,w,4)[::-1,:,:3]
        left,right,eyes,nose,mouth=self.look.panel
        u=np.clip(.5*(left+right)+x*(right-left)/self.ex*.5,0,w-2)
        v=np.interp(z,[self.lip-49,self.lip,self.bone('nose.003')[2],0,36],
                      [mouth+22,mouth,nose,eyes,eyes-18])
        i,j=u.astype(int),v.astype(int)
        sample=blend(blend(raw[j,i],raw[j,i+1],u-i),blend(raw[j+1,i],raw[j+1,i+1],u-i),v-j)
        # The packed PNG is a byte image. Its RGB is already display encoded.
        if im.is_float:
            sample=np.maximum(sample,0)**(1./2.2)
        return sample*255.

    def paint(self):
        x,y,z=self.xyz.T
        ax=abs(x)
        s=self.look
        skin=swatch(s.skin)
        base=np.broadcast_to(skin,self.xyz.shape).copy()
        # Forearm, hand and joint warmth sits in the body surface itself.
        for name in ['forearm.L','forearm.R','shin.L','shin.R','hand.L','hand.R']:
            d=np.linalg.norm(self.xyz-self.bone(name),axis=1)
            base+=bell(d,0,58)[:,None]*[1,-5,-4]
        face=fade(y,-13,12)*fade(ax,89,67)*fade(z,55,29)*fade(z,-137,-110)
        lips=z-self.lip
        sockets=bell(ax,self.ex,18)*bell(z,-2,13)
        lower=bell(ax,self.ex,13)*bell(z,-14,4.8)
        cheek=bell(ax,44,21)*bell(z,-38,20)
        jaw=bell(ax,57,23)*bell(z,-77,24)
        bridge=bell(x,0,8)*bell(z,-23,19)
        lobule=bell(x,0,11)*bell(z,-43,8)
        nostril=bell(ax,11,4)*bell(z,-51,4)
        fold=bell(ax,16-.40*(z+51),3.4)*bell(z,-67,13)
        chin=bell(x,0,24)*bell(lips,-27,10)
        lip_shadow=bell(x,0,17)*bell(lips,-13,4)
        brow=bell(ax,33,25)*bell(z,13,6)
        forehead=bell(x,0,38)*bell(z,27,18)
        plane=.052*bridge+.062*lobule+.027*forehead+.042*chin-.135*sockets
        plane-=.095*lower+.146*nostril+.099*fold+.071*jaw+.11*lip_shadow+.049*brow
        plane+=.039*bell(ax,49,14)*bell(z,-24,13)
        base*=(1+face*plane)[:,None]
        base+=(face*cheek)[:,None]*[8,-3,-3]
        pigment=self.pigment(x,z)
        zone=face*fade(z,21,5)*fade(z,-109,-82)*(1-sockets)
        under_mask=.14 if self.uid=='hatamoto_samurai' else .33
        base+=np.clip(pigment-skin,-44,49)*(zone*under_mask)[:,None]
        if self.uid in STYLE:
            base+=(face*self.warmth)[:,None]*[1.1,.28,-.78]
            depth=max(0.,-ACTING[STYLE[self.uid]][0])
            base-=(face*depth*bell(ax,24,18)*bell(z,7,4.6))[:,None]*[6,5,4]
            base+=(face*bell(ax,47,14)*bell(z,-26,10))[:,None]*[5,4,3]
        # Lay down a clean lash line following the actual upper lid, plus
        # a narrower warm waterline along the lower edge.
        for level in ['T','B']:
            bones=[self.bone('lid.'+level+'.L'+suffix) for suffix in ('','.001','.002','.003')]
            bones.append(self.bone('lid.'+('B'if level=='T'else'T')+'.L'))
            path=np.array(sorted(bones,key=lambda p:p[0]))
            goal=np.interp(ax,path[:,0],path[:,2])
            lash=bell(z,goal,1.85)*fade(ax,path[0,0]-2,path[0,0]+1)*fade(ax,path[-1,0]+2,path[-1,0]-1)
            base=blend(base,swatch(s.brow),face*lash*(.91 if level=='T' else .245))
        lipstick=bell(lips,0,6.1)*fade(ax,31,17)
        base=blend(base,skin*np.array([.92,.71,.74]),face*lipstick*.80)
        seam=.23 if self.uid=='journalist' else .53
        base=blend(base,skin*.38,face*bell(lips,-.35,1.08)*fade(ax,30,21)*seam)
        # Shaved jaw, trimmed short beard and the temple line under the
        # three very different helmets.
        cheeks=fade(ax,21,41)*fade(z,-29,-68)
        edge=fade(z,-101+.32*ax,-110+.44*ax)
        tuft=fade(lips,-8,-17)*fade(ax,34,24)
        moustache=bell(lips,13-.38*ax,5.4)*fade(ax,32,24)
        moustache*=1-.62*bell(x,0,2.2)
        coverage=fade(y,-69,-19)*fade(z,-145,-114)*fade(ax,89,64)
        cut=np.maximum.reduce([cheeks,tuft,edge,moustache])*coverage
        if self.uid in batch.PROFILES:
            base=batch.paint(self,base,face)
        elif self.uid in faces2.PROFILES:
            base=faces2.paint(self,base,face)
        elif self.uid in faces3.PROFILES:
            base=faces3.paint(self,base,face)
        elif self.uid=='roman_legion':
            beard=swatch(s.beard)
            fibers=np.sin(ax*1.98+z*.31)*np.sin(x*.69-z*.13)
            cut*=.83+.136*fibers
            cut*=1-.19*bell(x,0,10)*bell(lips,-14,4.8)
            fine=.5+.5*np.cos(1.8*ax+.092*lips)
            salt=bell(x,0,34)*fade(lips,-10,-27)*fade(lips,-47,-36)
            base=blend(base,beard+fibers[:,None]*19+salt[:,None]*fine[:,None]*20,cut)
        else:
            base=blend(base,swatch(s.beard),cut*.137)
        temple=fade(ax,58,76)*fade(y,2,-32)*fade(z,-29,5)
        hairline=59.-17.*(ax/69.)**2+7.*bell(ax,39,12)
        hairline-=18.*fade(ax,55,73)
        taper=fade(z,hairline-5.,hairline+5.)
        taper=np.maximum(taper,fade(z,5,25)*fade(y,-8,-47))
        nape=fade(y,-138,-155)*fade(z,-64,-21)
        crop=np.maximum.reduce([temple,taper,nape])*fade(z,-68,-35)
        ears=bell(ax,88,12)*bell(z,-20,31)
        hair=batch.HAIR.get(self.uid,faces2.HAIR.get(self.uid,s.brow))
        if self.uid in faces3.PROFILES:
            hair=faces3.HAIR[self.uid]
            crop=faces3.hairline(self.uid,crop,x,y,z)
        if self.uid=='visitor_scientist_modern':
            crop*=fade(z,65,77)+(1.-fade(z,65,77))*fade(y,0,-35)
        base=blend(base,swatch(hair)*.91,crop*(1-ears)*.986)
        if self.uid=='infantry':
            sun=cheek*face*bell(z,-25,18)
            freckles=.5+.5*np.sin(1.681*x-.293*z)*np.cos(.591*x+.572*z)
            base-=np.maximum(0,freckles-.42)[:,None]*sun[:,None]*[44,66,53]
        color_mesh(self.body,'MPFB | Skin',base,.65)

    def eyes(self):
        # A continuous corneal cap meets the inside of each lid. Fit depth,
        # tilt and curvature from the actual Rigify landmarks. A complete
        # hidden sphere would spend triangles and intersect the lower cheek.
        p,f,c=[],[],[]
        for side,suffix in ((1.,'L'),(-1.,'R')):
            landmarks=np.array([self.bone(f'lid.{a}.{suffix}'+s)
                for a in 'TB' for s in ('','.001','.002','.003')])
            u=side*landmarks[:,0]-self.ex
            v=landmarks[:,2]
            coeff=np.c_[np.ones(len(u)),u,v,u*u,v*v]
            shape=np.array([17.45,-.18,.005,-.025,-.026])
            shape[0]=landmarks[6,1]-.56
            shape+=np.linalg.lstsq(np.vstack([coeff,np.diag([2,20,20,154,96])]),
                np.r_[landmarks[:,1]-1.22-coeff@shape,np.zeros(5)],rcond=None)[0]
            dx,dz=self.look.look
            polished=self.uid in STYLE
            if polished:
                dz+=ACTING[STYLE[self.uid]][4]
                if self.uid in faces3.PROFILES:
                    dz-=.84
                dx+=side*{'archaeologist':1.28,'naturalist':-.98,'visitor_engineer':-.94,
                          'surgeon':1.24,'visitor_scientist':-1.07,'visitor_writer':.82,
                          'journalist':-.67,'visitor_artist':.56}.get(self.uid,0.)
            def point(x,z,r=0.):
                q=x*(1 if side>0 else -1)+dx
                if self.uid in batch.PRESS:
                    q+=side*(.28 if self.uid=='journalist' else -.58)
                elif self.uid in faces2.PROFILES:
                    q+=side*faces2.MOOD[self.uid][0]
                elif self.uid in faces3.PROFILES:
                    q+=side*faces3.EXPRESSION[self.uid][0]
                h=dz+z
                front=np.dot(shape,[1,q,h,q*q,h*h])+.31*math.exp(-.025*r*r)
                return [side*(self.ex+q),front,h]
            mid=len(p)
            p.append(point(0,0))
            c.append(swatch('120e0a'))
            n=14
            for j,r in enumerate((3.66,4.11,6.52,7.39,8.19,11.95,18.68)):
                for k in range(n):
                    a=k*2*math.pi/n
                    xx=r*math.cos(a)
                    zz=r*math.sin(a)
                    if j>4:
                        zz*=.84 if j==5 else .68
                    p.append(point(xx,zz,r))
                    iris=swatch(self.look.iris)
                    value=.81+.125*math.sin(k*4.38)-.18*math.sin(a)
                    pal=[swatch('17110e'),iris*value,iris*value*1.14,iris*.35,
                         swatch('afa498'),swatch('a29687'),swatch('796554')]
                    shade=1.-.30*float(fade(zz,.65,6.4))
                    if polished and 1<=j<=5:
                        shade*=1.22 if j<4 else 1.095
                    c.append(pal[j]*shade)
                    q=mid+1+j*n+k
                    h=mid+1+j*n+(k+1)%n
                    f.append([mid,q,h] if j==0 else [q-n,q,h,h-n])
            # The catchlight sits on the corneal surface and inherits the
            # same rigid bind. A tiny glint remains visible after baking.
            start=len(p)
            radius=1.58 if polished else 1.03
            height=1.84
            if polished and (self.uid in faces3.PROFILES or self.uid in (
                    'builder','journalist_operator','scout','settler','slinger','zulu_impi',
                    'envoy','ranger','specops','visitor_scientist_modern')):
                # Place the upper edge inside the actual lid aperture. The
                # socket is open in some forms, so an empty ray is also clear.
                for height in np.linspace(1.84,-.91,12):
                    x,y,z=point(-2.07,height+.70*radius,3.)
                    blocker=self.tree.ray_cast((x,150,z),(0,-1,0),150-y)[0]
                    if blocker is None:
                        break
            for k in range(7):
                a=2*math.pi*k/7
                q=point(-2.07+radius*math.cos(a),height+.825*radius*math.sin(a),3.)
                q[1]+=.265
                p.append(q)
                c.append(swatch('f8ead2'))
            f.append([start+i for i in range(7)])
        self.piece('Face.Eyes',p,f,c,.34)

    def ribbons(self,name,paths,tone):
        # Fit tapered ribbons directly against the MPFB facial surface.
        # Coordinates describe a hairstyle, not a mesh topology.
        p,f,c=[],[],[]
        for side in (-1,1):
            for k,path in enumerate(paths):
                start=len(p)
                if self.uid in STYLE and name=='Face.Brows':
                    low,high=ACTING[STYLE[self.uid]][:2]
                    weight={'warriormonk':1.68,'zulu_impi':1.2,'archer':1.21,'settler':1.22,
                            'envoy':1.16,'janissary':1.13,'visitor_engineer':1.16}.get(self.uid,1.)
                    accent=side*(1.75 if self.uid=='archaeologist' else .37)
                    path=[(x,z+low+(high-low+accent)*fade(x,12,42),w*weight) for x,z,w in path]
                for i,(ax,z,w) in enumerate(path):
                    if self.uid in faces2.PROFILES and name=='Face.Brows':
                        z+=faces2.brow_lift(self.uid,ax,side)
                    elif self.uid in faces3.PROFILES and name=='Face.Brows':
                        z+=faces3.brow_lift(self.uid,ax,side)
                    prev=path[max(i-1,0)]
                    nxt=path[min(i+1,len(path)-1)]
                    tangent=np.array([nxt[0]-prev[0],nxt[1]-prev[1]],dtype=float)
                    normal=np.array([-tangent[1],tangent[0]])/np.linalg.norm(tangent)
                    for j,r in enumerate([-1.,-.48,.16,.68,1.]):
                        px,pz=np.array([ax,z])+r*w*normal
                        px*=side
                        py=self.depth(px,pz)+.46+(.75+min(1.,w*.12))*(1.-r*r)
                        p.append([px,py,pz])
                        strand=.93+.092*math.sin(i*1.21+j*4.41+k*2.11)+.04*side
                        value=strand*(.84+.25*r)
                        c.append(tone*value)
                        if i<1 or j<1:
                            continue
                        b=len(p)-1
                        face=[b-6,b-1,b,b-5]
                        f.append(face if side>0 else face[::-1])
        self.piece(name,p,f,c,.74)

    def finish(self):
        self.paint()
        self.eyes()
        self.ribbons('Face.Brows',[self.look.brow_knots],swatch(self.look.brow))
        if self.uid=='roman_legion':
            q=self.lip
            self.ribbons('Face.Moustache',[
                [(1,q+13,.68),(6,q+12,2.6),(13,q+11,4.2),(19,q+9,3.7),
                 (24,q+6,2.9),(28,q+2,2.5),(30,q-4,1.4),(31,q-9,.4)],
            ],swatch(self.look.beard)*1.42)

        if self.uid in batch.PROFILES:
            batch.complete(self)
        elif self.uid in faces2.PROFILES:
            faces2.complete(self)
        elif self.uid in faces3.PROFILES:
            faces3.complete(self)
        print('FACE',self.uid,self.pieces,flush=True)
        return self.pieces


def round_scalp(s):
    """Refine the exposed skull without changing the rig or the eyelid topology."""
    import bmesh
    mesh=s.body.data
    bm=bmesh.new()
    bm.from_mesh(mesh)
    start=s.origin[2]+.024
    edges=[e for e in bm.edges if min(v.co.z for v in e.verts)>start]
    bmesh.ops.subdivide_edges(bm,edges=edges,cuts=2,use_grid_fill=True)
    bm.to_mesh(mesh)
    bm.free()
    xyz=np.empty((len(mesh.vertices),3),dtype=np.float32)
    mesh.vertices.foreach_get('co',xyz.ravel())
    local=(xyz-s.origin)/s.axes
    cap=local[:,2]>24
    center=np.array([0.,-86.,27.])
    radii=np.array([90.5,111.,s.xyz[:,2].max()-27.])
    r=local[cap]-center
    # Match the height of the original vertex at the crown. The broad parietal
    # curve blends into the existing temples above the exposed ears.
    unit=np.linalg.norm(r/radii,axis=1)
    local[cap]=blend(local[cap],center+r/unit[:,None],fade(local[cap,2],24,59))
    # The real grid rarely samples the exact geometric pole. Distribute its
    # residual over the crown so the source form retains its measured stature.
    local[cap,2]+=fade(local[cap,2],70,119)*(s.xyz[:,2].max()-local[cap,2].max())
    mesh.vertices.foreach_set('co',np.ascontiguousarray(s.origin+local*s.axes,dtype=np.float32).ravel())
    mesh.update()


def finish(uid,body,rig,xyz):
    sculpt=Sculpt(uid,body,rig,xyz)
    pieces=sculpt.finish()
    if uid=='warriormonk':
        round_scalp(sculpt)
    body['r52_portrait']=True
    return pieces


def refine(uid,body,rig):
    """Rebuild portraits on the opened fitting form before rig-space posing."""
    style=STYLE.get(uid,'approved')
    if uid in APPROVED or body.get('r52_portrait'):
        return style
    mesh=body.data
    xyz=np.empty((len(mesh.vertices),3),dtype=np.float32)
    mesh.vertices.foreach_get('co',xyz.ravel())
    original=np.empty((len(xyz),4),dtype=np.float32)
    mesh.color_attributes['Color'].data.foreach_get('color',original.ravel())
    for part in list(bpy.context.scene.objects):
        if part.type=='MESH' and part.get('r5_face') and part.parent==rig:
            bpy.data.objects.remove(part,do_unlink=True)
    sculpt=Sculpt(uid,body,rig,xyz)
    sculpt.finish()
    # Preserve hand-painted arms, chest and muscle definition on exposed forms.
    layer=mesh.color_attributes['Color'].data
    painted=np.empty_like(original)
    layer.foreach_get('color',painted.ravel())
    influence=fade(sculpt.xyz[:,2],-158,-121) * fade(abs(sculpt.xyz[:,0]),164,125)
    layer.foreach_set('color',np.asarray(blend(original,painted,influence),dtype=np.float32).ravel())
    if uid=='warriormonk':
        round_scalp(sculpt)
    body['r52_portrait']=True
    return style
