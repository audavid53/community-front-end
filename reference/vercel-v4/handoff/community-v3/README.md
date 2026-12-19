# Character, props and environment template — v3

Open **preview.html**. It works offline, with no uploads. Select an action, pause, step the four keyframes, inspect the strip and switch the contact guides on/off.

## Included

- Amara: idle, walk blocking, sit down, seated work, stand up, wave, present, celebrate, phone and carry laptop. Four frames per strip, 200 × 300 pixels per frame. A second walk-blocking experiment is preserved for comparison. Ten unique actions; these are not ten production-ready animation systems.
- Six modular prop cutouts: oak desk, cream chair, glass partition, broadleaf plant, cream sofa, whiteboard.
- A new five-person hub concept: public reception, learning room and break nook, inspired by the supplied screenshot's oak, glass, greenery and cream palette.
- Editable character, prop, seat and environment contracts. Generated sources, individual PNG frames and timing/registration metadata.

## Production status

All new action strips are **generated keyframe drafts**, southeast facing only. The walk experiments still repeat similar support-leg silhouettes and need corrected alternating contacts, passing poses and in-betweens. Do not use duplicated poses to claim an eight-frame cycle. Sitting sequences establish the action and silhouette but need matching pelvis, hand, desk and seat contacts checked in every frame. Outfit patterns, bag straps and proportions drift slightly between source sheets. A rigged source or layered redraw is needed for consistent production exports. No rig or editable 3D character is included.

The running Arena continues to use the earlier idle/walk asset. The new preview is deliberately separate. A Sit button, authoritative seat reservations, direction-aware transitions, posture replication and prop layering are not implemented by these art files.

The concept image is not collision geometry. Its five desks establish capacity and material direction. The right-hand break nook is separated by glass without a clear door in the render: the proposed layout explicitly adds a clear passage. The image contains no central review table, so the construction template reserves one. Glass cutout opacity and generated edge halos need artist cleanup. No generated cutout is approved simply because it has an alpha channel.

## Start the next character

1. Duplicate `character-brief.template.json`. Specify identity, clothing and owned accessories. Keep the fixed camera, lighting and scale.
2. Approve front, side and rear identity views before generating motion. Use the Amara references for style only; change identity intentionally.
3. Block the ten actions in one direction. Keep the same rig/layers across frames. Export each pose against `registration-guide.svg`.
4. Align feet at (100,292). The seated marker (75,210) is provisional for this preview; measure the character's actual pelvis and the chair's seat in the chosen facing. Never auto-normalize each seated frame to full standing height.
5. Author all eight directions. Do not mirror phone-hand, bag, hair or asymmetric outfit details without review.
6. Approve silhouette, planted support foot, scale, contact, first/last loop closure and appearance at actual game size. Then update `manifest.json` with measured anchors and signed-off status.

## Start the next prop

Duplicate `prop.template.json`. Define footprint and physical purpose first, then projection, origin, facing and collider. A desk is distinct from the laptop on it. The generated desk includes a closed laptop as a style reference: split it into layers before adding a separate interactive laptop. Export chair back, character, seat/front and desk front as separate depth layers when their silhouettes overlap. Furniture collision comes from the map, not opaque image pixels.

## Animation state contract

`idle → walk → idle`; `idle → sit-down → seated-idle/seated-work → stand-up → idle`. Wave and celebrate play once; phone/carry/present can loop at their own timing. Preview transitions automatically follow to their next state when enabled. A frame-step is an inspection control, not interpolation.

Server seat flow: request a free seat → reserve → walk to approach point → align facing → play sit-down → publish seated state → work/rest → play stand-up → release. Reject a second occupant; release on disconnect; cancel a reservation if the path fails. Keep standing collisions separate from visual sorting.

## Environment construction

Use `environment-layout.template.json` as a proposed 28 × 24 tile learning hub. It is a design specification, not the current `MapDef`. Keep walkways at least two tiles clear. Use oak in the team room, cream terrazzo in public areas, muted indigo thresholds, black glass frames, sage/cream upholstery and restrained planting. No neon perimeter lines. Walls, floor, glass, furniture, characters and foreground occluders must be separate render layers. Test all five seat approach points and the reception-to-break route before art approval.

## Sources and ownership

`sources/` preserves the ImageGen source sheets and original hub render. The reference screenshot guided the design but is not included in this transferable kit. Existing SoWork study material elsewhere in the larger kit remains **reference-only**; it is not a production source or a licence grant. The new artwork is generated, not extracted from SoWork. Per-frame crops/scales are recorded in `assets/manifest.json`; alpha was preserved during slicing. PNG exports are converted from the final WebP review strips; use retained source PNGs for lossless artist reconstruction.
