# The car in the XP12 theme

The XP12 is xabiper's own car design. The 3D model itself is not in this folder and is not part of Glide; only finished pictures of it are, in `ui/media`. With the model, they are made like this in Blender 5.3:

    blender -b --factory-startup -P load.py -- XP12.glb                          # once: makes car.blend
    blender -b --factory-startup -P passes.py -- out=car w=1280 spp=96
    blender -b --factory-startup -P passes.py -- out=mirror w=640 spp=64 mir=1 n=4
    blender -b --factory-startup -P pack.py -- car mirror ../../ui/media

Every light is rendered on its own: the night sky, twelve moments of the street lamps going by, the car's own lights, and the flames. `WORLDS.xp12` in `ui/worlds2.js` mixes them live, so the lamps really sweep over the paint, and draws the road, the rain, the traffic and the fire around it. `mirror` is the same car upside down, for the wet road.
