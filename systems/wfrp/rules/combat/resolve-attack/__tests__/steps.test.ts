import { describe, expect, it } from 'vitest';

import { attackWith, baseResult, ctxOf, legacyRules, unit } from './fixtures';

import '@/lib/server/systems/registry';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { withAimSpent } from '@/systems/wfrp/rules/combat/resolve-attack/steps/aim';
import {
    breathOf,
    withBreathRoll,
} from '@/systems/wfrp/rules/combat/resolve-attack/steps/breath';
import { withMeleeLedger } from '@/systems/wfrp/rules/combat/resolve-attack/steps/melee-ledger';
import {
    modLines,
    surroundedNote,
} from '@/systems/wfrp/rules/combat/resolve-attack/steps/notes';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';

describe('withAimSpent', () => {
    const aiming = withWfrpState(unit('a'), { aim: { targetId: 't' } });

    it('clears the aim of the attacker after an attack in canon', () => {
        const ctx = ctxOf({ attacker: aiming });

        const out = withAimSpent(ctx, baseResult());

        expect(wfrpState(out.attackerUpdate!(aiming)).aim).toBeUndefined();
    });

    it('composes with an existing attacker update', () => {
        const mark = (p: typeof aiming) =>
            withWfrpState(p, { engagedWith: { x: 1 } });

        const out = withAimSpent(
            ctxOf({ attacker: aiming }),
            baseResult({ attackerUpdate: mark })
        );

        const next = wfrpState(out.attackerUpdate!(aiming));

        expect(next.engagedWith).toEqual({ x: 1 });
        expect(next.aim).toBeUndefined();
    });

    it('leaves the result alone when nothing was aimed', () => {
        const r = baseResult();

        expect(withAimSpent(ctxOf(), r)).toBe(r);
    });

    it('is a no-op outside the canon actions model', () => {
        const r = baseResult();

        expect(
            withAimSpent(ctxOf({ attacker: aiming, rules: legacyRules }), r)
        ).toBe(r);
    });
});

describe('breathOf', () => {
    const breathAttack = attackWith(AttackType.RANGED, {
        qualities: [],
        flaws: [],
        breath: 'fire',
    } as never);

    it('reads the breath of the weapon in canon', () => {
        expect(breathOf(ctxOf({ attack: breathAttack }))).toBe('fire');
    });

    it('ignores the breath outside canon traits', () => {
        expect(
            breathOf(ctxOf({ attack: breathAttack, rules: legacyRules }))
        ).toBeUndefined();
    });

    it('is undefined for an ordinary weapon', () => {
        expect(breathOf(ctxOf())).toBeUndefined();
    });
});

describe('withBreathRoll', () => {
    const attack = { ...attackWith(), id: 'breath-1' };

    it('stores the rolled value and the first target for the next target', () => {
        const ctx = ctxOf({ attack });

        const out = withBreathRoll(ctx, () => baseResult({}, { roll: 42 }));

        expect(wfrpState(out.attackerUpdate!(ctx.attacker)).breathRoll).toEqual(
            {
                attackId: 'breath-1',
                roll: 42,
                seen: ['t'],
            }
        );
    });

    it('feeds the stored roll to the core as a manual roll for a new target', () => {
        const attacker = withWfrpState(unit('a'), {
            breathRoll: { attackId: 'breath-1', roll: 17, seen: ['other'] },
        });

        let seenRoll: number | undefined;

        const ctx = ctxOf({ attacker, attack });

        const out = withBreathRoll(ctx, (c) => {
            seenRoll = c.manualRoll;

            return baseResult({}, { roll: 99 });
        });

        expect(seenRoll).toBe(17);
        expect(wfrpState(out.attackerUpdate!(attacker)).breathRoll).toEqual({
            attackId: 'breath-1',
            roll: 17,
            seen: ['other', 't'],
        });
    });

    it('rolls afresh once the target was already served', () => {
        const attacker = withWfrpState(unit('a'), {
            breathRoll: { attackId: 'breath-1', roll: 17, seen: ['t'] },
        });

        let seenRoll: number | undefined = -1;

        withBreathRoll(ctxOf({ attacker, attack }), (c) => {
            seenRoll = c.manualRoll;

            return baseResult({}, { roll: 55 });
        });

        expect(seenRoll).toBeUndefined();
    });

    it('rolls afresh for another attack', () => {
        const attacker = withWfrpState(unit('a'), {
            breathRoll: { attackId: 'other', roll: 17, seen: [] },
        });

        let seenRoll: number | undefined = -1;

        withBreathRoll(ctxOf({ attacker, attack }), (c) => {
            seenRoll = c.manualRoll;

            return baseResult();
        });

        expect(seenRoll).toBeUndefined();
    });

    it('does not touch the attacker when the core produced no roll', () => {
        const ctx = ctxOf({ attack });

        const r = {
            ...baseResult(),
            attackRoll: { ...baseResult().attackRoll, system: undefined },
        };

        expect(withBreathRoll(ctx, () => r)).toBe(r);
    });
});

describe('withMeleeLedger', () => {
    const grappling = (extra = {}) =>
        FORTUNE_INPUT.write({
            kind: 'none',
            mods: { grapple: true, ...extra },
        });

    it('ignores ranged attacks', () => {
        const r = baseResult();

        expect(
            withMeleeLedger(ctxOf({ attack: attackWith(AttackType.RANGED) }), r)
        ).toBe(r);
    });

    it('ignores a legacy ruleset without the engagement journal', () => {
        const r = baseResult();

        expect(withMeleeLedger(ctxOf({ rules: legacyRules }), r)).toBe(r);
    });

    it('records the exchange on both fighters', () => {
        const ctx = ctxOf();

        const out = withMeleeLedger(ctx, baseResult());

        expect(out.isHit).toBe(true);
        expect(
            wfrpState(out.attackerUpdate!(ctx.attacker)).engagedWith
        ).toEqual({
            t: 2,
        });
        expect(wfrpState(out.targetUpdate!(ctx.target)).engagedWith).toEqual({
            a: 2,
        });
    });

    it('turns a hit into a grapple: no damage, both locked, target entangled', () => {
        const ctx = ctxOf({ system: grappling() });

        const out = withMeleeLedger(ctx, baseResult());

        expect(out.isHit).toBe(false);
        expect(out.landed).toBe(true);
        expect(out.attackRoll.isHit).toBe(false);
        expect(out.lines).toHaveLength(1);

        expect(wfrpState(out.attackerUpdate!(ctx.attacker)).grapple).toEqual({
            with: 't',
            holder: true,
        });

        const target = out.targetUpdate!(ctx.target);

        expect(wfrpState(target).grapple).toEqual({ with: 'a', holder: false });
        expect(JSON.stringify(target.battleData)).toContain('entangled');
    });

    it('does not grapple on a miss or with someone already held', () => {
        const miss = withMeleeLedger(
            ctxOf({ system: grappling() }),
            baseResult({ isHit: false })
        );

        expect(miss.lines).toHaveLength(0);

        const held = withWfrpState(unit('t', ParticipantSide.ENEMY, 1), {
            grapple: { with: 'a', holder: false },
        });

        const out = withMeleeLedger(
            ctxOf({ target: held, system: grappling() }),
            baseResult()
        );

        expect(out.isHit).toBe(true);
    });
});

describe('surroundedNote', () => {
    it('is silent outside the participant momentum model or for ranged attacks', () => {
        expect(surroundedNote(ctxOf({ rules: legacyRules }))).toEqual([]);
        expect(
            surroundedNote(ctxOf({ attack: attackWith(AttackType.RANGED) }))
        ).toEqual([]);
    });

    it('is silent when the target is not outnumbered by foes', () => {
        expect(surroundedNote(ctxOf())).toEqual([]);
    });
});

describe('modLines', () => {
    const withMods = (mods: { key: string; sl: number }[]) =>
        baseResult({}, { mods } as never);

    it('prints signed and flat modifiers and skips surrounded', () => {
        const lines = modLines(
            withMods([
                { key: 'aim', sl: 1 },
                { key: 'dodge', sl: -2 },
                { key: 'helpless', sl: 0 },
                { key: 'surrounded', sl: 1 },
            ])
        );

        expect(lines).toHaveLength(3);
        expect(JSON.stringify(lines[0])).toContain('+1');
        expect(JSON.stringify(lines[0])).toContain('battleWfrp.attackMod.aim');
        expect(JSON.stringify(lines[1])).toContain('-2');
        expect(JSON.stringify(lines[2])).toContain('attackModFlat');
    });

    it('is empty without a wfrp attack record', () => {
        const r = baseResult();

        expect(
            modLines({
                ...r,
                attackRoll: { ...r.attackRoll, system: undefined },
            })
        ).toEqual([]);
        expect(modLines(baseResult())).toEqual([]);
    });
});
