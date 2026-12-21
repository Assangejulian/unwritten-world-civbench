"""Apply the same anatomical cuts to geometry and rest joints before binding."""
from atelier import *

# Relative to the standing pattern. Each row follows the painted head,
# rib cage, waist and lower coat. Keep weapons, tools and books rigid.
# The first two values scale the skull about the base of the neck.
SILHOUETTES={
    #                         head   height   ribs   waist   hem
    'herbalist':              (1.026,1.012,  1.061,1.045,1.038),
    'surgeon':                (1.062,1.031,  1.019,1.027,1.046),
    'fieldmedic':             (.962,.987,    1.024,1.027,1.012),
    'envoy':                  (1.038,1.023,   .969,.986,1.016),
    'archer':                 (.963,.976,     .968,.984,1.013),
    'crossbow':               (1.043,1.017,   .993,1.015,1.028),
    'musket':                 (.961,.976,    1.006,1.022,1.011),
    'rifleman':               (.976,.986,     .964,1.021,1.023),
    'slinger':                (1.019,1.011,   .951,.967,.976),
    'pikeman':                (1.022,1.019,  1.016,.988,1.016),
    'manatarms':              (.989,.975,    1.022,.978,1.014),
    'infantry':               (.981,.985,     .977,.987,1.012),
    'apostle':                (1,1,          1.046,1.018,1.078),
    'inquisitor':             (1,1,           .991,1.022,1.038),
    'skirmisher':             (.982,.982,     .975,1.021,1.037),
    'ranger':                 (.973,.986,    1.012,1.018,1.022),
    'specops':                (1.024,1.017,  1.012,1.018,1.019),
    'militaryengineer':       (.991,.985,    1.018,1.042,1.053),
    'archaeologist':          (1.017,1.018,   .981,1.023,1.034),
    'naturalist':             (.972,.979,     .981,.983,1.012),
    'rockband':               (1,1,           .963,.981,.966),
    'guru':                 (1.021,1.011,.989,1.013,1.008),
    'warriormonk':            (.976,.986,     .984,.993,1.048),
    'qin_crossbow':           (1.018,1.009,  1.047,1.013,1.027),
    'wuju_guard':             (.973,.984,     .959,1.014,1.055),
    'hatamoto_samurai':       (1.026,1.012,   .973,.981,.996),
    'roman_legion':           (1.023,1.018,   .981,1.023,1.042),
    'praetorian_guard':     (.984,.991,.98,.998,.994),
    'persian_immortal':       (1.019,1.014,  1.028,1.016,1.034),
    'janissary':              (1.031,1.011,   .978,1.038,1.028),
    'zulu_impi':              (.969,.987,     .974,.968,.972),
    'warakaq':                (1.019,1.015,   .997,1.014,1.043),
    'great_person':         (.996,1.003,.977,1.017,.972),
    'visitor_general':      (.994,.998, .987,1.006,.973),
    'visitor_engineer':       (1.013,1.016,   .992,1.021,1.062),
    'visitor_merchant':       (.975,.982,    1.026,1.063,1.058),
    'visitor_writer':         (1.031,1.021,   .988,.989,1.019),
    'visitor_artist':       (.986,.994,1.008,.962,1.052),
    'visitor_musician':     (1.018,1.009, .996,1.008,.956),
    'visitor_scientist':    (1.008,1.006,  .995,.993,.903),
    'visitor_scientist_renaissance':(1.051,1.027,1.026,1.023,1.045),
    'visitor_scientist_modern':(1.044,1.014,  .977,.981,.993),
}

def fit_actor(s,a,start):
    slots=list(s.bones)
    mounted=a['family']=='ride'
    stature=.25 if s.key in ('zulu_impi','roman_legion','warriormonk','praetorian_guard') else .189
    armature=not mounted and a['family']=='foot'
    female=s.key in ('archaeologist','reporter','nurse','patron','visitor_artist')
    thick=s.key in ('roman_legion','zulu_impi','militaryengineer','warriormonk','praetorian_guard')
    armored=a['coat'] in ('lamellar','plate','mail','scale','brig','robot')
    head,tall,ribs,girth,flare=SILHOUETTES.get(s.key,(1,1,1,1,1))
    def cut(name,x,y,z):
        if name=='guitar':return x,y+.076,z
        # Facial planes and headdresses keep their internal proportions.
        if name in ('head','jaw') or name.startswith(('lid','brow','pupil')):
            w=.975 if thick else .907 if female else .951
            return x*w*head,8.135+(y-8.12)*.942*tall+(stature if armature else .044),.026+(z-.028)*.957*head
        # Preserve hip and knee height, add length through the rib cage.
        shift=(stature if armature else .044)*max(0,min(1,(y-4.56)/3.3))
        if name.startswith(('arm','elbow','hand','digit')) or name in ('held','tension','support'):
            shift=stature*.846 if armature else .044
        if name=='charter':
            return x+(.061 if s.bones[name][0]=='handL' else -.061),y+stature*.846-.121,z
        if name=='reed':return x+(.183 if female else .061),y+stature*.846-.121,z
        if name in ('dial','pencil'):return x-.061,y+stature*.846-.121,z
        if name=='pages':return x,y+.048,z
        if name=='brush':return x+.183,y+stature*.846-.121,z
        if name=='folio':
            return x+.061,y+stature*.846-.121,z
        if name=='pelvis' or name=='chest' or name=='drape':
            waist=max(0,1-abs(y-5.18)/1.77)
            width=(1.139 if thick else 1.076)-(.15 if female else .071)*waist
            chest=max(0,1-abs(y-6.96)/1.362)
            width+=chest*(.062 if thick else .048)
            z*=1+chest*(.102 if thick else .046)
            if female:width*=.933
            if name=='drape':width=1
            # The waist reduction is continuous with the skirt. Fade to the
            # existing neckline, leaving the cape seam and face unobstructed.
            if armature:
                band=max(0,min(1,(5.02-y)/2.28))
                q=band*band*(3-2*band)
                cuff=min(1,max(0,(7.82-y)/.61))
                shape=(ribs-1)*chest+(girth-1)*waist+(flare-1)*q
                width*=1+cuff*shape
                z*=1+.53*cuff*shape
            x*=width
            z*=.951-.063*waist
            if name=='chest' and y>7.951 and abs(x)<.5 and abs(z)<.57:
                x*=.77;z*=.84
        elif name.startswith('sleeve'):
            x-= (.067 if female else -.035)*(1 if name.endswith('R') else -1)
            shift=stature*.846-.074
        elif name=='rosary':
            x+=.061;shift=stature*.846-.121
        elif name.startswith(('arm','elbow','tuft')):
            sign=1 if name[-1]=='R' else -1
            av=min(1,max(0,(7.45-y)/2.46))
            mid=sign*(1.316+.26*av)
            depth=1.142 if thick else 1.041 if armored else 1.017
            mid2=sign*((1.465 if thick else 1.387 if not female else 1.238)+(.193 if thick else .254)*av)
            # Ease every forearm ring onto the hand pivot, including cuffs.
            pivot=sign*(1.641-(.183 if female else .016 if thick else .061))
            wrist=max(0,min(1,(5.794-y)/.695))
            center=sign*(1.64-.121*max(0,y-4.983))
            target=pivot-.092*sign*max(0,y-4.983)
            x=mid2+depth*(x-mid)+wrist*(target-mid2-depth*(center-mid))
            z=depth*z+(1-depth)*max(0,5.91-y)*.819
            if s.key=='herbalist' and name.startswith('elbow'):
                # Ease the rolled linen against the vest while the elbow bends.
                inside=max(0,sign*(mid2-x))
                fold=math.exp(-((y-6.197)/.418)**2)
                x+=sign*.384*inside*fold
                if sign>0:
                    x+=.069*math.exp(-((y-5.408)/.193)**2)*min(1,4.7*inside)
            if name.startswith('elbow') and s.key in ('crossbow','qin_crossbow'):
                inner=max(0,sign*(mid2-x))
                inset=.367 if s.key=='crossbow' else .276
                x+=sign*inner*inset*math.exp(-((y-6.106)/.429)**2)
            if name.startswith('elbow') and s.key in ('specops','ranger','infantry','naturalist','archaeologist'):
                # Compress only the inside pleats where a sleeve bears on
                # the shoulder webbing. Leave the outer elbow silhouette.
                inside=max(0,sign*(mid2-x))
                pad=.318 if s.key in ('specops','infantry','archaeologist') else .193
                x+=sign*inside*pad*math.exp(-((y-6.086)/.583)**2)
                if s.key in ('specops','ranger'):
                    ease=1-.121*math.exp(-((y-5.147)/.232)**2)
                    x=pivot+(x-pivot)*ease
                    z=.646+(z-.646)*ease
            y-=.121*av
        elif name.startswith(('hand','digit')) or name in ('held','tension','support','tassel','pennon'):
            sign=1 if name[-1]=='R' or name in ('held','tension','support','tassel','pennon') else -1
            if name=='held' and s.bones[name][0]=='handL':sign=-1
            x-=sign*(.183 if female else .016 if thick else .061)
            y-=.121
            if name=='held' and a.get('prop') in ('blade','scutum','oval'):
                y-=.022;z+=.022
        elif name.startswith(('thigh','shin','foot')):
            w=1.167 if thick else 1.125 if armored else 1.096
            f=1 if name.endswith('R') else -1
            anchor=f*(.536 if not mounted else 1.46)
            if s.key in ('slinger','warakaq','qin_crossbow','wuju_guard') and name.startswith('thigh'):w=.977
            if s.key in ('reporter','journalist','visitor_scientist_modern','visitor_scientist_renaissance','visitor_general','visitor_musician'):
                w=.967 if name.startswith('foot') else .953
            if s.key=='reporter':w=.852
            x=anchor+(x-anchor)*(w if not mounted else .921)
            z=(z-(.53 if mounted else 0))*(1.028 if name.startswith('foot') else .994)+(.53 if mounted else 0)
            if mounted:
                # Place the inside of the knee outside the saddlecloth, not
                # inside the horse. Bend the knee forward around the barrel.
                t=max(0,min(1,(4.497-y)/1.376))
                low=max(0,min(1,(3.053-y)/1.723))
                outside={'mandekalu_cavalry':2.379,'keshig':2.309,'han_cavalry':2.391,'xuanjia_knight':2.358,
                         'mamluk_knight':2.305,'hetairoi':2.363,'knight':2.281,'camelrider':2.235,
                         'cossack':2.302,'courser':2.231,'cuirassier':2.217,'cavalry':2.246}.get(s.key,2.182)
                clearance=outside/s.size-1.591
                x+=f*(clearance*t-.104*low)
                z+=.647*t-.161*low
                # Drop the whole boot, foot board and stirrup together.
                # The longer draw is concentrated between hip and knee.
                draw={'knight':.202,'han_cavalry':.453,'xuanjia_knight':.53,
                      'camelrider':.177,'keshig':.36,'mandekalu_cavalry':.277,
                      'hetairoi':.269,'cossack':.292}.get(s.key,.115)
                y-=draw*t
        if armature and s.key in ('slinger','warakaq','manatarms','pikeman'):
            # Keep the shoulder landmark, lengthen both segments and carry the
            # same offset through the narrow wrist, metacarpals and fingers.
            length={'slinger':.218,'warakaq':.19,'pikeman':.307,'manatarms':.132}[s.key]
            if name.startswith(('arm','elbow')):
                shift-=length*min(1,max(0,(7.169-y)/2.329))
                if s.key=='slinger':
                    fore=min(1,max(0,(y-5.173)/1.796))
                    x-=sign*.118*fore
                    shift-=.041*fore
            elif name.startswith(('hand','digit')) or name in ('held','support'):shift-=length
            elif name=='chest' and s.key=='slinger':
                width=1-.058*max(0,1-abs(y-6.586)/1.713)
                x*=width
        return x,y+shift,z

    origin=s.origin;scale=s.size
    ox,oy,oz=origin
    def point(name,x,y,z):
        u,v,w=cut(name,(x-ox)/scale,(y-oy)/scale,(z-oz)/scale)
        return u*scale+ox,v*scale+oy,w*scale+oz
    for i in range(start,len(s.xyz)):
        bone=slots[s.joints[i][0]]
        x,y,z=vec(s.xyz[i])
        if bone=='folio':
            # Leave the joint on the palm and move the prop in its local
            # frame. The heavy book is supported below the bound corner.
            pivot=s.bones[bone][1]
            grip,ratio=((.391,.027,.229),.832) if s.key=='apostle' else ((0,.179,.021),.97)
            x,y,z=pivot+(V((x,y,z))-pivot)*ratio+V(grip)*scale
        if bone.startswith(('hand','digit')):
            f=1 if bone[-1]=='R' else -1
            grip=V((f*1.641,4.983,.793))*scale+origin
            v=V((x,y,z))-grip
            x,y,z=grip+V((v.x*1.169,v.y*1.143,v.z*1.158))
        s.xyz[i]=blender(point(bone,x,y,z))
        if not armature:continue
        # Cloth crossing the hip follows the advancing thigh. Only the lower
        # edge is free to move, leaving the belt and buckle stable.
        v=(y-oy)/scale
        if bone=='pelvis' and v<4.52:
            side='L' if x<ox else 'R'
            factor=min(1,(4.52-v)*.851)*(.33+.52*min(1,abs(x-ox)/(.42*scale)))
            if v<2.5:factor*=.77
            if s.key=='visitor_artist':factor*=.43+.534*min(1,v/4.52)
            w=round(255*factor)
            s.joints[i]=(s.bones['pelvis'][2],s.bones['thigh'+side][2],0,0)
            s.weights[i]=(255-w,w,0,0)
        if s.key in ('slinger','warakaq','zulu_impi','roman_legion') and bone.startswith('shin') and s.surface[i]==38:continue
        if s.key!='rockband' and bone.startswith('shin') and v>2.12 and (z-oz)/scale<.392:
            w=round(157*min(1,(v-2.12)/.47))
            s.weights[i]=(255-w,w,0,0)
    for name in slots[slots.index('pelvis'):]:
        parent,rest,index=s.bones[name]
        if name.startswith('digit'):
            f=1 if name[-1]=='R' else -1
            grip=V((f*1.641,4.983,.793))*scale+origin
            v=rest-grip
            rest=grip+V((v.x*1.169,v.y*1.143,v.z*1.158))
        s.bones[name]=parent,V(point(name,*rest)),index
