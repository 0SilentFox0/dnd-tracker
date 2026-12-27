import { CORE_ACTION_REGISTRY } from './registry';

import type { RuleSystemCombat } from '@/lib/utils/rules/systems/types';

export const D20_ACTION_USES: NonNullable<RuleSystemCombat['actionUses']> = [
    { use: 'attack', label: 'battle.actions.attack' },
    { use: 'secondAttack', label: 'rulesBuilder.actionBudgets.uses.secondAttack' },
    { use: 'move', label: 'battle.dock.move', move: true },
    { use: 'spell', label: 'rulesBuilder.actionBudgets.uses.spell' },
    { use: 'ability', label: 'battle.actions.ability' },
    { use: 'item', label: 'rulesBuilder.actionBudgets.uses.item' },
    { use: 'gear', label: 'rulesBuilder.actionBudgets.uses.gear' },
    { use: 'control', label: 'rulesBuilder.actionBudgets.uses.control' },
    ...Object.entries(CORE_ACTION_REGISTRY)
        .filter(([, def]) => def.cost === 'action')
        .map(([key]) => ({
            use: `action:${key}` as const,
            label: `battleCommon.coreActions.${key as keyof typeof CORE_ACTION_REGISTRY}` as const,
        })),
];
