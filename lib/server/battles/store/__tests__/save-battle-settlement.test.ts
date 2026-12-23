import { beforeEach, describe, expect, it } from 'vitest';

import {
    completion,
    ogre,
    rolledBack,
    saveFrom,
    type SettlementWorld,
    settlementWorld as world,
    stack,
    wasReset,
} from './fixtures/settlement-world';

import { BattleStatus, ParticipantSide } from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { BattleMutationOutcome } from '@/lib/utils/battle/store/types';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const RULES: Ruleset = {
    ...DEFAULT_RULES,
    outOfCombat: {
        ...DEFAULT_RULES.outOfCombat,
        persistResources: true,
        xp: true,
    },
    encounters: { ...DEFAULT_RULES.encounters, autoXp: true },
};

type Spent = {
    potions?: number;
    elixirs?: number;
    gems?: number;
    usedCp?: number;
};

function hero({ potions = 0, elixirs = 0, gems = 0, usedCp = 0 }: Spent) {
    const p = createMockParticipant();

    const used = (battle: number) => ({ battle, round: 0, turn: 0 });

    return {
        ...p,
        basicInfo: {
            ...p.basicInfo,
            id: 'h',
            sourceId: 'ch',
            sourceType: 'character',
            side: ParticipantSide.ALLY,
        },
        battleData: {
            ...p.battleData,
            pools: {
                'pool:consumable:potion': { label: 'p', max: 3, rest: null },
                'pool:consumable:elixir': { label: 'e', max: 1, rest: null },
            },
            abilityUsage: {
                'pool:consumable:potion': used(potions),
                'pool:consumable:elixir': used(elixirs),
            },
            ingredientStock: {
                items: [
                    {
                        id: 'gem',
                        key: 'gem',
                        name: 'gem',
                        worthGp: 5,
                        qty: 2,
                        used: gems,
                    },
                ],
                purseCp: 1020,
                usedCp,
            },
        },
    } as BattleParticipant;
}

const save = (
    w: SettlementWorld,
    from: BattleStatus,
    spent: Spent,
    outcome: Partial<BattleMutationOutcome>
) =>
    saveFrom(w, {
        from,
        rules: RULES,
        participants: [hero(spent), ogre()],
        outcome,
    });

const complete = (
    w: SettlementWorld,
    spent: Spent,
    battleResult: 'victory' | 'defeat' = 'victory'
) => save(w, BattleStatus.ACTIVE, spent, completion(battleResult));

const rollback = (
    w: SettlementWorld,
    spent: Spent,
    from: BattleStatus = BattleStatus.COMPLETED
) => save(w, from, spent, rolledBack);

const reset = (w: SettlementWorld) =>
    save(w, BattleStatus.COMPLETED, {}, wasReset);

const totals = ({ state }: SettlementWorld) =>
    structuredClone({
        experience: state.characters[0]?.experience,
        inventory: state.inventories[0],
    });

const quantities = ({ state }: SettlementWorld) =>
    Object.fromEntries(
        state.inventories[0].items.map((i) => [i.id, i.quantity])
    );

const SPENT: Spent = { potions: 1, elixirs: 1, gems: 2, usedCp: 150 };

describe('saveBattle: settlement of a completed battle', () => {
    let w: SettlementWorld;

    beforeEach(() => {
        w = world();
    });

    it('complete, roll back, complete again: items, coins and XP change once', async () => {
        await complete(w, SPENT);

        const once = totals(w);

        expect(once).toMatchObject({
            experience: 550,
            inventory: { gold: 8, silver: 7, copper: 0 },
        });
        expect(quantities(w)).toEqual({ potion: 2 });

        await rollback(w, SPENT);
        await complete(w, SPENT);

        expect(totals(w)).toEqual(once);
    });

    it('a rollback restores the state before the completion, used-up stacks in their places', async () => {
        const before = totals(w);

        await complete(w, SPENT);
        await rollback(w, SPENT);

        expect(totals(w)).toEqual(before);
        expect(w.state.settlement).toBeNull();
    });

    it('returns only what a short wallet really paid', async () => {
        w = world({ hero: { gold: 0, silver: 3, copper: 4 } });

        await complete(w, { usedCp: 5000 });

        expect(totals(w).inventory).toMatchObject({
            gold: 0,
            silver: 0,
            copper: 0,
        });

        await rollback(w, { usedCp: 5000 });

        expect(totals(w).inventory).toMatchObject({
            gold: 0,
            silver: 3,
            copper: 4,
        });
    });

    it('returns only the quantity that was really removed', async () => {
        w = world({ hero: { items: [stack('potion', 1)] } });

        await complete(w, { potions: 3 });
        await rollback(w, { potions: 3 });

        expect(quantities(w)).toEqual({ potion: 1 });
    });

    it('takes the change back from other coins when it was spent meanwhile', async () => {
        w = world({ hero: { gold: 2, silver: 0, copper: 0 } });

        await complete(w, { usedCp: 150 });

        expect(totals(w).inventory).toMatchObject({ gold: 0, silver: 5 });

        w.state.inventories[0].silver = 0;

        await rollback(w, { usedCp: 150 });

        expect(totals(w).inventory).toMatchObject({
            gold: 1,
            silver: 5,
            copper: 0,
        });
    });

    it('a different second outcome ends with its own totals', async () => {
        await complete(w, SPENT);
        await rollback(w, SPENT);
        await complete(w, { potions: 3, usedCp: 200 }, 'defeat');

        expect(totals(w)).toMatchObject({
            experience: 100,
            inventory: { gold: 8, silver: 2, copper: 0 },
        });
        expect(quantities(w)).toEqual({ elixir: 1, gem: 2 });
    });

    it('a rollback that completes the battle again in the same save settles anew', async () => {
        await complete(w, SPENT);
        await save(
            w,
            BattleStatus.COMPLETED,
            { potions: 2 },
            { ...completion('victory'), history: { cancelFromSeq: 5 } }
        );

        expect(totals(w)).toMatchObject({
            experience: 550,
            inventory: { gold: 10, silver: 2, copper: 0 },
        });
        expect(quantities(w)).toEqual({ elixir: 1, potion: 1, gem: 2 });
    });

    it('a rollback of an action made after the completion touches nothing', async () => {
        await complete(w, SPENT);

        const after = totals(w);

        const { settlement } = w.state;

        await save(w, BattleStatus.COMPLETED, SPENT, {
            scene: { status: BattleStatus.COMPLETED },
            history: { cancelFromSeq: 6 },
        });

        expect(totals(w)).toEqual(after);
        expect(w.state.settlement).toEqual(settlement);
    });

    it('keeps what was gained after the completion', async () => {
        await complete(w, SPENT);

        w.state.inventories[0].items.push(stack('rope', 1));
        w.state.inventories[0].gold += 5;

        await rollback(w, SPENT);

        expect(quantities(w)).toEqual({ elixir: 1, potion: 3, gem: 2, rope: 1 });
        expect(totals(w).inventory).toMatchObject({ gold: 15, silver: 2 });
    });

    it('XP spent meanwhile stops at zero, deleted characters are skipped', async () => {
        await complete(w, SPENT);

        w.state.characters[0].experience = 200;

        await rollback(w, SPENT);

        expect(w.state.characters[0].experience).toBe(0);
        expect(
            w.state.characterLog.filter((l) => l.kind === 'xp').at(-1)?.data
        ).toMatchObject({ amount: -200, total: 0, battleId: 'b1' });

        w = world();
        await complete(w, SPENT);
        w.state.characters = [];
        w.state.inventories = [];

        await expect(rollback(w, SPENT)).resolves.toBeDefined();
        expect(w.state.settlement).toBeNull();
    });

    it('a reset keeps the results and the next run settles on its own', async () => {
        await complete(w, SPENT);

        const first = totals(w);

        await reset(w);

        expect(totals(w)).toEqual(first);
        expect(w.state.settlement).toBeNull();

        await complete(w, { potions: 1 });
        expect(quantities(w)).toEqual({ potion: 1 });

        await rollback(w, { potions: 1 });
        expect(totals(w)).toEqual(first);
    });

    it.each([
        ['no ledger', null],
        ['a damaged ledger', { ch: { items: [{ qty: 1 }, 7], coins: 'x' } }],
        ['a foreign shape', [1, 2]],
    ])('%s: the rollback returns nothing and does not fail', async (_, raw) => {
        await complete(w, SPENT);

        const after = totals(w);

        w.state.settlement = raw;

        await rollback(w, SPENT);

        expect(totals(w)).toEqual(after);
        expect(w.state.inventoryLog.some((l) => l.kind === 'item_return')).toBe(
            false
        );
    });

    it('a rollback inside an active battle does not even read the ledger', async () => {
        const before = totals(w);

        await rollback(w, SPENT, BattleStatus.ACTIVE);

        expect(totals(w)).toEqual(before);
        expect(w.state.settlementReads).toBe(0);
        expect(w.state.inventoryLog).toEqual([]);
        expect(w.state.characterLog).toEqual([]);
    });

    it('compensating entries make both logs add up to the final state', async () => {
        await complete(w, SPENT);
        await rollback(w, SPENT);

        const sum = (key: string) =>
            w.state.inventoryLog.reduce(
                (n, l) =>
                    n + ((l.delta as Record<string, number>)[key] ?? 0),
                0
            );

        expect(['qty', 'gp', 'sp', 'cp'].map(sum)).toEqual([0, 0, 0, 0]);
        expect(
            w.state.inventoryLog
                .filter((l) => l.note)
                .map((l) => [l.kind, l.delta, l.actorUserId])
        ).toEqual([
            ['item_return', { item: 'elixir', qty: 1 }, 'dm'],
            ['item_return', { item: 'potion', qty: 1 }, 'dm'],
            ['item_return', { item: 'gem', qty: 2 }, 'dm'],
            ['money_gain', { gp: 2, sp: -5, cp: 0 }, 'dm'],
        ]);
        expect(
            w.state.characterLog
                .filter((l) => l.kind === 'xp')
                .map((l) => (l.data as { amount: number }).amount)
        ).toEqual([450, -450]);
    });

    it('an identical second completion adds no battle_result line, a new battle does', async () => {
        const lines = () =>
            w.state.characterLog.filter((l) => l.kind === 'battle_result');

        await complete(w, SPENT);
        await rollback(w, SPENT);
        await complete(w, SPENT);

        expect(lines()).toHaveLength(1);

        lines()[0].data = { battleId: 'another' };

        await rollback(w, SPENT);
        await complete(w, SPENT);

        expect(lines()).toHaveLength(2);
    });
});
