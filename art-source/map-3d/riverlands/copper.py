"""Liberty Enlightening the World. The draped figure and flame are lofted, not primitives."""
from math import cos, pi, sin, tau

from atelier import BRASS, tint
from sculpture import anatomy, portrait, ridge, sweep

SEA='69b99f'
LIGHT='95d4b5'
OXIDE='347b70'


def loft(k,rings,n,shape):
    previous=None
    for j,(x,y,z,w,d) in enumerate(rings):
        row=[]
        for i in range(n+1):
            a=tau*i/n
            dx,dy,dz,color=shape(a,j)
            row.append(k.point((x+w*cos(a)+dx,y+d*sin(a)+dy,z+dz),color,i/n,j/(len(rings)-1),'canvas'))
        if previous:k.strip(previous,row)
        else:k.faces.append(tuple(reversed(row[:-1])))
        previous=row
    k.faces.append(tuple(row[:-1]))


def robe(k):
    # 0.45 model units per metre, measured from sandal to cranium. The
    # tunic shows below the asymmetric hem of the heavy outer palla.
    sections=[(.042,-.09,.11,2.543,1.893),(.206,-.072,.121,2.476,1.858),
              (.566,-.058,.136,2.41,1.779),(1.648,-.021,.181,2.295,1.741),
              (3.29,.036,.171,2.264,1.616),(4.682,.062,.079,2.19,1.579),
              (6.316,.108,.022,2.244,1.618),(7.64,.091,0,2.231,1.592),
              (8.634,.021,0,2.113,1.471),(9.326,-.029,0,2.048,1.422),
              (10.274,-.071,-.089,2.092,1.517),(11.206,-.094,-.128,2.174,1.532),
              (11.769,-.166,0,2.174,1.292),(12.103,-.138,.02,1.857,1.132),
              (12.401,-.051,.044,1.217,.863),(12.464,0,.046,.691,.588)]
    def pleat(a,z,u,v):
        f=z/12.46
        theta=a+.336*f+.094*sin(3*a+f*5)
        fold=cos(theta*18)+.39*sin(13*theta)+.33*sin(29*theta)
        return (.113-.062*f)*fold,.092*(1-f)**4*(1+sin(a*5))-.27*u*f**5,.91+.117*fold
    anatomy(k,sections,SEA,pleat,108)
    for side in [-1,1]:
        k.oval(.79*side,-.676*side,.26,.54,1.291,.31,SEA,12)
        for i in range(5):
            k.oval(.79*side+(i-2)*.15,-.676*side-1.162,.16,.097,.231,.118,LIGHT)
    k.turn((0,0,11.87),[(.966,0,SEA),(.654,.68,SEA),(.59,1.196,SEA),(.684,1.65,LIGHT)],28)
    def mantle(a,f):
        u,v=sin(a),cos(a)
        low=2.951+1.932*u+.594*sin(a*3)-.27*v
        high=10.36+1.86*u-1.262*v+.304*sin(a*2)
        z=low+(high-low)*f
        t=a-.596*f+.124*sin(a*2)
        folds=.141*cos(8*t)+.076*sin(13*t)+.046*cos(22*t)
        radius=2.441+folds+.174*(1-f)-.162*f+.046*sin(3*z+5*a)
        return (radius*u,-(.753*radius+.137)*v,z+.164*cos(6*t)),folds
    previous=None
    for j in range(27):
        row=[]
        for i in range(97):
            pos,fold=mantle(tau*i/96,j/26)
            row.append(k.point(pos,tint(SEA,.96+fold+.077*(j==0)),i/96*.12,j/26,'canvas'))
        if previous:k.strip(previous,row)
        previous=row
    ridge(k,[mantle(-2.319+i*.061,0)[0] for i in range(72)],.054,LIGHT)
    # Diagonal folds converge on the clasp over her left shoulder.
    previous=None
    selvedge=[]
    for j in range(41):
        t=j/40
        row=[]
        for i in range(41):
            f=i/40
            a=-2.204+3.036*f
            fold=.126*cos(6*pi*t+f)+.068*cos(11*pi*t-2*f)
            high=8.334+4.168*f-.932*sin(pi*f)
            z=high-(3.852-2.277*f)*t
            r=2.564+fold-.554*f**6+.083*sin(f*6)
            xyz=(r*sin(a),-(.79*r+.122)*cos(a),z)
            row.append(k.point(xyz,tint(SEA,.994+fold),.22+f*.046,t,'canvas'))
            if j==0:selvedge.append(xyz)
        if previous:k.strip(row,previous)
        previous=row
    ridge(k,selvedge,.091,'89ccb0',9)
    for j in range(6):
        x=-1.427+j*.336
        ridge(k,[(x*.47,-.492,12.649),(x*.761,-1.029,12.141),
                 (x,-1.619+.17*x*x,11.324),(x-.141,-1.612+.146*x*x,10.741),
                 (x-.367,-1.433,9.431)],.098 if j%2 else .13,SEA,8)
    for i in range(4):
        x=1.107+.278*i
        ridge(k,[(1.075,-1.064,12.282),(x-.151,-1.403,11.52),(x,-1.371,10.25),
                 (x+.16,-1.506,8.611),(x-.146,-1.559,6.222),(.821+.342*i,-1.42,4.772)],.094,SEA)
    k.oval(1.211,-1.039,12.163,.278,.278,.236,LIGHT,14)


def diadem(k):
    # NPS: width 3.05 m; chin to cranium 5.26 m. Hair and crown sit
    # outside those measurements. Seven tapered blades, not round spikes.
    first=len(k.points)
    with k.local(s=1.141):
        portrait(k,'liberty','79bba8',-.056)
    for i in range(first,len(k.points)):
        x,y,z=k.points[i]
        k.points[i]=(x*.822,y-.124,z+14.028)
    for s in (-1,1):
        for j in range(7):
            ridge(k,[(s*.392,-.656+j*.083,14.808),(s*.756,-.423+j*.124,14.288),
                     (s*.798,-.053+j*.122,13.888),(s*.869,.063+j*.115,13.432),
                     (s*.907,.267+j*.093,12.672),(s*1.194,.311+j*.071,11.987)],
                  .128,tint(SEA,.91+j*.028),8)
    k.oval(0,.116,14.58,.913,.944,.728,SEA,22)
    k.drum(0,0,14.61,.979,.332,'225e58',.973,48)
    for i in range(25):
        with k.local(angle=tau*i/25):
            k.block(0,-.994,14.62,.071,.092,.365,LIGHT)
    for z in (14.569,14.927):k.ring(0,0,z,1.038,.174,.08,SEA,n=48)
    k.oval(0,0,14.931,.958,.988,.424,SEA,20)
    for j in range(-3,4):
        a=j*.485
        u,v=sin(a),cos(a)
        tip=(2.96*u,-.158*v,14.75+2.462*v)
        root=(.814*u,-.719*v,14.73+.123*v)
        for s in (-1,1):
            corner=(1.042*u+.137*v*s,-.697*v,14.772+.373*v-.145*s*u)
            for t in (-1,1):
                mid=(1.174*u,-.672*v+.079*t,14.775+.557*v)
                k.face([root,corner,tip,mid] if s*t>0 else [root,mid,tip,corner],
                       '88ccaf' if s>0 else SEA,'canvas')


def torch(k):
    k.turn((0,0,16.79),[(.36,0,OXIDE),(.46,.24,SEA),(.32,.61,SEA),(.31,1.87,LIGHT),
           (.45,2.09,OXIDE),(.52,2.63,SEA),(.99,3.1,LIGHT),(1.01,3.29,OXIDE),
           (.64,3.47,SEA),(.84,3.79,BRASS)],28)
    for z,r,c in [(18.83,.5,BRASS),(19.21,.57,LIGHT),(19.95,1.09,SEA),(20.48,1.04,BRASS)]:
        k.ring(0,0,z,r,.095,.105,c,n=36)
    for i in range(18):
        with k.local(angle=i*tau/18):
            k.drum(0,1,20,.043,.51,SEA,n=6)
            k.beam((0,.47,19.39),(0,1,19.95),.051,BRASS,n=5)
    with k.local(light=.62,finish='gilt'):
        for i in range(6):
            with k.local(angle=i*tau/6):
                def flame(a,j):
                    return .028*sin(3*a+j),0,0,['de681b','ee881b','ffb326','ffd95a','fff3ad'][j]
                rise=2.16 if i==0 else 1.02+.48*cos(i*5)
                loft(k,[(0,.34,20.5,.29,.34),(0,.53,20.94,.45,.49),(.09,.45,21.03+rise*.27,.39,.39),
                        (.3,.23,21.07+rise*.68,.22,.23),(.23,.03,21.23+rise,.021,.02)],10,flame)


def tablet(k):
    # Raised Roman lettering on the narrow, tilted tabula ansata.
    k.block(0,0,0,1.863,.275,3.236,'397e71')
    k.block(0,-.142,.074,1.715,.046,3.088,'478c80')
    strokes={'J':['02','25876'],'U':['0367852'],'L':['0368'],'Y':['042','47'],
             'I':['02','17','68'],'V':['072'],'M':['60428'],'D':['601576'],
             'C':['2103678'],'X':['08','26']}
    for j,line in enumerate(['JULY','IV','MDCC','LXXVI']):
        for n,ch in enumerate(line):
            x=(n-(len(line)-1)/2)*.279
            def p(index):
                v=int(index)
                return (x+.103*(v%3-1),-.174,2.854-j*.417-.17*(v//3))
            for stroke in strokes[ch]:
                for a,b in zip(stroke,stroke[1:]):k.beam(p(a),p(b),.024,'b0dfbd',n=5)
    for j in range(4):
        z=.575+j*.202
        sweep(k,[(1.033,.11,z,.124,.115),(.98,-.166,z+.033,.133,.116),
                 (.805,-.241,z+.022,.118,.101),(.538+.041*abs(j-2),-.214,z-.036,.084,.081)],LIGHT,10)


def liberty(k):
    # Fort Wood, granite plinth, observation deck and recessed colonnade.
    for z,w,h,top,c in [(1.21,10,.53,9.8,'d1bca5'),(1.73,9.21,1.16,8.64,'a88c75'),
                        (2.87,8.92,.38,8.92,'eddecb'),(3.24,7.93,4.93,6.09,'bb9d7e'),
                        (7.98,6.6,.51,6.6,'f0d9b7'),(8.49,5.65,2.55,5.54,'7e654e'),
                        (10.86,7.21,.41,7.48,'ddc8a8'),(11.27,6.4,.59,6.07,'b29880'),
                        (11.86,5.75,.49,5.75,'e5d9c5')]:
        k.block(0,0,z,w,w,h,c,(top,top),tex='brick')
    for i in range(4):
        with k.local(angle=i*pi/2):
            for j in range(-3,4):
                k.block(.905*j,-2.95,8.41,.37,.66,2.51,'e3c6a6')
                k.block(.905*j,-2.98,10.49,.56,.74,.28,'f4e4cc')
            for j in range(-2,3):
                k.block(j*1.45,-4.38,1.98,.71,.36,.68,'604f48')
            for j in range(4):
                w=7.93-j*.462
                k.block(0,-w*.5,3.33+1.22*j,w,.064,.053,'c4af99')
            k.block(0,-3.68,4.41,1.55,.31,1.88,'614e42')
            for s in (-1,1):k.block(.81*s,-3.69,4.36,.19,.36,2.04,'dac5aa')
            k.block(0,-3.67,6.26,2.16,.49,.34,'e2caad')
            for j in range(20):k.drum(j*.372-3.54,-3.51,11.22,.033,.46,'605550',n=4)
            k.block(0,-3.51,11.66,7.17,.074,.068,'877960')
            for s in [-1,1]:
                k.block(s*2.9,-3.18,4.73,.4,.73,3.23,'d7bd9d')
                with k.local(light=.63):k.oval(s*3.17,-3.27,8.43,.11,.11,.155,'ffb24a')
    k.drum(0,0,12.31,2.809,.596,OXIDE,n=40)
    k.ring(0,0,12.781,2.84,.262,.126,SEA,n=44)
    with k.local(z=12.893,angle=.383,finish='patina'):
        robe(k)
        diadem(k)
        # The right arm rises almost vertically through an open bell sleeve.
        sweep(k,[(-1.734,0,11.352,.806,.852),(-2.085,0,12.123,.755,.734),
                 (-2.254,-.059,13.73,.578,.561),(-2.317,-.118,14.231,.558,.49),
                 (-2.375,-.183,14.912,.562,.529),(-2.438,-.234,15.861,.441,.409),
                 (-2.496,-.319,16.859,.344,.313),(-2.518,-.394,17.572,.413,.398)],SEA,26)
        def sleeve(a,z,u,v):
            fold=cos(9*a+z)
            return .076*fold,.632*u+.147*v,.964+.085*fold
        anatomy(k,[(9.767,-1.778,.057,.648,.674),(10.741,-1.897,.045,.981,.936),
                   (11.638,-2.052,.022,1.036,1.014),(12.267,-2.126,.016,1.162,1.156),
                   (12.789,-2.281,0,.979,1.04),(12.942,-2.321,0,.909,.985),
                   (12.976,-2.307,0,.784,.859),(12.356,-2.23,0,.721,.706)],SEA,sleeve,40)
        for j in range(3):
            ridge(k,[(-1.24,-.852,13.327-j*.368),(-1.756,-1.062,12.258-j*.458),
                     (-2.236,-1.145,11.892-j*.421),(-2.606,-1.051,11.661-j*.37),
                     (-2.896,-.861,11.736-j*.29),(-3.114,-.577,11.972-j*.228),
                     (-3.032,.321,12.182-j*.173)],.167,SEA)
        k.oval(-2.48,-.421,17.26,.492,.521,.857,SEA,16)
        with k.local(-2.546,-.566,2.013,s=.8):torch(k)
        for j in range(4):
            z=16.97+.245*j
            sweep(k,[(-2.826,-.459,z,.126,.141),(-2.947,-.763,z,.144,.15),
                     (-2.664,-.963,z,.137,.15),(-2.354,-.924,z-.01,.107,.119)],LIGHT,10)
        ridge(k,[(-2.091,-.378,17.179),(-2.012,-.694,17.31),(-2.203,-.933,17.679),
                 (-2.346,-.881,17.866)],.161,SEA,10)
        anatomy(k,[(7.201,2.507,.127,.442,.568),(7.584,2.594,.045,.597,.796),
                   (8.766,2.523,-.114,.795,.937),(9.422,2.422,-.038,.851,.981),
                   (10.562,2.069,.012,.819,.964),(11.655,1.754,0,.699,.864),
                   (12.163,1.443,-.071,.468,.541)],SEA,lambda a,z,u,v:
                (.063*cos(13*a+z),.414*v,.926+.089*cos(13*a+z)),36)
        sweep(k,[(2.547,.122,8.436,.513,.53),(2.791,-.334,8.76,.534,.509),
                 (3.191,-1.114,9.282,.473,.471),(3.557,-1.284,9.13,.388,.396),
                 (3.656,-1.192,8.686,.334,.316)],SEA)
        with k.local(2.426,-1.78,8.217,angle=.411):
            first=len(k.points)
            tablet(k)
            for i in range(first,len(k.points)):
                x,y,z=k.points[i]
                k.points[i]=(x*cos(.432)+z*sin(.432),y,z*cos(.432)-x*sin(.432))
