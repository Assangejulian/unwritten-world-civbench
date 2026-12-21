"""Rebuild the R4 Impi in Work's normalized Rigify bind space.
Usage: python impi.py <R3-with-faces> <destination>. NumPy only, no network.
"""
import argparse
from math import cos, exp, pi, sin, tau
from pathlib import Path
import json
import random
import struct
import sys
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'figures-r3'))
from military import (Figure, S, BASIS, X, Y, Z, rgb, unit, normalized, sections,
                      blend, shin, weights, rotate, rotate_towards, quat_mul, dot)
sys.path.pop(0)

HEAD, HIP = 'spine.006', 'spine'
SPEAR, SHIELD = 'hand.R', 'hand.L'


def smooth(x, a, b):
    u = np.clip((x-a)/(b-a), 0., 1.)
    return u*u*(3.-2.*u)


def bell(x, scale):
    return np.exp(-(x/scale)**2)


def original_skin(fig):
    # R3-compatible face passes can append vertices. Only remove the original
    # costume interval, including the sandals, head feathers and parade shield.
    lo, hi = (5351, 8189) if fig.low else (27272, 44078)
    if len(fig.p) < hi or not np.all(np.isin(fig.a[lo:hi, 1], [95, 154])):
        raise ValueError("Unrecognized Impi garment layout")
    fig.keep[lo:hi] = False
    return (fig.a[:, 1] == 38) & (np.arange(len(fig.p)) < lo)


def subdivide(fig, mask):
    # Centripetal edge subdivision on the body only. A global edge map ensures
    # no cracks between a refined chest and the original face / fingers.
    p = fig.p
    n = fig.data[1] @ BASIS
    tri = fig.f.astype(int)
    pairs = np.stack((tri, np.roll(tri, -1, axis=1)), axis=-1)
    enabled = mask[pairs].all(2)
    edges, idx = np.unique(np.sort(pairs[enabled], axis=1), axis=0, return_inverse=True)
    mid = np.full(tri.shape, -1, dtype=int)
    mid[enabled] = idx.ravel()+len(p)
    count = enabled.sum(1)
    faces = [tri[count == 0]]
    for splits in (1, 2, 3):
        for nrot in range(1 if splits == 3 else 3):
            active = (count == splits) & (mid[:, nrot] >= 0)
            if splits == 2:
                active &= mid[:, (nrot+1)%3] >= 0
            a, b, c = np.roll(tri[active], -nrot, axis=1).T
            u, v, w = np.roll(mid[active], -nrot, axis=1).T
            pieces = [(a,u,c), (u,b,c)] if splits == 1 else (
                [(a,u,c), (u,v,c), (u,b,v)] if splits == 2 else
                [(a,u,w), (u,b,v), (w,v,c), (u,v,w)])
            faces.extend(np.stack(q, 1) for q in pieces)
    fig.f = np.concatenate(faces)
    a, b = edges.T
    offset = dot(n[b]-n[a], p[b]-p[a])*.088
    refined = (p[a]+p[b])*.5+normalized(n[a]+n[b])*offset
    joints = np.zeros((len(a), 4), 'u1')
    masses = np.zeros_like(joints)
    for i, (first, second) in enumerate(edges):
        row = {}
        for vertex in (first, second):
            for joint, weight in zip(fig.j[vertex], fig.w[vertex]):
                if weight:
                    row[joint] = row.get(joint, 0)+int(weight)
        ranked = sorted(row.items(), key=lambda x: -x[1])[:4]
        norm = sum(w for _, w in ranked)
        for k, (joint, w) in enumerate(ranked):
            joints[i, k] = joint
            masses[i, k] = round(255*w/norm)
        masses[i, 0] = int(masses[i, 0])+255-int(masses[i].sum())
    rows = [refined @ BASIS.T / S, normalized(n[a]+n[b]) @ BASIS.T,
            fig.c[edges].mean(axis=1), joints, masses, fig.a[a]]
    for i, row in enumerate(rows):
        fig.data[i] = np.vstack((fig.data[i], row.astype(fig.data[i].dtype)))
    fig.c, fig.j, fig.w, fig.a = fig.data[2:6]
    fig.keep = np.r_[fig.keep, np.ones(len(a), bool)]
    fig.p = np.vstack((p, refined))
    return np.r_[mask, np.ones(len(a), bool)]


def torso(fig, skin):
    # Sculpt the actual MPFB body rather than overlapping muscle solids.
    # Shoulder and hip transitions are weighted by continuous distances from
    # the deform axes, not hard cuts between bones.
    x, y, z = fig.p.T.copy()
    x = np.abs(x)
    valid = skin & (z < 1.522) & (z > .158)
    arm_x = x-.188
    def segment(joint, other):
        a, b = fig.rest[[fig.bone[j+'.L'] for j in (joint, other)]]
        out = np.column_stack((x, y, z))-a
        t = np.clip(out @ (b-a)/((b-a)@(b-a)), 0, 1)
        return t, out - t[:, None]*(b-a)
    arm, radial = segment('upper_arm', 'forearm')
    fore, rfore = segment('forearm', 'hand')
    leg, quad = segment('thigh', 'shin')
    calf, ankle = segment('shin', 'foot')
    # Lower-body volume, patella and gastrocnemius.
    xyz = np.zeros_like(fig.p)
    upper_leg = (1-smooth(z, .899, .958))*smooth(z, .46, .54)
    thigh = (.13+.29*bell(leg-.51, .33))*upper_leg
    xyz += quad * thigh[:, None]
    xyz[:, 1] -= (.009*bell(leg-.67, .21)*bell(quad[:, 0]+.023, .036)
                  +.009*bell(z-.534, .046)*bell(quad[:, 0], .029))*smooth(y, -.023, -.086)*upper_leg
    xyz += ankle*(smooth(z, .159, .255)*smooth(z, .59, .47)*(.1+.22*bell(calf-.34, .19)))[:, None]
    # Shoulder width, upper-arm sweep, biceps and flexor taper.
    delt = bell(arm_x-.025, .081)*bell(z-1.37, .089)*bell(y+.015, .139)
    muscle = smooth(x, .143, .213)*smooth(z, .98, 1.18)*smooth(arm, .98, .75)
    rise = .32+.19*bell(arm-.58, .22)+.095*bell(arm-.2, .27)
    xyz += np.clip(radial, -.096, .096)*(rise*muscle)[:, None]
    xyz[:, 1] -= .016*muscle*bell(arm-.51, .245)*bell(radial[:, 0], .055)*smooth(y, -.028, -.075)
    # Anterior / middle deltoid heads, without distinct seams.
    xyz[:, 0] += .018*delt
    xyz[:, 2] += .012*delt
    xyz[:, 1] -= .017*delt*smooth(y, -.02, -.093)
    flex = smooth(x, .305, .378)*smooth(fore, .985, .65)
    xyz += np.clip(rfore, -.085, .085)*((.19+.225*bell(fore-.32,.24))*flex)[:, None]
    # Ribcage, serratus and latissimus. Do not pull an elbow into the chest.
    body = smooth(x, .245, .149)*smooth(z, .902, 1.017)*smooth(z, 1.51, 1.391)
    xyz[:, 0] += x*(.066+.107*bell(z-1.302, .123))*body
    xyz[:, 1] += (y+.02)*(.039+.075*bell(z-1.285, .207))*body
    front = smooth(y, -.018, -.108)*body
    back = smooth(y, -.018, .073)*body
    center = bell(x-.003*np.sin(z*49), .013)
    # Broad facets under the clavicle and a crescent-shaped lower pectoral edge.
    lower = 1.242+.021*((x-.079)/.091)**2
    upper = 1.409-.018*bell(x, .081)
    pec = (smooth(z, lower-.017, lower+.045)*smooth(z, upper+.037, upper-.042)
           *smooth(x, .183, .121)*(.69+.31*bell(x-.084,.066))*(.49+.51*smooth(x, -.003, .028)))
    line = bell(z-lower, .009)*bell(x-.079, .087)
    sternum = center*bell(z-1.285, .151)
    clavicle = bell(z-1.405-.019*(x/.176)+.008*np.sin(x*36), .009)*bell(x-.084, .076)
    shape = .035*pec-.006*line-.0025*sternum+.012*clavicle
    shade = .84+.089*pec-.114*line-.078*sternum+.071*clavicle
    # Rectus abdominis, obliques and navel, slightly asymmetrical intersections.
    for j, height in enumerate((1.198, 1.131, 1.061)):
        center_z = height+.006*np.sin(x*29+j*2)+.002*np.sign(fig.p[:, 0])*(-1)**j
        slab = (np.exp(-((x-.044)/.043)**4)*np.exp(-((z-center_z)/.032)**4)
                *smooth(x, -.003, .013))
        shape += (.012-.002*j)*slab
        shade += .055*slab
    for j in range(3):
        ridge = bell(z-1.224+.042*j-(x-.114)*.65, .019)*bell(x-.111, .036)
        shape += .008*ridge
        shade += .055*ridge
    navel = bell(x,.009)*bell(z-1.056,.007)
    shape -= .007*navel
    shape += .0028*bell(x-.117,.008)*bell(z-1.282,.009)
    shape += .007*bell(x-.052,.064)*bell(z-1.161,.103)
    shade -= .35*navel+.084*center*bell(z-1.142,.08)
    xyz[:, 1] -= front*shape
    xyz[:, 1] += back*(.016*bell(x-.087,.063)*bell(z-1.312,.095)
                       -.009*bell(x,.016)*bell(z-1.27,.13))
    scapula = bell(x-.107,.079)*bell(z-1.351+.23*(x-.084),.068)
    lat = bell(x-.115,.044)*bell(z-1.237-.46*(x-.077),.104)
    lumbar = bell(x-.04,.026)*bell(z-1.132,.103)
    xyz[:, 1] += back*(.016*scapula+.014*lat+.008*lumbar)
    shade += .028*bell(x-.046,.041)*bell(z-1.177,.13)
    # Integrate the natural neck taper under the face pass.
    neck = smooth(z, 1.387, 1.465)*smooth(z, 1.524, 1.485)*bell(x,.138)
    xyz[:, 0] += x*.191*neck
    xyz[:, 1] -= .011*neck*bell(x-.037, .014)*smooth(y, -.023, -.075)
    xyz[:, 0] *= np.sign(fig.p[:, 0])
    fig.p[valid] += xyz[valid]
    umbra = (1.-.108*bell(z-1.204,.17)*bell(x-.16,.036))
    shading = (1.+(shade-.856)*front-.148*back*bell(x,.018))*umbra
    shading *= 1.+.039*np.cos(x*225+z*192)*np.sin(186*y-157*z)
    shading += back*(.179*scapula+.125*lat-.151*bell(x-.065,.019)*bell(z-1.226,.107))
    # Clear the covered portions of calf and biceps. Preserve the silhouette at
    # the cuff seams, then ease the hidden skin into the pile over 3 cm.
    for side in ['L','R']:
        for arm in [True, False]:
            src=('upper_arm.' if arm else 'shin.') + side
            dst=('forearm.' if arm else 'foot.') + side
            a,b = fig.rest[[fig.bone[src],fig.bone[dst]]]
            line = b-a
            length = np.linalg.norm(line)
            axis = line/length
            amount = ((fig.p-a)@axis)/length
            center = a+line*amount[:,None]
            offset = fig.p-center
            width = np.linalg.norm(offset,axis=1)
            if arm:
                ramp = smooth(amount,.274,.412)*smooth(amount,.885,.712)
                radius = .071
            else:
                ramp = smooth(amount,.043,.141)*smooth(amount,.829,.596)
                radius = .056
            affected = valid & (width < .134) & (ramp>0)
            factor = np.maximum(0.,1.-radius/np.maximum(width,.001))*ramp
            fig.p[affected] -= offset[affected]*factor[affected,None]
    fig.c[valid, :3] = np.clip(fig.c[valid, :3]*shading[valid,None],0,65535)
    # Warm undertones around the elbows; subtle striations over pecs and deltoids.
    pec_detail = (front*pec+.52*delt)*np.sin(z*254+x*21+np.sin(x*72)*1.7)
    highlight = .047*pec_detail+.103*bell(z-1.334,.048)*bell(x-.077,.049)*front
    highlight += .098*bell(x-.205,.061)*bell(z-1.401,.06)*smooth(y,-.01,-.08)
    highlight -= .47*bell(x-.117,.008)*bell(z-1.282,.009)*front
    fig.c[valid, :3] = np.clip(fig.c[valid,:3]*(1.+highlight[valid,None]),0,65535)
    # Recompute the body normals with the glTF export reflection restored once.
    tri = fig.f[:, ::-1]
    a,b,c = fig.p[tri].transpose(1,0,2)
    normal = np.cross(b-a,c-a)
    acc = np.zeros_like(fig.p)
    for indices in tri.T:
        np.add.at(acc, indices, normal)
    changed = valid & (np.linalg.norm(acc, axis=1) > 1.e-9)
    fig.data[1][changed] = normalized(acc[changed]) @ BASIS.T


def physique(fig):
    skin = original_skin(fig)
    if not fig.low:
        x,y,z = fig.p.T
        near = (skin & (z > .361) & (z < 1.513) & (np.abs(x) < .472))
        body = subdivide(fig, near)
        skin = np.r_[skin, np.ones(len(fig.p)-len(skin), bool)]
        chest = body & (fig.p[:,2] > .994) & (np.abs(fig.p[:,0]) < .235)
        subdivide(fig, chest)
        skin = np.r_[skin, np.ones(len(fig.p)-len(skin), bool)]
    torso(fig, skin)



def lock(fig, root, mid, tip, side, normal, width, col, bone, n=5):
    # A concave strand with a center ridge, painted root and split tapered tip.
    width *= .5
    vertices, tints = [], []
    for i in range(n):
        t = i/(n-1)
        p = root*(1.-t)**2+mid*2*t*(1-t)+tip*t*t
        radius = width*(.48+.58*sin(t*pi)**.82)*(1.-.95*t**6)
        edge = .47+.23*t
        high = .82+.41*t+.26*sin(pi*t)
        vertices.extend((p-side*radius, p+normal*(radius*.47), p+side*radius))
        tints.extend([col*edge,col*high,col*(edge+.046)])
    flip = np.dot(np.cross(side, tip-root), normal) < 0
    fig.mesh(vertices, sections(n,3), tints, bone, flip=flip)


def circ(axis):
    first = unit(np.cross(axis, Y if abs(axis[1]) < .88 else Z))
    return first, np.cross(axis, first)


def feather(fig, root, axis, r, h, colors, bone, count, rng):
    u, v = circ(axis)
    fig.tube([root, root+axis*h*.68, root+axis*h], (r*.56,r*.74,r*.06),
             colors[0], bone, n=6 if fig.low else 11)
    for i in range(count):
        a = tau*i/count
        d = u*cos(a)+v*sin(a)
        width = r*rng.uniform(.32,.8)
        tip = root+axis*h*rng.uniform(.63,1.149)+d*r*rng.uniform(.48,1.14)
        mid = root+axis*h*.61+d*r*1.25
        lock(fig, root+d*r*.49, mid, tip, np.cross(d,axis), d, width,
             rgb(rng.choice(colors)), bone, n=3 if fig.low else 5)


def headpiece(fig, rng):
    # Inclined, beaded double braid above the brows with a swept horsehair crest.
    p = fig.p
    mask = (fig.a[:, 1] == 119) & (p[:,2] > 1.678)
    peak = np.clip(p[mask,2].max(), 1.748, 1.802) if np.any(mask) else 1.752
    def band(a):
        return np.array([.103*sin(a), -.057-.121*cos(a), 1.646+.031*cos(a)])
    n = 20 if fig.low else 54
    for height in [-.009,.01]:
        line = [band(a)+Z*height for a in np.linspace(0,tau,n+1)]
        fig.tube(line, .012, '65411e', HEAD, n=5 if fig.low else 7)
    for i in range(n):
        a = tau*i/n
        d = np.array([sin(a), -cos(a), 0])
        for j in [-1,1]:
            s = a+.21*j*tau/n
            da = tau/n*.423
            pts = [band(s+u*da)+Z*(.009*j+.003*u)+d*.01 for u in [-1,0,1]]
            tint = ('d8b876','af7d3e','d5a556','ddc18b')[i%4]
            fig.tube(pts, [.006,.009,.006] if not fig.low else .009,
                     tint, HEAD, 24, n=4 if fig.low else 6)
    root = np.array([-.036,-.039,peak-.024])
    fig.tube([root,root+Z*.041], [.041,.036], '382619', HEAD, n=7 if fig.low else 13, close=True)
    for level in range(2):
        fig.tube([root+Z*(.011+j*.008+level*.014) for j in range(2)], .04,
                 '936339' if not level else 'bb9759', HEAD, n=8 if fig.low else 14)
    center = root+Z*.034
    for i in range(11 if fig.low else 34):
        a=tau*i/(11 if fig.low else 34)
        r=cos(a)*X+sin(a)*Y
        d=center+np.array([-.077,.156,.06])+r*rng.uniform(.021,.066)+Z*rng.uniform(-.048,.061)
        m=center+np.array([-.023,.081,.147])+r*.054
        lock(fig,center+.024*r,m,d,np.cross(r,Z),r,.025,rgb(rng.choice(
             ['5e381f','724634','573521','422a1c'])),HEAD,4 if fig.low else 6)
    for layer in range(2 if not fig.low else 1):
        count = 10 if fig.low else 26
        for i in range(count):
            t = i/(count-1)
            x = 2*t-1.
            r = center+np.array([.018*x,.009*layer,.005*cos(t*11)])
            m = r+np.array([-.05+.052*x,.044,.12+.026*layer+.006*x])
            d = r+np.array([-.097+.095*x, .152-.042*x+.018*layer, .084+.039*x])
            d += np.array([rng.uniform(-.022,.022), rng.uniform(-.028,.028), rng.uniform(-.023,.023)])
            side = unit(np.array([.69, .74, .11*x]))
            col = rgb(rng.choice(['513421','42271a','704829','8c5d36','33251c']))
            lock(fig,r,m,d,side,-Y,.024 if not fig.low else .045,col,HEAD,3 if fig.low else 6)


def fur_cuffs(fig, rng, side, arm):
    part = 'upper_arm' if arm else 'shin'
    bone = part+'.'+side
    end = ('forearm.' if arm else 'foot.')+side
    start, stop = fig.rest[[fig.bone[bone],fig.bone[end]]]
    axis = unit(stop-start)
    first, second = circ(axis)
    width = .086 if arm else .074
    t0 = .365 if arm else .14
    length = .132 if arm else .263
    center = start+t0*(stop-start)
    def wt(p):
        f = ((p-start)@axis)/np.linalg.norm(stop-start)
        if not arm:
            return shin(side, np.clip(f,0.,.99))
        # Stop short of the elbow. The undercoat covers the cuff seam while the
        # tips stay clear of the twisting forearm when the hand lifts the spear.
        amount = blend((f-.06)/.48)
        return {bone: 1-amount,bone+'.001':amount}
    def radial(a):
        return first*cos(a)+second*sin(a)
    seg = 12 if fig.low else 30
    fig.tube([center+axis*t*length for t in (0., .24, .45, .76)],
             [width*.91,width*1.12,width*1.21,width*.86], 'b7915e', wt, n=seg)
    tones = ['c19a68','f4dfaf','d2a865','efd7af','d6b181','c19d69','c79660']
    for layer in range(1 if fig.low else 3):
        n = (15 if arm else 20) if fig.low else (38 if arm else 46)
        for i in range(n):
            a = tau*(i+layer*.26+rng.uniform(-.22,.22))/n
            spread = rng.uniform(-.27,.27)+.13*sin(5.*a)
            r = radial(a)
            u = np.cross(axis, r)
            top = center+width*r*(.94+.025*layer)+axis*rng.uniform(-.005,.009)
            h = length*rng.uniform(.828,1.16)*(1.-.121*layer if not fig.low else 1)
            mid = center+width*radial(a+spread*.33)*(1.38+.12*layer+.107*sin(a*9))+axis*h*.48
            spread_factor = (1.08 if not arm else 1.14)+.116*layer+rng.uniform(-.094,.13)
            tip = center+width*radial(a+spread)*spread_factor+axis*h
            w = rng.uniform(.019,.033) if not fig.low else (.05 if arm else .042)
            C = rgb(rng.choice(tones))*(.86+layer*.084 if not fig.low else 1)
            lock(fig,top,mid,tip,u,r,w,C,wt,3 if fig.low else 5)
            if not fig.low and i%2 == layer%2:
                lock(fig,top,mid+r*.003,tip-u*.011+axis*.008,u,r,w*.34,
                     C*1.16,wt,4)
    if not fig.low:
        for j in range(25):
            a = tau*(j+.48)/25
            r = radial(a)
            u = np.cross(axis,r)
            top = center+width*r*1.01
            mid = center + width*radial(a+.09)*1.62 + axis*length*.43
            tip = center + width*radial(a+.17)*rng.uniform(1.11,1.46)+axis*length*rng.uniform(.71,1.21)
            lock(fig,top,mid,tip,u,r,.008,rgb('fae1b6'),wt,n=5)
        # Outer clumps sit clear of the fine undercoat, ending at varied lengths.
        for i in range(22):
            a = tau*(i+rng.random()*.42)/22
            r = radial(a)
            u = np.cross(axis,r)
            top = center+width*r*1.079
            mid = center+width*radial(a-.071)*rng.uniform(1.721,2.057)+axis*length*.52
            tip = center+width*radial(a+.11)*rng.uniform(1.13,1.42)+axis*length*rng.uniform(.64,1.033)
            tint = rgb(rng.choice(['edce9e','ba915a','e3be88','f0dbaf']))
            lock(fig,top,mid,tip,u,r,.025,tint,wt,n=6)
    # Twisted plait along the attachment edge.
    for i in range(1 if fig.low else 2):
        ang = np.linspace(0, tau, 15 if fig.low else 89)
        pts = [center+radial(a)*(width+.003+.0031*sin(23*a+i*pi))
               +axis*(-.002+.0048*cos(23*a+i*pi)) for a in ang]
        fig.tube(pts, .008, 'ae8450' if i else 'efce8e', wt, n=4 if fig.low else 6)


def pelt_weights(p):
    x, _, z = p
    transition = blend((x+.093)/.186)
    a = blend((1.028-z)/.381)*(.59+.228*min(1,abs(x)/.218))
    return {HIP:1-a,'thigh.L':transition*a,'thigh.R':(1-transition)*a}


def pelt(fig,rng):
    # Layered hide strips. Spots, pale edges, ridges and seams are vertex colors
    # on the individual pieces, so no UV coordinates or texture fetches are needed.
    def skirt(a,t,d=0):
        bell = sin(t*pi)
        spread = t**.67
        warp = .0035*sin(12*a+t*1.86)+.003*cos(17*a+t*.53)
        dx = .17+.072*spread+.013*bell+warp+d
        dy = .133+.068*spread+.024*bell+warp+d
        return np.array([dx*sin(a), -.022-dy*cos(a), 1.012-.416*t])
    rows, cols = (6,24) if fig.low else (13,72)
    inner = [skirt(tau*j/cols, i/(rows-1)*.924, -.007) for i in range(rows) for j in range(cols)]
    fig.mesh(inner, sections(rows,cols,True), '55331e', pelt_weights, flip=True)
    for layer, count in [(0,16), (1,16)]:
        if fig.low and layer: continue
        for panel in range(count):
            center = tau*(panel+.26+layer*.54)/count
            offset = .002+layer*.011
            delta = (1.-.224*layer)*pi/count
            length = (1.-.23*layer)*rng.uniform(.937,1.036)
            light = int(panel+layer)%3 != 1
            hide = rng.choice(['cb914f', 'be8c4e', 'dfb175']) if light else rng.choice(['774222','9c632d','a76d35'])
            if layer: hide = 'e4b980' if panel%2 else 'bf8043'
            m,n = (6,4) if fig.low else (33,12)
            q = [(rng.uniform(.13,.86), (j+rng.uniform(.1,.91))/10,
                  rng.uniform(.073,.21), rng.uniform(.021,.061)) for j in range(10)]
            colors,points=[],[]
            for i in range(m):
                t = i/(m-1)
                for j in range(n):
                    u = j/(n-1)
                    a = center+delta*(u*2.-1.)*(.953+.042*sin(t*3.8))
                    a += .027*t*sin(5*center+t*1.1)
                    d = offset+.0065*sin(u*pi)+.0025*cos(t*10+u*21)
                    frac = length*t+.042*t**7*(sin(u*22+panel)+.55*cos(u*13))
                    points.append(skirt(a,frac,d))
                    edge = abs(u-.5)*2
                    shine = (.94+.111*sin(2*pi*u+.31)+rng.uniform(-.084,.088))*(1.-.19*edge**5)
                    pigment = rgb(hide)*shine
                    if not fig.low:
                        spot = min(((u-cx)/w)**2+((t-cy)/h)**2 for cx,cy,w,h in q)
                        if spot < 1.6 and layer == 1 or spot < 1.1 and light:
                            pigment = rgb('4b2918' if spot<.6 else '774123')*(.89+.24*spot)
                    elif (i+panel*2)%3==1 and j==1+panel%2:
                        pigment = rgb('56301e')
                    colors.append(pigment)
            fig.mesh(points,sections(m,n),colors,pelt_weights,flip=True)
            if not fig.low:
                for i in range(12):
                    a = center+delta*(i/6.-.96)
                    r = np.array([sin(a), -cos(a), 0])
                    top = skirt(a,length-.087,offset+.006)
                    tip = skirt(a+.01,length+rng.uniform(.012,.077),offset+.006)
                    lock(fig,top,(top+tip)*.5+.003*r,tip,np.cross(r,Z),r,
                         rng.uniform(.007,.015),rgb(hide),pelt_weights,3)
    # Padded, rolled hide belt: asymmetric small rosettes on tan leather.
    n,m = (30,6) if fig.low else (136,17)
    rosettes = [(rng.random()*tau,rng.uniform(.1,.9),rng.uniform(.041,.092)) for _ in range(44)]
    pts,tint=[],[]
    for i in range(m):
        f = i/(m-1)
        z = .982+f*.093
        d = .004+.005*sin(f*tau)**2+.0015*cos(f*31)
        for j in range(n):
            a=j*tau/n
            pts.append([(.167+d)*sin(a),-.018-(.134+d)*cos(a),z+.003*sin(3*a)])
            if fig.low:
                v = .34 if j%3==1 and i%3==1 else 1.
            else:
                dist = min(((a-x)/w)**2+((f-y)/.151)**2 for x,y,w in rosettes)
                v = .086 if dist < .64 else .321 if dist < 1.2 else 1.
            tint.append(rgb('d7a064')*(.82+.21*sin(f*4*pi)+rng.uniform(-.082,.082))*v)
    fig.mesh(pts,sections(m,n,True),tint,lambda p:weights(p[2]))
    welt = [np.array(u) for u in pts[-n:]]
    cap = welt+[w*[.762,.693,1.]+Y*(-.011)+.004*Z for w in welt]
    fig.mesh(cap,sections(2,n,True),'875b33',lambda p:weights(p[2]))
    for k in (0,1):
        path = [pts[j+k*n*(m-1)] for j in range(n)]
        fig.tube(path+[path[0]], .005, '744226', lambda p:weights(p[2]),n=4)



def tracks(fig, clip):
    return {(fig.names[h['target']['node']-1], h['target']['path']):
            fig.data[clip['samplers'][h['sampler']]['output']].astype(float)
            for h in clip['channels']}


def unpose(fig, data, bone, begin):
    # Work mounts tools in the posed first frame. Re-express all vertices in
    # that hand's inverse bind frame once, without adding runtime attachments.
    xyz = np.array(fig.pts[begin:])@BASIS.T/S
    p = data[bone,'translation'][0]
    inv = data[bone,'rotation'][0]*[-1,-1,-1,1]
    scale = data[bone,'scale'][0] if (bone,'scale') in data else 1.
    local = rotate(normalized(inv),xyz-p)/scale
    fig.pts[begin:] = list(local@BASIS*S+fig.rest[fig.bone[bone]])


def shield(fig, rng, grip, data):
    start = len(fig.pts)
    bone = SHIELD
    # The painted shield is a single bowed oxhide front with a tied center staff.
    # Dark/white patches are sampled in physical coordinates to avoid stretching
    # a repeated pattern around the tips.
    o = grip + np.array([-.004,-.115,-.128])
    half_h = .512
    def width(s):
        return .189*(.012+.988*max(0.,1.-abs(s)**1.76)**.766)
    def surface(x,z,offset=0):
        return o+np.array([x,(1.45*x*x+.047*x)+.044*(z/half_h)**2-offset,z])
    def uv(a,b,d=0):
        return surface(width(b)*a,b*half_h,d)
    def marking(x,z):
        edge = .014*sin(x*57+z*22)+.023*sin(x*91-z*41)+.021*sin(x*124+z*87)+.009*cos(x*332+z*162)
        return z+1.198*x+.019*sin(z*16+x*37)+edge
    def color(x,z):
        lower = -.137-.048*sin(x*17+z*8+.82)-.020*sin(x*13-1)
        mark = marking(x,z)
        white = lower < mark < .14-.048*cos(x*19-z*8)
        dark = rgb('251d19') if x<.05 else rgb('201a18')
        return rgb('ead7b0') if white else dark
    n,m = (15,28) if fig.low else (74,141)
    P,C=[],[]
    for i in range(m):
        b=2*i/(m-1)-1
        for j in range(n):
            a=2*j/(n-1)-1
            p=uv(a,b)
            x,_,z = p-o
            C.append(color(x,z)*(.91+.121*cos(x*425+z*63)+rng.uniform(-.15,.16)))
            P.append(p)
    fig.mesh(P,sections(m,n),C,bone)
    n,m = (5,16) if fig.low else (18,36)
    pts = [uv(2*j/(n-1)-1, 2*i/(m-1)-1, -.009) for i in range(m) for j in range(n)]
    fig.mesh(pts,sections(m,n),[rgb('a87948')*rng.uniform(.76,1.) for _ in pts],bone,flip=True)
    for side in [-1,1]:
        points = [uv(side,b,-.004) for b in np.linspace(-1.,1.,21 if fig.low else 72)]
        fig.tube(points,.0078,'5d3c24',bone,n=4 if fig.low else 7)
        if not fig.low:
            for j in range(21):
                b=-.938+1.876*j/20.
                fig.tube([uv(side*.921,b,.003),uv(side*1.025,b,-.002),uv(side*.93,b,-.009)],
                         .0028,'c49a6a',bone,n=4)
    shaft = [o+np.array([0.,.006+.039*(b/half_h)**2,b]) for b in np.linspace(-.584,.585,15)]
    fig.tube(shaft,.016,'5e3a22',bone,n=6 if fig.low else 10,close=True)
    for end in [-1,1]:
        center=o+np.array([0., .044, end*.539])
        fig.tube([center-Z*.042,center+Z*.041], [.016,.015], '74502b',bone,n=6,close=True)
        for k in range(-2,3,2 if fig.low else 1):
            c=center+Z*.012*k
            fig.tube([c,c+.006*Z],.019,'b17844',bone,n=5 if fig.low else 9)
    feather(fig,shaft[-1]-.027*Z,Z,.039,.106,
            ['ad7d45','81512b','c69657','e7c07e'],bone,8 if fig.low else 33,rng)
    # Two columns of raised square rawhide loops and a dark vertical sinew cord.
    row_count = 14 if fig.low else 27
    for j in range(row_count):
        z = (j/(row_count-1)-.5)*.781
        for direction in [-1.,1.]:
            radius = .009 if not fig.low else .011
            pigment = 'e6c896' if marking(.024*direction,z)>.098 or marking(.024*direction,z)<-.11 else '37271c'
            line=[surface(x*direction,z+.002*cos(3*j+10*x),d) for x,d in [
                (.005,.006),(.022,.011),(.049,.008)]]
            fig.tube(line, radius,pigment,bone,n=4 if fig.low else 6,squeeze=.79,up=Y)
    fig.tube([surface(0.,z,.011) for z in np.linspace(-.454,.454,15)],
             .0065,'4b3021',bone,n=4 if fig.low else 7)
    # Handle, hidden from the front, joins both ends to the wooden spine.
    fig.tube([grip+np.array([.01,-.085,-.14]),grip-.105*Z,grip+.098*Z,
              grip+np.array([.01,-.079,.137])],.019,'663a1e',bone,n=6 if fig.low else 9)
    unpose(fig,data,bone,start)


def spear(fig, grip, data):
    start = len(fig.pts)
    bone = SPEAR
    v = unit(np.array([-.044,.018,1.]))
    # Red-brown burnished hardwood, split hide grip and a forged central ridge.
    def rod(low,high,r,color,metal=0):
        fig.tube([grip+v*low,grip+v*high],r,color,bone,metal,6 if fig.low else 12,close=True)
    rod(-.166,.249,[.014,.016],'714022')
    rod(-.124,.121,.017,'56301d')
    rod(-.172,-.142,[.021,.017],'492619')
    rod(.214,.272,[.021,.017],'735438',81)
    if not fig.low:
        for i in range(26):
            a = -.119+i*.0091
            line=[]
            for b in np.linspace(0.,tau,9):
                line.append(grip+v*(a+b*.0014)+.0178*(X*cos(b)+Y*sin(b)))
            fig.tube(line,.00145,'ad7449' if i%3==1 else '995b35',bone,n=4)
    for a in [.129,.198,.234,.242,.252]:
        rod(a,a+.005,.020,'bc9054',93)
    w0 = unit(np.cross(v,-Y))
    w = w0*cos(1.04)+np.cross(v,w0)*sin(1.04)
    n = np.cross(v,w)
    # Long, leaf-shaped iklwa, with a dark fuller on either side of a polished rib.
    shape = [( .249,.015),(.276,.024),(.326,.041),(.358,.039),(.417,.025),(.511,.0008)]
    for side in [-1.,1.]:
        p,colors=[],[]
        for z,r in shape:
            for dx,dy,c in [(-1,0,'d3cfba'),(-.86,.24,'696963'),(-.24,.51,'89887e'),
                             (0,1.,'c3bba2'),(.24,.55,'575b5a'),(.86,.24,'98988e'),(1,0,'cec9b5')]:
                p.append(grip+v*z+r*w*dx+n*(.008*dy*side*min(1.,r/.015)))
                colors.append(rgb(c))
        fig.mesh(p,sections(len(shape),7),colors,bone,157,flip=side>0)
    unpose(fig,data,bone,start)



def left_or_right(bone, side):
    return ('.'+side in bone and bone.startswith(
        ('upper_arm.', 'forearm.', 'hand.', 'thumb.', 'palm.', 'f_')))


def grip_at_idle(fig, data, bone):
    # The saved first-frame palm anchors from Work's props.py. They correspond
    # to the midpoint of the shield handle and the center of the spear wrap.
    home = (np.array([-.51079,-.28175,.99612]) if bone==SPEAR else
            np.array([.50879,-.28374,.9982]))
    offset = BASIS@(home-fig.rest[fig.bone[bone]])/S
    q = normalized(data[bone,'rotation'][0])
    return (data[bone,'translation'][0]+rotate(q,offset))@BASIS*S


def stance(fig):
    # Solve each arm on its original two-link reach sphere. The right hand
    # carries the short blade low between thrusts. The shield stays off the hip.
    for clip in fig.doc['animations']:
        name=clip['name']
        src=tracks(fig,clip)
        for side in ('R','L'):
            arm='upper_arm.'+side
            elbow='forearm.'+side
            wrist='hand.'+side
            a,e,w=(src[b,'translation']@BASIS*S for b in (arm,elbow,wrist))
            ts=np.linspace(0.,1.,len(a))
            if name=='attack':
                u = smooth(ts,.00,.29)*smooth(ts,.986,.61)
                thrust=smooth(ts,.145,.442)*smooth(ts,.847,.525)
            elif name=='work':
                u=.82*smooth(ts,.025,.31)*smooth(ts,.97,.68)
                thrust=u*.7
            elif name=='death':
                u=smooth(ts,0.,.412)
                thrust=ts*0.
            elif name=='hurt':
                u=.58*smooth(ts,0.,.38)*smooth(ts,1.,.58)
                thrust=ts*0.
            else:
                u=ts*0.
                thrust=u
            rest=(1.-u)[:,None]
            if side=='R':
                aim=(1.-u)*2.008
                axis=unit(np.array([.667,.754,-.021]))
                # The export basis is reflected; axes of a rotation pick up det(M).
                rotation=np.column_stack((-np.sin(aim[:,None]*.5)*(BASIS@axis),
                                          np.cos(aim*.5)))
                target=w+rest*np.array([-.017,.162,-.210])
                if name=='attack':
                    target-=np.column_stack((.049*u,.024*thrust,np.zeros(len(a))))
                if name=='move':
                    target+=np.sin(tau*ts[:,None])*np.array([.009,.066,.018])
            else:
                rotation=np.zeros((len(a),4));rotation[:,3]=1.
                target=w+rest*np.array([.004,.073,-.075])
                if name=='hurt':
                    target+=u[:,None]*np.array([.115,-.192,.018])
                if name=='attack':
                    target+=u[:,None]*np.array([.017,.023,-.034])
            up=e-a
            fore=w-e
            p=np.linalg.norm(up,axis=1,keepdims=True)
            q=np.linalg.norm(fore,axis=1,keepdims=True)
            hand_axis=normalized(target-a)
            reach=np.minimum(np.linalg.norm(target-a,axis=1,keepdims=True),p+q-.009)
            hand=a+reach*hand_axis
            t=(p*p-q*q+reach*reach)/(2*reach)
            pole=up+rest*np.array([-.022 if side=='R' else .018,.057,0.])
            pole=normalized(pole-dot(pole,hand_axis)*hand_axis)
            mid=a+t*hand_axis+np.sqrt(np.maximum(0.,p*p-t*t))*pole
            r1=rotate_towards(up@BASIS.T,(mid-a)@BASIS.T)
            r2=rotate_towards(fore@BASIS.T,(hand-mid)@BASIS.T)
            for ch in clip['channels']:
                key=fig.names[ch['target']['node']-1]
                path=ch['target']['path']
                if not left_or_right(key, side) or path=='scale':
                    continue
                if key.startswith('upper_arm.'):
                    old,new,rot=a,a,r1
                elif key.startswith('forearm.'):
                    old,new,rot=e,mid,r2
                else:
                    old,new,rot=w,hand,rotation
                if path=='rotation':
                    value=normalized(quat_mul(rot,src[key,path]))
                else:
                    value=new@BASIS.T/S+rotate(rot,src[key,path]-old@BASIS.T/S)
                fig.data[clip['samplers'][ch['sampler']]['output']][:]=value


def barefoot(fig):
    # Removing the original sandals exposes a vertical offset on the bare feet.
    # Move all deform joints by the same amount: hand IK and root motion survive.
    mask = (fig.a[:,1]==38) & (fig.p[:,2]<.155)
    xyz = fig.p[mask]
    for clip in fig.doc['animations']:
        data=tracks(fig,clip)
        size=next(iter(data.values())).shape[0]
        feet=np.zeros((len(xyz),size,3))
        for slot in range(4):
            joints=fig.j[mask,slot]
            masses=fig.w[mask,slot]
            for j in np.unique(joints[masses>0]):
                sel=(joints==j)&(masses>0)
                key=fig.names[j]
                off=(xyz[sel]-fig.rest[j])@BASIS.T/S
                scl=data.get((key,'scale'),1.)
                val=rotate(data[key,'rotation'],off[:,None,:]*scl)+data[key,'translation']
                feet[sel]+=val*(masses[sel]/255)[:,None,None]
        lift=.0015/S-feet[:,:,1].min(0)
        if clip['name']=='death':
            lift*=smooth(np.linspace(0,1,size),.54,.15)
        for h in clip['channels']:
            if h['target']['path']=='translation':
                channel=clip['samplers'][h['sampler']]['output']
                fig.data[channel][:,1]+=lift


def finish(fig, dest, regions):
    # Reuse the game's existing fur and hide BRDF tags. All node and animation
    # metadata are left untouched. Only the new vertex material bytes change.
    fig.finish(dest)
    blob = bytearray(dest.read_bytes())
    end = struct.unpack_from('<I', blob, 12)[0]+20
    obj = json.loads(blob[20:end])
    pointer = obj['meshes'][0]['primitives'][0]['attributes']['_ALLOY']
    accessor = obj['accessors'][pointer]
    view = obj['bufferViews'][accessor['bufferView']]
    values = np.frombuffer(blob, 'u1', count=accessor['count']*4, offset=end+8+view['byteOffset']).reshape(-1,4)
    offset = int(fig.keep.sum())
    for start, stop, mat in regions:
        values[start+offset:stop+offset,1] = mat
    dest.write_bytes(blob)


def build(root,dest):
    if root.resolve()==dest.resolve():
        raise ValueError('Do not modify the source rig')
    for lod in ('gallery','field'):
        fig=Figure(root/lod/'zulu_impi.glb')
        rng=random.Random(71934)
        data=tracks(fig,fig.doc['animations'][0])
        physique(fig)
        headpiece(fig,rng)
        begin=len(fig.pts)
        pelt(fig,rng)
        skirt_end=len(fig.pts)
        for s in ('L','R'):
            fur_cuffs(fig,rng,s,True)
            fur_cuffs(fig,rng,s,False)
        cuff_end=len(fig.pts)
        shield(fig,rng,grip_at_idle(fig,data,SHIELD),data)
        spear(fig,grip_at_idle(fig,data,SPEAR),data)
        stance(fig)
        barefoot(fig)
        finish(fig,dest/lod/'zulu_impi.glb', [(begin,skirt_end,225),(skirt_end,cuff_end,8)])


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('source',type=Path)
    p.add_argument('destination',type=Path)
    args=p.parse_args()
    build(args.source,args.destination)
