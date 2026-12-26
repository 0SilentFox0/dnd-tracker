import { describe, expect, it } from 'vitest';

import {
    attackWith,
    baseResult,
    canonRules,
    ctxOf,
    legacyRules,
} from './fixtures';

import '@/lib/server/systems/registry';
import { AttackType } from '@/lib/constants/battle';
import { refsOf } from '@/systems/wfrp/rules/combat/resolve-attack/result';
import { buildAttackSetup } from '@/systems/wfrp/rules/combat/resolve-attack/setup';
import { withBlackpowder } from '@/systems/wfrp/rules/combat/resolve-attack/steps/blackpowder';
import { withFumble } from '@/systems/wfrp/rules/combat/resolve-attack/steps/fumble';
import {
    resolveHelpless,
    resolveHelplessFor,
} from '@/systems/wfrp/rules/combat/resolve-attack/steps/helpless';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { ACTION_SLOT } from '@/systems/wfrp/rules/slots';

const lineKeys = (lines: unknown[]) => JSON.stringify(lines);

describe('withBlackpowder', () => {
    const powder = attackWith(AttackType.RANGED, {
        qualities: [{ key: 'blackpowder' }],
        flaws: [],
    } as never);

    const run = (rng: () => number, over = {}) => {
        const ctx = ctxOf({ attack: powder, rng, ...over });

        const edition = editionOf(ctx.rules);

        return {
            ctx,
            out: withBlackpowder(
                ctx,
                edition,
                refsOf(ctx.attacker, ctx.attack),
                baseResult({ lines: ['shot' as never] })
            ),
        };
    };

    it('passes a Cool test with a shock line only', () => {
        const { ctx, out } = run(() => 0);

        expect(out.lines).toHaveLength(2);
        expect(lineKeys(out.lines)).toContain('blackpowderPass');
        expect(out.targetUpdate).toBeUndefined();
        expect(ctx.target.combatStats.currentHp).toBe(20);
    });

    it('breaks the target on a failed test', () => {
        const { ctx, out } = run(() => 0.99);

        expect(lineKeys(out.lines)).toContain('blackpowderFail');
        expect(
            JSON.stringify(out.targetUpdate!(ctx.target).battleData)
        ).toContain('broken');
    });

    it('ignores weapons without the quality and legacy gear', () => {
        const plain = ctxOf({ rng: () => 0.99 });

        const r = baseResult();

        expect(
            withBlackpowder(
                plain,
                editionOf(plain.rules),
                refsOf(plain.attacker, plain.attack),
                r
            )
        ).toBe(r);

        const old = run(() => 0.99, { rules: legacyRules });

        expect(old.out.targetUpdate).toBeUndefined();
        expect(old.out.lines).toHaveLength(1);
    });
});

describe('resolveHelpless', () => {
    const input = (over = {}) => ({
        edition: editionOf(canonRules),
        target: 45,
        split: false,
        ...over,
    });

    it('always hits and keeps the chosen roll', () => {
        const ctx = ctxOf({
            system: FORTUNE_INPUT.write({
                kind: 'none',
                mods: { helplessRoll: 99 },
            }),
        });

        const r = resolveHelpless(ctx, input());

        expect(r.isHit).toBe(true);
        expect(ACTION_SLOT.read(r.attackRoll.system)?.attack?.roll).toBe(99);
        expect(ACTION_SLOT.read(r.attackRoll.system)?.attack?.mods).toEqual([
            { key: 'helpless', sl: 0 },
        ]);
    });

    it('defaults to roll 01, which is no critical', () => {
        const r = resolveHelpless(
            ctxOf(),
            input({ calledShot: 'leftArm', split: true })
        );

        expect(ACTION_SLOT.read(r.attackRoll.system)?.attack?.roll).toBe(1);
        expect(r.attackRoll.isCritical).toBe(false);
    });

    it('a doubles roll is a critical hit that honours the called shot', () => {
        const r = resolveHelpless(
            ctxOf({
                system: FORTUNE_INPUT.write({
                    kind: 'none',
                    mods: { helplessRoll: 11 },
                }),
            }),
            input({ calledShot: 'leftArm', split: true })
        );

        const details = ACTION_SLOT.read(r.attackRoll.system)?.attack;

        expect(r.attackRoll.isCritical).toBe(true);
        expect(details?.location).toBe('leftArm');
    });

    it('does not use the called shot without a critical', () => {
        const ctx = ctxOf({
            system: FORTUNE_INPUT.write({
                kind: 'none',
                mods: { helplessRoll: 50 },
            }),
        });

        const r = resolveHelpless(ctx, input({ calledShot: 'head' }));

        expect(r.attackRoll.isCritical).toBe(false);
        expect(
            ACTION_SLOT.read(r.attackRoll.system)?.attack?.location
        ).not.toBe(undefined);
    });

    it('adds the kill line only when the rules execute helpless targets', () => {
        const kills = RulesWith(true);

        const spares = RulesWith(false);

        const a = resolveHelpless(ctxOf({ rules: kills }), input());

        const b = resolveHelpless(ctxOf({ rules: spares }), input());

        expect(lineKeys(a.lines)).toContain('helplessKill');
        expect(lineKeys(b.lines)).not.toContain('helplessKill');
    });

    it('resolveHelplessFor derives the target number from the setup', () => {
        const setup = buildAttackSetup(ctxOf());

        const r = resolveHelplessFor(setup);

        expect(r.isHit).toBe(true);
        expect(ACTION_SLOT.read(r.attackRoll.system)?.attack?.target).toBe(
            45 + setup.toHit
        );
    });
});

function RulesWith(helplessKills: boolean) {
    return {
        ...canonRules,
        edition: {
            ...(canonRules as never as { edition: object }).edition,
            helplessKills,
        },
    } as typeof canonRules;
}

describe('withFumble', () => {
    it('is a no-op when the roll was not a fumble', () => {
        const r = baseResult();

        expect(withFumble(ctxOf(), r)).toBe(r);
    });

    it('is a no-op when the result has no attack details', () => {
        const r = baseResult();

        const bare = {
            ...r,
            attackRoll: { ...r.attackRoll, system: undefined },
        };

        expect(withFumble(ctxOf({ rng: () => 0 }), bare)).toBe(bare);
    });

    it('appends the fumble consequences to the log of a fumbled attack', () => {
        const ctx = ctxOf({ rng: () => 0.5 });

        const r = baseResult({ isHit: false }, { fumble: true, roll: 99 });

        const out = withFumble(ctx, r);

        expect(out.lines.length).toBeGreaterThan(r.lines.length);
        expect(out.attackerUpdate).toBeTypeOf('function');
        expect(() => out.attackerUpdate!(ctx.attacker)).not.toThrow();
    });

    it('keeps the attacker state of the previous step', () => {
        const ctx = ctxOf({ rng: () => 0.5 });

        const r = baseResult(
            {
                attackerUpdate: (p) => ({
                    ...p,
                    basicInfo: { ...p.basicInfo, name: 'marked' },
                }),
            },
            { fumble: true, roll: 99 }
        );

        const out = withFumble(ctx, r);

        expect(out.attackerUpdate!(ctx.attacker).basicInfo.name).toBe('marked');
    });
});
