import { describe, expect, it } from 'vitest';

import { validateCoreAction } from '../availability';
import { runStanch } from '../stanch';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const wounded = (): BattleParticipant => {
    const p = makeParticipant({ id: 'me', side: ParticipantSide.ALLY });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect('wound', {
                    type: 'debuff',
                    dotDamage: {
                        damagePerRound: 10,
                        damageType: 'necrotic',
                        endCheck: { skill: 'medicine', dc: 17 },
                    },
                }),
            ],
        },
    };
};

const run = (me: BattleParticipant, roll: number) =>
    runStanch({
        actor: me,
        participants: [me],
        rules: DEFAULT_RULES,
        rng: seq(roll),
        round: 1,
        map: null,
    });

describe('stanch', () => {
    it('is unavailable without a wound that has an end check', () => {
        const me = makeParticipant({ id: 'me' });

        expect(
            validateCoreAction('stanch', me, [me], null, DEFAULT_RULES)
        ).not.toBeNull();
    });

    it('is available to a wounded actor on itself', () => {
        const me = wounded();

        expect(
            validateCoreAction('stanch', me, [me], null, DEFAULT_RULES)
        ).toBeNull();
    });

    it('a passed check closes the wound', () => {
        expect(run(wounded(), 0.99).participants[0].battleData.activeEffects).toEqual([]);
    });

    it('a failed check leaves the wound', () => {
        expect(
            run(wounded(), 0).participants[0].battleData.activeEffects
        ).toHaveLength(1);
    });
});
