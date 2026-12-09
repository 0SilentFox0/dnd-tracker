import type { RulesPreset } from '@/lib/utils/rules/systems/rules-presets';

export const DND5E_RULES_PRESET = {
    deathSaves: { enabled: true },
    conditions: {
        custom: [
            {
                key: 'custom:searing',
                name: 'Searing',
                description:
                    'Burning from Searing Smite: takes fire damage at the start of each turn until a Constitution save ends it.',
                markers: [],
            },
            {
                key: 'custom:shadow-form',
                name: 'Shadow Form',
                description:
                    'Shadowy Form from Boon of the Night Spirit: resistance to all damage except Force, Radiant and Psychic while in dim light or darkness.',
                markers: [],
            },
        ],
    },
    outOfCombat: { inspiration: true },
} as const satisfies RulesPreset;
