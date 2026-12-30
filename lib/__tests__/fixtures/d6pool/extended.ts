import { D6POOL_RESOLVED, D6POOL_SLOT } from './definition';

import { budgetRow } from '@/lib/utils/rules/action-budgets/defaults';
import type { ResolvedRuleSystem } from '@/lib/utils/rules/systems';
import type { RuleSystemCombat } from '@/lib/utils/rules/systems/types/combat';
import type { RuleSystemMagic } from '@/lib/utils/rules/systems/types/magic';

/** The d6pool base with some hooks replaced */
export const d6poolWith = (patch: {
    combat?: Partial<RuleSystemCombat>;
    magic?: Partial<RuleSystemMagic>;
}): ResolvedRuleSystem => ({
    ...D6POOL_RESOLVED,
    combat: { ...D6POOL_RESOLVED.combat, ...patch.combat },
    magic: { ...D6POOL_RESOLVED.magic, ...patch.magic },
});

/** Every optional hook at once; grows with the core's seams */
export const D6POOL_EXTENDED: ResolvedRuleSystem = d6poolWith({
    combat: {
        actionRules: {
            budgets: [budgetRow('main', 0, 2)],
            costs: { move: { budget: 'main', amount: 1 } },
            limits: [],
            moveRest: 'lose',
        },
        actionUses: [
            { use: 'attack', label: 'battle.actions.attack' },
            { use: 'move', label: 'battle.dock.move', move: true },
            { use: 'spell', label: 'battle.uses.spell' },
        ],
        turn: {
            actionsLost: (p) =>
                (
                    D6POOL_SLOT.read(p.battleData.system) as
                        | { lost?: number }
                        | undefined
                )?.lost ?? 0,
        },
    },
});
