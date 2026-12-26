import { DEEP_WATER } from '@/lib/constants/terrain/materials/core';
import type {
    MaterialLook,
    TerrainMaterial,
} from '@/lib/constants/terrain/types';
import type { MaterialId } from '@/types/maps/terrain';

const LOC = ['location'] as const;

/** What a dock can stand at and a house cannot stand on. */
export const LOCATION_WATERS: readonly MaterialId[] = ['water', 'deep-water', 'river', 'harbor-water'];

function ground(
    id: string,
    texture: string,
    color: Omit<MaterialLook, 'texture'>,
    ink: Omit<MaterialLook, 'texture'>,
    extra: Partial<TerrainMaterial> = {}
): TerrainMaterial {
    return {
        id,
        modes: [...LOC],
        look: {
            color: { texture, ...color },
            ink: { texture, ...ink },
        },
        ...extra,
    };
}

export const LOCATION_MATERIALS: readonly TerrainMaterial[] = [
    ground(
        'cobble',
        '/assets/textures/street-cobble-1.webp',
        { palette: ['#8f8a80', '#a8a398', '#5e5a52'], edge: 'soft' },
        { palette: ['#d6ccb2', '#bfb394', '#7a6f57'], edge: 'soft' }
    ),
    ground(
        'road-dirt',
        '/assets/battle-tiles/ground/tiles_dirt-path_1.png',
        { palette: ['#8b6b44', '#a3835a', '#5e4529'], edge: 'soft' },
        { palette: ['#d2c7ac', '#bcae8c', '#7d7157'], edge: 'soft' }
    ),
    ground(
        'plaza',
        '/assets/textures/ruins-floor-2.webp',
        { palette: ['#a09a8c', '#b9b3a4', '#6a655a'], edge: 'rock' },
        { palette: ['#dcd2b8', '#c6baa0', '#7e735b'], edge: 'rock' }
    ),
    ground(
        'garden',
        '/assets/textures/jungle-floor-2.webp',
        { palette: ['#5a8a3a', '#74a350', '#3c6226'], edge: 'soft' },
        { palette: ['#d0cdae', '#bab68f', '#7c7a58'], edge: 'soft' }
    ),
    ground(
        'field',
        '/assets/textures/savanna-grass-1.webp',
        { palette: ['#a79a4a', '#c0b161', '#76692c'], edge: 'soft' },
        { palette: ['#dad0a8', '#c6b988', '#85793f'], edge: 'soft' }
    ),
    ground(
        'river',
        DEEP_WATER,
        { palette: ['#3d7fa8', '#5aa0c8', '#2a5a7a'], edge: 'coast', shadow: 0.2, wash: 0.62 },
        { palette: ['#b9c9c9', '#9db3b5', '#5f7a7d'], edge: 'coast', shadow: 0.2, wash: 0.62 },
        { anim: { speed: 0.02, pulse: 0 }, battle: { difficult: true } }
    ),
    ground(
        'harbor-water',
        DEEP_WATER,
        { palette: ['#2d6f9a', '#4690ba', '#1b4a6b'], edge: 'coast', shadow: 0.3, wash: 0.45 },
        { palette: ['#a6bdc0', '#8ba6aa', '#51696e'], edge: 'coast', shadow: 0.3, wash: 0.45 },
        { anim: { speed: 0.015, pulse: 0 }, battle: { blocks: true } }
    ),
];
