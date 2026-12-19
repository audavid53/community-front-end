import fs from 'node:fs';
import assert from 'node:assert/strict';
import { ARENA, buildGrid, doorTiles, findPath, isSolid, openTileIn } from '../shared/map';
import { isGroundProp, propKey, spriteForProp } from '../shared/iso';

const art = JSON.parse(fs.readFileSync('public/assets/generated/maps/arena.json', 'utf8'));
const grid = buildGrid(ARENA);
assert(!isSolid(grid, ARENA.spawn.x, ARENA.spawn.y), 'Spawn is blocked');
for (const zone of ARENA.zones) {
  const target = openTileIn(grid, zone);
  assert(findPath(grid, ARENA.spawn.x, ARENA.spawn.y, target.x, target.y) !== null, `Cannot reach ${zone.name}`);
  for (const [x, y] of doorTiles(zone)) assert(!isSolid(grid, x, y), `Door blocked: ${zone.name}`);
}
for (const prop of ARENA.props.filter(p => !isGroundProp(p))) assert(spriteForProp(art, prop), `Missing baked sprite variant: ${propKey(prop)}`);
const before = JSON.parse(fs.readFileSync('art-work/environment-v2/arena-before.json', 'utf8'));
const result = { zonesReachable: ARENA.zones.length, beforeProps: before.props.length, afterProps: ARENA.props.length, spriteVariantsMissing: 0, doorsBlocked: 0 };
fs.writeFileSync('art-work/environment-v2/validation.json', JSON.stringify(result, null, 2));
console.log(result);
