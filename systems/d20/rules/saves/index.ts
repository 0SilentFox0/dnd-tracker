import {
    classProficiencies,
    withGrantedProficiencies,
} from '../proficiency/collect';
import {
    armorHindrance,
    armorPenalty,
    isWeaponProficient,
} from '../proficiency/trained';
import { d20Class } from '../classes/entries';
import { evasionFactor, hasEvasion } from './evasion';
import { resolveSave } from './legendary';
import { bestSaveAbility, rollSave } from './roll-save';
import { rollEffectEnds, rollSaveEnds } from './save-ends';

import type {
    RuleSystemProficiency,
    RuleSystemSaves,
} from '@/lib/utils/systems-kit/battle';

export const D20_SAVES: RuleSystemSaves = {
    threat: { burst: 'dexterity', regurgitate: 'constitution' },
    roll: rollSave,
    modifiers: (p) => p.abilities.modifiers,
    resolve: resolveSave,
    bestAbility: bestSaveAbility,
    evasion: { has: hasEvasion, factor: evasionFactor },
    rollEnds: rollSaveEnds,
    rollEffectEnds,
};

export const D20_PROFICIENCY: RuleSystemProficiency = {
    fromClasses: (classes) =>
        classProficiencies(classes.map((row) => d20Class(row ?? null))),
    withGranted: withGrantedProficiencies,
    bonus: (p) => p.abilities.proficiencyBonus,
    trains: isWeaponProficient,
    armorBlocks: armorPenalty,
    armorHindrance,
};
