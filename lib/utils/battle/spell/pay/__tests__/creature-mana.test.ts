import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { creatureMana } from '@/lib/utils/battle/spell/pay/creature-mana';
import { MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import { poolViews } from '@/lib/utils/battle/view';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';

const MANA = {
    magicLayers: { ...MAGIC_LAYERS_DEFAULTS, payment: 'mana' as const },
};

const unit = (
    spellSlots: Record<string, { max: number; current: number }>,
    sourceType: 'unit' | 'character' = 'unit'
) => {
    const p = createMockParticipant();

    return {
        ...p,
        basicInfo: { ...p.basicInfo, sourceType },
        spellcasting: { ...p.spellcasting, spellSlots },
    };
};

const percentOf = (max: number, current: number) =>
    creatureMana(unit({ universal: { max, current } }), MANA)?.percent;

describe('creatureMana', () => {
    it('gives every use an equal share', () => {
        expect([3, 2, 1, 0].map((c) => percentOf(3, c))).toEqual([
            100, 67, 33, 0,
        ]);
        expect([4, 3, 2, 1, 0].map((c) => percentOf(4, c))).toEqual([
            100, 75, 50, 25, 0,
        ]);
    });

    it('says nothing without a counter, without mana or about a hero', () => {
        const universal = { max: 3, current: 3 };

        expect(percentOf(0, 0)).toBeUndefined();
        expect(creatureMana(unit({}), MANA)).toBeNull();
        expect(
            creatureMana(unit({ universal }), {
                magicLayers: MAGIC_LAYERS_DEFAULTS,
            })
        ).toBeNull();
        expect(
            creatureMana(unit({ universal }, 'character'), MANA)
        ).toBeNull();
    });
});

describe('pool lists of the battle', () => {
    it('leave the magic reserves to their own bar', () => {
        const p = createMockParticipant();

        const views = poolViews({
            ...p,
            battleData: {
                ...p.battleData,
                pools: {
                    [MANA_KEY]: { label: '', max: 5, rest: 'long' },
                    rage: { label: 'Rage', max: 2, rest: 'long' },
                },
            },
        });

        expect(views.map((v) => v.key)).toEqual(['rage']);
    });
});
