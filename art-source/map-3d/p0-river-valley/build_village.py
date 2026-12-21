"""Build the editable Reed Hearth diorama, its map GLB and an optional studio render."""
import sys
from math import cos, sin, tau
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parent / 'shared'))
from miniature import Kit, tint


def yard():
    # Hand-cut bank: high spots break the outline, lower rings tuck into the hillside.
    rows = []
    for j, (radius, z, col) in enumerate([(0.04, .12, 'c5a26c'), (.22,.15,'d4ae70'),
            (.48,.18,'c39b62'), (.72,.11,'b18753'), (.91,.04,'a27d4a'),
            (.98,-.55,'84803d'), (1.04,-2.9,'767135'), (1.04,-8,'584d34')]):
        ring = []
        for i in range(53):
            a = -tau*i/52
            r = radius*(1+.037*sin(a*5)+.045*cos(a*8)+.021*sin(a*13))
            x, y = 21.6*r*cos(a), 16.9*r*sin(a)
            depth = rng.uniform(-.07,.07) * (1 if j<5 else 6)
            path = y<0 and abs(x-.13*y)<3.6
            earth = tint('e1be80' if path and j<6 else col, rng.uniform(.88,1.11))
            ring.append(kit.point((x,y,z+depth), earth, x/18, .5+y/46))
        if rows:
            kit.strip(rows[-1],ring)
        else:
            kit.faces.append(tuple(reversed(ring[:-1])))
        rows.append(ring)
    kit.finish('01a  Earth')
    # Cut through the dry-stone revetment with a flight of projecting steps.
    for j in range(3):
        for i in range(36):
            a = (i+j*.48)*tau/36
            x, y = cos(a)*(20.6+j*.97), sin(a)*(15.9+j*.74)
            if y < -9 and abs(x+1)<3.3:
                continue
            c=rng.choice(['95875c','b0a477','8e7f58','938152','877549','787444'])
            kit.stone((x,y,-.96-j*1.9),rng.uniform(1.25,2.12),c,rng.uniform(.76,1.21),5)
    for i in range(95):
        x, y = rng.uniform(-18,18),rng.uniform(-14,14)
        if (x/20)**2+(y/16)**2 < .96:
            kit.stone((x,y,.19),rng.uniform(.08,.38),rng.choice(['b09a75','866744','d6b477']),.42,4)
    kit.finish('01b  Rubble')
    for i in range(9):
        y=-15.1-i*.99
        kit.beam((-3.47,y,-.1-.73*i),(1.58,y,-.1-.73*i),.65,'b7a276',.7,5)
    for i in range(5):
        kit.stone((-.7+sin(i*4)*.85,-8-i*1.59,.19),rng.uniform(.83,1.31),'c8aa7b',.19)
    kit.finish('01c  Steps and footpath')


def roof(x,y,s,color):
    # Three overlapping cuts of straw with pitched shoulders and an uneven, split hem.
    for layer,(z,wide,top,n) in enumerate([(5.35,8.12,4.71,66),(7.43,5.98,2.30,48),(9.63,3.77,.61,36)]):
        phase = layer*.83
        offsets = [rng.uniform(-.22,.22) for _ in range(n)]
        prev = None
        for j,(radius,h,value,v) in enumerate([(wide-.91,.17,.44,.05),(wide-.07,0,.73,0),
                (wide,.49,1.03,.09),(wide-.81,1.16,1.10,.33),(top,3.28,.85,1)]):
            row = []
            for i in range(n+1):
                a = tau*i/n+phase
                shift = offsets[i%n]
                dent = .11*cos(5*a)+.13*sin(a*3+phase)
                r = (radius+dent+shift*(1-j/5))*s
                p = (x+cos(a)*r,y+sin(a)*r,(z+h+dent*.57+shift*(1-j/5))*s)
                c = tint(color,value*(.99+shift*.29+.025*cos(a*9)))
                row.append(kit.point(p,c,(i/n)*(3-layer),v,'reed'))
            if prev:
                kit.strip(prev,row)
            prev=row
        kit.faces.append(tuple(row[:-1]))
        for i in range(n//2):
            a = tau*(i*2+rng.random())/n+phase
            def straw(r,da,h):
                return (x+cos(a+da)*r*s,y+sin(a+da)*r*s,(z+h)*s)
            length = rng.uniform(.70,1.38)
            c = tint(color,rng.uniform(.78,1.13))
            kit.faces.append((kit.point(straw(wide+.08,-.029,.35),c,0,.05,'reed'),
                              kit.point(straw(wide+.13,.022,-rng.uniform(.06,.46)),c,.03,0,'reed'),
                              kit.point(straw(wide-length+.31,0,length),c,.015,.42,'reed')))
    kit.turn((x,y,0),[(s*r,s*z,c) for r,z,c in [(1.2,12.53,'a46324'),(.73,13.07,'673c25'),
             (.71,13.42,'f9c866'),(.65,13.59,'6a381c'),(1,14.23,'e6a543')]],12,'reed',.1)
    for i in range(7):
        a=i*tau/7
        kit.beam((x,y,13.1*s),(x+cos(a)*1.24*s,y+sin(a)*1.24*s,rng.uniform(14.1,14.74)*s),
                 .18*s,'ecac56',.1*s,4)


def textile(pos,w,h,panels=12):
    prev=None
    for j in range(5):
        row=[]
        for i in range(panels+1):
            u, v = i/panels,j/4
            sag = sin(u*3.14159)*.22
            p=pos((u-.5)*w,.14*cos(u*16+v)*(.95-v)+.08*v,v*h-sag)
            row.append(kit.point(p,'ffffff',u,v,'cloth'))
        if prev:
            kit.strip(prev,row)
        prev=row


def lodge(name,x,y,s,a,color):
    def p(dx,d,h):
        return (x+s*(dx*cos(a)+d*sin(a)),y+s*(dx*sin(a)-d*cos(a)),s*h)
    kit.turn((x,y,0),[(r*s,z*s,c) for r,z,c in [(6.14,-.39,'614027'),(6.12,1,'bc7d43'),
             (5.96,2.6,'e9af69'),(5.92,4.4,'c88046'),(6.02,5.9,'6e3922')]],28,'earth',.024,repeat=3)
    for i in range(16):
        b=i*tau/16
        if i in [0,1,15]:
            continue
        kit.beam(p(6.08*sin(b),6.08*cos(b),.12),p(5.92*sin(b),5.92*cos(b),5.78),s*.22,'996437',s*.17)
        kit.stone(p(6.15*sin(b),6.15*cos(b),.35),s*rng.uniform(.72,1.08),'a38b68',.85)
    for z in [1.15,4.25,4.58]:
        kit.turn((x,y,0),[(s*6.17,s*z,'68381f'),(s*6.16,s*(z+.17),'bc8245')],20,'wood')
    # Recessed entrance, split jambs, bound lintel and a woven shade.
    for d,w,h,c in [(6.19,2.08,4.6,'753c25'),(6.26,1.7,4.1,'291818'),(6.29,1.42,3.9,'140f13')]:
        kit.faces.append(tuple(kit.point(p(dx,d,z),c) for dx,z in [(-w,.06),(w,.06),(w,h),(-w,h)]))
    for side in [-1,1]:
        dx=side*1.87
        kit.beam(p(dx,6.63,0),p(dx*.95,6.50,4.77),s*.34,'c58848',s*.28,7)
        for z in [.74,3.68,4.01]:
            kit.beam(p(dx,6.62,z),p(dx,6.62,z+.16),s*.36,'f4c079',n=7)
        kit.beam(p(dx,6.45,3.68),p(dx,7.74,4.83),s*.15,'b1672b',n=5)
    kit.beam(p(-2.54,6.65,4.44),p(2.54,6.65,4.44),s*.35,'c58b45')
    textile(lambda u,v,w:p(u,6.99+w*.64+v,3.97+w),4.64,1.05)
    for i in range(3):
        kit.beam(p(-1.8,6.55+.44*i,.35),p(1.8,6.55+.44*i,.35),s*.26,'b57642',n=5)
    for i in range(12):
        b=tau*i/12
        kit.beam(p(3.6*sin(b),3.6*cos(b),4.51),p(7.68*sin(b),7.68*cos(b),5.18),s*.24,'cb8545',s*.18)
    for i,(px,py,z) in enumerate(kit.points):
        kit.points[i]=(px,py,z*1.25)
    kit.finish(name+' - walls')
    roof(x,y,s,color)
    # Expose the door and its lintel under the deep eaves at a 36.87 degree view.
    for i,(px,py,z) in enumerate(kit.points):
        kit.points[i]=(px,py,z+1.35*s)
    kit.finish(name+' - thatch')


def vessel(x,y,s,clay):
    profile=[(.57,.09,'763f30'),(.92,.51,clay),(1,1.22,clay),(.95,1.46,'f4d38b'),
             (.89,1.59,'764133'),(.54,1.93,clay),(.63,2,'ebac69'),(.63,2.16,'ffd68d'),
             (.43,2.17,'73331a'),(.38,1.7,'291917')]
    kit.turn((x,y,.1),[(r*s,z*s,c) for r,z,c in profile],10,wobble=.021)


def fence(points):
    for i,(x,y) in enumerate(points):
        z = rng.uniform(2.29,3.12)
        kit.beam((x,y,-.48),(x,y,z),.235,'ad713b',.19)
        for h in [.83,1.89]:
            if i:
                x0,y0=points[i-1]
                kit.beam((x0,y0,h),(x,y,h+rng.uniform(-.18,.18)),.17,'bc8048',.14,5)
            kit.beam((x,y,h-.16),(x,y,h+.16),.27,'ead091')


def courtyard():
    for arc in [[(-19,5),(-17,8.4),(-14,11),(-10,13)],[(8.7,13),(12.3,11.8),(15.9,9),(18.3,6)],
                [(-15,-9.5),(-11.6,-11.8),(-8.4,-13.1),(-5.2,-14.4)],
                [(4.1,-14.7),(7.7,-13.8),(11,-12.2),(14.5,-9.8)]]:
        fence(arc)
    for x,y,s,c in [(-6,1.1,1.07,'da6840'),(-4.5,.16,.65,'f3a445'),(5,2.5,1.14,'b54827'),
                    (5.1,.53,.71,'e7884e'),(-12.2,-8.1,.72,'d46034'),(-10.7,-8.8,.86,'ca4a2d'),
                    (7.7,-8.9,1.01,'d36b40'),(6.28,-8.3,.52,'cd8440')]:
        vessel(x,y,s,c)
    for i in range(7):
        row=0 if i<4 else 1
        x=4.3+(i%4)*.74+row*.36
        kit.beam((x,-12.4,.45+row*.6),(x+.35,-9.4,.56+row*.6),.39,'915232',n=7)
        kit.beam((x,-12.47,.45+row*.6),(x,-12.35,.45+row*.6),.31,'f2b961',n=7)
    for x in [-8.9,-3.6]:
        kit.beam((x,-9.9,0),(x,-9.9,4.85),.16,'b47141')
        kit.beam((x,-11,.2),(x,-9.86,2.79),.13,'aa804a')
    kit.beam((-9.32,-9.9,4.45),(-3.08,-9.9,4.45),.18,'e1af69')
    textile(lambda u,v,w:(u-6.37,-10.06-v,1.58+w),4.12,2.85)
    for i in range(12):
        x=-8.26+i*.34
        kit.beam((x,-10.18,1.52),(x+.04,-10.28,rng.uniform(.85,1.21)),.065,'f6c675',n=3)
    kit.finish('05  Woven cloth, drying poles, storage jars and split wood')
    # A small cinnabar pennant on the tall frame is a single clear landmark at map scale.
    kit.beam((6.93,5.2,0),(7.04,5.2,13.72),.23,'b07444',.15)
    kit.beam((6.6,5.2,12.37),(10.45,5.2,12.37),.16,'ffcc81')
    kit.stone((7.04,5.2,13.63),.48,'ffc467',1.51)
    for j,c in enumerate(['a63719','d53818','ffb940','ce2d13','d73917','ffcf61']):
        top=12.33-j*.95
        for i in range(6):
            a=7.43+i*.44
            def flag(dx,dz):
                return (a+dx+.023*(j+dz)**2,5.04+.24*sin(1.5*(a+dx)+j+dz),top-dz+.21*cos(2*(a+dx)))
            kit.faces.append(tuple(kit.point(flag(dx,dz),c) for dx,dz in [(0,.95),(.44,.95),(.44,0),(0,0)]))
    kit.finish('06  Vermilion river standard')


def hearth():
    kit.turn((0,-4.25,.21),[(2.56,.02,'6b493a'),(2.27,.17,'2c1f1d')],17,wobble=.08)
    for i in range(11):
        a=i*tau/11
        kit.stone((2.32*cos(a),-4.25+2.32*sin(a),.43),rng.uniform(.55,.82),'b5a788',.93)
    for i in range(7):
        a=i*tau/7
        kit.beam((1.86*cos(a),-4.25+1.86*sin(a),.49),(-.46*cos(a),-4.25-.46*sin(a),1.36),
                 .31,'85432b',.2,5)
        kit.turn((.91*cos(a),-4.25+.91*sin(a),.66),[(.55,0,'fa4811'),(.46,.61,'ff8617'),
                  (.07,rng.uniform(1.1,1.93),'ffbf31')],5,wobble=.27)
    kit.turn((0,-4.25,1.16),[(1,0,'ff840d'),(.63,.97,'ffdd54'),(.04,2.1,'fff6bd')],7,wobble=.19)
    kit.finish('07  Hearth and ember stones')


def verge():
    for i in range(125):
        a=rng.random()*tau
        x,y=cos(a)*rng.uniform(17.9,21.1),sin(a)*rng.uniform(13.6,16.34)
        if y<-9 and abs(x)<5:
            continue
        c=rng.choice(['8c9638','dbbb53','9aa63d','6e852f','c5ab44'])
        for _ in range(5):
            dx,dy=rng.uniform(-.9,.9),rng.uniform(-.74,.74)
            h=rng.uniform(.5,1.62)
            p=(x+.53*dx,y+.53*dy,-.39)
            u=kit.point((p[0]-.21,p[1],p[2]),'59542b')
            v=kit.point((p[0]+.21,p[1]-.1,p[2]),c)
            w=kit.point((x+1.42*dx,y+1.6*dy,h),tint(c,1.16))
            kit.faces.append((u,v,w))
    for i in range(94):
        a=i*tau/94
        if sin(a)<-.9 and abs(cos(a))<.16:
            continue
        x,y=cos(a)*22,sin(a)*17.2
        for j in range(7):
            z=rng.uniform(-1.6,-.3)
            d=a+j*.35-1
            length=rng.uniform(1.7,4.3)
            hue=rng.choice(['86962b','76852b','a3a339','c5ad40'])
            base=kit.point((x,y,z),'57622a')
            mid=kit.point((x+1.4*cos(d),y+1.4*sin(d),z+rng.uniform(.56,1.62)),hue)
            end=kit.point((x+length*cos(d),y+length*sin(d),z-rng.uniform(1.,3.1)),hue)
            side=kit.point((x+cos(d+.84),y+sin(d+.84),z+.2),'6d7923')
            kit.faces.extend([(base,mid,side),(side,mid,end)])
    kit.finish('08  Wild barley and sedge')


bpy.ops.wm.read_factory_settings(use_empty=True)
kit=Kit(16073)
rng=kit.rng
yard()
lodge('02  Great roundhouse',-.74,8.57,1.11,.14,'ffca75')
lodge('03  Potters lodge',-13.28,-2.02,.84,.56,'ffb85c')
lodge('04  Weavers lodge',12.88,-3.38,.90,-.53,'ffc16b')
courtyard()
hearth()
verge()
kit.occlusion()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'016-village.blend'),compress=True)
# Keep the roof UVs and silhouette intact, decimate the rubble and the posts below.
kit.export(ROOT/'web/assets/map-3d/016-village.glb',ratios=(.94,.22,1,*([.44,1]*3),.82,1,.66,.45))
