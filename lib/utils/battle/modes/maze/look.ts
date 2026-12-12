import { DEFAULT_MAP_LOOK } from '@/lib/utils/battle/look/default-look';
import type { MapLook } from '@/types/battle-grid';

export const DEFAULT_MAZE_LOOK = DEFAULT_MAP_LOOK;

export const lookOf = (maze: { look?: MapLook }): MapLook =>
    maze.look ?? DEFAULT_MAP_LOOK;
