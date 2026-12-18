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
];
