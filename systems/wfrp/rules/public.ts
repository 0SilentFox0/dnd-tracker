// Edition, errors and guards
export { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
export type { WfrpCombatExtensions } from '@/systems/wfrp/rules/combat/extension-types';
export {
    EDITION_PROFILES,
    type EditionProfile,
} from '@/systems/wfrp/rules/edition/profiles';
export { editionOf } from '@/systems/wfrp/rules/edition/read';
export { wfrpExt, type WfrpRulesRef } from '@/systems/wfrp/rules/extensions';
export { isInt, isStr } from '@/systems/wfrp/rules/guards';
export {
    line,
    type LogDescriber,
    num,
} from '@/systems/wfrp/rules/log/describe';

// Slots and the participant state
export {
    ACTION_SLOT,
    PARTICIPANT_STATE,
    SHEET_SLOT,
    type WfrpParticipantState,
} from '@/systems/wfrp/rules/slots';
export { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';

// Characteristics and skills
export {
    bonus,
    skillTarget,
    value,
} from '@/systems/wfrp/rules/characteristics/derive';
export type {
    CharacteristicFold,
    CharacteristicModifiers,
    CharacteristicReader,
    SheetPart,
} from '@/systems/wfrp/rules/characteristics/extension-types';
export { foldCharacteristics } from '@/systems/wfrp/rules/characteristics/fold';
export { keepForeign } from '@/systems/wfrp/rules/characteristics/foreign';
export {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
    type Characteristics,
    DEFAULT_CHARACTERISTICS,
    LEDGER_MAX,
    type LedgerEntry,
    readCharacteristics,
    SKILL_ADVANCE_KEY_RE,
    SPEC_RE,
} from '@/systems/wfrp/rules/characteristics/keys';
export type { SheetWfrpBlock } from '@/systems/wfrp/rules/characteristics/sheet-block';
export {
    parseSkillAdvanceKey,
    SKILL_CATALOG,
    skillAdvanceKey,
    skillDef,
} from '@/systems/wfrp/rules/skills/catalog';

// Species profiles
export {
    APPEARANCE_COLOURS,
    type AppearanceColour,
} from '@/systems/wfrp/rules/species/colours';
export {
    isUsableProfile,
    type SpeciesProfile,
    STAT_FLOOR,
} from '@/systems/wfrp/rules/species/profile';
export {
    parseProfile,
    SpeciesProfileSchema,
} from '@/systems/wfrp/rules/species/schema';

// Talents and the state a spell or a battle leaves pending
export {
    type SpellXpKind,
    WfrpSpellPickSchema,
} from '@/systems/wfrp/rules/abilities/effects-talent';
export {
    AILMENTS_MAX,
    isPendingEmpty,
    mergePending,
    pendingOf,
    type WfrpConditionRule,
    type WfrpPending,
    type WfrpPendingAilment,
} from '@/systems/wfrp/rules/spell-state';
export { WFRP_ADVANCEMENT } from '@/systems/wfrp/rules/talents';

// Percentile tests and tables
export {
    SIGNED_EFFECT_LIMITS,
    SIGNED_EFFECTS_MAX,
} from '@/systems/wfrp/constants/table-effects';
export {
    WfrpAilmentSchema,
    WfrpArmourWearSchema,
    WfrpBackfireSchema,
    WfrpCastVariantSchema,
    WfrpChannelGainSchema,
    WfrpCleanseSchema,
    WfrpCorruptionSchema,
    WfrpCritSchema,
    WfrpDowntimeModSchema,
    type WfrpEffect,
    WfrpSlaySchema,
    WfrpSpellListSchema,
    WfrpSuffocateSchema,
    WfrpTestModSchema,
} from '@/systems/wfrp/rules/ability-effects';
export { resolveModeSources } from '@/systems/wfrp/rules/percentile/advantage';
export type { PercentileCastDetails } from '@/systems/wfrp/rules/percentile/details';
export {
    DIFFICULTY_KEYS,
    DIFFICULTY_SL,
    type DifficultyKey,
} from '@/systems/wfrp/rules/percentile/difficulty';
export {
    BLESSING_OVERCAST,
    type BlessingDimension,
} from '@/systems/wfrp/rules/percentile/fortune/blessing';
export {
    applyFortune,
    type CritBonus,
    forcedOf,
    FORTUNE_INPUT,
    type FortuneInput,
    OVERCAST_DIMENSIONS,
    type OvercastDimension,
    spentFor,
    type WfrpOvercast,
} from '@/systems/wfrp/rules/percentile/fortune/fortune';
export {
    freeRerollOf,
    withoutFreeReroll,
} from '@/systems/wfrp/rules/percentile/fortune/free-reroll';
export { fortunePoolOf } from '@/systems/wfrp/rules/percentile/fortune/temp';
export {
    type PercentileTestResult,
    resolvePercentileTest,
    type SlModel,
    type TestMode,
    type TestOutcome,
} from '@/systems/wfrp/rules/percentile/resolve';
export {
    bonusSlOf,
    combatTestEdge,
    COOL_REF,
    difficultyStepSl,
    FEAR_REF,
    testKeyMatches,
    wfrpTestBonus,
    type WfrpTestRef,
} from '@/systems/wfrp/rules/percentile/test-bonus';
export {
    situationMatches,
    WFRP_TEST_GROUPS,
} from '@/systems/wfrp/rules/percentile/test-groups';
export { unitsSlOf } from '@/systems/wfrp/rules/percentile/units-sl';
export { rollSlot, rowText } from '@/systems/wfrp/rules/tables/resolve';
export { rollTable } from '@/systems/wfrp/rules/tables/roll-table';

// Conditions
export {
    WFRP_CONDITION_KEYS,
    type WfrpConditionKey,
} from '@/systems/wfrp/constants/conditions';
export {
    applyDisarmMarker,
    DISARM_CONDITION,
} from '@/systems/wfrp/rules/combat/maneuvers/disarm-marker';
export {
    applyWfrpCondition,
    applyWfrpConditionTo,
} from '@/systems/wfrp/rules/conditions/apply';
export { isWfrpConditionKey } from '@/systems/wfrp/rules/conditions/catalog';
export {
    conditionLocked,
    withConditionRule,
} from '@/systems/wfrp/rules/conditions/condition-rules';
export { conditionLevel } from '@/systems/wfrp/rules/conditions/levels';
export { reduceWfrpCondition } from '@/systems/wfrp/rules/conditions/reduce';
export {
    selfModes,
    selfSlMod,
    selfTestMod,
} from '@/systems/wfrp/rules/conditions/test-mod';
export { wfrpResistTest } from '@/systems/wfrp/rules/percentile/resist-test';

// Creature traits and talents
export {
    coolTarget,
    isSuccess,
    selfTest,
    willTarget,
} from '@/systems/wfrp/rules/percentile/psych-test';
export { PSYCHOLOGY_PASS_SL } from '@/systems/wfrp/rules/traits/constants';
export { isUndead, targetHasTag } from '@/systems/wfrp/rules/traits/creature';
export { groupLabel, norm } from '@/systems/wfrp/rules/traits/creature-group';
export { grantedApAt } from '@/systems/wfrp/rules/traits/granted-armour';
export {
    isGroupMember,
    isOwnKind,
} from '@/systems/wfrp/rules/traits/group-member';
export type {
    PassionKind,
    PsychologyKind,
} from '@/systems/wfrp/rules/traits/kinds';
export {
    isPsychImmune,
    psychBlocked,
} from '@/systems/wfrp/rules/traits/psych-immune';
export {
    frightensUndead,
    psychologyOf,
    traitEffects,
} from '@/systems/wfrp/rules/traits/read';
export { withFireWounds } from '@/systems/wfrp/rules/traits/regeneration';
export {} from '@/systems/wfrp/rules/traits/size';
export {
    hasTalent,
    hasTalentIn,
    talentCount,
} from '@/systems/wfrp/rules/traits/talents';

// Combat
export { LOCATIONS } from '@/systems/wfrp/rules/combat/constants';
export { healCritWounds } from '@/systems/wfrp/rules/combat/crit/critical';
export { applyWfrpCrit } from '@/systems/wfrp/rules/combat/crit/effect';
export {
    fateLeftOf,
    fateSpendsOn,
} from '@/systems/wfrp/rules/combat/crit/fate';
export { rollCrit } from '@/systems/wfrp/rules/combat/crit/table';
export { computeWfrpDamage } from '@/systems/wfrp/rules/combat/damage/damage';
export { loseWounds } from '@/systems/wfrp/rules/combat/damage/direct-damage';
export {
    asLocation,
    hitLocation,
    sideOf,
} from '@/systems/wfrp/rules/combat/damage/location';
export {
    damageResult,
    damageStep,
    damageSteps,
    wardSaved,
} from '@/systems/wfrp/rules/combat/damage/steps';
export {
    DEFENSIVE_SL,
    defensiveSkillOf,
} from '@/systems/wfrp/rules/combat/defensive';
export { martyrRedirect } from '@/systems/wfrp/rules/combat/martyr';
export {
    hasMomentum,
    loseMomentum,
} from '@/systems/wfrp/rules/combat/momentum';
export {
    apAt,
    armourPenaltyFor,
    nonMetalApAt,
    participantChars,
    participantStats,
    withArmourWear,
} from '@/systems/wfrp/rules/combat/participant';
export {
    isInvisible,
    withoutInvisibility,
} from '@/systems/wfrp/rules/combat/targetable';
export { ARMOUR_SL_PER_AP } from '@/systems/wfrp/rules/equipment/constants';
