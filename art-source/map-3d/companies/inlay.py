"""Read small dye and embroidery patterns directly from the team's idle sheets."""
from pathlib import Path
from atelier import *

# File stem, top left of the first painted figure, two registration rows
# and a middle row following the curve of the painted surface. Source
# pixels use the same origin as scripts/company-paintings.mjs.
PANELS={
    # Great people use the first pose of the class portrait sheet.
    'parade':('great-people/general.webp',(77,20),[(59,57,84,59),(56,70,92,71),(56,87,90,90)]),
    'artist':('great-people/artist.webp',(63,17),[(54,99,81,82),(41,148,80,136),(30,198,77,197)]),
    'writer':('great-people/writer.webp',(83,15),[(34,111,53,95),(27,139,47,135),(9,170,37,175)]),
    'saffron':('great-people/merchant.webp',(75,19),[(27,42,45,39),(33,48,47,47),(35,56,51,54)]),
    'ochre':('great-people/engineer.webp',(81,17),[(21,43,38,36),(23,51,42,47),(27,69,43,62)]),
    'grove':('great-people/musician.webp',(73,16),[(27,47,46,41),(24,53,44,47),(21,63,42,54)]),
    'aqua':('great-people/scientist.webp',(72,19),[(31,42,44,35),(34,48,46,42),(39,56,49,52)]),
    'merchant':('great-people/merchant.webp',(75,19),[(35,132,59,131),(30,150,58,152),(22,174,57,179)]),
    'scientist':('great-people/scientist.webp',(72,19),[(37,121,53,119),(33,149,57,151),(25,183,65,183)]),
    'engineer':('great-people/engineer.webp',(81,17),[(19,121,45,115),(15,136,46,133),(11,144,52,154)]),
    'musician':('great-people/musician.webp',(73,16),[(47,101,69,100),(46,111,71,112),(42,124,69,125)]),
    'mantle':('great-people/scientist-renaissance.webp',(81,26),[(35,94,56,94),(31,121,54,124),(16,146,51,153)]),
    'linen':('./slinger-painted-v3.png',(137,6),[(31,47,61,50),(25,63,61,64),(27,79,64,81)]),
    'chiton':('./slinger-painted-v3.png',(137,6),[(41,96,65,97),(38,117,69,118),(27,136,69,135)]),
    'forest':('./archer-painted-v3.png',(178,6),[(56,96,85,94),(53,107,92,105),(49,118,91,117)]),
    'saffron_fold':('art-source/unit-poses-20261019/warriormonk-raw.png',(62,24),
                    [(23,123,43,122),(24,142,47,137),(24,166,47,162)]),
    'oiled_skin':('zulu_impi-living',(82,12),[(52,62,65,64),(39,72,68,72),(30,86,57,91)]),
    'russet':('janissary-living',(128,10),[(21,128,38,126),(18,161,36,158),(9,189,30,193)]),
    'sternum':('zulu_impi-living',(82,12),[(56,67,92,69),(47,99,89,98),(51,118,83,126)]),
    'buffalo':('zulu_impi-living',(82,12),[(115,79,139,79),(92,135,153,139),(105,184,141,188)]),
    'spots':('zulu_impi-living',(82,12),[(57,124,80,133),(54,147,82,155),(47,167,87,171)]),
    'qin':('qin_crossbow-living',(254,7),[(50,58,88,57),(46,68,89,68),(48,83,84,85)]),
    'qin_flap':('qin_crossbow-living',(254,7),[(42,126,56,128),(38,139,54,141),(34,151,50,154)]),
    'guard':('wuju_guard-living-v2',(98,21),[(40,58,76,55),(37,80,81,78),(36,104,79,104)]),
    'guard_hem':('wuju_guard-living-v2',(98,21),[(35,125,54,126),(32,147,52,149),(26,166,48,176)]),
    'han':('han_cavalry-living',(141,3),[(98,50,114,49),(98,64,118,63),(96,76,115,75)]),
    'black_guard':('xuanjia_knight-living',(69,1),[(77,62,95,62),(77,77,96,74),(74,92,95,91)]),
    'steppe':('keshig-living',(131,1),[(68,48,91,47),(66,59,93,58),(64,71,92,72)]),
    'indigo':('mandekalu_cavalry-living',(120,3),[(78,54,94,58),(81,68,99,66),(81,78,97,78)]),
    'sunbird':('warakaq-living',(105,7),[(44,49,61,59),(44,71,68,79),(42,101,76,100)]),
    'chuspa':('warakaq-living',(105,7),[(20,134,39,135),(26,146,40,146),(25,159,37,156)]),
    'sunbird_hem':('warakaq-living',(105,7),[(44,131,76,132),(45,158,77,155),(41,184,80,185)]),
    'marque_aft':('art-source/unit-poses-20261019/privateer-raw.png',(14,13),
                  [(21,73,62,99),(14,105,69,124),(2,139,76,146)]),
    'marque':('art-source/unit-poses-20261019/privateer-raw.png',(14,13),
              [(94,62,145,60),(93,105,156,101),(81,155,154,147)]),
    'marque_fore':('art-source/unit-poses-20261019/privateer-raw.png',(14,13),
                   [(149,82,174,79),(157,119,197,112),(149,161,223,143)]),
    'owl':('athenian_trireme-living-v4',(31,55),
           [(83,44,177,26),(94,82,183,64),(92,119,170,97)]),
    'sun':('ptolemaic_flagship-living',(41,4),
           [(108,17,224,61),(112,71,230,91),(102,119,219,129)]),
    'immortal':('persian_immortal-living',(95,0),[(52,145,72,145),(44,168,72,167),(37,192,73,191)]),
    'do':('hatamoto_samurai-living',(122,4),
          [(66,87,93,80),(65,101,93,98),(64,123,93,119)]),
    'crest':('hatamoto_samurai-living',(122,4),
             [(8,38,45,27),(8,61,46,52),(10,85,47,74)]),
    'wicker':('art-source/unit-poses-20261019/heavychariot-raw.png',(18,12),
              [(52,123,66,125),(52,139,67,140),(51,150,68,155)]),
    'lapis':('scythed_chariot-living',(40,9),[(158,102,184,106),(155,113,182,116),(152,128,181,133)]),
    'nile':('maryannu_chariot-living',(36,5),[(155,87,182,93),(153,104,181,108),(150,122,179,125)]),
    'lotus':('maurya_war_elephant-living',(32,2),
             [(44,90,92,92),(44,113,92,115),(44,138,92,139)]),
    'eagle':('roman_legion-living',(253,6),
             [(113,49,96,55),(115,96,96,101),(118,149,101,151)]),
}

@functools.lru_cache(maxsize=1)
def pixels(name):
    assets=Path(__file__).resolve().parents[3]/'web/assets'
    path=assets/name if '/' in name else assets/'leader-rework'/(name+'.png')
    if name.startswith('art-source/'):path=assets.parents[1]/name
    img=bpy.data.images.load(str(path),check_existing=False)
    try:
        img.colorspace_settings.name='Non-Color'
        w,h=img.size
        values=array.array('f',[0])*(w*h*4)
        img.pixels.foreach_get(values)
        return w,h,values
    finally:
        bpy.data.images.remove(img)

def pattern(tag):
    name,(ox,oy),rows=PANELS[tag]
    w,h,rgba=pixels(name)
    def sample(u,v):
        i=0 if v<.5 else 1
        t=2*v-i
        a,b,c,d=[p+(q-p)*t for p,q in zip(rows[i],rows[i+1])]
        x=ox+a+(c-a)*u;y=oy+b+(d-b)*u
        left=int(x);upper=int(y);fx=x-left;fy=y-upper
        start=4*(left+(h-1-upper)*w)
        def channel(j):
            n=start+j
            return ((rgba[n]*(1-fx)+rgba[n+4]*fx)*(1-fy)+
                    (rgba[n-4*w]*(1-fx)+rgba[n-4*w+4]*fx)*fy)
        return tuple(channel(j) for j in range(3))
    return sample

def restrict(q):return min(1,max(0,q))

def wash(s,start,tag,bottom,top,tone,strength=.69,mirror=False):
    """Dye the fibres of a folded panel from a swatch of its own sprite.
    Sample in the unposed cloth frame so no painted surface slides with a
    turn of the head or picks up a neighbour's sleeve or equipment.
    """
    sample=pattern(tag)
    for i in range(start,len(s.xyz)):
        x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
        v=restrict((top-y)/(top-bottom))
        q=math.atan2(x,z*1.286)
        u=restrict(.5+q*.331)
        c=sample(1-u if mirror else u,v)
        g=.27*c[0]+.608*c[1]+.122*c[2]
        weight=restrict(1.34*cos(q*.886))*restrict((1-abs(2*v-1))*8)
        level=1+(max(.358,min(1.768,1+(g-tone)*3.783))-1)*weight*strength
        s.colors[i]=tuple(min(65535,round(t*level)) for t in s.colors[i])

def weave(s,tag,patch,ground,thread,cols,rows,reverse=False,flip=False):
    """Build the cloth itself with shared relief and colours in bind space."""
    if s.low:cols=max(12,cols//3);rows=max(10,rows//3)
    swatch=pattern(tag)
    field=rgb(ground);seam=rgb(thread)
    for i in range(rows+1):
        v=i/rows
        for j in range(cols+1):
            u=j/cols
            r,g,b=swatch(1-u if reverse else u,v)
            if tag in ('han','black_guard','steppe','indigo'):
                amount=restrict(.843+.21*r)
                accent=[restrict((x*1.18+.026)**2.2) for x in (r,g,b)]
                level=.818+.987*g
                metal=.57 if tag=='indigo' else .827
            elif tag=='do':
                amount=.407+.516*restrict((r-.13)*2.411)
                level=.894+.543*b
                accent=[min(1,(v*1.173+.047)**2.2) for v in (r,g,b)]
                metal=.374
            elif tag in ('qin','qin_flap','guard','guard_hem'):
                amount=.726+.167*r
                level=.779+.698*r
                accent=[min(1,(v*1.257+.009)**2.22) for v in (r,g,b)]
                metal=.835
            elif tag=='buffalo':
                amount=restrict((r-.319)*2.798)
                level=.693+.571*(r+g+b)
                accent=[a*(.429+.82*r) for a in seam];metal=0
            elif tag.startswith('marque'):
                # Recover the worn pigment. Reject the brass and mast highlights in the original.
                amount=restrict((r-g-.076)*4.897)*restrict((b-g+.078)*15.77)
                level=.386+restrict(1.93*b+.167*cos(86*u+3*v))*1.038
                accent=[a*(.41+1.219*r) for a in seam]
                metal=0
            elif tag=='owl':
                amount=restrict((b-r+.024)*3.716)
                level=.828+.368*(r+g+b)/3
                accent=[min(1,c*(.353+g*1.426+b*.652)) for c in seam]
                metal=.0
            elif tag=='sun':
                # Divide out the old sail's broad shadow before relighting.
                spine=abs(u-.601)
                neck=spine<.076 and .148<v<.814
                wing=.129<u<.981 and .343+.051*u<v<.668-.198*spine+.061*u
                blue=restrict((b-r+.126)*4.7)
                ink=restrict((.662-.126*v-g)*6.8)
                ochre=restrict(4.8*(r-b-.235))
                amount=max(ink,ochre) if neck or wing else 0
                amount*=restrict((.748+.041*u-v)*21) if not neck else 1
                accent=[.8*(c**2.2)+.22*(p*(1-blue)+q*blue)
                        for c,p,q in zip((r,g,b),seam,rgb('244469'))]
                level=.892+.225*(r+g+b)/3
                metal=0
            elif tag=='immortal':
                amount=restrict((g-.232)*3.17)*.741
                level=.748+.231*r
                accent=[x*.752 for x in seam]
                metal=.417
            elif tag=='crest':
                amount=restrict((r-b-.041)*2.21)*restrict((r-.112)*3.71)
                level=.827+.28*r;accent=seam;metal=.311
            elif tag=='lotus':
                amount=restrict((g-.099)*3.578)
                level=.867+.284*r;accent=seam;metal=.274
            elif tag=='eagle':
                amount=restrict((g-.222)*3.22)
                level=.61+.479*r;accent=seam;metal=.573
            else:
                # Separate metalwork and silk dye. Preserve small painted motifs,
                # suppress broad lighting and let the live normals light them.
                brasswork=tag=='parade'
                bright=restrict((g-.167)*2.048)
                thread=restrict(3.91*(g-b-.046)+.61*bright)
                gain=1.168 if brasswork else 1.059
                dye=[min(1,pow(min(1,q*gain+.023),2.2)) for q in (r,g,b)]
                level=.76+.412*bright
                amount=1 if brasswork else .716+.198*bright
                accent=[.833*d+.167*(base*(1-thread)+edge*thread)
                        for d,base,edge in zip(dye,field,seam)]
                metal=.921 if brasswork else .327*thread
            border=max(0,min(1,min(u,1-u,v,1-v)*18))
            amount*=border
            color=[a*level*(1-amount)+b*amount for a,b in zip(field,accent)]
            s.sheet.add(len(s.xyz))
            s.point(patch(u,v,amount),ground)
            s.colors[-1]=tuple(min(65535,round(c*65535)) for c in color)
            s.metal[-1]=round(161 if tag=='parade' else 255*metal*amount)
            if i*j:
                n=len(s.xyz)-1
                face=(n-cols-2,n-1,n,n-cols-1)
                s.faces.append(tuple(reversed(face)) if flip else face)
