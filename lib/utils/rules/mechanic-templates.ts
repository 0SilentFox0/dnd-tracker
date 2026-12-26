import { variableNamesOf } from '@/lib/utils/abilities/engine/core/variables';
import type { CustomMechanic } from '@/lib/utils/rules/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { composition } from '@/lib/utils/rules/systems/catalog';

export interface MechanicTemplate {
    id: 'courageCheck' | 'blank';
    /** `name` is the translated name of the new mechanic */
    build(name: string, rules: Ruleset): CustomMechanic;
}

const turnStartMechanic = (
    id: string,
    name: string,
    ability: Pick<CustomMechanic['ability'], 'effects' | 'rolls'>
): CustomMechanic => ({
    id,
    name,
    enabled: true,
    appliesTo: 'all',
    ability: { id, name, trigger: { event: 'turnStart' }, ...ability },
});

export const MECHANIC_TEMPLATES: readonly MechanicTemplate[] = [
    {
        id: 'courageCheck',
        build: (name, rules) =>
            turnStartMechanic('courage', name, {
                rolls: 'player',
                effects: [
                    {
                        kind: 'check',
                        dice: '1d20',
                        ...(variableNamesOf(composition(rules.system)).includes(
                            'wis_mod'
                        ) && { bonus: { formula: 'wis_mod' } }),
                        atLeast: 15,
                        success: [{ kind: 'extraTurn' }],
                    },
                    // `check` and `extraTurn` are runtime members, outside the spell-compatible `Effect`
                ] as unknown as CustomMechanic['ability']['effects'],
            }),
    },
    {
        id: 'blank',
        build: (name) =>
            turnStartMechanic('mechanic', name, {
                effects: [{ kind: 'note', text: name }],
            }),
    },
];
