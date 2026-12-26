import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { hasCondition } from '@/lib/utils/battle/conditions';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { FEAT_MECHANICS } from '@/scripts/templates/systems/d20/srd/overrides/feats';
import type { BattleParticipant } from '@/types/battle';

const RULES = {
    ...DEFAULT_RULES,
    actions: { ...DEFAULT_RULES.actions, variant: '2024' },
} as typeof DEFAULT_RULES;

const grapplerAbilities = (
    FEAT_MECHANICS['srd-2024_grappler'].abilities ?? []
).map((a) => resolved({ id: a.id, name: a.name, ...a.core }));

const grappler = (): BattleParticipant => {
    const p = makeParticipant({ id: 'g' });

    return {
        ...p,
        battleData: { ...p.battleData, resolvedAbilities: grapplerAbilities },
    };
};

const foe = (id: string) =>
    makeParticipant({ id, side: ParticipantSide.ENEMY });

const ctx = { round: 1, rng: () => 0, map: null, rules: RULES };

const hit = (targetId: string, traits?: string[]) =>
    ({
        type: 'hit',
        actorId: 'g',
        targetId,
        attackKind: 'melee',
        damage: 3,
        ...(traits && { attackTraits: traits }),
    }) as const;

describe('grappler feat', () => {
    it('an unarmed hit grapples the target, once per turn', () => {
        const first = runAbilities(
            [grappler(), foe('a'), foe('b')],
            hit('a', ['unarmed']),
            ctx
        );

        const target = (ps: BattleParticipant[], id: string) =>
            ps.find((p) => p.basicInfo.id === id)!;

        expect(hasCondition(target(first.participants, 'a'), 'grappled')).toBe(
            true
        );

        const second = runAbilities(
            first.participants,
            hit('b', ['unarmed']),
            ctx
        );

        expect(hasCondition(target(second.participants, 'b'), 'grappled')).toBe(
            false
        );
    });

    it('a weapon hit does not grapple', () => {
        const r = runAbilities([grappler(), foe('a')], hit('a'), ctx);

        expect(hasCondition(r.participants[1], 'grappled')).toBe(false);
    });

    it('advantage only against a creature grappled by the bearer', () => {
        const held = runAbilities(
            [grappler(), foe('a'), foe('b')],
            hit('a', ['unarmed']),
            ctx
        ).participants;

        const before = (targetId: string) =>
            runAbilities(
                held,
                {
                    type: 'attack',
                    phase: 'before',
                    actorId: 'g',
                    targetId,
                    attackKind: 'melee',
                },
                ctx
            ).actionModifiers['g'] ?? [];

        expect(
            before('a').some((e) => e.kind === 'flag' && e.flag === 'advantage')
        ).toBe(true);
        expect(before('b')).toEqual([]);
    });
});
