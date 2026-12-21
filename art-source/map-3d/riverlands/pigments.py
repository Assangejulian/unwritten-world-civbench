"""Small repeating brush studies. Colour lives on the meshes; this sheet holds value."""
import numpy as np


def paint(image):
    rng = np.random.default_rng(3277)
    sheet = np.ones((512, 256, 4), dtype=np.float32)
    bands = {}
    bottom = 0

    def add(name, values):
        nonlocal bottom
        h = len(values)
        # Replicate the last brush strokes at both edges for the mip filter.
        value = np.round(np.clip(values, .09, 1) * 40) / 40
        sheet[bottom:bottom+h+6, :, :3] = np.pad(value, ((3,3),(0,0)), mode='edge')[:, :, None]
        bands[name] = (bottom+3.5, bottom+h+2.5)
        bottom += h+6

    y, x = np.mgrid[:58, :256]
    noise = rng.normal(0, .047, x.shape)
    def wash(pitch, depth):
        # Soft strokes, tiled across the long axis.
        cells = rng.uniform(-1, 1, (2+58//depth, 256//pitch))
        i, j, u, v = x//pitch, y//depth, x%pitch/pitch, y%depth/depth
        k = (i+1)%cells.shape[1]
        return (cells[j,i]*(1-u)+cells[j,k]*u)*(1-v)+(cells[j+1,i]*(1-u)+cells[j+1,k]*u)*v

    paper = .84 + .092*wash(16, 9) + .11*wash(4, 2) + noise
    grain = x+1.6*np.sin(x*np.pi/32+y*.06)+.43*np.cos(x*np.pi/8-y*.11)
    reed = .80+noise+.079*np.cos(grain*.98)+.095*np.cos(grain*2.94)
    add('reed', reed[:42] + .08*wash(2,14)[:42] - .14*(grain[:42]%13 < 1.4))
    add('wood', (.76 + noise + .096*np.sin(grain*1.32) + .14*wash(2,16) + .077*wash(8,10))[:34])
    add('earth', (paper + .10*wash(32, 11) - .18*(noise < -.083))[:42])
    add('grass', (paper + .18*wash(4,4) + .16*wash(16,11) - .14*(noise<-.05))[:32])
    fracture = (x*.29 + y + 4*wash(8,7) + 1.1*wash(2,3))%13
    add('rock', (paper + .13*wash(8,7) - .21*(fracture < 1.1) + .11*(fracture > 11.8))[:42])
    for name, width, height, count in [('brick',16,8,4),('paving',32,14,3)]:
        row = y//height
        u = (x+width*.5*(row%2))%width
        v = y%height
        stones = rng.uniform(-.105,.09,(8,22))
        variation = stones[row,((x+width*.5*(row%2))//width).astype(int)]
        joints = (u<1.15)|(v==0)
        rim = ((u<2.1)|(v==1)) & ~joints
        add(name,(paper+variation-.29*joints+.15*rim)[:height*count])
    for name, width in [('tiles',8),('slate',16)]:
        u = ((x+(y//8%2 if name=='slate' else 0)*7)%width)/width
        roll = np.cos((u-.46)*np.pi*2)
        v = (y+np.round(1.2*roll))%8
        add(name,(paper+.109*roll-.29*(v==0)+.12*(v==1)-.19*(u<.1))[:40])
    add('leaf', (paper+.218*wash(4,4)+.12*wash(2,1)-.16*(noise<-.04))[:34])
    add('fur', (paper+.067*np.sin(grain*2.81)+.082*wash(2,5))[:18])
    add('canvas', (paper+.054*np.sin(x*2.76)+.053*np.cos(y*2.67))[:22])
    motif = np.abs((x%32)/32-.5)+np.abs(y/14-.5)
    add('cloth', (paper-.36*((motif<.41)&(motif>.22))-.32*(y%12<2))[:14])
    assert bottom == len(sheet)
    image.scale(256,512)
    image.pixels.foreach_set(sheet.ravel())
    image.pack()
    return bands
