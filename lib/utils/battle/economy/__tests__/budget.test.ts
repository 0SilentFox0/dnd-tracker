import { describe, expect, it, vi } from 'vitest';

import { D6POOL_RESOLVED } from '@/lib/__tests__/fixtures/d6pool/definition';
import { EffectMarker } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { spendFromPool } from '@/lib/utils/battle/attack/attacks-left';
import {
    budgetsLeft,
    economyOf,
    turnUntouched,
} from '@/lib/utils/battle/economy/access';
import { coreEconomy } from '@/lib/utils/battle/economy/core';
import { priceOf } from '@/lib/utils/battle/economy/price';
import type { ActionCost } from '@/lib/utils/battle/economy/types';
import { canStartAttack } from '@/lib/utils/battle/interaction/can-start-attack';
import {
    grantRestricted,
    restrictedActionBlock,
} from '@/lib/utils/battle/participant/restricted-actions';
import { abilityBlock } from '@/lib/utils/battle/participant/ability-block';
import { buildPhantom } from '@/lib/utils/battle/summon/phantom-summon';
import { ACTION_BUDGETS_DEFAULTS } from '@/lib/utils/rules/action-budgets/defaults';
import type { ActionBudgetsRules } from '@/lib/utils/rules/action-budgets/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

const base = vi.hoisted(() => ({
    actionRules: undefined as object | undefined,
}));

vi.mock('@/lib/utils/rules/systems/lookup', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ruleSystemOf: () => ({
        ...D6POOL_RESOLVED,
        combat: {
            ...D6POOL_RESOLVED.combat,
            actionUses: [],
            actionRules: base.actionRules,
        },
    }),
}));

const budget = (id: string, perTurn: number) => ({
    ...ACTION_BUDGETS_DEFAULTS.budgets[0],
    id,
    perTurn,
});

const three: ActionBudgetsRules = {
    ...ACTION_BUDGETS_DEFAULTS,
    mode: 'own',
    budgets: [budget('main', 3), budget('minor', 1)],
    costs: {
        spell: { budget: 'main', amount: 2 },
        ability: { budget: 'main', amount: 3 },
        move: { budget: 'main', amount: 1 },
    },
    limits: [{ use: 'spell', perTurn: 1 }],
};

const rulesOf = (section: ActionBudgetsRules) =>
    ({ system: { key: 'd6pool' }, actionBudgets: section }) as Ruleset;

const rules = rulesOf(three);

const economy = () => economyOf(rules);

const ATTACK: ActionCost = { kind: 'main', use: 'attack' };

const SPELL: ActionCost = { kind: 'main', use: 'spell' };

const ABILITY: ActionCost = { kind: 'main', use: 'ability' };

const MOVE: ActionCost = { kind: 'main', use: 'move' };

const fresh = () => makeParticipant({ id: 'a' });

const after = (...costs: ActionCost[]) =>
    costs.reduce((p, cost) => economy().spend(p, cost, rules), fresh());

const main = (p: BattleParticipant) => budgetsLeft(p, rules)[0].left;

const blocked = (p: BattleParticipant, cost: ActionCost) =>
    economy().blocker(p, cost, rules);

const marked = (p: BattleParticipant, type: string): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        activeEffects: [
            makeEffect(type, { effects: [{ type, value: 1 }] as never }),
        ],
    },
});

describe('a turn of three actions', () => {
    it('is the system turn without an own section', () => {
        expect(economyOf(rulesOf(ACTION_BUDGETS_DEFAULTS))).toBe(coreEconomy);
        expect(economy()).toBe(economy());
    });

    it('pays each price and refuses what does not fit', () => {
        const attacked = after(ATTACK);

        expect(main(attacked)).toBe(2);
        expect(attacked.actionFlags.hasUsedAction).toBe(false);
        expect(blocked(attacked, SPELL)).toBeNull();
        expect(blocked(attacked, ABILITY)).toEqual({
            code: 'short',
            need: 3,
            left: 2,
        });

        const done = after(ATTACK, SPELL);

        expect(done.actionFlags.hasUsedAction).toBe(true);
        expect(blocked(done, ATTACK)).toEqual({ code: 'spent' });
        expect(done.battleData.actionBudget).toEqual({
            spent: { main: 3 },
            uses: { attack: 1, spell: 1 },
        });
    });

    it('checks the limit before the price', () => {
        expect(blocked(after(SPELL), SPELL)).toEqual({ code: 'limit' });
    });

    it('never makes a price free for want of a budget', () => {
        const noMinor = rulesOf({ ...three, budgets: [budget('main', 3)] });

        const own = economyOf(noMinor);

        expect(own.blocker(fresh(), { kind: 'minor' }, noMinor)).toEqual({
            code: 'spent',
        });
        expect(
            own.spend(fresh(), ATTACK, noMinor).actionFlags.hasUsedBonusAction
        ).toBe(true);
    });

    it('prices a recorded bonus action as the section says', () => {
        const replace = {
            ...three,
            recorded: 'replace' as const,
            costs: { spell: { budget: 'main', amount: 2 } },
        };

        const bonus: ActionCost = { kind: 'minor', use: 'spell' };

        expect(priceOf(bonus, three)).toEqual({ budget: 'minor', amount: 1 });
        expect(priceOf(bonus, replace)).toEqual({ budget: 'main', amount: 2 });
        expect(priceOf({ ...bonus, amount: 9 }, replace)).toEqual({
            budget: 'minor',
            amount: 1,
        });
        expect(priceOf({ kind: 'main', use: 'item' }, three).amount).toBe(3);
    });

    it('grants, restores up to the stock and drops the extra at the end', () => {
        const granted = economy().grant(after(ABILITY), 2);

        expect(main(granted)).toBe(2);

        const restored = economy().restore(granted, ['main']);

        expect(main(restored)).toBe(3);
        expect(main(economy().restore(restored, ['main']))).toBe(3);

        const more = economy().grant(fresh(), 2);

        expect(main(more)).toBe(5);
        expect(main(economy().expire(more))).toBe(3);

        const same = after(ATTACK);

        expect(economy().expire(same)).toBe(same);
    });

    it('starts a turn anew with the pool and the lost kinds', () => {
        const reset = (lost: ('main' | 'minor')[], extra: number) =>
            economy().reset(after(SPELL), { rules, lost, extra });

        expect(main(reset([], 0))).toBe(3);
        expect('actionBudget' in reset([], 0).battleData).toBe(false);
        expect(main(reset([], 1))).toBe(4);
        expect(reset(['main'], 1).actionFlags.hasUsedAction).toBe(true);
        expect(main(reset(['main'], 1))).toBe(0);
    });

    it('takes the whole budget, or only the price of the act', () => {
        const panic = economy().lose(fresh(), ['main', 'minor'], { all: true });

        expect(budgetsLeft(panic, rules).map((b) => b.left)).toEqual([0, 0]);

        const paid = after(ATTACK);

        expect(economy().lose(paid, ['main'], { price: 'paid' })).toBe(paid);

        const landed = economy().lose(paid, ['main'], { price: 'ability' });

        expect(main(landed)).toBe(0);
        expect(landed.battleData.actionBudget?.uses).toEqual({ attack: 1 });
    });

    it('closes the other budgets and the extra units when slowed', () => {
        const slow = economy().grant(
            marked(fresh(), EffectMarker.ACTION_OR_BONUS),
            2
        );

        const spent = economy().spend(slow, ATTACK, rules);

        expect(budgetsLeft(spent, rules).map((b) => b.left)).toEqual([3, 0]);
    });

    it('tells an untouched turn and one that has only moved', () => {
        expect(turnUntouched(fresh(), rules)).toBe(true);
        expect(turnUntouched(after(ATTACK), rules)).toBe(false);
        expect(economy().acted(after(MOVE))).toBe(false);
        expect(economy().acted(after(MOVE, ATTACK))).toBe(true);
    });

    it('keeps restricted units apart from a price above one', () => {
        const hasted = grantRestricted(
            economy().grant(after(ATTACK), 1),
            1,
            ['attack1']
        );

        expect(restrictedActionBlock(hasted, 'ability', rules)).not.toBeNull();
        expect(restrictedActionBlock(hasted, 'attack1', rules)).toBeNull();
    });

    it('asks whether an attack can be paid', () => {
        const dear = rulesOf({
            ...three,
            costs: { attack: { budget: 'main', amount: 2 } },
        });

        const armed = (p: BattleParticipant): BattleParticipant => ({
            ...p,
            battleData: { ...p.battleData, attacks: [{ id: 'x' } as never] },
        });

        const spent = economyOf(dear).spend(armed(fresh()), ATTACK, dear);

        expect(canStartAttack(armed(fresh()), dear)).toBe(true);
        expect(canStartAttack(spent, dear)).toBe(false);
    });

    it('gives further strikes to the first bought attack only when told so', () => {
        const once = rulesOf({ ...three, extraAttacks: 'once' });

        const own = economyOf(once);

        expect(own.extraStrikes(fresh(), 2)).toBe(2);
        expect(own.extraStrikes(own.spend(fresh(), ATTACK, once), 2)).toBe(0);
        expect(economy().extraStrikes(after(ATTACK), 2)).toBe(2);
        expect(
            spendFromPool(after(ATTACK), [fresh()], once).battleData.attacksLeft
        ).toBeUndefined();
    });

    it('gives a phantom a whole turn', () => {
        const source = after(SPELL);

        const phantom = buildPhantom({
            source,
            owner: source,
            order: [source],
            castId: 'c',
        });

        expect('actionBudget' in phantom.battleData).toBe(false);
        expect(main(phantom)).toBe(3);
    });
});

describe('a base with its own actions', () => {
    it('answers as the same campaign section does', () => {
        const play = (bound: Ruleset) => {
            const own = economyOf(bound);

            const p = own.spend(fresh(), ATTACK, bound);

            return [
                p,
                own.blocker(p, ABILITY, bound),
                own.blocker(own.spend(p, SPELL, bound), SPELL, bound),
            ];
        };

        const wanted = play(rules);

        base.actionRules = {
            budgets: three.budgets,
            costs: three.costs,
            limits: three.limits,
        };

        try {
            expect(play({ system: { key: 'd6pool' } } as Ruleset)).toEqual(
                wanted
            );
        } finally {
            base.actionRules = undefined;
        }
    });
});

describe('limits and restrictions by the price of the act', () => {
    const cost = (use: 'item' | 'ability'): ActionCost => ({
        kind: 'main',
        use,
    });

    it('holds a limit on abilities for items too', () => {
        const limited = rulesOf({
            ...three,
            limits: [{ use: 'ability', perTurn: 1 }],
        });

        const economy = economyOf(limited);

        const after = economy.spend(
            makeParticipant('p', 'ally'),
            cost('item'),
            limited
        );

        for (const use of ['item', 'ability'] as const)
            expect(economy.blocker(after, cost(use), limited)).toEqual({
                code: 'limit',
            });
    });

    it('restricts a written bonus ability that takes a main action', () => {
        const replaced = rulesOf({
            ...three,
            costs: { ability: { budget: 'main', amount: 1 } },
            limits: [],
            recorded: 'replace',
        });

        const p = grantRestricted(makeParticipant('p', 'ally'), 3, ['attack1']);

        const bonus = {
            key: 'b',
            trigger: { event: 'bonusAction' },
            source: { type: 'class' },
            effects: [],
        } as never;

        expect(abilityBlock(p, bonus, 1, replaced)?.code).toBe(
            'action_rejected'
        );
    });
});
