"""Run with Blender 4.5 in background. Optional IDs after -- rebuild individual GLBs."""
import csv
import json
import os
import sys
from math import radians
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path[:0] = [str(HERE), str(HERE.parent/'shared')]
from atelier import Workshop
from waterfront import PARKS, waterfront
from countryside import improvement, resource
from heritage import heritage
from landmarks import landmark
from monuments import monument
from towns import town, district
from wildlands import landscape
from woodland import crown
from wayside import PARTS, make_part
from bourgs import city, precinct, industry_trim
from world_fair import world_fair
from precincts import PRECINCTS, precinct
from patron_sites import PATRONS, patron_site

REVIEW = os.environ.get('RIVERLANDS_REVIEW')
TARGET = Path(REVIEW) if REVIEW else ROOT/'web/assets/map-3d'
BASE = (10,11,17,19,20,21,*range(23,29),*range(36,50),*range(51,64),*range(78,86),
       *range(87,95),*range(96,101),104,106,108,109,110,111,*range(115,125),128,131,134,*range(138,163),
       163,164,165,166,169,171,172,174,180,184,186,190,191,203,209,213,214,221,224,226,
       *range(232,267))
NEW_WONDERS = set(range(163,232)).difference(BASE)
IDS = sorted([*BASE,*NEW_WONDERS,*PARTS,*PARKS,*PRECINCTS,*PATRONS])
assert len(set(IDS)) == len(IDS) == 208+len(PARTS)+len(PARKS)+len(PRECINCTS)+len(PATRONS)


def sculpt(k, number, key):
    if number in PRECINCTS:
        precinct(k,number)
    elif number in PATRONS:
        patron_site(k,number)
    elif number in PARKS:
        waterfront(k,number)
    elif number in PARTS:
        make_part(k,number)
    elif number in NEW_WONDERS:
        world_fair(k,number)
    elif 23<=number<=26:
        city(k,number)
    elif number in (78,81,87,88,90,94,97,120,121):
        precinct(k,number)
    elif number in (10,11):
        crown(k,number==11)
    elif number<=28:
        town(k,key)
    elif number<=46:
        improvement(k,key)
    elif number<=63:
        resource(k,key)
    elif number>=232:
        landscape(k,key)
    elif number==169 or number>=209:
        landmark(k,key)
    elif number>=163:
        monument(k,key)
    elif number>=138 and number!=146:
        heritage(k,key)
    else:
        district(k,key)
        if number in (83,99,100,109,110,111,115,116,117):
            industry_trim(k,number)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    subset = set(map(int,sys.argv[sys.argv.index('--')+1:])) if '--' in sys.argv else set()
    assert subset.issubset(IDS)
    source=HERE.parent/'catalogue.csv'
    if source.exists():
        with source.open(encoding='utf-8-sig') as f:
            rows={int(r[0]):r for r in list(csv.reader(f))[1:]}
    else:
        # Public checkouts carry the same numbered registry in the client catalogue.
        text=(ROOT/'web/riverlands-catalog.js').read_text(encoding='utf-8')
        data,_=json.JSONDecoder().raw_decode(text.split('export const INVENTORY=',1)[1].lstrip())
        rows={int(e['id']):(e['id'],'',e['group'],e['name'],e['key']) for e in data}
        assert set(IDS).issubset(rows)
    k = Workshop()
    mat = k.material.node_tree
    atlas = next(n for n in mat.nodes if n.type=='TEX_IMAGE')
    base = mat.nodes.get('Principled BSDF').inputs['Base Color']
    pigment = base.links[0].from_socket
    inventory=[]
    for i,number in enumerate(IDS):
        if subset and number not in subset:
            continue
        if number in PRECINCTS:
            code,group=f'{number:03d}','特色区域'
            key,label=PRECINCTS[number]
        elif number in PATRONS:
            code,group=f'{number:03d}','城邦改良'
            key,label=PATRONS[number]
        elif number in PARKS:
            code,group=f'{number:03d}','普通区域' if number==285 else '通用建筑'
            key,label=PARKS[number]
        elif number in PARTS:
            code,group=f'{number:03d}','风物'
            key,label=PARTS[number]
        else:
            code,_,group,label,key,*_ = rows[number]
        if number==21:
            key='shipwreck'
        stem=f'{code}-{key}'
        k.number=number
        k.rng.seed(26301+number)
        k.brush.seed(9869+number)
        k.objects.clear()
        k.motion.clear()
        k.lamps.clear()
        k.finishes.clear()
        k.civic=key in {'city-modern','city-information','university','lab','exchange','opera',
                        'theater','broadcast','market','bank','neighborhood','stadium','entertainment',
                        'govplaza','diplomatic_quarter','spaceport','eiffel','big_ben','brandenburg_gate',
                        'louvre','empire_state','burj_khalifa'}
        # A slight three-quarter view shows the side aisles and roof pitches
        # even with the game's locked camera. Keep aligned sites on their axes.
        angled=number in (17,19,20,23,24,25,26,27,28,39,40,41,43,44,46) or (
            number>=78 and number not in PARTS and key not in ('aqueduct','windplant','canal','harbor','lighthouse','shipyard','seaport'))
        with k.local(angle=-.11 if 232<=number<=266 else -.48 if angled else 0):
            sculpt(k,number,key)
        finishes=k.surfaces()
        k.finish(stem)
        obj=k.objects[0]
        # Preserve ridges, masonry joints and deck planks, but share the normals
        # around lofted animal bodies, tree crowns and the curved vessel hulls.
        obj.data.polygons.foreach_set('use_smooth',[True]*len(obj.data.polygons))
        obj.data.set_sharp_from_angle(angle=radians(72 if number in (10,11) else 48))
        if k.motion:
            uv=obj.data.uv_layers.new(name='Motion')
            tags=[0]*len(obj.data.vertices)
            for start,end,tag in k.motion:
                tags[start:end]=[tag]*(end-start)
            for loop in obj.data.loops:
                uv.data[loop.index].uv=(tags[loop.vertex_index],0)
            obj.data.uv_layers.active_index=0
        if number in (10,11):
            fringe=obj.data.attributes.new('_FRINGE','FLOAT','POINT')
            fringe.data.foreach_set('value',[float(i in k.fringe) for i in range(len(obj.data.vertices))])
        else:
            k.occlusion()
        if finishes:
            surface=obj.data.attributes.new('_FINISH','FLOAT','POINT')
            surface.data.foreach_set('value',finishes)
        if k.lamps:
            # Keep the painted colour and the HDR lamp strength independent.
            intensity=obj.data.attributes.new('_LAMP','FLOAT','POINT')
            values=[0.0]*len(obj.data.vertices)
            for start,end,value in k.lamps:
                values[start:end]=[value]*(end-start)
            intensity.data.foreach_set('value',values)
        obj.select_set(True)
        bpy.context.view_layer.objects.active=obj
        obj['catalogue']=number
        obj['name_zh']=label
        mat.links.new(atlas.outputs[0],base)
        bpy.ops.export_scene.gltf(filepath=str(TARGET/(stem+'.glb')),export_format='GLB',
                                  use_selection=True,export_vertex_color='ACTIVE',
                                  export_image_format='JPEG',export_image_quality=86,
                                  export_all_vertex_colors=False,export_attributes=bool(k.lamps or finishes) or number in (10,11),export_yup=True,
                                  export_cameras=False,export_lights=False)
        mat.links.new(pigment,base)
        obj.select_set(False)
        obj.location=((i%10)*56,-(i//10)*48,0)
        inventory.append(dict(id=code,key=key,name=label,group=group))
    if not subset:
        assert len({e['key'] for e in inventory})==len(IDS)
        bpy.ops.wm.save_as_mainfile(filepath=str((TARGET if REVIEW else HERE)/'riverlands.blend'),compress=True)
        records=',\n'.join('  '+json.dumps(e,ensure_ascii=False,separators=(',',':')) for e in inventory)
        ((TARGET if REVIEW else ROOT/'web')/'riverlands-catalog.js').write_text(
            '// Generated by art-source/map-3d/riverlands/build.py from the numbered art catalogue.\n'
            'export const INVENTORY=[\n'+records+'\n];\n'
            "export const RIVERLANDS=INVENTORY.filter(e=>e.group!=='风物');\n",encoding='utf8',newline='\n')


build()
