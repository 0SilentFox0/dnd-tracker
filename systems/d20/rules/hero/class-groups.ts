import { applyClassScale } from '../classes/scale';

import type { AbilityGroup } from '@/types/abilities';
import type {
    ClassFeature,
    ResolvedClassEntry,
} from '@/systems/d20/types/classes';

const upTo = (features: readonly ClassFeature[], level: number) =>
    features.filter((f) => f.level <= level).flatMap((f) => f.abilities);

/** Features of the taken levels, class first, then its subclass */
export const classAbilityGroups = (
    classes: readonly ResolvedClassEntry[]
): AbilityGroup[] =>
    classes.flatMap(({ class: cls, subclass, level }) => {
        if (!cls) return [];

        const scale = { classId: cls.id, level, columns: cls.columns ?? [] };

        const groups: AbilityGroup[] = [
            {
                source: {
                    type: 'class',
                    id: cls.id,
                    name: cls.name,
                    icon: cls.icon,
                },
                abilities: applyClassScale(upTo(cls.features, level), scale),
            },
        ];

        if (subclass)
            groups.push({
                source: {
                    type: 'class',
                    id: subclass.id,
                    name: `${cls.name}: ${subclass.name}`,
                },
                abilities: applyClassScale(
                    upTo(subclass.features, level),
                    scale
                ),
            });

        return groups.filter((g) => g.abilities.length > 0);
    });
