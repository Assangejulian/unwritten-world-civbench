"""Profiles for the ten approved Batch 1 subjects, authored in MPFB space."""

WOMEN=('journalist','archaeologist')
# Age, mass, muscularity, stature, adult proportions, ancestry weights.
PROFILES={
    'journalist':(.448,.458,.381,.521,.654,[.127,.824,.049]),
    'journalist_operator':(.516,.554,.609,.528,.672,[.122,.801,.077]),
    'ranger':(.569,.518,.804,.549,.706,[.178,.733,.089]),
    'fieldmedic':(.419,.495,.628,.52,.638,[.295,.662,.043]),
    'specops':(.496,.529,.902,.54,.692,[.122,.664,.214]),
    'rifleman':(.473,.465,.66,.508,.656,[.08,.826,.094]),
    'visitor_scientist_modern':(.771,.432,.369,.55,.721,[.06,.908,.032]),
    'rockband':(.447,.422,.55,.567,.744,[.165,.65,.185]),
    'archaeologist':(.414,.496,.561,.511,.661,[.317,.548,.135]),
    'naturalist':(.588,.552,.527,.509,.64,[.155,.709,.136]),
}

# Shoulder breadth, back and chest mass, trunk width, hip taper, waist,
# neck, cranium width, height and depth, biceps and forearm definition.
FORM={
    'journalist':(.029,.03,.02,.049,.034,.036,.015,.285,.312,.286,.061,.056),
    'journalist_operator':(.118,.163,.178,.128,.266,.381,.023,.415,.532,.426,.202,.194),
    'ranger':(.166,.257,.313,.179,.289,.434,.108,.474,.542,.485,.335,.315),
    'fieldmedic':(.122,.136,.183,.135,.251,.403,.047,.405,.389,.418,.182,.164),
    'specops':(.196,.334,.415,.189,.319,.472,.191,.554,.626,.574,.437,.404),
    'rifleman':(.129,.155,.211,.128,.262,.407,.071,.403,.471,.389,.217,.211),
    'visitor_scientist_modern':(.087,.059,.096,.109,.271,.362,.012,.381,.461,.405,.043,.054),
    'rockband':(.135,.131,.118,.116,.193,.344,.049,.421,.526,.482,.151,.149),
    'archaeologist':(.084,.083,.07,.064,.096,.075,.018,.286,.301,.307,.108,.099),
    'naturalist':(.114,.109,.161,.163,.254,.345,.092,.472,.466,.442,.154,.144),
}


def targets(uid):
    shoulders,back,chest,trunk,hip,waist,neck,x,z,y,arm,forearm=FORM[uid]
    details={
        'measure-shoulder-dist-incr':shoulders,'torso-muscle-dorsi-incr':back,
        'torso-muscle-pectoral-incr':chest,'torso-scale-horiz-incr':trunk,
        'torso-scale-depth-incr':trunk*.46,'hip-scale-horiz-decr':hip,
        'neck-scale-horiz-incr':neck,'neck-scale-depth-incr':neck*.72,
        'measure-waist-circ-incr':waist,'stomach-tone-incr':.15+back*.28,
        'head-scale-horiz-incr':x,'head-scale-vert-incr':z,'head-scale-depth-incr':y}
    hands=.095 if uid in WOMEN else .164
    paired={'upperarm-shoulder-muscle-incr':arm*.85,'upperarm-muscle-incr':arm,
            'lowerarm-muscle-incr':forearm,'upperleg-muscle-incr':arm*.71,
            'lowerleg-muscle-incr':forearm*.88,'hand-scale-incr':hands,
            'hand-fingers-diameter-incr':hands*.91,'foot-scale-incr':.063}
    face,bilateral=FACIAL[uid]
    details.update(face)
    for prefix in ('l-','r-'):
        details.update({prefix+n:w for n,w in {**paired,**bilateral}.items()})
    return details


FACIAL={
    'journalist':(
        {'head-oval':.385,'head-invertedtriangular':.126,'chin-width-decr':.198,
         'chin-height-decr':.066,'chin-prominent-incr':.157,'eyebrows-angle-up':.116,
         'nose-scale-horiz-decr':.231,'nose-point-up':.147,'nose-point-width-decr':.114,
         'mouth-scale-horiz-incr':.103,'mouth-upperlip-volume-incr':.231,
         'mouth-cupidsbow-incr':.263,'mouth-angles-up':.133},
        {'eye-height1-decr':.233,'eye-height2-decr':.391,'eye-height3-decr':.209,
         'eye-scale-incr':.089,'eye-corner2-up':.124,'eye-trans-out':.057,
         'cheek-bones-incr':.174,'cheek-volume-incr':.088}),
    'journalist_operator':(
        {'head-rectangular':.327,'chin-width-incr':.203,'chin-prominent-incr':.197,
         'chin-cleft-incr':.156,'eyebrows-angle-up':.049,
         'nose-scale-depth-incr':.259,'nose-greek-incr':.188,'nose-hump-incr':.177,
         'mouth-scale-horiz-incr':.167,'mouth-angles-up':.097,'mouth-upperlip-volume-decr':.101},
        {'eye-height1-decr':.191,'eye-height2-decr':.512,'eye-height3-decr':.261,
         'eye-trans-in':.106,'eye-bag-incr':.193,'cheek-volume-incr':.102}),
    'ranger':(
        {'head-rectangular':.326,'head-fat-decr':.173,'chin-width-incr':.107,
         'chin-height-incr':.164,'chin-cleft-incr':.222,'eyebrows-angle-down':.117,
         'nose-curve-convex':.247,'nose-scale-horiz-incr':.101,'nose-scale-depth-incr':.132,
         'mouth-upperlip-volume-decr':.154,'mouth-angles-down':.083,'head-age-incr':.119},
        {'eye-height1-decr':.214,'eye-height2-decr':.565,'eye-height3-decr':.293,
         'eye-trans-out':.148,'eye-bag-incr':.193,'cheek-volume-decr':.156}),
    'fieldmedic':(
        {'head-oval':.291,'head-round':.102,'chin-width-decr':.113,'chin-height-decr':.11,
         'eyebrows-angle-up':.118,'nose-scale-horiz-decr':.086,'nose-point-up':.167,
         'mouth-lowerlip-height-incr':.092,'mouth-angles-up':.135},
        {'eye-height1-decr':.164,'eye-height2-decr':.446,'eye-height3-decr':.181,
         'eye-eyefold-down':.121,'eye-scale-incr':.119,'cheek-volume-incr':.112}),
    'specops':(
        {'head-square':.496,'chin-width-incr':.314,'chin-prominent-incr':.238,
         'chin-height-decr':.095,'eyebrows-angle-down':.238,'nose-scale-horiz-incr':.125,
         'nose-scale-depth-decr':.108,'nose-nostrils-width-incr':.107,
         'mouth-scale-horiz-incr':.128,'mouth-angles-down':.143},
        {'eye-height1-decr':.237,'eye-height2-decr':.549,'eye-height3-decr':.337,
         'eye-trans-in':.154,'eye-bag-incr':.172,'cheek-bones-incr':.269}),
    'rifleman':(
        {'head-diamond':.326,'head-fat-decr':.096,'chin-height-incr':.121,
         'chin-prominent-incr':.112,'eyebrows-angle-down':.135,'nose-greek-incr':.313,
         'nose-scale-horiz-decr':.176,'nose-scale-depth-incr':.191,'nose-point-down':.103,
         'mouth-scale-horiz-decr':.085,'mouth-lowerlip-volume-incr':.102},
        {'eye-height1-decr':.226,'eye-height2-decr':.514,'eye-height3-decr':.209,
         'eye-corner2-up':.114,'cheek-bones-incr':.213,'cheek-volume-decr':.162}),
    'visitor_scientist_modern':(
        {'head-rectangular':.267,'head-oval':.144,'head-fat-decr':.177,'head-age-incr':.339,
         'chin-width-decr':.09,'chin-height-incr':.163,'chin-cleft-incr':.111,
         'eyebrows-angle-up':.129,'nose-hump-incr':.326,'nose-scale-horiz-decr':.134,
         'nose-scale-depth-incr':.218,'nose-point-down':.223,'mouth-upperlip-volume-decr':.216,
         'mouth-lowerlip-volume-decr':.157,'mouth-angles-down':.147},
        {'eye-height1-decr':.135,'eye-height2-decr':.358,'eye-height3-decr':.174,
         'eye-bag-incr':.376,'eye-bag-height-incr':.146,'cheek-volume-decr':.221,
         'cheek-bones-incr':.209,'eye-trans-out':.105}),
    'rockband':(
        {'head-invertedtriangular':.314,'head-fat-decr':.256,'chin-height-incr':.226,
         'chin-cleft-incr':.191,'chin-prominent-incr':.169,'eyebrows-angle-down':.161,
         'nose-greek-incr':.22,'nose-point-down':.127,'nose-width1-decr':.19,
         'mouth-lowerlip-volume-incr':.194,'mouth-scale-horiz-incr':.132},
        {'eye-height1-decr':.272,'eye-height2-decr':.558,'eye-height3-decr':.289,
         'eye-trans-out':.116,'cheek-bones-incr':.261,'cheek-volume-decr':.186}),
    'archaeologist':(
        {'head-oval':.241,'head-round':.218,'chin-width-decr':.109,
         'chin-height-decr':.095,'eyebrows-angle-up':.157,'nose-point-up':.202,
         'nose-scale-depth-decr':.133,'nose-scale-horiz-incr':.091,'nose-width2-decr':.139,
         'mouth-lowerlip-volume-incr':.142,'mouth-upperlip-volume-incr':.093,
         'mouth-angles-up':.173,'mouth-cupidsbow-incr':.118},
        {'eye-height1-decr':.182,'eye-height2-decr':.438,'eye-height3-decr':.23,
         'eye-trans-out':.137,'eye-eyefold-down':.117,'eye-corner2-up':.207,
         'cheek-volume-incr':.189,'cheek-bones-incr':.108}),
    'naturalist':(
        {'head-round':.288,'head-rectangular':.124,'chin-width-incr':.182,
         'chin-height-decr':.079,'eyebrows-angle-up':.144,'nose-flaring-incr':.159,
         'nose-scale-depth-incr':.135,'nose-scale-horiz-incr':.096,'nose-point-down':.167,
         'mouth-angles-up':.217,'mouth-scale-horiz-incr':.144},
        {'eye-height1-decr':.211,'eye-height2-decr':.426,'eye-height3-decr':.212,
         'eye-trans-in':.136,'eye-bag-incr':.219,'cheek-volume-incr':.158}),
}

import math
import numpy as np
from math import sin, cos, pi, tau


def looks(Look):
    """The landmark tuples use the packed reference's native pixel space."""
    return {
        'journalist':Look('ddaa89','583127','506348','673920',(271,304,89,108,121),
            ((11,13.8,.36),(18,15.4,2.05),(30,17.2,2.28),(42,18.9,1.96),(50,16.6,1.3),(58,11,.31)),(1.24,-1.46)),
        'journalist_operator':Look('bd835e','482d1f','5b482a','62412f',(85,94,60,65,70),
            ((10,12,.58),(18,13,3.1),(27,15,3.8),(40,15,3.61),(50,13,2.5),(57,9,.32)),(1.34,-1.82)),
        'ranger':Look('af7550','462d1e','5b5d43','4e3527',(267,297,93,114,131),
            ((10,10,.67),(17,12,3.55),(25,13,4.41),(39,15,3.79),(50,13,2.51),(57,8,.48)),(1.42,-1.67)),
        'fieldmedic':Look('ca916b','38251d','57432e','483026',(266,298,85,105,117),
            ((11,13,.67),(17,14,3.01),(28,16,3.5),(38,16.5,3.1),(49,14,2.43),(56,11,.48)),(1.35,-1.81)),
        'specops':Look('ac7152','2d211b','636345','38271d',(253,285,96,114,133),
            ((8,8,.95),(16,10,4.39),(25,13,5.1),(37,15,4.33),(50,13,3.03),(59,8,.62)),(1.73,-1.39)),
        'rifleman':Look('c28764','33211b','70452b','37231a',(264,295,94,114,128),
            ((10,10,.53),(19,12,3.58),(27,13.3,4.5),(37,14.5,4.05),(49,13.9,2.7),(57,9,.49)),(1.12,-1.74)),
        'visitor_scientist_modern':Look('c89d7c','69594e','566557','756657',(268,300,99,120,135),
            ((11,15,.75),(17,15,2.82),(26,16,3.7),(41,18,3.03),(51,14,2.32),(58,9,.67)),(1.51,-1.57)),
        'rockband':Look('bf7d57','371e12','654635','3d2417',(268,296,87,107,118),
            ((8,10,.65),(14,10,4.41),(24,12,4.98),(36,15,5.14),(49,15,3.46),(57,8,.67)),(1.84,-1.63)),
        'archaeologist':Look('c88c67','4b2c1e','573c22','533124',(275,305,99,120,131),
            ((11,13.4,.39),(17,14.5,1.92),(27,16,2.45),(38,17.9,2.29),(49,16.3,1.73),(57,12,.3)),(1.64,-1.68)),
        'naturalist':Look('b47b53','493123','6b512e','583a25',(285,317,111,130,142),
            ((10,13,.87),(18,15,3.55),(29,16,4.6),(40,17.5,4.2),(51,13.9,2.8),(57,9,.51)),(1.13,-1.99)),
    }


# Crown and shadow tones come from each original illustration. Silver
# temples on the scientist complement the darker brows in his turnaround.
HAIR={
    'journalist':'643821','journalist_operator':'51301f','ranger':'503321',
    'fieldmedic':'3e281d','rifleman':'35221c','specops':'34231a',
    'visitor_scientist_modern':'948d85','archaeologist':'57331f',
    'rockband':'482517','naturalist':'5c3e26',
}


def paint(s,base,face):
    """Vary the complexion, lip and facial-hair masks on the actual skin."""
    from head import swatch,fade,bell,blend
    x,y,z=s.xyz.T
    a=abs(x)
    uid=s.uid
    q=z-s.lip
    jaw=fade(y,-72,-29)*fade(z,-139,-115)*fade(a,90,68)
    if uid in WOMEN:
        red=uid=='journalist'
        # Follow the curved MPFB mouth seam. The bow dips at the midline.
        lip=q-1.7*(a/21)**2
        if red:
            lip=q+.75-2.25*bell(a,23.7,8.3)
        mouth=fade(a,27,17)*fade(lip,-9,-5)*fade(lip,10+1.9*bell(a,6,3),5)
        rouge=swatch('9f3435' if red else 'a75242')
        base=blend(base,rouge,mouth*face*(.88 if red else .55))
        seam=bell(lip,.1,.83 if red else 1.13)*fade(a,28,19)*face
        base=blend(base,rouge*(.66 if red else .49),seam*(.42 if red else .69))
        base+=(bell(lip,-4,1.71)*bell(a,8,6)*face)[:,None]*[23,16,14]
        cheek=bell(a,49,19)*bell(z,-31,14)*face
        base+=cheek[:,None]*np.array([14,-6,-3] if red else [10,-4,-3])
        if not red:
            spot=np.maximum(0,np.cos(.79*x-.33*z)*np.cos(.86*z+.53*x)-.38)
            base-=((.35*bell(x,0,11)*bell(z,-28,9)+cheek)*spot*face)[:,None]*[43,37,26]
    else:
        beard=swatch(s.look.beard)
        opacity={'specops':.958,'ranger':.62,'rifleman':.895,
                 'naturalist':.938,'rockband':.257,'journalist_operator':.086,
                 'visitor_scientist_modern':.074,'fieldmedic':.47}[uid]
        # In profile the upper contour follows the angle of the mandible.
        contour=fade(q,-5+.69*(a-18),-12+.70*(a-18))
        contour*=fade(a,15,37)
        chin=fade(q,-10,-21)
        back=fade(a,55,69)*fade(y,-42,-28)*fade(z,-7,-30)
        whiskers=np.maximum.reduce((contour,chin,back))*jaw
        moustache=bell(q,13-.29*a,5.1)*fade(a,31,24)*face
        whiskers=np.maximum(whiskers,moustache)
        patch=fade(q,-9,-19)*fade(q,-32,-25)*bell(a,17,6)
        grain=np.sin(z*.388+x*1.19)*np.cos(z*.251-x*.77)
        if uid=='fieldmedic':
            # A clipped moustache, sunburnt cheekbones and the cooler grain
            # of a day's stubble, without a free-standing beard shell.
            hairs=.88+.19*grain+.06*np.sin(1.9*x-.71*z)
            whiskers*=hairs*(.83+.17*bell(q,-24,17))
            beard+=np.array([2,6,10])
            base-=(face*bell(a,51,12)*bell(z,-15,4))[:,None]*[13,15,14]
            base+=(face*bell(a,41,22)*bell(z,-26,14))[:,None]*[8,-5,-2]
        salt={'naturalist':.44,'ranger':.36,'rifleman':.14,'specops':.18}.get(uid,0)
        hairs=beard*(.92+grain[:,None]*.155)+salt*np.maximum(0,grain+.2)[:,None]*97
        base=blend(base,hairs,opacity*whiskers*(1-.29*patch))
        if uid=='visitor_scientist_modern':
            fold=bell(a,s.ex,15)*bell(z,-15+.10*(a-s.ex),2.1)
            fold+=bell(a,52,7)*bell(z,-7-.26*(a-43),1.2)
            fold+=.74*bell(a,22,18)*bell(z,32-.005*a*a,1.39)
            base-=np.minimum(1,fold*face)[:,None]*[29,28,21]
            base+=bell(z,34,14)[:,None]*face[:,None]*[7,6,2]
        if uid in ('naturalist','ranger','rockband'):
            sun=bell(a,46,24)*bell(z,-26,17)*face
            base+=sun[:,None]*[11,-7,-5]
    return base


def ease(t,a=0,b=1):
    r=max(0,min(1,(t-a)/(b-a)))
    return r*r*(3-2*r)


class Relief:
    """Loft contiguous cross sections and keep paint in the same coordinates."""
    def __init__(self,s,name,tone):
        self.s=s
        self.name=name
        self.tone=tone
        self.pts=[]
        self.faces=[]
        self.color=[]

    def grid(self,m,n,sample,loop=False,flip=False):
        start=len(self.pts)
        width=n if loop else n+1
        for i in range(m+1):
            for j in range(width):
                q,t=sample(i/m,j/n)
                self.pts.append(q)
                self.color.append(self.tone*t)
                if not i or (not loop and j==n):
                    continue
                k=start+i*width+j
                h=start+i*width+(j+1)%width
                face=[k-width,k,h,h-width]
                self.faces.append(face[::-1] if flip else face)

    def relax(self,repeats):
        # Average neighbouring surface points, never colours. The pressed
        # ridges keep their tonal contrast while the outside silhouette softens.
        edges=set()
        for f in self.faces:
            edges.update(zip(f,f[1:]+f[:1]))
        a,b=np.array(list(edges)).T
        degree=np.bincount(a)+np.bincount(b)
        pts=np.array(self.pts)
        for i in range(repeats):
            sums=np.zeros_like(pts)
            np.add.at(sums,a,pts[b])
            np.add.at(sums,b,pts[a])
            pts=.55*pts+.45*sums/degree[:,None]
        self.pts=list(pts)

    def finish(self,rough=.71):
        self.s.piece(self.name,self.pts,self.faces,self.color,rough)


def hair(s):
    """Shape the continuous mass first, then loft swept waves on its surface."""
    from head import swatch
    uid=s.uid
    bob=uid=='journalist'
    mane=uid=='rockband'
    silver=uid=='visitor_scientist_modern'
    tied=uid=='archaeologist'
    cap=not (mane or bob or silver)
    color=swatch(HAIR[uid])
    shell=Relief(s,'Hair.Coiffure',color)
    # Fit the scalp to the actual skull above the ears. The negative local y
    # axis runs from the corneal plane to the nape.
    skull=s.xyz[(s.xyz[:,2]>33)&(s.xyz[:,2]<60)]
    breadth=.5*float(np.ptp(skull[:,0]))
    length=.5*float(np.ptp(skull[:,1]))
    centre=.5*float(skull[:,1].max()+skull[:,1].min())
    top=float(s.xyz[:,2].max())
    height=top+(17 if bob else 29 if mane else 11 if silver else 0)
    def floor(a):
        v=abs(a)
        if bob:
            return float(np.interp(v,[0,.48,.76,.89,1.11,1.81,pi],[62,49,31,6,-98,-119,-111]))+3*sin(5*a)
        if mane:
            return float(np.interp(v,[0,.51,.79,.91,1.08,1.46,pi],[63,45,22,-28,-182,-223,-256]))+9*sin(8*a)
        if silver:
            return float(np.interp(v,[0,.65,.85,1.15,1.44,1.92,pi],[75,66,50,2,-19,-86,-96]))+4*sin(3*a)
        return float(np.interp(v,[0,.88,1.11,1.23,1.49,1.97,pi],
                         [44,32,-16,-49,-35,-72,-82]))+5*sin(7*a)
    def fit(t,a,raise_by=0):
        lo=floor(a)
        if cap:
            z=43+(lo-43)*t
        else:
            z=height-(height-lo)*t**1.88
        level=ease(z,-12,76)
        fringe=ease(abs(a),.69,1.21)
        # The silhouette follows a moulded S wave. Secondary grooves share
        # the same flow, independent of the camera angle.
        phase=z*(.068 if bob else .116 if mane else .084)+2.94*a+.92*cos(6*a)
        ridge=sin(phase)
        groove=sin((17 if mane else 14)*a+.019*z+1.48*ridge)
        zone=ease(z,height,67)
        if mane:
            vol=27+fringe*(19+13*ridge+10*groove)+5*sin(4*a)+6*cos(11*a+.094*z)
        elif bob:
            vol=17+fringe*(12+9*ridge+5*groove)
        elif silver:
            vol=10+fringe*(4+4*ridge+3*groove)
        else:
            vol=(3 if uid=='specops' else 6)+2*groove
        if cap:
            vol=vol*ease(t,0,.18)*ease(t,1,.82)-8*(1-ease(t,0,.19))-7*ease(t,.79,1)
        else:
            vol*=.54+.46*zone
        if not cap:
            vol-=ease(t,.86,1)*(1-fringe)*29
        vol-=ease(t,.92,1)*fringe*(13 if not mane else 23)
        ratio=max(.001,min(1.,(z-12)/(height-12)))
        profile=math.sqrt(1.-ratio*ratio)
        if mane or bob:
            profile=(1-ratio**2.42)**.456
        tip=ease(t,.915,1)
        behind=ease(abs(a),1.19,2.7)
        neck=ease(z,-38,-125)
        rx=(breadth+3+vol-10*neck+raise_by)*profile
        ry=(length+4+vol-14*neck+raise_by)*profile
        tilt=(1-zone)*(-13 if bob else 8 if mane else 4)
        x=rx*sin(a)+tilt
        y=centre+ry*cos(a)-neck*behind*12
        if cap:
            vol_edge=ease(abs(a),1.13,.81)
            x*=1.-.071*vol_edge
            y-=vol_edge*7.
            z+=1.8*groove*ease(t,.56,1)
        if bob or mane:
            pulse=(8 if bob else 11)*sin(.093*z+3*a+.27*cos(8*a))
            x+=(1 if a>0 else -1)*pulse*fringe*zone
            y+=zone*fringe*6*cos(.076*z+8*a)
        if mane:
            x+=11*sin(.06*z+2*a)*neck
            y+=neck*(7-32*behind)
        if silver:
            y-=6*ease(a,.89,1.56)*level
        tone=(.87+.164*groove+.12*ridge+.097*cos(23*a+.037*z))*(1-.33*tip)
        if not cap:
            tone+=.18*(1-zone)
        return np.array([x,y,z]),tone
    if cap:
        shell.grid(6,29,lambda t,v:fit(t,.81+(tau-1.62)*v if v<.5 else -.81-(tau-1.62)*(1-v)))
    else:
        def surface(t,v):
            return fit(.011+.989*t,tau*(v-.5))
        count=42 if bob else 48 if mane else 30
        shell.grid(15 if bob else 18 if mane else 12,count,surface,True)
        shell.faces.append(list(range(count))[::-1])
        def wave(start,end,a1,a2,swing,span,depth,side=1):
            # A tapered broad relief, tucked into the neighbouring locks.
            def coord(u,v):
                w=sin(pi*u)**.69
                angle=a1+(a2-a1)*u+swing*sin(pi*u)
                if mane:
                    angle+=.114*w*sin(17*u+4*a1)
                angle+=span*(v-.5)*(.27+.73*w)
                edge=(2*v-1)**2
                lift=depth*w*(1.-edge)-3.2*edge-3.*(1-w)
                q,shade=fit(start+(end-start)*u,side*angle,lift)
                q[2]+=lift*(1-ease(u,.14,.82))*.76
                gloss=1+.29*sin(2*pi*v+.4)+.09*sin(5*pi*v+.21*u)
                return q,shade*gloss*(1.18-.45*edge)
            shell.grid(8,4,coord,False,side<0)
        if bob:
            wave(.105,.94,.75,1.07,-.40,.72,13)
            wave(.19,.97,-.04,-1.14,.18,.84,18)
            wave(.26,.98,-.23,-1.32,-.08,.61,13)
            # Side part folds down across the forehead, then returns
            # underneath the temple wave.
            wave(.29,.97,.32,-.94,.11,.57,10)
            for side in (-1,1):
                for j,a in enumerate([1.41]):
                    wave(.23+.04*j,.99,a-.47,a,.15*side,.60,11,side)
        elif mane:
            for side in (-1,1):
                for j,a in enumerate([1.05,1.52,2.13]):
                    wave(.09+.05*(j%3),.965,a-.66,a,.19*sin(2*j-.7),.56,16+5*(j%2),side)
        else:
            wave(.13,.95,.81,-.86,.14,.82,10)
            wave(.19,.93,.95,-1.17,-.09,.65,8)
            for h in (-1,1):
                wave(.26,.99,1.06,1.49,.07,.56,6,h)
    if bob or mane:
        shell.relax(3)
    shell.finish()
    if bob or mane:
        marcel(s,shell,bob)
    if tied:
        knot=Relief(s,'Hair.Gathered nape',color)
        def section(u,v):
            a=tau*v+u*.83
            r=sin(pi*(.012+.976*u))**.58
            volume=r*(1+.073*sin(7*a-6.1*u))
            return (np.array([-39-43*u+47*volume*sin(a),
                             -131-35*u+35*volume*cos(a),
                             -51-109*u]),.82+.27*cos(7*a-6.1*u))
        knot.grid(9,16,section,True)
        knot.faces.extend([list(range(16))[::-1],list(range(144,160))])
        knot.finish()
        tendril=Relief(s,'Hair.Loose temple strands',color)
        for hand in (-1,1):
            def loose(u,v):
                phase=8.3*u+hand*.71
                d=(v-.5)*2.
                taper=(1-u**2)*6.1+.26
                x=69+8.3*cos(phase)+6*u+d*taper
                y=-12+12*sin(phase)-16*u+3.8*(1.-d*d)
                z=38-113*u+hand*8*u
                return np.array([hand*x,y,z]),.95+.23*sin(v*tau)-.17*u
            tendril.grid(12,3,loose,False,hand<0)
        tendril.finish()


def spectacles(s):
    """Open lenses with gunmetal rims, curved saddle and tapering temples."""
    from head import swatch
    frame=Relief(s,'Face.Glasses',swatch('5b493b'))
    for side in (-1,1):
        def rim(u,v):
            theta=tau*v
            f=tau*u
            slope=sin(theta)
            x=s.ex+26.7*cos(theta)
            z=-3+21.1*slope+.81*cos(theta)
            y=32.5-.19*(x-s.ex)
            return (np.array([side*(x+1.46*cos(f)*cos(theta)),y+1.47*sin(f),
                              z+1.46*cos(f)*slope]),.81+.53*sin(f)+.31*max(0,slope))
        frame.grid(4,19,rim,True,side>0)
        def temple(u,v):
            a=tau*v
            return (np.array([side*(s.ex+26.7+24*ease(u,0,.48)+1.85*cos(a)),
                             27.5-132*u,3+5*sin(pi*u)-14*ease(u,.76,1)+1.86*sin(a)]),
                    .91+.36*sin(a))
        frame.grid(6,4,temple,True,side>0)
    def bridge(u,v):
        x=(s.ex-26.5)*(2*u-1)
        a=tau*v
        return np.array([x,37.3+4*sin(pi*u)+1.4*cos(a),1+4.3*sin(pi*u)+1.55*sin(a)]),.93+.34*sin(a)
    frame.grid(6,4,bridge,True)
    frame.finish(.33)


def complete(s):
    from head import swatch
    hair(s)
    if s.uid=='visitor_scientist_modern':
        spectacles(s)
    styles={
        'rockband':(32,6.4,-8), 'ranger':(30,3.9,-3),
        'specops':(29,5.7,-7), 'rifleman':(31,5.1,-3),
        'naturalist':(34,6.7,-6),
    }
    if s.uid in styles:
        length,height,drop=styles[s.uid]
        q=s.lip
        knots=[(1,q+13,.78),(4,q+13,height*.58),(11,q+12,height*.88),
               (18,q+10,height),(23,q+7,height*.98),(27,q+4,height*.79),
               (length-1,q+drop*.35,height*.57),(length,q+drop,.81)]
        s.ribbons('Face.Moustache',[knots],swatch(s.look.beard)*1.22)


def marcel(s,shell,bob):
    """Lay wave crests across the crown, with edges tucked into the mass."""
    from mathutils.bvhtree import BVHTree
    tree=BVHTree.FromPolygons(shell.pts,shell.faces)
    waves=Relief(s,'Hair.Sculpted wave crests',shell.tone)
    def sweep(path,width,relief):
        anchors=np.array(path,dtype=float)
        def along(u):
            pos=min(len(path)-1.00001,max(0,u)*(len(path)-1))
            k=int(pos)
            t=pos-k
            a,b,c,d=anchors[np.clip([k-1,k,k+1,k+2],0,len(path)-1)]
            return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
        def project(x,z):
            hit=tree.ray_cast((x,110,z),(0,-1,0),235)[0]
            if hit is None:
                hit=tree.find_nearest((x,-20,z))[0]
            return max(-72,hit[1])
        def strip(u,v):
            xz=along(u)
            dx,dz=along(u+.007)-along(u-.007)
            cross=np.array([-dz,dx])/max(1.e-5,math.hypot(dx,dz))
            r=2*v-1
            w=sin(pi*u)**.54
            x,z=xz+cross*r*width*(.18+.82*w)
            y=project(x,z)+relief*w*(1-r*r)-3*r*r-4*(1-w)
            light=(.91+.16*sin(pi*u)+.21*cos(5.7*v+.29*u))*(1-.29*r*r)
            return [x,y,z],light
        waves.grid(2*len(path),4,strip)
    if bob:
        sweep([(37,65),(24,93),(-4,102),(-40,91),(-52,59),(-69,41),(-94,46)],16,11)
        sweep([(37,66),(48,79),(65,63),(65,41),(77,27),(96,36)],11,10)
        for h in (-1,1):
            sweep([(h*x,z) for x,z in [(90,64),(76,32),(87,11),(106,3),(101,-23),(76,-23),(79,-51),(103,-63),(86,-94)]],13,10)
    else:
        for h in (-1,1):
            sweep([(h*x,z) for x,z in [(1,69),(24,95),(44,84),(39,65),(20,58),
                    (22,42),(43,36),(57,48)]],10,12)
            sweep([(h*x,z) for x,z in [(6,62),(24,95),(52,91),(62,56),(82,39),
                    (68,13),(89,-14),(84,-41),(72,-61),(89,-99),(78,-134),(96,-166)]],12,11)
            sweep([(h*x,z) for x,z in [(41,118),(74,96),(94,69),(95,36),(115,6),
                    (99,-22),(111,-63),(102,-97),(117,-129),(91,-165),(94,-204)]],15,13)
    waves.relax(1)
    waves.finish()


PRESS=('journalist','journalist_operator')


def express(s,xyz):
    """Apply a restrained interview expression to the native MPFB face.

    Keep a pristine rest layer so running the expression pass twice cannot
    accumulate lid closure. The armature and every non-facial point stay fixed.
    """
    from head import bell,fade
    mesh=s.body.data
    rest=mesh.attributes.get('PressRest')
    if rest:
        source=np.empty((len(xyz),3),dtype=np.float32)
        rest.data.foreach_get('vector',source.ravel())
    else:
        source=np.ascontiguousarray(xyz,dtype=np.float32)
        rest=mesh.attributes.new(name='PressRest',type='FLOAT_VECTOR',domain='POINT')
        rest.data.foreach_set('vector',source.ravel())
    female=s.uid=='journalist'
    local=(source-s.origin)/s.axes
    def eyelids(point):
        x,y,z=np.asarray(point).T
        mid=-1.1 if female else -2.75
        span=fade(abs(abs(x)-s.ex),16,6)*fade(y,1,10)
        # Move the upper margin more than the lower, as in a focused gaze.
        edge=span*fade(abs(z-mid),15,6)
        margin=-np.tanh((z-mid)/3.6)*(.985 if female else 1.46)
        return edge*(margin-(.31 if female else .41))
    delta=eyelids(local)
    x,y,z=local.T
    a=np.abs(x)
    q=z-s.lip
    mask=fade(y,8,21)*fade(a,39,25)*fade(abs(q),19,9)
    corner=bell(a,24,8.1)*bell(q,-1,10.1)
    if female:
        # A soft smile, close the dark gap below the cupid's bow and bring
        # the lower lip forward to meet the overhanging upper vermilion.
        lower=bell(q,-4.3,4.6)*fade(a,26,14)
        delta+=mask*(3.04*corner-.93*np.tanh((q+1.57)/3.7)+.29*lower)
        y+=mask*(2.67*lower-.52*bell(q,5,4))
    else:
        delta+=mask*(.62*corner-.52*np.tanh((q+.81)/3.9))
        y+=mask*bell(q,-3.8,4.5)*fade(a,26,17)*1.08
    z+=delta
    s.xyz=local
    adjusted=local*s.axes+s.origin
    mesh.vertices.foreach_set('co',np.ascontiguousarray(adjusted,dtype=np.float32).ravel())
    mesh.update()
    original=s.bone
    def landmark(name):
        pt=original(name)
        if name.startswith('lid.'):
            pt[2]+=eyelids(pt)
        return pt
    s.bone=landmark
