import { describe, expect, it } from 'vitest';

import { removeEffects } from '../query';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeEffect, makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';

const charmedBearer = () => {
    const p = makeParticipant({ id: 'p', side: ParticipantSide.ALLY });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect('anchor', {
                    type: 'condition',
                    effects: [{ type: 'charmed', value: 1 }],
                }),
                makeEffect('charm', {
                    type: 'condition',
                    effects: [{ type: 'charm', value: 1 }],
                    linkedTo: 'anchor',
                    charmOrigin: {
                        side: ParticipantSide.ENEMY,
                        controlledBy: 'dm',
                    },
                }),
            ],
        },
    };
};

describe('removeEffects with a linked charm', () => {
    it('removing the anchor condition restores the original side', () => {
        const { participant, removed } = removeEffects(
            charmedBearer(),
            (e) => e.id === 'anchor'
        );

        expect(removed.map((e) => e.id)).toEqual(['anchor', 'charm']);
        expect(participant.basicInfo.side).toBe(ParticipantSide.ENEMY);
        expect(participant.basicInfo.controlledBy).toBe('dm');
        expect(participant.battleData.activeEffects).toEqual([]);
    });

    it('an unrelated removal keeps the swapped side', () => {
        const { participant } = removeEffects(charmedBearer(), (e) => e.id === 'x');

        expect(participant.basicInfo.side).toBe(ParticipantSide.ALLY);
    });
});
