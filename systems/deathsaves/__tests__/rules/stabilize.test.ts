import { describe, expect, it } from 'vitest';

import { CombatStatus } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { Effect } from '@/lib/utils/abilities/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { deathSavesOf, withDeathSaves } from '@/systems/deathsaves/rules/state';
import type { BattleParticipant } from '@/types/battle';

const effect = { kind: 'stabilize', target: 'eventTarget' } as Effect;

const run = (target: BattleParticipant) =>
    applyEffect({
        participants: [makeParticipant({ id: 'o' }), target],
        ability: resolved({ trigger: { event: 'action' }, effects: [effect] }),
        effectIndex: 0,
        ownerId: 'o',
        effect,
        targetIds: ['t'],
        event: { type: 'turnStart', actorId: 'o' },
        ctx: { round: 1, rng: seq(0.5), rules: DEFAULT_RULES },
    }).participants[1];

describe('stabilize', () => {
    it('a dying creature becomes stable with fresh counters', () => {
        const base = makeParticipant({ id: 't', hp: 0 });

        const dying = withDeathSaves(
            {
                ...base,
                combatStats: {
                    ...base.combatStats,
                    status: CombatStatus.UNCONSCIOUS,
                },
                battleData: { ...base.battleData, dying: true },
            },
            { successes: 1, failures: 2, stable: false }
        );

        expect(deathSavesOf(run(dying))).toEqual({
            successes: 0,
            failures: 0,
            stable: true,
        });
    });

    it('a living creature is unchanged', () => {
        const alive = makeParticipant({ id: 't' });

        expect(run(alive)).toEqual(alive);
    });
});
