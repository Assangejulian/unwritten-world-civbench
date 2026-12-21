"""Relief work for the close register. No image textures or external downloads."""
from atelier import *

def placket(s,x,rows,width,hue):
    """A folded facing follows the button line and turns back into the shirt."""
    def point(px,y,z,q,j):
        depth=rows[j][1]
        return (x+width*math.copysign(abs(cos(q))**.51,cos(q)),y,
                depth-.153+.139*math.copysign(abs(sin(q))**.486,sin(q)))
    s.loft([(y,1,1) for y,d in rows],hue,24,warp=point)
    if not s.low:
        s.contour([(x-width*.763,y,z-.033,.014) for y,z in rows],tint(hue,.714),6)

def facings(s):
    key=s.key
    if key=='ranger':
        rows=[(4.425+i*.395,.823+.128*sin(i*.362)) for i in range(6)]
        placket(s,.051,rows,.132,'90623c')
        # The contrast stitches follow the turned edge of each leather front.
        if not s.low:
            for f in (-1,1):
                placket(s,.349*f,[(4.39,.716),(4.463,.946),(5.61,.975),
                       (6.541,.975),(6.776,.884)],.061,'80532d')
    elif key=='infantry':
        placket(s,0,[(5.126+i*.349,.867+.121*cos((5.126+i*.349-6.816)*1.696))
                     for i in range(7)],.098,'82754a')
    elif key=='visitor_scientist_modern':
        placket(s,.063,[(5.032,.968),(5.155,.981),(5.608,1.011),(6.061,1.041),
                        (6.514,1.071),(6.731,1.066)],.136,'deded7')
    elif key=='fieldmedic':
        placket(s,.071,[(5.356,.817),(5.713,.899),(6.045,.924),(6.377,.949),
                        (6.709,.974),(7.151,.911)],.128,'897d53')
    elif key in ('machinegun','atcrew','modernat','assistant'):
        placket(s,0,[(5.31,.796),(5.516,.892),(6.571,.892),(6.924,.892),
                     (7.114,.838)],.104,'716947')

def borders(s,a,skin):
    previous=s.current
    s.use('chest')
    facings(s)
    s.use(previous)
    if s.key.startswith('visitor_') or s.key in ('pikeandshot','journalist','reporter','qin_crossbow','wuju_guard','slinger','warakaq','archer','skirmisher','envoy','naturalist','ranger','infantry','rifleman','specops','crossbow'):return
    l,o,b,r=s.loft,s.orb,s.box,s.rod
    c,t,hat,coat=a['main'],a['trim'],a['hat'],a['coat']
    s.use('chest')
    # Turned fabric at the neck with a weighted, asymmetric fall.
    cloth=tint(c,1.17) if coat not in ('tunic','mail','cape','poncho') else tint(t,.79)
    for i in range(0 if s.key in ('warriormonk','zulu_impi','slinger','journalist','archaeologist','infantry','musket','naturalist','fieldmedic','surgeon','herbalist','rifleman','roman_legion','rockband','pikeman','praetorian_guard','hatamoto_samurai') else 2):
        def fall(x,y,z,angle,j):
            return x,y+.132*x-.273*max(z,0)+.056*sin(3*angle),z
        w=1.087-i*.157
        l([(7.527+i*.178,w,.783-.088*i),(7.629+i*.178,w+.041,.808-.082*i),
           (7.758+i*.178,w-.099,.704-.068*i)],tint(cloth,.77+i*.113),28,.021,fall)
    if coat in ('lamellar','scale','mail','plate','brig'):
        if a['family']!='ride' and s.key not in ('crossbow','roman_legion','praetorian_guard','manatarms','pikeman','knight','cuirassier','wuju_guard','qin_crossbow','hatamoto_samurai','xuanjia_knight','han_cavalry','persian_immortal'):
            for side in (-1,1):
                s.use('arm'+('R' if side==1 else 'L'))
                for j in range(3):
                    x=side*(1.466+j*.087);y=7.424-j*.246
                    b((x,y,.044),(.878,.331,1.354),tint(c,1.115-j*.114),(0,0,-side*.256),.411)
                    b((x,y-.122,.051),(.894,.043,1.371),brass if j==2 else iron,(0,0,-side*.256))
                s.use('chest')
        if s.key in ('hatamoto_samurai','wuju_guard','qin_crossbow','xuanjia_knight','han_cavalry'):emblem=True
        else:emblem=False
        if emblem:b((0,6.981,.824),(1.142,.093,.089),t)
        if emblem:o((0,6.966,.882),(.249,.244,.075),brass)
        if emblem:o((0,6.971,.94),(.201,.201,.072),ink)
        # A clan device in brass, enamel and silk.
        spokes={'kabuto':6,'galea':8,'tang':5,'knot':4}.get(hat,7)
        for j in range(spokes if emblem else 0):
            angle=tau*j/spokes
            r((0,6.968,1.018),(.212*sin(angle),6.968+.212*cos(angle),1.021),.021,gold,.048,6)
    if s.key!='rockband' and coat in ('jacket','coat','safari','medic','pack','vest','robot'):
        for f in [-1,1]:
            for j in range(2 if coat in ('vest','robot') else 1):
                y=6.645-.768*j
                b((f*.622,y,.741),(.589,.621,.299),tint(c,1.112),(0,f*.29,0))
                b((f*.63,y+.186,.804),(.619,.216,.253),tint(c,.84),(0,f*.29,0))
                o((f*.702,y+.149,.923),(.062,)*3,brass,8)
        # The medic already wears the four carved buttons on the olive shirt.
        if s.key!='fieldmedic':
            for j in range(5):o((0,5.516+.352*j,.892),(.063,.064,.044),t,8)
    # The period belts have their own fitted studs and buckles in parade().
    if s.key in ('pikeman','manatarms','roman_legion','praetorian_guard','hatamoto_samurai'):return
    s.use('pelvis')
    # The tailored sash, tied aprons and tool harness have their own fasteners.
    # The old pocket hardware would hang in front of these slimmer waists.
    hardware=s.key not in ('rockband','surgeon','herbalist','militaryengineer')
    if hardware:
        for j in range(-4,5):
            x=.948*sin(j*.316);z=.756*cos(j*.316)
            o((x,5.012,z+.049),(.046,.042,.039),gold,8)
    if hardware and not s.low:
        for i in [-1,1]:
            for j in range(2):
                b((.774*i,4.911-j*.134,.757),(.281,.067,.068),wood if j else brass,(0,i*.452,0))
        # Short chain at the girdle.
        for i in range(12 if coat in ('lamellar','plate','scale') else 0):
            x=(i/11)*.718+.156
            o((x,4.768-.214*sin(i*pi/11),.87-.19*x*x),(.046,.043,.034),gold,8)
    if hat in ('hood','straw','brim','fur','beret','band','feather','knot'):
        s.use('head')
        if hat=='hood':
            for f in [-1,1]:
                for j in range(4):
                    r((f*(.307+j*.099),9.298-j*.04,.566-j*.038),(f*(.46+j*.049),9.137-j*.052,.492-j*.03),.049,'47271c',.019)
        if hat in ('brim','straw'):
            l([(9.381,.825,.829),(9.491,.795,.811)],hide,24)
        if hat=='beret':
            b((-.414,9.299,.649),(.217,.224,.069),gold,(0,-.56,.784))
    if not s.low:
        s.use('head')
        for side in [-1,1]:
            if hat in ('turban','feather','band','inca','crest','beret'):
                o((side*.681,8.494,.01),(.059,.103,.061),gold,8)
        for side,h in [(-1,'L'),(1,'R')]:
            s.use('shin'+h)
            if a['family'] not in ('ride','elephant') and not s.key.startswith('visitor_') and s.key not in ('slinger','zulu_impi','herbalist','warakaq'):
                for j in range(4):
                    y=.957+j*.182
                    r((side*.537-.183,y,.281),(side*.537+.181,y+.11,.311),.034,leather)
                    o((side*.537+.18,y+.114,.31),(.037,)*3,brass,8)
    s.use('chest')
