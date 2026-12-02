import { describe, expect, it } from 'vitest';

import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { NonRandomEffect } from '@/lib/utils/abilities/schema';
import {
    activeEffectIds,
    consumeAttackEffects,
} from '@/lib/utils/battle/attack/consume-effects';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const applyTo = (effect: NonRandomEffect): BattleParticipant[] => {
    const ps = [
        makeParticipant({ id: 'mage' }),
        makeParticipant({ id: 'victim' }),
    ];

    return applyEffect({
        participants: ps,
        ability: resolved({
            trigger: { event: 'spellCast', phase: 'after', role: 'caster' },
            effects: [],
        }),
        effectIndex: 0,
        ownerId: 'mage',
        effect,
        targetIds: ['victim'],
        event: {
            type: 'spellCast',
            phase: 'after',
            actorId: 'mage',
            targetIds: ['victim'],
        },
        ctx: { round: 1, rng: () => 0.5, rules: DEFAULT_RULES },
    }).participants;
};

const flag = (consumeOn?: 'ownAttack'): NonRandomEffect =>
    ({
        kind: 'flag',
        flag: 'disadvantage',
        duration: { rounds: 1 },
        ...(consumeOn && { consumeOn }),
    }) as unknown as NonRandomEffect;

const attackOnce = (ps: BattleParticipant[], existed: Set<string>) =>
    consumeAttackEffects(ps, {
        attackerId: 'victim',
        targetId: 'mage',
        hit: false,
        existedBefore: existed,
    });

const effectsOf = (ps: BattleParticipant[]) =>
    ps.find((p) => p.basicInfo.id === 'victim')!.battleData.activeEffects;

describe('consumable disadvantage', () => {
    it('is removed after the bearer first attack', () => {
        const ps = applyTo(flag('ownAttack'));

        expect(effectsOf(ps)).toHaveLength(1);
        expect(effectsOf(ps)[0].consumeOn).toBe('ownAttack');

        const after = attackOnce(ps, activeEffectIds(ps));

        expect(effectsOf(after)).toHaveLength(0);
    });

    it('stays without consumeOn', () => {
        const ps = applyTo(flag());

        expect(effectsOf(ps)[0].consumeOn).toBeUndefined();
        expect(effectsOf(attackOnce(ps, activeEffectIds(ps)))).toHaveLength(1);
    });
});
