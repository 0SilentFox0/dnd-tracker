// A hundred fights of one base, each under its own random section
import { expect } from 'vitest';

import { d20Setup } from '../economy-parity/kit';
import { CORE_MOVES } from '../economy-parity/moves';
import { playBattle } from '../economy-parity/random';
import type { Pack } from '../magic-layers-parity/world';
import { randomSection } from './sections';
import { watchTables } from './watch';

import type { Ruleset } from '@/lib/utils/rules/schema';

export const SEEDS = Number(process.env.BUDGET_RANDOM_SEEDS ?? 100);

export async function randomFights(
    base: string,
    pack: Pack,
    rules: () => Ruleset
) {
    let seed = 0;

    // every fourth fight has one enemy left, on one hit point, so that some are won
    const watch = watchTables(async (table, n) => {
        if (n !== 1 || seed % 4) return;

        for (const p of table.ctx.participants)
            if (p.basicInfo.side === 'enemy')
                table.edit(p.basicInfo.id, (foe) => ({
                    ...foe,
                    combatStats: {
                        ...foe.combatStats,
                        ...(foe.basicInfo.id === 'imp'
                            ? { currentHp: 1 }
                            : { currentHp: 0, status: 'dead' }),
                    },
                }));
    });

    try {
        for (seed = 1; seed <= SEEDS; seed++) {
            const actionBudgets = randomSection(seed);

            const name = `${base} seed ${seed}`;

            watch.begin(name);

            try {
                await playBattle(
                    {
                        ...d20Setup(base, pack, () => ({
                            ...rules(),
                            actionBudgets,
                        })),
                        seeds: 1,
                        moves: CORE_MOVES,
                    },
                    seed,
                    {}
                );
            } catch (error) {
                watch.result.problems.push(
                    `${name}: ${(error as Error).stack?.slice(0, 700)}`
                );
            }
        }
    } finally {
        watch.restore();
    }

    const { problems, completed, rollbacks, budgeted } = watch.result;

    console.info(base, { completed, rollbacks, problems: problems.length });

    expect(problems.slice(0, 8)).toEqual([]);
    expect(completed).toBeGreaterThan(0);
    expect(rollbacks).toBeGreaterThan(SEEDS);
    expect(budgeted).toBeGreaterThan(SEEDS);
}
