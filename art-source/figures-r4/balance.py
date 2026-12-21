"""Fit the final sculpt to the press rig, leaving animated tracks untouched."""
from pathlib import Path
import sys

import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'figures-r3'))
from faces import Model, normals


def press(source,dest):
    for tier in ('gallery','field'):
        rel=Path(tier)/'journalist.glb'
        m=Model(source/rel)
        before=m.xyz.copy()
        a=before*.175
        x,z,d=a.T
        t=np.clip((z-1.464)/.068,0,1)
        t=t*t*(3-2*t)
        t[m.tags==119]=1.
        t[(z<=1.472)&(m.tags==95)]=0.
        # The head and the eyes must change together. Transition along the
        # neck, keeping the coat neckline and upper spine attached.
        a[:,0]*=1-.091*t
        a[:,1]+=(1.753-z)*t*.086+.006*t
        a[:,2]+=(.036-d)*.098*t
        # Remove the top-heavy stance by setting the shoulders a little lower
        # and tapering the hem into the knee.
        q=np.clip((z-1.196)/.21,0,1)*np.clip((1.49-z)/.069,0,1)*np.clip((abs(x)-.044)/.149,0,1)
        a[:,1]-=.013*q
        a[:,0]*=1.-.035*q
        l=np.clip((.55-z)/.465,0,1)
        a[:,0]-=.011*l*np.sign(x)
        changed=(t+q+l)>0
        m.xyz[changed]=a[changed]/.175
        normals(m,before,changed)
        m.save(dest/rel,np.zeros(len(m.xyz),bool),None)


if __name__=='__main__':
    press(Path(sys.argv[1]),Path(sys.argv[2]))
