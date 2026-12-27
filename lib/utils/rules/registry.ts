import type { Ruleset } from './schema';
import type { SectionMap } from './sections';

export type MechanicKey = Exclude<keyof Ruleset, 'system'>;

export const mechanicRegistryOf = (
    sections: SectionMap
): Partial<Record<MechanicKey, true>> =>
    Object.fromEntries(
        Object.entries(sections)
            .filter(([, section]) => section.mechanic)
            .map(([name]) => [name, true])
    );

// Static copy of mechanicRegistryOf(allSections()): this barrel must not pull the section registry into client bundles (a test keeps them equal)
export const MECHANIC_REGISTRY = {
    // <systems:generated>
    defaultAttacks: true,
    customMechanics: true,
    scales: true,
    actionBudgets: true,
    spellIngredients: true,
    magicLayers: true,
    outOfCombat: true,
    encounters: true,
    items: true,
    criticals: true,
    formulas: true,
    initiative: true,
    saves: true,
    concentration: true,
    conditions: true,
    actions: true,
    classes: true,
    deathSaves: true,
    heroScaling: true,
    edition: true,
    tables: true,
    advancement: true,
    // </systems:generated>
} satisfies Record<MechanicKey, true>;
