import {
    grappledBy,
    ifSize,
    type Override,
    sizedTo,
    strike,
    withFilter,
} from './monster-action-helpers';

import type { SpellEffect } from '@/lib/utils/spells/model/schema';

type Dot = [dice: string, type: string];

interface EngulfOpts {
    escape?: { ability: 'strength'; dc: number };
    conditions?: ('blinded' | 'restrained')[];
    maxHeld?: number;
    regurgitate?: { damage: number; dc: number; feet: 5 | 10 };
    hostTick?: true;
}

export const engulfed = (
    dotOf: Dot,
    { escape, conditions, maxHeld, regurgitate, hostTick }: EngulfOpts = {}
): SpellEffect => ({
    kind: 'leaveMap',
    mode: 'engulfed',
    duration: { rounds: 99 },
    ...(escape && { escape }),
    dot: {
        amount: dotOf[0],
        damageType: dotOf[1],
        ...(hostTick && { tick: 'sourceTurnStart' as const }),
    },
    ...(conditions && { conditions }),
    ...(maxHeld && { maxHeld }),
    ...(regurgitate && { regurgitate }),
});

const BOTH: ('blinded' | 'restrained')[] = ['blinded', 'restrained'];

interface Swallow {
    dots: Dot[];
    maxHeld: number;
    regurgitate: NonNullable<EngulfOpts['regurgitate']>;
}

const swallow = ({ dots, ...rest }: Swallow): Override =>
    withFilter(
        { ...grappledBy, ...sizedTo('large') },
        {
            spellEffects: dots.map((dot, i) =>
                i === 0
                    ? engulfed(dot, {
                          ...rest,
                          conditions: BOTH,
                          hostTick: true,
                      })
                    : engulfed(dot, { hostTick: true, maxHeld: rest.maxHeld })
            ),
        }
    );

export const SWALLOW_OVERRIDES: Record<string, Override> = {
    'srd-2024_behir_swallow': swallow({
        dots: [['6d6', 'acid']],
        maxHeld: 1,
        regurgitate: { damage: 30, dc: 14, feet: 10 },
    }),
    'srd-2024_purple-worm_swallow': swallow({
        dots: [['5d6', 'acid']],
        maxHeld: 3,
        regurgitate: { damage: 30, dc: 21, feet: 5 },
    }),
    'srd-2024_tarrasque_swallow': swallow({
        dots: [['16d6', 'acid']],
        maxHeld: 6,
        regurgitate: { damage: 60, dc: 20, feet: 10 },
    }),
    'srd-2024_remorhaz_swallow': swallow({
        dots: [
            ['3d6', 'acid'],
            ['3d6', 'fire'],
        ],
        maxHeld: 2,
        regurgitate: { damage: 30, dc: 15, feet: 5 },
    }),
    'srd-2024_kraken_swallow': {
        filter: grappledBy,
        spellEffects: [
            strike('piercing'),
            ifSize('large', [
                engulfed(['7d6', 'acid'], {
                    conditions: ['restrained'],
                    maxHeld: 4,
                    regurgitate: { damage: 50, dc: 25, feet: 10 },
                }),
            ]),
        ],
    },
    'srd-2024_gelatinous-cube_engulf': {
        filter: sizedTo('large'),
        spellEffects: [
            strike('acid'),
            engulfed(['3d6', 'acid'], {
                escape: { ability: 'strength', dc: 12 },
                conditions: ['restrained'],
                hostTick: true,
            }),
        ],
    },
    'srd-2024_shambling-mound_engulf': {
        filter: sizedTo('medium'),
        spellEffects: [
            engulfed(['3d6', 'lightning'], {
                escape: { ability: 'strength', dc: 14 },
                conditions: BOTH,
            }),
        ],
    },
};
