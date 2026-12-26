import { describe, expect, it } from 'vitest';

import { makeParticipant, resolved, seq } from './fixtures';

import { ParticipantSide } from '@/lib/constants/battle';
import { isActive } from '@/lib/utils/abilities/engine/core/participants';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const ctx = { round: 1, rng: seq(0), rules: DEFAULT_RULES };

const lethalReflect = resolved({
    trigger: { event: 'damageTaken', role: 'target' },
    effects: [{ kind: 'dealDamage', amount: 100, target: 'eventActor' }],
});

const onKill = resolved({
    trigger: { event: 'kill', role: 'killer' },
    effects: [{ kind: 'tempHp', amount: 4, target: 'self' }],
});

describe('kills from a damageTaken-triggered effect', () => {
    it('are settled by the outer run', () => {
        const strike = resolved({
            trigger: { event: 'action' },
            effects: [{ kind: 'dealDamage', amount: 5, target: 'eventTarget' }],
        });

        const ps = [
            makeParticipant({ id: 'o', hp: 10, maxHp: 10, abilities: [strike] }),
            makeParticipant({
                id: 't',
                side: ParticipantSide.ENEMY,
                hp: 50,
                maxHp: 50,
                abilities: [lethalReflect, onKill],
            }),
        ];

        const r = runAbilities(
            ps,
            {
                type: 'action',
                actorId: 'o',
                abilityKey: strike.key,
                targetIds: ['t'],
            },
            ctx
        );

        expect(r.participants[1].combatStats.currentHp).toBe(45);
        expect(isActive(r.participants[0])).toBe(false);
        expect(r.participants[1].combatStats.tempHp).toBe(4);
    });

    it('nested run reports unsettled kills and does not resolve them itself', () => {
        const ps = [
            makeParticipant({ id: 'o', hp: 10, maxHp: 10 }),
            makeParticipant({
                id: 't',
                side: ParticipantSide.ENEMY,
                abilities: [lethalReflect],
            }),
        ];

        const r = runAbilities(
            ps,
            { type: 'damageTaken', actorId: 'o', targetId: 't', amount: 5 },
            { ...ctx, depth: 1 }
        );

        expect(r.downed).toEqual([{ victimId: 'o', actorId: 't' }]);
    });
});
