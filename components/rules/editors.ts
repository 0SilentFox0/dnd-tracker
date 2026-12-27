import type { ComponentType } from 'react';

import { CustomMechanicsSection } from './sections/CustomMechanicsSection';
import { DefaultAttacksSection } from './sections/DefaultAttacksSection';
import { EncountersSection } from './sections/EncountersSection';
import { ItemsSection } from './sections/ItemsSection';
import { MagicLayersSection } from './sections/MagicLayersSection';
import { OutOfCombatSection } from './sections/OutOfCombatSection';
import { SpellIngredientsSection } from './sections/SpellIngredientsSection';

import type { RulesSectionProps } from '@/components/systems/types';
import type { MechanicKey } from '@/lib/utils/rules';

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
};
