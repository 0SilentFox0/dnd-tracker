import { describe, expect, it } from 'vitest';

import { CombatStatus } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { enterChangedTurn } from '@/lib/utils/battle/turn/start/enter-turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect } from '@/types/battle';

const spent = (id: string) => {
    const p = makeParticipant({ id });

    return {
        ...p,
        actionFlags: {
            ...p.actionFlags,
            hasUsedAction: true,
            hasUsedBonusAction: true,
        },
    };
};

describe('enterChangedTurn', () => {
    it('gives the actor who lands on the current index a fresh turn', () => {
        const before = [makeParticipant({ id: 'a' }), spent('b')];

        const after = [before[1], before[0]];

        const res = enterChangedTurn({
            rules: DEFAULT_RULES,
            before,
            after,
            fromIndex: 0,
            toIndex: 0,
            round: 2,
            rng: () => 0.99,
        });

        expect(res.turnIndex).toBe(0);
        expect(res.participants[0].basicInfo.id).toBe('b');
        expect(res.participants[0].actionFlags.hasUsedAction).toBe(false);
        expect(res.participants[0].actionFlags.hasUsedBonusAction).toBe(false);
    });

    it('changes nothing when the same actor stays current', () => {
        const before = [spent('a'), makeParticipant({ id: 'b' })];

        const res = enterChangedTurn({
            rules: DEFAULT_RULES,
            before,
            after: before,
            fromIndex: 0,
            toIndex: 0,
            round: 2,
        });

        expect(res.participants[0].actionFlags.hasUsedAction).toBe(true);
    });

    it('keeps the damage and the lines of a turn start that leaves no one to act', () => {
        const down = {
            ...makeParticipant({ id: 'a' }),
        };

        down.combatStats = {
            ...down.combatStats,
            status: CombatStatus.DEAD,
        };

        const burning = makeParticipant({ id: 'b', hp: 1 });

        burning.battleData.activeEffects = [
            {
                id: 'burn',
                name: 'Вогонь',
                type: 'debuff',
                duration: 2,
                effects: [],
                dotDamage: { damagePerRound: 5, damageType: 'fire' },
            } as unknown as ActiveEffect,
        ];

        const res = enterChangedTurn({
            rules: DEFAULT_RULES,
            before: [down, burning],
            after: [burning, down],
            fromIndex: 0,
            toIndex: 0,
            round: 2,
            rng: () => 0.99,
        });

        expect(res.turnIndex).toBe(0);
        expect(res.participants[0].combatStats.currentHp).toBe(0);
        expect(res.messages.length).toBeGreaterThan(0);
    });
});

