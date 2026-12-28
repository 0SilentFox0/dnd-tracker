// Three actions and mana together: a cast takes both, a refused one neither
import { describe, expect, it, vi } from 'vitest';

import { playBattle, type Step } from '../magic-layers-parity/battle';
import { packRules, spellsOf } from '../magic-layers-parity/world';
import { budgetProblems } from './watch';

import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';
import { drainedAtStart } from '@/lib/utils/battle/spell/pay/build';
import { isMagicPool } from '@/lib/utils/battle/spell/pay/keys';
import { ACTION_BUDGET_PRESETS } from '@/lib/utils/rules/action-budgets/presets';
import type { BattleParticipant } from '@/types/battle';

vi.mock('@/lib/db', async () => ({
    prisma: (await import('../magic-layers-parity/db')).prisma,
}));

const rules = packRules('srd-5.2', {
    magicLayers: { payment: 'mana' },
    actionBudgets: ACTION_BUDGET_PRESETS[0].rules,
});

const spells = new Map(spellsOf('srd-5.2').map((s) => [s.id, s]));

const manaUsed = (p: BattleParticipant) =>
    Object.keys(p.battleData.pools ?? {})
        .filter(isMagicPool)
        .reduce(
            (sum, key) =>
                sum + (p.battleData.abilityUsage?.[key]?.battle ?? 0),
            0
        );

const spentOf = (p: BattleParticipant) =>
    Object.values(p.battleData.actionBudget?.spent ?? {}).reduce(
        (sum, n) => sum + n,
        0
    );

const paidState = (p: BattleParticipant) => ({
    budget: p.battleData.actionBudget,
    flags: p.actionFlags,
    mana: manaUsed(p),
});

interface Held {
    casterId: string;
    spellId: string;
    before: BattleParticipant;
}

interface Tally {
    cast: number;
    refused: number;
    held: number;
    mana: number;
    countered: number;
}

const of = (list: BattleParticipant[], id: string) =>
    list.find((p) => p.basicInfo.id === id) as BattleParticipant;

function paymentProblems(
    { casterId, spellId, before }: Held,
    step: Step,
    tally: Tally
): string[] {
    const after = of(step.after, casterId);

    const spell = spells.get(spellId);

    const found: string[] = [];

    tally.cast++;

    if (spell?.cost === 'reaction') {
        if (!after.actionFlags.hasUsedReaction) found.push('no reaction spent');
    } else if (spentOf(after) <= spentOf(before)) found.push('no action spent');

    // a casting of several rounds pays its slot when it ends
    if (spell?.level && spell.cost !== 'long' && after.spellcasting.layer) {
        if (manaUsed(after) > manaUsed(before)) tally.mana++;
        // a countered spell keeps its mana
        else if (JSON.stringify(step.events).includes('counter.countered'))
            tally.countered++;
        else found.push(`no mana spent for level ${spell.level}`);
    }

    return found;
}

/** Follows each cast to the step that pays it: at once, or when its window closes */
function follow(tally: Tally) {
    let held: Held | null = null;

    return (step: Step, open: boolean): string[] => {
        const found = step.after.flatMap((p) => {
            const mana = Object.entries(p.battleData.pools ?? {}).flatMap(
                ([key, pool]) => {
                    const used = p.battleData.abilityUsage?.[key]?.battle ?? 0;

                    return isMagicPool(key) && (used < 0 || used > pool.max)
                        ? [`${p.basicInfo.id} ${key} ${used} of ${pool.max}`]
                        : [];
                }
            );

            return [...budgetProblems(p, rules), ...mana];
        });

        const [verb, casterId, spellId] = step.label.split(' ');

        if (verb === 'cast') {
            const before = of(step.before, casterId);

            if (!step.cast) {
                tally.refused++;
                expect(paidState(of(step.after, casterId)), step.label).toEqual(
                    paidState(before)
                );
            } else if (
                open &&
                JSON.stringify(paidState(of(step.after, casterId))) ===
                    JSON.stringify(paidState(before))
            ) {
                tally.held++;
                held = { casterId, spellId, before };
            } else
                found.push(
                    ...paymentProblems(
                        { casterId, spellId, before },
                        step,
                        tally
                    )
                );
        } else if (held && !open) {
            // the replay of a cast after its window may still refuse it (no free slot)
            if (JSON.stringify(step.events).includes('counter.castFailed')) {
                tally.refused++;
                expect(
                    paidState(of(step.after, held.casterId)),
                    step.label
                ).toEqual(paidState(held.before));
            } else found.push(...paymentProblems(held, step, tally));

            held = null;
        }

        return found;
    };
}

describe('three actions with a mana layer', () => {
    it('pays both or neither', async () => {
        const failures: string[] = [];

        const tally = { cast: 0, refused: 0, held: 0, mana: 0, countered: 0 };

        for (let seed = 1; seed <= 50; seed++) {
            const check = follow(tally);

            await playBattle({
                seed,
                rules,
                pack: 'srd-5.2',
                prepare: drainedAtStart,
                onStep: (step, ctx) => {
                    failures.push(
                        ...check(step, !!ctx.scene.pendingChoice).map(
                            (p) => `seed ${seed} ${step.label}: ${p}`
                        )
                    );
                },
            });
        }

        console.info('mana', tally);
        expect(failures.slice(0, 8)).toEqual([]);
        expect(tally.mana).toBeGreaterThan(50);
        expect(tally.refused).toBeGreaterThan(0);
    }, 300_000);
});
