import { describe, expect, it } from 'vitest';

import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { countDownAtTurnEnd } from '@/lib/utils/battle/turn/effects';

describe('natural expiry', () => {
    it('drops effects linked to the expired one', () => {
        const p = makeParticipant({ id: 't' });

        const { participant, expired } = countDownAtTurnEnd({
            ...p,
            battleData: {
                ...p.battleData,
                activeEffects: [
                    makeEffect('anchor', { duration: 1, armed: true }),
                    makeEffect('flag', {
                        duration: 50,
                        armed: true,
                        linkedTo: 'anchor',
                    }),
                    makeEffect('free', { duration: 50, armed: true }),
                ],
            },
        });

        expect(participant.battleData.activeEffects.map((e) => e.id)).toEqual([
            'free',
        ]);
        expect(expired).toHaveLength(1);
    });
});
