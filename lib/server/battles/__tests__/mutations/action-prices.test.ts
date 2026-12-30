import type { Spell } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { context, goblin, participant } from './fixtures';

import '@/lib/server/systems/registry';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { AttackType } from '@/lib/constants/battle';
import { attackBodySchema } from '@/lib/schemas/battle/battles';
import { serverAttackMutation } from '@/lib/server/battles/mutations/attack/attack-default';
import { serverSpellMutation } from '@/lib/server/battles/mutations/spell/spell-default';
import { budgetsLeft } from '@/lib/utils/battle/economy/access';
import { costOfAbility, costOfSpell } from '@/lib/utils/battle/economy/costs';
import { priceOf } from '@/lib/utils/battle/economy/price';
import {
    type ActionRules,
    actionRulesOf,
} from '@/lib/utils/battle/economy/rules';
import { spendCastEconomy } from '@/lib/utils/battle/spell/cast/steps/finish';
import { MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ACTION_BUDGETS_DEFAULTS } from '@/lib/utils/rules/action-budgets/defaults';
import type { ActionBudgetsRules } from '@/lib/utils/rules/action-budgets/schema';
import { DEFAULT_PRICES } from '@/lib/utils/rules/magic-layers/defaults';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

const budget = (id: string, perTurn: number) => ({
    ...ACTION_BUDGETS_DEFAULTS.budgets[0],
    id,
    perTurn,
});

/** Three actions, magic is the bonus action */
const own = (over: Partial<ActionBudgetsRules> = {}): ActionBudgetsRules => ({
    ...ACTION_BUDGETS_DEFAULTS,
    mode: 'own',
    budgets: [budget('main', 3), budget('minor', 1)],
    costs: { spell: { budget: 'minor', amount: 1 } },
    ...over,
});

const rulesOf = (section = own(), over: Partial<Ruleset> = {}): Ruleset => ({
    ...DEFAULT_RULES,
    actionBudgets: section,
    ...over,
});

const spell = (over: Record<string, unknown> = {}) =>
    ({
        id: 's1',
        campaignId: 'c1',
        name: 'Bolt',
        level: 1,
        groupId: null,
        icon: null,
        dice: 1,
        dieSides: 6,
        cost: 'action',
        targeting: { kind: 'enemy' },
        resolution: { kind: 'auto' },
        spellEffects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'fire',
            },
        ],
        raceModifiers: [],
        ...over,
    }) as unknown as Spell;

const base = participant('hero', { controlledBy: 'user-1' });

const hero: BattleParticipant = {
    ...base,
    battleData: {
        ...base.battleData,
        attacks: [
            {
                id: 'sword',
                name: 'Sword',
                type: AttackType.MELEE,
                attackBonus: 5,
                damageDice: '1d8',
                damageType: 'slashing',
            },
        ],
    },
    spellcasting: {
        spellSlots: { '1': { max: 4, current: 4 } },
        knownSpells: ['s1'],
    },
};

const target: BattleParticipant = {
    ...goblin,
    combatStats: { ...goblin.combatStats, currentHp: 500, maxHp: 500 },
};

const at = (rules: Ruleset, participants: BattleParticipant[], round = 1) => {
    const ctx = context({ participants, rng: () => 0.5 });

    ctx.scene.round = round;
    ctx.meta.rules = rules;

    return ctx;
};

const heroOf = (ps: BattleParticipant[]) =>
    ps.find((p) => p.basicInfo.id === 'hero') as BattleParticipant;

const attackMutation = serverAttackMutation({
    loadSpells: async () => [],
    loadPool: async () => ({ units: [], races: [] }),
});

const attack = async (rules: Ruleset, ps: BattleParticipant[]) =>
    (
        await attackMutation(
            at(rules, ps),
            attackBodySchema.parse({
                attackerId: 'hero',
                targetId: 'gob',
                attackId: 'sword',
                d20Roll: 15,
                damageRolls: [4],
            })
        )
    ).participants;

const cast = async (
    rules: Ruleset,
    ps: BattleParticipant[],
    {
        row = spell(),
        body = {},
        round = 1,
        replay,
        isDM = false,
    }: {
        row?: Spell;
        body?: Record<string, unknown>;
        round?: number;
        replay?: { counteredBy: string };
        isDM?: boolean;
    } = {}
) => {
    const out = await serverSpellMutation({
        loadSpell: async () => row,
        loadPool: async () => ({ units: [], races: [] }),
    })(
        { ...at(rules, ps, round), isDM },
        {
            casterId: 'hero',
            spellId: 's1',
            targetIds: ['gob'],
            diceRolls: [4],
            ...body,
        } as never,
        undefined,
        replay
    );

    return out.participants;
};

const spentOf = (ps: BattleParticipant[]) =>
    heroOf(ps).battleData.actionBudget?.spent ?? {};

describe('a turn of three actions with magic as the bonus action', () => {
    const rules = rulesOf();

    it('takes three attacks and one spell, and refuses the next of each', async () => {
        let ps: BattleParticipant[] = [hero, target];

        ps = await attack(rules, ps);
        ps = await cast(rules, ps);
        ps = await attack(rules, ps);
        ps = await attack(rules, ps);

        expect(spentOf(ps)).toEqual({ main: 3, minor: 1 });

        const before = structuredClone(ps);

        await expect(attack(rules, ps)).rejects.toMatchObject({
            message: API_ERRORS.ACTION_USED,
        });
        await expect(cast(rules, ps)).rejects.toMatchObject({
            message: API_ERRORS.ACTION_USED,
        });
        expect(ps).toEqual(before);
    });

    it('says how much is missing', async () => {
        const dear = rulesOf(
            own({ costs: { spell: { budget: 'main', amount: 2 } } })
        );

        const ps = await attack(dear, await attack(dear, [hero, target]));

        await expect(cast(dear, ps)).rejects.toMatchObject({
            code: 'action_used',
            message: API_ERRORS.NOT_ENOUGH_ACTIONS,
            params: { need: 2, left: 1 },
        });
    });

    it('keeps the attack-only action off a written bonus spell that takes a main one', async () => {
        const replaced = rulesOf(
            own({
                costs: { spell: { budget: 'main', amount: 1 } },
                recorded: 'replace',
            })
        );

        const restricted: BattleParticipant = {
            ...hero,
            battleData: {
                ...hero.battleData,
                actionBudget: { spent: { main: 2 } },
                restrictedActions: { only: ['attack1'], left: 1 },
            },
        };

        await expect(
            cast(replaced, [restricted, target], {
                row: spell({ cost: 'bonusAction' }),
            })
        ).rejects.toMatchObject({ code: 'action_rejected' });
    });

    it('names the act whose limit is reached', async () => {
        const limited = rulesOf(
            own({ costs: {}, limits: [{ use: 'spell', perTurn: 1 }] })
        );

        const ps = await cast(limited, [hero, target]);

        await expect(cast(limited, ps)).rejects.toMatchObject({
            message: API_ERRORS.ACTION_LIMIT,
            params: { use: { message: 'battle.uses.spell' } },
        });
    });
});

describe('the price of an act', () => {
    const priceIn = (cost: ReturnType<typeof costOfSpell>, section = own()) =>
        priceOf(cost, actionRulesOf(rulesOf(section)) as ActionRules);

    const ability = (event: string, type: string, actionAmount?: number) =>
        costOfAbility({
            trigger: { event },
            source: { type },
            actionAmount,
        } as never);

    it('is the explicit one of the content above the campaign row', () => {
        expect(
            priceIn(
                costOfSpell({ cost: 'action', casting: { actionAmount: 2 } })
            )
        ).toEqual({ budget: 'main', amount: 2 });
    });

    it('keeps a written bonus action unless the campaign replaces it', () => {
        const section = own({
            costs: { spell: { budget: 'main', amount: 2 } },
        });

        const bonus = costOfSpell({ cost: 'bonusAction' });

        expect(priceIn(bonus, section)).toEqual({
            budget: 'minor',
            amount: 1,
        });
        expect(priceIn(bonus, { ...section, recorded: 'replace' })).toEqual({
            budget: 'main',
            amount: 2,
        });
    });

    it('tells an ability of an item from any other', () => {
        expect(ability('action', 'artifact')).toMatchObject({
            kind: 'main',
            use: 'item',
        });
        expect(ability('bonusAction', 'class', 2)).toEqual({
            kind: 'minor',
            use: 'ability',
            amount: 2,
        });
    });
});

describe('what a cast pays', () => {
    const rules = rulesOf(
        own({ costs: { spell: { budget: 'main', amount: 2 } } })
    );

    it('pays a long spell on every turn it lasts', async () => {
        const row = spell({ cost: 'long', casting: { rounds: 3, text: '3' } });

        let ps: BattleParticipant[] = [hero, target];

        for (const round of [1, 2, 3]) {
            ps = ps.map((p) => ({
                ...p,
                battleData: { ...p.battleData, actionBudget: undefined },
            }));
            ps = await cast(rules, ps, { row, round });

            expect(spentOf(ps)).toEqual({ main: 2 });
        }

        expect(heroOf(ps).battleData.pendingCast).toBeUndefined();
        expect(budgetsLeft(heroOf(ps), rules)[0].left).toBe(1);
    });

    it('keeps the actions of a countered spell spent', async () => {
        const ps = await cast(rules, [hero, target], {
            replay: { counteredBy: 'Mage' },
        });

        expect(spentOf(ps)).toEqual({ main: 2 });
        expect(heroOf(ps).spellcasting.spellSlots['1'].current).toBe(4);
    });

    it('pays the actions in full when the campaign roll fails', async () => {
        const caster: BattleParticipant = {
            ...hero,
            basicInfo: { ...hero.basicInfo, sourceType: 'character' },
            spellcasting: {
                spellSlots: {},
                knownSpells: ['s1'],
                layer: {
                    pay: 'mana',
                    prices: [...DEFAULT_PRICES],
                    healthPrices: [...DEFAULT_PRICES],
                    shortfall: 'refuse',
                    top: 9,
                    raise: false,
                },
            },
            battleData: {
                ...hero.battleData,
                pools: { [MANA_KEY]: { label: '', max: 10, rest: 'long' } },
            },
        };

        const rolled = rulesOf(rules.actionBudgets, {
            magicLayers: {
                ...DEFAULT_RULES.magicLayers,
                roll: {
                    bonus: 2,
                    atLeast: 13,
                    perLevel: 1,
                    fromLevel: 1,
                    rolls: 'player',
                    onFail: { cost: 'none', effects: [] },
                },
            },
        });

        const ps = await cast(rolled, [caster, target], {
            body: { castRoll: 1 },
        });

        expect(spentOf(ps)).toEqual({ main: 2 });
        expect(
            heroOf(ps).battleData.abilityUsage?.[MANA_KEY]?.battle ?? 0
        ).toBe(0);
    });

    it("neither pays nor counts the DM's free cast", async () => {
        const ps = await cast(rules, [hero, target], {
            body: { free: true },
            isDM: true,
        });

        expect(heroOf(ps).battleData.actionBudget).toBeUndefined();
    });

    it.each([
        ['legendary', { isDMCast: false, isLegendaryCast: true }],
        [
            'no action grant',
            { isDMCast: false, grant: { noAction: true } as never },
        ],
    ])('leaves the turn alone on a %s cast', (_name, src) => {
        expect(
            spendCastEconomy(hero, { cost: 'action' } as never, src, rules)
        ).toBe(hero);
    });
});
