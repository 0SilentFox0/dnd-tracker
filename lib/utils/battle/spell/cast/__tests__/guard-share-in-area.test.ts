import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import {
    makeEffect,
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import {
    addSpellHitPart,
    settleSpellHits,
} from '@/lib/utils/battle/spell/cast/spell-hit';
import type { SpellCastState } from '@/lib/utils/battle/spell/cast/state';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const heard = (id: string, minAmount?: number) =>
    resolved(
        {
            id,
            trigger: {
                event: 'damageTaken',
                role: 'target',
                ...(minAmount && { minAmount }),
            },
            effects: [{ kind: 'note', text: 'x' }],
        },
        { id }
    );

const any = heard('any');

// the guardian is dealt 5 and then 10: never 11 at once
const big = heard('big', 11);

const ward = (): BattleParticipant => {
    const p = makeParticipant({ id: 't', hp: 30, maxHp: 30 });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect('ge', {
                    abilityKey: 'guard',
                    source: { participantId: 'g', name: 'g' },
                    effects: [{ type: 'guard', value: 50 }],
                }),
            ],
        },
    };
};

describe('an area spell on a ward and then on its guardian', () => {
    it("does not count the share twice in the guardian's damage", () => {
        const guardian = makeParticipant({
            id: 'g',
            hp: 30,
            maxHp: 30,
            abilities: [any, big],
        });

        const state = {
            flow: {
                ps: [makeParticipant({ id: 'c' }), ward(), guardian],
                messages: [],
                summons: [],
                ctx: {
                    rules: DEFAULT_RULES,
                    round: 1,
                    map: null,
                    rng: () => 0.5,
                },
            },
            caster: makeParticipant({ id: 'c' }),
            spell: { name: 's' },
            actionModifiers: {},
        } as unknown as SpellCastState;

        for (const id of ['t', 'g'])
            addSpellHitPart(
                state,
                state.flow.ps.find((p) => p.basicInfo.id === id)!,
                { damage: 10, damageType: 'fire' },
                false
            );

        settleSpellHits(state);

        const g = state.flow.ps.find((p) => p.basicInfo.id === 'g')!;

        expect(g.combatStats.currentHp).toBe(15);
        expect(g.battleData.abilityUsage?.[any.key]?.battle).toBe(2);
        expect(g.battleData.abilityUsage?.[big.key]?.battle ?? 0).toBe(0);
    });
});
