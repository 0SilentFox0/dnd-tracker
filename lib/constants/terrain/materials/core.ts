import type { TerrainMaterial } from '@/lib/constants/terrain/types';

const ALL = ['world', 'location', 'battle'] as const;

/** The only plain blue water of the repo: a wash makes the lighter waters of it. */
export const DEEP_WATER = '/assets/battle-tiles/ground/tiles_water-deep_2.png';

export const CORE_MATERIALS: readonly TerrainMaterial[] = [
    {
        id: 'grass',
        modes: [...ALL],
        look: {
            color: {
                texture: '/assets/battle-tiles/ground/tiles_grass_1.png',
                palette: ['#5f8a3c', '#7aa34e', '#44692a'],
                edge: 'soft',
            },
            ink: {
                texture: '/assets/battle-tiles/ground/tiles_grass_1.png',
                palette: ['#d8cfb8', '#c4b999', '#8a7f63'],
                edge: 'soft',
            },
        },
    },
    {
        id: 'dirt',
        modes: [...ALL],
        look: {
            color: {
                texture: '/assets/textures/mine-floor-2.webp',
                palette: ['#8b6b44', '#a3835a', '#5e4529'],
                edge: 'soft',
            },
            ink: {
                texture: '/assets/textures/mine-floor-2.webp',
                palette: ['#d2c7ac', '#bcae8c', '#7d7157'],
                edge: 'soft',
            },
        },
    },
    {
        id: 'stone',
        modes: [...ALL],
        look: {
            color: {
                texture: '/assets/textures/ruins-floor-1.webp',
                palette: ['#8a8a86', '#a5a5a0', '#5b5b58'],
                edge: 'rock',
            },
            ink: {
                texture: '/assets/textures/ruins-floor-1.webp',
                palette: ['#cfc8b5', '#b3ab95', '#6f6958'],
                edge: 'rock',
            },
        },
    },
    {
        id: 'water',
        modes: [...ALL],
        look: {
            color: {
                texture: DEEP_WATER,
                wash: 0.62,
                palette: ['#3d7fa8', '#5aa0c8', '#2a5a7a'],
                edge: 'coast',
                shadow: 0.2,
            },
            ink: {
                texture: DEEP_WATER,
                wash: 0.62,
                palette: ['#b9c9c9', '#9db3b5', '#5f7a7d'],
                edge: 'coast',
                shadow: 0.2,
            },
        },
        anim: { speed: 0.02, pulse: 0 },
        battle: { difficult: true },
    },
    {
        id: 'deep-water',
        modes: [...ALL],
        look: {
            color: {
                texture: DEEP_WATER,
                wash: 0.25,
                palette: ['#1f4f78', '#2e6a96', '#13324f'],
                edge: 'coast',
                shadow: 0.3,
            },
            ink: {
                texture: DEEP_WATER,
                wash: 0.25,
                palette: ['#97aeb2', '#7d979c', '#46606a'],
                edge: 'coast',
                shadow: 0.3,
            },
        },
        anim: { speed: 0.012, pulse: 0 },
        battle: { blocks: true },
    },
];
