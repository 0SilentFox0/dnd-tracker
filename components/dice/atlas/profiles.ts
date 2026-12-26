import type { SurfaceKind } from '@/lib/utils/dice-style';
import type { DiceMaterial } from '@/types/media/dice-style';

export interface Profile {
    frequency: number;
    octaves: number;
    contrast: number;
    albedoAlpha: number;
    speckles: number;
    cracks: number;
    scratches: number;
    edge: number;
    sheen: number;
    stars?: number;
    surface?: SurfaceKind;
}

const FLAT: Profile = {
    frequency: 0,
    octaves: 0,
    contrast: 0,
    albedoAlpha: 0,
    speckles: 0,
    cracks: 0,
    scratches: 0,
    edge: 0,
    sheen: 0,
};

export const PROFILES: Partial<Record<DiceMaterial, Profile>> = {
    stone: {
        frequency: 16,
        octaves: 5,
        contrast: 1.6,
        albedoAlpha: 0.9,
        speckles: 480,
        cracks: 0.7,
        scratches: 0,
        edge: 0.4,
        sheen: 0,
    },
    metal: {
        frequency: 28,
        octaves: 4,
        contrast: 0.8,
        albedoAlpha: 0.3,
        speckles: 0,
        cracks: 0,
        scratches: 16,
        edge: 0.18,
        sheen: 0.3,
    },
    glass: {
        frequency: 10,
        octaves: 3,
        contrast: 0.35,
        albedoAlpha: 0.12,
        speckles: 0,
        cracks: 0,
        scratches: 0,
        edge: 0,
        sheen: 0.14,
    },
    wood: {
        ...FLAT,
        edge: 0.22,
        surface: 'wood',
    },
    marble: {
        ...FLAT,
        edge: 0.16,
        sheen: 0.1,
        surface: 'marble',
    },
    nebula: {
        ...FLAT,
        edge: 0.34,
        stars: 46,
        surface: 'nebula',
    },
};
