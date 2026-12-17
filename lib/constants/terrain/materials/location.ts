import type {
    MaterialLook,
    TerrainMaterial,
} from '@/lib/constants/terrain/types';

const LOC = ['location'] as const;

const PARCHMENT: [string, string, string] = ['#e6dcc2', '#d3c7a6', '#7d7157'];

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

export const ROOF_IDS = [
    'roof-thatch',
    'roof-shingle',
    'roof-slate',
    'roof-terracotta',
    'roof-lead',
    'roof-moss',
    'roof-stone',
] as const;

const ROOF_COLORS: Record<(typeof ROOF_IDS)[number], [string, string, string]> =
    {
        'roof-thatch': ['#a58a4f', '#bfa466', '#6e5a30'],
        'roof-shingle': ['#7a5a3d', '#94714d', '#4b3523'],
        'roof-slate': ['#5d646b', '#78808a', '#3a4046'],
        'roof-terracotta': ['#b4573a', '#cf7050', '#7d3724'],
        'roof-lead': ['#7a8f8a', '#96aba5', '#4d5e5a'],
        'roof-moss': ['#6b7d45', '#869a5a', '#434f2a'],
        'roof-stone': ['#8d8a82', '#a8a59c', '#5c5a54'],
    };

const ROOFS: TerrainMaterial[] = ROOF_IDS.map((id) => {
    const texture = `/assets/terrain/textures/${id}.webp`;

    return {
        id,
        modes: [...LOC],
        roofOnly: true,
        look: {
            color: { texture, palette: ROOF_COLORS[id], edge: 'none', shadow: 0.35 },
            ink: { texture, palette: PARCHMENT, edge: 'none', shadow: 0.2 },
        },
        battle: { blocks: true, blocksSight: true },
    };
});

export const LOCATION_MATERIALS: readonly TerrainMaterial[] = [
    ground(
        'cobble',
        '/assets/textures/street-cobble-1.webp',
        { palette: ['#8f8a80', '#a8a398', '#5e5a52'], edge: 'soft' },
        { palette: ['#d6ccb2', '#bfb394', '#7a6f57'], edge: 'soft' }
    ),
    ground(
        'road-dirt',
        '/assets/textures/dirt-road-1.webp',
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
        '/assets/textures/savanna-grass-2.webp',
        { palette: ['#a79a4a', '#c0b161', '#76692c'], edge: 'soft' },
        { palette: ['#dad0a8', '#c6b988', '#85793f'], edge: 'soft' }
    ),
    ground(
        'river',
        '/assets/textures/water-murky-1.webp',
        { palette: ['#3d7fa8', '#5aa0c8', '#2a5a7a'], edge: 'coast', shadow: 0.2 },
        { palette: ['#b9c9c9', '#9db3b5', '#5f7a7d'], edge: 'coast', shadow: 0.2 },
        { anim: { speed: 0.02, pulse: 0 }, battle: { difficult: true } }
    ),
    ground(
        'harbor-water',
        '/assets/textures/sea-floor-1.webp',
        { palette: ['#2d6f9a', '#4690ba', '#1b4a6b'], edge: 'coast', shadow: 0.3 },
        { palette: ['#a6bdc0', '#8ba6aa', '#51696e'], edge: 'coast', shadow: 0.3 },
        { anim: { speed: 0.015, pulse: 0 }, battle: { blocks: true } }
    ),
    ...ROOFS,
];
