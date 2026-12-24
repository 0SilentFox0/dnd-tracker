// Core kit for systems: frequently imported battle/ability/rules helpers.
export {
    type AppMessageKey,
    dynamicTextRef,
    joinLines,
    textRef,
} from '@/lib/i18n/text-ref';
export {
    castFormulaContext,
    castValueOr,
    freezeCastValues,
} from '@/lib/utils/abilities/engine/core/cast-values';
export {
    collectModifiers,
    collectStatDeltas,
    findFlags,
    findFlagsMany,
    type ModifierResult,
    statWithModifiers,
} from '@/lib/utils/abilities/engine/core/collect-modifiers';
export { rollDiceBonuses } from '@/lib/utils/abilities/engine/core/dice-bonus';
export { roundsValue } from '@/lib/utils/abilities/engine/core/duration';
export { resolveFlat } from '@/lib/utils/abilities/engine/core/flat';
export {
    findParticipant,
    inPlay,
    isActive,
    isAttackable,
    isDying,
    replaceParticipant,
    resolvedAbilitiesOf,
    updateParticipant,
    withActiveEffects,
    withSelf,
} from '@/lib/utils/abilities/engine/core/participants';
export {
    applyRollUses,
    type RollModUse,
    withinLimits,
} from '@/lib/utils/abilities/engine/core/usage';
export type { AbilityVariables } from '@/lib/utils/abilities/engine/core/variables';
export { applyRawDamage } from '@/lib/utils/abilities/engine/effects/hp';
export { countMarks } from '@/lib/utils/abilities/engine/effects/marks';
export { upsertTimedEffect } from '@/lib/utils/abilities/engine/effects/timed-effects';
export {
    ABILITY_OPTIONS,
    flagSeg,
    listParams,
    plain,
    PROFICIENCY_OPTIONS,
    SKILL_OPTIONS,
} from '@/lib/utils/abilities/registry/effects/flag-kit';
export type { SystemFlagRows } from '@/lib/utils/abilities/registry/effects/system-flag-row';
export type { SystemEffectRowInput } from '@/lib/utils/abilities/registry/effects/system-row';
export {
    type FieldMeta,
    TARGET_FIELD,
} from '@/lib/utils/abilities/registry/fields';
export type { AbilityModule } from '@/lib/utils/abilities/registry/install';
export {
    sameSide,
    type SystemTriggerRows,
} from '@/lib/utils/abilities/registry/trigger-kit';
export {
    AbilitiesSchema,
    type Ability,
    type Amount,
    type AnyEffect,
    type Effect,
    type FlagKey,
    type StaticEffect,
    type StrikeRiderEffect,
    type Trigger,
} from '@/lib/utils/abilities/schema';
export {
    castLabel,
    CastObjectSchema,
    type CastValue,
    CastValueSchema,
    isCastValue,
    withCast,
} from '@/lib/utils/abilities/schema/cast-value';
export { seg, type Segment } from '@/lib/utils/abilities/segments';
export type {
    ParamDef,
    Recipe,
    RecipeValues,
} from '@/lib/utils/abilities/templates/types';
export {
    coreTimedKey,
    helpAttackEffect,
    type LabeledEffectInput,
    upsertLabeled,
} from '@/lib/utils/battle/actions/effects';
export {
    forcedRollMode,
    rollModeReasonsOf,
} from '@/lib/utils/battle/attack/bonus-math';
export { critThresholdOf } from '@/lib/utils/battle/attack/crit-threshold';
export { effectiveAttack } from '@/lib/utils/battle/attack/effective-attack';
export { attackSourceOf } from '@/lib/utils/battle/attack/source';
export {
    type ExtraDpr,
    hitModelHeroStats,
    hitModelUnitStats,
} from '@/lib/utils/battle/balance';
export {
    type ActionFlow,
    appendHpChanges,
    applyFlowDamage,
    fireNested,
    getP,
    put,
    settleDowned,
} from '@/lib/utils/battle/common/action-flow';
export { attackKindOf } from '@/lib/utils/battle/common/attack-kind';
export {
    controls,
    currentOf,
    requireActor,
} from '@/lib/utils/battle/common/control';
export { newBattleAction } from '@/lib/utils/battle/common/new-action';
export {
    type ConcentrationTag,
    isCastCarried,
    tagFreshEffects,
} from '@/lib/utils/battle/concentration';
export {
    type ApplyConditionOptions,
    type ApplyConditionResult,
    type ConditionEffectOptions,
    type ConditionKey,
    conditionSourceIds,
    exhaustionLevel,
    type ExhaustionVariant,
    hasCondition,
    PERMANENT_ROUNDS,
    removeEffects,
    syncExhaustion,
} from '@/lib/utils/battle/conditions';
export { seesFrightSource } from '@/lib/utils/battle/conditions/frightened';
export {
    applyDamageConsequences,
    type DamageConsequencesResult,
    settleStatusChange,
} from '@/lib/utils/battle/damage/consequences';
export { stepRow } from '@/lib/utils/battle/damage/rows';
export { replaceTerrain } from '@/lib/utils/battle/grid';
export {
    isAdjacentInPlay,
    isAdjacentOnMap,
} from '@/lib/utils/battle/grid/adjacency';
export { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
export {
    cellKey,
    footprintDistance,
    gridOf,
    parseCellKey,
} from '@/lib/utils/battle/grid/geometry';
export { cellsOf, isOnMap } from '@/lib/utils/battle/grid/occupancy';
export { movementBudget } from '@/lib/utils/battle/grid/path';
export { lineText, logFields, uniqueLines } from '@/lib/utils/battle/log/lines';
export { isHostile } from '@/lib/utils/battle/modes/engine';
export { abilityModOf } from '@/lib/utils/battle/participant/ability-mod';
export { GRANTED_ATTACK_PREFIX } from '@/lib/utils/battle/participant/granted-attacks';
export { applyMainActionUsed } from '@/lib/utils/battle/participant/helpers';
export { canInteract } from '@/lib/utils/battle/participant/off-map';
export { endOwnActionStates } from '@/lib/utils/battle/participant/own-action';
export { sheetScores } from '@/lib/utils/battle/participant/sheet-scores';
export { hasEffectMarker } from '@/lib/utils/battle/participant/state';
export type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
export { feetBetween, feetToCells } from '@/lib/utils/battle/reaction/offers';
export { suppressionFilter } from '@/lib/utils/battle/spell/suppress';
export { missileBlockedBy } from '@/lib/utils/battle/spell/zone-missile';
export {
    BattleAccessError,
    battleActionToEvent,
    BattleRuleError,
    dmEvent,
    rejectAction,
    systemEvent,
} from '@/lib/utils/battle/store';
export { REJECT } from '@/lib/utils/battle/store/reject';
export { enterChangedTurn } from '@/lib/utils/battle/turn';
export { assertCanAct } from '@/lib/utils/battle/turn';
export type {
    CampaignSpellContext,
    CharacterFromPrisma,
    ExtractedAttack,
} from '@/lib/utils/battle/types/participant';
export { lightAt } from '@/lib/utils/battle/vision/light';
export {
    hasLightData,
    hasSenseOf,
    sightEnvOf,
} from '@/lib/utils/battle/vision/sight';
export { readSpellLists } from '@/lib/utils/characters/choices/read';
export {
    abilitiesField,
    ABILITY_ENUM,
    defineSpec,
    type FieldDef,
    jsonField,
    nameField,
    textField,
} from '@/lib/utils/content/import/fields/common';
export { type Ruleset, RulesetSchema } from '@/lib/utils/rules/schema';
export type { SectionsContribution } from '@/lib/utils/rules/sections';
export { attributesOf } from '@/lib/utils/spells/model/attributes';
export type {
    AttributeEntry,
    SpellMagic,
} from '@/lib/utils/spells/model/schema';
