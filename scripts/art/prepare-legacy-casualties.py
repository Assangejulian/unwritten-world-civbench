"""Bake optional legacy casualty art. Requires Pillow, numpy and scipy (art tools only).
Usage: python scripts/art/prepare-legacy-casualties.py IDLE_DIR OUT_DIR [PAINTED_DIR]
IDLE_DIR contains <type>-idle.png (the game's normalized 128px idle pose, or four in a row).
Optional PAINTED_DIR contains <type>.png: transparent, original 4x2 independently painted poses.
The game only ships/reads the final 4x2 sheets; it does no rigging at runtime.
"""
from pathlib import Path
import math, sys
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

S = 128
GROUPS = {
 'foot': 'archer settler builder scout warrior spearman swordsman crossbow musket missionary rifleman slinger pikeman manatarms',
 'horse': 'knight horseman courser cuirassier cavalry',
 'siege': 'catapult trebuchet cannon bombard artillery',
 'hull': 'galley frigate destroyer battleship',
 'tracked': 'tank'
}
# Joint angles from soles to crown. Changing the knee, hip and torso independently
# preserves the costume, while the hand and weapon follow their attached upper body.
FOOT = [[0,0,0,0],[7,-9,-15,-16],[24,-27,-28,-32],[49,-44,-43,-48],
        [73,-54,-58,-64],[83,-44,-74,-80],[88,-28,-83,-88],[88,-17,-87,-90]]
HORSE = [[0,0,0,0],[9,-6,-7,-9],[18,-9,-15,-22],[27,-11,-22,-34],
         [38,-16,-33,-44],[45,-18,-40,-57],[49,-22,-44,-64],[51,-24,-46,-67]]
SIEGE = [[0,0,0,0],[0,0,-4,-7],[0,2,-8,-15],[0,3,-14,-26],
         [0,5,-23,-40],[0,7,-32,-52],[0,7,-35,-55],[0,7,-37,-57]]
PACE = (0,.11,.22,.38,.56,.74,.91,1.)
R = np.deg2rad
def bbox(im, level=32): return im.getchannel('A').point(lambda v:255 if v>=level else 0).getbbox()
def premult(im):
 a=np.array(im,dtype=float)/255
 a[...,:3]*=a[...,3,None]
 return a
def to_image(a):
 rgb=np.divide(a[...,:3],np.maximum(a[...,3,None],1/255))
 return Image.fromarray(np.uint8(np.clip(np.dstack((rgb,a[...,3]))*255+.5,0,255)))
def warp(im,src,dst,triangles):
 """Inverse sample each deformed triangle with premultiplied bilinear pixels, supersampled."""
 source=premult(im); factor=2; n=S*factor
 pixels=np.zeros((n,n,4),float)
 for triangle in triangles:
  p=dst[triangle]; q=src[triangle]
  x0=max(0,int(np.floor(p[:,0].min()*factor)));x1=min(n,int(np.ceil(p[:,0].max()*factor))+1)
  y0=max(0,int(np.floor(p[:,1].min()*factor)));y1=min(n,int(np.ceil(p[:,1].max()*factor))+1)
  if x0>=x1 or y0>=y1: continue
  pa,pb=p[1]-p[0],p[2]-p[0]; det=pa[0]*pb[1]-pa[1]*pb[0]
  if abs(det)<.0001:continue
  yy,xx=np.mgrid[y0:y1,x0:x1]; dx=(xx+.5)/factor-p[0,0]; dy=(yy+.5)/factor-p[0,1]
  u=(dx*pb[1]-dy*pb[0])/det;v=(pa[0]*dy-pa[1]*dx)/det
  inc=(u>=-.0001)&(v>=-.0001)&(u+v<=1.0001); sl=np.s_[y0:y1,x0:x1]
  ix=(q[0,0]+u*(q[1,0]-q[0,0])+v*(q[2,0]-q[0,0]))[inc]-.5
  iy=(q[0,1]+u*(q[1,1]-q[0,1])+v*(q[2,1]-q[0,1]))[inc]-.5
  fg=np.stack([map_coordinates(source[...,k],[iy,ix],order=1,mode='constant',cval=0) for k in range(4)],-1)
  # Adjacent limbs overlap while a knee folds. An empty triangle margin from
  # the anterior limb must never erase the painted rear leg.
  bg=pixels[sl][inc]; pixels[sl][inc]=fg+bg*(1.-fg[:,3,None])
 return to_image(pixels).resize((S,S),Image.Resampling.LANCZOS)
def jointed(im,i,role):
 if i==0:return im
 l,t,r,b=bbox(im); h=b-t; w=r-l; a=PACE[i]
 # Axis through the mass, not spear tips; arms and equipment preserve painted identity.
 alpha=np.array(im.getchannel('A')); indices=np.indices(alpha.shape)[1]
 core=(np.indices(alpha.shape)[0]>=t+.33*h)&(np.indices(alpha.shape)[0]<t+.72*h)
 center=(indices*alpha*core).sum()/max(1,(alpha*core).sum())
 if role=='foot':
  angles=FOOT[i];fractions=[0,.22,.44,.78,1]; baseX=center+a*h*.26
  proj=1-a*.38; lengths=np.array([1,1,1,1])*(1-a*.045)
 elif role=='horse':
  angles=HORSE[i];fractions=[0,.23,.44,.74,1];baseX=center+a*h*.10
  proj=1-a*.30;lengths=[1-a*.60,1-a*.60,1-a*.42,1-a*.14]
 else:
  angles=SIEGE[i];fractions=[0,.24,.47,.75,1];baseX=center+a*h*.10
  proj=1-a*.12;lengths=[1,1-a*.18,1-a*.20,1-a*.15]
 # Extend transparent fringe into the mesh so antialiasing is retained.
 knots=(np.array(fractions)*h).tolist()
 joints=[np.array([baseX,b-.5])]
 for j,angle in enumerate(angles):
  theta=R(angle);joints.append(joints[-1]+(knots[j+1]-knots[j])*lengths[j]*np.array([np.sin(theta),-np.cos(theta)])*[1,proj])
 srows=np.unique(np.r_[[-2],np.linspace(0,h,22),knots,[h+2]])
 src=[];dst=[]
 for y in srows:
  seg=min(3,max(0,int(np.searchsorted(knots,y,side='right'))-1));portion=(y-knots[seg])/(knots[seg+1]-knots[seg])
  at=joints[seg]+(joints[seg+1]-joints[seg])*portion
  theta=R(np.interp(y,[(knots[j]+knots[j+1])*.5 for j in range(4)],angles))
  # Keep heavy equipment rigid across its width; people roll onto one side.
  cross=np.array([np.cos(theta),np.sin(theta)*proj])
  if role!='foot':cross=np.array([1.,np.sin(theta)*(.21 if role=='horse' else .13)])
  for x in (l-2,(l+r)*.5,r+2):
   src.append([x,b-y]);dst.append(at+(x-center)*cross)
 tris=[]
 for row in range(len(srows)-1):
  for col in (0,1):
   z=row*3+col;tris.extend(([z,z+1,z+3],[z+1,z+4,z+3]))
 # Translate joint system only if required to keep the object inside its cell.
 dst=np.array(dst); lo,hi=dst.min(0),dst.max(0)
 dst[:,0]+=max(0,2-lo[0])+min(0,126-hi[0])
 # Ground-plane projection: keep the visible mass at contact, not in air.
 out=warp(im,np.array(src),dst,np.array(tris));box=bbox(out,65)
 if box:
  dy=b-box[3]; temp=Image.new('RGBA',im.size);temp.alpha_composite(out,(0,dy));out=temp
 return out

def ship(im,i,role):
 if i==0:return im
 l,t,r,b=bbox(im); h=b-t;w=r-l;a=PACE[i];cx=(l+r)/2;line=b-1
 angle=(15 if role=='hull' else -5)*a
 eff=im.rotate(angle,resample=Image.Resampling.BICUBIC,center=(cx,b-.22*h))
 if role=='tracked':
  # Body settles, separately painted chassis retains its shape.
  squeeze=1-.10*a;dy=.025*h*a
  eff=eff.transform((S,S),Image.Transform.AFFINE,(1,0,0,0,1/squeeze,b-b/squeeze-dy),Image.Resampling.BICUBIC)
 else:
  dy=round(h*(.70*a**1.18));tmp=Image.new('RGBA',im.size);tmp.alpha_composite(eff,(0,dy));eff=tmp
 pix=np.array(eff).copy();yy,xx=np.indices((S,S))
 if role=='hull':
  water=line+1.2*np.sin((xx-l)*.14+i*.43)*a; factor=np.clip((water-yy)*.63+.5,0,1)
  pix[...,3]=np.uint8(pix[...,3]*factor)
 # Locally weather the upper face for a settled wreck, never a uniform fade.
 dark=np.clip((.65+.35*np.sin(xx*.17+yy*.09))*(.15 if role=='hull' else .35)*a,0,.45)
 pix[...,:3]=np.uint8(pix[...,:3]*(1-dark[...,None]));return Image.fromarray(pix)

def prepare_painted(file,idle):
 raw=Image.open(file).convert('RGBA')
 # Identify empty gutter bands: generated artwork's exact cell bounds may drift.
 alpha=np.array(raw.getchannel('A')); significant=(alpha>38)
 def cuts(v,n):
  breaks=[0]
  for k in range(1,n):
   ideal=k*len(v)/n; xs=np.arange(max(1,int(ideal-len(v)/n*.28)),min(len(v)-1,int(ideal+len(v)/n*.28)))
   score=v[xs]+.04*abs(xs-ideal)/max(1,len(v)/n);breaks.append(int(xs[score.argmin()]))
  return breaks+[len(v)]
 y=cuts(significant.sum(axis=1),2);cells=[]
 for row in range(2):
  x=cuts(significant[y[row]:y[row+1],:].sum(axis=0),4)
  for col in range(4):
   im=raw.crop((x[col],y[row],x[col+1],y[row+1]));box=bbox(im)
   if not box:raise ValueError('empty authored pose')
   cells.append(im.crop(box))
 b=bbox(idle);w,h=b[2]-b[0],b[3]-b[1]
 scale=min(w/cells[0].width,h/cells[0].height,120/max(c.width for c in cells),105/max(c.height for c in cells))
 frames=[]
 for im in cells:
  im=im.resize((max(1,round(im.width*scale)),max(1,round(im.height*scale))),Image.Resampling.LANCZOS)
  frm=Image.new('RGBA',(S,S));frm.alpha_composite(im,(round((S-im.width)/2),b[3]-im.height));frames.append(frm)
 return frames
def bake(src,out,painted):
 out.mkdir(parents=True,exist_ok=True)
 for role,types in GROUPS.items():
  for name in types.split():
   img=Image.open(src/(name+'-idle.png')).convert('RGBA').crop((0,0,S,S))
   art=painted/(name+'.png') if painted else None
   if art and art.is_file(): frames=prepare_painted(art,img)
   else:frames=[jointed(img,i,role) if role in ('foot','horse','siege') else ship(img,i,role) for i in range(8)]
   atlas=Image.new('RGBA',(4*S,2*S))
   for i,frame in enumerate(frames):atlas.paste(frame,(i%4*S,i//4*S))
   atlas.save(out/(name+'.webp'),method=5,quality=90,exact=True)
if __name__=='__main__':
 bake(Path(sys.argv[1]),Path(sys.argv[2]),Path(sys.argv[3]) if len(sys.argv)>3 else None)
