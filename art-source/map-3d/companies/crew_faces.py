"""Fit MPFB portraits to existing two-person, saddle and vehicle rigs in Blender."""
from functools import lru_cache
from pathlib import Path
import os
from atelier import V, vec, sin, cos, pi, tint, rgb
from mathutils.bvhtree import BVHTree
from rider53.faces import extract_form, fit

# Match the eye line, helmet opening and chin to each crew member.
# Donor, width, height, depth, eye seat, chin, cheek, nose bridge.
PROFILES={
    'trader':           ('visitor_merchant',5.95,5.80,5.78,.471,.97,.013,.022),
    'machinegun':       ('rifleman',  7.16,6.93,6.74,.558,1.04,.018,.025),
    'machinegun_loader':('builder',   7.02,6.72,6.68,.568,.93,.011,.010),
    'atcrew':           ('infantry',  6.96,6.73,6.82,.563,.98,.023,.026),
    'atcrew_loader':    ('ranger',    7.18,6.77,6.73,.568,.95,.011,.007),
    'modernat':         ('specops',   6.86,6.82,6.70,.553,1.02,.018,.011),
    'modernat_loader':  ('fieldmedic',7.03,6.63,6.78,.567,.94,.016,.017),
    'heavychariot':     ('spearman',  6.90,6.83,6.85,.560,.99,.022,.020),
    'scythed_chariot':  ('skirmisher',6.91,6.75,6.74,.549,.98,.008,.017),
    'caravan_guard':    ('persian_immortal',7.17,6.85,6.93,.561,1.02,.027,.042),
    'maryannu_chariot': ('slinger',   7.04,6.78,6.75,.561,.97,.034,.011),
    'maryannu_noble':   ('archer',    6.84,6.72,6.64,.550,.97,.012,.026),
    'dharma_elephant':  ('guru',      6.82,6.88,6.73,.551,.95,.009,.028),
    'maurya_war_elephant':('janissary',7.17,6.75,6.71,.554,1.02,.028,.022),
    'howdah':           ('pikeman',   7.01,6.85,6.88,.567,.94,.009,.017),
    'flagofficer':      ('visitor_general',7.18,6.94,6.87,.561,1.02,.011,.048),
    'observer':         ('militaryengineer',7.11,6.83,6.70,.564,.99,.013,.020),
    'attendant':        ('journalist_operator',6.79,6.88,6.85,.556,1.01,.028,.034),
    'crewchief':        ('rifleman',  6.77,6.66,6.43,.531,1.01,.015,.011),
    'driver':           ('infantry',  6.86,6.51,6.72,.531,.96,.014,.025),
    'ambulance_medic':  ('fieldmedic',7.01,6.78,6.68,.566,.96,.006,.008),
    'custodianC':       ('qin_crossbow',7.13,6.84,6.79,.550,.93,.032,-.008),
    'custodianD':       ('wuju_guard',7.22,6.70,6.78,.566,1.02,.034,.014),
    'porter':           ('warrior',   7.13,6.71,6.72,.554,1.01,.016,.004),
    'portage':          ('manatarms', 7.02,6.68,6.68,.532,.98,.011,.016),
    'sentry':           ('crossbow',  6.94,6.76,6.81,.541,.98,.009,.021),
    'archer_sentry':    ('archer',    6.84,6.65,6.63,.548,.93,.019,.011),
}

FORMS=Path(os.environ.get('HCX_FORM_ROOT',Path(__file__).resolve().parents[3]/'output/figures-r53'))

def fit_crew(s,hat,skin,hair):
    role=getattr(s,'crew_role',s.key)
    profile=PROFILES.get(role)
    if not profile:return False
    s.portraits['head']=profile[0]
    s.face_rig={}
    s.native=extract_form(FORMS,profile[0],s.low,s.face_rig)
    base=len(s.xyz)
    first=len(s.faces)
    try:
        fit(s,hat,skin,hair,profile=profile,locks=hat not in ('band','turban','flightcap'))
        finish_face(s,role,profile,base,first,skin)
    finally:
        del s.native,s.face_rig
    return True

# Beards follow each fitted jaw, including the lower lip pivot on the
# inspection mesh. Never change weapon grips or the driver's seat transform.
BEARDS={
    'heavychariot':('352118',.14),'caravan_guard':('261a15',.23),
    'scythed_chariot':('30211b',.104),'maurya_war_elephant':('2a1914',.155),
    'howdah':('38211b',.13),'dharma_elephant':('bcafa0',.223),
    'machinegun':('422c24',.073),'porter':('41271c',.07),
    'trader':('30231e',.18),
}

def finish_face(s,role,profile,base,first,skin):
    # Match the ears, throat and hands without flattening the original blush.
    target=rgb(skin)
    body=[i for i in range(base,len(s.xyz)) if s.surface[i]==38]
    def local(i):return (V(vec(s.xyz[i]))-s.origin)/s.size
    cheeks=[s.colors[i] for i in body if .17<abs(local(i).x)<.41 and
            8.64<local(i).y<8.83 and local(i).z>.31]
    if cheeks:
        gains=[max(.67,min(1.46,(v*65535*len(cheeks)/max(1,sum(c)))**.69)) for c,v in zip(zip(*cheeks),target)]
        for i in body:
            s.colors[i]=tuple(min(65535,round(v*k)) for v,k in zip(s.colors[i],gains))
    if role not in BEARDS:return
    shade,length=BEARDS[role]
    tree=BVHTree.FromPolygons([local(i) for i in range(base,len(s.xyz))],
        [[i-base for i in poly] for poly in s.faces[first:] if s.surface[poly[0]]==38])
    h=profile[2]
    chin=8.897+s.face_rig['DEF-chin'][1]*h
    lip=8.897+s.face_rig['DEF-lip.B.L'][1]*h
    s.use('head' if s.low else 'jaw')
    count=15 if s.low else 38
    prior=None
    for j in range(count+1):
        t=j/count*2-1
        q=t*1.25
        out=V((sin(q),0,cos(q)))
        grain=sin(j*2.37+.64)
        top=lip-.067+.326*abs(t)**2.4+.018*sin(j*2.128)
        end=chin+.071+.204*abs(t)**1.71
        strand=[]
        for k in range(7):
            u=k/6
            y=top+(end-top)*u
            pt=tree.ray_cast(V((0,y,.02))+out*1.2,-out,1.29)[0]
            if pt is None:break
            pt+=out*(-.012+.057*sin(pi*u*.91)+.042*u)
            pt.y-=length*u*u*(1-.77*t*t)+.015*u*sin(j*3.77)
            pt.x*=1-u**3*.209
            strand.append(pt)
        if len(strand)!=7:
            prior=None
            continue
        # Continuous silhouette in the field. Stagger and taper individual
        # curls over the same surface only for the close mesh.
        start=len(s.xyz)
        for i,pt in enumerate(strand):
            s.point(pt,shade,.8+.19*sin(i*.8+j*.9))
            s.surface[-1]=119
            if i and prior is not None:
                s.faces.append((prior+i-1,prior+i,start+i,start+i-1))
        prior=start
        if not s.low:
            knots=[]
            for i,pt in enumerate(strand):
                u=i/6
                w=sin(pi*u)**.7
                pt+=out*(.013*grain+.008)*w
                pt.x+=.019*w*sin(5*u+j*.71)
                pt.y-=.023*u*u*grain
                knots.append((*pt,.004+(.023+.007*grain)*w))
            s.contour(knots,tint(shade,1.075+.18*sin(j*1.79)),7)
    s.use('head')

# At deck scale a whole face is smaller than one infantry eye. Bake the
# existing forms down to the bench bone, without another skeleton per oar.
@lru_cache(maxsize=3)
def deck_template(name):
    rig={}
    coords,cols,polys=extract_form(FORMS,name,True,rig,field_ratio=.034)['MPFB.Body']
    eye=abs(rig['DEF-eye.L'][0])
    width=.030/eye
    height=.078/abs(rig['DEF-chin'][1])
    points=[]
    for (x,y,z),col in zip(coords,cols):
        u=min(1,max(0,(-y-.088)/.046))
        pt=(x*width*(1-.42*u),.347+y*height,.089+z*.83-.008*u)
        # Keep a clear socket and shadow under the chin at ship scale.
        line=abs(abs(x)-eye)<.017 and abs(y)<.008 and z>-.035
        factor=.24 if line else .55 if y<-.109 else .85+min(.22,col[0]*.33)
        points.append((pt,factor))
    return points,polys

def deck_head(s,skin,seed):
    name=('archer','slinger','scout')[seed%3]
    points,polys=deck_template(name)
    n=len(s.xyz)
    for pt,f in points:s.point(pt,skin,f)
    s.faces.extend(tuple(i+n for i in poly) for poly in polys)
    if not hasattr(s,'deck_heads'):s.deck_heads={}
    s.deck_heads[name]=s.deck_heads.get(name,0)+1
