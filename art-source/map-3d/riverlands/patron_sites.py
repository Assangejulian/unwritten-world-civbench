"""Patron improvements in the same units as the Riverlands farm plots."""
from atelier import BRASS, MARBLE, TILE, STONE, OAK, WHEAT, BRICK, tint

PATRONS = {
    401: ('cahokia_mound', '卡霍基亚土墩'),
    402: ('moai', '摩艾石像'),
    403: ('colossal_head', '巨石头像'),
    404: ('alcazar', '阿尔卡萨堡'),
    405: ('mahavihara', '摩诃维哈拉'),
    406: ('trading_dome', '商贸圆顶'),
}


def mound(k):
    # Earthen terraces, timber palisade, south ramp and thatched council house.
    k.bank(20,17,'9a853d',False)
    for i in range(3):
        w,d=32-i*6,25-i*5
        k.block(0,1,i*2.1,w,d,2.12,'987347',(w-4,d-3))
        k.block(0,1,i*2.1+2,w-4,d-3,.28,'8d983c')
    k.steps(0,-15,.12,6.7,13,.49)
    for side in (-1,1):
        for i in range(12):
            k.drum(side*7, i*.85-3.5,6.35,.22,1.55,OAK,.13,6)
        k.house(side*12,-7,4.6,4.4,2.9,WHEAT,'c38251',2.3)
    k.house(0,2,10,6,3.4,WHEAT,'c86843',6.4)
    k.flag(-6,-3,6.4,6,'aa4426')


def effigy(k,stone,olmec):
    dark=tint(stone,.45)
    light=tint(stone,1.21)
    if olmec:
        # Heavy helmet, wide nose, ear discs and cheek guards.
        k.turn((0,0,.1),[(6,0,dark),(7,1,stone),(7.3,8,stone),(6.8,11,stone),(3,12,light)],14,'rock',stretch=(1,.87))
        k.turn((0,0,9.6),[(7.6,0,dark),(7.65,.6,light),(7.6,1.2,stone),(6.8,3.9,stone),(4.6,5.7,light),(2,6.6,light)],16,'rock',stretch=(1,.9))
        for j in (-1,1):
            k.oval(j*2.54,-5.76,7.3,1.99,.6,.92,dark)
            k.block(j*2.45,-5.85,8.2,4.5,1.9,1.24,light,(4,1.36))
            k.block(j*5.59,-3.9,1.2,1.23,1.8,8.4,light)
            k.oval(j*6.6,-2.5,6,1.45,1.52,2.23,stone)
            k.oval(j*6.83,-3.45,6,1,.83,1.4,dark)
        k.block(0,-6.32,4.93,4.35,3.25,3.55,light,(1.92,1.8))
        k.oval(0,-6.14,3.16,3.69,1.23,1.49,light)
        k.block(0,-7.34,3.1,5.13,.26,.37,dark)
    else:
        k.block(0,0,0,6.3,4.7,5.2,stone,(4.02,3.16),'rock')
        k.block(0,-.58,4.03,3.3,3.47,8.84,stone,(4.77,4.22),'rock')
        k.block(0,-1,4,3.45,3.95,1.67,light,(3.27,3.71))
        for j in (-1,1):
            k.block(j*2.02,-.4,6,.64,1.28,5.15,light)
            k.block(j*1.03,-2.68,9.1,1.62,.48,.86,dark)
        k.block(0,-2.46,9.95,4.75,1.86,1.02,light,(4.52,1.51))
        k.block(0,-3,7,1.52,2.09,3.29,light,(.72,1.18))
        k.block(0,-2.72,5.79,2.32,.37,.23,dark)


def patron_site(k,number):
    if number==401:
        mound(k)
        return
    k.bank(18,14,'a58956',False)
    if number==402:
        k.block(0,0,0,29,7.8,1.69,'595143',(26,7.2),'rock')
        for i,scale in enumerate((.81,1.04,1.24,.94)):
            with k.local(-9.6+6.38*i,0,1.5,(i-1)*.057,scale):
                effigy(k,('79746b','958978','857468','726e63')[i],False)
                if i==2:k.drum(0,-.47,12.73,2.54,2.56,'a04730',2.23,11)
        for i in range(8):k.stone((-11+i*2.89,-4,.32),1.15,'605344')
    elif number==403:
        effigy(k,'786c5c',True)
        for x,y in ((-10,2),(9,6),(-9,6)):
            k.tree(x,y,0,9)
            k.bush(x+2,y-3,.3,2.78)
        for i in range(9):k.stone((-9+i*2.25,-9,.23),.98,'8b805d')
    elif number==404:
        # Red sandstone enclosure, open courtyard, blue water and high keep.
        k.block(0,0,0,23,19,1.1,'b2906b')
        k.block(0,0,1.1,7,4,.3,'4b9b99')
        k.house(0,5.7,14,4.5,5,TILE,'cc9967',1)
        for j in (-1,1):
            k.block(j*9,0,1,2.4,16,5.2,'b57550',tex='brick')
            k.block(j*5.8,-7,1,6.2,2.1,4.6,'c08259',tex='brick')
            for s in (-1,1):
                x,y=j*9,s*7
                h=13 if j==s==1 else 8.6
                k.block(x,y,1,5.6,5.5,h,'c5865c',(5,5),'brick')
                k.block(x,y,h+1,5.43,5.43,.59,'edc087')
                for v in (-2,0,2):
                    for z in (-2,2):k.block(x+v,y+z,h+1.5,1.12,1.2,1.36,'d29366')
                for v in (-1,1):k.block(x+v,y-2.6,h-2,.55,.3,1.86,'512c29')
            k.cypress(j*5,-1,1,7)
        k.arch(0,-7,1,6,5,2.3,'edba76')
        k.flag(9,7,14,6,'941e25')
    elif number==405:
        # Brick vihara, monastic cells and stepped votive stupas.
        k.block(0,1,0,21,18,1.55,'ae5936',tex='brick')
        k.steps(0,-11,0,5,4,.43)
        for j in (-1,1):
            for v in (-4,0,4):
                k.block(8.4*j,v,1.56,3.4,3.9,3.9,BRICK,tex='brick')
                k.block(8.4*j,v,5.42,3.9,4.2,.51,'ecae62')
            for v in (-1,1):
                with k.local(j*5.4,v*5.54,1.56,s=.43):
                    stupa(k)
        with k.local(0,.83,1.56):stupa(k)
    elif number==406:
        # Four tiled gateways around the covered crossing of a caravan market.
        k.drum(0,0,0,9.56,5.7,'cb965c',n=8)
        k.dome(0,0,5.7,6.3,'19879c')
        for i in range(4):
            with k.local(angle=i*1.57079633):
                k.arch(0,-9,0,8.3,7.69,3.73,'36758b')
                k.block(0,-8.9,7.85,8.57,4.21,.76,'f1c979')
                k.block(0,-9,8.6,8.52,4,1.14,'275587')
                k.block(0,-9,9.78,8.73,4.4,.4,BRASS)
                k.block(7,-7,0,5,5,4.3,'d9a15e')
                k.dome(7,-7,4.3,2.27,'298c91')
                for j in (-1,1):k.drum(j*3.88,-11,0,.42,8.69,MARBLE,n=7)


def stupa(k):
    for i in range(4):
        w=10-i*1.15
        k.block(0,0,i*1.3,w,w,1.35,'b75233',(w-.49,w-.49),'brick')
        k.block(0,0,i*1.3+1.23,w+.25,w+.25,.28,'e9a05d')
    k.drum(0,0,5.27,3.93,1.8,'9e4f33',n=16)
    k.dome(0,0,7,3.4,'eab268')
    for i in range(4):k.drum(0,0,11+i*.69,1.8-.36*i,.37,BRASS,n=10)
