import { describe, expect, it } from 'vitest';

import {
    attackWith,
    baseResult,
    canonRules,
    ctxOf,
    legacyRules,
    unit,
} from './fixtures';

import '@/lib/server/systems/registry';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    detailsOf,
    heldOf,
    negateByFate,
    refsOf,
    toResult,
    withCounterCrit,
} from '@/systems/wfrp/rules/combat/resolve-attack/result';
import {
    buildAttackSetup,
    markFortune,
} from '@/systems/wfrp/rules/combat/resolve-attack/setup';
import {
    attackerTargetOf,
    groupLabelOf,
    parryTargetOf,
    wfrpAbortedRoll,
    wfrpAttackTarget,
} from '@/systems/wfrp/rules/combat/resolve-attack/targets';
import { EDITION_PROFILES, editionOf } from '@/systems/wfrp/rules/edition';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { ACTION_SLOT, SCENE_SLOT } from '@/systems/wfrp/rules/slots';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';

const canon = editionOf(canonRules);

const fortune = (input: Parameters<typeof FORTUNE_INPUT.write>[0]) =>
    FORTUNE_INPUT.write(input);

describe('attack targets', () => {
    it('uses Weapon Skill for melee and Ballistic Skill for ranged', () => {
        const a = unit('a');

        expect(attackerTargetOf(a, attackWith(AttackType.MELEE))).toBe(45);
        expect(attackerTargetOf(a, attackWith(AttackType.RANGED))).toBe(45);
    });

    it('a group target overrides the characteristic', () => {
        expect(
            attackerTargetOf(
                unit('a'),
                attackWith(),
                EDITION_PROFILES.legacy,
                61
            )
        ).toBe(61);
    });

    it('wfrpAttackTarget labels the characteristic in legacy', () => {
        const r = wfrpAttackTarget(unit('a'), attackWith(), legacyRules);

        expect(r.target).toBe(45);
        expect(JSON.stringify(r.label)).toContain('characteristics.ws');
    });

    it('wfrpAttackTarget labels a ranged attack with Ballistic Skill', () => {
        const r = wfrpAttackTarget(
            unit('a'),
            attackWith(AttackType.RANGED),
            legacyRules
        );

        expect(JSON.stringify(r.label)).toContain('characteristics.bs');
    });

    it('parry target falls back to bare Weapon Skill', () => {
        expect(
            parryTargetOf(unit('d'), { attackTarget: 'characteristic' })
        ).toBe(45);
        expect(parryTargetOf(unit('d'), canon)).toBeGreaterThanOrEqual(45);
    });

    it('groupLabelOf is empty without a group', () => {
        expect(groupLabelOf(undefined)).toBe('');
        expect(JSON.stringify(groupLabelOf('sword'))).toContain(
            'wfrpEquipmentEditor.groups.sword'
        );
    });

    it('an aborted roll carries the manual roll through', () => {
        const r = wfrpAbortedRoll(ctxOf({ manualRoll: 37 }));

        expect(r).toMatchObject({
            isHit: false,
            totalAttackValue: 37,
            chosenD20: 37,
        });
        expect(wfrpAbortedRoll(ctxOf()).totalAttackValue).toBe(0);
    });
});

describe('buildAttackSetup', () => {
    it('reads the edition models for a canon melee attack', () => {
        const s = buildAttackSetup(ctxOf());

        expect(s.gear).toBe('canon');
        expect(s.split).toBe(canon.hitLocationModel === 'side');
        expect(s.canonMods).toBe(true);
        expect(s.attackMods).toBeDefined();
        expect(s.slBonus).toBe(0);
        expect(s.forced).toBeUndefined();
    });

    it('legacy has no attack mods and no use of the weapon group', () => {
        const s = buildAttackSetup(ctxOf({ rules: legacyRules }));

        expect(s.gear).toBe('legacy');
        expect(s.use).toBeUndefined();
        expect(s.attackMods).toBeUndefined();
        expect(s.canonMods).toBe(false);
    });

    it('a Fortune SL edge adds one SL in the normal model', () => {
        const s = buildAttackSetup(ctxOf({ system: fortune({ kind: 'sl' }) }));

        if (canon.advantageModel === 'reverse') {
            expect(s.fortuneAdvantage).toBe(1);
            expect(s.slBonus).toBe(0);
        } else {
            expect(s.slBonus).toBe(1);
            expect(s.fortuneAdvantage).toBe(0);
        }
    });

    it('a Fate notFail forces a success and silences the fumble', () => {
        const s = buildAttackSetup(
            ctxOf({ system: fortune({ kind: 'notFail' }) })
        );

        expect(s.forced?.outcome).toBe('success');
        expect(s.fumbled(100)).toBe(false);
    });

    it('a forced critical lets the attacker choose the location', () => {
        const s = buildAttackSetup(
            ctxOf({
                system: fortune({
                    kind: 'notFail',
                    critical: true,
                    location: 'head',
                }),
            })
        );

        expect(s.locationOf()).toEqual({ location: 'head' });
    });

    it('a called shot applies to a hit only', () => {
        const s = buildAttackSetup(
            ctxOf({
                system: fortune({ kind: 'none', mods: { calledShot: 'head' } }),
            })
        );

        expect(s.locationOf(false)).toEqual({});
        expect(s.locationOf(true)).toEqual({ location: 'head' });
    });

    it('off-hand attacks lose SL unless Ambidextrous', () => {
        const off = attackWith(AttackType.MELEE, {
            qualities: [],
            flaws: [],
            hand: 'off',
        } as never);

        const penalty = buildAttackSetup(ctxOf({ attack: off })).slBonus;

        expect(penalty).toBeLessThan(0);
    });

    it('fumble and dangerous thresholds follow the weapon qualities', () => {
        const unreliable = attackWith(AttackType.MELEE, {
            qualities: [],
            flaws: [{ key: 'unreliable' }],
        } as never);

        const s = buildAttackSetup(ctxOf({ attack: unreliable }));

        expect(s.fumbled(96)).toBe(true);
        expect(s.fumbled(95)).toBe(false);
        expect(buildAttackSetup(ctxOf()).fumbled(100)).toBe(false);
        expect(s.dangerous(99, true)).toBe(false);
    });
});

describe('markFortune', () => {
    const setup = () => buildAttackSetup(ctxOf());

    it('returns the result untouched without a Fortune spend', () => {
        const r = baseResult();

        expect(markFortune(setup(), r)).toBe(r);
    });

    it('logs a reroll, records it on the roll and charges the attacker', () => {
        const s = setup();

        const attacker = withWfrpState(s.ctx.attacker, { fortune: 3 });

        const out = markFortune(s, baseResult(), {
            kind: 'reroll',
            firstRoll: 80,
            spent: 1,
        });

        expect(JSON.stringify(out.lines)).toContain('fortuneReroll');
        expect(
            ACTION_SLOT.read(out.attackRoll.system)?.attack?.fortune
        ).toMatchObject({ kind: 'reroll', firstRoll: 80 });
        expect(wfrpState(out.attackerUpdate!(attacker)).fortune).toBe(2);
    });

    it('uses the plural line for several rerolls', () => {
        const out = markFortune(setup(), baseResult(), {
            kind: 'reroll',
            firstRoll: 80,
            spent: 3,
        });

        expect(JSON.stringify(out.lines)).toContain('fortuneRerolls');
    });

    it('notFail spends Fate, not Fortune', () => {
        const s = setup();

        const out = markFortune(s, baseResult(), { kind: 'notFail', spent: 1 });

        expect(JSON.stringify(out.lines)).toContain('fateNotFail');
        expect(wfrpState(out.attackerUpdate!(s.ctx.attacker)).fate).toBe(
            Math.max(0, (wfrpState(s.ctx.attacker).fate ?? 0) - 1)
        );
    });
});

describe('toResult and detailsOf', () => {
    const test = {
        roll: 22,
        rawRoll: 22,
        target: 45,
        sl: 2,
        outcome: 'success',
        doubles: true,
    } as never;

    it('detailsOf marks fumbles only when asked', () => {
        const fumbled = { ...(test as object), outcome: 'fumble' } as never;

        expect(detailsOf(fumbled, 0).fumble).toBe(true);
        expect(detailsOf(fumbled, 0, {}, false, false).fumble).toBeUndefined();
        expect(detailsOf(test, 3)).toMatchObject({ roll: 22, sl: 2, netSl: 3 });
        expect(detailsOf(test, 0, { location: 'head' }).location).toBe('head');
    });

    it('a doubles hit is a critical and writes the scene momentum', () => {
        const ctx = ctxOf();

        const r = toResult(ctx, detailsOf(test, 2), true, {
            spent: false,
            gainedBy: 'attacker',
        });

        expect(r.isHit).toBe(true);
        expect(r.attackRoll.isCritical).toBe(true);
        expect(r.attackRoll.margin).toBe(2);
        expect(SCENE_SLOT.read(r.scene)?.[ParticipantSide.ALLY]).toBe(true);
        expect(JSON.stringify(r.lines)).toContain('percentile.momentum');
    });

    it('a doubles miss is not critical', () => {
        const r = toResult(ctxOf(), detailsOf(test, -1), false, {
            spent: false,
            gainedBy: null,
        });

        expect(r.attackRoll.isCritical).toBe(false);
        expect(r.scene).toBeDefined();
    });

    it('personal momentum goes to the participants, not the scene', () => {
        const ctx = ctxOf();

        const r = toResult(
            ctx,
            detailsOf(test, 2),
            true,
            { spent: false, gainedBy: 'attacker' },
            { parried: true }
        );

        expect(r.scene).toBeUndefined();
        expect(r.attackerUpdate).toBeTypeOf('function');
        expect(r.targetUpdate).toBeTypeOf('function');
    });

    it('personal momentum without a parry leaves the target alone', () => {
        const r = toResult(
            ctxOf(),
            detailsOf(test, 2),
            true,
            { spent: false, gainedBy: 'attacker' },
            { parried: false }
        );

        expect(r.targetUpdate).toBeUndefined();
    });

    it('heldOf reports which sides hold scene momentum', () => {
        const ctx = ctxOf({
            sceneState: SCENE_SLOT.write({ [ParticipantSide.ENEMY]: true }),
        });

        const held = heldOf(ctx);

        expect(held.attacker).toBe(false);
        expect(held.defender).toBe(true);
        expect(held.sides).toEqual({ attacker: 'ally', target: 'enemy' });
    });
});

describe('negateByFate', () => {
    const edition = { fortunePools: 'split' } as const;

    const negate = () => ({
        negate: () => true,
    });

    it('cancels a hit when the defender spends Fate', () => {
        const target = withWfrpState(unit('t', ParticipantSide.ENEMY, 1), {
            fate: 1,
        });

        const ctx = ctxOf({ target, crit: negate() as never });

        const hit = toResult(
            ctx,
            detailsOf(
                {
                    roll: 10,
                    rawRoll: 10,
                    target: 45,
                    sl: 3,
                    outcome: 'success',
                    doubles: false,
                } as never,
                3
            ),
            true,
            { spent: false, gainedBy: 'attacker' }
        );

        const out = negateByFate(ctx, hit, edition);

        expect(out.isHit).toBe(false);
        expect(out.attackRoll.isCritical).toBe(false);
        expect(out.scene).toBeUndefined();
        expect(out.attackerUpdate).toBeUndefined();
        expect(JSON.stringify(out.lines)).toContain('fateHowDidThatMiss');
        expect(ACTION_SLOT.read(out.attackRoll.system)?.attack?.negated).toBe(
            true
        );
    });

    it('ignores misses, shared pools, no Fate and a refusing picker', () => {
        const ctx = ctxOf({ crit: negate() as never });

        const miss = baseResult({ isHit: false });

        expect(negateByFate(ctx, miss, edition)).toBe(miss);

        const hit = baseResult();

        expect(
            negateByFate(ctx, hit, { fortunePools: 'shared' } as never)
        ).toBe(hit);

        const withFate = withWfrpState(unit('t', ParticipantSide.ENEMY, 1), {
            fate: 1,
        });

        expect(negateByFate(ctxOf({ target: withFate }), hit, edition)).toBe(
            hit
        );

        const drained = withWfrpState(unit('t', ParticipantSide.ENEMY, 1), {
            fate: 0,
        });

        expect(
            negateByFate(
                ctxOf({ target: drained, crit: negate() as never }),
                hit,
                edition
            )
        ).toBe(hit);

        const refusing = ctxOf({
            target: withFate,
            crit: { negate: () => false } as never,
        });

        expect(negateByFate(refusing, hit, edition)).toBe(hit);
    });
});

describe('withCounterCrit and refsOf', () => {
    it('applies the crit to the attacker and logs its text', () => {
        const out = withCounterCrit(
            baseResult(),
            {
                id: 'c',
                text: 'Ouch',
                bonusDamage: 0,
                conditions: [],
                markers: [],
                death: false,
            } as never,
            canon,
            'Bob'
        );

        expect(JSON.stringify(out.lines)).toContain('counterCrit');
        expect(JSON.stringify(out.lines)).toContain('Ouch');
        expect(out.attackerUpdate!(unit('a')).basicInfo.id).toBe('a');
    });

    it('refsOf prefers the resolved weapon use and falls back to the slot', () => {
        const use = { refs: { qualities: [{ key: 'fast' }], flaws: [] } };

        const w = unit('w');

        expect(refsOf(w, attackWith(), use as never)).toBe(use.refs);
        expect(refsOf(w, attackWith())).toEqual({ qualities: [], flaws: [] });
        expect(
            refsOf(w, { ...attackWith(), system: undefined } as never)
        ).toEqual(
            { qualities: [], flaws: [] }
        );
    });
});
