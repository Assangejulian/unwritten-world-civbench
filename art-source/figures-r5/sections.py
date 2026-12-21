"""Measure the authored clothing with horizontal triangle / plane intersections."""
from workshop import *

def edges(pts,tris):
    return pts[tris[:,[0,1,2]]].reshape(-1,3),pts[tris[:,[1,2,0]]].reshape(-1,3)


def span(cross,z):
    a,b=cross
    chosen=((a[:,2]<=z)&(b[:,2]>z))|((a[:,2]>=z)&(b[:,2]<z))
    x,y=a[chosen],b[chosen]
    if not len(x):return None
    points=x[:,0]+(y[:,0]-x[:,0])*(z-x[:,2])/(y[:,2]-x[:,2])
    return round(float(points.max()-points.min()),6)


def pieces(ctx):
    for ob in ctx.items:
        group=ob['r5_group']
        if ctx.key=='zulu_impi' and group=='skin':
            # Bare torso and exposed legs are the actual body envelope.
            group='shirt'
        if group not in ('shirt','seams','metal','trousers','tasset','skirt','external','external_cloth'):continue
        if ob.name.startswith(('Articulated shoulder','Sode |','Kote sleeves')):continue
        me=ob.data
        me.calc_loop_triangles()
        tri=np.empty((len(me.loop_triangles),3),np.int32)
        me.loop_triangles.foreach_get('vertices',tri.ravel())
        xyz=attr(me.vertices,'co',3)
        if group in ('shirt','metal','seams','external','external_cloth'):
            arms=np.array([sum(w for k,w in links.items() if any(s in k for s in
                  ('arm','shoulder','hand','thumb','DEF-f_','socket_'))) for links in weights(ob)])
            tri=tri[arms[tri].mean(1)<.44]
        yield edges(xyz,tri)


def dimensions(ctx):
    cross=tuple(np.concatenate(items) for items in zip(*pieces(ctx)))
    result={k:span(cross,z) for k,z in [('chest',1.31),('waist',1.06),('hip',.91),('thigh',.835)]}
    if result['hip'] and result['waist']:result['waistHip']=round(result['waist']/result['hip'],5)
    shoulder=ctx.p('DEF-upper_arm.L').x-ctx.p('DEF-upper_arm.R').x
    result['jointSpan']=round(shoulder,5)
    # Anatomical shoulder width includes both deltoids, independent of plate armour.
    pts=ctx.points
    patch=pts[(pts[:,2]>1.358)&(pts[:,2]<1.439)&(np.abs(pts[:,1])<.194)]
    result['shoulder']=round(float(np.ptp(patch[:,0])),5)
    profile=[(round(.69+i*.005,3),span(cross,.69+i*.005)) for i in range(69)]
    result['profile']=dict(profile)
    band=[s for z,s in profile if .835<=z<=.935 and s]
    near=[s for z,s in profile if (.815<=z<.835 or .935<z<=.955) and s]
    if band and near:
        result['peakExcess']=round(max(0,max(band)-max(near)),6)
        result['maxUnderBelt']=max(band)
    if ctx.key!='infantry':
        result['hem']=max(s for z,s in profile if z<.8 and s)
    feet={}
    for side,h in SIDES:
        v=ctx.tip('DEF-toe.'+side)-ctx.p('DEF-foot.'+side)
        feet[side]=round(h*atan2(v.x,-v.y)*180/pi,3)
    result['toeOut']=feet
    result['ankleSpan']=round(ctx.p('DEF-foot.L').x-ctx.p('DEF-foot.R').x,6)
    result['ground']=round(min(v.co.z for ob in ctx.items for v in ob.data.vertices),6)
    print('CLOTHING',ctx.key,{k:v for k,v in result.items() if k!='profile'},flush=True)
    return result
