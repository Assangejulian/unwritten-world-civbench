"""Eight editable MPFB forms, portraits and exposed skin for Batch 2."""
from math import sin, cos, pi, tau
import numpy as np


EXPOSED=('builder','slinger','warakaq','zulu_impi')
# Age, weight, muscularity, stature, proportions and ancestry mix.
PROFILES={
    'builder':(.546,.586,.965,.526,.667,[.152,.684,.164]),
    'settler':(.471,.527,.672,.548,.678,[.057,.89,.053]),
    'militaryengineer':(.624,.566,.775,.526,.654,[.104,.821,.075]),
    'scout':(.495,.457,.738,.536,.689,[.235,.596,.169]),
    'slinger':(.433,.49,.891,.552,.708,[.143,.715,.142]),
    'warakaq':(.535,.523,.912,.492,.651,[.793,.134,.073]),
    'zulu_impi':(.486,.564,.995,.578,.729,[.013,.027,.96]),
    'envoy':(.503,.516,.551,.546,.708,[.179,.731,.09]),
}

# Cranium width, height and depth, shoulder span, torso mass, trunk width,
# neck, hip taper and waist. Limbs use separate parameters below.
BUILD={
    'builder':(.587,.548,.543,.229,.477,.194,.202,.331,.527),
    'settler':(.453,.531,.457,.137,.194,.157,.07,.285,.452),
    'militaryengineer':(.547,.567,.541,.184,.287,.167,.158,.294,.483),
    'scout':(.393,.473,.455,.151,.247,.144,.088,.269,.413),
    'slinger':(.479,.434,.457,.172,.388,.16,.124,.282,.485),
    'warakaq':(.523,.306,.466,.19,.394,.173,.164,.299,.431),
    'zulu_impi':(.594,.695,.621,.251,.596,.217,.213,.331,.551),
    'envoy':(.454,.518,.46,.124,.15,.118,.069,.269,.403),
}
# Biceps, extensor mass, quadriceps and calf, then volume of upper arm,
# forearm, thigh and calf, and the grip size.
LIMBS={
    'builder':(.63,.65,.42,.46,.184,.189,.111,.118,.248),
    'slinger':(.562,.49,.475,.507,.129,.116,.115,.117,.185),
    'warakaq':(.539,.583,.519,.572,.146,.151,.122,.121,.212),
    'zulu_impi':(.689,.618,.633,.668,.176,.158,.178,.17,.234),
    'militaryengineer':(.343,.365,.211,.215,.083,.101,.056,.026,.211),
    'settler':(.193,.212,.159,.161,.027,.026,.036,.022,.177),
    'scout':(.279,.294,.252,.318,.032,.041,.064,.071,.176),
    'envoy':(.138,.17,.152,.167,.011,.011,.012,.014,.148),
}


def targets(uid):
    x,z,y,span,dorsal,width,neck,hip,waist=BUILD[uid]
    upper,lower,quad,calf,a,b,c,d,grip=LIMBS[uid]
    base={
        'head-scale-horiz-incr':x,'head-scale-vert-incr':z,'head-scale-depth-incr':y,
        'measure-shoulder-dist-incr':span,'torso-muscle-dorsi-incr':dorsal,
        'torso-muscle-pectoral-incr':dorsal*1.06,'torso-scale-horiz-incr':width,
        'torso-scale-depth-incr':width*.55,'neck-scale-horiz-incr':neck,
        'neck-scale-depth-incr':neck*.88,'hip-scale-horiz-decr':hip,
        'measure-waist-circ-incr':waist,'stomach-tone-incr':dorsal*1.03}
    pairs={
        'upperarm-shoulder-muscle-incr':upper*.94,'upperarm-muscle-incr':upper,
        'lowerarm-muscle-incr':lower,'upperleg-muscle-incr':quad,'lowerleg-muscle-incr':calf,
        'hand-scale-incr':grip,'hand-fingers-diameter-incr':grip*.91,'foot-scale-incr':.097}
    for label,v in zip(('upperarm','lowerarm','upperleg','lowerleg'),(a,b,c,d)):
        pairs[label+'-scale-horiz-incr']=v
        pairs[label+'-scale-depth-incr']=v*.94
    face,lids=LANDMARKS[uid]
    base.update(face)
    for hand in ('l-','r-'):
        base.update({hand+k:v for k,v in {**pairs,**lids}.items()})
    return base


LANDMARKS={
    'builder':(
        {'head-square':.601,'head-fat-incr':.136,'chin-width-incr':.46,
         'chin-cleft-incr':.261,'chin-prominent-incr':.281,'eyebrows-angle-down':.112,
         'nose-scale-horiz-incr':.199,'nose-point-width-incr':.153,'nose-curve-convex':.142,
         'mouth-scale-horiz-incr':.24,'mouth-lowerlip-volume-incr':.126},
        {'eye-height1-decr':.191,'eye-height2-decr':.526,'eye-height3-decr':.251,
         'eye-trans-in':.148,'eye-bag-incr':.224,'cheek-volume-incr':.13}),
    'slinger':(
        {'head-oval':.347,'head-diamond':.162,'chin-width-incr':.12,
         'chin-height-incr':.116,'chin-prominent-incr':.189,'eyebrows-angle-down':.138,
         'nose-scale-horiz-decr':.141,'nose-greek-incr':.391,'nose-scale-depth-incr':.164,
         'mouth-scale-horiz-incr':.104,'mouth-angles-up':.061},
        {'eye-height1-decr':.216,'eye-height2-decr':.507,'eye-height3-decr':.267,
         'eye-trans-out':.073,'cheek-bones-incr':.253,'cheek-volume-decr':.108}),
    'warakaq':(
        {'head-rectangular':.295,'head-diamond':.248,'chin-width-incr':.233,
         'chin-height-incr':.197,'chin-bones-incr':.174,'eyebrows-angle-down':.089,
         'nose-scale-depth-incr':.276,'nose-hump-incr':.364,'nose-point-down':.274,
         'nose-width1-decr':.147,'mouth-angles-down':.094,'mouth-upperlip-volume-decr':.14},
        {'eye-height1-decr':.163,'eye-height2-decr':.317,'eye-height3-decr':.203,
         'eye-corner2-up':.171,'eye-trans-out':.221,'eye-eyefold-down':.224,
         'cheek-bones-incr':.388,'cheek-volume-decr':.25,'eye-bag-incr':.185}),
    'zulu_impi':(
        {'head-rectangular':.325,'head-fat-decr':.109,'chin-width-incr':.249,
         'chin-height-incr':.118,'chin-prominent-incr':.273,'eyebrows-angle-down':.172,
         'nose-scale-horiz-incr':.096,'nose-base-up':.068,'nose-width1-decr':.089,
         'mouth-scale-horiz-incr':.145,'mouth-upperlip-volume-incr':.124,
         'mouth-lowerlip-volume-incr':.145,'mouth-angles-down':.118},
        {'eye-height1-decr':.161,'eye-height2-decr':.441,'eye-height3-decr':.194,
         'eye-trans-out':.118,'eye-eyefold-convex':.138,'cheek-bones-incr':.28,
         'cheek-volume-decr':.125}),
    'settler':(
        {'head-oval':.299,'head-round':.262,'chin-width-decr':.059,'chin-height-decr':.084,
         'chin-cleft-incr':.159,'eyebrows-angle-up':.156,'nose-scale-horiz-decr':.138,
         'nose-curve-concave':.196,'nose-point-up':.259,'mouth-angles-up':.252,
         'mouth-cupidsbow-incr':.181,'mouth-upperlip-volume-incr':.136},
        {'eye-height1-decr':.217,'eye-height2-decr':.469,'eye-height3-decr':.251,
         'eye-trans-out':.12,'eye-bag-incr':.123,'cheek-volume-incr':.202}),
    'militaryengineer':(
        {'head-round':.261,'head-square':.294,'head-age-incr':.27,'head-fat-incr':.148,
         'chin-width-incr':.261,'chin-height-decr':.164,'chin-bones-incr':.106,
         'nose-scale-depth-incr':.255,'nose-point-down':.209,'nose-hump-incr':.291,
         'nose-point-width-incr':.236,'mouth-scale-horiz-incr':.126,'mouth-angles-down':.17},
        {'eye-height1-decr':.191,'eye-height2-decr':.461,'eye-height3-decr':.186,
         'eye-bag-incr':.407,'eye-trans-in':.16,'cheek-volume-incr':.192}),
    'scout':(
        {'head-invertedtriangular':.305,'head-rectangular':.22,'head-fat-decr':.29,
         'chin-height-incr':.236,'chin-width-decr':.103,'eyebrows-angle-down':.218,
         'nose-scale-horiz-decr':.139,'nose-scale-depth-incr':.316,'nose-point-down':.112,
         'mouth-scale-horiz-decr':.087,'mouth-upperlip-volume-decr':.112},
        {'eye-height1-decr':.242,'eye-height2-decr':.581,'eye-height3-decr':.272,
         'eye-trans-in':.127,'eye-corner2-up':.203,'cheek-bones-incr':.311,'cheek-volume-decr':.284}),
    'envoy':(
        {'head-oval':.201,'head-diamond':.259,'chin-prominent-incr':.148,
         'chin-width-incr':.092,'chin-cleft-incr':.132,'eyebrows-angle-up':.102,
         'nose-greek-incr':.277,'nose-scale-depth-incr':.236,'nose-width1-decr':.206,
         'mouth-scale-horiz-incr':.113,'mouth-angles-up':.162,'mouth-cupidsbow-incr':.183},
        {'eye-height1-decr':.182,'eye-height2-decr':.438,'eye-height3-decr':.217,
         'eye-trans-out':.148,'eye-bag-incr':.17,'cheek-bones-incr':.117}),
}


# Input swatches are display RGB. The five landmark values per subject are
# frontal eye centres, eye line, nose base and lip seam on its actual drawing.
def looks(Look):
    return {
        'builder':Look('b77a51','3f2719','624127','51301c',(274,307,95,117,129),
            ((8,11,1.12),(16,11,4.11),(27,14,5.4),(39,15,4.8),(50,13,3.28),(59,7,.58)),(1.47,-1.67)),
        'settler':Look('ce9165','502818','657242','5d341d',(271,303,88,111,122),
            ((11,13,.58),(18,14,2.85),(30,16,3.72),(41,17.6,3.36),(50,16,2.1),(58,12,.46)),(1.76,-1.81)),
        'militaryengineer':Look('b5825d','513928','695642','593d2a',(270,304,105,126,140),
            ((9,11,1.23),(16,12,4.74),(26,14,5.18),(38,13,4.76),(49,11,2.98),(58,7,.54)),(1.18,-1.74)),
        'scout':Look('b77e5b','2a1c17','5a665a','32211c',(272,305,94,117,130),
            ((9,8,.74),(16,10,3.8),(27,13,4.97),(37,15,4.66),(48,16,2.98),(57,11,.43)),(1.19,-1.94)),
        'slinger':Look('af7048','341d13','5b381f','402518',(268,301,94,114,128),
            ((8,9,1.04),(16,10,4.8),(26,12.2,5.8),(39,14,5.06),(51,12,3.32),(60,8,.72)),(1.39,-1.7)),
        'warakaq':Look('a06543','2b1d13','4c2817','422919',(270,304,95,117,132),
            ((12,11,.63),(22,11.7,3.19),(34,14.3,3.82),(45,16,3.57),(55,15,2.52),(62,10,.41)),(.84,-1.88)),
        'zulu_impi':Look('70452e','231911','432815','352216',(266,300,107,127,140),
            ((9,10,.71),(17,11,3.32),(26,13,4.06),(38,15,3.6),(48,14,2.67),(56,10,.53)),(1.38,-1.75)),
        'envoy':Look('bf845f','39251c','6a502c','392820',(268,298,85,106,118),
            ((11,12,.57),(18,13,3.07),(29,14,4.16),(40,16.2,3.68),(51,14,2.22),(59,10,.41)),(1.41,-1.64)),
    }


HAIR={'builder':'4a2b18','settler':'693c22','militaryengineer':'554032','scout':'31221c',
      'slinger':'422619','warakaq':'251c19','zulu_impi':'251b16','envoy':'352925'}

# Lateral focus, expressive brow offset, lid compression, mouth corner lift,
# cheek fullness and jaw clench. Lengths in eye-centred millimetres.
MOOD={
    'builder':(.28,-.75,.68,.26,1.1,2.3),
    'settler':(-.38,.77,.89,.32,.42,1.68),
    'militaryengineer':(.78,-1.13,.99,-1.23,2.64,.84),
    'scout':(-1.72,1.85,.93,-.59,-1.33,1.12),
    'slinger':(.94,.83,.71,1.11,-.34,1.2),
    'warakaq':(-.31,-.49,.77,-.46,-.76,1.83),
    'zulu_impi':(.15,.38,.58,-.78,-.22,2.59),
    'envoy':(-.77,1.17,.54,1.41,.74,.65),
}


def brow_lift(uid,x,side):
    return MOOD[uid][1]*side*(.34+.66*np.exp(-((x-38)/17)**2))


def express(s,xyz):
    """Model expressions in the bind mesh, retaining the untouched positions."""
    from head import fade,bell
    mesh=s.body.data
    rest=mesh.attributes.get('PortraitRest')
    if rest:
        source=np.empty((len(xyz),3),dtype=np.float32)
        rest.data.foreach_get('vector',source.ravel())
    else:
        source=np.ascontiguousarray(xyz,dtype=np.float32)
        rest=mesh.attributes.new(name='PortraitRest',type='FLOAT_VECTOR',domain='POINT')
        rest.data.foreach_set('vector',source.ravel())
    local=(source-s.origin)/s.axes
    uid=s.uid
    glance,asym,pinch,smile,fat,clench=MOOD[uid]
    center=.5*(s.bone('lid.T.L.002')[2]+s.bone('lid.B.L.002')[2])
    def lids(point):
        x,y,z=np.asarray(point).T
        t=z-center
        field=fade(abs(abs(x)-s.ex),16,5)*fade(y,2,10)*fade(abs(t),14,6)
        shape=pinch*(1.-.049*asym*np.sign(x))
        return field*(-shape*np.tanh(t/3.7)-.26*pinch)
    lift=lids(local)
    x,y,z=local.T
    a=abs(x)
    q=z-s.lip
    lip_zone=fade(y,7,20)*fade(a,38,25)*fade(abs(q),18,9)
    corner=bell(a,24,8.3)*bell(q,-1,10)
    lift+=lip_zone*(smile*corner-.57*np.tanh((q+1)/3.9))
    y+=lip_zone*bell(q,-3.7,4.2)*fade(a,26,17)*1.27
    cheek=bell(a,48,14)*bell(z,-37,16)*fade(y,-21,8)
    y+=fat*cheek
    x+=np.sign(x)*(.56*fat*cheek+clench*bell(a,60,12)*bell(q,-5,21)*fade(y,-57,-23))
    z+=lift+.38*(smile+fat)*cheek
    s.xyz=local
    mesh.vertices.foreach_set('co',np.ascontiguousarray(local*s.axes+s.origin,dtype=np.float32).ravel())
    mesh.update()
    original=s.bone
    def landmark(name):
        p=original(name)
        if name.startswith('lid.'):
            p[2]+=lids(p)
        return p
    s.bone=landmark


# Width of the beard on the cheek, depth of the nap, grey fraction and
# mouth-to-hem distance. Warakaq and the impi are clean shaven.
BEARDS={
    'builder':(.93,5.,.11,52.),
    'settler':(.98,12.5,.09,73.),
    'militaryengineer':(.99,12.,.51,60.),
    'scout':(.725,3.,.03,49.),
    'slinger':(.987,11.,.04,59.),
    'envoy':(.98,10.1,.23,68.),
}


def paint(s,base,face):
    from head import fade,bell,blend,swatch
    uid=s.uid
    x,y,z=s.xyz.T
    a=abs(x)
    q=z-s.lip
    age={'builder':.39,'settler':.32,'militaryengineer':.82,'scout':.32,
         'slinger':.16,'warakaq':.52,'zulu_impi':.22,'envoy':.615}[uid]
    chin=bell(x,0,27)*bell(q,-25,9)
    cheeks=bell(a,45,19)*bell(z,-31,16)
    crease=bell(a,17-.39*(z+51),2.78)*bell(q,9,14)
    crows=bell(a,55,7)*(bell(z,-8-.19*(a-38),1.02)+bell(z,-5+.05*(a-56),1.06))
    forehead=bell(x,0,33)*(bell(z,31-3*np.sin(x*.057),1.23)+.6*bell(z,39,1.41))
    lower=bell(a,s.ex,13)*bell(z,-17+.19*(a-s.ex),1.44)
    weather=age*face*(.29*crease+.19*crows+.12*forehead+.19*lower)
    base*=1.-weather[:,None]
    base+=((.29*chin+cheeks)*face)[:,None]*[8,-2,-3]
    if uid in ('builder','slinger','warakaq','zulu_impi'):
        arc=bell(a,49,10)*bell(z,-25,7)+.67*bell(x,0,6)*bell(z,-24,13)
        base+=face[:,None]*arc[:,None]*[14,11,7]
    if uid in ('settler','militaryengineer','scout'):
        sun=np.maximum(0,np.sin(1.28*x+.56*z)*np.sin(.684*x-.27*z)-.47)
        base-=face[:,None]*(cheeks*sun)[:,None]*[45,38,28]
    if uid in BEARDS:
        coverage,loft,grey,drop=BEARDS[uid]
        tint=swatch(s.look.beard)
        boundary=-6+.73*(a-23)-12*(1-coverage)
        if uid=='slinger':
            boundary+=8*fade(a,23,49)
        jaw=fade(q,boundary+6,boundary-5)*fade(a,16,31)
        patch=fade(q,-10,-19)*(1-.41*bell(a,12,5)*bell(q,-17,6))
        side=fade(a,58,68)*fade(y,-48,-20)*fade(z,-7,-34)
        whisker=bell(q,12-.26*a,5)*fade(a,31,24)*fade(y,6,20)
        mask=fade(y,-71,-30)*fade(z,-142,-117)*fade(a,91,69)
        hair=np.maximum.reduce((jaw,patch,side,whisker))*mask
        if uid=='settler':
            base+=(cheeks*face)[:,None]*[8,-5,-4]
        grain=.69*np.sin(x*1.71+.36*z)+.31*np.cos(x*.66-z*.126)
        silver=grey*np.maximum(0,grain+.36)*(.57+.56*bell(a,50,18))
        blade=tint*(1+.131*grain[:,None])+92*silver[:,None]
        base=blend(base,blade,hair*coverage)
        if uid in ("settler","envoy"):
            ridge=bell(a,19,7)*bell(q,1.34,3.1)
            base+=(ridge*face)[:,None]*[9,1,3]
    else:
        base=blend(base,swatch(s.look.beard),face*bell(q,-24,17)*.063)
        lips=bell(q,-2,5.9)*fade(a,31,20)
        base+=(face*lips)[:,None]*[7,2,4]
    return base


def anatomy(uid,body,rig,xyz):
    """Delineate major muscle planes on the original skin, in linear colour.

    Sample pectoral shelf, sternum and belt landmarks on the fitted body, so
    the accents follow the MPFB proportions instead of a projected picture.
    """
    from head import fade,bell
    layer=body.data.color_attributes['Color']
    rgb=np.empty((len(xyz),4),dtype=np.float32)
    layer.data.foreach_get('color',rgb.ravel())
    m=xyz*1000.
    x,y,z=m.T
    a=abs(x)
    chest=rig.data.bones['DEF-spine.004'].head_local.z*1000.
    waist=rig.data.bones['DEF-spine.001'].head_local.z*1000.
    arm=rig.data.bones['DEF-upper_arm.L'].head_local.x*1000.
    field=fade(z,waist-87,waist-23)*fade(z,1494,1424)
    front=fade(y,-55,-111)*fade(a,217,154)*field
    back=fade(y,4,71)*fade(a,233,156)*field
    shelf=chest-45+.00194*(a-71)**2
    collar=chest+104+.21*a
    # The sternum has a clean narrow trough. The clavicle tapers out
    # under the deltoid, away from the neck and jaw.
    relief=.22*bell(a,84,59)*bell(z,chest+39,33)
    relief+=.114*bell(z,collar,7)*bell(a,89,59)
    relief-=.26*bell(z,shelf,9)*bell(a,88,72)
    relief-=.315*bell(x,0,10)*bell(z,chest+13,61)
    relief-=.122*bell(a,158,18)*bell(z,chest+41,44)
    relief-=.17*bell(a,48,39)*bell(z,collar+11,12)
    # Rectus blocks taper towards the navel. Avoid a regular tiled grid.
    line=chest-61
    abdomen=fade(z,chest-34,chest-74)*fade(z,waist,waist+51)
    for row,level in enumerate((line-25,line-85,line-146)):
        target=level-.028*x+.0017*(a-35)**2
        relief+=abdomen*bell(a,37-row*2,24)*(
                .219*bell(z,target,22)-.195*bell(z,target-24,7))
    relief-=abdomen*(.188*bell(x,0,7)+.149*bell(a,70+.099*(z-line),11))
    relief+=.147*bell(z,waist+65+.819*(a-41),19)*bell(a,98,32)
    relief-=.135*bell(z,waist+46+.818*(a-40),11)*bell(a,103,27)
    spine=.165*bell(a,59,39)*bell(z,chest-38,119)-.206*bell(x,0,12)
    spine+=.153*bell(a,139,35)*bell(z,chest+28,57)
    spine-=.147*bell(z,chest+63-.48*a,18)
    shoulders=bell(a,arm+17,48)*bell(z,chest+98,51)
    crease=bell(a,arm-18,15)*bell(z,chest+68,35)
    strength=1.21 if uid=='zulu_impi' else .83
    rgb[:,:3]*=(1+strength*(front*relief+back*spine+.154*shoulders-.121*crease))[:,None]
    if uid=='zulu_impi':
        # A warmer sunlit plane on the chest and a lighter plantar surface.
        sole=fade(z,48,13)
        rgb[:,:3]*=1.+(front*bell(z,chest-25,103))[:,None]*[.115,.06,.039]
        rgb[:,:3]*=1.+sole[:,None]*[.22,.39,.44]
    if not np.isfinite(rgb).all():
        raise ValueError('Non-finite anatomy colour')
    layer.data.foreach_set('color',np.clip(rgb,0,1).ravel())
    body.data.update()
    return dict(pectorals_mm=round(float(chest),2),shoulder_mm=round(float(arm),2),
                torso_points=int(np.count_nonzero((front+back+shoulders)>.02)))


# Crown height, wave depth, nape length, half-width and taper. The three
# tied styles flatten directly over the true skull at their band seats.
CUT={
    'builder':(8,2.6,77,5,.97),
    'settler':(22,11.6,147,21,.92),
    'militaryengineer':(0,2.,86,4,.91),
    'scout':(18,9.4,174,19,.94),
    'slinger':(9,8.1,193,21,.89),
    'warakaq':(7,2.3,245,20,1.04),
    'zulu_impi':(4,1.5,49,3,.94),
    'envoy':(21,10.5,132,20,.95),
}


def hair(s):
    from head import swatch
    from faces_batch import Relief,ease
    uid=s.uid
    height,depth,length,width,taper=CUT[uid]
    fit_band=uid in EXPOSED
    close=uid=='zulu_impi'
    tied=uid=='builder'
    parted=uid=='warakaq'
    engineer=uid=='militaryengineer'
    cropped=close or engineer
    shade=swatch(HAIR[uid])
    p=Relief(s,'Hair.Crown',shade)
    skull=s.xyz[(s.xyz[:,2]>34)&(s.xyz[:,2]<62)]
    apex=s.xyz[:,2].max()
    cy=.5*(skull[:,1].max()+skull[:,1].min())
    rx=.5*np.ptp(skull[:,0])
    ry=.5*np.ptp(skull[:,1])
    n=36 if close else 28 if engineer else 34 if tied else 42
    m=12 if close else 7 if engineer else 12 if tied else 16
    def curved(a,h):
        # Use the outside face of the forehead, clear of the inner eye cavity.
        ray=np.array([sin(a),cos(a),0.])
        hit=s.tree.ray_cast(ray*172+[0,cy,h],-ray,177)[0]
        if hit is None:
            return np.array([rx*sin(a),cy+ry*cos(a),h])
        return np.array(hit)
    def floor(a):
        if cropped:
            level=np.interp(abs(a),[0,.87,1.08,1.33,1.85,pi],[61,42,-18,-32,-length*.76,-length])
        else:
            level=np.interp(abs(a),[0,.46,.77,.97,1.17,1.76,pi],
                  [59,52,29,-12,-length*.72,-length*.93,-length])
        if fit_band:
            level-=17*math_bump(a,0,.53)
        if uid=='scout':
            level+=-21*math_bump(a,-.63,.32)+8*sin(3*a)
        if uid=='settler':
            level+=-14*math_bump(a,.29,.24)+6*sin(5*a)
        if uid=='envoy':
            level-=13*math_bump(a,-.49,.25)
        return level+depth*.56*sin(9*a)
    def panel(t,a):
        low=floor(a)
        level=apex+height
        if engineer:
            z=42+(min(38,low)-42)*t
        elif t<.38:
            z=level-(level-66)*(t/.38)**1.87
        else:
            z=66+(low-66)*((t-.38)/.62)**1.23
        ratio=max(.001,min(.99999,(z-12)/(level-12)))
        profile=(1-ratio**2.21)**.48
        base=20 if close else 31
        flare=ease(abs(a),.64,1.12)
        lower=ease(z,-26,-length*.95)
        if length<45:lower=0.
        wave0=.073*z+2.7*a+.63*cos(5*a)
        if uid=='envoy':
            wave0+=.041*z+.66*cos(11*a)
        if parted:
            wave0=.029*z+2.5*a
        frequency=17 if parted else 15
        flow=frequency*a+sin(wave0)*1.31+.022*z
        crimp=sin(wave0)+.39*cos(flow)
        amount=width+depth*crimp
        part=math_bump(a,.028 if parted else .41,.095)
        if parted:
            amount-=7*part
        if fit_band:
            amount=amount*(1-.69*ease(z,31,80))
        volume=(amount-2)*ease(z,level,90)+5
        vol=volume*(.68+.32*flare)
        radius=rx+4+vol
        rdepth=ry+4+vol
        station=1+(taper-1)*lower
        x=profile*radius*sin(a)*station
        y=cy+profile*rdepth*cos(a)
        if not fit_band and not engineer:
            x+=ease(z,65,level)*(-14 if uid=='scout' else 7)
        y-=lower*(11+16*ease(abs(a),1.1,2.32))
        if not cropped:
            x+=sin(wave0+.7)*lower*depth
        taper_out=ease(t,.932,1.)
        x*=1-.082*taper_out
        y-=taper_out*cos(a)*12
        z+=taper_out*depth*.52*sin(7*a)
        if length>130:
            lower_edge=ease(z,-83,-162)
            z+=lower_edge*ease(abs(a),2.11,1.28)*47.
            y-=lower_edge*ease(abs(a),1.17,1.86)*(24+21*ease(abs(a),2.66,1.61))
        pos=np.array([x,y,z])
        if fit_band or engineer:
            # Match the actual skull through the outer headband zone.
            belt=ease(z,-4,18)*ease(z,87,59)
            if belt>0:
                snug=curved(a,z)
                pad=(2.7 if close else 3.7)+.55*cos(flow)-5.6*taper_out
                snug+=np.array([sin(a),cos(a),0.])*pad
                pos=pos*(1-belt)+snug*belt
        if close or length<=105:
            # Short styles follow the occipital curve around the ears and
            # return into the nape. The impi has a tightly textured crop.
            blend=ease(z,base+4,base-25) if not close else ease(z,apex+1,apex-12)
            if blend>0:
                pad=(3.4+.8*cos(13*a+z*.37) if close else width+depth*.83*crimp)
                pad*=1.-.78*ease(t,.74,1.)
                pad-=4*ease(t,.935,1.)
                ear=math_bump(abs(a),1.51,.19)*math_bump(z,-15,21)
                if not close and not engineer:
                    ear*=.32
                snug=curved(a,z)+np.array([sin(a),cos(a),0.])*(pad-12*ear)
                pos=pos*(1.-blend)+snug*blend
        if uid in ('builder','slinger','warakaq') and z>53:
            # Place the parting directly on a lifted skull surface. A second
            # overlapping forelock would cut through the crown under collapse.
            pivot=np.array([0.,cy,14.])
            outward=pos-pivot
            outward/=np.linalg.norm(outward)
            hit=s.tree.ray_cast(pivot+outward*195,-outward,192)[0]
            upper=ease(z,53,74)
            if hit is not None:
                ridge=1.53*cos(18*a+.014*z)-2.1*math_bump(a,0,.089)
                lifted=np.asarray(hit)+(8.6+ridge)*outward
                pos=pos*(1-upper)+lifted*upper
        if engineer:
            pos-=np.array([sin(a),cos(a),0.])*8*ease(t,.24,0)
        tone=.89+.113*sin(flow)+.087*cos(wave0)+.115*cos(28*a+.016*z+sin(wave0))
        if parted:
            tone=.88+.29*sin(flow)+.15*cos(33*a+.004*z)-.26*part
        if close:
            fleck=sin(15*a+z*.42)*cos(7*a-z*.61)
            pos+=np.array([sin(a),cos(a),.7])*fleck*1.26*ease(z,55,81)*ease(z,apex,apex-14)
            tone=.79+.37*sin(18*a+z*.62)*cos(.74*z-9*a)
        if uid in ('envoy','militaryengineer'):
            tone+=.46*flare*ease(abs(a),1.96,1.42)*max(0,cos(flow))
        if uid=='envoy':
            temple=ease(abs(a),.66,1.05)*ease(abs(a),2.44,1.68)*ease(z,68,13)
            tone*=1+temple*np.array([.26,.38,.42])
        return pos,tone*(1-.31*taper_out)
    if engineer:
        p.grid(m,n,lambda u,v:panel(u,.79+(tau-1.58)*v if v<.5 else -.79-(tau-1.58)*(1-v)))
    else:
        p.grid(m,n,lambda u,v:panel(.013+.987*u,(v-.5)*tau),True)
        p.faces.append(list(range(n))[::-1])
    if not cropped and not tied:
        def fold(h,k,entry,exit_angle):
            def crest(u,v):
                fall=sin(u*pi)**.72
                offset=(.26+.46*fall)*(v-.5)
                a=h*(entry+(exit_angle-entry)*u+offset+.24*fall*sin(k+u*2.75))
                t=.13+.855*u
                point,tone=panel(t,a)
                edge=(2*v-1)**2
                rise=fall*(1-edge)*(6 if parted else 13)-edge*3.-2.5*(1-fall)
                if fit_band:
                    rise=min(rise,rise*ease(point[2],21,-9))
                point+=np.array([sin(a),cos(a),.53*ease(t,.62,.12)])*rise
                return point,tone*(1.16+.23*sin(tau*v)-.38*edge)
            p.grid(10,4,crest,False,h<0)
        for h in (-1,1):
            fold(h,0,.54,1.24)
            fold(h,1,1.09,1.85)
            if not parted:
                fold(h,2,1.78,2.44)
    if not cropped:
        p.relax(1 if fit_band else 2)
    p.finish(.79)
    if not cropped and not tied:
        detail(s,p)
    if tied:
        binding=Relief(s,'Hair.Builder leather binding',swatch('894928'))
        depth_strip=[0,2.3,2.3,2.3,0]
        highlights=[.63,1.25,.95,1.14,.48]
        def wrap(u,v):
            a=(v-.5)*tau
            z=21+31*u+3*cos(a)-4.8*sin(a)
            q=curved(a,z)
            q+=np.array([sin(a),cos(a),0.])*(7.9+depth_strip[round(u*4)])
            return q,highlights[round(u*4)]*(1+.053*sin(9*a))
        binding.grid(4,36,wrap,True,True)
        binding.finish(.62)


def math_bump(x,mean,w):
    return float(np.exp(-.5*((x-mean)/w)**2))


def beard(s):
    """An offset jaw surface, pitched down to wrap under the chin."""
    from head import swatch
    from faces_batch import Relief
    uid=s.uid
    density,rise,grey,drop=BEARDS[uid]
    shade=swatch(s.look.beard)
    p=Relief(s,'Hair.Jaw and sideburns',shade)
    start=np.array([0.,-56.,s.lip+25])
    def surface(u,v):
        edge=abs(2*v-1)
        a=(v-.5)*(3.09+.11*math_bump(u,.35,.22))
        high=.506-.79*edge**1.19+.127*(1-density)+.083*math_bump(a,0,.34)
        if uid=='slinger':
            high-=.19*math_bump(edge,.76,.219)
        if uid in ('settler','envoy'):
            high-=.132*math_bump(edge,.67,.21)
        pitch=high+(.99-.113*edge-high)*u
        ray=np.array([sin(a)*cos(pitch),cos(a)*cos(pitch),-sin(pitch)])
        contact=s.tree.ray_cast(start+ray*123,-ray,137)[0]
        if contact is None:
            contact=s.tree.find_nearest(start+ray*89)[0]
        point=np.array(contact)
        point[2]=max(point[2],s.bone("chin")[2]-6+12*edge**1.6)
        ridge=.6*cos(17*a+2*u)+.4*cos(27*a-2.6*u)
        bell=sin(pi*u)**.79*sin(pi*v)**.36
        chin=math_bump(a,0,.49)
        push=bell*rise*(1+.11*ridge)+.81-(1-bell)**4*2.36-4.3*edge**8
        push+=.84*bell*cos(21*a+7*u)
        point+=ray*push
        point[2]-=bell*(drop-48.)*chin*u
        tint=.87+.13*ridge+.11*sin(13*a-4*u)+.099*sin(2.41*a+6.74*u)
        salt=grey*max(0,.47+.47*ridge+.35*cos(13*a-6*u))*(.34+edge)
        return point,np.full(3,tint)+salt*np.array([1.02,1.38,1.64])
    p.grid(7,32,surface)
    p.relax(1)
    if uid!='scout':
        p.finish(.89)
    # Different cuts of the upper lip and the mouth corners.
    profile={
        'builder':(31,5.9,-6), 'settler':(34,6.7,-6),
        'militaryengineer':(34,7.2,-9), 'scout':(29,3.4,-4),
        'slinger':(34,6.3,-7), 'envoy':(32,5.7,-4),
    }
    end,width,tip=profile[uid]
    q=s.lip
    knots=[(1,q+13,.83),(5,q+12,width*.67),(12,q+11,width),
           (19,q+10,width*.97),(24,q+7,width*.84),(end-3,q+4+tip*.33,width*.68),
           (end,q+tip,.51)]
    s.ribbons('Face.Moustache',[knots],shade*1.13)


def complete(s):
    hair(s)
    if s.uid in BEARDS:
        beard(s)


def detail(s,shell):
    """Work full-width, folded locks into the front of the hair mass."""
    from faces_batch import Relief
    from mathutils.bvhtree import BVHTree
    uid=s.uid
    sculpt=BVHTree.FromPolygons(shell.pts,shell.faces)
    relief=Relief(s,'Hair.Parting and forelocks',shell.tone)
    def sweep(coords,width,volume,silver=0):
        path=np.asarray(coords,dtype=float)
        def position(u):
            t=np.clip(u,0,.99999)*(len(path)-1)
            i=int(t)
            a,b,c,d=path[np.clip([i-1,i,i+1,i+2],0,len(path)-1)]
            t-=i
            return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
        def point(u,v):
            base=position(u)
            x,z=position(u+.008)-position(u-.008)
            cross=np.array([-z,x])/max(1.e-6,np.hypot(x,z))
            r=2.*v-1
            span=sin(pi*u)**.61
            x,z=base+cross*r*width*(.2+.8*span)
            query=(x,152,z)
            hits=[tree.ray_cast(query,(0,-1,0),270)[0] for tree in (sculpt,s.tree)]
            values=[p[1] for p in hits if p is not None]
            y=max(values) if values else sculpt.find_nearest((x,-25,z))[0][1]
            lift=volume*span*(1-r*r)-3.5*r*r-3*(1-span)
            tone=(1+.192*cos(tau*v+.25*u)+.129*sin(11*v+u))*(1-.36*r*r)
            return [x,y+lift,z],tone+silver*max(0,sin(7*v))
        relief.grid(2*len(path),4,point)
    if uid=='settler':
        sweep([(-27,80),(-15,102),(17,94),(26,68),(14,49),(-5,56),(6,69)],14,14)
        sweep([(14,77),(31,100),(58,79),(52,58),(70,42),(80,31)],14,12)
        sweep([(-28,105),(-48,91),(-42,66),(-66,49),(-81,53)],16,13)
        for h in (-1,1):
            sweep([(h*76,53),(h*84,31),(h*73,5),(h*85,-16),(h*73,-33)],11,9)
    elif uid=='scout':
        sweep([(32,62),(23,90),(-11,94),(-37,64),(-31,36),(-62,23),(-77,-7)],17,13)
        sweep([(25,104),(-14,109),(-54,80),(-67,49),(-86,31)],13,12)
        sweep([(29,62),(54,83),(64,51),(72,23),(65,-11)],10,11)
        for h in (-1,1):
            sweep([(h*76,39),(h*76,12),(h*87,-23),(h*70,-63),(h*82,-87),(h*75,-125)],10,8)
    elif uid=='envoy':
        sweep([(11,56),(-8,87),(-35,85),(-46,57),(-65,40),(-85,45)],14,13,.11)
        sweep([(7,62),(29,91),(56,77),(59,50),(83,30)],16,14,.13)
        sweep([(4,73),(-14,88),(-33,69),(-20,47),(-42,34),(-55,45)],9,10)
        for h in (-1,1):
            sweep([(h*64,67),(h*81,39),(h*68,18),(h*78,-7),(h*72,-31),
                   (h*89,-51),(h*75,-72),(h*83,-87)],11,12,.15)
    else:
        for h in (-1,1):
            if uid=='slinger':
                sweep([(h*67,17),(h*76,0),(h*88,-35),(h*75,-61),
                       (h*88,-103),(h*76,-132)],11,9)
            elif uid=='warakaq':
                sweep([(h*69,19),(h*75,-12),(h*82,-61),(h*76,-122),(h*84,-165)],9,5)
    relief.relax(1)
    relief.finish(.79)
