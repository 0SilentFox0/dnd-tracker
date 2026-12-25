// Core kit for the compendium adapters of a system; apart from `index.ts`, so only an import loads it.
export type { Translator } from '@/lib/i18n/translator';
export { derivedTranslator } from '@/lib/server/compendium-import/derived-text';
export {
    canonicalKey,
    nestedId,
    stableJson,
} from '@/lib/server/compendium-import/identity';
export { collectEntryMedia } from '@/lib/server/compendium-import/media/collect';
export {
    mediaIdOf,
    type MediaReason,
    type MediaRef,
} from '@/lib/server/compendium-import/media/types';
export { normalizeMediaUrl } from '@/lib/server/compendium-import/media/url';
export {
    type AdaptedCompendium,
    type AdaptedEntry,
    type Adapter,
    type AdapterContext,
    type AdaptOptions,
    type AssembledRow,
    type CompendiumRef,
    type CompendiumServer,
    type ConditionMarker,
    type CustomConditionRule,
    type Edition,
    type ImportIssue,
    issue,
} from '@/lib/server/compendium-import/types';
export type {
    Ability,
    Effect,
    NonRandomEffect,
} from '@/lib/utils/abilities/schema';
export {
    CUSTOM_CONDITION_KEY_RE,
    isCustomConditionKey,
    isMechanicalConditionKey,
} from '@/lib/utils/abilities/schema/kinds';
export {
    byteLength,
    type Compendium,
    COMPENDIUM_LIMITS,
    CompendiumError,
    type JsonRecord,
    normalized,
} from '@/lib/utils/compendium-import/parse';
export { buildSearchText } from '@/lib/utils/scenario/search-text';
export {
    ADDS_MOD,
    castingFields,
    durationRounds,
    spellEffects,
    type SpellFacts,
    spellHead,
    spellKind,
    spellRange,
    spellResolution,
    spellSide,
    spellTargeting,
    spellUpcast,
    validDice,
} from '@/lib/utils/spells/derive/mechanics';
export { numberWord } from '@/lib/utils/spells/derive/text';
export { parseMaterial } from '@/lib/utils/spells/ingredients/parse-material';
export type {
    ComponentFlags,
    SpellIngredient,
} from '@/lib/utils/spells/ingredients/types';
export type {
    InlineCast,
    SpellDefinition,
    SpellEffect,
    SpellTargetFilter,
    SpellZone,
} from '@/lib/utils/spells/model/schema';
export {
    engineAttackMod,
    multiattackCount,
    withFlat,
} from '@/lib/utils/units/monster-attacks';
export { battleSpeed, coreTrait } from '@/lib/utils/units/monster-core-traits';
