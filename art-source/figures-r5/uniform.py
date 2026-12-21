"""Uniform patterns cut from the active Rigify form in Blender."""
from workshop import *
from mathutils.kdtree import KDTree

PALETTE={
 'infantry':('706443','554f31','7f714c','57402b','b59655'),
 'hatamoto_samurai':('25304a','141d2a','3a4457','2e2530','bf8c43'),
 'roman_legion':('992a25','731f19','a6a09a','6a3b27','ca9a48')
}

def axis(p):
    return p.normalized()

def trunk_bind(p):
    z=p[2]
    if z<1.012:return PELVIS
    v=smooth(z,1.012,1.26)
    return {PELVIS:1-v,BACK:v}

class Patch:
    def __init__(self,ctx):
        self.ctx=ctx
        self.v=[];self.f=[];self.c=[];self.w=[]

    def grid(self,n,m,fn,col,bind,wrap=False,flip=False):
        off=len(self.v);step=m if wrap else m+1
        for i in range(n+1):
            for j in range(step):
                u,t=i/n,j/m
                p=V(fn(u,t))
                self.v.append(p)
                self.c.append(ink(col(u,t) if callable(col) else col))
                self.w.append(bind(p) if callable(bind) else bind)
                if i<n and j<m:
                    a=off+i*step+j;b=off+i*step+(j+1)%step
                    q=(a,b,b+step,a+step)
                    self.f.append(q[::-1] if flip else q)

    def strip(self,points,across,base,binding):
        self.grid(len(points)-1,1,lambda u,t:V(points[round(u*(len(points)-1))])+V(across)*(t-.5),base,binding)

    def rod(self,a,b,r,col,bone,n=6):
        a,b=V(a),V(b)
        d=axis(b-a);p=d.orthogonal().normalized();q=d.cross(p)
        self.grid(1,n,lambda u,t:a.lerp(b,u)+(p*cos(t*tau)+q*sin(t*tau))*r,col,bone,True)

    def badge(self,pt,r,col,binding,front=-Y,n=7):
        f=V(front).normalized();x=f.orthogonal().normalized();y=f.cross(x)
        self.grid(1,n,lambda u,t:V(pt)+(x*cos(t*tau)+y*sin(t*tau))*r*(1-u*.75)+f*(u*.0035),col,binding,True)
        self.f.append(tuple(range(len(self.v)-n,len(self.v))))

    def box(self,p,x,y,z,col,binding):
        p,x,y,z=map(V,(p,x,y,z))
        a=len(self.v)
        for h in (-1,1):
            for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]:
                self.v.append(p+x*i+y*j+z*h)
                self.c.append(ink(col)*(.86 if h<0 else 1))
                self.w.append(binding)
        self.f.extend([tuple(q+a for q in face) for face in [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]])

    def flush(self,name,group='trim',**kw):
        if not self.f:return
        ob=self.ctx.add(name,self.v,self.f,self.c,self.w,group=group,**kw)
        self.__init__(self.ctx)
        return ob


class Tailor:
    def __init__(self,ctx):
        self.ctx=ctx
        self.soldier=ctx.key=='infantry' or ctx.key in BATCH1+BATCH2+LATE
        self.roman=ctx.key=='roman_legion'
        self.samurai=not self.roman and not self.soldier
        self.low=ctx.low
        self.cloth,self.dark,self.edge,self.hide,self.gold=PALETTE.get(ctx.key,PALETTE['infantry'])
        self.m=ctx.body.data
        self.fit=ctx.restbody
        self.xyz=ctx.points
        self.links=ctx.orig_weights
        self.major=np.array([max(links,key=links.get) for links in self.links])
        self.arm=np.array([any(s in name for s in ['arm','hand','f_','thumb.','palm.']) for name in self.major])
        self.hand=np.array([any(s in name for s in ['hand','f_','thumb.','palm.']) for name in self.major])
        self.neck=np.array([name.startswith(('DEF-neck','DEF-spine.005','DEF-spine.006')) for name in self.major])
        self.cols=next((attr(c.data,'color',4)[:,:3] for c in self.m.color_attributes if c.name=='Color' and c.domain=='POINT'),None)
        self.center=np.array([0,-.02,0])
        self.chart={}
        self.patterns()

    def patterns(self):
        # Project the real torso onto a set of vertical fitting planes.
        # This preserves the chest, back, waist and hip profile of this MPFB source.
        x,y,z=self.fit.T
        trunk=(~self.arm)&(z<1.52)&(z>.65)&(abs(x)<.258)
        for height in np.arange(.72,1.47,.02):
            sel=trunk&(abs(z-height)<.042)
            q=self.fit[sel,:2].copy()
            if len(q)<6:continue
            r=q-self.center[:2]
            # Store the radial intersection with the convex section at each angle.
            angles=np.arange(64)*tau/64
            d=np.stack((np.sin(angles),-np.cos(angles)),axis=1)
            support=np.max(d@r.T,axis=1)
            radius=np.min(support[None,:]/np.maximum(.0001,d@d.T),axis=1)
            self.chart[round(float(height),3)]=np.clip(radius,.054,.305)
        self.zz=sorted(self.chart)

    def radius(self,z,a):
        t=64*((a/tau)%1)
        j=int(t)%64
        k=int(np.searchsorted(self.zz,z));l=max(0,k-1);k=min(len(self.zz)-1,k)
        a0=self.chart[self.zz[l]];a1=self.chart[self.zz[k]]
        blend=clamp((z-self.zz[l])/max(1.e-6,self.zz[k]-self.zz[l]))
        return sum((a0[m]+(a1[m]-a0[m])*blend)*f for m,f in [(j,1-(t-int(t))),((j+1)%64,t-int(t))])

    def at(self,z,a,d=.02):
        r=self.radius(z,a)+d
        return V((r*sin(a),-.02-r*cos(a),z))

    def cut(self,name,group,mask,pts,col,*,rim=0,minimum=0.54):
        # Copy the actual body topology and interpolate its original weights.
        # The immediate masked skin underneath is left out of the game mesh.
        faces=[];used=set()
        for poly in self.m.polygons:
            ids=tuple(poly.vertices)
            if sum(bool(mask[i]) for i in ids)<len(ids)*minimum:continue
            faces.append(ids);used.update(ids)
        ids=sorted(used);lut={j:i for i,j in enumerate(ids)}
        f=[tuple(lut[v] for v in q) for q in faces]
        if not isinstance(col,str):col=np.clip(col[ids],0,1)
        ob=self.ctx.add(name,pts[ids].tolist(),f,col,[self.links[i] for i in ids],group=group,rough=.78)
        if rim:
            # Only the visible edge and its lining need inner faces.
            mod=ob.modifiers.new('Turned fabric edge','SOLIDIFY')
            mod.thickness=rim
            mod.offset=-1.
            mod.use_rim=True
            mod.use_rim_only=True
        return ob

    def skin(self,exposed=None,head_mask=None):
        x,y,z=self.fit.T
        face=(z>1.428)&(abs(x)<.162)
        if self.ctx.key in BATCH1[:6]:face&=(z>1.49)|(abs(x)<.077)
        if head_mask is not None:face=head_mask
        skin=self.cols if self.cols is not None else np.tile(rgb('b67852'),(len(x),1))
        if self.ctx.key!='zulu_impi':
            self.cut('Portrait and neck','head',face,self.xyz,skin,minimum=.39)
        limbs=self.hand|(self.arm&(abs(x)>.45))
        if self.ctx.key in ('archaeologist','fieldmedic'):
            limbs|=self.arm&(abs(x)>.306)&(z<1.36)
        if self.roman:
            limbs|=self.arm&(abs(x)>.258)&(z<1.337)
            limbs|=(z<.825)
        if exposed is not None:limbs=exposed
        integrated=self.ctx.key=='zulu_impi'
        self.cut('Continuous head and body' if integrated else 'Exposed extremities',
                 'skin',limbs|face if integrated else limbs,self.xyz,skin,minimum=.45)
        for ob in list(bpy.context.scene.objects):
            if ob.type!='MESH' or not ob.get('r5_face'):continue
            me=ob.data
            verts=[self.ctx.pose.get(HEAD,M.Identity(4))@ob.matrix_world@v.co for v in me.vertices]
            col=next((attr(c.data,'color',4)[:,:3] for c in me.color_attributes if c.name=='Color' and c.domain=='POINT'),None)
            if col is None:col=tuple(me.materials[0].diffuse_color[:3]) if me.materials else '402119'
            self.ctx.add('Portrait | '+ob.name,verts,[tuple(p.vertices) for p in me.polygons],col,HEAD,group=('glasses' if 'glasses' in ob.name.lower() else 'hair' if 'hair' in ob.name.lower() else 'detail') if self.ctx.key in BATCH1+BATCH2+LATE else 'detail',rough=.57)

    def tunic(self):
        # Cloth follows the MPFB deltoid through the armpit. Sleeve taper is
        # defined relative to the nearest segment, never an isolated shoulder cap.
        x,y,z=self.fit.T
        p=self.xyz.copy()
        arm=self.arm&(~self.hand)
        top=(z>1.002)&(z<1.445)&(~self.arm)
        if self.roman:arm&=(z>1.254)
        else:arm&=(abs(x)<.485)
        a=np.arctan2(x,-y-.02)
        fabric=rgb(self.cloth)
        c=np.ones((len(x),1))*fabric
        for i in np.flatnonzero(top):
            pos=self.at(z[i],a[i],.016+(.004+.008*np.exp(-((z[i]-1.063)/.077)**2) if self.soldier else 0))
            # Keep the continuous shoulder and neckline geometry of the base.
            f=.96*(1-smooth(z[i],1.32,1.44))
            p[i]=np.asarray(pos)*f+(p[i]+np.array([.009*np.sign(x[i]),.009*np.sign(y[i]+.02),.006]))*(1-f)
        for side,h in SIDES:
            s=arm&(x*h>0)
            for lower in [False,True]:
                n='forearm' if lower else 'upper_arm'
                active=s&np.array([n in k for k in self.major])
                vv=p[active]
                if not len(vv):continue
                a0,b0=[np.asarray(self.ctx.p('DEF-'+v+'.'+side)) for v in (['forearm','hand'] if lower else ['upper_arm','forearm'])]
                d=b0-a0;frac=np.clip((vv-a0)@d/(d@d),0,1)
                ctr=a0+frac[:,None]*d
                unit=(vv-ctr)/np.maximum(.0001,np.linalg.norm(vv-ctr,axis=1,keepdims=True))
                offset=.015+.007*np.exp(-((frac-(.11 if lower else .86))/.22)**2)
                if self.roman:offset+=.011*frac
                p[active]=vv+unit*offset[:,None]
                c[active]*=(.91+.084*np.cos(frac*21+unit[:,2]*4))[:,None]
        self.cut('Field jacket' if self.soldier else 'Seamless undertunic','shirt',arm|top,p,c,rim=.003)
        # A shaped placket, folded collar and waist edge cover the open cuts.
        patch=Patch(self.ctx);n=20 if self.low else 44
        if self.soldier:
            def lower(u,t):
                a=t*tau;z=.899+.141*u
                k=self.at(z,a,.019+.006*u)
                k.z+=.004*cos(a*4)*(1-u)
                return k
            patch.grid(6,n,lower,self.cloth,PELVIS,True)
            patch.grid(1,n,lambda u,t:lower(.059*u,t)+.0018*V((sin(t*tau),-cos(t*tau),0)),self.dark,PELVIS,True)
            patch.grid(8,2,lambda u,t:self.at(1.044+.33*u,(t-.5)*.11,.024),self.dark,trunk_bind)
            for j in range(5):
                z0=1.09+j*.069
                patch.badge(self.at(z0,0,.027),.007,'52432b',trunk_bind)
        # Yoke from a measured shoulder section to the neckline. Leave space
        # under the jaw for a standing collar and the articulated gorget.
        def yoke(u,t):
            a=t*tau
            def radius(rx,ry):
                return 1/sqrt((sin(a)/rx)**2+(cos(a)/ry)**2)
            r=radius(.235,.16 if self.roman else .159)*(1-u)+radius(.079,.093)*u
            z0=1.378+.046*abs(sin(a))**3+.018*max(0,-cos(a))
            z1=1.496-.051*max(0,cos(a))**5
            z=z0*(1-u)+z1*u+.013*sin(u*pi)
            return V((r*sin(a),-.024-r*cos(a),z))
        ns=16 if self.low else 42
        coat=self.cloth if not self.samurai else '1f2b45'
        patch.grid(4,ns,yoke,lambda u,t:rgb(coat)*(.85+.13*u+.05*cos(12*t*tau)),BACK,True)
        def band(u,t):
            g=yoke(.77+.23*u,t)
            return g+V((.004*sin(t*tau),-.004*cos(t*tau),.006+.011*u))
        patch.grid(2,ns,band,self.dark if not self.roman else '7b1d16',BACK,True)
        patch.grid(1,ns,lambda u,t:band(.84+.16*u,t)+Z*.002,self.edge if not self.roman else 'c67439',BACK,True)
        if self.soldier:
            for h in [-1,1]:
                a=V((h*.094,-.112,1.482));b=V((h*.012,-.156,1.41));d=V((h*.077,-.173,1.365))
                patch.grid(4,3,lambda u,t:a.lerp(b,t).lerp(d+X*(.0005*t),u),self.edge,BACK,False,h<0)
                patch.rod(b,d,.0025,'53452d',BACK,4)
                # Two soft, box-pleated breast pockets with pointed flaps.
                def pocket(u,t,depth=.025):
                    return self.at(1.174+.12*u,h*(.27+.58*t),depth+.004*sin(t*pi))
                patch.grid(3,5,pocket,lambda u,t:rgb(self.cloth)*(.85+.16*sin(t*pi)),BACK,False,h<0)
                patch.grid(1,6,lambda u,t:pocket(.72+.30*u-.08*sin(t*pi),t,.032),'80724a',BACK,False,h<0)
                patch.badge(pocket(.78,.5,.037),.007,'5c482d',BACK,n=5)
        patch.flush('Collar, jacket vent and hem','seams')

    def trousers(self):
        if self.roman:return
        # Cargo trousers are an offset copy of both legs, retaining the fork.
        x,y,z=self.fit.T
        c=self.ctx
        p=self.xyz.copy()
        sel=(z<1.05)&(~self.arm)&(z>(.204 if self.soldier else .345))
        rgba=np.tile(rgb(self.dark if self.soldier else self.cloth),(len(p),1))
        for side,h in SIDES:
            use=(x*h>=0)&sel
            hip,knee,ankle=[np.asarray(c.p('DEF-'+name+'.'+side)) for name in ('thigh','shin','foot')]
            q=p[use];height=q[:,2]
            ctr=np.zeros_like(q)
            for j in (0,1):ctr[:,j]=np.interp(height,[ankle[2],knee[2],hip[2]],[ankle[j],knee[j],hip[j]])
            dist=q[:,:2]-ctr[:,:2]
            length=np.maximum(.0001,np.linalg.norm(dist,axis=1))
            outward=dist/length[:,None]
            a=np.arctan2(outward[:,0],-outward[:,1])
            knee_shape=np.exp(-((height-knee[2])/.134)**2)
            folds=(.0054*np.sin(58*height+1.87*np.sin(a))+.003*np.sin(112*height-1.2*np.cos(a*2)))*(knee_shape+.51)
            pad=(.017 if self.soldier else .025)+.009*knee_shape+folds
            pad*=(1-.55*np.clip((height-.766)/.11,0,1))
            sidepad=pad[:,None]*outward
            waist=np.clip((height-.75)/.114,0,1)
            outer=q[:,:2]+[0,.02];outer/=(np.linalg.norm(outer,axis=1,keepdims=True)+.001)
            q[:,:2]+=sidepad*(1-waist[:,None])+.015*outer*waist[:,None]
            p[use]=q
            rgba[use]*=(1+folds*20)[:,None]
        self.cut('Twill trousers with knee gathers','trousers',sel,p,rgba,rim=.0028)
        if not self.soldier:return
        patch=Patch(c)
        # Cargo pocket flap, box pleat, and a pair of snaps per thigh.
        for side,h in SIDES:
            axis=V((h*.855,-.52,0));tangent=V((.52*h,.855,0))
            anchor=V((h*.115,-.014,.772))+axis*.085
            joint='DEF-thigh.'+side
            patch.box(anchor,axis*.021,tangent*.063,Z*.078,'695f3e',joint)
            patch.box(anchor+axis*.024+Z*.057,axis*.006,tangent*.068,Z*.022,'80724e',joint)
            patch.box(anchor+axis*.022-Z*.021,axis*.003,tangent*.014,Z*.059,'766a46',joint)
            if not c.low:
                for at in [-.047,.047]:patch.badge(anchor+axis*.03+Z*.051+tangent*at,.006,'463823',joint,axis)
        patch.flush('Cargo bellows pockets','trim',smooth=False)

    def belt(self):
        patch=Patch(self.ctx)
        n=16 if self.low else 44
        bottom=1.002;top=1.067
        color='c2ab7d' if self.samurai else self.hide
        for low,high,extra,co in [(bottom,top,.033,color),(bottom,bottom+.006,.035,self.dark),(top-.006,top,.035,self.dark)]:
            patch.grid(2,n,lambda u,t:self.at(low+(high-low)*u,t*tau,extra),co,PELVIS,True)
        mid=self.at(1.035,0,.039)
        if self.samurai:
            patch.box(mid,X*.036,Y*.023,Z*.026,'dfc38c',PELVIS)
            for i in (-1,1):
                patch.grid(4,1,lambda u,t:mid+V((i*(.018+.079*u)+.041*(t-.5),-.014-.035*u,-.139*u)),color,PELVIS)
        else:
            patch.box(mid,X*.051,Y*.008,Z*.032,self.gold,PELVIS)
            patch.box(mid-Y*.01,X*.04,Y*.002,Z*.021,self.hide,PELVIS)
            patch.rod(mid+X*.05-Y*.016,mid-X*.013-Y*.016,.004,self.gold,PELVIS)
        patch.flush('Shaped equipment belt','belt',rough=.54)

    def sleeve_rings(self,patch,side,a,b,end0,end1,r0,r1,col,d,fore=False):
        axis=(b-a).normalized()
        v=axis.cross(Y).normalized();w=axis.cross(v)
        bind='DEF-'+('forearm' if fore else 'upper_arm')+'.'+side
        def cuff(u,t):
            r=(r0+(r1-r0)*u)
            return a.lerp(b,end0+(end1-end0)*u)+(v*cos(t*tau)+w*sin(t*tau))*r
        patch.grid(2,d,cuff,col,bind,True)

    def armour(self):
        c=self.ctx
        patch=Patch(c);n=16 if c.low else 38
        for side,h in SIDES:
            a,b,d=[c.p('DEF-'+k+'.'+side) for k in ['upper_arm','forearm','hand']]
            if self.soldier:
                self.sleeve_rings(patch,side,b,d,.734,.93,.067,.052,'635535',n//2,True)
                self.sleeve_rings(patch,side,b,d,.852,.89,.059,.055,'867652',n//2,True)
            if self.roman:
                self.sleeve_rings(patch,side,a,b,.37,.57,.096,.101,self.cloth,n//2)
                self.sleeve_rings(patch,side,a,b,.56,.596,.101,.101,'621e16',n//2)
        patch.flush('Turned sleeve cuffs','trim')
        if self.soldier:return
        silver='93918a';plate='222d44' if self.samurai else silver
        # Each overlapping cuirass band is fitted to its own MPFB section.
        count=6 if self.samurai else 7
        for i in range(count):
            z=1.05+.302*i/count;span=.302/count
            def band(u,t):
                d=.032+.013*(1-u)+.002*sin(8*t*tau)
                h=z+span*u+.012*u
                return self.at(h,t*tau,d)
            patch.grid(2,n,band,lambda u,t:rgb(plate)*(.7+.41*u),trunk_bind,True)
            patch.grid(1,n,lambda u,t:band(.138*u,t)+.002*V((sin(t*tau),-cos(t*tau),0)),self.gold if self.samurai and i%2==0 else ('262632' if self.samurai else '554f49'),trunk_bind,True)
        patch.grid(5,n,lambda u,t:self.at(1.341+u*.077,t*tau,.028),plate,BACK,True)
        patch.flush('Lacquered lames' if self.samurai else 'Iron lorica bands','metal',metal=.63,rough=.42)
        for side,h in SIDES:
            for i in range(count):
                for angle in ([.41,.79] if self.samurai else [.18]):
                    z=1.071+.302*i/count
                    p=self.at(z,angle*h,.051)
                    patch.badge(p,.0069,self.gold,trunk_bind,n=5)
                    if self.samurai and not c.low:
                        patch.rod(p-Z*.017,p+Z*.015,.0045,'a68f63',trunk_bind,5)
            if h<0:patch.grid(16,1,lambda u,t:self.at(1.09+.29*u,(h*(.74-1.32*u))+(t-.5)*.204,.055),self.hide if self.roman else '643327',trunk_bind)
            if self.roman:break
        patch.flush('Lacing, balteus and clasps','trim',rough=.54)
        for side,h in SIDES:
            a,b,d=[c.p('DEF-'+k+'.'+side) for k in ['upper_arm','forearm','hand']]
            joint='DEF-upper_arm.'+side
            # Articulated curved shoulder plates, extending out of the cuirass.
            for i in range(4):
                def pauldron(u,t):
                    f=(i+u*1.16)/4.2
                    angle=(t-.5)*pi*.99
                    width=.103 if self.roman else .124
                    mount=a.lerp(b,.46*f)
                    dx=(.096+.036*f)*(cos(angle)**.64)
                    if self.roman:dx*=.95
                    return mount+V((h*(dx-.064*(1-f)**2),-.015+width*sin(angle),.084*(1-f)-.015*f+.009*cos(angle)))
                patch.grid(2,8 if c.low else 16,pauldron,lambda u,t:rgb(plate)*(.78+.29*u),joint,False,h>0)
                patch.grid(1,8 if c.low else 16,lambda u,t:pauldron(.86+u*.14,t)+h*.002*X,self.gold if self.samurai else '5b4c3f',joint,False,h>0)
            if self.samurai:
                for i in range(4):
                    self.sleeve_rings(patch,side,b,d,.216+i*.169,.40+i*.169,.084-.007*i,.08-.008*i,plate,10,True)
                    self.sleeve_rings(patch,side,b,d,.37+i*.169,.397+i*.169,.081-.007*i,.081-.007*i,self.gold,10,True)
        patch.flush('Articulated shoulder armour','metal',metal=.51,rough=.436)

    def tassets(self):
        if self.soldier:return
        c=self.ctx
        patch=Patch(c)
        # Thigh clearance from the fitted form, separated from pelvis skinning.
        # A leather hinge supports each panel, with a soft lift at the free edge.
        def links(a,p):
            s,cs=sin(a),cos(a)
            b=('left' if s>0 else 'right') if abs(s)>abs(cs) else ('front' if cs>0 else 'back')
            lift=smooth(p.z,.992,.735)
            near=abs(s)*.19*lift
            return {PELVIS:.86*(1-lift),'tasset_'+b:1-.86*(1-lift)-near,'DEF-thigh.'+('L' if s>0 else 'R'):near}
        def line(angle,h,depth):
            d=h/.30
            # Hem spans the actual thighs, never a bulge at mid-hip.
            r=self.radius(.93,angle)
            edge=self.radius(.814,angle)
            r=r+depth+.008+.006*d+max(edge-r,.012)*d
            return V((r*sin(angle),-.016-r*cos(angle),1.028-h))
        if self.roman:
            # Woven red tunic underneath the separate leather pteruges.
            for j in range(8):
                def flap(u,t):
                    a=(j+(t-.53)*1.015)*tau/8
                    return line(a,.335*u,.006+.003*cos(23*a)+.003*sin(14*a))
                patch.grid(4,4 if self.low else 9,flap,lambda u,t:rgb(self.cloth)*(.76+.26*u+.045*cos(t*16)),lambda p:links(tau*j/8,p))
                patch.grid(1,6,lambda u,t:flap(.965+.024*u,t)+V((sin(tau*j/8),-cos(tau*j/8),0))*.002,'c2492d',lambda p:links(tau*j/8,p))
            patch.flush('Woven split tunic','skirt')
            for j in range(18):
                a=j*tau/18
                def leather(u,t):
                    ang=a+(t-.5)*tau*.876/18
                    return line(ang,(.201+.022*abs(sin(a))+.005*cos(5*a))*u,.026+.005*sin(pi*t))
                bind=lambda p:links(a,p)
                patch.grid(3,2 if self.low else 4,leather,'7c4c2c' if j%2==0 else '673b24',bind)
                patch.grid(1,2 if self.low else 4,lambda u,t:leather(.906+u*.076,t)+V((sin(a),-cos(a),0))*.002,'ba8746',bind)
                if not self.low:
                    for f in (.115,.85):
                        d=V((sin(a),-cos(a),0))
                        patch.badge(leather(f,.5)+d*.002,.0072,self.gold,bind,d,6)
            patch.flush('Leather pteruges','tasset',rough=.57)
        else:
            for j in range(8):
                a=j*tau/8
                bind=lambda p:links(a,p)
                for i in range(5):
                    def lame(u,t):
                        tilt=(i+u*1.065)/5.14
                        ang=a+(t-.5)*.927*tau/8
                        return line(ang,(.281+.014*cos(a*2))*tilt,.028+.006*u+.003*sin(t*pi))
                    patch.grid(1,3 if self.low else 6,lame,lambda u,t:rgb('243249')*(.68+.67*u),bind)
                    if not self.low or i==4:
                        patch.grid(1,3 if self.low else 6,lambda u,t:lame(.821+.174*u,t)+V((sin(a),-cos(a),0))*.002,('c9a364' if i==4 else '111827'),bind)
                    if not self.low:
                        for t in (.245,.755):
                            v=V((sin(a),-cos(a),0))*.0034
                            patch.rod(lame(.095,t)+v,lame(.666,t)+v,.0036,'b38746',bind,4)
            patch.flush('Kusazuri | eight hinged skirts','tasset',metal=.36,rough=.46)

    def boots(self):
        c=self.ctx
        patch=Patch(c)
        for side,h in SIDES:
            foot='DEF-foot.'+side
            shin='DEF-shin.'+side
            ankle=c.p(foot);toe=c.tip('DEF-toe.'+side)
            f=(toe-ankle);f.z=0;f.normalize()
            l=Z.cross(f)
            rear=V((ankle.x,ankle.y,.0))
            # The heel counter, instep and toe box share the stance axis.
            def path(t,width=0):
                a=t*tau
                return rear+f*(.084-.15*cos(a))+l*((.061+width-.006*cos(a))*sin(a))
            patch.grid(1,14 if self.low else 24,lambda u,t:path(t,.003)+Z*(.001+.023*u),('4b2b1a' if self.roman else '241b15'),foot,True)
            if not self.roman:
                boot=rgb('45322a' if self.soldier else '27222a')
                def loafer(u,t):
                    q=path(t)
                    v=V((ankle.x,ankle.y,.083))+l*.046*sin(t*tau)-f*.054*cos(t*tau)
                    p=q.lerp(v,u**2)
                    p.z=.018+u*.076+.009*sin(u*pi)
                    return p
                patch.grid(5,16 if self.low else 24,loafer,lambda u,t:boot*(.69+.39*u),foot,True)
                patch.grid(1,12,lambda u,t:rear+f*.093+Z*.002+(path(t)-rear-f*.093)*(1-.98*u),'2e211a',foot,True)
            else:
                # Crossed caliga straps and ankle wraps on the visible foot.
                for i in range(5):
                    d=.042+i*.036
                    height=.121-.4*d
                    def strap(u,t):
                        a=t*pi
                        return rear+f*(d+.016*u-.026*t)+l*(.06*cos(a))+Z*(.018+height*sin(a))
                    patch.grid(1,6,strap,'63351f',foot)
                for sign in (-1,1):
                    patch.rod(rear+f*.041+l*.05*sign+Z*.064,rear-l*.043*sign+Z*.149,.008,self.hide,foot)
            knee=c.p('DEF-shin.'+side)
            def shaft(a,b,r,s,base,extra=.0):
                def panel(u,t):
                    z=a+(b-a)*u
                    mid=ankle.lerp(knee,(z-ankle.z)/(knee.z-ankle.z))
                    rad=r+(s-r)*u+extra*sin(pi*u)
                    return mid+(l*cos(t*tau)+f*sin(t*tau))*rad
                patch.grid(3 if extra else 1,10 if self.low else 16,panel,base,shin,True,True)
            if self.roman:
                for z,r in [(.098,.055),(.127,.053),(.157,.051)]:shaft(z,z+.017,r,r-.001,'6c422a')
            else:
                shaft(.071,.176,.07,.067,self.hide,.006)
                if self.soldier:
                    shaft(.153,.365,.067,.084,'897649',.004)
                    for i in range(6):
                        z=.16+i*.033;r=.069+.019*i/6+.004*sin(i*pi/6)
                        shaft(z,z+.009,r+.003,r+.002,'675934')
                else:
                    shaft(.124,.476,.063,.086,'282632',.013)
                    for z,r in [(.148,.072),(.255,.089),(.389,.096),(.463,.093)]:
                        shaft(z,z+.017,r,r,'a58044')
                    if not self.low:
                        for j in (-1,0,1):
                            start=ankle.lerp(knee,.213)+f*.079+l*.033*j
                            end=ankle.lerp(knee,.87)+f*.088+l*.037*j
                            patch.rod(start,end,.008,'555161',shin)
        patch.flush('Caligae and straps' if self.roman else 'Fitted boots and gaiters','boots',rough=.66)

    def finish(self):
        self.skin()
        self.tunic()
        self.trousers()
        self.armour()
        self.tassets()
        self.belt()
        self.boots()

def build(ctx):
    Tailor(ctx).finish()

def final_fitting(ctx):
    """Apply the approved patterns after the shared uniform and prop sockets exist."""
    if ctx.key=='infantry':
        from infantry import refine
    elif ctx.key=='hatamoto_samurai':
        from samurai import refine
    elif ctx.key=='roman_legion':
        from roman import refine
    else:
        raise ValueError('Role outside the current fitting stage')
    refine(ctx)
    if not ctx.items or any(o.parent!=ctx.rig for o in ctx.items):
        raise ValueError('All fitting pieces must be bound to the role armature')
