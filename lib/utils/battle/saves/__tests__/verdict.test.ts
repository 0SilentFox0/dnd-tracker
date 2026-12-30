import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import {
    d6Degree,
    D6POOL_SAVES,
} from '@/lib/__tests__/fixtures/d6pool/extended';
import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { rollInitialSaves } from '@/lib/utils/abilities/engine/core/run/initial-save';
import { evaluateCondition } from '@/lib/utils/abilities/registry/conditions';
import { ConditionSchema, type Effect } from '@/lib/utils/abilities/schema';
import type { Degree } from '@/lib/utils/battle/common/degree';
import {
    ABILITIES,
    hp,
    MAP,
    percentOfAttack,
    perform,
    unit,
} from '@/lib/utils/battle/maneuvers/__tests__/fixtures';
import { findEffectMarker } from '@/lib/utils/battle/participant/state';
import type {
    RuleSystemSaves,
    SaveVerdictInput,
} from '@/lib/utils/battle/saves/types';
import { saveVerdict } from '@/lib/utils/battle/saves/verdict';
import { castSpell } from '@/lib/utils/battle/spell';
import { fireTrigger } from '@/lib/utils/battle/spell/zones/fire';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ResolvedRuleSystem } from '@/lib/utils/rules/systems';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { ResolvedAbility } from '@/types/abilities';

const base = vi.hoisted(() => ({
    system: undefined as ResolvedRuleSystem | undefined,
}));

vi.mock('@/lib/utils/rules/systems/lookup', async (importOriginal) => {
    const actual =
        await importOriginal<
            typeof import('@/lib/utils/rules/systems/lookup')
        >();

    return {
        ...actual,
        ruleSystemOf: (
            rules: Parameters<typeof actual.ruleSystemOf>[0]
        ) => base.system ?? actual.ruleSystemOf(rules),
    };
});

beforeEach(() => {
    base.system = undefined;
});

/** The preset d20 of a save names its degree */
const DEGREE_OF: Record<number, Degree> = { 1: 0, 5: 1, 15: 2, 20: 3 };

const FACTOR = [2, 1, 0.5, 0] as const;

const turnsIntoSuccess: RuleSystemSaves['resolve'] = (participant, result) => ({
    result: { ...result, success: true },
    participant,
    message: null,
});

/** d20 with saves judged by degrees; `turning` makes every failed save a success after the roll */
function useDegrees({ turning = false } = {}) {
    base.system = undefined;

    const d20 = ruleSystemOf(DEFAULT_RULES);

    const saves = d20.combat.saves!;

    base.system = {
        ...d20,
        combat: {
            ...d20.combat,
            degree: d6Degree,
            saves: {
                ...saves,
                ...(turning && { resolve: turnsIntoSuccess }),
                verdict: ({ result, turned }) => {
                    const degree = turned ? 2 : DEGREE_OF[result.roll];

                    return {
                        success: degree >= 2,
                        degree,
                        damageFactor: FACTOR[degree],
                        line: 'system save line',
                    };
                },
            },
        },
    };
}

const verdictInput = (
    success: boolean,
    onSuccess: SaveVerdictInput['onSuccess'],
    evasive = false
): SaveVerdictInput => ({
    result: {
        roll: success ? 20 : 1,
        rolls: [success ? 20 : 1],
        mod: 0,
        bonus: 0,
        total: success ? 20 : 1,
        success,
        mode: 'normal',
        autoFail: false,
    },
    dc: 10,
    onSuccess,
    evasive,
    turned: false,
    target: makeParticipant({ id: 't' }),
    rules: DEFAULT_RULES,
});

const fire: Effect = {
    kind: 'dealDamage',
    amount: { spellRoll: 100 },
    damageType: 'fire',
};

const spellOf = (effects: Effect[]): CastableSpell => ({
    id: 'sp',
    name: 'Test',
    level: 1,
    groupId: 'g',
    definition: {
        dice: 2,
        cost: 'action',
        targeting: { kind: 'enemy' },
        resolution: {
            kind: 'save',
            ability: 'constitution',
            onSuccess: 'half',
        },
        effects,
        raceModifiers: [],
    } as CastableSpell['definition'],
});

function cast(effects: Effect[], roll: number) {
    const caster = makeParticipant({ id: 'c' });

    const target = makeParticipant({
        id: 'e',
        side: ParticipantSide.ENEMY,
        hp: 100,
        maxHp: 200,
    });

    const r = castSpell({
        rules: DEFAULT_RULES,
        caster: {
            ...caster,
            spellcasting: {
                ...caster.spellcasting,
                spellSlots: { '1': { max: 2, current: 2 } },
            },
        },
        spell: spellOf(effects),
        targetIds: ['e'],
        allParticipants: [caster, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [3, 3],
        saveRolls: [{ participantId: 'e', roll }],
        grant: { spellId: 'sp', dc: 10, via: 'slotOrGrant' },
        rng: seq(0.5),
    });

    const after = r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'e')!;

    return {
        after,
        change: after.combatStats.currentHp - 100,
        record: r.battleAction.actionDetails.savingThrows![0],
        log: JSON.stringify(r.battleAction),
    };
}

function zone(die: number) {
    const caster = makeParticipant({ id: 'c' });

    const target = makeParticipant({
        id: 'e',
        side: ParticipantSide.ENEMY,
        hp: 100,
        maxHp: 100,
    });

    const r = fireTrigger(
        [caster, target],
        {
            casterId: 'c',
            spellId: 'z',
            spellName: 'Zone',
            dc: 10,
            side: 'all',
            hitKey: 'z',
        },
        {
            save: { ability: 'dexterity' },
            saveHalf: true,
            effects: [{ kind: 'dealDamage', amount: 10, damageType: 'fire' }],
        },
        'onTurnStart',
        'e',
        { round: 1, rng: () => (die - 1) / 20 + 0.01, rules: DEFAULT_RULES }
    );

    return {
        lost: 100 - hp(r.participants, 'e')!,
        log: JSON.stringify(r.messages),
    };
}

const burstField = () => [
    unit('g', {
        side: ParticipantSide.ALLY,
        at: { x: 5, y: 5 },
        abilities: [ABILITIES.fireBurst],
    }),
    unit('e1', { at: { x: 6, y: 5 } }),
];

describe('the table without a verdict hook', () => {
    it.each([
        ['none', true, 0],
        ['none', false, 1],
        ['half', true, 0.5],
        ['half', false, 1],
        ['full', true, 1],
        ['full', false, 1],
    ] as const)('%s, success %s', (onSuccess, success, factor) => {
        expect(saveVerdict(verdictInput(success, onSuccess))).toEqual({
            success,
            damageFactor: factor,
        });
    });

    it('an evasive target takes nothing or half', () => {
        expect(saveVerdict(verdictInput(true, 'half', true), 0)).toEqual({
            success: true,
            damageFactor: 0,
        });
        expect(saveVerdict(verdictInput(false, 'half', true), 0.5)).toEqual({
            success: false,
            damageFactor: 0.5,
        });
    });

    it('a spell keeps its numbers and writes no degree', () => {
        const failed = cast([fire], 1);

        const passed = cast([fire], 20);

        expect(failed.change).toBeLessThan(0);
        expect(passed.change).toBe(Math.ceil(failed.change / 2));
        expect(failed.record).not.toHaveProperty('degree');
        expect(failed.log).toContain('battleActions.spell.save');
    });

    it('a zone keeps its numbers', () => {
        expect(zone(1).lost).toBe(10);
        expect(zone(20).lost).toBe(5);
        expect(zone(1).log).toContain('battleLog.spellFx.zoneSave');
    });
});

describe('a system that judges by degrees', () => {
    it('factors 0, a half, 1 and 2 scale the damage of a spell', () => {
        useDegrees();

        const failed = cast([fire], 5).change;

        expect(cast([fire], 1).change).toBe(failed * 2);
        expect(cast([fire], 15).change).toBe(Math.ceil(failed / 2));
        expect(cast([fire], 20).change).toBe(0);
    });

    it('a factor of 2 doubles neither healing nor an applied condition', () => {
        const effects: Effect[] = [
            { kind: 'heal', amount: { spellRoll: 100 } },
            {
                kind: 'applyCondition',
                condition: 'poisoned',
                duration: { rounds: 3 },
            },
        ];

        useDegrees();

        const failed = cast(effects, 5);

        const worst = cast(effects, 1);

        expect(failed.change).toBeGreaterThan(0);
        expect(worst.change).toBe(failed.change);

        const poisonOf = (r: typeof failed) =>
            findEffectMarker(r.after, 'poisoned')?.effect.duration;

        expect(poisonOf(failed)).toBeDefined();
        expect(poisonOf(worst)).toBe(poisonOf(failed));
    });

    it('records the degree and takes the line of the system', () => {
        useDegrees();

        const r = cast([fire], 1);

        expect(r.record).toMatchObject({ degree: 0, result: 'fail' });
        expect(r.log).toContain('system save line');
        expect(r.log).not.toContain('battleActions.spell.save');
    });

    it('a condition can ask for a degree', () => {
        const effects: Effect[] = [
            {
                kind: 'when',
                if: { type: 'saveResult', result: 'fail', degree: 0 },
                then: [
                    {
                        kind: 'applyCondition',
                        condition: 'frightened',
                        duration: { rounds: 2 },
                    },
                ],
            },
        ];

        useDegrees();

        expect(
            findEffectMarker(cast(effects, 1).after, 'frightened')
        ).toBeDefined();
        expect(
            findEffectMarker(cast(effects, 5).after, 'frightened')
        ).toBeUndefined();
    });

    it('a save turned after the roll is judged again', () => {
        useDegrees();

        const failed = cast([fire], 5).change;

        useDegrees({ turning: true });

        const turned = cast([fire], 1);

        expect(turned.record).toMatchObject({ degree: 2, result: 'success' });
        expect(turned.change).toBe(Math.ceil(failed / 2));
    });

    it('a zone scales by the degree and takes the line of the system', () => {
        useDegrees();

        expect(zone(1).lost).toBe(20);
        expect(zone(5).lost).toBe(10);
        expect(zone(15).lost).toBe(5);
        expect(zone(20).lost).toBe(0);
        expect(zone(1).log).toContain('system save line');
        expect(zone(1).log).not.toContain('battleLog.spellFx.zoneSave');
    });

    it('a fire burst doubles on a critical failure', () => {
        useDegrees();

        const field = burstField();

        const { participants } = perform(field, 'fireBurst', {
            map: MAP,
            rng: () => 0,
        });

        expect(hp(participants, 'e1')).toBe(
            200 - 2 * percentOfAttack(field[0], 50)
        );
    });

    it('the event of an initial save carries the degree', () => {
        const roll = () =>
            rollInitialSaves(
                {
                    name: 'Gaze',
                    save: { ability: 'wisdom', dc: 10 },
                    effects: [],
                } as unknown as ResolvedAbility,
                'c',
                ['e'],
                [
                    makeParticipant({ id: 'c' }),
                    makeParticipant({ id: 'e', side: ParticipantSide.ENEMY }),
                ],
                { round: 1, rng: () => 0, rules: DEFAULT_RULES }
            ).events[0];

        expect(roll()).not.toHaveProperty('degree');

        useDegrees();

        expect(roll()).toMatchObject({ degree: 0, success: false });
    });
});

describe('saveResult with a degree', () => {
    const owner = makeParticipant({ id: 'a' });

    const holds = (degree: Degree) =>
        evaluateCondition(
            { type: 'saveResult', result: 'fail', degree: 0 },
            {
                owner,
                participants: [owner],
                event: null,
                save: { success: false, margin: -5, degree },
            }
        );

    it('narrows the result', () => {
        expect(holds(0)).toBe(true);
        expect(holds(1)).toBe(false);
    });

    it('takes degrees 0 to 3 only', () => {
        const parse = (degree: number) =>
            ConditionSchema.safeParse({
                type: 'saveResult',
                result: 'success',
                degree,
            }).success;

        expect(parse(3)).toBe(true);
        expect(parse(4)).toBe(false);
    });
});

describe('the d6pool fixture', () => {
    it.each([
        [1, 0, 2],
        [3, 1, 1],
        [4, 2, 0.5],
        [6, 3, 0],
    ])('a roll of %i against 4 is degree %i', (roll, degree, damageFactor) => {
        expect(
            D6POOL_SAVES.verdict!({
                ...verdictInput(roll >= 4, 'half'),
                result: { ...verdictInput(true, 'half').result, roll, total: roll },
                dc: 4,
            })
        ).toMatchObject({ degree, damageFactor });
    });
});
