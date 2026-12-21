"""Batch 3 to 6 portraits, MPFB macro controls and character design."""
import numpy as np
from math import sin,cos,pi,tau

WOMEN=('visitor_artist',)
EXPOSED=('warrior','spearman','praetorian_guard','visitor_general')
ROSTER=(
    ('manatarms','praetorian_guard','wuju_guard','warrior','spearman','swordsman','pikeman','pikeandshot','skirmisher','persian_immortal'),
    ('qin_crossbow','janissary','warriormonk','musket','archer','crossbow'),
    ('missionary','apostle','inquisitor','guru','great_person','surgeon'),
    ('visitor_general','visitor_writer','visitor_artist','visitor_musician','visitor_engineer','visitor_merchant','visitor_scientist','visitor_scientist_renaissance'),
)
BATCH={uid:i for i,group in enumerate(ROSTER,3) for uid in group}

# Age, build, muscle, stature, Asian and African blend components, head
# width/height/depth, shoulder span, torso, waist and hip taper.
FORMS={
    'manatarms':(.568,.557,.85,.536,.086,.061,.51,.581,.519,.19,.19,.47,.32),
    'qin_crossbow':(.523,.494,.778,.52,.935,.015,.438,.341,.451,.166,.158,.42,.281),
    'visitor_artist':(.432,.486,.33,.52,.071,.054,.26,.304,.27,.024,.032,.056,.049),
    'missionary':(.629,.485,.498,.524,.123,.093,.391,.46,.421,.114,.137,.476,.279),
    'praetorian_guard':(.576,.555,.949,.544,.108,.135,.575,.582,.544,.208,.189,.522,.318),
    'wuju_guard':(.537,.53,.85,.532,.932,.02,.486,.446,.455,.189,.165,.485,.309),
    'warrior':(.505,.578,.987,.557,.153,.189,.606,.702,.567,.217,.202,.542,.327),
    'spearman':(.448,.501,.876,.552,.114,.139,.442,.462,.441,.173,.161,.475,.294),
    'swordsman':(.641,.571,.827,.526,.09,.032,.559,.592,.526,.18,.183,.464,.319),
    'pikeman':(.669,.523,.738,.537,.077,.075,.442,.525,.476,.148,.147,.49,.31),
    'pikeandshot':(.479,.472,.645,.528,.104,.039,.461,.489,.429,.13,.133,.452,.298),
    'skirmisher':(.532,.474,.752,.559,.143,.099,.441,.535,.446,.133,.131,.456,.28),
    'persian_immortal':(.558,.55,.863,.533,.211,.144,.532,.573,.494,.188,.182,.489,.31),
    'janissary':(.492,.532,.778,.549,.259,.109,.499,.504,.505,.184,.162,.486,.307),
    'warriormonk':(.44,.458,.871,.536,.975,.01,.31,.315,.228,.148,.149,.408,.291),
    'musket':(.546,.547,.714,.508,.074,.052,.478,.543,.477,.145,.161,.481,.299),
    'archer':(.413,.461,.717,.554,.086,.052,.423,.385,.399,.131,.138,.483,.291),
    'crossbow':(.576,.518,.765,.538,.128,.071,.497,.532,.49,.155,.149,.46,.304),
    'apostle':(.793,.477,.384,.539,.094,.052,.459,.543,.45,.128,.141,.531,.329),
    'inquisitor':(.522,.45,.609,.552,.101,.114,.364,.491,.397,.108,.113,.446,.289),
    'guru':(.766,.527,.383,.493,.395,.243,.486,.48,.452,.102,.134,.489,.315),
    'great_person':(.724,.486,.473,.526,.276,.114,.491,.472,.459,.117,.137,.505,.315),
    'surgeon':(.489,.483,.602,.537,.204,.096,.421,.485,.416,.136,.139,.437,.292),
    'visitor_general':(.538,.546,.949,.56,.112,.126,.55,.679,.537,.206,.189,.535,.325),
    'visitor_writer':(.612,.432,.394,.559,.944,.01,.407,.356,.311,.098,.117,.506,.327),
    'visitor_musician':(.45,.475,.514,.548,.087,.059,.417,.459,.426,.124,.117,.47,.301),
    'visitor_engineer':(.533,.541,.651,.533,.262,.182,.486,.587,.474,.145,.151,.514,.314),
    'visitor_merchant':(.628,.709,.529,.518,.162,.119,.553,.562,.526,.147,.209,.655,.377),
    'visitor_scientist':(.627,.499,.591,.544,.108,.154,.465,.493,.441,.127,.149,.686,.387),
    'visitor_scientist_renaissance':(.601,.568,.508,.539,.087,.063,.526,.562,.515,.145,.167,.656,.368),
}


def macros(row):
    age,weight,muscle,stature,asian,african=row[:6]
    return age,weight,muscle,stature,.665,[asian,1.-asian-african,african]


PROFILES={uid:macros(v) for uid,v in FORMS.items()}


def targets(uid):
    age,weight,muscle,stature,asian,african,x,z,y,span,trunk,waist,hip=FORMS[uid]
    active=uid in EXPOSED
    female=uid in WOMEN
    dorsal=.44 if active else .021 if female else max(.084,(muscle-.34)*.59)
    neck=.02 if female else max(.026,.024+.364*(muscle-.46))
    mass=.521 if active else .069 if female else max(.109,.693*(muscle-.39))
    grip=.087 if female else .211 if active else .171
    d={'head-scale-horiz-incr':x,'head-scale-vert-incr':z,'head-scale-depth-incr':y,
       'measure-shoulder-dist-incr':span,'torso-muscle-dorsi-incr':dorsal,
       'torso-muscle-pectoral-incr':dorsal*1.07,'torso-scale-horiz-incr':trunk,
       'torso-scale-depth-incr':trunk*.49,'hip-scale-horiz-decr':hip,
       'neck-scale-horiz-incr':neck,'neck-scale-depth-incr':neck*.84,
       'measure-waist-circ-incr':waist,'stomach-tone-incr':dorsal*.81}
    limb={'upperarm-shoulder-muscle-incr':mass*.91,'upperarm-muscle-incr':mass,
          'lowerarm-muscle-incr':mass*.91,'upperleg-muscle-incr':mass*.83,
          'lowerleg-muscle-incr':mass*.92,'hand-scale-incr':grip,
          'hand-fingers-diameter-incr':grip*.96,'foot-scale-incr':.076}
    if active:
        for label,amount in zip(('upperarm','lowerarm','upperleg','lowerleg'),(.14,.122,.126,.131)):
            limb[label+'-scale-horiz-incr']=amount
            limb[label+'-scale-depth-incr']=amount*.94
    shape,amount,jaw,nose,bridge,cheeks,fullness,lids,eyes,mouth,smile,extra=PORTRAITS[uid]
    def signed(record,key,val):
        if val:
            record[key+('-incr' if val>0 else '-decr')]=abs(val)
    d['head-'+shape]=amount
    signed(d,'chin-width',jaw)
    signed(d,'nose-scale-horiz',nose)
    signed(d,'nose-scale-depth',bridge)
    signed(d,'mouth-scale-horiz',mouth)
    d['mouth-angles-up' if smile>0 else 'mouth-angles-down']=abs(smile)
    signed(limb,'cheek-bones',cheeks)
    signed(limb,'cheek-volume',fullness)
    limb['eye-trans-out' if eyes>0 else 'eye-trans-in']=abs(eyes)
    limb.update({'eye-height1-decr':.452*lids,'eye-height2-decr':lids,'eye-height3-decr':.557*lids})
    if age>.56:
        d['head-age-incr']=(age-.56)*1.48
        limb['eye-bag-incr']=min(.56,(age-.50)*1.48)
    for k,v in extra.items():
        (limb if k.startswith(('eye-','cheek-')) else d)[k]=v
    for h in ('l-','r-'):
        d.update({h+k:v for k,v in limb.items()})
    return d


# Outline, amount, jaw, nasal width and projection, cheekbone height and
# fullness, lid closure, interocular spacing, lip width, smile and accents.
PORTRAITS={
    'manatarms':('square',.54,.34,-.09,.251,.193,-.148,.526,-.093,.082,-.136,
        {'chin-cleft-incr':.35,'nose-hump-incr':.274,'eyebrows-angle-down':.19}),
    'qin_crossbow':('rectangular',.424,.227,.096,-.071,.317,-.114,.321,.193,-.058,-.118,
        {'eye-corner2-up':.209,'eye-eyefold-down':.213,'chin-height-incr':.104,'nose-width1-decr':.18}),
    'visitor_artist':('oval',.411,-.157,-.193,-.048,.112,.208,.394,.103,.089,.224,
        {'head-round':.141,'nose-point-up':.227,'eyebrows-angle-up':.134,'mouth-cupidsbow-incr':.312,
         'mouth-upperlip-volume-incr':.196,'mouth-lowerlip-volume-incr':.133,'eye-corner2-up':.109}),
    'missionary':('rectangular',.37,-.059,-.104,.228,.24,-.118,.553,.096,.135,.118,
        {'head-oval':.176,'chin-height-incr':.134,'nose-curve-convex':.221,'eyebrows-angle-up':.119}),
    'praetorian_guard':('rectangular',.468,.32,.015,.204,.248,-.092,.473,.081,.198,-.119,
        {'nose-greek-incr':.369,'chin-prominent-incr':.254,'eyebrows-angle-down':.125}),
    'wuju_guard':('square',.389,.316,.174,-.091,.254,.076,.29,.178,-.079,-.15,
        {'eye-corner2-up':.177,'eye-eyefold-down':.269,'nose-point-down':.132,'chin-cleft-incr':.142}),
    'warrior':('square',.618,.458,.15,.256,.186,.093,.515,-.133,.219,-.208,
        {'chin-prominent-incr':.237,'nose-curve-convex':.235,'eyebrows-angle-down':.28}),
    'spearman':('oval',.41,-.063,-.16,.162,.203,-.098,.492,.131,.104,.059,
        {'nose-greek-incr':.436,'nose-point-down':.112,'chin-height-incr':.106}),
    'swordsman':('round',.257,.264,.201,.258,.166,.142,.46,-.146,.16,-.134,
        {'head-square':.268,'nose-hump-incr':.332,'nose-point-width-incr':.23,'chin-height-decr':.092}),
    'pikeman':('diamond',.285,.11,-.126,.326,.303,-.208,.431,.121,-.134,-.121,
        {'head-rectangular':.241,'nose-point-down':.246,'nose-hump-incr':.234,'chin-cleft-incr':.243}),
    'pikeandshot':('invertedtriangular',.354,-.143,-.128,.258,.132,-.144,.488,-.056,.183,.131,
        {'chin-height-incr':.192,'nose-greek-incr':.224,'eyebrows-angle-up':.124}),
    'skirmisher':('diamond',.379,.079,-.067,.104,.234,-.163,.558,-.127,.104,-.072,
        {'eyebrows-angle-down':.25,'nose-curve-convex':.129,'chin-prominent-incr':.116}),
    'persian_immortal':('square',.392,.251,.149,.216,.238,.118,.461,.054,.113,-.144,
        {'head-oval':.13,'nose-hump-incr':.364,'nose-point-down':.263,'eyebrows-angle-down':.196}),
    'janissary':('rectangular',.377,.229,.138,.239,.242,-.046,.495,-.069,.152,-.093,
        {'head-diamond':.113,'nose-hump-incr':.242,'nose-point-width-incr':.169,'chin-height-incr':.136}),
    'warriormonk':('oval',.354,-.041,-.072,-.118,.236,-.137,.271,.127,-.061,.041,
        {'eye-eyefold-down':.187,'eye-corner2-up':.117,'head-fat-decr':.106,'chin-height-decr':.07}),
    'musket':('square',.34,.189,.036,.218,.151,.136,.468,-.116,.117,.103,
        {'nose-hump-incr':.17,'nose-point-down':.158,'eyebrows-angle-up':.131,'chin-cleft-incr':.174}),
    'archer':('oval',.26,-.064,-.134,.069,.195,-.054,.531,.107,.061,-.038,
        {'head-invertedtriangular':.216,'nose-point-up':.182,'eyebrows-angle-down':.183}),
    'crossbow':('rectangular',.329,.23,.119,.131,.114,-.064,.414,.084,-.114,-.116,
        {'chin-cleft-incr':.254,'head-round':.144,'nose-point-width-incr':.17}),
    'apostle':('rectangular',.274,.177,.115,.278,.286,-.114,.411,.082,.064,-.039,
        {'nose-hump-incr':.234,'nose-point-down':.139,'chin-prominent-incr':.183,'eyebrows-angle-up':.117}),
    'inquisitor':('invertedtriangular',.298,-.147,-.202,.291,.32,-.282,.578,-.146,-.207,-.181,
        {'chin-height-incr':.208,'nose-point-down':.255,'eyebrows-angle-down':.263}),
    'guru':('round',.37,.145,.207,.237,.12,.273,.398,-.122,.32,.244,
        {'nose-flaring-incr':.14,'nose-base-down':.141,'eyebrows-angle-up':.168}),
    'great_person':('diamond',.214,.087,.104,.189,.243,-.185,.438,.109,.097,.091,
        {'head-oval':.187,'nose-curve-convex':.273,'nose-point-down':.128,'chin-height-incr':.154}),
    'surgeon':('oval',.226,.112,-.074,.146,.193,.104,.482,-.026,.131,.093,
        {'head-square':.158,'nose-point-up':.081,'nose-width1-decr':.118}),
    'visitor_general':('square',.432,.303,.014,.234,.178,-.096,.537,-.153,.224,-.165,
        {'chin-prominent-incr':.249,'nose-greek-incr':.416,'eyebrows-angle-down':.165}),
    'visitor_writer':('rectangular',.346,-.14,-.194,.088,.251,-.211,.246,.166,-.18,.093,
        {'head-oval':.132,'chin-height-incr':.183,'eye-corner2-up':.127,'eye-eyefold-down':.136}),
    'visitor_musician':('oval',.278,-.104,-.121,.167,.17,.112,.408,.119,.208,.189,
        {'head-diamond':.12,'nose-curve-convex':.129,'mouth-cupidsbow-incr':.169}),
    'visitor_engineer':('square',.306,.162,.116,.133,.14,.071,.493,-.12,.159,.044,
        {'head-rectangular':.164,'nose-width2-incr':.136,'chin-cleft-incr':.134}),
    'visitor_merchant':('round',.397,.296,.173,.239,.089,.297,.486,-.108,.189,.182,
        {'head-fat-incr':.194,'nose-point-width-incr':.27,'chin-height-decr':.17}),
    'visitor_scientist':('rectangular',.299,.166,-.16,.228,.226,-.143,.442,.114,-.049,.069,
        {'nose-greek-incr':.46,'nose-point-down':.069,'eyebrows-angle-up':.164,'chin-height-incr':.14}),
    'visitor_scientist_renaissance':('round',.295,.185,-.073,.179,.164,.132,.415,.077,.127,.049,
        {'head-square':.109,'nose-hump-incr':.271,'mouth-upperlip-volume-decr':.112}),
}


# Each five-tuple registers eye centres, eye level, base of nose and lip seam
# in the original packed 1536-by-1024 turnaround. Use the actual varying
# margins of the drawing rather than centring all portraits at one height.
REGISTRY=[
    (263,294,101,121,134),(272,303,129,147,159),(273,303,108,127,140),
    (256,287,135,155,167),(250,279,134,155,167),(262,294,94,115,132),
    (257,288,168,189,202),(264,291,206,227,241),(269,300,134,156,171),(267,300,136,157,171),
    (275,305,115,135,148),(264,295,128,149,163),(261,294,84,105,119),
    (266,298,92,113,126),(262,295,89,109,121),(260,293,98,118,131),
    (266,296,86,106,121),(267,296,81,101,114),(264,293,97,118,134),
    (284,316,118,138,157),(255,286,97,117,130),(272,306,95,115,129),
    (269,301,126,146,158),(267,298,102,123,136),(270,302,94,114,126),
    (271,300,113,135,147),(268,299,108,128,141),(276,308,96,117,129),
    (265,296,92,112,125),(264,296,94,115,129),
]
# Skin, brow, iris and hair swatches. Brow control points specify the inner
# and arch heights, peak width and descent of the outer third.
PIGMENT=[
    ('bc8669','392620','6d5239','493229',9,15,4.8,5),
    ('a86d49','533725','6c482d','655044',11,14,3.7,4),
    ('c08755','2b1b14','46261a','241814',10,14,3.4,1),
    ('a46a44','291d14','613a23','3a2519',8,13,5.5,2),
    ('b87c51','392213','5c4225','392117',12,16,4.5,5),
    ('b68460','614732','6d7358','705a42',11,15,4.9,5),
    ('b58663','68533e','61563c','837367',12,16,4.1,6),
    ('be8158','291b15','6d4928','312019',12,17,3.9,3),
    ('a97249','392219','57604c','41281c',8,15,5.1,4),
    ('ac744d','30211a','573320','30211b',9,15,5.3,3),
    ('b97a4d','261912','462515','291913',9,15,4.1,1),
    ('bd8259','38251c','5c3d25','352118',10,14,4.9,5),
    ('bd865b','2b1d16','502c16','41241a',11,17,3.5,2),
    ('bd835e','392318','574626','3f261b',11,16,4.9,4),
    ('c2916b','412819','626e4d','472c20',9,16,4.2,4),
    ('b78361','463225','6c5136','523522',11,15,4.5,5),
    ('ba8763','432b20','67583b','4d3326',13,17,4.4,4),
    ('c59673','ae9c87','786247','e6d6bc',14,21,4.9,7),
    ('a96f4d','39241c','5b4934','3f2a22',8,16,4.2,2),
    ('9c613f','ad947f','563522','ecdfcc',13,18,5.3,5),
    ('ae7c56','97806a','694526','dbccb6',14,19,4.8,4),
    ('bb855c','40281b','60442c','472c20',12,15,4.3,3),
    ('ad744f','3d271b','63432b','462d20',9,15,4.7,3),
    ('cf986d','392618','4b2a1b','36251e',13,16,2.8,1),
    ('deaa83','623920','78613d','864523',15,19,2.25,5),
    ('bf8559','472d1c','69502c','553421',14,18,3.5,4),
    ('aa704b','432a1c','58361e','49301f',11,14,4.2,3),
    ('ba7c53','39251a','65472b','412b1c',10,15,4.6,4),
    ('a57550','39241a','645034','422b20',14,17,4.3,4),
    ('c4936d','755438','696144','805639',12,17,3.45,6),
]
# Gaze in millimetres, brow imbalance, visible lid aperture, corner lift,
# cheek plane adjustment, masseter relief and iris height. Lift values are
# intentionally signed, with a small smile reserved for selected portraits.
MOODS=[
    (-.71,-.82,9.31,-.61,-.73,2.4,-1.67),
    (1.03,1.1,9.55,-.41,-1.39,1.72,-1.72),
    (.19,-.41,9.17,-.66,.32,1.94,-1.62),
    (-1.18,.68,9.13,-1.3,-.24,2.64,-1.32),
    (-.29,1.08,10.54,.83,-.59,.94,-1.83),
    (.82,-.88,9.1,-.83,1.66,1.39,-1.73),
    (.48,1.84,9.5,-.93,-2.24,1.07,-1.75),
    (-.95,1.65,10.04,1.94,-.55,.62,-1.52),
    (1.61,-.84,8.91,-.17,-1.14,1.36,-1.94),
    (-.32,.89,9.63,-.78,1.41,1.94,-1.69),
    (-.63,-.55,9.18,-1.09,-1.06,1.83,-1.71),
    (.86,-.89,9.66,-.69,-.83,2.16,-1.65),
    (.05,.25,9.31,.16,-.56,.76,-1.93),
    (.65,1.53,10.05,1.62,.89,1.16,-1.64),
    (-1.32,-1.37,9.32,.54,.12,.82,-1.79),
    (1.14,.52,10.06,-.78,-.24,1.34,-1.87),
    (-.18,.83,9.52,1.28,-.31,.84,-1.98),
    (.46,1.51,9.19,.37,-1.3,1.32,-1.73),
    (-.98,-1.08,8.74,-1.47,-1.77,.61,-1.54),
    (.34,.55,8.91,2.16,1.83,1.4,-1.89),
    (-.49,1.14,9.18,1.29,-.21,.85,-1.75),
    (1.08,1.28,10.2,.99,.88,1.36,-1.8),
    (-.63,-.8,9.27,-.74,-.34,2.45,-1.58),
    (-.82,.45,9.62,1.34,-.61,.36,-1.98),
    (.55,.38,11.19,3.81,1.97,.03,-1.56),
    (1.27,1.73,10.17,2.72,.41,.55,-1.49),
    (.36,-.74,9.61,.68,.63,1.37,-1.77),
    (-.98,1.22,9.15,2.5,2.64,1.6,-1.98),
    (.63,1.16,10.38,.57,-.88,1.05,-1.21),
    (.31,-.52,9.87,1.45,1.31,.84,-1.9),
]
EXPRESSION=dict(zip(BATCH,MOODS,strict=True))
HAIR={uid:p[3] for uid,p in zip(BATCH,PIGMENT,strict=True)}


def looks(Look):
    studies={}
    for uid,values,panel in zip(BATCH,PIGMENT,REGISTRY,strict=True):
        skin,brow,iris,hair,inner,arch,w,drop=values
        offset=PORTRAITS[uid][8]*6
        shape=((10+offset,inner,.69),(17+offset,inner+.8,w*.84),
               (29+offset,.52*inner+.48*arch,w),(39+offset,arch,w*.87),
               (49+offset,arch-.29*drop,w*.55),(57+offset,arch-drop,.37))
        studies[uid]=Look(skin,brow,iris,hair,panel,shape,(1.46-offset*.19,EXPRESSION[uid][6]))
    return studies


def brow_lift(uid,x,hand):
    return EXPRESSION[uid][1]*hand*(.32+.68*np.exp(-.5*((x-36)/16)**2))



# Beard coverage, width below the lip as a fraction of the jaw, cheek height,
# grey fraction, beard fall below the chin in mm, moustache length, width, tip.
WHISKERS={
    'manatarms':(.88,1.,.88,.23,9,31,4.9,-6),
    'praetorian_guard':(.76,.82,.67,.48,6,32,4.4,-4),
    'wuju_guard':(.54,.36,.01,.04,0,35,3.7,2),
    'warrior':(.61,.94,.84,.07,2,31,4.,-6),
    'spearman':(.91,.88,.62,.03,15,31,5.4,-4),
    'swordsman':(.96,1.,.96,.59,15,33,5.9,-7),
    'pikeman':(.64,.93,.66,.64,0,31,4.6,-4),
    'pikeandshot':(.87,.38,.12,.09,13,38,5.1,5),
    'skirmisher':(.81,.78,.7,.11,7,28,4.2,-3),
    'persian_immortal':(.99,1.,.91,.11,20,32,6.3,-4),
    'qin_crossbow':(.905,.475,.32,.13,29,35,4.8,-6),
    'janissary':(.245,.73,.26,.01,0,42,8.3,4),
    'musket':(.987,.89,.76,.15,21,39,6.4,7),
    'archer':(.99,.98,.95,.07,26,32,6.2,-4),
    'crossbow':(.954,.95,.81,.18,19,34,5.3,-6),
    'missionary':(.99,.97,.91,.19,33,34,6.5,-8),
    'apostle':(1.,1.,.95,.42,116,38,7.7,-9),
    'inquisitor':(.72,.62,.53,.11,11,27,3.7,-4),
    'guru':(1.,1.,.94,.38,161,39,8.3,-11),
    'great_person':(.99,1.,.91,.38,97,36,7.4,-7),
    'surgeon':(.71,.79,.58,.12,6,31,4.4,-5),
    'visitor_general':(.85,.88,.76,.39,8,33,4.7,-3),
    'visitor_writer':(.94,.34,.11,.21,67,36,3.1,-5),
    'visitor_musician':(.72,.66,.41,.03,8,39,5.7,6),
    'visitor_engineer':(.94,.92,.84,.24,13,32,5.3,-6),
    'visitor_merchant':(.98,.99,.91,.09,22,36,6.1,-3),
    'visitor_scientist':(.9,.91,.75,.34,13,33,5.1,-4),
    'visitor_scientist_renaissance':(.78,.83,.72,.22,8,31,4.1,-2),
}


def express(s,xyz):
    """Sculpt the MPFB surface around the fitted lids and mouth corners."""
    from head import bell,fade
    mesh=s.body.data
    layer=mesh.attributes.get('PortraitRest')
    src=np.ascontiguousarray(xyz,dtype=np.float32)
    if layer:
        layer.data.foreach_get('vector',src.ravel())
    else:
        layer=mesh.attributes.new(name='PortraitRest',type='FLOAT_VECTOR',domain='POINT')
        layer.data.foreach_set('vector',src.ravel())
    local=(src-s.origin)/s.axes
    focus,brow,gap,smile,full,clench,iris=EXPRESSION[s.uid]
    high=s.bone('lid.T.L.002')[2]
    low=s.bone('lid.B.L.002')[2]
    mid=.5*(high+low)
    pinch=np.clip(.548*(high-low-gap),-.42,1.79)
    def narrow(v):
        x,y,z=np.asarray(v).T
        d=z-mid
        mask=fade(abs(abs(x)-s.ex),16,5)*fade(y,2,9)*fade(abs(d),16,6)
        return mask*pinch*(-np.tanh(d/3.57)*(1-.05*brow*np.sign(x))-.238)
    lift=narrow(local)
    x,y,z=local.T
    a=abs(x)
    q=z-s.lip
    cheek=bell(a,48,15)*bell(z,-36,17)*fade(y,-20,9)
    lips=fade(y,9,21)*fade(a,39,25)*fade(abs(q),21,8)
    soft=s.uid in WOMEN
    lift+=lips*(smile*bell(a,24,8.3)*bell(q,-1,10)-(.99 if soft else .65)*np.tanh((q+1.4)/3.8))
    y+=lips*bell(q,-3.6,4.56)*fade(a,26,17)*(2.64 if soft else 1.31)
    y+=full*cheek
    x+=np.sign(x)*(.51*full*cheek+clench*bell(a,61,12)*bell(q,-5,21)*fade(y,-58,-22))
    z+=lift+.31*(smile+full)*cheek
    s.xyz=local
    mesh.vertices.foreach_set('co',np.ascontiguousarray(s.origin+local*s.axes,dtype=np.float32).ravel())
    mesh.update()
    reference=s.bone
    def point(name):
        v=reference(name)
        if name.startswith('lid.'):
            v[2]+=narrow(v)
        return v
    s.bone=point


def hairline(uid,crop,x,y,z):
    from head import fade
    if uid=='warriormonk':
        return crop*0
    if uid=='visitor_artist':
        return crop*fade(z,26,57)
    if uid=='visitor_writer':
        return np.maximum(crop,fade(z,45-12*(x/70)**2,51-12*(x/70)**2)*fade(z,-5,25))
    return crop


def paint(s,base,face):
    from head import bell,fade,blend,swatch
    uid=s.uid
    x,y,z=s.xyz.T
    a=abs(x)
    q=z-s.lip
    cheek=bell(a,47,18)*bell(z,-30,15)
    age=np.clip((FORMS[uid][0]-.37)*2.41,0,1)
    if uid=='missionary':
        age=.37
    crease=bell(a,17-.41*(z+51),3)*bell(q,7,14)
    brow=bell(x,0,36)*(bell(z,30-3*np.cos(x*.08),1.1)+.69*bell(z,39,1.47))
    agefold=bell(a,s.ex,15)*bell(z,-16+.17*(a-s.ex),1.53)
    eye=bell(a,55,8)*(bell(z,-9-.19*(a-38),1.23)+bell(z,-4+.1*(a-53),1.23))
    base*=(1-age*face*(.28*crease+.12*brow+.21*agefold+.21*eye))[:,None]
    if uid in ('apostle','great_person','guru','visitor_scientist_renaissance'):
        bag=bell(a,s.ex,14)*bell(z,-11+.012*(a-s.ex)**2,3.)
        crease=bell(a,16-.41*(z+49),2.45)*bell(q,13,13)
        frown=bell(a,5+.11*(z-15),1.6)*bell(z,19,8)
        base*=(1.-face*age*(.22*frown+.21*crease+.127*bag+.114*brow+.11*eye))[:,None]
        base+=(age*face*bell(a,43,17)*bell(z,-21,5))[:,None]*[12,9,7]
    base+=(face*cheek)[:,None]*[7,-2,-2]
    if uid in WOMEN:
        lip=q+.6-2.6*bell(a,23,8)
        tone=swatch('a14336')
        rose=fade(a,27,16)*fade(lip,-9,-5)*fade(lip,10+2.1*bell(a,7,4),5)
        base=blend(base,tone,face*rose*.66)
        base+=face[:,None]*cheek[:,None]*[8,-6,-3]
        base+=(bell(lip,-4.3,1.62)*bell(a,8,6)*face)[:,None]*[21,13,11]
        return base
    if uid=='warriormonk':
        # The shaved crown is continuous skin with a faint cool follicle tint.
        shade=fade(z,53,76)
        shade=np.maximum(shade,fade(y,-51,-139)*fade(z,-76,-30))
        pinna=fade(a,83,102)*bell(y,-84,25)*bell(z,-19,24)
        base+=pinna[:,None]*[14,-4,-4]
        return blend(base,base*[.79,.84,.95],shade*.44)
    amount,width,rise,grey,length,*_=WHISKERS[uid]
    beard=swatch(s.look.beard)
    patch=fade(a,38*width+10,29*width)*fade(q,-9,-20)
    upper=-8+.68*(a-27)+24*(rise-.54)
    cheeks=fade(q,upper+4,upper-6)*fade(a,18,31)*min(1,rise*1.49)
    side=fade(a,56,67)*fade(y,-49,-21)*fade(z,-7,-36)*min(1.,rise*1.53)
    hair=np.maximum.reduce((patch,cheeks,side))*fade(y,-73,-28)*fade(z,-146,-110)*fade(a,88,67)
    hair=np.maximum(hair,bell(q,12-.239*a,4.8)*fade(a,31,24)*face)
    grain=.69*np.sin(x*1.63+.389*z)+.32*np.cos(.78*x-.216*z)
    fleck=grey*np.maximum(0,grain+.21)*(.5+.5*bell(a,48,18))
    strands=beard*(1+.126*grain[:,None])+89*fleck[:,None]
    return blend(base,strands,hair*amount)


def beard(s):
    """Loft a tapered beard from the actual chin, under the lower lip."""
    from head import swatch
    from faces_batch import Relief,ease
    uid=s.uid
    amount,width,rise,grey,length,end,spread,tip=WHISKERS[uid]
    color=swatch(s.look.beard)
    if length:
        p=Relief(s,'Hair.Mandible',color)
        chin=s.bone('chin')
        anchor=np.array([0.,-56.,s.lip+25])
        long=length>=40
        elder=uid in ('guru','apostle','great_person')
        full=uid in ('missionary','archer','crossbow','musket','visitor_merchant')
        tapered=uid in ('qin_crossbow','pikeandshot','visitor_writer','visitor_musician')
        def guide(u,v):
            edge=abs(v-.5)*2
            a=(v-.5)*width*3.11
            start=.51-.86*rise*edge**1.26+.034*cos(5*a)
            if elder or full:
                start-=.124*(1.-edge**3)
            if tapered:
                start+=.36*edge**2
            pitch=start+(.981-.12*edge-start)*u
            ray=np.array([sin(a)*cos(pitch),cos(a)*cos(pitch),-sin(pitch)])
            q=s.tree.ray_cast(anchor+ray*119,-ray,133)[0]
            if q is None:
                q=s.tree.find_nearest(anchor+ray*88)[0]
            point=np.array(q)
            point[2]=max(point[2],chin[2]-5+12*edge**1.73)
            return point,ray
        def cut(u,v):
            edge=abs(v-.5)*2
            a=(v-.5)*3.11
            shoulder=.39 if uid!='visitor_writer' else .315
            fall=max(0.,(u-shoulder)/(1-shoulder))
            t=.619*min(u/shoulder,1) if long else u
            point,ray=guide(t,v)
            ridge=.66*cos(19*a+5.3*u)+.34*cos(29*a-8*u)
            strength=sin(pi*u)**.74*sin(pi*v)**.41
            loft=5.2+length*.31 if not long else 15.
            if elder:
                loft=21.+2.3*cos(11*a+u*6)
            point+=ray*(strength*(loft+1.73*ridge)-5.1*edge**5-1.29*(1.-strength))
            if long:
                # The locks begin on the face. Comb them forwards over the
                # collar before tapering, without a pinched join at the chin.
                turn=3.6*sin(5*u+1.45*a)+1.9*sin(9*a+5*u)
                curl=5.3*sin(9.8*a+4.1*u)
                taper=.71 if tapered else {'guru':.095,'apostle':.155,'great_person':.19}[uid]
                point[0]=point[0]*(1.-taper*fall**1.42)+turn*fall
                target=57+length*.18+7*cos(1.61*a)
                point[1]+=fall*(target-point[1])+curl*fall-19*edge**4*fall
                scallop=6*ridge+3.2*cos(a*10+u*6)
                drop=chin[2]-length*(1.-(.38 if tapered else .92)*edge**2.25)+scallop
                if elder:
                    # Comb the side locks back around the throat. Leave the
                    # overlapping centre full all the way to the lower curls.
                    wave=sin(13*a+2.2*sin((18 if uid=='apostle' else 11)*u+2*a))
                    point[0]+=sin(a)*(9.5*sin(pi*fall)-7*edge**6*fall)
                    point[1]+=fall*(6.2*wave+6.-57*edge**3)
                    drop=chin[2]-length*(1.-.66*edge**3.6)+scallop+5*wave
                    ridge=.57*ridge+.43*wave
                point[2]+=fall*(drop-point[2])
            else:
                point[2]-=strength*length*(1.-.72*edge)*u*1.57
                if tapered:
                    point[0]*=1-.29*u
            salt=grey*max(0,.51+.36*ridge+.27*sin(11*a-6*u))
            tone=.95+.162*ridge+.117*sin(6*a+4*u)+.74*edge**3
            if long:
                tone*=.74+.11*sin(a*10+u*5.7)+.08*cos(a*24+ridge)
                salt*=.42
            if elder:
                tone=.903+.149*ridge+.071*sin(a*17-u*4)-.22*edge**6
            if full:
                tone-=.54*edge**3
            return point,tone+salt*np.array([.41,.53,.61])
        p.grid(16 if long else 7,34 if long else 26,cut)
        p.relax(1)
        p.finish(.85)
    q=s.lip
    knots=[(1,q+13,.62),(5,q+12,spread*.61),(12,q+11,spread),
           (18,q+9,spread*.96),(24,q+7,spread*.8),(end-2,q+3+tip*.43,spread*.58),
           (end,q+tip,.42)]
    if uid in ('janissary','visitor_musician','musket'):
        # The heavy sweep sits below the corners before turning out and up.
        knots=[(1,q+13,.94),(6,q+12,.74*spread),(14,q+10,spread),
               (21,q+7,spread),(27,q+3,.84*spread),(32,q+1,.64*spread),
               (end-3,q+1+tip*.38,.37*spread),(end,q+tip,.49)]
    s.ribbons('Face.Moustache',[knots],color*1.095)


# Close-fitting hair under the collar, hood or headgear. The ear remains
# exposed and the forehead is bare from 35 mm above the eye line.
SIDE={
    'manatarms':(47,3,1),'praetorian_guard':(76,7,4),'wuju_guard':(59,4,1),
    'warrior':(57,3,1),'spearman':(117,14,6),'swordsman':(103,12,5),
    'pikeman':(75,7,4),'pikeandshot':(95,12,7),'skirmisher':(57,4,2),
    'persian_immortal':(119,24,11),'qin_crossbow':(62,5,2),'janissary':(69,4,2),
    'musket':(117,18,9),'archer':(61,3,1),'crossbow':(87,10,5),
    'inquisitor':(76,5,2),'guru':(126,14,7),'great_person':(119,12,7),
    'visitor_general':(66,6,2),'visitor_musician':(117,23,9),
    'visitor_engineer':(65,5,2),'visitor_merchant':(79,10,5),
    'visitor_scientist_renaissance':(106,20,10),
}


def nape(s):
    from head import swatch
    from faces_batch import Relief,ease
    uid=s.uid
    length,pad,body=SIDE[uid]
    crest=Relief(s,'Hair.Nape',swatch(HAIR[uid]))
    def surface(t,v):
        a=.856+(tau-1.712)*v
        angle=min(a,tau-a)
        lower=np.interp(angle,[0,1,1.2,1.52,2.29,pi],[30,12,-42,-.49*length,-.94*length,-length])
        z=36+(lower-36)*t+sin(a*8)*body*t
        wave=sin(9*a+.083*z)+.51*cos(15*a-.052*z)
        ray=np.array([sin(a),cos(a),0])
        center=np.array([0.,-78.,z])
        contact=s.tree.ray_cast(center+ray*175,-ray,169)[0]
        q=np.array(contact) if contact is not None else center+ray*79.
        if body>=5:
            outline=center+np.array([84*sin(a),101*cos(a),0.])
            share=ease(z,51,-.21*length)*ease(angle,.74,1.38)
            q=q*(1.-share)+outline*share
        ear=np.exp(-.5*((angle-1.53)/.19)**2)*np.exp(-.5*((z+15)/23)**2)
        extra=(pad+.69*body*wave)*ease(t,0,.26)*ease(angle,.89,1.32)
        extra-=11*ease(t,.31,0)+13*ear*(1. if pad<12 else .46)+7*ease(angle,1.11,.856)
        extra-=ease(t,.84,1)*(pad*.62+3)
        return q+ray*extra,.88+.138*wave+.11*sin(24*a+.16*z)
    crest.grid(9 if body>=5 else 6,34 if body>=5 else 26,surface)
    crest.relax(2)
    crest.finish(.82)


def complete(s):
    if s.uid in SIDE:
        nape(s)
    elif s.uid!='warriormonk':
        crown(s)
    if s.uid in ('surgeon','missionary','apostle','visitor_artist','visitor_musician',
                 'visitor_scientist','visitor_scientist_renaissance'):
        temple_waves(s)
    if s.uid in WHISKERS:
        beard(s)


# Added height, volume, wave amplitude and nape length in millimetres.
CUTS={
    'missionary':(16,22,8.5,167),
    'apostle':(18,25,9.5,162),
    'surgeon':(22,19,9.4,103),
    'visitor_writer':(8,5,1.4,61),
    'visitor_artist':(17,19,6.1,121),
    'visitor_scientist':(23,28,13.4,126),
}


def crown(s):
    """Drape the side lengths from the skull, with a visible centre part."""
    from head import swatch
    from faces_batch import Relief,ease
    uid=s.uid
    peak,volume,wave,nape=CUTS[uid]
    writer=uid=='visitor_writer'
    woman=uid=='visitor_artist'
    silver=uid=='visitor_scientist'
    color=swatch(HAIR[uid])
    guide=Relief(s,'Hair.Crown',color)
    scalp=s.xyz[(s.xyz[:,2]>33)&(s.xyz[:,2]<59)]
    rx=.5*np.ptp(scalp[:,0])
    ry=.5*np.ptp(scalp[:,1])
    cy=.5*(scalp[:,1].min()+scalp[:,1].max())
    top=float(s.xyz[:,2].max()+peak)
    pivot=np.array([0.,cy,16.])
    m=13 if writer else 17
    n=36 if writer else 44
    def find(u,a):
        side=abs(a)
        back=ease(side,1.14,2.22)
        edge=float(np.interp(side,[0,.58,.79,1.03,1.21,1.83,pi],
                 [58,52,33,-9,-nape*.58,-nape*.88,-nape]))
        if uid=='surgeon':
            edge-=19*np.exp(-.5*((a+.28)/.28)**2)
        if writer:
            edge-=10*np.exp(-.5*(a/.54)**2)
        if woman:
            edge+=8*np.exp(-.5*(a/.33)**2)
        edge+=.57*wave*sin(9*a)
        z=top-(top-edge)*u**1.79
        profile=np.sqrt(max(.000001,1.-max(0,(z-16)/(top-16))**2.14))
        twist=.082*z+2.45*a+.63*sin(5*a)
        if uid=='visitor_scientist':
            twist+=.051*z+.8*sin(12*a)
        groove=sin(17*a+1.11*sin(twist)+.014*z)
        wavelet=.67*cos(twist)+.43*groove
        parting=np.exp(-.5*((a+.03)/.073)**2)*ease(z,108,44)
        folded=volume+wave*wavelet
        tip=ease(u,.906,1.)
        drop=ease(z,-39,-113)
        r=rx+folded-8*tip
        d=ry+folded-11*tip
        low=np.array([r*profile*sin(a),cy+d*profile*cos(a),z])
        low[1]-=drop*(15+26*back)
        low[2]+=19*drop*(1-back)
        pos=low.copy()
        if z>6 or writer:
            direction=low-pivot
            direction/=max(1.e-6,np.linalg.norm(direction))
            hit=s.tree.ray_cast(pivot+direction*190,-direction,190)[0]
            if hit is not None:
                extra=peak+wave*wavelet*ease(z,top,70)
                extra-=3.3*parting+tip*peak
                q=np.asarray(hit)+direction*extra
                pos=low+(q-low)*(1 if writer else ease(z,6,46))
        light=.96+.163*groove+.099*cos(33*a+.026*z+sin(twist))+.11*cos(twist)
        light-=(.26*parting+.25*tip)
        if silver:
            light*=1+.44*ease(side,.83,1.4)*ease(z,66,-6)*max(0,groove)
        if writer:
            light+=.11*sin(31*a+.014*z)
        return pos,light
    guide.grid(m,n,lambda t,v:find(.012+.988*t,(v-.5)*tau),True)
    guide.faces.append(list(range(n))[::-1])
    if not writer:
        for hand in (-1,1):
            for j in range(3):
                def wavecrest(t,v):
                    step=.173+.802*t
                    a=.26+.64*j+.94*t+.17*sin(t*6.71+j)+(v-.5)*.62
                    pos,luma=find(step,hand*a)
                    ridge=sin(pi*t)*sin(pi*v)
                    amount=12.1*ridge-2.31*(1-ridge)
                    normal=np.array([sin(hand*a),cos(a),.52*(1.-t)])
                    return pos+amount*normal,luma*(.76+.41*ridge+.13*sin(tau*v+.72*t))
                guide.grid(9,4,wavecrest,False,hand<0)
    guide.relax(1 if writer else 2)
    guide.finish(.84)
    if writer:
        topknot(s,top,cy,color)
    if woman:
        plaits(s,cy,color)


def topknot(s,top,cy,tone):
    """Swept chignon, a horizontal wood pin and two folded silk tails."""
    from faces_batch import Relief
    knot=Relief(s,'Hair.Chignon',tone)
    def coil(t,v):
        a=tau*v+2.88*t
        r=sin(pi*(.011+t*.976))**.57*(1+.049*sin(8*a+6*t))
        return [41*r*sin(a),cy-9+40*r*cos(a),top+49-61*t],.99+.23*sin(12*a-4*t)
    knot.grid(8,20,coil,True)
    knot.faces.extend((list(range(20))[::-1],list(range(160,180))))
    def tie(t,v):
        a=tau*v
        return [34*sin(a),cy-9+34*cos(a),top+11-14*t],np.array([.45,.56,.78])*(.81+.21*cos(2*tau*t))
    knot.grid(3,18,tie,True)
    def pin(t,v):
        a=tau*v
        return [154*t-77,cy-9+3.1*cos(a),top+17+3.1*sin(a)+5.2*(t-.5)],np.array([1.84,1.62,1.17])
    knot.grid(2,6,pin,True)
    knot.finish(.73)
    from head import swatch
    tails=Relief(s,'Hair.Ink silk',swatch('384668'))
    for h in (-1,1):
        def silk(t,v):
            line=98+34*h
            a=sin(t*3.6+.12)
            width=(v-.5)*(16-8*t)
            x=h*(11+56*a+34*t+width)+24*t
            y=cy-25-136*sin(t*1.68)-8*cos(t*11+h)+width*(1.3*a-.9)
            return [x,y,top+18-t*(226+line)+v*6],.88+.23*sin(pi*v)*sin(t*13.2)
        tails.grid(14,2,silk,False,h<0)
    tails.finish(.66)


def plaits(s,cy,color):
    """Tapering plaited ribbons tucked behind the artist's ears."""
    from faces_batch import Relief
    p=Relief(s,'Hair.Braided rolls',color)
    for h in (-1,1):
        def strand(t,v):
            a=tau*v+12*t
            w=sin(pi*(.038+.927*t))**.47
            f=1.49+.72*t+.16*sin(t*5)
            r=w*(20+2.4*cos(3*a+.3*t))
            x=h*((91-22*t+8*sin(4.8*t))*sin(f)+r*sin(a))
            y=cy+107*cos(f)+r*cos(a)
            return [x,y,67-201*t],.87+.25*cos(3*a-1.4*t)
        p.grid(17,9,strand,True,h<0)
    p.finish(.79)


def temple_waves(s):
    """Broad tapered relief over the temple and forehead parting."""
    from head import swatch
    from faces_batch import Relief
    from mathutils.bvhtree import BVHTree
    import bpy
    uid=s.uid
    previous=bpy.data.objects.get('Hair.Crown') or bpy.data.objects['Hair.Nape']
    mesh=previous.data
    pts=(np.array([v.co[:] for v in mesh.vertices])-s.origin)/s.axes
    mass=BVHTree.FromPolygons(pts.tolist(),[p.vertices[:] for p in mesh.polygons])
    p=Relief(s,'Hair.Temple waves',swatch(HAIR[uid]))
    def draw(curve,h,width,rise):
        path=np.array(curve,dtype=float)
        def along(u):
            pos=np.clip(u,0,.99999)*(len(path)-1)
            i=int(pos)
            t=pos-i
            a,b,c,d=path[np.clip([i-1,i,i+1,i+2],0,len(path)-1)]
            return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
        def sample(t,v):
            dx,dz=along(t+.011)-along(t-.011)
            cross=np.array([-dz,dx])/max(.001,np.hypot(dx,dz))
            lift=sin(t*pi)**.63
            k=v*2-1
            x,z=along(t)+cross*(k*width*(.27+.73*lift))
            x*=h
            query=(x,164,z)
            hits=[b.ray_cast(query,(0,-1,0),274)[0] for b in (mass,s.tree)]
            y=max([q[1] for q in hits if q is not None] or [mass.find_nearest((x,-20,z))[0][1]])
            lead=rise*lift*(1-k*k)-3.5*k*k-4.2*(1-lift)
            tone=(1.01+.171*sin(7*v+.35*t)+.117*cos(12*v))*(1-.27*k*k)
            return [x,y+lead,z],tone
        p.grid(2*len(curve),4,sample,False,h<0)
    hat=uid in SIDE
    for h in (-1,1):
        if not hat:
            if uid=='visitor_artist':
                draw([(5,70),(26,90),(51,79),(59,54),(75,37),(68,16)],h,14,12)
                draw([(40,99),(72,76),(75,51),(86,33),(80,12),(87,-13),(70,-31)],h,11,10)
            elif uid=='missionary':
                draw([(2,67),(25,87),(48,77),(61,50),(81,31),(76,-9),(86,-39)],h,13,11)
            elif uid=='apostle':
                draw([(2,71),(24,93),(48,89),(57,67),(72,55),(78,28),(71,9)],h,15,12)
                draw([(64,63),(78,35),(89,24),(86,-8),(72,-26),(82,-48)],h,11,10)
            else:
                draw([(2,72),(23,92),(47,78),(40,55),(67,44),(71,22)],h,13,14)
                draw([(39,112),(71,83),(77,60),(88,40),(75,14)],h,10,12)
        first=11 if hat else 21
        draw([(73,first),(78,-8),(91,-28),(80,-47),(87,-67),(75,-83)],h,
             12 if uid!='visitor_artist' else 8,11)
    if uid=='surgeon':
        draw([(-43,75),(-16,92),(15,69),(7,48),(-15,42),(-29,32)],1,13,14)
    if uid=='visitor_scientist':
        draw([(4,87),(24,74),(12,51),(-4,55),(-6,72),(6,78)],1,9,12)
        for h in (-1,1):
            draw([(56,79),(77,62),(64,47),(77,27),(94,24),(94,4),(81,-2)],h,10,13)
    p.relax(1)
    p.finish(.78)
