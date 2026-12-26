import {
    type AbilityKey,
    isAbilityKey,
    SPELLCASTING_ABILITIES,
    type SpellcastingAbility,
} from '@/lib/constants/abilities';
import { MONSTER_SENSE_KEYS } from '@/lib/constants/content/monster';
import { dynamicTextRef, textRef } from '@/lib/i18n/translate/text-ref';
import { resolveAbilities } from '@/lib/utils/abilities/build/resolve';
import {
    getAbilityModifier,
    getProficiencyBonus,
} from '@/lib/utils/common/calculations';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import type { ResolvedAbility } from '@/types/abilities';
import type { UnitStatblock } from '@/types/content/units';

function hasChallenge<T extends { cr?: number | null }>(
    u: T
): u is T & { cr: number } {
    return u.cr !== null && u.cr !== undefined;
}

type RatingRules = Pick<RuleSystemDefinition, 'progression'>;

export function unitXp(
    u: { cr?: number | null; xp?: number | null },
    { progression }: RatingRules
): number | null {
    if (u.xp !== null && u.xp !== undefined) return u.xp;

    return hasChallenge(u) ? (progression.unitRating?.xp(u.cr) ?? null) : null;
}

export function bestMentalAbility(
    scores: Record<SpellcastingAbility, number>
): SpellcastingAbility {
    return SPELLCASTING_ABILITIES.reduce<SpellcastingAbility>(
        (best, k) => (scores[k] > scores[best] ? k : best),
        'intelligence'
    );
}

export function monsterSaveDc(
    saveDcBase: number,
    proficiencyBonus: number,
    scores: Record<SpellcastingAbility, number>
): number {
    return (
        saveDcBase +
        proficiencyBonus +
        getAbilityModifier(scores[bestMentalAbility(scores)])
    );
}

export function readSaveProficiencies(raw: unknown): AbilityKey[] {
    return Array.isArray(raw) ? raw.filter(isAbilityKey) : [];
}

export function multiattackAbilities(unit: {
    id: string;
    name: string;
    multiattack?: number | null;
}): ResolvedAbility[] {
    const extra = (unit.multiattack ?? 1) - 1;

    if (extra < 1) return [];

    return resolveAbilities({ type: 'unit', id: unit.id, name: unit.name }, [
        {
            id: 'multiattack',
            name: 'multiattack',
            label: textRef('abilityText.derived.multiattack', {
                count: extra + 1,
            }),
            trigger: { event: 'passive' },
            effects: [
                { kind: 'modifyStat', stat: 'attacksPerAction', flat: extra },
            ],
        },
    ]);
}

export function monsterSenseAbilities(
    unit: { id: string; name: string; cr?: number | null },
    senses: UnitStatblock['senses']
): ResolvedAbility[] {
    if (!hasChallenge(unit) || !senses) return [];

    return resolveAbilities(
        { type: 'unit', id: unit.id, name: unit.name },
        MONSTER_SENSE_KEYS.flatMap((sense) => {
            const range = senses[sense];

            return typeof range === 'number' && range > 0
                ? [
                      {
                          id: `sense-${sense}`,
                          name: `sense-${sense}`,
                          label: dynamicTextRef(
                              `gameTerms.monster.senses.${sense}`
                          ),
                          trigger: { event: 'passive' as const },
                          effects: [
                              {
                                  kind: 'flag' as const,
                                  flag: 'sense' as const,
                                  sense,
                                  range,
                              },
                          ],
                      },
                  ]
                : [];
        })
    );
}

export function resolveUnitProficiency(
    u: { proficiencyBonus?: number | null; cr?: number | null; level: number },
    system?: RatingRules
): number {
    const given = u.proficiencyBonus;

    if (given) return given;

    const rating = system?.progression.unitRating;

    if (hasChallenge(u) && rating) return rating.bonus(u.cr);

    if (system && !system.progression.proficiency) return 0;

    return given === 0 ? getProficiencyBonus(u.level) : 2;
}
