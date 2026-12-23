import type { ChoiceGroup } from '@/lib/utils/characters/choices/selections';
import type { ClassFeature, ResolvedClassEntry } from '@/types/classes';

const upTo = (features: readonly ClassFeature[], level: number) =>
    features.filter((f) => f.level <= level).flatMap((f) => f.abilities);

/** Features of the taken levels, class first, then its subclass */
export const classAbilityGroups = (
    classes: readonly ResolvedClassEntry[]
): ChoiceGroup[] =>
    classes.flatMap(({ class: cls, subclass, level }) => {
        if (!cls) return [];

        const scale = { classId: cls.id, level, columns: cls.columns ?? [] };

        const groups: ChoiceGroup[] = [
            {
                source: {
                    type: 'class',
                    id: cls.id,
                    name: cls.name,
                    icon: cls.icon,
                },
                abilities: upTo(cls.features, level),
                scale,
            },
        ];

        if (subclass)
            groups.push({
                source: {
                    type: 'class',
                    id: subclass.id,
                    name: `${cls.name}: ${subclass.name}`,
                },
                abilities: upTo(subclass.features, level),
                scale,
            });

        return groups.filter((g) => g.abilities.length > 0);
    });
