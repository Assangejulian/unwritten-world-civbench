"""Hand shapes in a common wrist frame, plus continuous soft tissue at the elbow."""
from atelier import *

def open_wrist(s,base):
    # The last palm ring will share the first forearm ring. Omit the hidden
    # cap so skin normals and the baked light stay continuous across the seam.
    s.faces.pop(-2)
    count=10 if s.low else 32
    for i in range(base,base+2*count):
        brightness=.78 if i<base+count else .92
        s.colors[i]=tuple(min(65535,round(c/brightness)) for c in s.colors[i])
        s.surface[i]=38
    return base

def forearm_plane(x,y,z,center,amount):
    # The forearm slopes forward in bind space. A horizontal section cuts
    # through the radius at an angle and pinches on a straightened arm.
    angle=.663*amount
    depth=(z-center)*(1-.074*amount)
    return x,y+depth*sin(angle),center+depth*cos(angle)

def leg(s,f,x,skin):
    """A continuous ankle, calf, knee and thigh. Flexion rolls round the kneecap."""
    full=s.key in ('zulu_impi','roman_legion')
    rings=[(.281,.225,.274,.034),(.448,.265,.282,-.012),(.584,.279,.315,-.044),
           (.683,.262,.289,-.061),(.821,.253,.291,-.069),(.974,.271,.315,-.075),
           (1.211,.306,.332,-.083),(1.422,.337,.364,-.094),(1.608,.354,.389,-.096),
           (1.778,.343,.379,-.083),(1.921,.324,.353,-.052),(2.084,.301,.321,-.011),
           (2.194,.297,.321,.019),(2.281,.309,.333,.046),(2.389,.327,.349,.062),
           (2.448,.342,.363,.086),(2.531,.349,.377,.072),(2.636,.343,.372,.058),
           (2.713,.337,.364,.049),(2.803,.349,.389,.052),(2.913,.373,.407,.066),
           (3.136,.401,.441,.048),(3.313,.429,.459,.014),(3.57,.434,.493,-.017),
           (3.821,.442,.502,-.041),(4.261,.439,.502,-.03),(4.469,.413,.449,-.02)]
    def sculpt(q,y):
        side=f*cos(q)
        front=sin(q)
        def bell(v,w):return math.exp(-((y-v)/w)**2)
        # Bias the head of the calf to the inside and its outside belly a little higher.
        calf=bell(1.701+.133*side,.338)
        gastroc=calf*(.526-.454*front)*(.817-.209*side)
        tibia=bell(1.683,.623)*max(0,front-.134*side)**12
        tendon=bell(1.131,.476)*max(0,-front)**7
        patella=bell(2.537,.169)*max(0,front)**5
        ham=bell(2.523,.093)*max(0,-front)**2
        medial=bell(2.989,.231)*max(0,.627*front-.783*side)**4
        quad=bell(3.429,.44)*max(0,.817*front+.577*side)**6
        ankle=bell(.599-.067*side,.102)*side**4
        shine=.149*tibia+.188*gastroc+.229*medial+.132*quad+.368*patella
        shine-=.116*ham+.187*bell(2.316,.118)*max(0,front)**5+.12*tendon
        crease=bell(2.673-.161*side,.066)*max(0,front)**4
        bump=.068*gastroc+.029*tibia+.033*tendon+.076*patella-.039*ham
        bump+=.048*medial+.054*quad+.055*ankle-.018*crease
        return bump,shine-.199*crease
    def form(px,y,z,q,j):
        bump,_=sculpt(q,y)
        stretch=max(0,y-2.798)*.048
        side=f*cos(q)
        inner=max(0,-side)**4
        narrow=inner*min(1,max(0,(y-3.061)*.942))*(.16 if full else .087)
        return (px+cos(q)*bump+f*(narrow-stretch),y,z+sin(q)*bump)
    start=len(s.xyz)
    if s.low:rings=[r for i,r in enumerate(rings) if i not in (1,3,5,7,9,10,13,15,17,20,22,24)]
    s.loft([(y,w*(1.062 if full else 1),d*(1.056 if full else 1),z,x) for y,w,d,z in rings],skin,
           39,warp=form)
    stride=(len(s.xyz)-start)//len(rings)
    for index in range(start,len(s.xyz)):
        j,k=divmod(index-start,stride)
        y=rings[j][0]
        q=k*tau/stride
        _,shade=sculpt(q,y)
        side=f*cos(q)
        patina=.918+.098*side+.048*sin(3*q-2.412*y)
        s.colors[index]=tuple(min(65535,round(c*(patina+shade))) for c in s.colors[index])
        s.surface[index]=38
        t=min(1,max(0,.5+(y-2.528)/(.631+.237*sin(q))))
        w=round(255*t*t*(3-2*t))
        s.weights[index]=(255-w,w,0,0)

def coat_arm(s,h,f,ax,cloth):
    """One continuous outer sleeve between the folded cuff and shoulder."""
    blue=s.key=='rifleman'
    s.joint('elbow'+h,'arm'+h,(ax,5.92,0))
    rows=[(5.023,.183,.179,.764,1.635),(5.093,.224,.213,.712,1.624),
          (5.169,.271,.253,.628,1.61),(5.377,.319,.295,.451,1.581),
          (5.458,.349,.338,.383,1.559),(5.542,.349,.348,.322,1.549),
          (5.618,.398,.384,.274,1.538),(5.709,.389,.393,.187,1.515),
          (5.795,.424,.414,.118,1.498),(5.901,.439,.428,.053,1.482),
          (6.021,.421,.427,.009,1.463),(6.146,.433,.458,-.036,1.456),
          (6.275,.471,.481,-.051,1.448),(6.491,.486,.498,-.043,1.436),
          (6.736,.467,.501,-.023,1.406),(6.981,.488,.536,-.011,1.342),
          (7.207,.519,.542,.005,1.292),(7.411,.441,.488,.031,1.254),
          (7.557,.322,.368,.028,1.201),(7.647,.184,.173,.019,1.166)]
    def wrinkle(x,y,z,q,j):
        d=z-rows[j][3]
        fan=math.exp(-((y-5.997)/.348)**2)
        swirl=.113*cos(2*q-.369*j)*fan+.023*sin(3*q+.371*j)
        t=max(0,min(1,(6.265-y)/.834))
        if s.key in ('machinegun','modernat','atcrew','assistant','pikeandshot'):
            roll=1.083+.046*sin(2*q+1.217*j)
            centre=f*rows[j][4]
            x=centre+(x-centre)*roll
            z+=d*(roll-1)
            swirl+=.036*sin(3*q+.361*j)
        return x,y+(.081+.551*t)*d+swirl,z-(.176*t)*d+.023*cos(q*3+j*.451)*fan
    base=len(s.xyz)
    weights=(0,0,0,0,0,.031,.082,.147,.264,.458,.674,.808,.951)
    count=36
    s.loft([(y,w,d,z,x*f) for y,w,d,z,x in rows],cloth,count,.019,wrinkle,
           blend=lambda j:weights[j] if j<len(weights) else 1)
    count=count//3 if s.low else count
    for i in range(base+14*count,len(s.xyz)):
        j=(i-base)//count
        w=round(255*(.021,.104,.218,.427,.753,.917)[j-14])
        s.joints[i]=(s.bones['arm'+h][2],s.bones['chest'][2],0,0)
        s.weights[i]=(255-w,w,0,0)
    if s.key in ('journalist','reporter'):
        # Separate the linen edge and a folded cuff. Keep the watch strap
        # on the outside of the wrist when the microphone is lifted.
        def cuff(x,y,z,q,j):
            v=z-(.733,.704,.551,.517,.498)[j]
            return x,y+.628*v,z-.208*v
        shade=tint(cloth,.929)
        s.loft([(5.076,.242,.241,.733,1.628*f),(5.117,.267,.258,.704,1.619*f),
                (5.269,.319,.311,.551,1.609*f),(5.305,.324,.311,.517,1.602*f),
                (5.32,.31,.29,.498,1.599*f)],shade,32,.006,cuff)
        def linen(x,y,z,q,j):
            v=z-(.774,.752,.697)[j]
            return x,y+.63*v,z-.226*v
        s.loft([(5.042,.202,.193,.774,1.636*f),(5.063,.228,.216,.752,1.632*f),
                (5.127,.237,.221,.697,1.616*f)],'ded1b8',30,.006,linen)
        for i in range(1 if s.key=='reporter' else 2):
            s.orb(((1.87+.022*i)*f,5.166+.083*i,.665-.079*i),(.036,.045,.042),'513529',10)
        if (s.key=='reporter')==(h=='L'):
            # Pull the cuff back from the palm while keeping the inner wrist covered.
            for i in range(base,len(s.xyz)):
                p=(V(vec(s.xyz[i]))-s.origin)/s.size
                t=min(1,max(0,(5.576-p.y+.701*(p.z-.723))/.567))
                p.y+=.164*t
                p.z-=.126*t
                s.xyz[i]=blender(s.origin+p*s.size)
    if s.key in ('machinegun','modernat','atcrew','assistant','pikeandshot'):
        def tuck(x,y,z,q,j):
            v=z-(.698,.663,.527,.481,.398)[j]
            return x,y+.663*v+.024*cos(q*3+.62*j),z-.18*v
        s.loft([(5.123,.239,.246,.698,1.613*f),(5.162,.27,.261,.663,1.608*f),
                (5.291,.351,.329,.527,1.592*f),(5.334,.339,.326,.481,1.588*f),
                (5.396,.319,.29,.398,1.581*f)],tint(cloth,.851),32,.013,tuck)
        s.orb((f*1.911,5.264,.563),(.044,.059,.059),'503a26',10)
    if blue:
        def cuff(x,y,z,q,j):
            d=z-(.765,.737,.508,.468,.444)[j]
            return x,y+.64*d,z-.184*d
        s.loft([(5.026,.222,.221,.765,1.633*f),(5.067,.239,.234,.737,1.627*f),
                (5.312,.321,.307,.508,1.592*f),(5.359,.329,.311,.468,1.583*f),
                (5.382,.308,.29,.444,1.579*f)],'39516c',30,.006,cuff)
        for i in range(2):
            s.orb((1.889*f,5.173+i*.132,.603-i*.117),(.049,.047,.044),'997149',9)

def arm(s,h,f,ax,sleeve,skin,bare,armor,coat,mantle,k,c):
    if s.key in ('rifleman','musket','pikeandshot','reporter','journalist','machinegun','atcrew','modernat','assistant'):
        return coat_arm(s,h,f,ax,sleeve)
    l,r=s.loft,s.rod
    if s.key in ('great_person','guru','apostle','inquisitor'):
        from wardrobe import robe_sleeve
        return robe_sleeve(s,h,f,ax)
    strong=s.key in ('zulu_impi','roman_legion','slinger','warriormonk','militaryengineer','hetairoi','heavychariot','maryannu_noble')
    muscle=1.194 if strong else 1.029 if s.key=='archaeologist' else 1.118
    if sleeve==skin:
        # A single loop sequence runs through the forearm, inside crease,
        # epicondyles and shoulder. The crease follows the flexing elbow.
        s.joint('elbow'+h,'arm'+h,(ax,5.92,0))
        def shape(x,y,z,q,j):
            bulge=math.exp(-((y-6.476)/.371)**2)
            cap=math.exp(-((y-7.159)/.243)**2)
            crease=math.exp(-((y-5.973)/.081)**2)
            delt=math.exp(-((y-6.925)/.079)**2)
            if s.key in ('roman_legion','praetorian_guard'):
                # Flatten the medial biceps where the arm rests against the
                # side of the torso. Leave the elbow and the wrist in place.
                x+=f*.128*max(0,-f*cos(q))**2*math.exp(-((y-6.573)/.429)**2)
            if s.key in ('slinger','zulu_impi','roman_legion','warriormonk'):
                side=f*cos(q)
                plane=sin(q)
                v=max(0,.862*side+.507*plane)
                yoke=math.exp(-((y-7.174+.184*plane)/.379)**2)
                furrow=math.exp(-((y-6.929+.188*side)/.108)**2)
                mass=.083*max(0,plane)**4*bulge+.059*max(0,-plane)**3*bulge
                ridge=.054*v**4*math.exp(-((y-5.74)/.246)**2)
                bulk=yoke*(.117*max(0,side)**1.67-.041)+.053*max(0,plane)**3*yoke
                squeeze=.083 if s.key=='slinger' else .033
                cut=mass+ridge+bulk-.045*furrow-.039*max(0,side)**2*crease
                cut-=squeeze*(.361+.071*yoke)*min(1,max(0,(y-5.083)*3.917))
                if s.key=='slinger':
                    cut+=.031*math.exp(-((y-5.287)/.237)**2)
                    cut-=.044*max(0,side)*cap+.037*bulge
                    cut+=.043*math.exp(-((y-5.996)/.162)**2)
                    y+=.038*yoke-.051*cap*side**2
                px=x+cos(q)*cut+f*.043*cap
                py=y-.066*max(0,plane)*crease
                pz=z+cut*plane-.039*max(0,plane)*crease
                if s.key in ('slinger','zulu_impi','roman_legion') and j<10:
                    return forearm_plane(px,py,pz,rows[j][3],min(1,(10-j)*.227))
                return px,py,pz
            return (x+f*(.059*cap-.022*delt)*cos(q)**2,
                    y-.047*max(0,sin(q))*crease,
                    z+(.074 if z>0 else -.047)*bulge*sin(q)**2-.043*max(0,sin(q))*crease)
        rows=[(4.931,.114,.122,.837,1.639*f),(5.053,.173,.177,.739,1.622*f),
              (5.207,.232,.249,.594,1.604*f),(5.396,.281,.312,.439,1.575*f),
              (5.592,.329,.349,.28,1.542*f),(5.735,.365,.366,.156,1.529*f),
              (5.858,.357,.347,.051,ax),(5.961,.343,.361,-.026,ax),
              (6.071,.358,.377,-.031,1.478*f),(6.173,.371,.394,-.036,1.469*f),
              (6.351,.411,.425,-.037,1.455*f),(6.47,.434,.445,-.038,1.444*f),
              (6.667,.421,.451,-.061,1.417*f),(6.886,.423,.483,-.049,1.402*f),
              (7.048,.462,.503,0,1.374*f),(7.18,.471,.489,0,1.362*f),
              (7.339,.431,.43,-.021,1.325*f),(7.464,.338,.34,-.022,1.282*f),
              (7.581,.236,.212,-.025,1.224*f),(7.628,.088,.108,0,1.176*f)]
        start=len(s.xyz)
        rows[:2]=[(5.135,.176,.18,.669,1.62*f),(5.169,.195,.215,.634,1.612*f)]
        if s.key=='warriormonk':
            # End the upper arm inside the linen sleeve, including at full flexion.
            rows=rows[:11]
            rows[-3:]=[(6.031,.323,.332,-.016,ax),(6.133,.264,.286,0,1.456*f),
                       (6.199,.163,.193,-.011,1.445*f)]
        n=32
        l([(y,w*(1 if strong else .953),d*(1 if strong else .946),z,x) for y,w,d,z,x in rows],
          skin,n,warp=shape,blend=lambda j:min(1,max(0,(j-4)*.176)))
        stride=(len(s.xyz)-start)//len(rows)
        if s.key in ('zulu_impi','slinger','warakaq','roman_legion','praetorian_guard','visitor_general','warriormonk'):
            # Warm reflected light over the deltoids is painted in the rest
            # frame. Shadows at the inside of the elbow stay with the bend.
            swatch=None
            if s.key=='zulu_impi':
                from inlay import pattern
                swatch=pattern('oiled_skin')
            for i in range(start,len(s.xyz)):
                row=(i-start)//stride
                q=tau*((i-start)%stride)/stride
                top=math.exp(-((row-15)/2.781)**2)
                ridge=.164*math.exp(-((row-11)/2.166)**2)-.209*math.exp(-((row-7)/1.557)**2)
                d=max(0,.568*f*cos(q)+.753*sin(q))
                v=.896+(.271*top+ridge)*(.137+d)+.128*f*cos(q)+.061*sin(q*3-row*.73)
                if s.key=='slinger':
                    v*=.829-.107*math.exp(-((row-13)/1.686)**2)+.043*sin(4*q+row*.412)
                if swatch:
                    r,g,b=swatch(.5-.443*f*sin(q),min(1,max(0,(18-row)/6)))
                    v+=top*max(-.436,min(1.226,2.169*(r*.571+g*.429-.314)))*d
                s.colors[i]=tuple(min(65535,round(t*v)) for t in s.colors[i])
        for i in range(start+stride*14,len(s.xyz)):
            t=(i-start)//stride
            blend=round(255*(t-14)*(.116 if s.key=='slinger' else .174))
            s.joints[i]=(s.bones['arm'+h][2],s.bones['chest'][2],0,0)
            s.weights[i]=(255-blend,blend,0,0)
        return open_wrist(s,start)
    else:
        first=len(s.xyz)
        # Cut the upper sleeve to the shoulder. The gathering around the elbow
        # is inset from the outer cloth, with a raised crease below the seam.
        flare=1.14 if s.key in ('apostle','inquisitor','great_person','guru','janissary') else 1
        coat_sleeve=s.key in ('pikeman','manatarms')
        def folds(x,y,z,q,j):
            if coat_sleeve:
                return x,y+.141*z+.045*sin(3*q+.515*j)+.016*sin(q*5+j*.321),z+.012*cos(q*4+j*.382)
            corrugation=.046*sin(6*q+y*2)+.031*cos(q*3+j*.91)
            if s.key in ('fieldmedic','archaeologist','herbalist'):
                u=max(0,1-j/4)
                return x,y+.198*u+.047*sin(3*q+.603*j)+.06*z+.028*cos(6*q),z
            return x,y+.109*z+.068*sin(4*q+.312*j)+corrugation,z+max(0,sin(q))*.031
        l([(5.682,.267*flare,.293*flare,.07,ax),(5.776,.368*flare,.417*flare,.044,ax),
           (5.919,.439*flare,.472*flare,.027,ax),(6.049,.405*flare,.442*flare,-.013,ax),
           (6.239,.454*flare,.481*flare,-.054,1.461*f),(6.529,.471,.49,-.029,1.433*f),
           (6.691,.496,.503,-.014,1.415*f),(6.841,.453,.5,.006,1.383*f),
           (7.023,.509,.554,-.017,1.319*f),(7.244,.517,.561,-.006,1.293*f),
           (7.414,.457,.468,.018,1.265*f),(7.536,.358,.371,.012,1.216*f),
           (7.636,.178,.173,.017,1.147*f)],sleeve,26,.023,warp=folds,
          blend=lambda j:max(0,(j-8)*.161))
        if not armor and not coat_sleeve and s.key not in ('surgeon','fieldmedic','archaeologist','herbalist'):
            for i in range(2):
                y=5.911+i*.114
                l([(y-.06,.407*flare,.456*flare,.009,ax),(y+.027,.451*flare,.489*flare,.017,ax),
                   (y+.081,.431*flare,.458*flare,0,ax)],tint(sleeve,1.04+.068*i),22,.026,folds)
        if armor and coat not in ('plate','vest'):
            for i in range(2):
                r((f*1.442,6.743+i*.213,0),(f*1.442,6.842+i*.213,0),.487,hide if i==0 else iron,n=16)
        if not coat_sleeve and s.key not in ('fieldmedic','archaeologist','herbalist','surgeon'):
            r((ax,5.838,0),(ax,6.036,0),.429,tint(sleeve,1.17))
        if s.key in ('visitor_musician','visitor_engineer','visitor_merchant','visitor_writer','visitor_scientist'):
            # The undertunic is narrower than the patterned outer sleeve.
            # Narrow it in arm space so the seam survives shoulder rotation.
            for i in range(first,len(s.xyz)):
                x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
                v=min(1,max(0,(y-6.023)/.527))
                if not v:continue
                center=f*(1.435-.19*max(0,y-6.623))
                shrink=1-.326*v
                s.xyz[i]=blender(s.origin+s.size*V((center+(x-center)*shrink,y-.151*v,z*shrink)))
        if s.key=='envoy':
            for i in range(first,len(s.xyz)):
                x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
                if y<6.312:continue
                s.colors[i]=tuple(round(t*65535) for t in rgb('284759'))
                s.xyz[i]=blender(s.origin+V((x*.981,y-.051,z*.956))*s.size)
        if s.key=='qin_crossbow':
            for i in range(first,len(s.xyz)):
                x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
                t=max(0,min(1,(6.681-y)/.949))
                s.xyz[i]=blender(s.origin+s.size*V((x,y+.414*t,z)))
            l([(5.789,.334,.359,.041,ax),(6.014,.394,.402,-.022,ax),
               (6.192,.401,.426,-.033,1.461*f),(6.431,.403,.424,-.034,1.445*f)],skin,28)
        if s.key=='warakaq':
            for i in range(first,len(s.xyz)):
                x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
                y+=.344*max(0,min(1,(6.815-y)/.819))
                s.xyz[i]=blender(s.origin+s.size*V((x,y,z)))
            l([(5.777,.343,.377,.02,ax),(5.952,.387,.396,0,ax),
               (6.177,.412,.414,-.019,ax),(6.432,.419,.451,-.034,ax)],skin,22)
    s.joint('elbow'+h,'arm'+h,(ax,5.92,0))
    exposed=bare or s.key in ('qin_crossbow','visitor_engineer','fieldmedic','archaeologist','warriormonk','militaryengineer')
    if coat=='wrap':sleeve='f4ecdb'
    forearm=skin if exposed else iron if armor and coat!='vest' else sleeve
    # Radius and ulna transition into a flattened wrist. Blend several rings
    # through the bend so that a flexed arm never opens at the joint.
    rows=[(4.936,.219,.205,.811,1.641*f),(5.054,.222,.218,.725,1.618*f),(5.207,.248,.273,.594,1.604*f),
          (5.396,.277,.323,.439,1.575*f),(5.592,.321,.372,.28,1.542*f),(5.735,.345,.403,.161,1.529*f),
          (5.876,.334,.384,.052,ax),(6.034,.32,.336,-.019,ax),(6.131,.297,.284,-.032,ax)]
    if not exposed:
        # End the lining inside the cuff, above the wrist pivot.
        rows[:3]=[(5.126,.154,.166,.662,1.618*f),(5.194,.193,.202,.61,1.609*f),
                  (5.288,.235,.256,.541,1.592*f)]
    else:
        rows[:3]=[(5.135,.16,.164,.67,1.62*f),(5.169,.179,.194,.634,1.612*f),
                  (5.207,.212,.226,.606,1.604*f)]
    base=len(s.xyz)
    l([(y,w*muscle,d*muscle,z,x) for y,w,d,z,x in rows],forearm,32 if exposed else 22,.008,
      blend=lambda j:[0,0,0,0,.039,.136,.384,.754,.981][j])
    wrist=open_wrist(s,base) if exposed else None
    if not exposed:
        # Elliptical leather cuff, rolled rim and a recessed skin socket.
        cuff=hide if armor or s.key in ('archer','skirmisher') else tint(sleeve,.954)
        def fold(x,y,z,q,j):
            rise=[.744,.735,.707,.661,.577,.426][j]
            return x,y+.499*(z-rise),z-.101*(z-rise)
        l([(5.025,.146,.162,.744,1.634*f),(5.032,.191,.208,.735,1.63*f),
           (5.077,.219,.239,.707,1.625*f),(5.128,.225,.241,.661,1.617*f),
           (5.244,.257,.306,.577,1.603*f),(5.423,.322,.363,.426,1.569*f)],cuff,24,warp=fold)
        l([(5.351,.31,.355,.497,1.58*f),(5.397,.342,.383,.452,1.57*f),
           (5.462,.338,.378,.393,1.565*f)],tint(cuff,1.194),22)
        if not coat_sleeve and coat not in ('plate','lamellar','brig','mail','robot') and s.key not in ('surgeon','visitor_scientist_modern','visitor_artist','visitor_scientist_renaissance'):
            for i in range(3):
                u=.164+i*.119
                r((ax+f*.15*u,5.947-u,u*.81),(ax+f*.15*u,5.855-u,u*.81+.08),.39-.088*u,tint(sleeve,.822+.089*i),.418-.091*u,14)
    if s.key in ('fieldmedic','archaeologist','herbalist'):
        hue='91825b' if s.key=='fieldmedic' else 'dfc193'
        def roll(x,y,z,q,j):
            return x,y+.036*sin(3*q+j*.27)+.021*sin(q*7)+.104*z,z
        l([(5.946,.376,.396,.019,ax),(5.988,.467,.492,.029,ax),
           (6.034,.492,.509,.013,ax),(6.136,.477,.507,0,ax),
           (6.167,.489,.51,-.015,ax),(6.242,.497,.518,-.024,ax),
           (6.286,.435,.471,-.043,ax)],hue,32,.014,roll,
          blend=lambda k:min(1,.629+.085*k))
        l([(6.127,.481,.505,-.007,ax),(6.161,.491,.521,-.01,ax)],
          tint(hue,.717),32,.014,lambda x,y,z,q,j:roll(x,y,z,q,j+3),
          blend=lambda k:.889+.062*k)
    if s.key not in ('herbalist','fieldmedic','surgeon','archaeologist','journalist','archer','specops','ranger'):
        radius=.192 if exposed else .227
        color=brass if armor or bare else leather
        knots=[(1.641*f,5.033,.758,radius*.83),(1.637*f,5.055,.742,radius),
               (1.634*f,5.078,.724,radius*1.036),(1.622*f,5.114,.694,radius*1.043),
               (1.619*f,5.129,.681,radius*.981)]
        s.contour(knots,color,22)
        if not s.low:
            s.contour([(1.635*f,5.062,.735,radius*1.009),(1.633*f,5.073,.73,radius*1.066),
                       (1.63*f,5.087,.716,radius*1.042)],gold if armor or bare else brass,22)
    return wrist

def hand(s,h,f,prop,skin,wrist=None):
    s.joint('hand'+h,'elbow'+h,(f*1.641,4.983,.793))
    free=(f<0 and prop not in ('scutum','oval','long','cross','tube','tripod','guitar') and
          (prop!='blade' or s.key in ('hatamoto_samurai','cavalry','cuirassier','cossack','camelrider','mamluk_knight')))
    if s.key in ('skirmisher','persian_immortal','pikeman','janissary','guru','great_person','warriormonk','flagofficer'):free=False
    if f>0:free=(prop in ('camera','lens') and s.key!='naturalist') or s.key=='reporter' or s.key=='fieldmedic' and prop!='none'
    if s.key.startswith('visitor_'):
        free=(f<0 and s.key in ('visitor_general','visitor_merchant','visitor_musician','visitor_scientist','visitor_scientist_modern')) or (f>0 and s.key in ('visitor_scientist_modern','visitor_scientist_renaissance'))
    if f<0 and ('bitL' in s.bones or s.key=='archaeologist'):free=False
    if s.key in ('foreman','workman','attendant','observer','sentry','porter','portage','custodianC'):free=False
    if prop=='team' or s.key in ('journalist','assistant') or s.key=='reporter' and h=='L':free=False
    glove=s.key in ('knight','hatamoto_samurai','manatarms','specops','autonomousinfantry','cuirassier','modernat','xuanjia_knight','driver','crewchief')
    # Match the negative space inside the hand to the item being held.
    # A pinched pick and a closed fist do not have the bore of a staff.
    pick=s.key=='rockband' and h=='L'
    fist=s.key in ('warriormonk','flagofficer') and h=='L'
    beads=s.key=='guru' and h=='L'
    crank=s.key=='journalist' and h=='L'
    fine=beads or s.key in ('herbalist','surgeon','naturalist','visitor_scientist') or h=='L' and s.key in ('visitor_artist','visitor_writer') or h=='L' and s.key=='archaeologist' or s.key=='reporter' or s.key=='slinger' or h=='L' and 'bitL' in s.bones
    mechanical=s.key=='autonomousinfantry'
    base='393c41' if mechanical else '453833' if glove else skin
    if s.key in ('cavalry','cuirassier'):glove=True;base='d4b78f'
    if s.key in ('pikeman','manatarms'):glove=True;base='67402c' if s.key=='pikeman' else '543729'
    nail=tint(skin,1.139)
    def p(x,y,z):return (f*(1.64+x),4.84+y,.93+z)
    # Both silhouettes blend the last two wrist rings into the radius.
    # Dorsal tendons are ridges in the surface, never separate floating rods.
    start=len(s.xyz)
    if free:
        rows=[(-.238,.065,.142,.122,.038),(-.204,.084,.187,.104,.03),
              (-.151,.092,.218,.079,.022),(-.08,.112,.228,.047,.015),
              (.017,.128,.208,-.021,.008),(.103,.131,.177,-.087,.004),
              (.167,.124,.152,-.141,.0),(.248,.123,.138,-.202,-.014),
              (.309,.097,.098,-.257,-.022)]
    else:
        rows=[(-.244,.061,.099,.019,.107),(-.211,.099,.154,.011,.128),
              (-.163,.118,.175,.002,.139),(-.062,.134,.192,-.012,.138),
              (.028,.152,.194,-.029,.117),(.109,.163,.18,-.067,.078),
              (.177,.16,.157,-.142,.023),(.248,.139,.132,-.203,-.014),
              (.309,.097,.098,-.257,-.022)]
    if wrist is not None:
        rows[-3:]=[(.161,.157,.169,-.143,.017),(.197,.154,.162,-.174,.006),
                   (.242,.152,.159,-.216,-.004)]
    def knuckles(x,y,z,a,j):
        side=max(0,f*cos(a))
        q=y-4.84
        t=(z-.944-.604*q) if free else q+.193*(z-.935)
        tendon=math.exp(-(q/.194)**2)*(.014+.012*cos(9.01+55.36*t))
        if not free:
            # The metacarpals fan slightly as they approach the knuckles.
            pressure=math.exp(-((q+.049)/.207)**2)
            x+=f*pressure*(.014+.013*math.cos(54.3*t))*(side**.72)
            z-=.015*pressure*(1-side)
        bump=.022*math.exp(-((q+.158)/.059)**2) if free else .018*math.exp(-((z-1.027)/.115)**2)
        x+=f*side**2*(tendon+bump)
        if wrist is not None and s.key in ('slinger','zulu_impi','roman_legion') and j>3:
            return forearm_plane(x,y,z,.93+rows[j][3],(j-3)*.2)
        return x,y,z
    s.loft([(4.84+y,w,d,.93+z,f*(1.64+x)) for y,w,d,z,x in rows],base,32,warp=knuckles,
           blend=lambda j:(0,0,0,.023,.081,.258,.636,.949,1)[j])
    if wrist is not None:
        top=s.faces.pop()
        n=len(top)
        first=len(s.xyz)-n
        for i in range(n):
            a=i
            b=(i+1)%n
            s.faces.append((first+a,wrist+a,wrist+b,first+b))
    if free:
        s.loft([(4.622,.041,.071,1.078,1.599*f),(4.689,.076,.133,1.051,1.578*f),
                (4.802,.095,.143,1.039,1.581*f),(4.875,.093,.134,.981,1.587*f),
                (4.961,.089,.112,.914,1.614*f),(5.022,.064,.077,.829,1.636*f)],base,19,
               blend=lambda j:(0,0,0,.035,.248,.752)[j])
    # Muscle at the base of the thumb fills the saddle between the
    # metacarpals and wrist. Let it share the same two skinning weights.
    if not free:
        s.loft([(4.744,.023,.049,.998,1.557*f),(4.802,.072,.091,.966,1.537*f),
                (4.864,.092,.11,.921,1.535*f),(4.94,.111,.11,.869,1.551*f),
                (5.012,.102,.097,.806,1.569*f),(5.084,.064,.063,.737,1.599*f),
                (5.126,.021,.036,.68,1.618*f)],tint(base,.956),18,
                blend=lambda j:(0,.013,.07,.227,.613,.854,1)[j])

    def digit(points,width,color,bend=None,blade=1):
        # Cross sections follow the tangent and flatten on the nail side.
        if s.low:
            # Share the same finger paths at a distance. A few knuckle
            # sections stay rigidly attached to the palm on the field rig.
            stops=(0,3,7,11,14) if free else (0,2,4,7,10,12,14)
            if len(points)<15:stops=(0,2,4,6,len(points)-2,len(points)-1)
            points=[points[i] for i in stops]
            bend=None
        centers=[V(p(x,y,z)) for x,y,z,w in points]
        start=len(s.xyz);axis=None;last=None;n=5 if s.low else 12
        for j,center in enumerate(centers):
            tangent=(centers[min(j+1,len(centers)-1)]-centers[max(0,j-1)]).normalized()
            if last is None:
                axis=tangent.cross(V((f,0,0)) if abs(tangent.x)<.864 else V((0,1,0))).normalized()
            else:
                axis=last.rotation_difference(tangent)@axis
            last=tangent
            back=axis.cross(tangent)
            r=points[j][-1]*width
            for i in range(n):
                a=tau*i/n
                normal=axis*cos(a)+back*sin(a)*blade
                factor=.774 if not j else .969+.03*cos(a*3)
                if j==len(points)-2:factor*=.921
                s.point(center+r*normal,color,factor)
                if bend:
                    proximal,distal,k,baseBone=bend
                    if j<k-1:
                        leaf,parent=proximal,baseBone
                        amount=[1,.729,.142,0][min(j,3)]
                    else:
                        leaf,parent=distal,proximal
                        amount=[.916,.493,.101,0][min(j-k+1,3)]
                    w=round(amount*255)
                    s.joints[-1]=(s.bones[leaf][2],s.bones[parent][2],0,0)
                    s.weights[-1]=(255-w,w,0,0)
            if j:
                for i in range(n):
                    a=start+(j-1)*n+i;b=start+(j-1)*n+(i+1)%n
                    s.faces.append((a,a+n,b+n,b))
        end=len(s.xyz)
        s.faces.append(tuple(range(start,start+n)))
        s.faces.append(tuple(reversed(range(end-n,end))))

    def plate(a,b,normal,width):
        # The nail bed lies tangent to the last phalanx.
        a=V(p(*a));b=V(p(*b))
        length=(b-a).normalized()
        normal=V((normal[0]*f,normal[1],normal[2])).normalized()
        lateral=length.cross(normal).normalized()
        outward=lateral.cross(length).normalized()
        values=[(.011,.309),(.131,.816),(.246,.927),(.628,.911),(.904,.723),(.993,.334)]
        for j,(u,w) in enumerate(values):
            for i in range(7):
                v=i/3-1
                h=.007*(1-v*v)+.003*sin(u*pi)
                s.point(a.lerp(b,u)+lateral*(v*w*width)+outward*h,nail,.843 if j<1 else 1.043 if j>3 else 1.)
                if i*j:
                    n=len(s.xyz)-1
                    s.faces.append((n-8,n-7,n,n-1))

    for i in range(4):
        rad=[.056,.059,.052,.045][i]
        hue=tint(base,[1.012,1.003,.981,.966][i])
        if free:
            z0=[.223,.111,.002,-.097][i]
            y0=[-.181,-.208,-.187,-.124][i]
            length=[.367,.395,.358,.292][i]
            def d(t):
                tip=max(0,t)
                fold=max(0,tip-.416)
                z=z0+(.037-.029*i)*tip
                x=.038-.032*tip-(.124+.031*i)*fold-.051*max(0,tip-.744)
                y=y0-length*t+.023*fold
                if s.key in ('slinger','warakaq'):
                    turn=min(1,max(0,(tip-.153)/.853))
                    x-=turn*.092
                    y+=turn*turn*(.123+.011*i)
                    z-=.024*turn
                if t<0:
                    z+=(.037-z0)*(-t)*.937
                    x+=t*.039
                return x,y,z
            proximal='digit'+str(i)+h;distal='digitTip'+str(i)+h
            if not s.low:
                s.joint(proximal,'hand'+h,p(*d(.021)))
                s.joint(distal,proximal,p(*d(.456)))
            spans=[(-.296,1.012),(-.129,1.076),(.004,1.084),(.141,.923),(.311,.897),(.389,.972),
                   (.454,1.011),(.535,.906),(.659,.812),(.731,.863),(.784,.831),
                   (.906,.771),(.963,.67),(.997,.475),(1.016,.211)]
            finger=len(s.xyz)
            digit([(*d(t),w) for t,w in spans],rad,hue,(proximal,distal,6,'hand'+h),.924)
            if s.low:continue
            for j in (7,10):
                for k in range(finger+j*12,finger+j*12+12):
                    s.colors[k]=tuple(round(c*.899) for c in s.colors[k])
            if not glove:
                x,y,z=d(.771);u,v,w=d(.973)
                plate((x+.747*rad,y-.01,z),(u+.549*rad,v-.01,w),(1,-.243,0),rad*.596)
            s.use('hand'+h)
        else:
            y=[.156,.038,-.077,-.181][i]
            a=.014+.007*i
            drop=[.031,.021,.011,-.006][i]
            offset=.019-.01*abs(1-i)-.007*i
            points=[(.086,y+a,-.098,.94),(.162,y+a,-.004,1.043),(.204,y+a,.084,1.132),
                    (.201,y+.003,.133+offset,.993),(.166,y-.003,.188+offset,.947),
                    (.124,y-drop*.472,.218+offset,.945),(.063,y-drop*.683,.228+offset,1.022),
                    (.014,y-drop,.225+offset,.965),(-.059,y-drop,.207+offset,.872),
                    (-.117,y-drop*.86,.171+offset,.852),(-.153,y-drop*.51,.128+offset,.916),
                    (-.172,y+.004,.074+offset,.859),(-.164,y+.011,.037+i*.006,.773),
                    (-.143,y+.016,.008+i*.007,.461),(-.129,y+.017,.002+i*.008,.204)]
            # Close the little finger more tightly and stagger the distal
            # joints. Keep clearance down the middle for a handle.
            tuck=[.003,.001,.014,.029][i]
            scale=[.996,1.036,.973,.891][i]
            points=[(x*(1+(scale-1)*max(0,1-abs(j-7)*.14)),
                     y0+tuck*min(1,j/9)-.019*math.sin(j*.51+i*.597),
                     z+.016*math.sin(i*1.1+.3)*min(1,j/6)-tuck*.28,
                     w*(.807 if j in (4,8,12) else .932 if j>9 else 1))
                    for j,(x,y0,z,w) in enumerate(points)]
            # Keep the proximal segment straighter and bunch the three
            # lower fingertips under the index. Separate the two fingers
            # holding the pick from the resting fingers over the palm.
            fold=(.941 if fist else .792 if pick and i else .48 if fine else .271 if crank else .079)
            if beads and i==0:fold=.156
            if s.key in ('visitor_scientist_renaissance','visitor_general'):fold=.235
            def flex(j,x,t,z,w):
                v=max(0,min(1,(j-2)/11))
                arc=math.sin(v*pi)
                tip=max(0,(j-8)/6)
                splay=[.088,.027,-.021,-.04][i]
                x+=fold*(.127*tip+.013*arc)-.039*fold*math.sin(min(1,j/8)*pi)
                z-=fold*(.146*arc+.092*tip)+(.011*i-.014)*arc
                t+=v*splay*(.27+.46*fold)+.009*i*math.sin(v*3.514)
                if pick and not i:
                    t-=.188*v
                    x+=.006*arc+.016*tip
                    z-=.084*tip+.028*arc
                if crank:
                    z-=.023*arc
                    x+=.017*tip
                if j in (2,6,10):w*=1.069
                if j in (3,7,11):w*=.955
                if j in (4,5,8,9):z+=.005
                return x,t,z,w
            points=[flex(j,*point) for j,point in enumerate(points)]
            begin=len(s.xyz)
            # A cluster of knuckles follows a shallow diagonal over the grip.
            points=[(x,y0+(i-1.61)*.018*math.sin((j-3)*.29),z,
                     w*(1.114 if j in (2,6,10) else .955 if j in (4,8,12) else 1))
                    for j,(x,y0,z,w) in enumerate(points)]
            bend=None
            if not s.low and s.key=='rockband' and h=='R':
                root='digit'+str(i)+h
                distal='digitTip'+str(i)+h
                s.joint(root,'hand'+h,p(*points[1][:3]))
                s.joint(distal,root,p(*points[7][:3]))
                bend=(root,distal,7,'hand'+h)
            digit(points,rad,hue,bend=bend,blade=.961)
            if s.low:continue
            for j in (3,5,9):
                for k in range(begin+j*12,begin+j*12+12):
                    s.colors[k]=tuple(round(c*.866) for c in s.colors[k])
            if not glove:
                a,b=points[10],points[13]
                plate((a[0]-rad*.747,a[1],a[2]-.004),
                      (b[0]-rad*.536,b[1],b[2]+.011),(-1,-.06,.094),rad*.634)
            if bend:s.use('hand'+h)
            if mechanical:
                for j in (3,7):
                    a,b,c,_=points[j]
                    s.orb(p(a*1.111,b,c*1.138),(.081,.056,.063),'77736b',12)

    if s.key=='rockband' and h=='L':
        s.panel([p(-.119,-.062,.172),p(-.016,.068,.175),p(-.202,.117,.09),p(-.261,-.026,-.119)],'eed8ac')
    if free:
        digit([(-.042,.017,.059,.832),(-.066,-.018,.128,1.146),(-.088,-.061,.201,1.13),
               (-.097,-.114,.254,.966),(-.112,-.156,.276,.836),(-.121,-.177,.287,.941),
               (-.136,-.205,.302,.834),(-.153,-.247,.315,.781),(-.162,-.268,.318,.551),
               (-.169,-.281,.317,.172)],.073,base,blade=.894)
        if not s.low and not glove:plate((-.142,-.19,.354),(-.161,-.257,.358),(0,0,1),.032)
    else:
        # The thumb crosses the outside of the proximal index joint.
        # Oppose its pad to the index on small objects and over the
        # middle finger on closed fists. Shape the nail in that frame.
        thumb=[(.088,.142,-.109,1.087),(.028,.182,-.149,1.29),(-.092,.177,-.129,1.231),
               (-.151,.155,-.062,1.142),(-.201,.138,.029,1.021),(-.204,.124,.086,.927),
               (-.207,.089,.137,.976),(-.191,.052,.176,1.057),(-.168,.018,.212,1.009),
               (-.116,-.018,.231,.944),(-.087,-.033,.236,.647),(-.071,-.04,.238,.231)]
        def oppose(j,x,y,z,w):
            u=max(0,min(1,(j-2)/8))
            y+=u*(.097 if pick else .115 if beads else .029 if fine else -.054 if fist else .016)
            x+=u*(.038 if fist or pick else -.012)
            z-=u**1.3*(.131 if fist else .071 if pick else .069 if fine else .046 if crank else -.019)
            return x,y,z,w
        thumb=[oppose(j,*point) for j,point in enumerate(thumb)]
        digit(thumb,.071,base,blade=.912)
        if not s.low and not glove:
            a,b=thumb[7],thumb[10]
            plate((a[0]-.039,a[1],a[2]+.048),(b[0]-.034,b[1],b[2]+.035),(-.52,-.18,.839),.037)
    if glove and not s.low:
        for j in (2,5):
            for i in range(start+j*32,start+(j+1)*32):
                s.colors[i]=tuple(min(65535,round(c*1.47)) for c in s.colors[i])
    # Pigment variations on the fingertips must not select the cloth shader.
    if not mechanical:s.surface[start:]=[154 if glove else 38]*(len(s.xyz)-start)
    if prop in ('long','cross'):
        # Broaden each finger arc without moving the carpal attachment.
        for i in range(start,len(s.xyz)):
            x,y,z=(V(vec(s.xyz[i]))-s.origin)/s.size
            weight=max(0,min(1,(z-.692)*5))
            k=(.268 if mechanical else .113 if h=='L' else .061)*weight
            x+=k*(x-f*1.64)
            y+=k*.661*(y-4.84)
            z+=k*(z-.809)
            s.xyz[i]=blender(s.origin+V((x,y,z))*s.size)
