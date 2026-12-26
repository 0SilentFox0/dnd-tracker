// Core kit for systems, spells.
export type { SpellCardSource } from '@/lib/utils/spells/card-model';
export { spellCardModel } from '@/lib/utils/spells/card-model';
export { spellDescriptionBody } from '@/lib/utils/spells/description-body';
export {
    groupSpellsBySchool,
    NO_SCHOOL,
} from '@/lib/utils/spells/group-by-school';
export type { MasteryOf, SpellDice } from '@/lib/utils/spells/model/dice';
export { cantripTier } from '@/lib/utils/spells/model/dice';
export {
    asMagicSpell,
    DEFAULT_SPELL_MAGIC,
    isMagicSpell,
    withSpellMagic,
} from '@/lib/utils/spells/model/form';
export { readSpellDefinition } from '@/lib/utils/spells/model/read';
export type { StoredSpellSlots } from '@/lib/utils/spells/slot-keys';
export { slotLevel, slotRestoreOrder } from '@/lib/utils/spells/slot-keys';
