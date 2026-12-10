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
    'srd-2024_kraken_fling': {
        targeting: { kind: 'enemy', range: 30 },
        filter: { ...grappledBy, ...sizedTo('large') },
        resolution: { onSuccessEffects: [fling] },
        spellEffects: [fling, strike('bludgeoning'), cond('prone')],
    },
};
