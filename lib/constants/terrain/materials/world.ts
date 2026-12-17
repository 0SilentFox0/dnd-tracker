import type { TerrainMaterial } from '@/lib/constants/terrain/types';

// `grass` comes from CORE_MATERIALS (modes: all) and is part of the world set.
export const WORLD_MATERIALS: readonly TerrainMaterial[] = [
    {
        id: 'ocean',
        modes: ['world'],
        look: {
            color: {
                texture: '/assets/textures/sea-floor-1.webp',
                palette: ['#1f4f78', '#2e6a96', '#13324f'],
                edge: 'coast',
                shadow: 0.3,
            },
            ink: {
                texture: '/assets/textures/sea-floor-1.webp',
                palette: ['#97aeb2', '#7d979c', '#46606a'],
                edge: 'coast',
                shadow: 0.3,
            },
        },
        anim: { speed: 0.012, pulse: 0 },
    },
    {
        id: 'sea-shallow',
        modes: ['world'],
        look: {
            color: {
                texture: '/assets/textures/sea-floor-2.webp',
                palette: ['#3b86a8', '#5ca7c4', '#27607c'],
                edge: 'coast',
                shadow: 0.2,
            },
            ink: {
                texture: '/assets/textures/sea-floor-2.webp',
                palette: ['#b4c8c8', '#9bb3b4', '#5d787b'],
                edge: 'coast',
                shadow: 0.2,
            },
        },
        anim: { speed: 0.016, pulse: 0 },
    },
    {
        id: 'lake',
        modes: ['world'],
        look: {
            color: {
                texture: '/assets/textures/water-murky-1.webp',
                palette: ['#3d7fa8', '#5aa0c8', '#2a5a7a'],
                edge: 'coast',
                shadow: 0.2,
            },
            ink: {
                texture: '/assets/textures/water-murky-1.webp',
                palette: ['#b9c9c9', '#9db3b5', '#5f7a7d'],
                edge: 'coast',
                shadow: 0.2,
            },
        },
        anim: { speed: 0.02, pulse: 0 },
    },
    {
        id: 'land',
        modes: ['world'],
        look: {
            color: {
                texture: '/assets/textures/dirt-road-1.webp',
                palette: ['#9a8a5c', '#b3a371', '#6d6040'],
                edge: 'soft',
            },
            ink: {
                texture: '/assets/textures/dirt-road-1.webp',
                palette: ['#d6ccb0', '#c0b490', '#80745a'],
                edge: 'soft',
            },
        },
    },
    {
        id: 'forest-floor',
        modes: ['world', 'battle'],
        look: {
            color: {
                texture: '/assets/textures/jungle-floor-1.webp',
                palette: ['#3f6a35', '#548045', '#2b4a25'],
                edge: 'soft',
            },
            ink: {
                texture: '/assets/textures/jungle-floor-1.webp',
                palette: ['#cdc6ad', '#b5ad8f', '#7b735b'],
                edge: 'soft',
            },
        },
    },
    {
        id: 'desert',
        modes: ['world'],
        look: {
            color: {
                texture: '/assets/textures/desert-dunes-1.webp',
                palette: ['#d3b36e', '#e2c585', '#a98a4c'],
                edge: 'soft',
            },
            ink: {
                texture: '/assets/textures/desert-dunes-1.webp',
                palette: ['#e0d6b8', '#cbbf9b', '#8a7f60'],
                edge: 'soft',
            },
        },
    },
    {
        id: 'savanna',
        modes: ['world'],
        look: {
            color: {
                texture: '/assets/textures/savanna-grass-2.webp',
                palette: ['#a8a14e', '#bdb55f', '#7c7636'],
                edge: 'soft',
            },
            ink: {
                texture: '/assets/textures/savanna-grass-2.webp',
                palette: ['#d9d0b2', '#c2b894', '#827a5e'],
                edge: 'soft',
            },
        },
    },
    {
        id: 'tundra',
        modes: ['world', 'battle'],
        look: {
            color: {
                texture: '/assets/textures/tundra-1.webp',
                palette: ['#8c9a8a', '#a3b0a1', '#64715f'],
                edge: 'soft',
            },
            ink: {
                texture: '/assets/textures/tundra-1.webp',
                palette: ['#d4ccb5', '#bdb497', '#7e775f'],
                edge: 'soft',
            },
        },
    },
    {
        id: 'snow',
        modes: ['world', 'battle'],
        look: {
            color: {
                texture: '/assets/textures/tundra-2.webp',
                palette: ['#e8eef2', '#f5f9fb', '#b6c4cc'],
                edge: 'soft',
            },
            ink: {
                texture: '/assets/textures/tundra-2.webp',
                palette: ['#ece6d6', '#ddd5c0', '#9a937e'],
                edge: 'soft',
            },
        },
    },
    {
        id: 'swamp',
        modes: ['world', 'battle'],
        look: {
            color: {
                texture: '/assets/textures/peat-bog-1.webp',
                palette: ['#4d5a3a', '#62714a', '#343d27'],
                edge: 'soft',
            },
            ink: {
                texture: '/assets/textures/peat-bog-1.webp',
                palette: ['#c6bfa4', '#aea68a', '#6f6954'],
                edge: 'soft',
            },
        },
    },
    {
        id: 'jungle',
        modes: ['world'],
        look: {
            color: {
                texture: '/assets/textures/jungle-floor-2.webp',
                palette: ['#2f5f30', '#3f7a3d', '#1f4121'],
                edge: 'soft',
            },
            ink: {
                texture: '/assets/textures/jungle-floor-2.webp',
                palette: ['#c4bda2', '#aaa386', '#6b6550'],
                edge: 'soft',
            },
        },
    },
    {
        id: 'volcanic',
        modes: ['world'],
        look: {
            color: {
                texture: '/assets/textures/volcanic-rock-1.webp',
                palette: ['#4a3d3a', '#62524d', '#2c2321'],
                edge: 'rock',
            },
            ink: {
                texture: '/assets/textures/volcanic-rock-1.webp',
                palette: ['#bcb4a0', '#a19a85', '#645e4c'],
                edge: 'rock',
            },
        },
    },
    {
        id: 'mountain-rock',
        modes: ['world'],
        look: {
            color: {
                texture: '/assets/textures/ruins-floor-2.webp',
                palette: ['#7d7d78', '#9a9a94', '#53534f'],
                edge: 'rock',
                shadow: 0.25,
            },
            ink: {
                texture: '/assets/textures/ruins-floor-2.webp',
                palette: ['#cdc6b2', '#b2ab96', '#6c6656'],
                edge: 'rock',
                shadow: 0.25,
            },
        },
    },
];
