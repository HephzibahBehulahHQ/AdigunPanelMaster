"""Original 800 × 1200 cabinet study. blender -b -t 2 -P scripts/render_open_enclosure.py"""
from pathlib import Path
import math
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy

# Use the same materials, lighting and machining tools as the device faces.
from render_control_faces import camera, scene, part, disk, OUT, materials

scene.cycles.samples = 32
scene.render.image_settings.quality = 94
camera.data.clip_end = 2000
scene.world.color = (.62, .64, .69)
for key in ['white','steel']:
    materials[key].node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.39

def render(key,w,h):
    scene.render.resolution_x=w
    scene.render.resolution_y=h
    scene.render.filepath=str(OUT/(key+'.webp'))
    bpy.ops.render.render(write_still=True)
    for obj in list(scene.objects):
        if obj.type=='MESH':
            bpy.data.objects.remove(obj,do_unlink=True)

def bolt(x,y,z):
    disk(x,y,z,1.9,.35,'grey')
    disk(x,y,z+.25,1.4,.4,'steel')
    for a in [.4,1.97]:
        part(x,y,z+.46,.9,.16,.08,'black').rotation_euler.z=a

# Model in centimetres. The opening is 76 × 116, with a folded steel outer edge.
part(0,0,-1,80,120,2,'grey')
part(0,0,0,76,116,1,'steel',.3)
for sign in [-1,1]:
    part(sign*39.4,0,3,1.2,120,7,'white')
    part(sign*38.3,0,2,.95,118,5,'steel')
    part(0,sign*59.4,3,80,1.2,7,'white')
    part(0,sign*58.4,2,77,.9,5,'steel')
    part(0,sign*60,4,82,1.6,6,'steel')
    part(0,sign*60.55,5,81,.32,4,'white')
    for sy in [-1,1]:
        bolt(sign*34,sy*55,.65)
    bpy.ops.mesh.primitive_torus_add(major_radius=1.6,minor_radius=.42,location=(sign*35,63,1))
    bpy.context.object.data.materials.append(materials['steel'])
    part(sign*35,61,1,3.8,1,2.4,'steel')
    part(sign*35,-63,1,5,6,6,'steel')
    part(sign*35,-65.7,1,5.2,.5,6,'grey')
for y in [-42,42]:
    for j in [-1,0,1]:
        part(-40.7,y+2.25*j,5,3.1,2.18,3,'steel')
        part(-41.3,y+2.25*j,6.6,.6,2.14,.35,'white')
camera.data.ortho_scale=134
render('enclosure',860,1340)

# Oblique door viewed through a long lens. Right edge stays at the hinge.
part(0,0,0,80,120,1.9,'steel')
part(0,0,1,78,118,.45,'white')
for s in [-1,1]:
    part(37*s,0,1.8,1.5,114,1.3,'black')
    part(0,56.5*s,1.8,74,1.6,1.3,'black')
    part(39.5*s,0,1.75,1,119,1.8,'steel')
    part(0,59.5*s,1.75,80,1,1.8,'steel')
    part(39,42*s,2.4,3,6,2,'steel')
    bolt(38.8,42*s,3.5)
part(-29,-3,1.6,5,19,1.3,'grey')
part(-29,-3,2.5,4.7,18.5,1.5,'steel')
part(-29,-3,3.4,3,13,1.1,'black')
part(-29,-1,4.1,2.2,11,1.8,'steel')
bolt(-29,-10,3.4)
angle=math.radians(65)
for obj in scene.objects:
    if obj.type=='MESH':
        x,y,z=obj.location
        obj.location=((x-40)*math.cos(angle)+z*math.sin(angle)+18,y,-(x-40)*math.sin(angle)+z*math.cos(angle))
        obj.rotation_euler.rotate_axis('Y',angle)
camera.data.type='PERSP'
camera.data.sensor_fit='VERTICAL'
camera.location.z=820
camera.data.lens=820*camera.data.sensor_height/134
for light in [o for o in scene.objects if o.type=='LIGHT']:
    light.location.z+=75
    light.rotation_euler=(-light.location).to_track_quat('-Z','Y').to_euler()
    light.data.energy*=1.6
render('open-door',420,1340)
