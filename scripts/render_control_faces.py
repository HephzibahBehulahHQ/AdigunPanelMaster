"""Original illustrative front elevations. Run blender -b -t 2 -P scripts/render_control_faces.py."""
from pathlib import Path
import bpy

OUT = Path(__file__).resolve().parents[1] / 'frontend/bridge/faces'
OUT.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 28
scene.cycles.use_denoising = False
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.quality = 94
scene.world = bpy.data.worlds.new('Studio')
scene.world.color = (.4, .45, .55)
bpy.ops.object.camera_add(location=(0, 0, 200))
camera = scene.camera = bpy.context.object
camera.data.type = 'ORTHO'
camera.data.clip_end = 500
for x,y,p in [(-50,70,160000),(60,-15,55000)]:
    bpy.ops.object.light_add(type='AREA',location=(x,y,90))
    lamp = bpy.context.object
    lamp.rotation_euler = (-lamp.location).to_track_quat('-Z','Y').to_euler()
    lamp.data.energy = p
    lamp.data.size = 68
materials = {}
for key,rgb in dict(white=(.85,.86,.87),steel=(.51,.56,.63),black=(.011,.016,.026),
                    blue=(.01,.17,.65),red=(.72,.012,.008),green=(.005,.42,.11),
                    gold=(.99,.53,.01),grey=(.16,.19,.23),glass=(.01,.05,.07)).items():
    mat = bpy.data.materials.new(key)
    mat.use_nodes = True
    bs = mat.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*rgb,1)
    bs.inputs['Roughness'].default_value=.26
    bs.inputs['Metallic'].default_value=.8 if key=='steel' else .06
    materials[key]=mat

def part(x,y,z,w,h,d,m,r=.4,round_body=False):
    if round_body:
        bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=w/2,depth=d,location=(x,y,z))
    else:
        bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
        bpy.context.object.dimensions=(w,h,d)
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    obj=bpy.context.object
    obj.data.materials.append(materials[m])
    if r:
        bevel=obj.modifiers.new('Edge','BEVEL')
        bevel.segments=3
        bevel.width=min(r,w*.32,h*.32,d*.42)
    return obj

def disk(x,y,z,w,d,m):
    return part(x,y,z,w,w,d,m,.65,True)

def screw(x,y):
    disk(x,y,4.2,9,1,'black')
    disk(x,y,4.9,6.8,1.3,'steel')
    for a in [.36,1.93]:
        part(x,y,5.6,5.7,1,.4,'black').rotation_euler.z=a

def save(key,w,h):
    camera.data.ortho_scale=max(w,h)
    scene.render.resolution_x=int(w*4)
    scene.render.resolution_y=int(h*4)
    scene.render.filepath=str(OUT/(key+'.webp'))
    bpy.ops.render.render(write_still=True)
    for obj in list(scene.objects):
        if obj.type=='MESH':
            bpy.data.objects.remove(obj,do_unlink=True)

if __name__ == '__main__':
    for k,n in [('single',1),('breaker',2),('relay',2)]:
        w=18*n
        h=84 if k!='relay' else 76
        for i in range(n):
            x=(i-(n-1)/2)*18
            part(x,0,0,17.92,h,8,'white',1)
            for sign in [-1,1]:
                screw(x,sign*(h/2-8))
                part(x,sign*(h/2-15),4.3,17.5,1.8,.65,'red' if k!='relay' else 'blue')
            for j in range(4):
                part(x,17-j*1.6,4.4,11-j,.6,.35,'grey')
        part(0,-4,6,w-1,27,5,'grey')
        part(0,-3,9,w-4,20,3,'black')
        for i in range(n):
            x=(i-(n-1)/2)*16
            part(x,-1,12,13,12,4,'blue' if k=='relay' else 'black',1)
            for j in range(3):
                part(x,2-j*2,14,10,.7,.8,'steel' if k=='relay' else 'grey')
        part(0,-20,4.8,w-5,3,1,'steel')
        save(k,w,h)
    for k,c in [('pilot','green'),('start','green'),('reset','gold'),('stop','red'),('selector','black')]:
        disk(0,0,0,30,4,'steel')
        disk(0,0,2,27,3,'black')
        disk(0,0,4,22,4,c)
        if k=='selector':
            part(0,0,7,7,23,4,'grey',1).rotation_euler.z=-.42
        save(k,30,30)
    part(0,0,0,159,97,8,'steel',2)
    part(0,9,5,157,77,2,'white')
    for i in range(19):
        for j in range(5):
            disk(-72+i*8+(j%2)*3,8+8*j,6.3,6,.5,'black')
    part(0,-36,3,151,23,6,'black')
    for i in range(10):
        x=-63+i*14
        part(x,-36,6,12,19,3,'gold')
        screw(x,-36)
        disk(x,-36,8,7,1.2,'steel')
        part(x,-36,8.7,6,1,.5,'grey').rotation_euler.z=.4
    save('supply',159,97)
    for key,w,h in [('controller',96,96),('meter',90,50)]:
        part(0,0,0,w,h,7,'grey',2)
        part(0,0,4,w-4,h-4,5,'black',1)
        part(0,h*.12,7,w-12,h*.52,2,'glass')
        for x in [-30,-10,10,30]:
            disk(x,-h*.31,7,9,3,'steel' if x<30 else 'blue')
        save(key,w,h)
    # Rail sections and control hardware. The studio tiles these at physical pitch.
    for key,finish in [('terminal','white'),('neutral','blue'),('earth','gold')]:
        part(0,0,0,10,52,7,finish,1)
        for sign in (-1,1):
            part(0,sign*18,4,9,13,3,finish)
            disk(0,sign*18,5.6,6,.5,'black')
            disk(0,sign*18,6,4,.5,'steel')
            part(0,sign*18,6.3,3,1,.4,'grey').rotation_euler.z=.5
            part(0,sign*8,4,7,4,1,'green' if key=='earth' else 'grey')
        part(0,0,4,8,7,2,'white')
        save(key,10,52)
    part(0,0,0,26,35,3,'steel')
    for y in [-15,15]:
        part(0,y,3,26,5,4,'steel')
    part(0,0,2,16,6,1,'grey',2)
    save('din',26,35)
    part(0,0,0,12,40,4,'white')
    part(0,0,2,4,28,2,'black',1)
    for x in [-4,4]:
        part(x,0,3,3,33,2,'steel')
    save('duct',12,40)
    # Stamped steel mounting plate and recessed door lining.
    for key in ['plate','door']:
        part(0,0,-1,96,144,2,'steel' if key=='plate' else 'white')
        for s in [-1,1]:
            part(s*46,0,1,3,144,4,'steel')
            part(0,s*70,1,96,3,4,'steel')
            if key=='door':
                part(s*43,0,2,2,132,3,'black')
                part(0,s*66,2,88,2,3,'black')
        save(key,96,144)
