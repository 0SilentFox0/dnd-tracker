import { type Ruleset } from '@/lib/utils/battle/kit';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import type { SpellcastingInput } from '@/lib/utils/rules/systems/types';
import { SECTION_DEFAULTS } from '@/lib/utils/systems-kit/rules';
import {
    getSpellAttackBonus,
    getSpellSaveDC,
} from '@/systems/d20/rules/magic/formulas';
import { proficiencyForLevel } from '@/systems/d20/rules/proficiency/level';
import type { AbilityKey } from '@/types/characters';

export function spellcastingDerived(
    level: number,
    ability: string | null | undefined,
    scores: Record<AbilityKey, number>,
    formulas: Ruleset['formulas'] = SECTION_DEFAULTS.formulas
): { saveDC: number; attackBonus: number } | null {
    if (!ability || !(ability in scores)) return null;

    const prof = proficiencyForLevel(level, formulas);

    const mod = getAbilityModifier(scores[ability as AbilityKey]);

    return {
        saveDC: getSpellSaveDC(prof, mod, formulas.saveDcBase),
        attackBonus: getSpellAttackBonus(prof, mod),
    };
}

export const d20Spellcasting = ({
    level,
    ability,
    scores,
    rules,
}: SpellcastingInput) =>
    spellcastingDerived(level, ability, scores, rules.formulas);
