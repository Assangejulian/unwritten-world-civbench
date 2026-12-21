from atelier import *
from people import dress

# Coat length, seated stature and saddle position from the painted profiles.
PROFILES={
    'knight':(1.119,.892,-.318),
    'courser':(1.130,.870,-.255),
    'cuirassier':(1.117,.853,-.275),
    'cavalry':(1.145,.859,-.321),
    'camelrider':(1.169,.872,-.391),
    'han_cavalry':(1.204,.869,-.258),
    'xuanjia_knight':(1.160,.931,-.391),
    'hetairoi':(.961,.881,-.298),
    'mamluk_knight':(1.015,.901,-.391),
    'keshig':(1.047,.865,-.391),
    'mandekalu_cavalry':(1.084,.901,-.351),
    'cossack':(1.117,.867,-.391),
}

def broaden(s,length):
    # Alter the saddle frame and the leg rest directions together.
    def adjust(v):
        x,y,z=vec(v)
        return blender((x*1.066,y,z*length))
    s.xyz[:]=[adjust(v) for v in s.xyz]
    for key,(base,p,n) in s.bones.items():s.bones[key]=base,V(vec(adjust(blender(p)))),n

def armholes(s):
    """Shape the inside of mounted sleeves around the fitted torso."""
    # The arms of a passenger can be much smaller than those of the
    # driver. Measure each sleeve in its own shoulder and elbow frame.
    armour=s.key in ('knight','courser','camelrider','han_cavalry','xuanjia_knight','mamluk_knight')
    bronze=s.key in ('hetairoi','heavychariot','maryannu_chariot')
    elephant=s.key in ('dharma_elephant','maurya_war_elephant')
    cart=s.key in ('heavychariot','maryannu_chariot','scythed_chariot')
    if not (armour or bronze or elephant or cart):return
    sleeves={}
    waists={}
    hips={}
    for suffix in ('','_C'):
        if 'chest'+suffix not in s.bones:continue
        _,centre,torso=s.bones['chest'+suffix]
        height=s.bones['head'+suffix][1].y-centre.y
        if bronze or elephant:
            waists[torso]=(centre,height,suffix=='')
        for h,f in [('L',-1),('R',1)]:
            if cart or (elephant and suffix):
                _,pelvis,_=s.bones['pelvis'+suffix]
                hips[s.bones['thigh'+h+suffix][2]]=(pelvis.x,height,f)
            if not (armour or bronze or elephant):continue
            _,shoulder,arm=s.bones['arm'+h+suffix]
            _,joint,elbow=s.bones['elbow'+h+suffix]
            sleeves[arm]=sleeves[elbow]=(shoulder,joint,f)
    for i,joints in enumerate(s.joints):
        hip=hips.get(joints[0])
        if hip:
            # The two legs meet inside the tunic. Round off the medial
            # thigh under the pelvis, leaving the knees and feet untouched.
            centre,height,side=hip
            x,y,z=vec(s.xyz[i])
            gap=side*(x-centre)/height
            if gap<.104:
                gap=.014+.09*math.exp((gap-.104)/.09)
                s.xyz[i]=blender((centre+side*height*gap,y,z))
            continue
        waist=waists.get(joints[0])
        if waist:
            # Taper the tunic at the natural waist and under the armpit.
            # The overlap at the shoulder cap is the anatomical joint.
            centre,height,driver=waist
            x,y,z=vec(s.xyz[i])
            along=(y-centre.y)/height
            flank=min(1,abs(x-centre.x)/(.467*height))**2
            narrow=.062*math.exp(-((along-.144)/.238)**2)
            opening=.088*math.exp(-((along-.529)/.179)**2)*flank
            if cart and driver:
                # Cut the upper edge back where the driver folds his arms
                # forward. The outer collar and shoulder cap keep their width.
                opening+=.142*math.exp(-((along-.633)/.134)**2)*flank
            s.xyz[i]=blender((centre.x+(x-centre.x)*(1-narrow-opening),y,z))
            continue
        frame=sleeves.get(joints[0])
        if not frame:continue
        a,b,f=frame
        x,y,z=vec(s.xyz[i])
        t=(a.y-y)/(a.y-b.y)
        if t>1.24:continue
        axis=a.x+(b.x-a.x)*max(0,t)
        inside=max(0,(axis-x)*f)
        if armour:
            # Press the shoulder lining inward under the turned metal rim.
            squeeze=.699*math.exp(-((t+.113)/.439)**2)
        else:
            squeeze=(.713 if bronze else .528)*math.exp(-((t-.421)/.516)**2)
        s.xyz[i]=blender((x+f*inside*squeeze,y,z))

def train(s,a):
    from coursers import horse
    s.joint('mount','root',(0,5,0))
    if a['family']=='elephant':
        from elephants import elephants
        elephants(s,a)
    elif a['family']=='chariot':
        from chariots import chariots
        chariots(s,a)
    else:
        horse(s,a)
        length,scale,seat=PROFILES[s.key]
        broaden(s,length)
        s.origin=V((0,7.283-4.478*scale+(.534 if s.key=='camelrider' else 0),seat))
        s.size=scale
        dress(s,a,True)
    armholes(s)
