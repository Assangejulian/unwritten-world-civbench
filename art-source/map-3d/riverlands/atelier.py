"""Riverlands miniature kit. X is east, Y is uphill on the screen, Z is height."""
from contextlib import contextmanager
from math import cos, dist, pi, sin, tau
from random import Random

from miniature import Kit, tint
from pigments import paint

STONE = 'cfbea4'
MARBLE = 'f7e5c7'
SLATE = '526079'
BEAM = '71432c'
OAK = 'b67c44'
WHEAT = 'ffcb54'
LEAF = '92ab42'
PINE = '386649'
JADE = '438c88'
BRASS = 'edb953'
WINE = 'ad3432'
TILE = 'df7242'
GLASS = '5299ab'
INK = '28303d'
BONE = 'ffedbd'
BRICK = 'ac553f'


class Workshop(Kit):
    def __init__(self):
        super().__init__(1648)
        self.motion = []
        self.lamps = []
        self.finishes = []
        atlas = next(n for n in self.material.node_tree.nodes if n.type=='TEX_IMAGE')
        self.bands = paint(atlas.image)
        # Brush variations shouldn't perturb the placement of larger features.
        self.brush = Random(517)

    @contextmanager
    def local(self, x=0, y=0, z=0, angle=0, s=1, motion=None, light=0, finish=None):
        start = len(self.points)
        yield
        a, b = cos(angle)*s, sin(angle)*s
        for i in range(start, len(self.points)):
            u, v, h = self.points[i]
            self.points[i] = (x + a*u - b*v, y + b*u + a*v, z + s*h)
        if motion:
            self.motion.append((start, len(self.points), motion))
        if light:
            self.lamps.append((start, len(self.points), light))
        if finish:
            self.finishes.append((start, len(self.points), finish))

    def surfaces(self):
        # One primitive per building. Classify painted facade panels before
        # AO darkens the pigments; explicit sculpture/trim takes precedence.
        surface=[0]*len(self.points)
        if self.number in (27,28,90,169,209,221,225,226,231):
            for face in self.faces:
                r,g,b=self.colors[face[0]]
                label=0
                if self.number==169 and r>g*1.22 and g>b*1.18:
                    label=2
                elif b>r*1.24 and g>r*1.08 and b>.29:
                    label=1
                elif self.number in (90,225,226,231) and b>r*1.045 and b>.44 and g>.38:
                    label=2
                if label:
                    for i in face:surface[i]=label
        for start,end,name in reversed(self.finishes):
            surface[start:end]=[{'glass':1,'alloy':2,'gilt':3,'patina':4}[name]]*(end-start)
        return surface if any(surface) else None

    def face(self, points, c, tex='earth', repeat=None):
        span = min(1.6,max(.054,dist(points[0],points[1])/23)) if repeat is None else repeat
        start = self.brush.random() if tex!='cloth' else 0
        uv = [(0,0),(span,0),(span,1),(0,1)]
        self.faces.append(tuple(self.point(p,c,start+uv[i][0],uv[i][1],tex) for i,p in enumerate(points)))

    def block(self, x, y, z, w, d, h, c, top=None, tex='earth'):
        """Tapered masonry, with a darker footing and a paler sunlit cap."""
        a, b = top or (w, d)
        trim = min(.23, min(w,d,a,b)*.07, h*.17) if min(w,d,a,b)>1.65 and h>.62 else 0
        def corners(u,v,z):
            return [(x+i*u/2,y+j*v/2,z) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
        lower=corners(w,d,z)
        upper=corners(a,b,z+h-trim)
        cap=corners(a-2*trim,b-2*trim,z+h)
        if tex=='earth' and trim and (c in [STONE,MARBLE,BRICK,'bc9b75','d1a56e'] or h>5 and w>4):
            tex='brick'
        for i in range(4):
            j=(i+1)%4
            value=[1,.92,.86,1.04][i]
            shade=tint(c,value)
            uv=self.brush.random()
            span=dist(lower[i],lower[j])/(20 if tex=='brick' else 16)
            rows=max(1,round(h/4.36)) if tex=='brick' else 1
            for n in range(rows):
                def corner(idx,f,u,v):
                    p=tuple(a+(b-a)*f for a,b in zip(lower[idx],upper[idx]))
                    return self.point(p,tint(shade,.81+.24*f),u,v,tex)
                lo,hi=n/rows,(n+1)/rows
                self.faces.append((corner(i,lo,uv,0),corner(j,lo,uv+span,0),
                                   corner(j,hi,uv+span,1),corner(i,hi,uv,1)))
            if trim:
                self.face([upper[i],upper[j],cap[j],cap[i]],tint(shade,1.24))
        self.face(cap,tint(c,1.12),'paving' if tex=='brick' else tex)
        self.face(lower[::-1], tint(c,.58))

    def stone(self,center,r,color,height=.75,count=6):
        x,y,z=center
        sy=self.brush.uniform(.61,1.05)
        tilt=self.brush.uniform(-.44,.44)
        row=[]
        for layer,(radius,rise,value) in enumerate([(1,-.36,.51),(.91,.51,.83),(.58,1,1.17)]):
            top=[]
            for i in range(count):
                a=tau*i/count+layer*.18
                size=r*radius*self.brush.uniform(.76,1.17)
                top.append((x+cos(a)*size+r*tilt*rise,y+sin(a)*size*sy,
                            z+r*height*(rise+self.brush.uniform(-.18,.2))))
            if row:
                for i in range(count):
                    self.face([row[i-1],row[i],top[i],top[i-1]],tint(color,value*self.brush.uniform(.78,1.12)),'rock')
            row=top
        self.faces.append(tuple(self.point(p,tint(color,1.21),p[0]/10,(p[1]-y)/(3*r)+.5,'rock') for p in row))

    def turn(self,center,rings,count=10,tex='earth',wobble=0,stretch=(1,1),repeat=1):
        super().turn(center,rings,count,tex,wobble,stretch,repeat)
        # A cylindrical seam cannot double as the UV map for a horizontal cap.
        # Project broad caps separately, keeping small details cheap.
        radius=rings[-1][0]
        if radius<.79:return
        rim=self.faces.pop()
        x,y,_=center
        top=[]
        for idx in rim:
            p=self.points[idx]
            top.append(self.point(p,self.colors[idx],(p[0]-x)/(2.8*radius*stretch[0])+.5,
                                  (p[1]-y)/(2.8*radius*stretch[1])+.5,tex))
        self.faces.append(tuple(top))

    def drum(self, x, y, z, r, h, c, end=None, n=12, squash=1):
        self.turn((x,y,z), [(r,0,tint(c,.82)), (r if end is None else end,h,c)], n, stretch=(1,squash))

    def oval(self, x, y, z, w, d, h, c, n=8, rough=0):
        self.turn((x,y,z), [(w*.46,-h*.9,tint(c,.57)), (w,-h*.19,tint(c,.85)),
                           (w*.91,h*.47,c), (w*.49,h*.92,tint(c,1.13))], n,
                  stretch=(1,d/w), wobble=rough)

    def ring(self, x, y, z, r, width, height, c, squash=1, n=24, arc=tau, start=0):
        def p(a, radius, h):
            return (x+radius*cos(a),y+radius*sin(a)*squash,z+h)
        for i in range(n):
            a, b = start+arc*i/n, start+arc*(i+1)/n
            lo, hi = r-width, r
            for u, v, m, k, value in [(hi,hi,0,height,.85),(hi,lo,height,height,1.08),(lo,lo,height,0,.73)]:
                self.face([p(a,u,m),p(b,u,m),p(b,v,k),p(a,v,k)],tint(c,value))

    def court(self,w,d):
        # A chamfered kerb, not a grass island. Recess the apron below the
        # paving so it meets relief without leaking through the entrances.
        def course(inset,z):
            x,y=w-inset,d-inset
            return [(-x+5,-y,z),(x-5,-y,z),(x,-y+5,z),(x,y-5,z),
                    (x-5,y,z),(-x+5,y,z),(-x,y-5,z),(-x,-y+5,z)]
        last=course(2.4,-6.2)
        for offset,z,c in [(1.1,-1.3,'a79a85'),(.48,-.43,'b9ac93'),(.38,-.09,'e8d9bc'),
                           (1.22,-.09,'f6edd7'),(1.46,-.08,'798887'),(1.74,-.07,'ece4d3')]:
            row=course(offset,z)
            for j in range(8):
                self.face([last[j-1],last[j],row[j],row[j-1]],c,'paving')
            last=row
        for j in range(8):
            self.face([last[j-1],last[j],(0,0,.045)],'d7d3bb','paving')
        for sign in [-1,1]:
            for end in [-1,1]:
                x,y=sign*(w-4.71),end*(d-4.51)
                self.block(x,y,-.18,4.3,2.32,.61,'f7e8c4')
                self.block(x,y,.43,3.94,1.96,.65,'478056',(3.84,1.79),'leaf')
                for j in range(5):
                    self.oval(x+(j-2)*.65,y,.99,.41,.54,.26,
                              'f7c649' if end>0 else 'ff7659',5)

    def bank(self, w=19, d=15, color='ae975c', wild=True):
        if getattr(self,'civic',False):
            self.court(w,d)
            return
        # A recessed skirt for the hillside and a broken, feathered grass verge.
        n=32
        outline=[]
        for j in range(n):
            a=j*tau/n
            r=(abs(cos(a))**3+abs(sin(a))**3)**(-1/3)*self.brush.uniform(.91,1.05)
            outline.append((w*r*cos(a),d*r*sin(a)))
        # Map each contour across its own strip to maintain brush density on
        # steep areas as well as flats; never sample across the atlas gutters.
        last=[]
        for radius,h,shade in [(.81,-6.4,'685340'),(.94,-2.9,'97734d'),(1.01,-1.25,'747a3d'),
                               (.93,-.19,color),(.79,.02,color),(.51,.09,color),
                               (.24,.11,color),(0,.105,color)]:
            row=[]
            for x,y in outline:
                c=shade
                if radius>=.9 and self.brush.random()<.66:
                    c=self.brush.choice(['a7a651','728435','889b35','82803f'])
                edge=radius>=.79 and h>=-1.25
                extent=radius*self.brush.uniform(.949,1.045) if edge else radius
                height=h+self.brush.uniform(-.27,.18) if edge else h
                row.append(((x*extent,y*extent,height),tint(c,self.brush.uniform(.87,1.12))))
            if last:
                tex='rock' if h<-.6 else 'grass'
                repeat=max(1,round(radius*4))/n
                a=[self.point(p,c,i*repeat,0,tex) for i,(p,c) in enumerate(last+last[:1])]
                b=[self.point(p,c,i*repeat,1,tex) for i,(p,c) in enumerate(row+row[:1])]
                if radius:self.strip(a,b)
                else:self.faces.extend((a[i],a[i+1],b[i]) for i in range(n))
            last=row
        for i,(x,y) in enumerate(outline):
            if (y<0 and abs(x)<3.3) or i%7==2:continue
            if i%3==0:
                self.stone((x*.94,y*.94,-.58),self.brush.uniform(.88,1.83),'aaa18a',.88,5)
            for j in range(2 if wild else 1):
                u=x*self.brush.uniform(.85,1.02)
                v=y*self.brush.uniform(.84,1.02)
                self.grass(u,v,-.34,self.brush.uniform(1,2.56))
            if i%8 in (1,2,6) and (wild or i%8!=2):
                self.bush(x*.94,y*.94,-.33,self.brush.uniform(.84,1.72))
            r=self.brush.uniform(.87,1.055)
            u,v=x*r+self.brush.uniform(-1,1),y*r+self.brush.uniform(-1,1)
            size=self.brush.uniform(.48,1.36)
            tip=self.point((u,v,.53),'a6b448',.23,.91,'grass')
            rim=[self.point((u+size*cos(j*tau/5),v+size*sin(j*tau/5),-.24),'6e8030',.1*j,0,'grass') for j in range(5)]
            self.faces.extend((rim[j-1],rim[j],tip) for j in range(5))
        for j in range(28 if wild else 12):
            a=self.brush.random()*tau
            r=self.brush.uniform(.39,.86)
            x,y=r*w*cos(a),r*d*sin(a)
            if abs(x)<2 and y<0:continue
            self.grass(x,y,.06,self.brush.uniform(.52,1.04))

    def bush(self,x,y,z,r):
        for i in range(2):
            a=i*2.09
            p=(x+.54*r*cos(a),y+.51*r*sin(a),z)
            self.turn(p,[(r*.75,-.25,'3b512e'),(r*.88,.46*r,'598334'),
                         (r*.41,(.95+.16*i)*r,'96af37')],5,'leaf',.25)
        for i in range(9):
            a=i*2.4
            u,v=x+r*cos(a),y+r*sin(a)
            self.face([(u-.23,v,z+.54*r),(u+.32,v,z+.7*r),(u+.44,v+.53,z+1.18*r)],
                      'ecbd57' if i%3 else 'ffedbc')

    def plaza(self):
        self.bank(19,16,'b2a078',False)
        self.block(0,2,.05,27,18,.44,'ccba99',tex='paving')
        self.block(0,-8,.06,16,8,.42,'d3be95',tex='paving')
        for i in range(6):
            self.block(0,-14+i*1.63,.18,5+i*.18,1.56,.33+i*.037,STONE)
        for sign in [-1,1]:
            self.bush(sign*6,-10,.53,1.42)
            self.bush(sign*13,-6,.23,2.1)
            self.cypress(sign*10,-8,.22,self.brush.uniform(5,8))
            self.cypress(sign*13,9,.25,self.brush.uniform(7.5,11))

    def grass(self,x,y,z=0,h=2):
        for i in range(5):
            a=i*2.39+x
            dx,dy=h*cos(a),h*sin(a)
            base=tint(self.brush.choice(['839a32','779239','b7ab46']),.87)
            self.faces.append((self.point((x+.11*dy,y-.11*dx,z),base),
                               self.point((x-.11*dy,y+.11*dx,z),base),
                               self.point((x+.65*dx,y+.65*dy,z+h*self.brush.uniform(.41,1.04)),'d5cf62',.08,.91)))

    def cypress(self,x,y,z,h):
        self.beam((x,y,z-.6),(x,y,z+h*.69),h*.063,BEAM,n=5)
        for i in range(3):
            radius=h*(.187-i*.041)
            self.turn((x+i*h*.009,y,z+h*(.15+.22*i)),[(radius*.68,0,'27462b'),(radius,.13*h,PINE),
                      (radius*.63,h*.32,'68833a'),(.04,h*.52,'a4b449')],7,'leaf',.23)

    def tree(self,x,y,z,h,fruit=None):
        self.beam((x,y,z-1),(x,y,z+h*.7),h*.074,BEAM,h*.04,5)
        for i in range(6):
            a = i*2.36
            dx,dy = (.26*h*cos(a),.24*h*sin(a)) if i<5 else (0,0)
            c = ['678634','93ac38','6b973e','9ba53d','749432','a8bc49'][i]
            top=z+h*(.75+.12*sin(a*2) if i<5 else 1)
            self.beam((x,y,z+h*.31),(x+dx,y+dy,top-h*.06),h*.037,BEAM,h*.018,4)
            self.turn((x+dx,y+dy,top),[(h*.12,-h*.29,'2e5028'),(h*.28,-h*.1,tint(c,.69)),
                      (h*.23,h*.082,c),(h*.12,h*.22,tint(c,1.22))],6,'leaf',.29)
            for j in range(16):
                b=j*2.4
                r=h*self.brush.uniform(.17,.29)
                u=x+dx+r*cos(b)
                v=y+dy+r*sin(b)
                base=top+h*self.brush.uniform(-.12,.11)
                self.face([(u-.51,v,base),(u+.13,v-.52,base+.47),
                           (u+r*.31*cos(b),v+r*.31*sin(b),base+1.04),(u-.43,v+.32,base+.36)],
                          tint(c,self.brush.uniform(1,1.48)),'leaf',.04)
            if fruit:
                for j in range(5):
                    self.drum(x+dx+h*.26*cos(j*2+a),y+dy+h*.26*sin(j*2+a),top-.26+.51*sin(j*4),
                              .32,.65,fruit,.19,4)

    def fence(self,pts,h=2.4):
        for i,(x,y) in enumerate(pts):
            end=h+self.brush.uniform(.14,.61)
            self.beam((x,y,-.65),(x,y,end),.29,BEAM,.22,5)
            self.drum(x,y,end-.08,.23,.13,'e4b77f',.17,5)
            if i:
                for level in [.35,.82]:
                    self.beam((*pts[i-1],h*level),(x,y,h*level),.215,'bd854f',n=4)
                if i%4==1:
                    self.beam((*pts[i-1],h*.22),(x,y,h*.96),.16,'a16a3a',n=4)

    def flag(self,x,y,z,h,c=WINE):
        self.beam((x,y,z),(x,y,z+h),.15,BEAM,.12,5)
        self.drum(x,y,z+h,.34,.6,BRASS,.04,6)
        for i in range(4):
            u=x+.95*i
            a,b=y+.39*sin(i*2),y+.39*sin(i*2+2)
            top=z+h-.4
            self.face([(u,a,top-2.6),(u+.95,b,top-2.6),(u+.95,b,top),(u,a,top)],c)
            self.face([(u,a-.03,top-2.2),(u+.95,b-.03,top-2.2),(u+.95,b-.03,top-1.85),(u,a-.03,top-1.85)],BRASS)

    def steps(self,x,y,z,w,n=4,rise=.49):
        for i in range(n):
            self.block(x,y+i*.83,z-.4,w-.18*i,.91,.4+rise*(i+1),MARBLE if i%2 else STONE)

    def roof(self,x,y,z,w,d,h,c,hip=.77):
        straw=c in (WHEAT,'e0a24a')
        tex='reed' if straw else 'slate' if c in (SLATE,JADE,GLASS) else 'tiles'
        self.block(x,y,z-.46,w-.32,d-.31,.46,BEAM,tex='wood')
        def corners(t,over,rise):
            a,b=w*.5*(1-t*(1-hip))+over,d*.5*(1-t)+over+.05
            return [(x+i*a,y+j*b,z+rise+h*(.87*t+.13*t*t)) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
        count=3 if straw else 2
        for j in range(count):
            bottom=corners(j/count,.18,-.17 if straw else -.08)
            lip=corners(j/count,.19,.16 if straw else .08)
            ridge=corners((j+1)/count,0,.08)
            for i in range(4):
                a,b=(i-1)%4,i
                self.face([bottom[a],bottom[b],lip[b],lip[a]],tint(c,.64),tex)
                self.face([lip[a],lip[b],ridge[b],ridge[a]],tint(c,.91+j*.083),tex,
                          dist(lip[a],lip[b])/(17 if straw else 21))
        ridge=tint(c,1.23)
        self.beam((x-w*hip*.53,y,z+h+.13),(x+w*hip*.53,y,z+h+.13),.25,ridge,n=7)
        for s in [-1,1]:
            for t in [-1,1]:
                self.beam((x+s*(w/2+.2),y+t*(d/2+.18),z+.13),
                          (x+s*w*hip*.5,y,z+h+.17),.155,ridge,n=5)
        if not straw:
            for i in range(round(w/.74)):
                u=(i+.5)/round(w/.74)-.5
                self.beam((x+w*u,y-d*.5-.3,z+.055),(x+w*u*.97,y-d*.5+.16,z+.26),
                          .127,tint(c,self.brush.uniform(.87,1.21)),n=4)
        else:
            for i in range(round(w*4)):
                u=self.brush.uniform(-.49,.49)
                self.face([(x+w*u-.15,y-d*.5-.19,z+.16),(x+w*u,y-d*.5-.23,z-self.brush.uniform(.2,.59)),
                           (x+w*u+.1,y-d*.5-.19,z+.16)],tint(c,self.brush.uniform(.69,1.16)),'reed')

    def opening(self,x,y,z,w,h,door=False):
        """Arched, shadowed reveal; front direction is -Y."""
        r=min(w*.5,h*.45)
        bar=z+h-r
        def top(a,radius,front):
            return (x+radius*cos(a),y-front,bar+radius*sin(a))
        shade='352e28' if door else '253646'
        self.face([(x-r,y-.05,z),(x+r,y-.05,z),(x+r,y-.05,bar),(x-r,y-.05,bar)],shade,'wood')
        for i in range(7):
            a,b=i*pi/7,(i+1)*pi/7
            self.face([(x,y-.05,bar),top(a,r,.05),top(b,r,.05)],shade)
            self.face([top(a,r,.16),top(a,r*1.24,.16),top(b,r*1.24,.16),top(b,r,.16)],
                      MARBLE if i%2 else STONE)
        for s in [-1,1]:
            self.block(x+s*1.11*r,y-.07,z,r*.22,.21,bar-z,STONE)
        self.block(x,y-.14,z-.1,r*2.85,.5,.17,MARBLE)
        if not door:
            self.block(x,y-.09,z,.09,.13,h-.07,OAK)
            self.block(x,y-.08,bar,r*2,.18,.1,OAK)
            self.face([(x-r*.82,y-.08,z+.18),(x-.1,y-.08,z+.18),
                       (x-.1,y-.08,bar-.12),(x-r*.82,y-.08,bar-.12)],'967752')

    def house(self,x,y,w,d,h,c=TILE,wall='e0b57b',z=.12,storeys=1):
        self.block(x,y,z-.48,w+.47,d+.48,1.23,STONE)
        self.block(x,y,z+.64,w,d,h-.46,wall,tex='wood' if wall in (OAK,BEAM) else 'brick')
        wh=h/storeys
        for side in [-1,1]:
            self.block(x+side*(w/2-.16),y-d/2,z,.35,.42,h,BEAM if wall!=MARBLE else STONE)
            for i in range(storeys):
                self.opening(x+side*w*.3,y-d/2,z+wh*(i+.34),min(w*.151,1.54),wh*.39)
                with self.local(x+side*w*.5,y,z+wh*(i+.32),side*pi/2):
                    self.opening(0,0,0,min(d*.24,1.48),wh*.42)
        self.opening(x,y-d/2,z+.15,min(w*.22,2.55),wh*.73,True)
        for i in range(1,storeys):
            self.block(x,y,z+i*wh,w+.34,d+.28,.23,STONE)
            self.opening(x,y-d/2,z+wh*(i+.33),min(w*.16,1.64),wh*.42)
        if w>=8 and d>=5 and c not in (WHEAT,JADE):
            a,b=x-.29*w,y+d*.12
            self.block(a,b,z+h,1.17,1.19,4.42,BRICK,tex='brick')
            self.block(a,b,z+h+4.37,1.51,1.54,.37,MARBLE)
            self.block(a,b,z+h+4.74,.87,.83,.06,INK)
        self.roof(x,y,z+h,w+1.25,d+1.29,min(w*.38,4.9),c)

    def column(self,x,y,z,h,r=.54):
        self.turn((x,y,z),[(r*1.44,0,STONE),(r*1.44,.6,MARBLE),(r,.72,STONE),
                           (r*.84,h-.62,MARBLE),(r*1.49,h-.5,STONE),(r*1.47,h,BONE)],8)

    def hall(self,x,y,w,d,h,c=TILE,z=.45):
        self.block(x,y,z-.38,w+.94,d+1.3,1.52,STONE)
        self.block(x,y+.68,z+1,w-.6,d-1.87,h,'bc9b75')
        self.block(x,y-d/2+1.44,z+1,w*.22,.38,h*.85,'372e2a')
        n=6 if w>13 else 4
        for i in range(n):
            self.column(x+(i/(n-1)-.5)*(w-1),y-d*.5,z+1,h)
        for s in [-1,1]:
            self.column(x+s*(w-.97)/2,y+d*.44,z+1,h)
            with self.local(x+s*(w-.59)/2,y+.72,z+1.99,s*pi/2):
                for u in [-1,1]:
                    self.opening(u*d*.19,0,0,d*.16,h*.54)
        self.block(x,y,z+h+.84,w+.58,d+1,.81,MARBLE)
        self.block(x,y,z+h+1.56,w+.86,d+1.2,.36,BRASS)
        self.roof(x,y,z+h+2.13,w+1.69,d+1.83,3,c,.86)
        a=y-d*.5-1.2
        self.face([(x-w*.43,a,z+h+1.75),(x+w*.43,a,z+h+1.75),(x,a,z+h+4.74)],STONE)
        self.face([(x-w*.31,a-.04,z+h+2.05),(x+w*.31,a-.04,z+h+2.05),(x,a-.04,z+h+4.23)],'ab8059')
        self.beam((x,a,z+h+2.91),(x,a-.31,z+h+2.91),.76,BRASS,n=12)
        self.beam((x,a-.31,z+h+2.91),(x,a-.38,z+h+2.91),.47,c,n=9)
        for s in [-1,1]:
            self.beam((x-w*.46*s,a,z+h+1.74),(x,a,z+h+4.9),.26,MARBLE,n=5)
            self.face([(x-w*.43*s,a,z+h+1.74),(x-w*.43*s,y,z+h+1.74),
                       (x,y,z+h+4.9),(x,a,z+h+4.9)],c,'tiles')
        for j in range(n*2):
            self.block(x+w*((j+.5)/(n*2)-.5),a+.32,z+h+1.01,.41,.53,.41,BONE)

    def dome(self,x,y,z,r,c=JADE):
        self.turn((x,y,z),[(r,0,STONE),(r,.55,MARBLE),(r*1.07,.64,BRASS),(r*1.07,.92,BRASS),
                           (r,.94,tint(c,.75)),(.96*r,.26*r+1,c),(.87*r,.46*r+1,c),
                           (.66*r,.7*r+1,tint(c,1.12)),(.4*r,.85*r+1,tint(c,1.19)),
                           (.16*r,.92*r+1,BRASS)],24,'slate')
        self.turn((x,y,z+.92*r+1),[(r*.23,0,OAK),(r*.2,.33,BRASS),(r*.1,.49,BONE),
                  (.15,r*.33,BRASS),(.02,r*.53,BRASS)],10)
        for i in range(12):
            a=i*tau/12
            rib=[]
            for rr,rise in [(1,.02),(.97,.26),(.88,.46),(.67,.7),(.4,.85),(.16,.92)]:
                rib.append((x+rr*r*cos(a),y+rr*r*sin(a),z+rise*r+1))
            for u,v in zip(rib,rib[1:]):
                self.beam(u,v,.086,BRASS,n=3)

    def arch(self,x,y,z,w,h,d,c=STONE):
        r=w*.36
        for s in [-1,1]:
            self.block(x+s*w*.43,y,z,w*.15,d,h-r,c)
            self.block(x+s*w*.43,y,z+h-r-.57,w*.2,d+.42,.6,MARBLE)
        for j in range(10):
            a,b=j*pi/10,(j+1)*pi/10
            def pt(t,radius,side):
                return (x+cos(t)*radius,y+side*d/2,z+h-r+sin(t)*radius)
            hue=tint(c,1.13 if j%2 else .97)
            for side in [-1,1]:
                self.face([pt(a,r,side),pt(a,w*.5,side),pt(b,w*.5,side),pt(b,r,side)],hue)
            for radius in [r,w*.5]:
                self.face([pt(a,radius,-1),pt(b,radius,-1),pt(b,radius,1),pt(a,radius,1)],hue)
