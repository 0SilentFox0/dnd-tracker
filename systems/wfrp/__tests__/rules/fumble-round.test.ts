import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { fumbleOutcome } from '@/systems/wfrp/rules/combat/crit/fumble';

describe('fumble effects', () => {
    it('are applied in the round of the fumble', () => {
        const fumble = fumbleOutcome({
            details: { fumble: true, roll: 88 } as never,
            attacker: makeParticipant({ id: 'a' }),
            edition: {
                fumbleModel: 'drop',
                woundModel: 'wounds' as never,
                conditionModel: 'sl',
            },
            rules: { tables: {} } as never,
            rng: () => 0.5,
            scene: { round: 4 },
        });

        const after = fumble!.update(makeParticipant({ id: 'a' }));

        expect(
            after.battleData.activeEffects.map((e) => e.appliedAt.round)
        ).toEqual([4]);
    });
});
