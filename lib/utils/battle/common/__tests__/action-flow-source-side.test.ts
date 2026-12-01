import { describe, expect, it } from 'vitest';

import { type ActionFlow, applyFlowDamage } from '../action-flow';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeEffect, makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

describe('applyFlowDamage with a sourceSide effect', () => {
    it("an ally of the charmer ends the charm", () => {
        const caster = makeParticipant({ id: 'a', side: ParticipantSide.ALLY });

        const ally = makeParticipant({ id: 'b', side: ParticipantSide.ALLY });

        const base = makeParticipant({ id: 'v', side: ParticipantSide.ENEMY });

        const before = {
            ...base,
            battleData: {
                ...base.battleData,
                activeEffects: [
                    makeEffect('charm', {
                        type: 'condition',
                        effects: [{ type: 'charmed', value: 1 }],
                        breakOnDamage: true,
                        breakOnDamageFrom: 'sourceSide',
                        source: { participantId: 'a', name: 'a' },
                    }),
                ],
            },
        };

        const after = {
            ...before,
            combatStats: { ...before.combatStats, currentHp: 10 },
        };

        const flow: ActionFlow = {
            ps: [caster, ally, after],
            messages: [],
            summons: [],
            ctx: { round: 1, rng: () => 0.5, rules: DEFAULT_RULES },
        };

        applyFlowDamage(flow, before, 10, false, undefined, undefined, 'b');

        const v = flow.ps.find((p) => p.basicInfo.id === 'v');

        expect(v?.battleData.activeEffects.some((e) => e.id === 'charm')).toBe(
            false
        );
    });
});
