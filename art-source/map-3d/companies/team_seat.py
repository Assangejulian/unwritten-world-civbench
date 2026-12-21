"""Seat the guard above the footboard, and tuck the dhoti under its belt."""
from pathlib import Path
import math,json,struct,sys
def fit(joint,x,y,z):
    if joint in ('thighR','thighL'):
        f=1 if joint=='thighR' else -1
        if f*x<.214:x=f*(.017+.197*math.exp((f*x-.214)/.197))
    if joint in ('footL_C','footR_C'):
        y+=.026
    # The crown of the folded textile disappears beneath the howdah.
    if joint=='mount' and abs(x)<1.52 and -2.57<z<.391 and 9.244<y<9.493:
        y=9.214
    return x,y,z

def fit_glb(path):
    raw=bytearray(path.read_bytes())
    length=struct.unpack_from('<I',raw,12)[0]
    a=json.loads(raw[20:20+length])
    if a['asset'].get('extras',{}).get('seat53'):return
    names=[a['nodes'][n]['name'] for n in a['skins'][0]['joints']]
    q=a['meshes'][0]['primitives'][0]['attributes']
    def info(name):
        c=a['accessors'][q[name]]
        return 28+length+a['bufferViews'][c['bufferView']]['byteOffset'],c['count']
    pos,count=info('POSITION');bones,_=info('JOINTS_0')
    for i in range(count):
        name=names[raw[bones+4*i]]
        if name not in ('thighR','thighL','footL_C','footR_C','mount'):continue
        j=pos+i*12
        old=struct.unpack_from('<fff',raw,j)
        new=fit(name,*old)
        if new!=old:struct.pack_into('<fff',raw,j,*new)
    a['asset']['extras']={'seat53':1}
    js=json.dumps(a,separators=(',',':')).encode()
    js+=b' '*(-len(js)%4)
    data=struct.pack('<4sIIII',b'glTF',2,len(raw)+len(js)-length,len(js),0x4e4f534a)+js+raw[20+length:]
    patch=path.with_suffix('.tmp')
    patch.write_bytes(data)
    patch.replace(path)

if __name__=='__main__':
    root=Path(sys.argv[1])
    for tier in ('gallery','field'):
        for name in ('dharma_elephant','maurya_war_elephant'):
            fit_glb(root/tier/(name+'.glb'))
