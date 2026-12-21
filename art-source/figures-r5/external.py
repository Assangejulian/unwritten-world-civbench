"""Fit a user-supplied A-pose GLB to the pilot's editable Rigify form.

The default input is a complete, clothed character in glTF coordinates
(+Y up, +Z forward). A sibling <id>.json is optional. For example:

    {"mode":"garment","scale":1,"yaw":0,"offset":[0,0,0],
     "clearance":0.003,"fill":["trousers","tassets","belt","boots"]}

Garments are in the 1.75 m MPFB rest frame. Full characters are centred
at their torso and grounded after scaling to 1.75 m unless an explicit
positive scale is given. Yaw is in degrees, offset in Blender metres.
An explicit fill list replaces automatic coverage for partial garments.
"""
from collections import defaultdict
import json
from math import radians
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix
from mathutils.bvhtree import BVHTree

from workshop import PILOTS, BATCH1, BATCH2, LATE, attr, cleaned


def options(path):
    sidecar=path.with_suffix('.json')
    cfg=json.loads(sidecar.read_text(encoding='utf-8-sig')) if sidecar.is_file() else {}
    if not isinstance(cfg,dict) or cfg.get('mode','full') not in ('full','garment'):
        raise ValueError(f'{sidecar.name} must describe full or garment mode')
    if 'scale' in cfg and not 0<float(cfg['scale'])<float('inf'):
        raise ValueError('External scale must be a finite positive number')
    allowed={'tunic','trousers','tassets','belt','boots','armour'}
    if 'fill' in cfg and (not isinstance(cfg['fill'],list) or set(cfg['fill'])-allowed):
        raise ValueError(f'Unknown garment fill, expected a list drawn from {sorted(allowed)}')
    return cfg


def import_source(ctx,path):
    # Keep the supplied mesh, hierarchy and textures available for editing,
    # isolated from the game rig. Never bake an imported clip as the rest pose.
    scene=bpy.context.scene
    before=set(bpy.data.objects)
    camera=scene.camera
    time=scene.frame_current
    result=bpy.ops.import_scene.gltf(filepath=str(path),merge_vertices=False,import_pack_images=True)
    if 'FINISHED' not in result:
        raise ValueError('Cannot load '+path.name)
    imported=[ob for ob in bpy.data.objects if ob not in before]
    scene.camera=camera
    for ob in imported:
        if ob.type=='ARMATURE':
            ob.data.pose_position='REST'
        if ob.animation_data:
            ob.animation_data.action=None
            ob.animation_data.use_nla=False
    scene.frame_set(time)
    bpy.context.view_layer.update()
    pieces=[]
    for ob in imported:
        if ob.type=='MESH' and len(ob.data.polygons):
            world=np.array(ob.matrix_world,dtype=float)
            p=attr(ob.data.vertices,'co',3)@world[:3,:3].T+world[:3,3]
            pieces.append((ob,p,np.linalg.det(world[:3,:3])<0))
        if ctx.archive not in ob.users_collection:
            ctx.archive.objects.link(ob)
        for collection in list(ob.users_collection):
            if collection!=ctx.archive:
                collection.objects.unlink(ob)
        ob.hide_render=True
        if ob.name in bpy.context.view_layer.objects:
            ob.hide_set(True)
    if not pieces:
        raise ValueError(path.name+' has no mesh faces')
    return pieces


def align(pieces,rest,cfg):
    """Apply one transform to all pieces, preserving seams and node placement."""
    full=cfg.get('mode','full')=='full'
    rotate=np.array(Matrix.Rotation(radians(float(cfg.get('yaw',0))),3,'Z'))
    points=np.vstack([p for _,p,_ in pieces])@rotate.T
    shift=np.array(cfg.get('offset',[0,0,0]),dtype=float)
    if shift.shape!=(3,) or not np.isfinite(shift).all() or not np.isfinite(points).all():
        raise ValueError('Invalid external coordinates')
    if np.ptp(points[:,2])<1.e-7 and full:
        raise ValueError('Full character needs a non-zero height')
    scale=float(cfg.get('scale',np.ptp(rest[:,2])/np.ptp(points[:,2]) if full else 1.))
    if full:
        def centre(v):
            lo=float(v[:,2].min())
            z=(v[:,2]-lo)/np.ptp(v[:,2])
            middle=v[(z>.44)&(z<.72)]
            if not len(middle):
                middle=v
            # The mid-torso limits the influence of boots, hats or a bent hand.
            x=.5*(middle[:,0].min()+middle[:,0].max())
            trunk=middle[abs(middle[:,0]-x)<.145*np.ptp(v[:,2])]
            y=float(np.mean(np.percentile((trunk if len(trunk) else middle)[:,1],[5,95])))
            return np.array([x,y,lo])
        shift+=centre(rest)-scale*centre(points)
    return rotate*scale,shift


class Transfer:
    """Transport a rest-space surface point and its offset to the fitted form."""

    def __init__(self,ctx):
        self.ctx=ctx
        self.rest=np.asarray(ctx.restbody,dtype=float)
        self.posed=np.asarray(ctx.points,dtype=float)
        m=ctx.original.data
        m.calc_loop_triangles()
        tri=np.empty((len(m.loop_triangles),3),dtype=np.int32)
        m.loop_triangles.foreach_get('vertices',tri.ravel())
        a,b,c=self.rest[tri].transpose(1,0,2)
        self.tri=tri[np.linalg.norm(np.cross(b-a,c-a),axis=1)>1.e-12]
        self.tree=BVHTree.FromPolygons(self.rest.tolist(),self.tri.tolist(),all_triangles=True)
        self.normals=attr(m.vertices,'normal',3)
        # A weighted differential transports seam offsets around the elbows.
        # Barycentric anchoring preserves the actual fitted MPFB joint surface.
        self.rotation=np.empty((len(self.rest),3,3))
        matrices={k:np.asarray(v.to_3x3(),dtype=float) for k,v in ctx.pose.items()}
        ident=np.eye(3)
        for i,links in enumerate(ctx.orig_weights):
            self.rotation[i]=sum(w*matrices.get(k,ident) for k,w in links.items())

    def fit(self,p,clearance):
        near=np.empty_like(p,dtype=float)
        face=np.empty(len(p),dtype=np.int32)
        for i,query in enumerate(p):
            hit,_,index,_=self.tree.find_nearest(query)
            if hit is None:
                raise ValueError('No matching point on MPFB rest form')
            near[i]=hit
            face[i]=index
        inds=self.tri[face]
        a,b,c=self.rest[inds].transpose(1,0,2)
        u,v,q=b-a,c-a,near-a
        dot=lambda x,y:np.einsum('ij,ij->i',x,y)
        uu,uv,vv,uq,vq=dot(u,u),dot(u,v),dot(v,v),dot(u,q),dot(v,q)
        det=np.maximum(uu*vv-uv*uv,1.e-26)
        beta=(vv*uq-uv*vq)/det
        gamma=(uu*vq-uv*uq)/det
        bary=np.clip(np.stack([1.-beta-gamma,beta,gamma],axis=1),0,1)
        bary/=bary.sum(axis=1,keepdims=True)
        interp=lambda data:np.einsum('ij,ijk->ik',bary,data[inds])
        delta=p-near
        gaps=np.linalg.norm(delta,axis=1)
        if clearance>0:
            n=interp(self.normals)
            n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1.e-9)
            lift=np.maximum(0,clearance-dot(n,delta))
            # Preserve deep folds and pieces that hang free of the body.
            delta+=n*np.where(gaps<.028,lift,0)[:,None]
        fitted=interp(self.posed)
        for k in range(3):
            fitted+=bary[:,k,None]*np.einsum('ijk,ik->ij',self.rotation[inds[:,k]],delta)
        weights=[]
        for ids,mix in zip(inds,bary):
            links=defaultdict(float)
            for index,f in zip(ids,mix):
                for name,amt in self.ctx.orig_weights[index].items():
                    links[name]+=float(f*amt)
            weights.append(cleaned(links))
        return fitted,weights,gaps


class Paint:
    """Evaluate standard glTF base-colour factors, vertex colours and UV images."""

    def __init__(self):
        self.pixels={}

    def sample(self,node,mesh):
        image=node.image
        if image is None or min(image.size)<=0:
            raise ValueError('Missing glTF base colour image')
        if image.name not in self.pixels:
            raw=np.empty(len(image.pixels),np.float32)
            image.pixels.foreach_get(raw)
            w,h=image.size
            pixels=raw.reshape(h,w,-1)[:,:,:3]
            # Byte images expose sRGB code values through Image.pixels in
            # Blender 4.5. Decode before interpolation and material factors.
            if not image.is_float and image.colorspace_settings.name=='sRGB':
                pixels=np.where(pixels<=.04045,pixels/12.92,((pixels+.055)/1.055)**2.4)
            self.pixels[image.name]=pixels
        pixels=self.pixels[image.name]
        h,w=pixels.shape[:2]
        # Both the Blender UV layer and its decoded image start at lower left.
        uv_name=''
        socket=node.inputs.get('Vector')
        mapping=None
        while socket and socket.is_linked:
            parent=socket.links[0].from_node
            if parent.type=='UVMAP':
                uv_name=parent.uv_map
                break
            if parent.type!='MAPPING':
                break
            mapping=parent
            socket=parent.inputs['Vector']
        uv=mesh.uv_layers.get(uv_name) or mesh.uv_layers.active
        if uv is None:
            raise ValueError('The supplied base colour image has no UV coordinates')
        coords=attr(uv.data,'uv',2)
        if mapping:
            rotate=np.asarray(Matrix.Rotation(mapping.inputs['Rotation'].default_value[2],2))
            coords=(coords*np.array(mapping.inputs['Scale'].default_value)[:2])@rotate.T
            coords+=np.array(mapping.inputs['Location'].default_value)[:2]
        coords=coords*[w,h]-.5
        lo=np.floor(coords).astype(np.int64)
        f=coords-lo
        def index(i,m):
            if node.extension in ('EXTEND','CLIP'):
                return np.clip(i,0,m-1)
            if node.extension=='MIRROR':
                return np.minimum(i%(2*m),2*m-1-i%(2*m))
            return i%m
        a=np.zeros((len(coords),3))
        for i in (0,1):
            for j in (0,1):
                factor=(1.-abs(f[:,0]-i))*(1.-abs(f[:,1]-j))
                a+=factor[:,None]*pixels[index(lo[:,1]+j,h),index(lo[:,0]+i,w)]
        return a

    def pigment(self,mesh,material):
        n=len(mesh.loops)
        verts=np.empty(n,dtype=np.int32)
        mesh.loops.foreach_get('vertex_index',verts)
        def constant(c):
            return np.broadcast_to(np.asarray(c,dtype=float)[:3],(n,3))
        def vertex(name):
            layer=mesh.color_attributes.get(name) or mesh.color_attributes.active_color
            if not layer:
                return constant((1.,1.,1.))
            c=attr(layer.data,'color',4)[:,:3]
            return c[verts] if layer.domain=='POINT' else c
        if material is None:
            return vertex(''),0.,.7
        fallback=constant(material.diffuse_color)
        tree=material.node_tree if material.use_nodes else None
        bsdf=next((a for a in tree.nodes if a.type=='BSDF_PRINCIPLED'),None) if tree else None
        if not bsdf:
            return fallback*vertex(''),material.metallic,material.roughness

        def evaluate(socket,depth=0):
            if depth>8:
                raise ValueError('External material graph contains a cycle')
            if not socket.is_linked:
                return constant(socket.default_value)
            node=socket.links[0].from_node
            if node.type=='TEX_IMAGE':
                return self.sample(node,mesh)
            if node.type in ('VERTEX_COLOR','ATTRIBUTE'):
                return vertex(getattr(node,'layer_name',getattr(node,'attribute_name','')))
            if node.type=='RGB':
                return constant(node.outputs[0].default_value)
            if node.type in ('MIX','MIX_RGB'):
                data=[s for s in node.inputs if s.enabled and s.type=='RGBA']
                if len(data)==2:
                    a,b=[evaluate(q,depth+1) for q in data]
                    t=float(node.inputs[0].default_value)
                    return (1-t)*a+t*(a*b if node.blend_type=='MULTIPLY' else b)
            return fallback
        return (np.clip(evaluate(bsdf.inputs['Base Color']),0,1),
                float(bsdf.inputs['Metallic'].default_value),
                float(bsdf.inputs['Roughness'].default_value))


def emit(ctx,source,points,weights,mirrored,paint,group):
    mesh=source.data
    mesh.calc_loop_triangles()
    tri=mesh.loop_triangles
    count=len(tri)
    loops=np.empty((count,3),np.int32)
    tri.foreach_get('loops',loops.ravel())
    mid=np.empty(count,np.int32)
    tri.foreach_get('material_index',mid)
    vert=np.empty(len(mesh.loops),dtype=np.int32)
    mesh.loops.foreach_get('vertex_index',vert)
    total=0
    for slot in np.unique(mid):
        mat=source.material_slots[int(slot)].material if slot<len(source.material_slots) else None
        colors,metal,rough=paint.pigment(mesh,mat)
        use=loops[mid==slot]
        if mirrored:
            use=use[:,::-1]
        xyz=points[vert[use]]
        a,b,c=xyz.transpose(1,0,2)
        ix=use[np.linalg.norm(np.cross(b-a,c-a),axis=1)>1.e-12].ravel()
        if not len(ix):
            continue
        # Share corners only if their pigment matches. A UV seam can have
        # two different texels at the same logical position.
        key=np.column_stack((vert[ix],np.rint(colors[ix]*65535).astype(np.int32)))
        _,first,remap=np.unique(key,return_index=True,return_inverse=True,axis=0)
        keep=ix[first]
        ids=vert[keep]
        faces=remap.reshape(-1,3)
        name='External | '+source.name+' | '+str(slot)
        ctx.add(name,points[ids].tolist(),faces.tolist(),colors[keep],[weights[i] for i in ids],
                group=group,metal=metal,rough=rough)
        total+=len(faces)
    return total


def build(ctx,path):
    """Import the external artwork before the shared gear and baking passes."""
    path=Path(path)
    if ctx.key not in PILOTS+BATCH1+BATCH2+LATE or ctx.items:
        raise ValueError('An empty pilot Context is required')
    cfg=options(path)
    garment=cfg.get('mode','full')=='garment'
    clearance=float(cfg.get('clearance',.003 if garment else 0.))
    if not np.isfinite(clearance) or clearance<0:
        raise ValueError('External clearance must be a nonnegative length in metres')
    pieces=import_source(ctx,path)
    linear,shift=align(pieces,ctx.restbody,cfg)
    transfer=Transfer(ctx)
    painter=Paint()
    group='external_cloth' if garment else 'external'
    total=0
    heights=[]
    gaps=[]
    for ob,coords,mirrored in pieces:
        p=coords@linear.T+shift
        heights.extend((float(p[:,2].min()),float(p[:,2].max())))
        posed,weights,distance=transfer.fit(p,clearance)
        total+=emit(ctx,ob,posed,weights,mirrored,painter,group)
        gaps.append(distance)
    if not total:
        raise ValueError('No non-degenerate faces remain on '+path.name)
    additions=[]
    if garment:
        from uniform import Tailor
        tailor=Tailor(ctx)
        tailor.skin()
        if min(heights)>.57:
            additions.extend(['trousers','tassets','belt'])
        if max(heights)<1.2:
            additions.append('tunic')
        if min(heights)>.14:
            additions.append('boots')
        additions=cfg.get('fill',additions)
        for name in dict.fromkeys(additions):
            getattr(tailor,name)()
    result=dict(source=path.name,mode=cfg.get('mode','full'),meshes=len(pieces),triangles=total,
                textures=len(painter.pixels),fill=additions,clearance=clearance,
                scale=float(np.linalg.norm(linear[:,0])),offset=shift.tolist(),
                distanceP95=float(np.percentile(np.concatenate(gaps),95)))
    ctx.notes['external']=result
    print('EXTERNAL',json.dumps(result),flush=True)
    return result
