import type { RuleSystemSpellWeight } from '@/lib/utils/rules/systems/types';
import { spellCnOf } from '@/systems/wfrpmagic/rules/cast-test/targets';

export const wfrpSpellWeight: RuleSystemSpellWeight['of'] = (spell, rules) =>
    spellCnOf(spell.casting?.magic, rules) ?? 0;

export const WFRP_SPELL_WEIGHT: RuleSystemSpellWeight = {
    of: wfrpSpellWeight,
    label: 'rest.sheetRoll.difficulty',
    defaultMax: { formula: '(intb + wpb) * 3' },
};
