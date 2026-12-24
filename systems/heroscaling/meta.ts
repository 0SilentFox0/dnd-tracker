import type { SystemMeta } from '@/lib/utils/rules/systems/meta';

export const HEROSCALING_META = {
    module: 'heroscaling',
    kind: 'addon',
    keys: [],
    aliases: ['heroScaling', 'heroArchetype', 'heroDmMultiplier'],
    requires: ['d20'],
    claims: ['progression.maxHp'],
    toggle: 'setup',
    i18n: {
        rules: ['rulesHeroScaling'],
        log: ['heroScalingLog'],
        legacyKeys: {
            'battleLog.damage.rows.archetypeOf.': 'heroScalingLog.archetypeOf.',
            'battleLog.damage.rows.archetypeNamed':
                'heroScalingLog.archetypeNamed',
            'battleLog.damage.rows.archetype': 'heroScalingLog.archetype',
            'battleLog.damage.steps.archetype': 'heroScalingLog.archetype',
        },
    },
} as const satisfies SystemMeta;
