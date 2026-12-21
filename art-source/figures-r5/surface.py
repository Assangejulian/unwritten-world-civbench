"""R5.2 cloth, patina and material response in authoring metres."""
from workshop import *
from time import monotonic

CLOTH,FACE,DETAIL,SKIN,ARMOUR,SHIELD,FLAG,LEATHER,WOOD,BOOT,GLOVE,PUTTEE=range(12)
NAMES=('woven','face','eye','skin','plate','shield','banner','hide','wood','boot','glove','puttee','leopard','andean','pelt','rawhide')
DENSITY=np.array([1.,1.98,2.42,1.06,1.29,1.34,1.34,1.04,.98,.91,1.07,.99,1.29,1.32,1.1,1.19],'f')
NAMES+=tuple(f'legion{i}' for i in range(8))+tuple(f'silk{i}' for i in range(4))+('brocade','quilt','scales','cotton')
DENSITY=np.append(DENSITY,np.array([1.28]*16,'f'))
AO_METRES=.18
CONTACT_STRENGTH=.46
WEBP_QUALITY=88
HAIR=len(NAMES)
NAMES+=('hair',)
DENSITY=np.append(DENSITY,np.float32(1.24))


def mark(ob):
    cat=ob['r5_group']
    label=ob.name.lower()
    if cat=='hair' or ob.get('r52_strand') or 'face.brows' in label or 'face.moustache' in label:return HAIR
    if cat=='head':return FACE
    if cat=='detail':return DETAIL
    if cat=='skin':return GLOVE if any(x in label for x in ('kote','gloves')) else SKIN
    if cat=='puttee':return PUTTEE
    if cat=='boots':return BOOT
    if 'r51_surface' in ob:return NAMES.index(ob['r51_surface'])
    if any(key in label for key in ('scutum','shield')):return SHIELD
    if any(key in label for key in ('sashimono','banner','flag')):return FLAG
    if any(key in label for key in ('glove','kote')):return GLOVE
    if any(key in label for key in ('caligae','shoe','boot','sandal')):return BOOT
    if any(key in label for key in ('puttee','gaiter','wraps')):return PUTTEE
    if any(key in label for key in ('leather','strap','brace','suspend','pouch','cartridge','sling','balteus','belt','thong','buckle')):return LEATHER
    if cat in ('metal','greaves') or ob['r5_metal']>.35:return ARMOUR
    if cat=='gear' and 'walnut' in label:return WOOD
    return CLOTH


def kind(me):
    return np.rint(attr(me.color_attributes['Surface'].data,'color',4)[:,0]*32).astype(np.int32)


def unwrap(ob,low):
    me=ob.data
    codes=kind(me)
    original=attr(me.vertices,'co',3)
    # Every continuous pattern has one constant density factor. Only the
    # projection uses this metric, then restore the original rig-space positions.
    scaled=original*DENSITY[codes,None]
    continuous=ob.get('role')=='zulu_impi'
    if continuous:
        # The head and torso share the same neck loops. Scale around the neck
        # with a gradual transition so UVs do not stretch across adjacent islands.
        region=(codes==FACE)|(codes==SKIN)
        neck=np.array([0.,-.038,1.475],'f')
        blend=np.clip((original[region,2:3]-1.445)/.083,0,1)
        factor=DENSITY[SKIN]+(DENSITY[FACE]-DENSITY[SKIN])*blend*blend*(3-2*blend)
        scaled[region]=(original[region]-neck)*factor+neck*DENSITY[SKIN]
    me.vertices.foreach_set('co',scaled.ravel())
    me.update()
    if not me.uv_layers:me.uv_layers.new(name='Tailored')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    gap=(.005 if low else .00395) if continuous else (.003 if low else .00185)
    bpy.ops.uv.smart_project(angle_limit=radians(62),island_margin=gap,
                             margin_method='ADD',correct_aspect=True,scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    me.vertices.foreach_set('co',original.ravel())
    me.update()
    me.calc_loop_triangles()
    return {NAMES[i]:float(round(float(DENSITY[i]),3)) for i in np.unique(codes)}


def curvature(me):
    # Signed normal variation in object space, area-independent at UV seams.
    normal=attr(me.vertices,'normal',3)
    xyz=attr(me.vertices,'co',3)
    edges=np.empty((len(me.edges),2),np.int32)
    me.edges.foreach_get('vertices',edges.ravel())
    i,j=edges.T
    vec=xyz[j]-xyz[i]
    size=np.linalg.norm(vec,axis=1)
    bend=((normal[j]-normal[i])*vec).sum(1)/np.maximum(.0006,size)
    def neighbourhood(w):
        return np.bincount(i,w,minlength=len(xyz))+np.bincount(j,w,minlength=len(xyz))
    count=np.maximum(1,neighbourhood(np.ones(len(i),'f')))
    edge=neighbourhood(bend)/count
    smooth=(np.bincount(i,edge[j],minlength=len(xyz))+np.bincount(j,edge[i],minlength=len(xyz)))/count
    return np.clip(edge*.75+smooth*.25,-.69,.86).astype('f')


def occlusion(ob,size):
    # Bake the actual, skinned rest geometry with bounded hemisphere rays.
    # The only renderable receiver is the merged pilot. No hidden source bodies.
    start=monotonic()
    scene=bpy.context.scene
    engine=scene.render.engine
    cfg=scene.cycles
    old=(cfg.device,cfg.samples,cfg.use_adaptive_sampling,cfg.use_denoising)
    state=ob.parent.data.pose_position
    ob.parent.data.pose_position='REST'
    surface=bpy.data.materials.new('R51 occlusion receiver')
    surface.use_nodes=True
    me=ob.data
    me.materials.clear()
    me.materials.append(surface)
    nt=surface.node_tree
    nt.nodes.clear()
    ao=nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples=12
    ao.only_local=True
    ao.inputs['Distance'].default_value=AO_METRES
    emit=nt.nodes.new('ShaderNodeEmission')
    nt.links.new(ao.outputs['AO'],emit.inputs['Color'])
    nt.links.new(emit.outputs['Emission'],nt.nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
    bake=bpy.data.images.new('R52 visibility',width=size,height=size,alpha=True,float_buffer=True)
    bake.colorspace_settings.name='Non-Color'
    target=nt.nodes.new('ShaderNodeTexImage')
    target.image=bake
    nt.nodes.active=target
    activate(ob)
    try:
        scene.render.engine='CYCLES'
        cfg.device='CPU';cfg.samples=5 if size>512 else 4
        cfg.use_adaptive_sampling=False;cfg.use_denoising=False
        bpy.context.view_layer.update()
        result=bpy.ops.object.bake(type='EMIT',use_clear=True,margin=3,margin_type='EXTEND',
                                    use_selected_to_active=False,target='IMAGE_TEXTURES')
        if 'FINISHED' not in result:raise RuntimeError('Cycles occlusion pass failed')
        image=np.empty((size,size,4),dtype='f')
        bake.pixels.foreach_get(image.ravel())
    finally:
        me.materials.clear()
        bpy.data.materials.remove(surface)
        bpy.data.images.remove(bake)
        scene.render.engine=engine
        cfg.device,cfg.samples,cfg.use_adaptive_sampling,cfg.use_denoising=old
        ob.parent.data.pose_position=state
    vis=image[:,:,0]
    if not np.isfinite(vis).all() or np.std(vis)<.025:raise RuntimeError('Invalid AO bake')
    info=dict(device='Cycles CPU',distance=AO_METRES,aoNodeSamples=12,renderSamples=5 if size>512 else 4,baseStrength=CONTACT_STRENGTH)
    print('CYCLES_AO',ob.name,info,round(monotonic()-start,2),flush=True)
    # Smooth high-frequency sampling error, keeping chart and fold boundaries.
    base=vis.copy()
    weight=np.ones_like(vis)
    for axis in (0,1):
        for off in (-1,1):
            other=np.roll(vis,off,axis)
            w=np.clip(1.04-abs(other-vis)*1.75,0,.85)
            base+=w*other;weight+=w
    # Small residual bounce keeps heavily nested parts legible under map light.
    return (.155+.845*np.clip(base/weight,0,1)).astype('f'),info


def shade(img,mask,vis,key,external):
    x,y,z=img[:,:,5:8].transpose(2,0,1)
    rough,metal=img[:,:,3].copy(),img[:,:,4].copy()
    k=np.rint(img[:,:,8]).astype(np.int32)
    bend=img[:,:,9]
    color=img[:,:,:3].copy()
    wear=np.maximum(bend,0.)**.78
    fold=np.maximum(-bend,0.)
    shade=1.-vis
    skin=(k==SKIN)|(k==FACE)
    leather=(k==LEATHER)|(k==GLOVE)|(k==BOOT)
    iron=(k==ARMOUR)|(metal>.38)
    # Legion quilt, silk, the ceremonial patterns and the ranged fabrics share a woven ground.
    fabric=np.isin(k,[CLOTH,FLAG,PUTTEE,13,20,21,24,25,26,28,29,31]) & ~iron
    if key=='visitor_general':fabric&=k!=25
    # Large and fine weave run in the same physical frame across every UV island.
    w=x+.67*y+.008*np.sin(z*41+y*19)
    flap=np.sin(43*w-31*z)*np.cos(z*58+y*32)
    bias=np.sin(65*x+27*z)*np.cos(92*y-33*z)
    warp=np.sin(710*w+54*z)
    fill=np.cos(693*z-65*y+2*warp)
    twill=np.sin(538*(w+z)+1.8*fill)
    weave=.38*warp*fill+.62*twill
    # Folds converge at mechanical constraints and loosen towards the hem.
    ankle=np.exp(-((z-.182)/.063)**2)
    knee=np.exp(-((z-.493)/.094)**2)
    waist=np.exp(-((z-1.045)/.076)**2)
    elbow=np.exp(-((z-1.13)/.105)**2)*np.clip((abs(x)-.166)*14,0,1)
    # Hanging fabric falls vertically past the knee. Only trousers bunch at the leg joints.
    tucked=img[:,:,10]>.5
    pull=np.minimum(1,(ankle+knee)*tucked+waist+elbow)
    crimp=np.sin(z*143+np.sin(41*w+3*y)+3.35*np.sin(x*23+z*9))
    vertical=np.cos(w*103+3.1*np.sin(y*18+z*4.2)+z*4)
    pleats=(vertical-.5*vertical**2)*np.clip((1.18-z)*3.8,0,1)*(1-.73*pull)
    stress=.53*pleats+pull*(crimp-.39*crimp**2)
    seam=np.maximum(waist,np.exp(-((z-1.437)/.044)**2))*shade
    height=fabric*(.095*weave+.083*flap+.038*bias+.22*stress-.21*fold+.064*wear)
    brightness=1+fabric*(.085*flap+.065*bias+.087*weave-.39*fold+.17*wear+.146*stress-.3*seam)
    if key in ('fieldmedic','naturalist','settler','spearman','warrior','skirmisher','persian_immortal'):
        brightness-=fabric*(.064+.13*shade)
        color[:,:,1]*=1-.059*fabric
    hair=(k==HAIR)
    strand=np.sin(674*w+3.1*np.sin(32*z+4*y)+.93*np.sin(222*w+36*z))
    height+=hair*(.081*strand+.076*flap-.115*fold)
    brightness+=hair*(.19*strand+.13*wear-.36*fold)
    rough[hair]=.614-.064*strand[hair]
    rough+=fabric*(.061*weave-.022*bias)
    # Rolled rim highlights, nicks and the dark lacquer line below each plate.
    brush=np.sin(922*z+np.sin(75*x+63*y))*np.cos(23*x+36*y)
    polished=iron*(.65*wear+.35*np.maximum(0,brush-.46))
    brightness+=iron*(.19*wear-.36*fold-.20*shade+.052*brush+.037*flap)
    rough-=.15*polished
    height+=iron*(.041*brush+.106*wear-.126*fold+.027*bias)
    color+=polished[:,:,None]*np.array([.108,.092,.061],'f')
    wood=(k==WOOD)
    grain=np.cos(z*407-91*x+3.2*np.sin(26*z+18*x))*np.cos(y*86)
    brightness+=wood*(.116*grain+.157*wear-.08*shade)
    height+=wood*.031*grain
    # Fine saddle stitching follows the curved band at the waist and boot welts.
    stitch=np.maximum(0,np.cos(748*(x+.85*y)))**1.6
    hem=np.minimum.reduce([abs(z-1.011),abs(z-1.057),abs(z-.058),abs(z-.145)])
    stitched=np.exp(-((hem/.0026)**2))*stitch
    pores=np.sin(423*(x-y)+2.2*warp)*np.cos(638*z+31*y)
    brightness+=leather*(.075*pores+.15*wear-.20*fold+.07*bias+.45*stitched)
    rough+=leather*(.078*pores-.064*wear)
    height+=leather*(.029*pores+.13*stitched+.041*wear)
    # Local skin tones on the MPFB surface retain the painted anatomical markings.
    brightness+=skin*(.093*wear-.16*fold+.018*flap)
    rough[skin]=.65+.031*bias[skin]-.038*wear[skin]
    color*=np.maximum(.18,brightness)[:,:,None]
    dust=(fabric|leather|iron)*np.clip((.315-z+.021*bias)/.30,0,1)**1.7
    color=color*(1-.21*dust[:,:,None])+dust[:,:,None]*np.array([.035,.023,.011],'f')
    height=height.astype('f')
    if key=='hatamoto_samurai' and not external:
        import samurai
        samurai.textile(x,y,z,rough,metal,color,height)
    if key=='specops' and not external:
        import service
        service.textile(key,x,y,z,rough,metal,color,height,k)
    if key=='rockband' and not external:
        import civilian
        civilian.corduroy(x,y,z,rough,color,height,k)
    if key in ('warakaq','zulu_impi','slinger') and not external:
        import hidework
        hidework.paint(key,x,y,z,rough,metal,color,height,k)
    if key in LATE and not external:
        module=outfitter(key)
        if hasattr(module,'paint'):module.paint(key,x,y,z,rough,metal,color,height,k)
    color*=1-CONTACT_STRENGTH*shade[:,:,None]
    height=np.where(mask,height,0)
    # Differentiate physical detail only between neighbours in the same chart.
    def slope(axis):
        other=np.roll(height,1,axis)
        dz=np.roll(z,1,axis)-z;dx=np.roll(x,1,axis)-x;dy=np.roll(y,1,axis)-y
        distance=np.sqrt(dx*dx+dy*dy+dz*dz)
        same=mask & np.roll(mask,1,axis) & (np.roll(k,1,axis)==k) & (distance<.017)
        # Normalize the relief by local texel footprint. Limit grazing slopes and UV seams.
        gain=np.clip(.0047/np.maximum(distance,.0005),.75,2.85)
        return np.where(same,np.clip((height-other)*gain,-.59,.59),0.)
    dx,dy=slope(1),slope(0)
    normal=np.stack([-dx,-dy,np.ones_like(dx)],-1)
    normal=.5+.5*normal/np.linalg.norm(normal,axis=2,keepdims=True)
    orm=np.stack([vis,np.clip(rough,.23,.96),np.clip(metal,0,1)],-1)
    return np.clip(color,0,1),normal,orm
