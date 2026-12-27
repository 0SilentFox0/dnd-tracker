// Random `actionBudgets` sections from a seed, each one a section the rules would store as is
import { expect } from 'vitest';

import { pick } from '../magic-layers-parity/world';

import { WORLD_SESSION_COLORS } from '@/lib/constants/campaign/world';
import { mulberry32 } from '@/lib/utils/common/rng';
import {
    type ActionBudgetsRules,
    ActionBudgetsShape,
} from '@/lib/utils/rules/action-budgets/schema';
import { parseRules } from '@/lib/utils/rules/schema';

const USES = [
    'attack',
    'secondAttack',
    'move',
    'spell',
    'ability',
    'item',
    'gear',
    'control',
    'action:dash',
    'action:dodge',
    'action:disengage',
    'action:help',
    'action:grapple',
    'action:freeAlly',
    'action:shove',
    'action:hide',
    'action:ready',
    'action:readiedAttack',
    'action:standUp',
] as const;

export function randomSection(seed: number): ActionBudgetsRules {
    const rng = mulberry32(seed * 6151 + 17);

    const int = (from: number, to: number) =>
        from + Math.floor(rng() * (to - from + 1));

    // mostly small numbers, so that fights still do something
    const skewed = (from: number) =>
        rng() < 0.8 ? int(from, 3) : int(from, 9);

    const others = ['minor', 'focus', 'spark', 'surge']
        .filter((id) => rng() < (id === 'minor' ? 0.75 : 0.35))
        .slice(0, 3);

    const budgets = ['main', ...others].map((id) => ({
        id,
        name: '',
        color: pick(WORLD_SESSION_COLORS, rng),
        perTurn: skewed(id === 'main' ? 1 : 0),
    }));

    const costs = Object.fromEntries(
        USES.filter(() => rng() < 0.4).map((use) => [
            use,
            {
                budget: pick(budgets, rng).id,
                amount: skewed(use === 'attack' || use === 'spell' ? 1 : 0),
            },
        ])
    );

    const limits = USES.filter(() => rng() < 0.08).map((use) => ({
        use,
        perTurn: skewed(1) || 1,
    }));

    const section: ActionBudgetsRules = {
        mode: 'own',
        budgets,
        costs,
        limits,
        recorded: pick(['keep', 'replace'] as const, rng),
        extraAttacks: pick(['each', 'once'] as const, rng),
    };

    expect(ActionBudgetsShape.parse(section)).toEqual(section);
    expect(parseRules({ system: { key: 'd20' }, actionBudgets: section })
        .actionBudgets).toEqual(
        section
    );

    return section;
}
