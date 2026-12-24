import { isInstalled, ruleSystemOf } from '@/lib/utils/rules/systems';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';

/** Whether campaigns of this system import JSON compendiums; one not installed yet has none */
export const compendiumAvailable = (system: SystemSelection): boolean =>
    isInstalled(system) && !!ruleSystemOf({ system }).compendium;
