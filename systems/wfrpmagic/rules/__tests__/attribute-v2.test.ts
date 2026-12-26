import { describe, expect, it } from 'vitest';

import { caster } from './fixtures';

import { CombatStatus, EffectMarker } from '@/lib/constants/battle';
import { dynamicTextRef } from '@/lib/utils/battle/kit';
import type { SpellMagic } from '@/lib/utils/spells/model/schema';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import { conditionRuleOf } from '@/systems/wfrp/rules/conditions/condition-rules';
import { attemptWfrpConditionEnd } from '@/systems/wfrp/rules/conditions/end-test';
import { conditionLevel } from '@/systems/wfrp/rules/conditions/levels';
import {
    wfrpSpellRulesTurnEnd,
    wfrpSpellRulesTurnStart,
} from '@/systems/wfrp/rules/conditions/spell-rules';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { wfrpState } from '@/systems/wfrp/rules/state';
import { wfrpLoreAttribute } from '@/systems/wfrpmagic/rules/attribute/attribute';
import { applyWfrpCleanse } from '@/systems/wfrpmagic/rules/attribute/cleanse';
import type { BattleParticipant } from '@/types/battle';

const HIGH = () => 0.989;

const LOW = () => 0.05;

const target = (id: string, wp = 40): BattleParticipant => ({
    ...caster({ base: { wp } }),
    basicInfo: { ...caster().basicInfo, id, name: id },
});

const cast = (
    attribute: SpellMagic['attribute'],
    ps: BattleParticipant[],
    ids: string[],
    extra: Partial<Parameters<typeof wfrpLoreAttribute>[5]> = {}
) =>
    wfrpLoreAttribute(
        ps,
        ids,
        { cn: 4, kind: 'arcane', overcast: null, attribute },
        1,
        WFRP_RULES,
        { sl: 2, casterId: 'c', rng: LOW, ...extra }
    );

const get = (r: { participants: BattleParticipant[] }, id: string) =>
    r.participants.find((p) => p.basicInfo.id === id) as BattleParticipant;

const hook = (
    fn: typeof wfrpSpellRulesTurnStart,
    ps: BattleParticipant[],
    id: string,
    round: number,
    rng = LOW
) => fn({ participants: ps, id, round, rng, rules: WFRP_RULES });

const without = (p: BattleParticipant, key: string): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: p.battleData.activeEffects.filter(
            (e) => !e.abilityKey?.endsWith(key)
        ),
    },
});

describe('roundTest', () => {
    const entry = {
        condition: 'stunned',
        rounds: 2,
        roundTest: {
            test: 'endurance',
            at: 'roundStart' as const,
            onFail: 'loseTurn' as const,
        },
    };

    it('a failed start-of-turn test skips the turn, a passed one does not', () => {
        const ps = [caster(), target('t')];

        const landed = get(cast(entry, ps, ['t']), 't');

        const fail = hook(wfrpSpellRulesTurnStart, [landed], 't', 2, HIGH);

        expect(fail.skipTurn).toBe(true);

        const pass = hook(wfrpSpellRulesTurnStart, [landed], 't', 2, LOW);

        expect(pass.skipTurn).toBeUndefined();
    });

    it('the rule disappears once the condition has run out', () => {
        const landed = get(cast(entry, [caster(), target('t')], ['t']), 't');

        const gone = without(landed, 'stunned');

        const r = hook(wfrpSpellRulesTurnStart, [gone], 't', 5);

        expect(conditionRuleOf(get(r, 't'), 'stunned')).toBeUndefined();
    });

    it('roundEnd failure applies the fail condition', () => {
        const landed = get(
            cast(
                {
                    condition: 'fatigued',
                    rounds: 3,
                    roundTest: {
                        test: 'endurance',
                        at: 'roundEnd',
                        onFail: { condition: 'bleeding', levels: 2 },
                    },
                },
                [caster(), target('t')],
                ['t']
            ),
            't'
        );

        const r = hook(wfrpSpellRulesTurnEnd, [landed], 't', 2, HIGH);

        expect(conditionLevel(get(r, 't'), 'bleeding')).toBe(2);
    });
});

describe('endTest and lock', () => {
    const lattice = {
        condition: 'stunned',
        levels: 2,
        rounds: 5,
        endTest: 'int',
        lock: true as const,
    };

    it('rolls the spell test, and success clears every level', () => {
        const landed = get(cast(lattice, [caster(), target('t')], ['t']), 't');

        const r = attemptWfrpConditionEnd([landed], 't', 'stunned', {
            round: 2,
            rng: LOW,
            rules: WFRP_RULES,
            presetRoll: 10,
        });

        expect(r.success).toBe(true);
        expect(conditionLevel(get(r, 't'), 'stunned')).toBe(0);
        expect(conditionRuleOf(get(r, 't'), 'stunned')).toBeUndefined();
        expect(r.messages[0]).toMatchObject({ params: { roll: 10 } });
    });

    it('a failed test keeps the condition', () => {
        const landed = get(cast(lattice, [caster(), target('t')], ['t']), 't');

        const r = attemptWfrpConditionEnd([landed], 't', 'stunned', {
            round: 2,
            rng: LOW,
            rules: WFRP_RULES,
            presetRoll: 99,
        });

        expect(conditionLevel(get(r, 't'), 'stunned')).toBe(2);
    });

    it('cleanse leaves a locked condition alone', () => {
        const landed = get(cast(lattice, [caster(), target('t')], ['t']), 't');

        const r = applyWfrpCleanse(
            [landed],
            {
                kind: 'wfrpCleanse',
                conditions: ['stunned'],
                levels: 'all',
                affects: 'targets',
            },
            { targetIds: ['t'], sl: 0 }
        );

        expect(conditionLevel(get(r, 't'), 'stunned')).toBe(2);
    });

    it('an endTest on a condition without a registry test makes it testable', () => {
        const landed = get(
            cast(
                { condition: 'fatigued', rounds: 4, endTest: 'wp' },
                [caster(), target('t')],
                ['t']
            ),
            't'
        );

        const r = attemptWfrpConditionEnd([landed], 't', 'fatigued', {
            round: 2,
            rng: LOW,
            rules: WFRP_RULES,
            presetRoll: 5,
        });

        expect(r.success).toBe(true);
    });

    it('a lock without its own endTest ignores the registry test and stand', () => {
        const locked = { condition: 'stunned', levels: 2, rounds: 5, lock: true as const };

        const landed = get(cast(locked, [caster(), target('t')], ['t']), 't');

        const r = attemptWfrpConditionEnd([landed], 't', 'stunned', {
            round: 2,
            rng: LOW,
            rules: WFRP_RULES,
            presetRoll: 1,
        });

        expect(r.success).toBe(false);
        expect(conditionLevel(get(r, 't'), 'stunned')).toBe(2);
    });

    it('an old entry without lock still applies as before', () => {
        const r = cast({ condition: 'bleeding', levels: 1 }, [caster(), target('t')], ['t']);

        expect(conditionLevel(get(r, 't'), 'bleeding')).toBe(1);
        expect(wfrpState(get(r, 't')).conditionRules).toBeUndefined();
    });
});

describe('then', () => {
    const brine = {
        condition: 'fatigued',
        rounds: 2,
        then: { condition: 'stunned', levels: 1 },
    };

    it('fires once after the rounds run out', () => {
        const landed = get(cast(brine, [caster(), target('t')], ['t']), 't');

        const expired = without(landed, 'fatigued');

        const early = hook(wfrpSpellRulesTurnStart, [expired], 't', 2);

        expect(conditionLevel(get(early, 't'), 'stunned')).toBe(0);

        const r = hook(wfrpSpellRulesTurnStart, [expired], 't', 3);

        expect(conditionLevel(get(r, 't'), 'stunned')).toBe(1);

        const again = hook(wfrpSpellRulesTurnStart, r.participants, 't', 4);

        expect(conditionLevel(get(again, 't'), 'stunned')).toBe(1);
        expect(conditionRuleOf(get(r, 't'), 'fatigued')).toBeUndefined();
    });

    it('does not fire when the condition was removed by a test', () => {
        const landed = get(
            cast({ ...brine, endTest: 'wp' }, [caster(), target('t')], ['t']),
            't'
        );

        const ended = attemptWfrpConditionEnd([landed], 't', 'fatigued', {
            round: 2,
            rng: LOW,
            rules: WFRP_RULES,
            presetRoll: 5,
        });

        const r = hook(wfrpSpellRulesTurnStart, ended.participants, 't', 9);

        expect(conditionLevel(get(r, 't'), 'stunned')).toBe(0);
    });
});

describe('strength', () => {
    it('counts the formula from the caster', () => {
        const r = cast(
            { condition: 'entangled', rounds: 3, strength: { formula: 'wp' } },
            [caster({ base: { wp: 45 } }), target('t')],
            ['t']
        );

        expect(wfrpState(get(r, 't')).entangledStrength).toBe(45);
    });
});

describe('ifState and breakOnDamage', () => {
    const drowse = {
        condition: 'prone',
        rounds: 3,
        ifState: { condition: 'prone', swap: 'unconscious' },
        breakOnDamage: true as const,
    };

    it('a standing target falls prone', () => {
        const r = cast(drowse, [caster(), target('t')], ['t']);

        expect(conditionLevel(get(r, 't'), 'prone')).toBe(1);
        expect(conditionLevel(get(r, 't'), 'unconscious')).toBe(0);
    });

    it('a prone target falls asleep: markers, still active, damage wakes it', () => {
        const prone = applyWfrpConditionTo(target('t'), {
            key: 'prone',
            round: 1,
            sourceName: dynamicTextRef('x'),
        }).participant;

        const t = get(cast(drowse, [caster(), prone], ['t']), 't');

        expect(conditionLevel(t, 'unconscious')).toBe(1);
        expect(t.combatStats.status).toBe(CombatStatus.ACTIVE);

        const effect = t.battleData.activeEffects.find((e) =>
            e.abilityKey?.endsWith('unconscious')
        );

        const types = effect?.effects.map((e) => e.type);

        expect(types).toContain(EffectMarker.SKIP_ACTION);
        expect(types).toContain(EffectMarker.IMMOBILIZED);
        expect(effect?.breakOnDamage).toBe(true);
    });
});

describe('resist', () => {
    const skull = {
        condition: 'broken',
        rounds: 3,
        resist: { test: 'cool', when: 'wounded' as const },
    };

    it('an unhurt target neither tests nor gets the condition', () => {
        const r = cast(skull, [caster(), target('t')], ['t'], {
            woundedIds: [],
            rng: HIGH,
        });

        expect(conditionLevel(get(r, 't'), 'broken')).toBe(0);
        expect(r.messages).toEqual([]);
    });

    it('a wounded target that fails the test is broken, one that passes is not', () => {
        const ps = [caster(), target('t')];

        const fail = cast(skull, ps, ['t'], { woundedIds: ['t'], rng: HIGH });

        expect(conditionLevel(get(fail, 't'), 'broken')).toBe(1);

        const pass = cast(skull, ps, ['t'], { woundedIds: ['t'], rng: LOW });

        expect(conditionLevel(get(pass, 't'), 'broken')).toBe(0);
    });

    it('without `when` every target tests', () => {
        const r = cast(
            { condition: 'broken', rounds: 2, resist: { test: 'cool' } },
            [caster(), target('t')],
            ['t'],
            { rng: LOW }
        );

        expect(conditionLevel(get(r, 't'), 'broken')).toBe(0);
        expect(r.messages).toHaveLength(1);
    });
});
