import { describe, expect, it } from 'vitest';

import { heldBy, regurgitateAtTurnEnd, resetSwallowDamage } from '../swallow';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import { EffectSchema } from '@/lib/utils/abilities/schema';
import { LeaveMapSchema } from '@/lib/utils/abilities/schema/effects/leave-map';
import { byId } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const carries = (e: ActiveEffect, key: string) =>
    e.effects.some((m) => m.type === key);

const SWALLOW = {
    kind: 'leaveMap' as const,
    mode: 'engulfed' as const,
    duration: { rounds: 99 },
    dot: { amount: '2d6', damageType: 'acid', tick: 'sourceTurnStart' as const },
    conditions: ['blinded', 'restrained'] as ('blinded' | 'restrained')[],
    maxHeld: 2,
    regurgitate: { damage: 30, dc: 14, feet: 10 as const },
};

const swallowAll = (
    ids: string[],
    effect: typeof SWALLOW = SWALLOW
): BattleParticipant[] => {
    const host = makeParticipant({ id: 'host', side: ParticipantSide.ENEMY });

    const prey = ids.map((id) => makeParticipant({ id }));

    return applyEffect({
        participants: [host, ...prey],
        ability: resolved({ trigger: { event: 'action' }, effects: [effect] }),
        effectIndex: 0,
        ownerId: 'host',
        effect,
        targetIds: ids,
        event: { type: 'action', actorId: 'host', abilityKey: 'k' },
        ctx: { round: 1, rng: seq(0.5), rules: DEFAULT_RULES },
    }).participants;
};

const hit = (ps: BattleParticipant[], actorId: string, amount: number) =>
    runAbilities(
        ps,
        { type: 'damageTaken', actorId, targetId: 'host', amount },
        { round: 1, rng: seq(0.5), rules: DEFAULT_RULES }
    ).participants;

const turnEnd = (ps: BattleParticipant[], roll: number) =>
    regurgitateAtTurnEnd(ps, {
        round: 1,
        rng: seq(roll),
        rules: DEFAULT_RULES,
    });

describe('leaveMap swallow schema', () => {
    it('accepts the swallow fields and rejects out-of-range values', () => {
        expect(EffectSchema.safeParse(SWALLOW).success).toBe(true);
        expect(
            LeaveMapSchema.safeParse({ ...SWALLOW, maxHeld: 7 }).success
        ).toBe(false);
        expect(
            LeaveMapSchema.safeParse({ ...SWALLOW, conditions: ['stunned'] })
                .success
        ).toBe(false);
        expect(
            LeaveMapSchema.safeParse({
                ...SWALLOW,
                regurgitate: { damage: 30, dc: 14, feet: 7 },
            }).success
        ).toBe(false);
    });
});

describe('swallow apply', () => {
    it('puts Blinded and Restrained on the swallowed and ticks on the host turn', () => {
        const a = byId(swallowAll(['a']), 'a');

        expect(carries(a.battleData.activeEffects[0], 'blinded')).toBe(true);
        expect(carries(a.battleData.activeEffects[0], 'restrained')).toBe(true);
        expect(a.battleData.activeEffects[0].dotDamage?.tick).toBe(
            'sourceTurnStart'
        );
        expect(a.battleData.activeEffects[0].offMap?.regurgitate).toEqual(
            SWALLOW.regurgitate
        );
    });

    it('stops at the capacity', () => {
        const ps = swallowAll(['a', 'b', 'c']);

        expect(heldBy(ps, 'host').map((p) => p.basicInfo.id)).toEqual([
            'a',
            'b',
        ]);
    });

    it('a state-less swallow keeps its old shape', () => {
        const plain = { ...SWALLOW } as Partial<typeof SWALLOW>;

        delete plain.conditions;
        delete plain.regurgitate;
        delete plain.maxHeld;

        const a = byId(swallowAll(['a'], plain as typeof SWALLOW), 'a');

        expect(a.battleData.activeEffects[0].effects).toEqual([]);
    });
});

describe('regurgitate', () => {
    it('counts only damage from a creature the host holds', () => {
        const ps = swallowAll(['a']);

        const outsider = makeParticipant({ id: 'x' });

        const hurt = hit(hit([...ps, outsider], 'x', 40), 'a', 12);

        expect(byId(hurt, 'host').battleData.swallowDamage).toBe(12);
    });

    it('does nothing under the threshold', () => {
        const ps = hit(swallowAll(['a']), 'a', 29);

        const out = turnEnd(ps, 0);

        expect(out.messages).toEqual([]);
        expect(heldBy(out.participants, 'host')).toHaveLength(1);
    });

    it('releases everyone prone when the Con save fails', () => {
        const ps = hit(hit(swallowAll(['a', 'b']), 'a', 20), 'b', 10);

        const out = turnEnd(ps, 0);

        expect(heldBy(out.participants, 'host')).toHaveLength(0);

        for (const id of ['a', 'b']) {
            const p = byId(out.participants, id);

            expect(p.battleData.activeEffects.some((e) => e.offMap)).toBe(false);
            expect(
                p.battleData.activeEffects.some((e) => carries(e, 'prone'))
            ).toBe(true);
            expect(carries(p.battleData.activeEffects[0], 'blinded')).toBe(false);
        }

        expect(byId(out.participants, 'host').battleData.swallowDamage).toBe(
            undefined
        );
    });

    it('keeps the prey when the save succeeds, and the counter is spent', () => {
        const ps = hit(swallowAll(['a']), 'a', 30);

        const out = turnEnd(ps, 0.99);

        expect(heldBy(out.participants, 'host')).toHaveLength(1);
        expect(byId(out.participants, 'host').battleData.swallowDamage).toBe(
            undefined
        );
    });

    it('the damage window is a single turn: a sub-threshold counter is cleared at turn end', () => {
        const first = turnEnd(hit(swallowAll(['a', 'b']), 'a', 20), 0);

        expect(byId(first.participants, 'host').battleData.swallowDamage).toBe(
            undefined
        );

        const second = turnEnd(hit(first.participants, 'b', 20), 0);

        expect(heldBy(second.participants, 'host')).toHaveLength(2);
    });

    it('being swallowed ends the grapple the swallower held', () => {
        const host = makeParticipant({ id: 'host', side: ParticipantSide.ENEMY });

        const prey = makeParticipant({ id: 'a' });

        const grabbed = applyEffect({
            participants: [host, prey],
            ability: resolved({ trigger: { event: 'action' }, effects: [] }),
            effectIndex: 0,
            ownerId: 'host',
            effect: { kind: 'applyCondition', condition: 'grappled', duration: { rounds: 99 } },
            targetIds: ['a'],
            event: { type: 'action', actorId: 'host', abilityKey: 'k' },
            ctx: { round: 1, rng: seq(0.5), rules: DEFAULT_RULES },
        }).participants;

        expect(
            byId(grabbed, 'a').battleData.activeEffects.some((e) =>
                carries(e, 'grappled')
            )
        ).toBe(true);

        const swallowed = applyEffect({
            participants: grabbed,
            ability: resolved({ trigger: { event: 'action' }, effects: [SWALLOW] }),
            effectIndex: 0,
            ownerId: 'host',
            effect: SWALLOW,
            targetIds: ['a'],
            event: { type: 'action', actorId: 'host', abilityKey: 'k' },
            ctx: { round: 1, rng: seq(0.5), rules: DEFAULT_RULES },
        }).participants;

        expect(
            byId(swallowed, 'a').battleData.activeEffects.some((e) =>
                carries(e, 'grappled')
            )
        ).toBe(false);
    });

    it('resets when the host turn begins', () => {
        const ps = hit(swallowAll(['a']), 'a', 25);

        const reset = resetSwallowDamage(byId(ps, 'host'));

        expect(reset.battleData.swallowDamage).toBeUndefined();
        expect(resetSwallowDamage(reset)).toBe(reset);
    });
});
