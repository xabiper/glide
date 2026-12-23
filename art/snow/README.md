# The village in the Snow theme

Everything here is made by code, in Blender 5.3: houses, church, trees, mountain, light. There are no photos or downloaded models in it.

    blender -b --factory-startup -P scene.py -- out=renders w=2880 spp=32 jobs=map,base,mbase,ml0,ml1,ml2,l0,l1,l2
    blender -b --factory-startup -P bake.py -- renders ../../ui/media
    python3 info.py renders        # where the windows, lamps and chimneys are, for WORLDS.snow in ui/worlds2.js

`base` is the village in daylight, `l0` to `l2` hold nine separate groups of lights, `map` says how near everything is and where the lake is, and the ones with an `m` are the same seen from under the water, for the reflections. Glide mixes them live.
