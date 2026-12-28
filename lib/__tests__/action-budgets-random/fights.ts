// A hundred fights of one base, each under its own random section
import { expect } from 'vitest';

import { d20Setup } from '../economy-parity/kit';
import { CORE_MOVES } from '../economy-parity/moves';
import { playBattle } from '../economy-parity/random';
import type { Pack } from '../magic-layers-parity/world';
import { randomSection } from './sections';
import { watchTables } from './watch';

import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import type { AnyEffect } from '@/lib/utils/abilities/schema/effects/effects';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { READY_MECHANICS } from '@/lib/utils/rules/mechanics/ready/catalog';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

export const SEEDS = Number(process.env.BUDGET_RANDOM_SEEDS ?? 100);

const STRIKES = mechanicAbilities(
    {
        customMechanics: {
            list: [READY_MECHANICS.opportunity.build(DEFAULT_RULES)],
        },
    },
    'units'
);

const PINS = [
    { kind: 'applyCondition', condition: 'immobilized' },
    { kind: 'modifyStat', stat: 'speed', flat: -20 },
].map((effect, i) =>
    resolved(
        {
            id: `pin-${i}`,
            trigger: { event: 'hit', role: 'attacker' },
            effects: [
                {
                    ...effect,
                    duration: { rounds: 1 },
                    target: 'eventTarget',
                } as AnyEffect,
            ],
        },
        { id: `pin-${i}` }
    )
);

/** Everyone strikes who leaves their reach, and a hit may pin or slow: a walk stopped on the way */
const striking = (p: BattleParticipant, i: number): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        resolvedAbilities: [
            ...p.battleData.resolvedAbilities,
            ...STRIKES,
            PINS[i % 2],
        ],
    },
});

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
                const setup = d20Setup(base, pack, () => ({
                    ...rules(),
                    actionBudgets,
                }));

                await playBattle(
                    {
                        ...setup,
                        fighters: async (rng) =>
                            (await setup.fighters(rng)).map(striking),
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

    const { problems, completed, rollbacks, budgeted, prices } = watch.result;

    console.info(base, {
        completed,
        rollbacks,
        ...prices,
        problems: problems.length,
    });

    expect(problems.slice(0, 8)).toEqual([]);
    expect(completed).toBeGreaterThan(0);
    expect(rollbacks).toBeGreaterThan(SEEDS);
    expect(budgeted).toBeGreaterThan(SEEDS);
    expect(prices.paid).toBeGreaterThan(SEEDS);
    expect(prices.moves).toBeGreaterThan(0);
}
