import { lookFloorGrid } from './look-paint';

import type { MazeLook } from '@/types/battle-grid';

export const floorAt = (look: MazeLook, x: number, y: number): number =>
    lookFloorGrid(look)(x, y);
