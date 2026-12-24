"""Small works, along X for crossings, facing -Y for street furniture."""
from math import cos, pi, sin

from atelier import BEAM, BONE, BRASS, BRICK, GLASS, INK, JADE, MARBLE, OAK, SLATE, STONE, TILE, WHEAT, WINE, tint
from aviation import airport
from installations import installation
from heritage import pavilion
from countryside import field, pile, wheel


# Additional pieces use their own keys, never extra gameplay/catalogue IDs.
PARTS = {
    18:('outpost','野外营地'),283:('timber-span','木桩桥'),284:('rail-span','桁架桥'),
    33:('stone-span','双拱桥'),34:('tunnel','山地隧道'),64:('construction','营造工地'),
    75:('monument','纪念碑'),76:('granary','粮仓'),86:('airport','机场'),
    289:('hangar','机库'),290:('terminal','航站楼'),
    291:('datacenter','数据中心'),292:('mediahub','媒体中心'),293:('cybercommand','网络司令部'),
    294:('barracks','军营'),295:('missilesilo','导弹发射井'),
    95:('archaeological_museum','考古博物馆'),101:('watermill','水磨'),
    112:('dam','水坝'),113:('reservoir','蓄水库'),114:('floodbarrier','防洪堤'),
    125:('ancestralhall','祖祠'),126:('warlords_throne','议政厅'),127:('foreignministry','外交部'),
    129:('consulate','领事馆'),130:('chancery','大使办公厅'),132:('woodland-path','林地'),
    133:('sanctuary','自然圣所'),267:('train','山谷列车'),268:('station','站台'),
    269:('viaduct','高架桥'),270:('cable-span','斜拉桥'),271:('survey','测绘地基'),
    272:('terraces','山间梯田'),273:('furrows','阡陌'),274:('harvester','机械农场'),
    275:('steam-mine','矿井井架'),276:('open-pit','露天矿场'),277:('shore-palm','海角椰林'),
    278:('skerries','潮间礁石'),279:('shuttle','沿街巴士'),280:('birds','归鸟'),
    281:('quay','港湾栈道'),282:('cottage','乡间驿站')
}


def crossing(k,n):
    # The existing road shader supplies the wearing surface and sleepers.
    wood=n==283
    primary={283:BEAM,284:'824733',33:STONE,269:'9ca4a6',270:'dfede7'}[n]
    for side in [-1,1]:
        y=side*2.47
        k.block(0,y,-.78,14,.57,.82,primary)
        k.block(0,y,1.21,14,.29,.24,OAK if wood else MARBLE)
        for i in range(-4,5):
            x=i*1.71
            k.block(x,y,-.3,.34,.38,1.82,primary)
            if wood:k.drum(x,y,1.5,.24,.19,'b59270',n=6)
        if n==284:
            for j in range(6):
                x=-6.75+2.25*j
                k.beam((x,y,3.6*(j%2)),(x+2.25,y,3.6*(1-j%2)),.26,'dc6946',n=5)
            k.block(0,y,3.39,10,.48,.39,'c05942')
        if n==33:
            for x in [-3.4,3.4]:k.arch(x,y,-4.71,6.83,3.4,.85,STONE)
        if n==270:
            k.beam((0,y,0),(.1,y*.79,7.6),.36,MARBLE,.21)
            for j in [-3,-2,-1,1,2,3]:
                k.beam((j*2.14,y,.48),(0,y*.79,5.1+.73*abs(j)),.073,'fee397',n=4)
        if n in (269,270):
            for x in [-5,5]:
                k.beam((x,y,0),(x,y,3.68),.118,SLATE)
                with k.local(light=1.55):k.oval(x,y,3.83,.38,.31,.21,BONE)
    for x in ([-6,0,6] if n in (283,33) else [-5,5]):
        for y in [-1.68,1.68]:
            k.drum(x,y,-5,.53 if wood else .84,4.65,primary,n=8)
        k.block(x,0,-1.18,1.43,5.38,.65,primary)
    k.block(0,0,-.71,14,4.9,.63,OAK if wood else SLATE)


def locomotive(k):
    k.block(4.66,0,.48,4.66,1.96,.42,WINE)
    k.block(3.19,0,.87,1.61,1.84,1.93,'234745')
    k.block(3.19,0,2.78,1.99,2.25,.23,INK,(1.798,1.92))
    k.beam((3.74,0,1.57),(6.64,0,1.57),.813,INK,n=16)
    for x in [4.17,5.23,6.38]:
        k.beam((x,0,1.57),(x+.087,0,1.57),.837,BRASS,n=16)
    k.turn((5.984,0,2.218),[(.313,0,INK),(.25,.626,INK),(.476,.841,BRASS),
            (.448,1.118,SLATE),(.281,1.124,INK)],12)
    k.oval(4.651,0,2.295,.358,.358,.451,BRASS,12)
    for y in [-1,1]:
        k.block(3.179,y*.937,1.904,.923,.065,.632,GLASS)
        for x in [2.736,3.203,3.657]:k.block(x,y*.973,1.887,.053,.046,.676,BRASS)
        for x in [3.18,4.35,5.45,6.38]:
            size=.467 if x<6 else .351
            k.beam((x,y*.79,.51),(x,y*1.073,.51),size,INK,n=14)
            k.beam((x,y*1.067,.51),(x,y*1.107,.51),size*.79,WINE,n=14)
            k.beam((x,y*1.102,.51),(x,y*1.139,.51),.122,BRASS,n=10)
        k.beam((3.19,y*1.128,.476),(5.49,y*1.128,.476),.065,BONE,n=6)
        k.beam((4.046,y*.83,1.693),(6.465,y*.83,1.693),.037,BRASS,n=6)
        k.beam((6.644,y*.857,.753),(7.259,y*.493,.158),.079,WINE,n=6)
    with k.local(light=1.85):k.oval(6.71,0,1.662,.189,.266,.266,BONE,12)

def railcar(k,bus):
    if not bus:locomotive(k)
    for x in ([0] if bus else [-4.6,0]):
        c='e69f32' if bus else WINE if x==0 else '2d7876'
        k.block(x,0,.26,4.38,1.83,1.02,c)
        k.block(x,0,1.28,4.32,1.79,.84,INK,(4.07,1.69))
        k.block(x,0,2.12,4.36,1.87,.39,'e0d4b8',(4.17,1.47))
        for y in [-.91,.91]:
            for j in range(-2,3):
                with k.local(light=.27 if j%2 else 0):
                    k.block(x+j*.81,y,1.38,.65,.08,.62,BONE if j%2 else GLASS)
            for dx in [-1.43,1.43]:
                k.beam((x+dx,y-.15,.39),(x+dx,y+.15,.39),.39,INK,n=8)
        for s in [-1,1]:
            with k.local(light=1.4):k.oval(x+2.2,s*.61,.98,.1,.17,.16,BONE)


def site(k,n):
    k.bank(17,13,'b68c57',False)
    for y in (-8,0,8):
        k.block(0,y,0,25,1.5,.84,STONE)
        for x in (-12,0,12):
            k.block(x,y,.52,2.3,2,1.03 if n==271 else 6.3,BRICK)
    for x in (-12,0,12):k.block(x,0,0,1.7,17,.91,MARBLE)
    for i in range(5):k.beam((-8+i,-12,.45),(-8+i,-8,.45),.47,OAK,n=6)
    for i in range(9):k.block(8+i%3*1.44,-10,.12+i//3*.67,1.39,2.3,.62,BRICK)
    for y in (-7,8):
        for x in range(-14,15,4):
            top=2.7 if n==271 else 11.7
            k.beam((x,y,.1),(x,y,top),.21,BEAM)
            if x<14:
                k.beam((x,y,top-.6),(x+4,y,top-.6),.09,BONE)
                if n==64:
                    for z in [1,5.7]:
                        k.block(x+2,y,z+3.9,4,2,.29,OAK,tex='wood')
                        k.beam((x,y-.25,z),(x+4,y-.25,z+4),.16,OAK)
    if n==64:
        for x in (-8,7):
            for s in (-1,1):
                k.beam((x+s*1.18,-12,.11),(x+s*1.18,-8,10.21),.19,BEAM)
            for i in range(11):
                y,z=-12+.36*i,.49+.909*i
                k.beam((x-1.18,y,z),(x+1.18,y,z),.139,OAK)
        for j in range(4):
            k.block(-5.4+j*3.6,3,.05,3.42,4,1.35,STONE)
            k.block(-5.4+j*3.6,3,1.4,3.34,3.9,1.3,MARBLE)


def council_annex(k,n):
    # These small buildings share a plaza. Leave the forecourt open so
    # each roofline and the object of ceremony read from the game camera.
    k.block(0,0,-1.18,19.6,14.6,1.46,STONE)
    if n==125:
        pavilion(k,0,2.8,.38,12.8,5.2,5.54,'395365',WINE)
        k.steps(0,-3.24,.26,6.45,3,.3)
        k.block(0,-.36,4.05,4.47,.23,1.22,INK)
        for i in (-1,0,1):
            k.block(i*1.04,-.51,4.32,.39,.1,.67,BRASS)
        for s in (-1,1):
            x=7.65*s
            k.block(x,-3.1,.28,2.93,7.13,2.79,WINE,tex='wood')
            with k.local(x,-3.1,3.03,pi/2):
                k.roof(0,0,0,8.39,4.29,1.98,'395365')
            k.cypress(s*8.72,4.61,.28,7.2)
            for y in (-5.87,-3.12,-.38):
                k.drum(s*6.03,y,.24,.21,2.86,WINE,n=6)
            with k.local(light=1.8):
                k.oval(s*4.58,-.79,4.42,.55,.53,.77,'ff6729')
        # Three-legged bronze censer and curled handles.
        for j in range(3):
            a=j*pi*2/3
            k.beam((cos(a),-5+sin(a),.23),(.77*cos(a),-5+.77*sin(a),1.42),.2,'426961')
        k.turn((0,-5,1.23),[(.94,0,JADE),(1.44,.73,'43665d'),(1.28,.89,BRASS),
                             (1.56,1.12,'385751'),(.22,1.12,INK)],12)
        for s in (-1,1):
            k.beam((s,-5,1.69),(s*2.07,-5,2.59),.18,BRASS)
    elif n==126:
        k.hall(0,1,15,7,10,SLATE)
    else:
        # Two archive wings under a copper clock lantern.
        for s in (-1,1):
            k.house(5.82*s,1.14,6.8,7.28,6.68,SLATE,'cf8e64',storeys=2)
            k.block(5.82*s,-2.59,3.46,7.1,.61,.43,MARBLE)
            k.block(7.16*s,2.72,8.02,1.28,1.26,2.53,BRICK,tex='brick')
            k.block(7.16*s,2.72,10.53,1.52,1.52,.37,MARBLE)
            k.bush(7.75*s,-4.56,.32,1.56)
        k.block(0,.14,.25,5.78,9.39,9.27,'e2bc8d',tex='brick')
        k.block(0,.14,9.51,6.72,10,.59,MARBLE)
        k.block(0,.14,10.05,6.58,9.87,3.01,JADE,(3.2,5.2),'slate')
        k.drum(0,0,13,1.65,1.48,MARBLE,n=8)
        k.dome(0,0,14.38,1.83,JADE)
        k.opening(0,-4.59,.4,2.94,4.34,True)
        k.steps(0,-6.68,.17,4.85,3,.15)
        k.oval(0,-4.62,7.16,1.78,.28,1.78,INK,12)
        k.oval(0,-4.83,7.16,1.42,.23,1.43,BONE,12)
        for x,z in ((-.77,7.7),(.39,8.31)):
            k.beam((0,-5.06,7.16),(x,-5.06,z),.119,INK,n=5)


def preserve_annex(k,sanctuary):
    # The grove shelters a single old tree. The sanctuary is an open
    # observation deck over a spring, approached across a raised bridge.
    k.drum(0,0,-1.42,10.12,1.57,'788242',9.49,n=15,squash=.92)
    if not sanctuary:
        k.tree(.23,2.44,.12,11.62)
        for i in range(9):
            a=-.44+i*.49
            x,y=6.78*cos(a),1.18+5.84*sin(a)
            h=2.75+1.4*sin(i*2.28)
            k.stone((x,y,.35),1.36,'aeaa89',h)
            k.bush(7.88*cos(a),1+6.37*sin(a),.17,1.21+.51*cos(i))
        for i in range(5):
            a=pi*.4*i
            k.beam((.23,2.44,3.51),(3.6*cos(a),2.44+3.36*sin(a),.18),.78,BEAM,.29,6)
        for i in range(9):
            a=pi+i*pi/8
            with k.local(4.04*cos(a),1.36+4.04*sin(a),.11,angle=a):
                k.block(0,0,0,1.38,1.33,.48,STONE if i%2 else MARBLE)
        for i in range(6):
            k.drum(.88*sin(i),-8.07+i*.93,.14,1.33,.34,STONE,n=6,squash=.42)
        for s in (-1,1):
            k.cypress(7.55*s,-3.2,.12,4.84)
            k.bush(4.92*s,-5.31,.16,1.68)
        return
    k.drum(0,.7,.17,8.15,.34,'399390',n=18,squash=.85)
    k.ring(0,.7,.49,6.8,.16,.07,'86c8ac',.74,n=19,arc=2.5,start=3.01)
    for i in range(12):
        a=-1.23+i*.5
        k.stone((8.45*cos(a),.7+6.89*sin(a),.24),1.36+.32*cos(i),'aba387',1.3)
    for s in (-1,1):
        k.cypress(7.67*s,3.25,.16,8.28)
        k.bush(6.62*s,-3.72,.14,2.04)
    for i in range(12):
        u=i/11
        k.block(0,-8.9+u*9.86,.34+1.31*u+.45*sin(pi*u),3.72,.91,.49,OAK,tex='wood')
    for s in (-1,1):
        for i in range(5):
            y,z=-8.75+i*2.32,.79+i*.33+.45*sin(pi*i/4)
            k.drum(1.89*s,y,-.31,.17,z+2.11,BEAM,n=6)
            if i:k.beam(prev,(s*1.89,y,z+1.78),.16,TILE,n=6)
            prev=(s*1.89,y,z+1.78)
    k.drum(0,3.2,1.51,5.21,.71,BEAM,n=8)
    k.drum(0,3.2,2.19,5.14,.23,WHEAT,n=8)
    for j in range(8):
        a=(j+.5)*pi/4
        x,y=4.26*cos(a),3.2+4.26*sin(a)
        k.drum(x,y,.39,.32,7.36,BEAM,n=7)
        for z in (2.4,7.13):k.drum(x,y,z,.47,.38,BRASS,n=7)
    k.turn((0,3.2,7.46),[(5.97,0,BEAM),(6.24,.36,JADE),(3.14,1.83,'267373'),
             (3.56,2.21,BRASS),(3.62,2.53,JADE),(.57,4.93,'2a6763')],8,'slate')
    k.drum(0,3.2,12.29,.51,1.69,BRASS,.08,n=7)
    with k.local(light=1.37):
        k.oval(0,3.2,6.21,.82,.82,1.49,'ffbd55')


def civil(k,n):
    if n in (125,126,130):
        council_annex(k,n)
        return
    if n in (86,289,290):
        airport(k,n)
    elif n in (112,114):
        # A sea wall has armoured stepped banks. A dam has steel sluices
        # between the buttresses and travelling hoists on the crest.
        dam=n==112
        k.block(0,0,-4,26,6,9.46,'948673',(26,3.2),'brick')
        for i in range(-3,4):
            x=i*3.7
            k.block(x,0,-3,1.34,8.3,9.2,STONE,(.91,4.11),'brick')
            k.block(x,0,5.18,1.36,5.19,.41,MARBLE)
            if i<3:
                u=x+1.85
                if dam:
                    k.block(u,-2.31,-1,2.81,.63,6.12,'395465')
                    for j in range(5):
                        k.block(u,-2.74,.43+j*.91,2.83,.23,.19,'7db7bb')
                    for s in [-1,1]:
                        k.block(u+s*1.18,-2.84,-.66,.21,.34,5.57,SLATE)
                    for j in range(4):
                        k.block(u,-2.81-j*.46,-1.2,2.58,.54,2.57-j*.37,STONE)
                    if i%2==0:
                        for j in range(4):
                            y=-2.9-j*.46
                            k.face([(u-.88,y-.48,1.16-j*.38),(u+.88,y-.48,1.16-j*.38),
                                    (u+.84,y,1.79-j*.38),(u-.84,y,1.79-j*.38)],'83cbd3')
                else:
                    for j in range(5):
                        k.block(u,-2.04-j*.65,-1.25,2.76,.89,5.88-j*.88,
                                '78909a' if j%2 else 'b8b39c',tex='brick')
                    for j in range(2):
                        with k.local(u+j*1.41-.71,-5.24,.07,angle=-.61+j):
                            for sign in [-1,1]:
                                k.beam((0,-.76*sign,-.61),(.83*sign,.31*sign,.81),.35,'8f9084',n=5)
        k.block(0,0,5.5,27,4.41,.66,'ebe1ce')
        k.block(0,0,6.15,26.29,2.97,.14,'5c656c')
        for i in range(-6,7):
            k.block(i*1.88,0,6.26,1.13,.16,.13,IVORY)
        for s in [-1,1]:
            for j in range(-7,8):
                k.block(j*1.86,1.9*s,6.08,.24,.23,1.09,SLATE)
            k.block(0,1.9*s,7.01,26.41,.19,.23,BRASS)
        if dam:
            k.house(7,0,5,4,3,JADE,MARBLE,6.18)
            for x in (-9,0):
                for j in [-1,1]:k.block(x+j*2,0,6.12,.47,3,3.61,TILE)
                k.block(x,0,9.7,5,3,.62,TILE)
                k.beam((x-1.81,-1.16,9.6),(x+1.81,-1.16,9.6),.35,INK)
                k.block(x-.47,0,10.31,1.89,1.74,1.18,WHEAT)
                k.block(x-.47,-.79,10.68,1.29,.32,.53,GLASS)
        else:
            for s in [-1,1]:
                x=s*11.29
                k.drum(x,0,6.26,1.32,.94,SLATE)
                for j in range(4):
                    k.drum(x,0,7.2+j*.92,1.12,.92,IVORY if j%2 else WINE)
                with k.local(light=1.7):
                    k.drum(x,0,10.88,.78,.93,'ff4734' if s<0 else '4fe4c3')
                k.drum(x,0,11.79,1.08,.65,INK,.23)
    elif n==101:
        k.block(0,3,-5,18,10,5.13,STONE)
        k.house(0,4,16,8,7,TILE,'e0b98a')
        k.block(-5,0,6,1.6,1.67,6,BRICK)
        with k.local(motion=13):wheel(k,0,-1,3.6,4)
        for x in (-5,5):k.beam((x,-2,-3),(x,-2,4),.46,OAK)
    elif n==95:
        k.plaza()
        k.hall(0,5,21,9,7,'a94a36')
        for x in (-10,10):
            k.arch(x,-4,.4,6,6.2,4,BRICK)
            k.block(x,-4,6.4,6.8,5,.72,MARBLE)
        for i in range(5):k.column(-5+i*2.5,-8,.3,2.4+(i%3)*1.5,.62)
    elif n==113:
        k.drum(0,0,-4,11,4.6,STONE,n=24,squash=.65)
        k.ring(0,0,.58,11,1.08,1.63,'ba9064',.65)
        k.ring(0,0,2.18,11.31,1.55,.39,'e2c69b',.65)
        with k.local(finish='glass'):
            k.drum(0,0,.59,9.92,.71,'34939f',n=24,squash=.65)
        for i in range(12):
            a=pi*i/6
            k.block(10.82*cos(a),7.09*sin(a),-.48,1.13,.96,3.43,MARBLE)
        for j in range(4):
            k.ring(-3,1,1.3,1.6+j,.18,.13,'9de6dc',.68,9,2.56,-1.61+j*.45)
        for x in (-6,-3,0):
            k.drum(x,4.3,-.4,.58,4.21,OAK)
        k.block(-3,4.3,3.81,8.82,1.64,.48,BEAM,tex='wood')
        k.block(-6,4.3,4.27,2.37,2.36,3.63,BRICK)
        k.roof(-6,4.3,7.89,3.73,3.72,2.1,TILE)
        for x in [2.71,4.31]:
            k.beam((x,3,3.25),(x,1.91,1.02),.47,'6c8d82',n=8)
            k.beam((x,3,3.25),(6,3,3.25),.47,'6c8d82',n=8)
        k.house(6,4,5,3,3,SLATE,MARBLE,1)
    elif n==75:
        for j in range(4):
            k.drum(0,0,j*.72-.49,7.82-j,.84,STONE if j%2 else MARBLE,n=8)
        k.block(0,0,2.45,6.44,6.44,.72,BRICK)
        k.block(0,0,3.17,5.3,5.3,4.57,MARBLE)
        k.block(0,0,7.74,6.57,6.57,.89,'dab789')
        k.block(0,-2.72,3.95,3.35,.31,2.96,'51736e')
        for j in range(3):k.block(0,-2.92,4.52+j*.77,1.96,.15,.23,BRASS)
        for s in [-1,1]:
            k.bush(s*6,0,.35,1.79)
            k.beam((s*5,-3,.8),(s*5,-3,10.41),.19,BEAM)
            k.block(s*5,-3,6.44,1.86,.31,3.86,WINE,tex='cloth')
            k.block(s*5,-3.15,6.54,1.95,.21,.37,BRASS)
            k.oval(s*5,-3,10.52,.37,.37,.47,BRASS)
        k.column(0,0,8.61,9.14,1.55)
        # A winged bronze sun silhouettes the commemorative column.
        k.drum(0,0,17.66,2.46,.87,INK)
        with k.local(finish='gilt'):
            k.oval(0,0,20.27,1.63,.94,1.82,BRASS,12)
            for s in [-1,1]:
                for j in range(4):
                    k.beam((.83*s,0,19.24+j*.48),(s*(3.37+j*.5),0,19.73+j*1.02),.43,BRASS,.11)
    elif n==76:
        for x,y,h in [(-5,2,9),(4,2,12),(0,-4,6)]:
            k.drum(x,y,-2,4,2,STONE)
            k.drum(x,y,0,3.82,h,OAK,n=14)
            for i in range(12):
                a=pi*i/6
                k.beam((x+3.8*cos(a),y+3.8*sin(a),.31),
                       (x+3.8*cos(a),y+3.8*sin(a),h),.16,BEAM,n=4)
            for z in (1,h-1):k.ring(x,y,z,4.05,.34,.48,BEAM,n=16)
            k.turn((x,y,h),[(4.5,0,BEAM),(4.51,.5,WHEAT),(2.58,2.57,'d47329'),
                    (2.89,2.64,WHEAT),(.64,4.74,'ffcc5e')],16,'reed')
            k.drum(x,y,h+4.57,.43,.89,BEAM,n=8)
            k.opening(x,y-4,0,2,4,True)
        for x in [5.1,6.84]:
            k.beam((x,-5.74,.14),(x,-1.61,11.31),.17,BEAM)
        for i in range(9):
            k.beam((5,-5.62+i*.46,.61+i*1.21),(6.97,-5.62+i*.46,.61+i*1.21),.14,WHEAT)
        for j in range(4):
            k.oval(-5+j%2*1.79,-4+j//2*1.46,1.18,.95,.92,1.49,BONE)
            k.drum(-5+j%2*1.79,-4+j//2*1.46,2.5,.28,.53,BEAM)
    elif n in (132,133):
        preserve_annex(k,n==133)
    else:
        if n==127:
            k.hall(0,2.8,16.8,6.6,6.74,'485065')
            with k.local(finish='gilt'):
                k.dome(0,2.8,10.12,4.15,'b87d38')
            for s in (-1,1):
                k.house(7.37*s,-2.8,4.6,7.7,5.23,'485065',MARBLE,storeys=2)
                with k.local(light=.7):
                    k.oval(4.8*s,-6.43,3.52,.21,.21,.42,'ffd896',8)
            for i,color in enumerate([WINE,'32659d',WHEAT,'38776d']):
                with k.local(-5.35+i*2.84,-6,.23,s=.62):
                    k.flag(0,0,0,8.25,color)
            return
        if n==129:
            k.house(0,1.7,12.3,8.2,7.14,SLATE,'ebc992',storeys=2)
            k.hall(0,-2.42,6.38,3.4,4.2,SLATE)
            k.steps(0,-6,.12,5,3,.34)
            for s in (-1,1):
                for i in range(7):
                    k.drum((3.61+i*.82)*s,-5.86,.2,.12,2.04,INK,n=5)
                k.block(6.1*s,-5.86,1.62,5.41,.2,.26,INK)
            k.flag(-7,-1.8,.32,11,WINE)
            return


IVORY='fff4dd'


def rice_steps(k):
    # Follow one contour with four flooded benches. Stagger each end of
    # the retaining wall rather than stacking a flight of square boxes.
    for j in range(4):
        z=.32+j*.64
        def edge(i,v,lift=0):
            u=(i-7)/7
            x=u*(14.2-1.07*abs(j-1.5))+1.44*sin(j*1.76)
            y=-10.6+(j+v)*4.53+3.54*u*u+1.6*sin(3.4*u+.44*j)
            return (x,y,z+lift)
        for i in range(14):
            a,b=edge(i,0),edge(i+1,0)
            k.face([edge(i,0,-3.4),edge(i+1,0,-3.4),b,a],tint('99734a',k.rng.uniform(.79,1.17)))
            k.face([a,b,edge(i+1,1.13),edge(i,1.13)],['639c85','93b697','669984','a6c8a8'][j],'canvas')
            k.beam(a,b,.32,'9eaf53',n=5)
            for v in (.34,.71):
                x,y,_=edge(i+.41,v)
                with k.local(motion=1):
                    for m in range(6):
                        dx=.63*cos(m*2.4)
                        k.face([(x-.23,y,z-.12),(x+.23,y,z-.12),(x+dx,y+.46*sin(m),z+1.18+.31*cos(i*m))],
                               'e6c751' if j%2 else 'a9bf43','reed')
            if j==3:
                k.face([edge(i,1.13),edge(i+1,1.13),edge(i+1,1.13,-4),edge(i,1.13,-4)],'8d853e')
        for i in (0,14):
            k.face([edge(i,0,-4),edge(i,0),edge(i,1.13),edge(i,1.13,-4)],'91703c')
            k.beam(edge(i,0),edge(i,1.13),.39,'99ae48')
    k.tree(-10,9,1.49,6)
    for i in range(19):
        x=13.01-i*1.5
        y=-10.96+3.54*(x/14.2)**2+1.6*sin(3.4*x/14.2)
        k.stone((x,y,.05),.97,'92914d',.48)
        k.grass(x+.41,y-.23,-.17,1.27)


def open_cut(k):
    # Broken horseshoe benches leave a haul road out of the low side.
    # Survey the same seams on each bench so faults line up through the cut.
    bed='867563'
    steel='434b52'
    safety='e3a030'
    k.bank(17,13,bed,False)
    for j in range(3):
        row=None
        for i in range(15):
            a=-.42+i*.268
            r=9.35+2.49*j+.92*sin(i*2.23)+.78*cos(i*3.48)
            h=.26+(j+1)*(1.38+1.33*sin(a))+.48*sin(i*1.8)
            def at(radius,z):
                return (radius*cos(a),radius*.77*sin(a)+.15,z)
            lip=r+(2.27 if j==2 else 3.04)
            apron=lip+(4.94+1.17*sin(i) if j==2 else .56)
            col=[at(r,-.64),at(r+.64,h*.76),at(r+1,h),at(lip,h+.08),at(apron,-1.59)]
            if row:
                for s,c in enumerate(['706459','b18e6a','c5a87d','98826a']):
                    if s==1 and 5<=i<=9:c='b0623e'
                    k.face([row[s],col[s],col[s+1],row[s+1]],tint(c,.84+.14*cos(i*7+j)),'rock')
            if i in (0,14):
                k.face(col[:4],'78624e','rock')
                k.face([col[0],col[3],col[4]],bed,'rock')
            row=col
    for j in range(20):
        a=j*.208-.46
        r=18.58+1.52*sin(j*3)
        x,y=r*cos(a),r*.79*sin(a)
        k.stone((x,y,-.33),2.43+.61*cos(j),['94826e','72675a','aea085'][j%3],1.34+.85*sin(a))
        if j%3==0:k.bush(x*1.1,y*1.1,-.36,1.17)
    # A shadowed adit with reinforced posts and an ochre safety lintel.
    k.block(-4.7,5.58,.03,6.5,3.6,4.69,'272525')
    for f in (-1,1):
        k.block(-4.7+f*3,3.71,.01,.65,.78,4.96,steel)
        k.beam((-4.7+f*1.21,4,.33),(-6+f*1.21,-8,.29),.14,steel,n=4)
    k.block(-4.7,3.68,4.51,7.3,1.16,.77,safety)
    for j in range(9):
        k.block(-5.83+.13*j,-7.46+1.29*j,.16,3.1,.36,.13,BEAM)
    # Steel winding head, wheel, cables and bracing on the east bench.
    with k.local(7,1,.21):
        for f in (-1,1):
            for s in (-1,1):
                k.beam((f*3.57,s*3.27,0),(f*1.92,s*1.23,15.3),.39,steel,n=4)
            for j in range(3):
                y=f*(3.27-j*.68)
                x=3.57-.55*j
                for s in (-1,1):
                    k.beam((x*s,y,j*5),(-(x-.55)*s,y-f*.68,j*5+5),.19,'9e4933',n=4)
        for j in range(1,4):
            k.block(0,0,5*j,8.66-j,7.6-1.13*j,.52,steel)
            k.block(0,-3.8+.565*j,5*j,8.68-j,.28,.49,safety)
        k.beam((0,-1.96,17.43),(0,1.96,17.43),.58,steel,n=8)
        for i in range(12):
            def rim(j):return (2.44*cos(j*pi/6),-1.48,17.43+2.44*sin(j*pi/6))
            k.beam(rim(i),rim(i+1),.29,'b74828',n=5)
            if i%2==0:k.beam((0,-1.48,17.43),rim(i),.13,steel,n=4)
        k.beam((-.1,-1.48,19.87),(-13,1,5.5),.105,INK,n=4)
    # Belt, corrugated crusher roof and graded ore in the foreground.
    k.house(-11,-.89,7.13,5.38,4.82,'9f4431','b7ad94')
    for f in (-1,1):
        k.beam((6+f,0,10.26),(11+f,-7,2.66),.27,safety,n=4)
    k.face([(5,0,10.29),(7,0,10.29),(12,-7,2.69),(10,-7,2.69)],steel)
    for i in range(11):
        k.stone((10+2.83*cos(i*2.41),-7+1.87*sin(i*2.41),.09),1.76,'554f49',1.26)
    with k.local(-.42,-8.93,.12,-.16):
        k.block(0,0,.71,8.3,3.67,1.29,steel)
        k.block(-1.27,0,1.83,5.68,4.07,1.78,safety,(6.61,4.63))
        for i in range(7):k.stone((-1.31+1.98*cos(i),1.16*sin(i),3.46),.83,'56493d')
        k.block(2.81,0,1.1,2.41,3.66,2.21,safety)
        k.block(2.73,0,3.18,2.24,3.55,1.48,GLASS,(1.71,3.36))
        k.block(2.6,0,4.59,2.7,3.97,.32,safety)
        for x in (-3.12,-.69,2.88):
            k.beam((x,-2.21,1.12),(x,2.21,1.12),1.09,INK,n=9)
            k.beam((x,-2.34,1.12),(x,2.34,1.12),.52,safety,n=8)


def make_part(k,n):
    if 291<=n<=295:installation(k,n)
    elif n in (283,284,33,269,270):crossing(k,n)
    elif n in (267,279):
        with k.local(motion=17):railcar(k,n==279)
    elif n in (64,271):site(k,n)
    elif n==34:
        k.block(0,4,-4,15,8,14,'8c8575',(13,6))
        k.arch(0,0,-1,14,10,3,STONE)
        k.block(0,.98,-1,10,.5,6.2,INK)
        k.beam((0,.61,4),(0,1.12,4),4.94,INK,n=20)
        for s in [-1,1]:
            k.block(s*7,-2,-3,3,6,8,STONE,(2,4))
            k.block(s*7,-2,5,2.5,4.4,.41,BONE)
            with k.local(light=1.6):k.oval(s*5.6,-1.74,4,.38,.3,.47,WHEAT)
        k.block(0,0,9.85,14.4,3.7,.74,STONE)
        for j in range(16):
            def voussoir(i,r):
                a=(j+i)*pi/16
                return (r*cos(a),-1.62,4.06+r*sin(a))
            k.face([voussoir(.04,4.87),voussoir(.96,4.87),voussoir(.96,5.82),voussoir(.04,5.82)],
                   [STONE,'c7ac8b','e0cba6'][j%3],'brick')
        for s in (-1,1):
            for i in range(4):
                k.block(s*5.91,-1.56,i,1.43,.29,.91,'c2aa88' if i%2 else STONE)
            k.block(6.7*s,-3.13,-8,2.7,4.2,9.16,SLATE,(2.4,4))
        k.block(0,-2,-5,10.43,4.7,5.18,SLATE)
        k.block(0,-1.7,8.89,1.34,.54,1.38,BONE,(1.65,.68))
    elif n==18:
        for x,y,h in [(-7,6,9),(6,4,7),(-10,-5,5)]:
            k.turn((x,y,-.4),[(5,0,BEAM),(5,2,WINE),(.44,h,'bc834e')],9,'cloth')
            k.face([(x-2,y-5,.1),(x+2,y-5,.1),(x,y-3.2,h*.54)],INK)
            k.flag(x,y,h-1,4,WINE)
        k.fence([(-13,-9),(-4,-12),(4,-11),(10,-8),(14,-3)])
        k.ring(0,-3,0,3.2,1,.92,STONE)
        with k.local(light=1.8):k.oval(0,-3,1.37,1.6,1.6,2.77,'ff842c')
    elif n in (268,282):
        k.block(0,0,-2,19,6,2.33,STONE)
        if n==282:k.house(-3,0,9,5,5,TILE,STONE,.34)
        else:
            # Iron barrel vault with daylight panels above the platform.
            def arch(x,j):
                a=(j-4)*pi/8
                return x,3.06*sin(a),4.83+1.73*cos(a)
            for j in range(8):
                with k.local(finish='glass' if 2<=j<6 else 'alloy',light=.16 if 2<=j<6 else 0):
                    k.face([arch(-9.5,j),arch(9.5,j),arch(9.5,j+1),arch(-9.5,j+1)],
                           'aec3d1' if 2<=j<6 else SLATE,'canvas')
                for x in (-9.5,-8,-5.5,-3,0,3,5.5,8,9.5):
                    k.beam(arch(x,j),arch(x,j+1),.096,INK,n=5)
            for j in (0,2,4,6,8):
                k.beam(arch(-9.5,j),arch(9.5,j),.118,BRASS if j==4 else SLATE,n=6)
            for x in (-8,-3,3,8):
                k.beam((x,-3,4.83),(x,3,4.83),.14,INK)
                for y in (-2,2):k.beam((x,y,0),(x,y,6.1),.2,SLATE)
            k.block(0,0,.3,5,4.4,4.54,BRICK)
            k.block(0,0,4.84,2.56,1.22,2.65,BRICK)
            for side in [-1,1]:
                k.block(0,side*2.27,.36,1.58,.2,3.24,OAK)
                with k.local(0,side*.61,7.49,pi if side>0 else 0):
                    k.beam((0,-.12,0),(0,.61,0),1.29,BRASS,n=20)
                    with k.local(light=.44):
                        k.beam((0,-.18,0),(0,-.12,0),1.09,BONE,n=20)
                    for dx,dz in [(-.47,.34),(.32,.8)]:
                        k.beam((0,-.21,0),(dx,-.21,dz),.076,INK,n=6)
                for x in [-8,-3,3,8]:
                    for f in [-1,1]:k.beam((x,side*2,3.317),(x+f*1.393,side*2,4.801),.106,OAK)
                    with k.local(light=1.174):k.oval(x,side*2.197,3.869,.206,.21,.41,'ffcc79',10)
                for x in range(-8,9,2):k.block(x,side*2.786,.334,1.757,.188,.047,'f2d295')
                k.block(4.985,side*1.518,.982,2.73,.662,.226,OAK)
                for x in [4.031,5.952]:k.block(x,side*1.518,.334,.184,.521,.668,SLATE)
        for x in (-8,6,8):k.block(x,-1,.28,1.6,1.7,1.52,OAK,tex='wood')
    elif n==272:
        rice_steps(k)
    elif n in (273,274):
        for j in range(5):
            z=.18
            w=34-abs(j-2)*1.37
            y=(j-2)*4.66
            with k.local(motion=24):
                k.block(0,y,-2.62,w,4.67,z+2.95,'a99150')
                k.block(0,y,z+.33,w-.44,4.16,.13,'d9ae4b')
            with k.local(z=z+.46):
                field(k,0,y,w-2,3.61,0,'ffcc48' if j!=2 else 'b9bd51')
        if n==274:
            k.block(-5,-4,1.16,7,4,3,'56874b')
            k.block(-5,-4,4.16,3,4,2.2,GLASS)
            k.block(-5,-4,6.41,4,4.6,.42,WHEAT)
            for x in (-7,-3):k.beam((x,-6.6,1.52),(x,-1.4,1.52),1.46,INK,n=10)
            k.beam((.73,-8,1.62),(.73,0,1.62),1.19,TILE,n=10)
        else:
            for x,y,h in [(11,9,3.6),(8,10,2.86),(12,6,2.5)]:
                k.turn((x,y,-.42),[(1.74,0,'a57331'),(1.6,h*.52,WHEAT),(1.3,h*.60,OAK),
                       (1.48,h*.69,'face68'),(.43,h*1.18,WHEAT)],10,'reed',.14)
    elif n==275:
        k.bank(18,14,'927455',False)
        k.house(-6,4,13,8,6,SLATE,BRICK)
        for s in (-1,1):
            for t in (-1,1):k.beam((7+s*5,t*6,0),(7+s*2,t*2,18),.48,BEAM)
            k.beam((7,s*2.3,17),(7,s*1.8,17),3.3,SLATE,n=16)
        for i in range(5):k.block(7,0,3+i*3,11-i*1.3,11-i*1.3,.42,OAK)
        k.roof(7,0,20.16,7,7,2.4,TILE)
        pile(k,-6,-6)
    elif n==276:open_cut(k)
    elif n==277:
        for x,h in [(-2,8),(1,5)]:
            k.beam((x,0,-1),(x*1.5,0,h),.58,OAK,.31)
            for j in range(9):
                a=j*2.4
                def fan(t,u):
                    return (1.5*x+t*cos(a)-u*sin(a),t*sin(a)+u*cos(a),h+1.51*t-.36*t*t)
                for s in [-1,1]:k.face([fan(0,0),fan(2,.79*s),fan(5,0),fan(2,0)],'98b33c' if j%2 else '589845','leaf')
    elif n==278:
        for i in range(8):
            k.stone((3*cos(i*2.4),2*sin(i*2.4),-.56),2.57-.21*i,'93877b',1.4-i*.09)
    elif n==280:
        for i in range(5):
            x,y,z=i*3.36-7,abs(2-i)*3,1+sin(i)
            with k.local(motion=16):
                for s in (-1,1):k.face([(x,y,z),(x+s*1.3,y-.47,z+.6),(x+2.43*s,y,z+.34),(x,y+1,z)],IVORY)
    elif n==281:
        for x in range(-8,9):k.block(x,0,0,.92,4,.37,OAK,tex='wood')
        for x in (-8,-4,0,4,8):
            for y in [-1.73,1.73]:k.drum(x,y,-4,.34,5,BEAM,n=7)
    else:civil(k,n)
