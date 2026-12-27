// Hooks on every request of a parity fight: what must hold after it, and undoing it
import { vi } from 'vitest';

import { type Table } from '../economy-parity/harness';
import { Table as TableClass } from '../economy-parity/harness';
import { priceProblem,type PriceTally } from './price-check';

import { createRollbackMutation } from '@/lib/server/battles/mutations/rollback/rollback-mutation';
import { economyOf } from '@/lib/utils/battle/economy/access';
import { actionRulesOf } from '@/lib/utils/battle/economy/rules';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { diffParticipants } from '@/lib/utils/battle/store/diff-participants';
import { buildSnapshotState } from '@/lib/utils/battle/store/snapshot-state';
import { splitParticipant } from '@/lib/utils/battle/store/split-participant';
import { jsonEqual } from '@/lib/utils/battle/store/stable-json';
import { upgradeStored } from '@/lib/utils/battle/store/upgrade-stored';
import type { BattleParticipant } from '@/types/battle';

const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export function budgetProblems(
    p: BattleParticipant,
    rules: BattleMutationContext['meta']['rules']
): string[] {
    const section = actionRulesOf(rules);

    const id = p.basicInfo.id;

    const state = p.battleData.actionBudget;

    const found: string[] = [];

    if (!jsonEqual(json(p), p)) found.push(`${id} does not survive JSON`);

    if (!section) {
        if (state !== undefined) found.push(`${id} has a budget`);

        return found;
    }

    for (const { use, perTurn } of section.limits)
        if ((state?.uses?.[use] ?? 0) > perTurn)
            found.push(`${id} ${use} used ${state?.uses?.[use]} of ${perTurn}`);

    const known = new Map(section.budgets.map((b) => [b.id, b.perTurn]));

    for (const part of [state?.spent, state?.extra])
        for (const [key, n] of Object.entries(part ?? {}))
            if (!known.has(key) || !Number.isInteger(n) || n < 0)
                found.push(`${id} ${key} holds ${n}`);

    const left = (key: string) =>
        (known.get(key) ?? 0) +
        (state?.extra?.[key] ?? 0) -
        (state?.spent?.[key] ?? 0);

    for (const key of known.keys())
        if (left(key) < 0) found.push(`${id} ${key} left ${left(key)}`);

    for (const { id: key, left: shown, max } of economyOf(rules).budgets(p))
        if (shown !== left(key) || shown > max)
            found.push(`${id} ${key} shows ${shown} of ${max}`);

    for (const [key, flag] of [
        ['main', p.actionFlags.hasUsedAction],
        ['minor', p.actionFlags.hasUsedBonusAction],
    ] as const)
        // never written and empty by the section: unwritten-flags.test.ts holds that case
        if (state === undefined && !known.get(key) && !flag) continue;
        else if (flag !== (left(key) === 0))
            found.push(
                `${id} ${key} flag ${flag}, left ${left(key)}, state ${JSON.stringify(state)}`
            );

    return found;
}

const rowsOf = ({ participants, pending }: BattleMutationContext) =>
    [...participants, ...pending].map((p, orderIndex) =>
        splitParticipant(p, {
            orderIndex,
            isPending: orderIndex >= participants.length,
        })
    );

// a stored participant is read in today's form, so both sides are
const comparable = (
    list: BattleParticipant[],
    { scene, meta }: BattleMutationContext
) =>
    json(
        list.map(
            (p) =>
                upgradeStored(p, { sceneState: scene.sceneState }, meta.rules)
                    .participant
        )
    ).map((p) => ({
        ...p,
        basicInfo: { ...p.basicInfo, battleId: undefined },
    }));

/** The first difference of two plain values, as a path */
function differs(want: unknown, got: unknown, path = ''): string | null {
    if (jsonEqual(want, got)) return null;

    if (!want || !got || typeof want !== 'object' || typeof got !== 'object')
        return `${path}: ${JSON.stringify(want)} became ${JSON.stringify(got)}`;

    const keys = new Set([...Object.keys(want), ...Object.keys(got)]);

    for (const key of keys) {
        const found = differs(
            (want as Record<string, unknown>)[key],
            (got as Record<string, unknown>)[key],
            `${path}.${key}`
        );

        if (found) return found;
    }

    return null;
}

/** The DM's undo of the request just made, through the rollback mutation and a stored snapshot */
export async function rollbackProblem(
    before: BattleMutationContext,
    after: BattleMutationContext
): Promise<string | null> {
    const rows = rowsOf(before);

    const snapshot = json(
        buildSnapshotState(
            before.scene as never,
            rows,
            diffParticipants(rows, rowsOf(after)),
            before.meta.map
        )
    );

    const rollback = createRollbackMutation(
        async () => [{ seq: 1, state: snapshot }],
        async () => true
    );

    const back = await rollback(after, { actionIndex: 1 });

    return differs(
        {
            participants: comparable(before.participants, before),
            pending: comparable(before.pending, before),
            turn: [before.scene.round, before.scene.turnIndex],
        },
        {
            participants: comparable(back.participants, before),
            pending: comparable(back.pending ?? [], before),
            turn: [back.scene?.round, back.scene?.turnIndex],
        }
    );
}

export interface Watched {
    problems: string[];
    completed: number;
    rollbacks: number;
    /** Participants seen with a budget, so that an ignored section cannot pass */
    budgeted: number;
    /** Acts and walks whose price was checked */
    prices: PriceTally;
}

export interface Watch {
    result: Watched;
    /** Names the fight in the problems that follow */
    begin(name: string): void;
    restore(): void;
}

/** `during` runs after the request numbered `n` of the current fight */
export function watchTables(
    during?: (table: Table, n: number) => Promise<void>
): Watch {
    const result: Watched = {
        problems: [],
        completed: 0,
        rollbacks: 0,
        budgeted: 0,
        prices: { paid: 0, moves: 0 },
    };

    const original = TableClass.prototype.apply;

    let name = '';

    let n = 0;

    let done = false;

    const spy = vi
        .spyOn(TableClass.prototype, 'apply')
        .mockImplementation(async function (this: Table, label, mutate) {
            const before = this.ctx;

            let thrown: unknown;

            const ok = await original.call(this, label, async (c) => {
                try {
                    return await mutate(c);
                } catch (error) {
                    thrown = error;
                    throw error;
                }
            });

            const at = `${name} step ${++n} (${label})`;

            const report = (problem: string) =>
                result.problems.push(`${at}: ${problem}`);

            if (label === 'next' && !ok)
                report(`refused ${String(thrown)}`);

            for (const p of [...this.ctx.participants, ...this.ctx.pending]) {
                budgetProblems(p, this.ctx.meta.rules).forEach(report);

                if (p.battleData.actionBudget) result.budgeted++;
            }

            if (ok) {
                const problem = priceProblem(
                    label,
                    before,
                    this.ctx,
                    result.prices
                );

                if (problem) report(problem);
            }

            if (ok && n % 5 === 0 && label !== 'start') {
                const problem = await rollbackProblem(before, this.ctx);

                result.rollbacks++;

                if (problem) report(`rollback ${problem}`);
            }

            if (!done && this.ctx.scene.status === 'completed') {
                done = true;
                result.completed++;
            }

            await during?.(this, n);

            return ok;
        });

    return {
        result,
        begin(next) {
            name = next;
            n = 0;
            done = false;
        },
        restore: () => spy.mockRestore(),
    };
}
