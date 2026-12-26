import { endsOnHealed } from './grants';
import {
    cond,
    grappledBy,
    type Override,
    sizedTo,
    strike,
} from './monster-action-helpers';

import type { SpellEffect } from '@/lib/utils/spells/model/schema';

const fling: SpellEffect = {
    kind: 'push',
    feet: 60,
    from: 'caster',
    mode: 'toCell',
    teleport: true,
    landNear: true,
};

const flingBurst: SpellEffect = {
    kind: 'burst',
    centre: 'aim',
    excludeTargets: true,
    radiusFeet: 0,
    dice: '4d8',
    trigger: {
        save: { ability: 'dexterity' },
        saveHalf: true,
        effects: [
            strike('bludgeoning'),
            {
                kind: 'when',
                if: { type: 'saveResult', result: 'fail' },
                then: [
                    {
                        kind: 'applyCondition',
                        condition: 'prone',
                        duration: { rounds: 99 },
                    },
                ],
            },
        ],
    },
};

export const WOUND_OVERRIDES: Record<string, Override> = {
    'srd-2024_horned-devil_infernal-tail': {
        spellEffects: [
            strike('necrotic'),
            {
                kind: 'dot',
                damagePerRound: '3d6',
                damageType: 'necrotic',
                duration: { rounds: 10 },
                endCheck: { skill: 'medicine', dc: 17 },
            },
            endsOnHealed(10),
        ],
    },
    'srd-2024_solar_radiant-teleport': {
        targeting: { kind: 'self' },
        autoResolve: true,
        spellEffects: [
            { kind: 'teleportSelf', feet: 60 },
            {
                kind: 'burst',
                centre: 'self',
                excludeTargets: true,
                radiusFeet: 10,
                dice: '2d10',
                trigger: {
                    save: { ability: 'dexterity' },
                    saveHalf: true,
                    effects: [strike('radiant')],
                },
            },
        ],
    },
    'srd-2024_centaur-trooper_trampling-charge-recharge-5-6': {
        targeting: {
            kind: 'template',
            shape: 'line',
            size: 50,
            side: 'enemy',
            maxTargets: 20,
        },
        filter: sizedTo('medium'),
        spellEffects: [
            strike('bludgeoning'),
            cond('prone'),
            { kind: 'moveSelf', to: 'aimEnd' },
        ],
    },
    'srd-2024_kraken_fling': {
        targeting: { kind: 'enemy', range: 30 },
        filter: { ...grappledBy, ...sizedTo('large') },
        resolution: { onSuccessEffects: [fling] },
        spellEffects: [fling, strike('bludgeoning'), cond('prone'), flingBurst],
    },
};
