import { DEFAULT_ART } from '@/lib/constants/map-art/materials';
import type { MapLook } from '@/types/battle-grid';

export const DEFAULT_MAZE_LOOK: MapLook = {
    floor: DEFAULT_ART.floor,
    wall: DEFAULT_ART.wall,
};

export const lookOf = (maze: { look?: MapLook }): MapLook =>
    maze.look ?? DEFAULT_MAZE_LOOK;
