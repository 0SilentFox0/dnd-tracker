import { describe, expect, it } from 'vitest';

import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { decreaseEffectDurations } from '@/lib/utils/battle/turn/effects';

describe('natural expiry', () => {
    it('drops effects linked to the expired one', () => {
        const p = makeParticipant({ id: 't' });

        const { updatedEffects, expiredEffects } = decreaseEffectDurations({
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

        expect(updatedEffects.map((e) => e.id)).toEqual(['free']);
        expect(expiredEffects).toHaveLength(1);
    });
});
