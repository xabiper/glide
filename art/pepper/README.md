# Pepper mode's garden

Everything is modelled from numbers in Blender. To make it again:

    blender -b --factory-startup -P scene.py -- out=renders/p w=2720 spp=48 pass=tree,solid,swing,base
    blender -b --factory-startup -P sprig.py -- what=flower out=renders/flower.png w=256 spp=40
    blender -b --factory-startup -P bake.py -- renders renders/flower.png ../../ui/media/rose ../../ui/media

The flowers on the window (a corner, a spray, a vine, a branch and one rose) are tied together by `garland.py`, and `flowers.cjs` makes them small:

    blender -b --factory-startup -P garland.py -- what=corner out=renders/corner.png w=1100 spp=80
    npx electron flowers.cjs renders

The first version had pepper lanterns in the tree. `scene.py` still models them, but no picture shows them any more.

`bake.py` prints a line that starts with PEP: where the swing, the moon and the water are. It goes between the two marks in `ui/worlds2.js`.
