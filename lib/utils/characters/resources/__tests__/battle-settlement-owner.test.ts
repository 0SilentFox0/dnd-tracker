import { describe, expect, it } from 'vitest';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import {
    applyBattleResult,
    applyCharacterResources,
} from '@/lib/utils/characters/resources/battle';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const caster = () => {
    const p = createMockParticipant();

    return {
        ...p,
        spellcasting: {
            ...p.spellcasting,
            spellSlots: { '1': { max: 4, current: 4 } },
        },
    };
};

describe('spent slots and exhaustion belong to the base that has them', () => {
    it('leaves a base without them out of the settlement', () => {
        const p = caster();

        p.spellcasting.spellSlots['1'].current = 1;

        const written = applyBattleResult({}, p, WFRP_RULES);

        expect(written.slotsSpent).toBeUndefined();
        expect(written.exhaustion).toBeUndefined();
    });

    it('and out of the battle start', () => {
        const p = applyCharacterResources(
            caster(),
            {
                resources: { slotsSpent: { '1': 2 }, exhaustion: 2 },
                inspiration: false,
            },
            WFRP_RULES
        );

        expect(p.spellcasting.spellSlots?.['1'].current).toBe(4);
        expect(p.battleData.activeEffects).toEqual(
            caster().battleData.activeEffects
        );
    });
});
