import { weaponModifier } from './ability-modifier';
import { d20CasterDice } from './caster-dice';
import { D20_SPELL_RESOURCE } from './resource';
import { d20SpellSaveDc } from './save-dc';
import { d20SpellAttackBonus } from './spell-attack';
import { d20SaveCrit, d20SpellAttackRoll } from './spell-roll';
import { d20Spellcasting } from './spellcasting';

import { upcastSteps } from '@/lib/utils/battle/kit';
import type { RuleSystemMagic } from '@/lib/utils/rules/systems/types';
import { D20_SUSTAIN } from '@/systems/d20/rules/concentration/sustain';
import { isFiveE } from '@/systems/d20/rules/damage/model';

export const D20_MAGIC: RuleSystemMagic = {
    resource: D20_SPELL_RESOURCE,
    attackRoll: d20SpellAttackRoll,
    saveCrit: d20SaveCrit,
    attackDice: 20,
    saveDice: 20,
    sustain: D20_SUSTAIN,
    saveDcBase: (rules) => rules.formulas.saveDcBase,
    saveDc: d20SpellSaveDc,
    upcast: { steps: upcastSteps },
    casterDice: d20CasterDice,
    spellAbilityMod: (caster) =>
        isFiveE(caster) ? weaponModifier(caster) : null,
    spellAttackBonus: d20SpellAttackBonus,
    spellcasting: d20Spellcasting,
};
