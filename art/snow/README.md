# The village in the Snow theme

Everything here is made by code, in Blender 5.3: houses, church, trees, mountain, light. There are no photos or downloaded models in it.

    blender -b --factory-startup -P scene.py -- out=renders w=2880 spp=32 jobs=map,base,mbase,ml0,ml1,ml2,l0,l1,l2
    blender -b --factory-startup -P bake.py -- renders ../../ui/media
    python3 info.py renders        # where the windows, lamps and chimneys are, for WORLDS.snow in ui/worlds2.js

`base` is the village in daylight, `l0` to `l2` hold nine separate groups of lights, `map` says how near everything is and where the lake is, and the ones with an `m` are the same seen from under the water, for the reflections. Glide mixes them live.

## What moves

The ferry, the people, the dog and the sleigh are drawn by Glide on top, so they get pictures of their own:

    blender -b --factory-startup -P life.py -- life.exr                # sixteen moments of every step
    blender -b --factory-startup -P scene.py -- out=boat w=2880 spp=64 jobs=base,l2 boat=only bx=.295,.775,.455,.90
    blender -b --factory-startup -P scene.py -- out=empty w=2880 spp=128 boat=none jobs=map,base,l0,l1,l2,mbase,ml0,ml1,ml2 bx=.285,.765,.465,.95 mbx=.285,0,.465,.62
    blender -b --factory-startup -P noboat.py -- renders empty boat life.exr final   # the harbour without its ferry, and snow-boat.jpg and snow-life.jpg
    blender -b --factory-startup -P path.py -- final                   # where people can walk, and which windows can go dark

Then run `bake.py` on `final`.
