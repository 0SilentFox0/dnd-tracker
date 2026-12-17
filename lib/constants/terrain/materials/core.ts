import type { TerrainMaterial } from '@/lib/constants/terrain/types';

const ALL = ['world', 'location', 'battle'] as const;

export const CORE_MATERIALS: readonly TerrainMaterial[] = [
    {
        id: 'grass',
        modes: [...ALL],
        look: {
            color: {
                texture: '/assets/textures/savanna-grass-1.webp',
                palette: ['#5f8a3c', '#7aa34e', '#44692a'],
                edge: 'soft',
            },
            ink: {
                texture: '/assets/textures/savanna-grass-1.webp',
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
                texture: '/assets/textures/dirt-road-1.webp',
                palette: ['#8b6b44', '#a3835a', '#5e4529'],
                edge: 'soft',
            },
            ink: {
                texture: '/assets/textures/dirt-road-1.webp',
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
        battle: { difficult: true },
    },
    {
        id: 'deep-water',
        modes: [...ALL],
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
        battle: { blocks: true },
    },
];
