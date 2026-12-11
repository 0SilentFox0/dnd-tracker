import { describe, expect, it } from 'vitest';

import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { suppressionOf } from '@/lib/utils/abilities/engine/effects/suppression';
import type { ActiveEffect } from '@/types/battle';

const mark = (over: Partial<ActiveEffect> = {}) =>
    makeEffect('mark', {
        zone: { ownerId: 'orc', key: 'k' },
        abilityEffects: [],
        effects: [
            {
                type: 'magicSuppression',
                value: 30,
                isPercentage: true,
                damageType: 'Хаос',
            },
        ],
        ...over,
    });

const world = (effect: ActiveEffect) => {
    const mage = makeParticipant({ id: 'mage' });

    return {
        mage: {
            ...mage,
            battleData: { ...mage.battleData, activeEffects: [effect] },
        },
        orc: makeParticipant({ id: 'orc' }),
    };
};

describe('suppressionOf', () => {
    it('reads the mark of the casting school', () => {
        const { mage, orc } = world(mark());

        expect(suppressionOf(mage, [mage, orc], 'Хаос')?.percent).toBe(30);
        expect(suppressionOf(mage, [mage, orc], 'Світло')).toBeNull();
    });

    it('ignores a mark whose effect is suppressed, as collectModifiers does', () => {
        const { mage, orc } = world(mark({ suppressedUntil: 5 }));

        expect(suppressionOf(mage, [mage, orc], 'Хаос')).toBeNull();
    });
});
