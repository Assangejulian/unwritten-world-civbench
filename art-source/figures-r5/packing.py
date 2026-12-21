"""Build one skinned draw call with a packed, paintable UV material, then use Blender's glTF exporter."""
from workshop import *
import json
import surface

# Per-pattern quotas. The authoring geometry and LOD-specific props remain editable.
HIGH=dict(head=4860,skin=3370,detail=620,shirt=2770,trousers=3890,seams=1160,
          gear=4740,belt=565,boots=1240,trim=580,metal=2450,skirt=580,tasset=1250,
          external=18200,external_cloth=11500)
LOW=dict(head=728,skin=435,detail=125,shirt=668,trousers=858,seams=313,
         gear=1300,belt=152,boots=470,trim=260,metal=918,skirt=278,tasset=275,
         external=4360,external_cloth=2350)


def save_file(dst):
    dst.parent.mkdir(exist_ok=True,parents=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(dst),compress=True,check_existing=False)


def prepare(ctx):
    # Collapse on individual pattern pieces. Do not merge armour flaps or the two boots.
    caps=(LOW if ctx.low else HIGH).copy()
    if ctx.key=='roman_legion':
        caps.update(skin=1130 if ctx.low else 6270,shirt=432 if ctx.low else 2090,
                    head=630 if ctx.low else 4540,metal=812 if ctx.low else 2460)
    if ctx.key=='hatamoto_samurai':
        caps.update(shirt=435 if ctx.low else 1780,trousers=715 if ctx.low else 2400,
                    skin=378 if ctx.low else 2320,head=550 if ctx.low else 3540)
    if ctx.key=='infantry' and not ctx.low:caps.update(head=5010,skin=3580,trousers=3850)
    caps.update(tailoring=450 if ctx.low else 2480,puttee=380 if ctx.low else 1400,
                greaves=350 if ctx.low else 1200)
    if ctx.key in BATCH1:
        hair=(305,1960) if ctx.key in ('journalist','rockband') else ((211,1230) if ctx.key in ('visitor_scientist_modern','archaeologist') else (110,540))
        caps.update(hair=hair[not ctx.low], detail=156 if ctx.low else 801, glasses=114 if ctx.low else 464,
                    gear=1390 if ctx.low else 4730, head=943 if ctx.low else 5600,
                    skin=594 if ctx.low else 3930, trousers=726 if ctx.low else 2630)
    if ctx.key in BATCH2+LATE:
        bare=ctx.key in ('slinger','zulu_impi','warakaq','builder')
        hair=ctx.key in ('settler','slinger','envoy','scout')
        caps.update(head=940 if ctx.low else 5110,skin=(1320 if ctx.low else 7350) if bare else (740 if ctx.low else 3940),
                    hair=(320 if ctx.low else 1990) if hair else (188 if ctx.low else 1000),
                    detail=168 if ctx.low else 874,gear=1410 if ctx.low else 4400,
                    mane=410 if ctx.low else 1600,skirt=548 if ctx.low else 2048,
                    boots=435 if ctx.low else 1530,pattern=370 if ctx.low else 1640)
    if ctx.key in LATE:
        caps.update(head=1030 if ctx.low else 4880,skin=920 if ctx.low else 4280,
            hair=288 if ctx.low else 1390,metal=1150 if ctx.low else 4550,shirt=1130 if ctx.low else 4410,
            tailoring=690 if ctx.low else 2670,gear=1760 if ctx.low else 5920,
            shield=810 if ctx.low else 3350,tasset=621 if ctx.low else 2630,boots=510 if ctx.low else 2080)
    if ctx.key=='warriormonk':
        caps['head']=1610 if ctx.low else 8000
    if ctx.key=='zulu_impi':caps['skin']=2440 if ctx.low else 12740
    hard=('puttee','greaves')
    counts=defaultdict(int)
    fixed=0
    for ob in ctx.items:
        for mod in list(ob.modifiers):
            if mod.type=='ARMATURE':ob.modifiers.remove(mod)
        ob.data.calc_loop_triangles()
        cat=ob['r5_group']
        if cat in hard or ob.get('r51_keep'):fixed+=len(ob.data.loop_triangles)
        else:counts[cat]+=len(ob.data.loop_triangles)
    # Budget the visible patterns. Protected wraps and the relief over the shins
    # are constructed for the requested LOD and keep their boundary topology.
    capacities={g:min(n,caps.get(g,500 if ctx.low else 1750)) for g,n in counts.items()}
    room=(5590 if ctx.low else 22400)-fixed
    if room<0:raise ValueError('Pattern quota exceeded by protected pieces')
    density=min(1,room/max(1,sum(capacities.values())))
    dep=bpy.context.evaluated_depsgraph_get()
    patterns={}
    for ob in ctx.items:
        cat=ob['r5_group']
        target=1 if cat in hard or ob.get('r51_keep') else density*capacities[cat]/counts[cat]
        me=ob.data
        if target<.996:
            # Preserve eyes, knuckle creases and the transitions through knees and elbows.
            protect=ob.vertex_groups.new(name='LOD reserves')
            joints=[]
            corners=[]
            for v in me.vertices:
                if len([g for g in v.groups if g.weight>.18])>1:joints.append(v.index)
                if cat=='head' and ctx.key=='warriormonk' and v.co.z>1.64:corners.append(v.index)
                if (cat=='head' or (ctx.key=='zulu_impi' and cat=='skin')) and 1.506<v.co.z<1.677 and v.co.y<-.055:corners.append(v.index)
            if cat=='skin' and ctx.key=='militaryengineer' and ctx.low:
                grip=ctx.p('socket_L')
                axis=(ctx.tip('socket_L')-grip).normalized()
                for v in me.vertices:
                    local=v.co-grip
                    if abs(local.dot(axis))<.072 and local.cross(axis).length<.031:corners.append(v.index)
            if joints:protect.add(joints,.55,'REPLACE')
            if corners:protect.add(corners,.83,'REPLACE')
            mod=ob.modifiers.new('Preserve silhouette and bends','DECIMATE')
            mod.ratio=target
            mod.use_collapse_triangulate=True
            if joints or corners:
                mod.vertex_group=protect.name
                mod.invert_vertex_group=True
                mod.vertex_group_factor=8.5 if ctx.key=='warriormonk' and cat=='head' else 2.1
        if ob.modifiers:
            dep.update()
            ev=ob.evaluated_get(dep)
            me=bpy.data.meshes.new_from_object(ev,preserve_all_data_layers=True,depsgraph=dep)
            ob.modifiers.clear()
            ob.data=me
        if ob.vertex_groups.get('LOD reserves'):ob.vertex_groups.remove(ob.vertex_groups['LOD reserves'])
        me.calc_loop_triangles()
        print("PART",cat,len(me.loop_triangles),ob.name,flush=True)
        info=np.ones((len(me.vertices),4),'f')
        info[:,0]=surface.mark(ob)/32.
        if ctx.key=='zulu_impi' and cat=='skin':
            info[attr(me.vertices,'co',3)[:,2]>1.475,0]=surface.FACE/32.
        info[:,1]=ob['r5_rough'];info[:,2]=ob['r5_metal']
        # Alpha identifies hanging cloth panels for the material pass. Retain the shade on fitted trousers.
        if ctx.key in BATCH5+BATCH6+('visitor_scientist_modern','praetorian_guard','janissary','warriormonk'):
            if cat in ('shirt','tailoring','skirt','robe','tasset','seams','pattern') or ob.name.startswith('Cloak.'):
                info[:,3]=0.
        attrib(me,'Surface',info)
        # Named source pieces survive joining as a face attribute in Blender only.
        token=len(patterns)+1
        patterns[token]=dict(name=ob.name,group=cat)
        tag=me.attributes.new(name='PatternID',type='INT',domain='FACE')
        tag.data.foreach_set('value',np.full(len(me.polygons),token,'i'))
        me.materials.clear()
    if ctx.key in ('slinger','warakaq','zulu_impi') and 'grips' in ctx.notes:
        import hidework
        hidework.final_grips(ctx)
    if ctx.key in ('rockband','journalist','journalist_operator','naturalist'):
        import civilian
        civilian.final_grips(ctx)
    if ctx.key in ('builder','militaryengineer'):
        import trades
        trades.seat_fingers(ctx)
    if ctx.key in LATE and 'external' not in ctx.notes:
        mod=outfitter(ctx.key)
        if hasattr(mod,'final_grips'):mod.final_grips(ctx)
    bpy.data.texts.new('PatternIndex.json').write(json.dumps(patterns))
    activate(ctx.items[0])
    for ob in ctx.items:ob.select_set(True)
    bpy.ops.object.join()
    ob=bpy.context.object
    me=ob.data
    ob.name='Skin.'+ctx.key
    ob['schemaVersion']=5
    ob['role']=ctx.key
    for key in ('r5_rough','r5_metal','r5_group'):
        if key in ob:del ob[key]
    bm=bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY')
    bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=.000001)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_area()<1.e-11],context='FACES_ONLY')
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
    if ctx.key in BATCH2+LATE:
        # Restore the ground plane if the quadric fit displaced a sole or toe.
        sole=[v for v in bm.verts if v.co.z<0]
        if any(v.co.z<-.002 for v in sole):raise ValueError('Check prop or stance below the ground plane')
        for v in sole:v.co.z=0
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.normal_update()
    if ctx.key=='warriormonk':
        # A cut at the cuff leaves the forearm mesh open. Resolve its outside
        # against the forearm axis before baking AO and tangent-space normals.
        tag=bm.faces.layers.int.get('PatternID')
        bare=[f for f in bm.faces if patterns[f[tag]]['group']=='skin']
        for side,sign in SIDES:
            elbow=ctx.p('DEF-forearm.'+side)
            axis=ctx.p('DEF-hand.'+side)-elbow
            arm=[f for f in bare if sign*f.calc_center_median().x>0]
            radial=0.
            for face in arm:
                vec=face.calc_center_median()-elbow
                s=vec.dot(axis)/axis.length_squared
                if .61<s<.91:
                    radial+=face.normal.dot((vec-axis*s).normalized())*face.calc_area()
            print('FOREARM_ORIENTATION',side,radial)
            if radial<0:
                bmesh.ops.reverse_faces(bm,faces=arm)
                bm.normal_update()
    for v in bm.verts:
        if v.normal.length<.1:
            for f in v.link_faces:f.smooth=False
    bm.to_mesh(me);bm.free()
    me.update()
    # Collapsing thin trim may leave coincident triangles with reversed winding.
    # Remove them before computing the UV chart, normal maps or contact surfaces.
    if ctx.key in BATCH1+BATCH2+LATE and me.validate(verbose=False,clean_customdata=False):
        me.update()
        if me.validate(verbose=True,clean_customdata=False):raise ValueError('Unstable topology')
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL',lock_active=False)
    assert not any(not v.groups for v in me.vertices),'Missing deformation weights'
    ob.modifiers.new('Deform','ARMATURE').object=ctx.rig
    ctx.notes['relativeUvDensity']=surface.unwrap(ob,ctx.low)
    print('REDUCED',ob.name,len(me.loop_triangles),flush=True)
    return ob


def raster(me,N,vis,key,external,bake):
    # Rasterise the original pigment, roughness and alloy fields directly on UV triangles.
    tri=np.empty((len(me.loop_triangles),3),np.int32)
    me.loop_triangles.foreach_get('loops',tri.ravel())
    ii=np.empty(len(me.loops),np.int32)
    me.loops.foreach_get('vertex_index',ii)
    uv=attr(me.uv_layers.active.data,'uv',2)[tri]*N-.5
    co=attr(me.vertices,'co',3)
    pigment=attr(me.color_attributes['Pigment'].data,'color',4)[:,:3]
    surf=attr(me.color_attributes['Surface'].data,'color',4)
    ink=np.column_stack([pigment,surf[:,1:3],co,surface.kind(me),surface.curvature(me),surf[:,3]]).astype('f')[ii[tri]]
    img=np.zeros((N,N,11),'f')
    valid=np.zeros((N,N),bool)
    lo=np.maximum(0,np.ceil(uv.min(1)).astype(int))
    hi=np.minimum(N-1,np.floor(uv.max(1)).astype(int))
    box=hi-lo+1
    buckets=np.ceil(np.log2(np.maximum(1,box))).astype(int)
    token=buckets[:,0]+16*buckets[:,1]
    for t in np.unique(token):
        w,h=2**int(t%16),2**int(t//16)
        yy,xx=np.indices((h,w),dtype=np.int32).reshape(2,-1)
        ids=np.flatnonzero(token==t)
        chunk=max(1,260000//(w*h))
        for j in range(0,len(ids),chunk):
            ix=ids[j:j+chunk]
            a,b,c=uv[ix].transpose(1,0,2)
            bu,bv=(b-a).T;cu,cv=(c-a).T
            det=bu*cv-bv*cu
            x=lo[ix,:1]+xx[None,:];y=lo[ix,1:]+yy[None,:]
            u,v=x-a[:,:1],y-a[:,1:]
            den=np.where(abs(det)>1.e-9,det,1.)[:,None]
            beta=(u*cv[:,None]-v*cu[:,None])/den
            gamma=(v*bu[:,None]-u*bv[:,None])/den
            mask=(beta>=-.0001)&(gamma>=-.0001)&(beta+gamma<=1.0001)&(abs(det[:,None])>1e-9)&(x<N)&(y<N)
            row,col=np.nonzero(mask)
            p,q,r=ink[ix[row]].transpose(1,0,2)
            img[y[row,col],x[row,col]]=p+(q-p)*beta[row,col,None]+(r-p)*gamma[row,col,None]
            valid[y[row,col],x[row,col]]=True
    # A subpixel island still needs a representative texel. Keep covered samples intact.
    mid=np.clip(np.rint(uv.mean(1)).astype(int),0,N-1)
    fill=~valid[mid[:,1],mid[:,0]]
    x,y=mid[fill].T
    img[y,x]=ink[fill].mean(1);valid[y,x]=True
    coverage=valid.mean()
    bake['uvCoverage']=round(float(coverage),5)
    bake['sampledMin']=round(float(vis[valid].min()),5)
    bake['sampledMean']=round(float(vis[valid].mean()),5)
    bake['sampledStd']=round(float(vis[valid].std()),5)
    if bake['sampledStd']<.025:raise ValueError('AO has no meaningful surface variation')
    color,normal,orm=surface.shade(img,valid,vis,key,external)
    packed=np.concatenate((color,normal,orm),axis=2).astype('f')
    for _ in range(5 if N==512 else 7):
        todo=~valid
        for d,ax in [(1,0),(-1,0),(1,1),(-1,1)]:
            take=todo & np.roll(~todo,d,axis=ax) & ~valid
            y,x=np.nonzero(take)
            packed[y,x]=packed[(y-d*(ax==0))%N,(x-d*(ax==1))%N]
            valid[take]=True
    packed[~valid]=[.086,.067,.048,.5,.5,1.,.99,.74,.02]
    print('UV_COVERAGE',round(coverage,4),flush=True)
    return packed[:,:,:3],packed[:,:,3:6],packed[:,:,6:9]


def finish(ob,ctx):
    me=ob.data
    size=512 if ctx.low else 1024
    vis,ctx.notes['bake']=surface.occlusion(ob,size)
    ctx.notes['bake']['quality']=surface.WEBP_QUALITY
    color,normal,orm=raster(me,size,vis,ctx.key,'external' in ctx.notes,ctx.notes['bake'])
    mat=bpy.data.materials.new('R5 | '+ob['role'])
    me.materials.clear();me.materials.append(mat)
    mat.use_nodes=True
    mat.use_backface_culling=False
    nt=mat.node_tree
    nodes=nt.nodes
    bsdf=nodes.get('Principled BSDF')
    def texture(name,a,y,linear):
        image=bpy.data.images.new(ob['role']+'.'+name,width=size,height=size,alpha=False)
        image.colorspace_settings.name='Non-Color' if linear else 'sRGB'
        rgba=np.ones((size,size,4),'f')
        # Byte-backed Blender images take encoded byte values in their pixel buffer.
        rgba[:,:,:3]=np.clip(a,0,1) if linear else np.where(a<=.0031308,a*12.92,1.055*np.maximum(0,a)**(1/2.4)-.055)
        image.pixels.foreach_set(rgba.ravel())
        image.update()
        image.file_format='PNG'
        image.pack()
        tex=nodes.new('ShaderNodeTexImage')
        tex.image=image
        tex.location=(-900,y)
        return tex.outputs['Color']
    nt.links.new(texture('Albedo',color,290,False),bsdf.inputs['Base Color'])
    nm=nodes.new('ShaderNodeNormalMap');nm.location=(-400,-380)
    nt.links.new(texture('Normal',normal,-375,True),nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'],bsdf.inputs['Normal'])
    spl=nodes.new('ShaderNodeSeparateColor');spl.location=(-390,-33)
    nt.links.new(texture('ORM',orm,-32,True),spl.inputs['Color'])
    nt.links.new(spl.outputs['Green'],bsdf.inputs['Roughness'])
    nt.links.new(spl.outputs['Blue'],bsdf.inputs['Metallic'])
    # Blender's glTF exporter recognises this named group and packs the channels together.
    from io_scene_gltf2.blender.com.material_helpers import create_settings_group,get_gltf_node_name
    socket=nodes.new('ShaderNodeGroup')
    socket.node_tree=bpy.data.node_groups.get(get_gltf_node_name()) or create_settings_group(get_gltf_node_name())
    socket.location=(-50,-625)
    nt.links.new(spl.outputs['Red'],socket.inputs['Occlusion'])
    me.update()


def publish(ctx):
    tier=TIERS[ctx.low]
    scene=bpy.context.scene
    scene.display.shading.color_type='VERTEX'
    scene.display.shading.light='STUDIO'
    scene.view_settings.view_transform='Standard'
    from pathlib import Path
    from retarget import apply
    motion=apply(ctx)
    if any(k.startswith(('tasset_','robe_')) for k in ctx.choice):
        ctx.notes['clothBones']=[k for k in ctx.choice if k.startswith(('tasset_','robe_'))]
    from sections import dimensions
    ctx.notes['widths']=dimensions(ctx)
    ctx.notes['motion']=motion
    print('NOTES',ctx.notes,flush=True)
    folder=destination(ctx.key)
    log=folder/'metrics'/tier
    log.mkdir(parents=True,exist_ok=True)
    part=ctx.key+'.blend'
    save_file(folder/'blend'/tier/part)
    ob=prepare(ctx)
    finish(ob,ctx)
    (log/(ctx.key+'.json')).write_text(json.dumps(ctx.notes,indent=2,default=list),encoding='utf8')
    scene.display.shading.color_type='TEXTURE'
    # A positive uniform unit conversion. The Blender armature stays in metres,
    # matching FBX inputs and retaining local translations in the action tracks.
    ctx.rig.scale=(POSE_SCALE*(1.056 if ctx.key=='journalist_operator' else 1),)*3
    activate(ctx.rig)
    ob.select_set(True)
    scene.frame_set(1)
    bpy.context.view_layer.update()
    dst=folder/tier/(ctx.key+'.glb')
    dst.parent.mkdir(parents=True,exist_ok=True)
    save_file(folder/'baked'/tier/part)
    # The saved master is authoritative. Reload it before computing tangents,
    # including any normal cache updates Blender performs on file load.
    from_baked(ctx.key,tier,folder)


def export_selected(dst,animated):
    """Export the selected rig and skinned meshes from the packed Blender document."""
    opt=dict(filepath=str(dst),export_format='GLB',use_selection=True,export_yup=True,
             export_skins=True,export_texcoords=True,export_normals=True,export_tangents=True,
             export_extras=True,export_vertex_color='NONE',export_image_format='WEBP',
             export_image_quality=surface.WEBP_QUALITY,export_image_webp_fallback=False,
             export_animations=animated,export_animation_mode='ACTIONS',
             export_frame_step=1,export_frame_range=False,export_anim_slide_to_zero=True,export_force_sampling=False,export_optimize_animation_size=False,
             export_current_frame=False,export_rest_position_armature=True)
    assert 'FINISHED' in bpy.ops.export_scene.gltf(**opt)
    print('EXPORTED',dst,dst.stat().st_size,flush=True)


def from_baked(key,tier,directory=None):
    """Reopen a packed master to pick up a hand edit without re-running the tailor."""
    if directory is None:directory=destination(key)
    if key not in PILOTS+BATCH1+BATCH2+LATE or tier not in TIERS:raise ValueError('R5 pilot master required')
    bpy.ops.wm.open_mainfile(filepath=str(destination(key)/'baked'/tier/(key+'.blend')),load_ui=False,use_scripts=False)
    rig=bpy.data.objects['R5.'+key]
    assert rig.get('schemaVersion')==5
    activate(rig)
    parts=[obj for obj in rig.children if obj.type=='MESH' and obj.get('schemaVersion')==5]
    if not parts:raise ValueError('Missing bound R5 skin')
    for ob in parts:ob.select_set(True)
    bpy.context.scene.frame_set(1)
    bpy.context.view_layer.update()
    (directory/tier).mkdir(exist_ok=True,parents=True)
    export_selected(directory/tier/(key+'.glb'),bool(rig.animation_data and rig.animation_data.action))
