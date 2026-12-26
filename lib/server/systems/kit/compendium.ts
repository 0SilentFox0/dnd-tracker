// Core kit for the compendium adapters of a system; apart from `index.ts`, so only an import loads it.
export { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/config';
export { runtimeTranslator } from '@/lib/i18n/translate/runtime-translator';
export type { Translator } from '@/lib/i18n/translate/translator';
export {
    mediaIdOf,
    type MediaReason,
    type MediaRef,
} from '@/lib/server/compendium-import/media/types';
export { MEDIA_LIMITS } from '@/lib/server/compendium-import/media/types';
export {
    canonicalKey,
    nestedId,
    stableJson,
} from '@/lib/server/compendium-import/plan/identity';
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
    type TargetKind,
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
    type ComponentFlags,
    defaultFocus,
    type SpellIngredient,
} from '@/lib/utils/spells/ingredients/types';
export type {
    InlineCast,
    SpellCastingTime,
    SpellCost,
    SpellDefinition,
    SpellEffect,
    SpellResolution,
    SpellTargetFilter,
    SpellTargeting,
    SpellZone,
} from '@/lib/utils/spells/model/schema';
