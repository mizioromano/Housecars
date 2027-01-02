"""Sagome leggere delle auto, che nel gioco servono solo a fare ombra (carrozzeria e ruote in una sola mesh)."""
import bpy, os, sys
ASSETS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets') if len(sys.argv) < 2 or not os.path.isdir(sys.argv[-1]) else sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True); fuori = []
# ruote: mezzo passo in x, avanti, raggio, mezza larghezza (cm)
AUTO = {'gt': ('gt60.glb', [(2.72, 4.15, 1.22, .55), (2.62, -3.9, 1.34, .7)]), 'f1': ('monoposto.glb', [(3.05, 4.6, 1.25, .5), (3.05, -4.1, 1.42, .7)]),
        'barchetta': ('barchetta.glb', [(2.72, 4.2, 1.28, .44), (2.72, -3.8, 1.34, .5)]), 'rally': ('rally.glb', [(2.74, 3.95, 1.22, .52), (2.74, -3.75, 1.225, .54)]),
        'prototipo': ('prototipo.glb', [(2.74, 4.05, 1.14, .52), (2.58, -3.7, 1.24, .62)]), 'muscolo': ('muscolo.glb', [(2.74, 4.15, 1.26, .5), (2.62, -3.85, 1.36, .66)])}
for nome, (f, ruote) in AUTO.items():
    prima = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS, f)); nuovi = [o for o in bpy.data.objects if o not in prima]
    c = next(o for o in nuovi if o.type == 'MESH' and o.name.split('.')[0] == 'corpo'); bpy.ops.object.select_all(action='DESELECT'); c.select_set(True); bpy.context.view_layer.objects.active = c
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    while c.data.uv_layers: c.data.uv_layers.remove(c.data.uv_layers[0])
    for o in nuovi:
        if o is not c: bpy.data.objects.remove(o)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0003); bpy.ops.object.mode_set(mode='OBJECT')
    m = c.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, 2200 / len(c.data.polygons)); bpy.ops.object.modifier_apply(modifier='d'); pezzi = [c]
    for x, av, r, w in ruote:
        for s in (-1, 1): bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=r / 100, depth=w / 50, location=(s * x / 100, -av / 100, r / 100), rotation=(0, 1.5707963, 0)); pezzi.append(bpy.context.object)
    for o in pezzi: o.select_set(True)
    bpy.context.view_layer.objects.active = c; bpy.ops.object.join(); c.name = c.data.name = nome; c.data.materials.clear(); fuori.append(c); print('OMBRA', nome, len(c.data.polygons), [round(v * 100, 1) for v in c.dimensions])
bpy.ops.object.select_all(action='DESELECT')
for c in fuori: c.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(ASSETS, 'ombre.glb'), use_selection=True, export_materials='NONE', export_texcoords=False, export_normals=True, export_yup=True)
