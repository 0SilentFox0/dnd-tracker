import { type ComponentType, createElement } from 'react';

import { CustomMechanicsSection } from './sections/CustomMechanicsSection';
import { DefaultAttacksSection } from './sections/DefaultAttacksSection';
import { EncountersSection } from './sections/EncountersSection';
import { ItemsSection } from './sections/ItemsSection';
import { MagicLayersSection } from './sections/MagicLayersSection';
import { OutOfCombatSection } from './sections/OutOfCombatSection';
import { SpellIngredientsSection } from './sections/SpellIngredientsSection';

import { LoadingState } from '@/components/common/states';
import type { RulesSectionProps } from '@/components/systems/types';
import { onDemand } from '@/lib/i18n/scopes/on-demand-messages';
import type { MechanicKey } from '@/lib/utils/rules';

const ActionBudgetsSection = onDemand(
    'actionBudgets',
    () =>
        import('./sections/ActionBudgetsSection').then(
            (m) => m.ActionBudgetsSection
        ),
    createElement(LoadingState)
);

export const CORE_EDITORS: Partial<
    Record<MechanicKey, ComponentType<RulesSectionProps>>
> = {
    defaultAttacks: DefaultAttacksSection,
    outOfCombat: OutOfCombatSection,
    encounters: EncountersSection,
    items: ItemsSection,
    spellIngredients: SpellIngredientsSection,
    magicLayers: MagicLayersSection,
    customMechanics: CustomMechanicsSection,
    actionBudgets: ActionBudgetsSection,
};
