import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, resolved, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { whenBranch } from '@/lib/utils/abilities/engine/core/when';
import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import type { Effect } from '@/lib/utils/abilities/schema';
import { findEffectMarker } from '@/lib/utils/battle/participant/state';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

type When = Extract<Effect, { kind: 'when' }>;

const owner = makeParticipant({ id: 'o' });

const foe = (id: string, hp: number) =>
    makeParticipant({ id, side: ParticipantSide.ENEMY, hp, maxHp: 100 });

const unconscious = {
    kind: 'applyCondition',
    condition: 'unconscious',
    duration: { rounds: 2 },
    target: 'eventTarget',
} as const;

const when: When = {
    kind: 'when',
    if: { type: 'hpAtMost', who: 'eventTarget', amount: 20 },
    then: [unconscious],
    else: [{ kind: 'dealDamage', amount: 5, damageType: 'psychic', target: 'eventTarget' }],
};

const eventOn = (ids: string[]): AbilityEvent => ({
    type: 'action',
    actorId: 'o',
    abilityKey: 'k',
    targetIds: ids,
});

const run = (ps: BattleParticipant[], effect: When, ids: string[]) =>
    applyEffect({
        participants: ps,
        ability: resolved({ trigger: { event: 'action' }, effects: [effect] }),
        effectIndex: 0,
        ownerId: 'o',
        effect,
        targetIds: ids,
        event: eventOn(ids),
        ctx: { rules: DEFAULT_RULES, round: 1, rng: seq(0.5) },
    });

describe('hpAtMost', () => {
    const ctx = (p: BattleParticipant) => ({
        owner,
        participants: [owner, p],
        event: eventOn([p.basicInfo.id]),
    });

    const cond = { type: 'hpAtMost', who: 'eventTarget', amount: 20 } as const;

    it('is inclusive at the threshold', () => {
        expect(evaluateCondition(cond, ctx(foe('a', 20)))).toBe(true);
        expect(evaluateCondition(cond, ctx(foe('a', 21)))).toBe(false);
    });

    it('ignores temporary HP', () => {
        const p = foe('a', 30);

        const padded = { ...p, combatStats: { ...p.combatStats, currentHp: 25, tempHp: 50 } };

        expect(evaluateCondition(cond, ctx(padded))).toBe(false);
    });
});

describe('whenBranch', () => {
    const at = (hp: number, effect: When = when) =>
        whenBranch(effect, {
            owner,
            targetId: 'a',
            participants: [owner, foe('a', hp)],
            event: null,
        });

    it('picks then at or below the threshold', () => {
        expect(at(15)).toBe(when.then);
    });

    it('picks else above it', () => {
        expect(at(30)).toBe(when.else);
    });

    it('returns an empty list without else', () => {
        expect(at(30, { ...when, else: undefined })).toEqual([]);
    });
});

describe('when apply', () => {
    it('evaluates the condition per target', () => {
        const r = run([owner, foe('a', 15), foe('b', 30)], when, ['a', 'b']);

        const a = r.participants.find((p) => p.basicInfo.id === 'a')!;

        const b = r.participants.find((p) => p.basicInfo.id === 'b')!;

        expect(findEffectMarker(a, 'unconscious')).toBeDefined();
        expect(a.combatStats.currentHp).toBe(15);
        expect(findEffectMarker(b, 'unconscious')).toBeUndefined();
        expect(b.combatStats.currentHp).toBe(25);
    });
});
