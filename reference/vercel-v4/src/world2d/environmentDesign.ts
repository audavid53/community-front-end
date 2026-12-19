import { Graphics } from 'pixi.js';
import { doorTiles, type MapDef } from '../../shared/map';

export const ZONE_PURPOSE: Record<string, string> = {
  company: 'Reception · apply here', cafe: 'Rest & recharge', garden: 'Take a breath',
  jobboard: 'Find your next role', cowork: 'Gig desks · first come', interview: 'Practise your pitch',
  station: 'Build your skills', review: 'Learn together',
};

/** Native floor inlays. Keep physical geometry and collision in shared/map.ts. */
export function drawEnvironmentInlays(g: Graphics, def: MapDef, point: (x: number, y: number) => { x: number; y: number }) {
  g.clear();
  const pad = (x: number, y: number, w: number, h: number, color: string, alpha: number, border?: string) => {
    const poly = [point(x, y), point(x + w, y), point(x + w, y + h), point(x, y + h)].flatMap(p => [p.x, p.y]);
    g.poly(poly).fill({ color, alpha });
    if (border) g.stroke({ color: border, width: 1.5, alpha: 0.5 });
  };
  if (def.id === 'arena') {
    // Quiet material bands make the two cross-campus paths easier to read over noisy stone.
    pad(0.6, 14.45, 62.8, 1.1, '#F1E7D5', 0.6);
    pad(0.6, 28.45, 62.8, 1.1, '#F1E7D5', 0.6);
    // Welcome court around the fountain, kept distinct from the main circulation paths.
    pad(26.5, 18.4, 11, 7.6, '#EEE6D8', 0.64, '#BDAF99');
    for (const [x, y] of [[24, 17], [36, 17], [24, 26], [36, 26]]) {
      pad(x - 0.35, y - 0.1, 4.7, 1.5, '#F8F6EE', 0.8, '#C6BCAB');
    }
    // Café dining carpet and the interview conversation area, using restrained room accents.
    pad(25, 6, 13, 3.5, '#F4DFB7', 0.3);
    pad(25, 34.4, 14, 5.4, '#E1E4F2', 0.28);
  }
  for (const zone of def.zones) {
    if (zone.kind === 'company') {
      const receptionY = zone.door?.side === 'n' ? zone.y + 1 : zone.y + zone.h - 3;
      pad(zone.x + 1, receptionY, zone.w - 2, 2, '#F6F0DF', 0.66, zone.color);
      const boundaryY = zone.door?.side === 'n' ? zone.y + 3 : zone.y + zone.h - 3;
      pad(zone.x + 1, boundaryY - 0.08, zone.w - 2, 0.16, zone.color ?? '#5C6AD6', 0.75);
    }
    if (!zone.door) continue;
    const tiles = doorTiles(zone);
    const first = tiles[0];
    if (!first) continue;
    const horizontal = zone.door.side === 'n' || zone.door.side === 's';
    pad(first[0], first[1], horizontal ? tiles.length : 1, horizontal ? 1 : tiles.length, '#F8F6EF', 0.84, '#C7BDAA');
    pad(first[0] + 0.08, first[1] + 0.08, horizontal ? tiles.length - 0.16 : 0.12, horizontal ? 0.12 : tiles.length - 0.16, zone.color ?? '#5C6AD6', 0.8);
  }
}
