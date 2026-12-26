# Pepper mode's garden

Everything is modelled from numbers in Blender. To make it again:

    blender -b --factory-startup -P scene.py -- out=renders/p w=2720 spp=48 pass=tree,solid,lamp,swing,base,lit
    blender -b --factory-startup -P sprig.py -- what=branch out=renders/branch.png w=1400 spp=40
    blender -b --factory-startup -P sprig.py -- what=flower out=renders/flower.png w=256 spp=40
    blender -b --factory-startup -P bake.py -- renders renders/branch.png renders/flower.png ../../ui/media/rose ../../ui/media

`bake.py` prints a line that starts with PEP: where everything hangs. It goes between the two marks in `ui/worlds2.js`.
