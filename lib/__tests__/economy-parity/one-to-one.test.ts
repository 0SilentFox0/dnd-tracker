// Budgets 1 and 1 with no prices play the recorded kind of fights as the system's turn does
import { describe, expect, it, vi } from 'vitest';

import { packRules } from '../magic-layers-parity/world';
import { d20Setup } from './kit';
import { CORE_MOVES } from './moves';
import { playBattle, type SystemSetup } from './random';

import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';
import { ACTION_BUDGETS_DEFAULTS } from '@/lib/utils/rules/action-budgets/defaults';

vi.mock('@/lib/db', async () => ({
    prisma: (await import('../magic-layers-parity/db')).prisma,
}));

// enough to meet every kind of request and both differences
const SEEDS = 90;

const BUDGET_KEYS = new Set(['actionBudget', 'pendingExtraActions']);

const own = { ...ACTION_BUDGETS_DEFAULTS, mode: 'own' as const };

function setups(name: string, pack: 'srd-5.2' | 'heroes-homm') {
    const of = (mode: 'system' | 'own'): SystemSetup => ({
        ...d20Setup(name, pack, () => ({
            ...packRules(pack),
            ...(mode === 'own' && { actionBudgets: own }),
        })),
        seeds: SEEDS,
        moves: CORE_MOVES,
    });

    return [of('system'), of('own')] as const;
}

const comparable = (state: string): string =>
    JSON.stringify(JSON.parse(state), (key, value) =>
        BUDGET_KEYS.has(key) ? undefined : value
    );

/** The first step at which the two fights part, as the requests made so far are the same until then */
async function parting(
    [system, budgets]: readonly [SystemSetup, SystemSetup],
    seed: number
): Promise<string | null> {
    system.store();

    const want = await playBattle(system, seed, {}, true);

    const got = await playBattle(budgets, seed, {}, true);

    const step = want.findIndex(
        (s, i) =>
            !got[i] ||
            comparable(s.state ?? '') !== comparable(got[i].state ?? '')
    );

    if (step < 0 && want.length === got.length) return null;

    const at = step < 0 ? want.length : step;

    return `${system.name}:${seed} step ${at} (${want[at]?.label ?? 'longer'})`;
}

/**
 * Quirk 2: in the system's turn a dive raises the flag, so a diver with a spare action cannot use it;
 * a budget takes only the price of the dive.
 */
const DIVE = [
    'dnd5e:19 step 4 (action cy skill:dive:dive)',
    'dnd5e:31 step 27 (action ogre skill:dive:dive)',
    'dnd5e:34 step 21 (action ogre skill:dive:dive)',
    'dnd5e:62 step 34 (action cy skill:dive:dive)',
    'dnd5e:64 step 15 (action imp skill:dive:dive)',
    'homm:2 step 8 (action cy skill:pack-8:pack-8)',
    'homm:3 step 33 (action ogre skill:dive:dive)',
    'homm:12 step 5 (action imp skill:dive:dive)',
    'homm:22 step 26 (action imp skill:dive:dive)',
    'homm:24 step 29 (action imp skill:pack-8:pack-8)',
    // the landing at the start of the next turn
    'homm:65 step 34 (next)',
    'homm:72 step 18 (action ogre skill:dive:dive)',
    'homm:81 step 2 (action ogre skill:pack-8:pack-8)',
    'homm:88 step 25 (action cy skill:pack-8:pack-8)',
];

/** Quirk 1: a lost action keeps the pool of extra actions in the system's turn; a budget loses it all */
const LOST_WITH_POOL = [
    'dnd5e:82 step 30 (next)',
    'homm:66 step 16 (next)',
];

const EXPECTED = [...DIVE, ...LOST_WITH_POOL].sort();

describe('budgets 1 and 1 without prices', () => {
    it('part from the system turn only where listed', async () => {
        const found: string[] = [];

        for (const pair of [
            setups('dnd5e', 'srd-5.2'),
            setups('homm', 'heroes-homm'),
        ])
            for (let seed = 1; seed <= SEEDS; seed++) {
                const at = await parting(pair, seed);

                if (at) found.push(at);
            }

        expect(found.sort()).toEqual(EXPECTED);
    }, 600_000);
});
