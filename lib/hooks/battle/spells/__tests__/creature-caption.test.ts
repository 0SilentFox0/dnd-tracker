import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { creatureCaption } from '@/lib/hooks/battle/spells/spellBookView';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';

describe('creatureCaption', () => {
    it('says the share of mana a creature has left', () => {
        const base = createMockParticipant();

        const p = {
            ...base,
            basicInfo: { ...base.basicInfo, sourceType: 'unit' as const },
            spellcasting: {
                ...base.spellcasting,
                spellSlots: { universal: { max: 4, current: 3 } },
            },
        };

        expect(
            creatureCaption(
                {
                    magicLayers: {
                        ...MAGIC_LAYERS_DEFAULTS,
                        payment: 'mana',
                    },
                },
                p
            )
        ).toEqual({
            message: 'battleWizards.spell.pay.creature',
            params: { percent: 75, uses: 4 },
        });
    });
});
