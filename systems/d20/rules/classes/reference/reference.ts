import type { Translator } from '@/lib/utils/battle/kit';
import { isSkillKey } from '@/lib/utils/rules/systems/skill-keys';
import type { ClassFeature, GameClassData } from '@/systems/d20/types/classes';
import type {
    ClassFeatureForReference,
    ClassForReference,
    ClassSummaryLine,
} from '@/types/content/info-reference';

function featuresForReference(
    features: ClassFeature[]
): ClassFeatureForReference[] {
    return features
        .flatMap((f): ClassFeatureForReference[] => {
            const own = f.description?.trim()
                ? [
                      {
                          level: f.level,
                          name: null,
                          icon: null,
                          description: f.description.trim(),
                      },
                  ]
                : [];

            return [
                ...own,
                ...f.abilities.map((a) => ({
                    level: f.level,
                    name: a.name,
                    icon: a.icon ?? null,
                    description: a.description?.trim() || null,
                })),
            ];
        })
        .sort((a, b) => a.level - b.level);
}

export function toClassForReference(c: GameClassData): ClassForReference {
    const summary: ClassSummaryLine[] = [
        { key: 'hitDie', params: { die: c.hitDie } },
    ];

    if (c.savingThrows.length > 0)
        summary.push({
            key: 'savingThrows',
            params: { list: c.savingThrows.join(',') },
        });

    if (c.caster !== 'none')
        summary.push(
            c.spellcastingAbility
                ? {
                      key: 'casterAbility',
                      params: {
                          caster: c.caster,
                          ability: c.spellcastingAbility,
                      },
                  }
                : { key: 'caster', params: { caster: c.caster } }
        );

    const { armor, weapons, tools } = c.proficiencies;

    if (armor.length > 0)
        summary.push({ key: 'armor', params: { list: armor.join(', ') } });

    if (weapons.length > 0)
        summary.push({ key: 'weapons', params: { list: weapons.join(', ') } });

    if (tools.length > 0)
        summary.push({ key: 'tools', params: { list: tools.join(', ') } });

    const { count, from } = c.skillChoices;

    if (count > 0)
        summary.push(
            from.length > 0
                ? { key: 'skills', params: { count, list: from.join(', ') } }
                : { key: 'skillsAny', params: { count } }
        );

    return {
        id: c.id,
        name: c.name,
        icon: c.icon,
        color: c.color,
        summary,
        features: featuresForReference(c.features),
        subclasses: c.subclasses.map((s) => ({
            id: s.id,
            name: s.name,
            icon: s.icon ?? null,
            features: featuresForReference(s.features),
        })),
    };
}

/** Id params (abilities, caster type) are translated here: ICU cannot translate a key passed as a parameter. */
export function classSummaryText(
    t: Translator,
    line: ClassSummaryLine
): string {
    const params: Record<string, string | number> = { ...line.params };

    if (line.key === 'savingThrows')
        params.list = String(params.list)
            .split(',')
            .map((id) => t(`gameTerms.abilities.${id}.label`))
            .join(', ');

    if (line.key === 'skills')
        params.list = String(params.list)
            .split(', ')
            .map((id) => (isSkillKey(id) ? t(`gameTerms.dndSkills.${id}`) : id))
            .join(', ');

    if (params.caster) params.caster = t(`classes.casters.${params.caster}`);

    if (params.ability)
        params.ability = t(`gameTerms.abilities.${params.ability}.label`);

    return t(`reference.summary.${line.key}`, params);
}
