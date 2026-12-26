import { describe, expect, it } from 'vitest';

import { moraleCapOf, redactMoraleSlot } from '../rules/cap';

import { ParticipantSide } from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { redactParticipantsForViewer } from '@/lib/utils/battle/view/redaction/redact-participants';
import { PLAYER_VIEWER } from '@/lib/utils/battle/view/redaction/visibility';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { MORALE } from '@/systems/morale/rules/participant-ext';

describe('redactMoraleSlot', () => {
    it('keeps only the public cap of ext.morale', () => {
        const full = {
            key: 'd20',
            data: { hp: 1, ext: { morale: { cap: 2, value: 3 }, other: 1 } },
        };

        const open = { key: 'd20', data: { hp: 1 } };

        expect(redactMoraleSlot(open, 'battle', full)).toEqual({
            key: 'd20',
            data: { hp: 1, ext: { morale: { cap: 2 } } },
        });
    });

    it('leaves slots without a cap and foreign slots untouched', () => {
        const open = { key: 'd20', data: { hp: 1 } };

        expect(
            redactMoraleSlot(open, 'battle', {
                key: 'd20',
                data: { hp: 1, ext: {} },
            })
        ).toBe(open);

        const foreign = { key: 'wfrp', data: {} };

        expect(
            redactMoraleSlot(foreign, 'battle', {
                key: 'wfrp',
                data: { ext: { morale: { cap: 1 } } },
            })
        ).toBe(foreign);
    });

    it('an old snapshot without ext still shows players its cap', () => {
        const foe = MORALE.with(createMockParticipant(), { value: 4 });

        const [seen] = redactParticipantsForViewer(
            PLAYER_VIEWER,
            [
                {
                    ...foe,
                    basicInfo: {
                        ...foe.basicInfo,
                        side: ParticipantSide.ENEMY,
                    },
                    combatStats: {
                        ...foe.combatStats,
                        ...{ moraleCap: 5 },
                    },
                },
            ],
            DEFAULT_RULES
        );

        expect(moraleCapOf(seen)).toBe(5);
        expect(seen.combatStats).toMatchObject({ morale: 0 });
        expect(seen.battleData.system).toEqual({ key: 'd20', data: {} });
    });
});
