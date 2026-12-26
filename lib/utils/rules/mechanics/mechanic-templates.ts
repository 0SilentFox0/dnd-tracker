import { variableNamesOf } from '@/lib/utils/abilities/engine/core/formula/variables';
import { EffectSchema } from '@/lib/utils/abilities/schema/effects/effects';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { composition } from '@/lib/utils/rules/systems/catalog';

export interface MechanicTemplate {
    id: 'courageCheck' | 'counterBlow' | 'blank';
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
                    // parsed, because `check` and `extraTurn` are outside the spell-compatible `Effect`
                    EffectSchema.parse({
                        kind: 'check',
                        dice: '1d20',
                        ...(variableNamesOf(composition(rules.system)).includes(
                            'wis_mod'
                        ) && { bonus: { formula: 'wis_mod' } }),
                        atLeast: 15,
                        success: [{ kind: 'extraTurn' }],
                    }),
                ],
            }),
    },
    {
        id: 'counterBlow',
        build: (name) => ({
            id: 'counter',
            name,
            enabled: true,
            appliesTo: 'all',
            ability: {
                id: 'counter',
                name,
                trigger: { event: 'attack', phase: 'after', role: 'target' },
                rolls: 'auto',
                effects: [
                    // parsed, like `check`: outside the spell-compatible `Effect`
                    EffectSchema.parse({
                        kind: 'strikeBack',
                        usesReaction: true,
                    }),
                ],
            },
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
