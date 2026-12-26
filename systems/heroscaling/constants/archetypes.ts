import type { HeroKind } from '@/lib/constants/characters/hero-kinds';

export interface HeroArchetype {
    key: HeroKind | null;
    hpPerLevel: number;
    melee: number;
    ranged: number;
    magic: number;
}

const UNIVERSAL: HeroArchetype = {
    key: null,
    hpPerLevel: 10,
    melee: 1,
    ranged: 1,
    magic: 1,
};

const ARCHETYPES = {
    warrior: {
        key: 'warrior',
        hpPerLevel: 12,
        melee: 1.2,
        ranged: 0.8,
        magic: 0.6,
    },
    paladin: {
        key: 'paladin',
        hpPerLevel: 13,
        melee: 1.3,
        ranged: 0.5,
        magic: 0.7,
    },
    ranger: {
        key: 'ranger',
        hpPerLevel: 9,
        melee: 0.7,
        ranged: 1.3,
        magic: 0.7,
    },
    rogue: { key: 'rogue', hpPerLevel: 9, melee: 1.4, ranged: 1, magic: 0.6 },
    mage: { key: 'mage', hpPerLevel: 8, melee: 0.5, ranged: 0.6, magic: 1.2 },
} as const satisfies Record<HeroKind, HeroArchetype>;

const isArchetype = (key: string): key is HeroKind =>
    Object.hasOwn(ARCHETYPES, key);

export const heroArchetype = (key: string | null | undefined): HeroArchetype =>
    key && isArchetype(key) ? ARCHETYPES[key] : UNIVERSAL;
