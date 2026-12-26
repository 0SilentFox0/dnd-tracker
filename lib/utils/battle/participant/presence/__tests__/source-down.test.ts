import { describe, expect, it } from 'vitest';

import { dropSourceDown } from '../source-down';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeEffect, makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const rope = makeEffect('rope', {
    type: 'condition',
    effects: [{ type: 'restrained', value: 1 }],
    endsOn: ['sourceDown'],
    source: { participantId: 'erinyes', name: 'Erinyes' },
});

const world = (status: 'active' | 'dead') => {
    const erinyes = makeParticipant({ id: 'erinyes', side: ParticipantSide.ENEMY });

    const victim = makeParticipant({ id: 'victim' });

    return [
        { ...erinyes, combatStats: { ...erinyes.combatStats, status } },
        {
            ...victim,
            battleData: { ...victim.battleData, activeEffects: [rope] },
        },
    ] as BattleParticipant[];
};

describe('dropSourceDown', () => {
    it('keeps the effect while its source is active', () => {
        const ps = world('active');

        expect(dropSourceDown(ps)).toBe(ps);
    });

    it('ends it when the source is down', () => {
        expect(dropSourceDown(world('dead'))[1].battleData.activeEffects).toEqual([]);
    });

    it('ends it when the source is gone from the battle', () => {
        const [, victim] = world('active');

        expect(dropSourceDown([victim])[0].battleData.activeEffects).toEqual([]);
    });
});
