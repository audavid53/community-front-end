// Mutable positions for every online avatar. Kept outside React so 60fps
// rendering and 10Hz network updates don't trigger re-renders.
import type { PublicPlayer } from '../../shared/types';

export interface LiveAvatar {
  id: string;
  room: string;
  x: number; // drawn position
  y: number;
  tx: number; // latest server position
  ty: number;
  dir: number;
  moving: boolean;
}

class LivePositions {
  map = new Map<string, LiveAvatar>();

  set(id: string, p: PublicPlayer) {
    const cur = this.map.get(id);
    if (cur && cur.room === p.room) {
      cur.tx = p.x;
      cur.ty = p.y;
      cur.dir = p.dir;
      cur.moving = p.moving;
    } else {
      this.map.set(id, { id, room: p.room, x: p.x, y: p.y, tx: p.x, ty: p.y, dir: p.dir, moving: p.moving });
    }
  }

  move(id: string, x: number, y: number, dir: number, moving: boolean) {
    const cur = this.map.get(id);
    if (!cur) return;
    cur.tx = x;
    cur.ty = y;
    cur.dir = dir;
    cur.moving = moving;
  }

  /** The local player, whose moves the server does not echo back. */
  self(id: string, room: string, x: number, y: number, dir: number, moving: boolean) {
    this.map.set(id, { id, room, x, y, tx: x, ty: y, dir, moving });
  }

  delete(id: string) {
    this.map.delete(id);
  }
}

export const livePositions = new LivePositions();
