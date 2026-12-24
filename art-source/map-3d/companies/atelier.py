"""Sculpted cross sections in map space (+Y up, +Z forward). Blender 4.5."""
import bpy, math, json, struct, array, functools
from math import pi, sin, cos, sqrt, tau
from mathutils import Vector as V, Matrix

gold='c69d5a'; brass='986434'; silver='c3c2b9'; iron='49484a'; steel='848789'; ink='242226'
hide='513428'; leather='804730'; wood='956134'; bone='dfceb0'; white='fff3d5'; black='151b22'
teal='21777d'; red='b12630'; blue='294975'; moss='586749'; plum='572d55'
# Packed surface classes are exported independently from pigment.
MATERIALS={}
def enamel(*hues,metal=.77,finish=236):
    for hue in hues:MATERIALS[hue]=(round(255*metal),finish)
    return hues[0]
@functools.lru_cache(None)
def rgb(c):
    return tuple(((int(c[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))
def tint(c,f):
    return ''.join('%02x'%min(255,max(0,round(int(c[i:i+2],16)*f))) for i in (0,2,4))
def blender(p): return p[0],-p[2],p[1]
def vec(p): return p[0],p[2],-p[1]

class Sculpt:
    def __init__(s,key,low):
        s.key=key;s.low=low;s.xyz=[];s.faces=[];s.colors=[];s.metal=[];s.surface=[];s.bones={};s.joints=[];s.weights=[];s.edge={};s.sheet=set()
        s.origin=V((0,0,0));s.size=1;s.current=None
        s.portraits={}
        s.joint('root',None,(0,0,0))
    def joint(s,name,parent,p):
        s.bones[name]=(parent,V(p)*s.size+s.origin,len(s.bones))
        s.use(name)
    def use(s,name): s.current=name
    def point(s,p,c,f=1,blend=0):
        s.xyz.append(blender(V(p)*s.size+s.origin))
        parent,_,index=s.bones[s.current]
        s.joints.append((index,s.bones[parent][2] if parent else 0,0,0))
        w=round(blend*255);s.weights.append((255-w,w,0,0))
        s.colors.append(tuple(min(65535,round(x*f*65535)) for x in rgb(c)))
        if c in MATERIALS:
            metal,surface=MATERIALS[c];s.metal.append(metal);s.surface.append(surface)
            return
        metal=c in (gold,brass,silver,iron,steel,'302e2a','5a5a57','595456','3f4044','777674','393c41','222632')
        s.metal.append(221 if metal else 2)
        # Bind-space surface class encoded in the existing packed material channel.
        luminous=c in ('70faff','bcffff','ff9347','0addf5')
        s.surface.append(201 if luminous else 245 if metal else 154 if c in (hide,leather,wood,'422919','75432d') else
                         38 if c in ('ba744c','ce9067','d9a072','ac6347','c08358','79452f','cf956e','a66543','a76a46','bf8053','af724a') else 95)
    def loft(s,rings,c,n=16,fold=0,warp=None,blend=None):
        # Rings are (height, radius X, radius Z, offset Z, offset X).
        n=max(5,n//3) if s.low else n
        base=len(s.xyz)
        for j,row in enumerate(rings):
            y,w,d,z,x=(tuple(row)+(0,0))[:5]
            for i in range(n):
                a=tau*i/n
                q=1+fold*cos(a*8+j*.16)
                p=(x+w*cos(a)*q,y,z+d*sin(a)*q)
                if warp:p=warp(*p,a,j)
                s.point(p,c,(.78 if j==0 else .92 if j==1 else 1)*(.96+.04*cos(5*a)+fold*2*cos(8*a)),blend(j) if blend else 0)
            if j:
                for i in range(n):
                    a=base+(j-1)*n+i;b=base+(j-1)*n+(i+1)%n
                    s.faces.append((a,a+n,b+n,b))
        s.faces.append(tuple(range(base,base+n)))
        end=base+len(rings)*n
        s.faces.append(tuple(reversed(range(end-n,end))))
    def contour(s,knots,c,n=10,weights=None):
        # Transport the section along the centre line without axial flips.
        points=[V(p[:3]) for p in knots]
        frames=[]
        for i,p in enumerate(points):
            axis=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
            u=axis.orthogonal() if not frames else frames[-1][0]
            u=(u-axis*u.dot(axis)).normalized()
            frames.append((u,u.cross(axis)))
        def cut(x,y,z,t,j):return points[j]+x*frames[j][0]+z*frames[j][1]
        s.loft([(i,p[3],p[3]) for i,p in enumerate(knots)],c,n,warp=cut,blend=weights)
    def orb(s,p,r,c,n=12):
        if s.low and max(r)<.101:return
        x,y,z=p;w,h,d=r
        steps=4 if s.low else max(6,n//2)
        s.loft([(y+h*sin(a),w*cos(a),d*cos(a),z,x) for a in
                [pi*(i/steps-.5)*.983 for i in range(steps+1)]],c,n)
    def rod(s,a,b,r,c,tip=None,n=10):
        if s.low and max(r,tip or r)<.055 and sum((x-y)**2 for x,y in zip(a,b))<1.254:return
        a,b=V(a),V(b);v=(b-a).normalized()
        u=v.orthogonal().normalized();w=u.cross(v)
        def sweep(x,y,z,t,j):return (b if j else a)+x*u+z*w
        h=r if tip is None else tip
        s.loft([(0,r,r),(1,h,h)],c,n,warp=sweep)
    def line(s,ps,r,c,n=8):
        for a,b in zip(ps,ps[1:]):s.rod(a,b,r,c,n=n)
    def box(s,p,d,c,rot=(0,0,0),bevel=.08):
        if s.low and sorted(d)[1]<.121:return
        from mathutils import Euler
        x,y,z=[v*.5 for v in d];b=min(x,y,z)*bevel
        basis=Euler(rot).to_matrix();center=V(p)
        if s.low:
            shape=[(-x,-z),(x,-z),(x,z),(-x,z)]
            bands=[(-y,1),(y,1)]
        else:
            shape=[(-x+b,-z),(x-b,-z),(x,-z+b),(x,z-b),(x-b,z),(-x+b,z),(-x,z-b),(-x,-z+b)]
            bands=[(-y,.96),(-y+b,1),(y-b,1),(y,.96)]
        n=len(shape);base=len(s.xyz)
        for j,(h,k) in enumerate(bands):
            for a,t in shape:s.point(center+basis@V((a*k,h,t*k)),c,.71 if j==0 else 1)
            if j:
                for i in range(n):
                    a=base+(j-1)*n+i;q=base+(j-1)*n+(i+1)%n
                    s.faces.append((a,a+n,q+n,q))
        s.faces.append(tuple(range(base,base+n)));end=len(s.xyz)
        s.faces.append(tuple(reversed(range(end-n,end))))
    def panel(s,points,c):
        start=len(s.xyz)
        for i,p in enumerate(points):s.point(p,c,.88 if i%2 else 1)
        s.faces.append(tuple(range(start,len(s.xyz))))
        s.sheet.update(range(start,len(s.xyz)))
    def occlusion(s,m):
        # The wide lobe colours the pigment. A second, short lobe masks
        # reflected light between layers of fabric, hair and metal plates.
        # Both come from the same local rays, independent of the map camera.
        from mathutils.bvhtree import BVHTree
        tree=BVHTree.FromPolygons(s.xyz,s.faces,epsilon=.00001)
        count=6 if s.low else 15
        rays=[]
        for i in range(count):
            z=sqrt((i+.42)/count)
            r=sqrt(1-z*z)
            rays.append(V((cos(i*2.4)*r,sin(i*2.4)*r,z)))
        near=bytearray([255])*len(s.xyz)
        for v in m.vertices:
            n=v.normal
            if n.length_squared<.5:continue
            index=v.index
            frame=n.to_track_quat('Z','Y')
            best=-1
            contact=0
            for side in (1,-1) if index in s.sheet else (1,):
                origin=v.co+n*(side*.018)
                depth=0
                crevice=0
                for q in rays:
                    d=tree.ray_cast(origin,(frame@q)*side,.887)[3]
                    if d is not None:
                        depth+=1-d/.887
                        if d<.349:crevice+=1-d/.349
                    if side<0 and 1-depth/count<=best:break
                openness=1-depth/count
                if openness>best:
                    best=openness
                    contact=crevice/count
                if best>.867:break
            strength=.612 if s.surface[index]==38 else .867
            if s.low:strength*=.771
            shade=1.006-strength*(1-best)
            s.colors[index]=tuple(min(65535,round(x*shade)) for x in s.colors[index])
            near[index]=max(0,min(255,round(255*(1-contact))))
        return near

    def bake(s,folder,mat):
        # Mesh topology, normals and face triangulation are evaluated by Blender.
        m=bpy.data.meshes.new(s.key)
        m.from_pydata(s.xyz,[],s.faces,shade_flat=False)
        m.update()
        if m.validate(verbose=False):raise RuntimeError('Invalid topology: '+s.key)
        m.calc_loop_triangles()
        if not s.low:
            hard=s.key in ('tank','modernarmor','mechanized','antiair','sam','rocketartillery','ambulance')
            m.set_sharp_from_angle(angle=.667 if hard else 1.046)
        contact=s.occlusion(m)
        cols=m.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
        cols.data.foreach_set('color',array.array('f',(f/65535 for c in s.colors for f in (*c,65535))))
        metals=m.attributes.new('Alloy','FLOAT','POINT')
        metals.data.foreach_set('value',array.array('f',(f/255 for f in s.metal)))
        finish=m.attributes.new('Finish','FLOAT','POINT')
        finish.data.foreach_set('value',array.array('f',(f/255 for f in s.surface)))
        bevel=m.attributes.new('Edging','FLOAT','POINT')
        bevel.data.foreach_set('value',array.array('f',(s.edge.get(i,0)/255 for i in range(len(s.xyz)))))
        # Keep the split loop normals across hard folds. Averaging caps and
        # sidewalls together turns every buckle, plate and plank into putty.
        if s.low:
            order=list(range(len(m.vertices)))
            normals=[vec(v.normal) for v in m.vertices]
            ix=[v for face in m.loop_triangles for v in face.vertices]
        else:
            order=[];normals=[];remap={};loop_ix=[]
            values=array.array('f',[0])*(len(m.loops)*3)
            m.corner_normals.foreach_get('vector',values)
            for i,loop in enumerate(m.loops):
                normal=vec(values[i*3:i*3+3]);v=loop.vertex_index
                tag=(v,*normal)
                if tag not in remap:
                    remap[tag]=len(order);order.append(v);normals.append(normal)
                loop_ix.append(remap[tag])
            ix=[loop_ix[i] for face in m.loop_triangles for i in face.loops]
        coords=[vec(s.xyz[i]) for i in order];size=len(order)
        doc={'asset':{'version':'2.0','generator':'CivBench / Blender '+bpy.app.version_string},
             'scene':0,'scenes':[{'nodes':[0,1]}],'accessors':[],'bufferViews':[],'buffers':[],
             'materials':[{'doubleSided':True,'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':.72}}]}
        binary=bytearray()
        def put(data,kind,typ,norm=False,**kwargs):
            code,num={'f':(5126,4),'H':(5123,2),'I':(5125,4),'B':(5121,1)}[kind]
            width={'VEC3':3,'VEC4':4,'SCALAR':1,'MAT4':16}[typ]
            buf=array.array(kind,data).tobytes();idx=len(doc['accessors'])
            doc['bufferViews'].append(dict(buffer=0,byteOffset=len(binary),byteLength=len(buf)))
            doc['accessors'].append(dict(bufferView=idx,componentType=code,count=len(buf)//num//width,type=typ,**kwargs))
            if norm:doc['accessors'][-1]['normalized']=True
            binary.extend(buf);binary.extend(bytes(-len(binary)%4))
            return idx
        flat=lambda items:(v for row in items for v in row)
        mn=list(map(min,zip(*coords)));mx=list(map(max,zip(*coords)))
        attrs=dict(POSITION=put(flat(coords),'f','VEC3',min=mn,max=mx),NORMAL=put(flat(normals),'f','VEC3'),
                   COLOR_0=put((v for i in order for v in (*s.colors[i],65535)),'H','VEC4',True),
                   JOINTS_0=put(flat(s.joints[i] for i in order),'B','VEC4'),WEIGHTS_0=put(flat(s.weights[i] for i in order),'B','VEC4',True),
                   _ALLOY=put((v for i in order for v in (s.metal[i],s.surface[i],s.edge.get(i,0),contact[i])),'B','VEC4',True))
        doc['meshes']=[{'primitives':[dict(attributes=attrs,indices=put(ix,'H' if size<65536 else 'I','SCALAR'),material=0)]}]
        nodes=[{'name':s.key,'mesh':0,'skin':0}];inv=[]
        if hasattr(s,'water'):
            nodes[0]['extras']={'water':s.water}
        if hasattr(s,'tracks'):
            nodes[0]['extras']={'tracks':s.tracks}
        for name,(parent,p,i) in s.bones.items():
            node=dict(name=name,translation=list(p-s.bones[parent][1] if parent else p))
            nodes.append(node)
            if parent:nodes[1+s.bones[parent][2]].setdefault('children',[]).append(1+i)
            inv.extend([1,0,0,0,0,1,0,0,0,0,1,0,-p.x,-p.y,-p.z,1])
        doc['nodes']=nodes
        if s.portraits:doc['asset']['extras']={'mpfbForms':s.portraits}
        if hasattr(s,'deck_heads'):doc['asset'].setdefault('extras',{})['mpfbDeckHands']=s.deck_heads
        doc['skins']=[dict(joints=list(range(1,len(nodes))),skeleton=1,inverseBindMatrices=put(inv,'f','MAT4'))]
        doc['buffers'].append({'byteLength':len(binary)})
        js=json.dumps(doc,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
        with (folder/(s.key+'.glb')).open('wb') as f:
            f.write(struct.pack('<4sIIII',b'glTF',2,28+len(js)+len(binary),len(js),0x4e4f534a))
            f.write(js);f.write(struct.pack('<II',len(binary),0x004e4942));f.write(binary)
        if s.low:bpy.data.meshes.remove(m)
        else:
            o=bpy.data.objects.new(s.key,m);bpy.context.collection.objects.link(o)
            if s.portraits:o['MPFB portraits']=json.dumps(s.portraits)
            if hasattr(s,'water'):
                o['Half beams']=s.water['breadths']
                o['Waterline length']=s.water['length']*2
            m.materials.append(mat)
            # Assemble every weight bucket in one pass, including paired rigs.
            groups=[{} for _ in s.bones]
            for i,(ids,ws) in enumerate(zip(s.joints,s.weights)):
                groups[ids[0]].setdefault(ws[0],[]).append(i)
                if ws[1] and ids[0]!=ids[1]:groups[ids[1]].setdefault(ws[1],[]).append(i)
            for name,(_,_,index) in s.bones.items():
                group=o.vertex_groups.new(name=name)
                for wt,items in groups[index].items():group.add(items,wt/255,'REPLACE')
        return dict(triangles=len(ix)//3,height=round(mx[1]-mn[1],3),width=round(max(mx[0]-mn[0],mx[2]-mn[2]),3),bones=len(s.bones))
