import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { d6Degree } from '@/lib/__tests__/fixtures/d6pool/extended';
import { rollEntry } from '@/lib/server/battles/mutations/check-roll/roll-entry';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type { AnyEffect, CheckEffect } from '@/lib/utils/abilities/schema';
import { CheckSchema } from '@/lib/utils/abilities/schema/effects/effects';
import type { Degree } from '@/lib/utils/battle/common/degree';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import { previewOdds } from '@/lib/utils/rules/mechanics/mechanic-preview';
import { compositionProblems } from '@/lib/utils/rules/share/check';
import { readEntry } from '@/lib/utils/rules/share/pack';
import { renameScale } from '@/lib/utils/rules/share/rename-scale';
import type { ResolvedRuleSystem } from '@/lib/utils/rules/systems';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { PendingCheck } from '@/types/battle/checks';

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

type Degrees = NonNullable<ResolvedRuleSystem['combat']['degree']>;

function useDegrees(degree: Degrees = d6Degree) {
    base.system = undefined;

    const d20 = ruleSystemOf(DEFAULT_RULES);

    base.system = { ...d20, combat: { ...d20.combat, degree } };
}

const heal = (amount: number) => ({ kind: 'heal' as const, amount });

/** Each branch heals its own amount */
const CHECK = {
    kind: 'check',
    dice: '1d20',
    atLeast: 10,
    criticalSuccess: [heal(4)],
    success: [heal(3)],
    failure: [heal(2)],
    criticalFailure: [heal(1)],
} as unknown as CheckEffect;

const abilityOf = (effect: CheckEffect, rolls: 'auto' | 'player' = 'auto') =>
    resolved({
        trigger: { event: 'turnStart' },
        rolls,
        effects: [effect as unknown as AnyEffect],
    });

/** Hit points healed when the d20 shows `face` */
function healed(face: number, effect = CHECK) {
    const p = makeParticipant({
        id: 'a',
        hp: 1,
        abilities: [abilityOf(effect)],
    });

    const run = runAbilities(
        [p],
        { type: 'turnStart', actorId: 'a' },
        { round: 1, rng: () => (face - 1) / 20 + 0.01, rules: DEFAULT_RULES }
    );

    return {
        hp: run.participants[0]!.combatStats.currentHp - 1,
        log: JSON.stringify(run.messages),
    };
}

describe('the four branches of a check', () => {
    it('runs the branch of the degree', () => {
        useDegrees(({ total }) => (total - 1) as Degree);

        const four = { ...CHECK, atLeast: 3 };

        expect([1, 2, 3, 4].map((face) => healed(face, four).hp)).toEqual([
            1, 2, 3, 4,
        ]);
    });

    it('an empty critical branch runs the plain one of its side', () => {
        const plain = {
            ...CHECK,
            criticalSuccess: [],
            criticalFailure: undefined,
        };

        useDegrees(() => 3);
        expect(healed(20, plain).hp).toBe(3);

        useDegrees(() => 0);
        expect(healed(1, plain).hp).toBe(2);
    });

    it('takes pass or fail from the degree, not from the total', () => {
        useDegrees(() => 2);

        expect(healed(1).hp).toBe(3);
    });

    it('never runs a critical branch without degrees', () => {
        expect(healed(20).hp).toBe(3);
        expect(healed(1).hp).toBe(2);
    });

    it('counts a critical failure alone only with degrees', () => {
        const critical = {
            ...CHECK,
            scale: 'nerve',
            failure: undefined,
        };

        const settled = () =>
            runAbilities(
                [makeParticipant({ id: 'a', abilities: [abilityOf(critical)] })],
                { type: 'turnStart', actorId: 'a' },
                { round: 1, rng: () => 0, rules: DEFAULT_RULES }
            ).participants[0]!.battleData.settledChecks;

        expect(settled()).toEqual([{ scale: 'nerve', result: 'success' }]);

        useDegrees(() => 0);

        expect(settled()).toEqual([{ scale: 'nerve', result: 'fail' }]);
    });

    it('names the degree in the log only where there is one', () => {
        expect(healed(20).log).not.toContain('degree');

        useDegrees(() => 3);

        expect(healed(20).log).toContain('"degree":3');
    });

    it.each([
        ['1d20', [7], 7],
        ['1d6', [6], null],
        ['2d6', [6, 6], null],
    ])('%s gives natural %s as %s', (dice, rolls, natural) => {
        const degree = vi.fn<Degrees>(() => 2);

        useDegrees(degree);

        runAbilities(
            [
                makeParticipant({
                    id: 'a',
                    abilities: [abilityOf({ ...CHECK, dice }, 'player')],
                }),
            ],
            { type: 'turnStart', actorId: 'a' },
            {
                round: 1,
                rng: () => 0,
                rules: DEFAULT_RULES,
                rollCheck: () => rolls,
            }
        );

        expect(degree).toHaveBeenCalledWith(
            expect.objectContaining({ natural })
        );
    });
});

const mechanicOf = (effect: object): CustomMechanic => ({
    id: 'm',
    name: 'Nerve',
    enabled: true,
    appliesTo: 'all',
    ability: {
        id: 'm',
        name: 'Nerve',
        trigger: { event: 'turnStart' },
        effects: [effect] as CustomMechanic['ability']['effects'],
    },
});

describe('the odds of a check', () => {
    it('shares sum to one and have criticals only with degrees', () => {
        const plain = previewOdds(mechanicOf(CHECK), DEFAULT_RULES).check!;

        expect(plain.criticalSuccess + plain.criticalFailure).toBe(0);
        expect(plain.success + plain.failure).toBeCloseTo(1);

        useDegrees();

        const odds = previewOdds(mechanicOf(CHECK), DEFAULT_RULES).check!;

        expect(odds.criticalSuccess).toBeGreaterThan(0);
        expect(odds.criticalFailure).toBeGreaterThan(0);
        expect(
            Object.values(odds).reduce((sum, share) => sum + share, 0)
        ).toBeCloseTo(1);
    });

    it('a mechanic without a check has none', () => {
        expect(
            previewOdds(mechanicOf(heal(1)), DEFAULT_RULES, 5)
        ).not.toHaveProperty('check');
    });
});

describe('critical branches everywhere a check is walked', () => {
    const scaled = {
        kind: 'check',
        dice: '1d20',
        atLeast: 10,
        success: [],
        criticalSuccess: [
            { kind: 'changeScale', scale: 'nerve', op: 'add', amount: 1 },
        ],
        criticalFailure: [{ kind: 'extraTurn' }],
    };

    it('a check with critical branches only is a valid one', () => {
        expect(CheckSchema.safeParse(scaled).success).toBe(true);
    });

    it('a check without them is read as it was written', () => {
        const old = {
            kind: 'check',
            dice: '1d20',
            atLeast: 10,
            success: [heal(1)],
        };

        expect(CheckSchema.parse(old)).toEqual(old);
    });

    it('survives export and import', () => {
        const read = readEntry(
            'mechanic',
            JSON.parse(JSON.stringify(mechanicOf(scaled)))
        );

        expect(read).toMatchObject({ ok: true, unknown: [] });
        expect(read.ok && read.value).toMatchObject({
            ability: {
                effects: [
                    {
                        criticalSuccess: scaled.criticalSuccess,
                        criticalFailure: scaled.criticalFailure,
                    },
                ],
            },
        });
    });

    it('renaming a scale reaches into them', () => {
        expect(
            renameScale(mechanicOf(scaled), 'nerve', 'grit').ability.effects[0]
        ).toMatchObject({ criticalSuccess: [{ scale: 'grit' }] });
    });

    it('an import warns where they will not run', () => {
        const warnings = () =>
            compositionProblems(mechanicOf(scaled), DEFAULT_RULES).warnings;

        expect(warnings()).toContainEqual({ code: 'critBranches' });

        useDegrees();

        expect(warnings()).not.toContainEqual({ code: 'critBranches' });
    });

    it('a roll that could give an extra turn there is recorded', () => {
        const check: PendingCheck = {
            id: 'k',
            ownerId: 'a',
            abilityKey: 'mechanic',
            effectIndex: 0,
            event: { type: 'turnStart', actorId: 'a' },
            round: 1,
            depth: 0,
            dice: '1d20',
            bonus: 0,
            atLeast: 10,
        };

        const ability = abilityOf(scaled as unknown as CheckEffect);

        const roller = makeParticipant({ id: 'a', abilities: [ability] });

        roller.battleData.pendingChecks = [
            { ...check, abilityKey: ability.key },
        ];

        const result = rollEntry(
            { ...check, abilityKey: ability.key },
            { participantId: 'a', checkId: 'k', dice: [15] },
            [roller],
            { round: 1, rng: () => 0, rules: DEFAULT_RULES } as unknown as Parameters<
                typeof rollEntry
            >[3]
        );

        expect(
            result.participants[0]!.battleData.lastCheck
        ).toMatchObject({ die: 15, outcome: 'none' });
    });
});
