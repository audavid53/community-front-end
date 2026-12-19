# Arena art delivery

The manifest connects the six city exteriors, six room shells, props, pickups and four reused v4 NPC atlases to the Arena. Floors and walls fall back to procedural rendering when a room image is unavailable. Props, entry pads and collision footprints use the scene definitions.

- Raw ImageGen PNGs live in art-src. Transparent WebP sprites and runtime registrations live in public/assets/arena.
- Run npm run art:pack -- buildings school to repack an exterior. The same command supports interiors, props and items (art:pack -- items pickups).
- The four starter avatars and three school NPCs have five-view reference sheets under art-src/characters. Review these before generating animation strips. Once approved, save the six-pose S, SE, E, NE and N strips beside ref.png and run npm run art:pack -- player_01. Then register the atlas and connect it to the corresponding avatar or NPC.
- The existing character creator and procedural uniform, sitting and carrying poses support players while the new atlases are prepared. The remaining player cast, uniforms, crowd and extra actions are later production work.
- Reused props derive from Kenney CC0 art. See ARENA-ART-CREDITS.md.

## Fitting art to the game's angle

Generated rooms and buildings never land exactly on the 2:1 isometric grid. `python3 scripts/art/fit.py` warps each plane separately (room floor and both walls; building faces and roof) so the corners sit exactly on the game's tiles, lifts water tanks and AC units off roofs so they stay upright, and writes the results to `public/assets/arena/fit/` with anchors in `fit.json`. The game prefers these fitted images. After replacing a room or building image, re-measure its corners (listed at the top of the script) and re-run it. Needs `pip install numpy pillow opencv-python-headless`.
