"""Outfit cards. Key, family, livery, accent, headdress, silhouette, cut."""
from atelier import *
cards={}
def add(family,source,target=cards):
    for line in source.strip().splitlines():
        key,main,trim,hat,prop,coat=line.split()
        target[key]=dict(family=family,main=main,trim=trim,hat=hat,prop=prop,coat=coat)

add('foot',"""
herbalist 4f5739 b59c73 curls basket apron
surgeon 5d2730 b6a78a curls bag apron
fieldmedic 64603e a79068 cap bag medic
envoy 31505a c09d62 curls scroll coat
archer 535538 947042 hood bow tunic
crossbow 354664 8e724d kettle cross brig
musket 704125 c7ad87 cavalier long sash
rifleman 354f70 af8150 cap long coat
slinger cab893 60432f band sling tunic
pikeman 762d25 c6ad77 kettle pole brig
manatarms 67271c c19b5d visor blade mail
infantry 60603d 907a51 helmet long pack
apostle d9c9a1 b38949 curls staff robe
inquisitor 333c58 978058 hood censer robe
skirmisher 505637 855d33 hood pole cape
ranger 726445 95835a brim long cape
specops 545537 777450 goggles long vest
machinegun ac8a58 907b5a kettle team pack
pikeandshot 803126 b89045 morion pole sash
atcrew 797448 8a825c helmet team pack
modernat 696844 878461 helmet team pack
militaryengineer 774b2a b39868 kettle hammer apron
archaeologist b19667 65452b brim scroll safari
naturalist 475335 936a37 brim lens safari
rockband 8a201e b89f65 curls guitar jacket
guru c66b1f e5c78d turban staff robe
warriormonk c97c29 b74d1b bald staff sash
journalist 665349 997747 cap camera jacket
autonomousinfantry 313943 56c1cb robot long robot
qin_crossbow 292a2c 9f2c21 tang cross lamellar
wuju_guard 372e2d b79554 tang blade lamellar
hatamoto_samurai 1b2843 c5a462 kabuto blade lamellar
roman_legion 972d21 d2a457 galea scutum plate
praetorian_guard 452443 bf9550 plume scutum plate
persian_immortal 873a27 d4a14d tiara pole scale
janissary 9f2823 cba85c bork upright coat
zulu_impi 653826 d2b480 feather oval fringe
warakaq 923722 ba9553 band sling poncho
great_person 563e55 c29c66 hood staff robe
""")
add('ride',"""
knight 253b58 c89b58 visor blade mail
courser 2c454c b38547 sallet none brig
cuirassier 20345a d2a948 casque none plate
cavalry 233249 d6ad5a cap blade coat
camelrider 33284d c39649 turban blade robe
han_cavalry 902718 ca9748 tang pole lamellar
xuanjia_knight 262729 94291b tang pole lamellar
hetairoi 922b22 cda547 casque pole scale
mamluk_knight 185439 c29a5c turban blade mail
keshig 643527 b78951 fur bow lamellar
mandekalu_cavalry 382953 d49933 casque pole scale
cossack 203851 ca3328 fur pole sash
""")
add('elephant',"""
dharma_elephant b55a21 fadc69 turban none robe
maurya_war_elephant 286655 efbe4e tiara none scale
""")
add('chariot',"""
heavychariot 864326 ecbe63 kettle none tunic
scythed_chariot 214b72 eebe52 tiara none scale
maryannu_chariot 168292 e4ad41 band none tunic
""")
add('fleet',"""
frigate 344563 c59745 sail 3 tall
destroyer 536676 d3dee1 steel 2 naval
battleship 586376 b94233 steel 3 naval
missilecruiser 637888 3dbace radar 4 naval
assaultship 65737a e1ba49 deck 2 naval
submarine 40505a c67a39 sub 1 naval
nuclearsubmarine 202e41 6cabb5 sub 2 naval
quadrireme 6d2828 e6bc6a oar 4 stripe
caravel 226683 d44939 lateen 2 cross
privateer 28222b c38849 sail 2 black
ironclad 43434e ad6d3c funnel 1 naval
aircraftcarrier 516476 eabf69 deck 3 naval
athenian_trireme 256ca1 efc877 oar 3 owl
ptolemaic_flagship 683569 f9c555 oar 5 sun
punt_expedition_ship 2b9683 f0c552 reed 1 sun
sea_dog 9e3130 f1bd67 sail 4 cross
great_admiral 234c7b f3c66b lateen 3 stripe
""")
add('air',"""
bomber 615f42 eac25c quad 4 round
drone ded7c5 ea6634 copter 4 flat
observationdrone 506675 4ae4f5 copter 4 flat
helicopter 455c46 d59d4b rotor 1 round
fighter 666444 dfc368 monoplane 1 round
jetfighter 657a90 ebaf48 jet 2 flat
stealthfighter 354259 4fcef2 wedge 1 flat
stealthbomber 2b3544 b6554a wing 2 flat
swarmdrone d5ccae 5de2f5 swarm 4 flat
""")
add('works',"""
ambulance eadfc8 b32c30 truck medic modern
catapult 854932 cf892b timber arm ancient
trebuchet 834628 f7bd66 timber sling medieval
cannon 314652 b5964d cart barrel early
tank 656742 bc8b47 tracks turret early
bombard 764029 c39750 cart bronze medieval
artillery 54583f a0aa76 cart heavy early
mechanized 646341 b9a267 wheeled turret modern
modernarmor 566848 c3b674 tracks turret modern
rocketartillery 305750 d7ac64 truck rack modern
batteringram 6a3428 d4aa56 timber ram ancient
siegetower 6f3925 a8392a timber tower medieval
balloon c58238 ece3ba fabric basket early
giantdeathrobot 33415c 35ddf3 robot giant future
antiair 59624b d7b876 cart double early
sam 486556 cc8649 tracks rack modern
hwacha 9e2b29 e4ab4e timber rack medieval
""")

visitors={}
add('foot',"""
visitor_general 821316 d09b54 galea scroll scale
visitor_engineer ac692a dec390 turban plans coat
visitor_merchant 861f1a daab58 turban ledger robe
visitor_writer 354464 b48d56 knot script robe
visitor_artist 9c3520 cfa64f curls palette robe
visitor_musician 3e472a c69956 cavalier lute coat
visitor_scientist 275663 c2a661 curls sphere robe
visitor_scientist_renaissance 54272c bc8c49 beret scroll coat
visitor_scientist_modern d6d0c6 475468 curls book coat
""",visitors)
