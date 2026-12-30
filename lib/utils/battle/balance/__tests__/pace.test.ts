import { describe, expect, it } from 'vitest';

import { D20_MODEL } from './d20-model';

import '@/lib/test/install-systems';
import {
    buildPartyPower,
    computeFairScaling,
    type PartyMember,
    pickEnemyRoster,
    type UnitStats,
} from '@/lib/utils/battle/balance';
import { unitSpellDpr } from '@/lib/utils/battle/balance/hit-chance';
import { attacksPerTurn, paceOf } from '@/lib/utils/battle/balance/pace';
import { setupFairScaling } from '@/lib/utils/battle/balance/setup';
import { getUnitStats } from '@/lib/utils/battle/balance/unit-stats';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    ACTION_BUDGETS_DEFAULTS,
    budgetRow,
} from '@/lib/utils/rules/action-budgets/defaults';
import type { ActionBudgetsRules } from '@/lib/utils/rules/action-budgets/schema';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import { MECHANIC_TEMPLATES } from '@/lib/utils/rules/mechanics/mechanic-templates';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

const budgets = (
    perTurn: number,
    over: Partial<ActionBudgetsRules> = {}
): ActionBudgetsRules => ({
    ...ACTION_BUDGETS_DEFAULTS,
    mode: 'own',
    budgets: [budgetRow('main', 0, perTurn)],
    ...over,
});

const rulesWith = (
    actionBudgets?: ActionBudgetsRules,
    list: CustomMechanic[] = []
): Ruleset => ({
    ...DEFAULT_RULES,
    ...(actionBudgets && { actionBudgets }),
    customMechanics: { list },
});

const extraTurnHalf = (
    over: Partial<CustomMechanic> = {}
): CustomMechanic => ({
    id: 'haste',
    name: 'Haste',
    enabled: true,
    appliesTo: 'all',
    ability: {
        id: 'haste',
        name: 'Haste',
        trigger: { event: 'turnStart' },
        effects: [
            {
                kind: 'check',
                dice: '1d20',
                atLeast: 11,
                success: [{ kind: 'extraTurn' }],
                failure: [],
            },
        ] as never,
    },
    ...over,
});

const unit = (
    unitId: string,
    level: number,
    hp: number,
    dpr: number
): UnitStats => ({
    unitId,
    name: unitId,
    level,
    hp,
    dpr,
    kpi: dpr / hp,
    raceId: null,
});

const LIBRARY = [
    unit('rat', 1, 8, 6),
    unit('wolf', 2, 28, 15),
    unit('orc', 3, 50, 22),
    unit('ogre', 4, 110, 45),
];

const hero: PartyMember = { dpr: 20, hp: 40 };

const heroes = [{ stats: hero, quantity: 4, hero: true }];

const roster = [
    { unitId: 'wolf', quantity: 3 },
    { unitId: 'orc', quantity: 2 },
];

describe('attacksPerTurn', () => {
    const row = (amount: number) => ({
        costs: { attack: { budget: 'main', amount } },
    });

    it.each([
        ['three actions, attack 1', budgets(3), 3],
        ['price 2', budgets(3, row(2)), 1],
        ['price above the stock', budgets(3, row(5)), 1],
        ['limit 2', budgets(3, { limits: [{ use: 'attack', perTurn: 2 }] }), 2],
        ['nothing to spend', budgets(0), 0],
        ['system mode', budgets(3, { mode: 'system' }), 1],
        ['no section', undefined, 1],
    ])('%s', (_name, section, attacks) => {
        expect(attacksPerTurn(rulesWith(section))).toBe(attacks);
    });

    it('a turn without attacks still counts as one', () => {
        expect(paceOf(rulesWith(budgets(0)))).toEqual({ heroes: 1, units: 1 });
    });
});

describe('paceOf', () => {
    it('an extra turn on half the turns adds half', () => {
        const pace = paceOf(rulesWith(undefined, [extraTurnHalf()]));

        expect(pace.heroes).toBeCloseTo(1.5, 1);
        expect(pace.units).toBe(pace.heroes);
    });

    it('a mechanic of the heroes changes one side', () => {
        const pace = paceOf(
            rulesWith(budgets(2), [extraTurnHalf({ appliesTo: 'heroes' })])
        );

        expect(pace.heroes).toBeCloseTo(3, 0);
        expect(pace.units).toBe(2);
    });

    it('a strike back is one more attack', () => {
        const counter = MECHANIC_TEMPLATES.find((t) => t.id === 'counterBlow')!;

        expect(
            paceOf(
                rulesWith(undefined, [counter.build('c', DEFAULT_RULES)])
            ).heroes
        ).toBe(2);
    });

    it('ready and disabled mechanics are not counted', () => {
        const rules = rulesWith(undefined, [
            extraTurnHalf({ ready: 'courage' }),
            extraTurnHalf({ id: 'off', enabled: false }),
        ]);

        expect(paceOf(rules)).toEqual({ heroes: 1, units: 1 });
    });
});

describe('fair scaling with a pace', () => {
    const scale = (pace?: { heroes: number; units: number }) =>
        computeFairScaling(
            buildPartyPower(heroes, D20_MODEL, pace),
            roster,
            LIBRARY
        );

    it('three actions: enemy HP times 3, hits by a third, same verdict', () => {
        const plain = scale();

        const fast = scale(paceOf(rulesWith(budgets(3))));

        expect(fast.verdict).toBe(plain.verdict);
        expect(fast.hint).toEqual(plain.hint);

        for (const id of ['wolf', 'orc']) {
            expect(fast.units[id].hpMult).toBeCloseTo(
                plain.units[id].hpMult * 3
            );
            expect(fast.units[id].dmgMult).toBeCloseTo(
                plain.units[id].dmgMult / 3
            );
        }

        expect(fast.target).toEqual({
            hp: plain.target.hp * 3,
            dpr: plain.target.dpr,
        });
        expect(fast.base.dpr).toBeCloseTo(plain.base.dpr * 3);
        expect(fast.reached.hp).toBeCloseTo(plain.reached.hp * 3);
        expect(fast.reached.dpr).toBeCloseTo(plain.reached.dpr);
    });

    it('pace 1 gives the very same numbers', () => {
        expect(scale({ heroes: 1, units: 1 })).toEqual(scale());
    });

    it('an enemy hero takes the same share of the target', () => {
        const npc = { hp: 40, dpr: 10 };

        const plain = computeFairScaling(
            buildPartyPower(heroes, D20_MODEL),
            roster,
            LIBRARY,
            LIBRARY,
            npc
        );

        const fast = computeFairScaling(
            buildPartyPower(heroes, D20_MODEL, { heroes: 3, units: 3 }),
            roster,
            LIBRARY,
            LIBRARY,
            { hp: npc.hp * 3, dpr: npc.dpr / 3 }
        );

        expect(fast.units.orc.dmgMult).toBeCloseTo(plain.units.orc.dmgMult / 3);
        expect(fast.units.orc.hpMult).toBeCloseTo(plain.units.orc.hpMult * 3);
        expect(fast.fixed).toEqual({ hp: 120, dpr: 10 });
    });

    it('an allied creature counts at its own pace among the heroes', () => {
        const party = buildPartyPower(
            [...heroes, { stats: { dpr: 12, hp: 30 }, hero: false }],
            D20_MODEL,
            { heroes: 3, units: 1.5 }
        );

        expect(party.dpr).toBe(86);
    });

    it('the picked roster reports the multipliers of the battle', () => {
        const plain = pickEnemyRoster(
            buildPartyPower(heroes, D20_MODEL),
            LIBRARY
        )!;

        const fast = pickEnemyRoster(
            buildPartyPower(heroes, D20_MODEL, { heroes: 3, units: 3 }),
            LIBRARY
        )!;

        expect(fast.roster).toEqual(plain.roster);
        expect(fast.hpScale).toBeCloseTo(plain.hpScale * 3);
        expect(fast.dmgScale).toBeCloseTo(plain.dmgScale / 3);
    });

    it('the setup screen reads the pace from the loaded stats', () => {
        const { party } = setupFairScaling(
            [{ id: 'h', type: 'character', side: 'ally' }],
            {
                characterStats: { h: hero },
                unitStats: {},
                pace: { heroes: 2, units: 2 },
            },
            null,
            D20_MODEL
        );

        expect(party.pace).toEqual({ heroes: 2, units: 2 });
    });
});

describe('unit numbers under a pace', () => {
    const spell = { dpr: 40, damageType: 'fire', weaponDpr: 5 };

    const party = buildPartyPower(heroes, D20_MODEL);

    it('casts stay at three, the weapon fills the other actions', () => {
        expect(
            unitSpellDpr(spell, { ...party, pace: { units: 3 } })
        ).toBeCloseTo((3 * 40 + 7.5 * 5) / 10.5);
    });

    it('multiattack comes once a turn under `once`', () => {
        const stats = getUnitStats({
            id: 'u',
            name: 'u',
            maxHp: 50,
            level: 3,
            statblock: true,
            multiattack: 3,
            attacks: [{ damageDice: '1d8' }],
        });

        expect(stats.strikes).toBe(3);

        const pace = paceOf(rulesWith(budgets(2, { extraAttacks: 'once' })));

        expect(pace).toEqual({ heroes: 2, units: 2, once: 2 });

        const scaling = computeFairScaling(
            buildPartyPower(heroes, D20_MODEL, pace),
            [{ unitId: 'u', quantity: 2 }],
            [stats]
        );

        // four strikes a turn: three of the multiattack and a single one
        expect(scaling.base.dpr).toBeCloseTo((stats.dpr / 3) * 4 * 2);
    });
});

describe('pace against a base with actions of its own', () => {
    const withBase = (run: () => void) => {
        const { combat } = ruleSystemOf(DEFAULT_RULES);

        const before = combat.actionRules;

        combat.actionRules = {
            budgets: [budgetRow('main', 0, 2)],
            costs: {},
            limits: [],
        };

        try {
            run();
        } finally {
            combat.actionRules = before;
        }
    };

    it.each([
        [2, 1],
        [4, 2],
        [3, 1.5],
    ])('%i own actions count as %f', (n, pace) =>
        withBase(() =>
            expect(paceOf(rulesWith(budgets(n))).heroes).toBe(pace)
        )
    );

    it('once takes the same ratio', () =>
        withBase(() =>
            expect(
                paceOf(rulesWith(budgets(4, { extraAttacks: 'once' })))
            ).toEqual({ heroes: 2, units: 2, once: 2 })
        ));
});
