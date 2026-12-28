// Core kit for systems: frequently imported battle/ability/rules helpers.
export type { Locale } from '@/lib/i18n/config';
export {
    type AppMessageKey,
    dynamicTextRef,
    joinLines,
    textRef,
} from '@/lib/i18n/translate/text-ref';
export { translateIssue } from '@/lib/i18n/translate/translate-issue';
export type { Translator } from '@/lib/i18n/translate/translator';
export {
    collectModifiers,
    collectStatDeltas,
    findFlags,
    type ModifierResult,
    statWithModifiers,
} from '@/lib/utils/abilities/engine/core/collect-modifiers';
export { rollDiceBonuses } from '@/lib/utils/abilities/engine/core/dice-bonus';
export {
    castFormulaContext,
    castValueOr,
    freezeCastValues,
} from '@/lib/utils/abilities/engine/core/formula/cast-values';
export { roundsValue } from '@/lib/utils/abilities/engine/core/formula/duration';
export { resolveFlat } from '@/lib/utils/abilities/engine/core/formula/flat';
export type { AbilityVariables } from '@/lib/utils/abilities/engine/core/formula/variables';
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
    resolveDowned,
    runAbilities,
} from '@/lib/utils/abilities/engine/core/run/run-abilities';
export {
    applyRollUses,
    cooldownLeft,
    recordUse,
    type RollModUse,
    withinCountLimits,
    withinLimits,
} from '@/lib/utils/abilities/engine/core/run/usage';
export {
    applyRawDamage,
    dropBreakOnDamage,
} from '@/lib/utils/abilities/engine/effects/hp';
export { countMarks } from '@/lib/utils/abilities/engine/effects/marks';
export { upsertTimedEffect } from '@/lib/utils/abilities/engine/effects/timed-effects';
export {
    abilitiesJson,
    OwnerKind,
    readAbilities,
    skillAbilities,
    withAbilityIssues,
} from '@/lib/utils/abilities/read';
export {
    ABILITY_OPTIONS,
    flagSeg,
    listParams,
    plain,
    PROFICIENCY_OPTIONS,
    SKILL_OPTIONS,
} from '@/lib/utils/abilities/registry/effects/flags/kit';
export type { SystemFlagRows } from '@/lib/utils/abilities/registry/effects/system-flag-row';
export type { SystemEffectRowInput } from '@/lib/utils/abilities/registry/effects/system-row';
export type { EffectApplyInput } from '@/lib/utils/abilities/registry/effects/types';
export {
    type FieldMeta,
    TARGET_FIELD,
} from '@/lib/utils/abilities/registry/fields';
export type { AbilityModule } from '@/lib/utils/abilities/registry/install';
export {
    AbilitiesSchema,
    type Ability,
    type Amount,
    type AnyEffect,
    type ConversionIssue,
    type Effect,
    type StaticEffect,
    type StrikeRiderEffect,
    type Trigger,
} from '@/lib/utils/abilities/schema';
export { castLabel } from '@/lib/utils/abilities/schema/cast-value';
export {
    CONDITION_KEYS,
    type CustomConditionKey,
    isCustomConditionKey,
    type SaveSourceTag,
} from '@/lib/utils/abilities/schema/kinds';
export {
    type AbilityFlowSummary,
    seg,
    type Segment,
} from '@/lib/utils/abilities/segments';
export {
    abilitySummary,
    withAbilitySummary,
} from '@/lib/utils/abilities/summary';
export type {
    ParamDef,
    Recipe,
    RecipeValues,
} from '@/lib/utils/abilities/templates/types';
export { hasShield, wornArmorCategory } from '@/lib/utils/artifacts/worn-armor';
export {
    coreActionsOn,
    sceneActionsOf,
} from '@/lib/utils/battle/actions/access';
export {
    coreTimedKey,
    helpAttackEffect,
    type LabeledEffectInput,
    upsertLabeled,
} from '@/lib/utils/battle/actions/effects';
export { resolveLeaveReach } from '@/lib/utils/battle/actions/leave-reach';
export { actionReason } from '@/lib/utils/battle/actions/reasons';
export type {
    CoreActionAvailability,
    CoreActionDef,
    MovementInput,
    MovementResult,
    RunCoreActionInput,
    RunCoreActionResult,
} from '@/lib/utils/battle/actions/types';
export {
    attackDamageModifier,
    attackRollModifier,
} from '@/lib/utils/battle/attack/ability';
export {
    hasPoolAttack,
    spendFromPool,
    withAttacksLeft,
} from '@/lib/utils/battle/attack/attacks-left';
export {
    forcedRollMode,
    rollModeReasonsOf,
} from '@/lib/utils/battle/attack/bonus-math';
export {
    activeEffectIds,
    consumeAttackEffects,
} from '@/lib/utils/battle/attack/consume-effects';
export { critThresholdOf } from '@/lib/utils/battle/attack/crit/threshold';
export { effectiveAttack } from '@/lib/utils/battle/attack/effective-attack';
export { attackSourceOf } from '@/lib/utils/battle/attack/source';
export {
    type ExtraDpr,
    hitModelHeroStats,
    hitModelUnitStats,
} from '@/lib/utils/battle/balance';
export {
    type CastTag,
    isCastCarried,
    tagFreshEffects,
} from '@/lib/utils/battle/cast-tags';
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
export { abilityRef, effectName } from '@/lib/utils/battle/common/terms';
export { hasTrait } from '@/lib/utils/battle/common/weapon-trait';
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
} from '@/lib/utils/battle/conditions';
export { seesFrightSource } from '@/lib/utils/battle/conditions/frightened';
export {
    asShownCrit,
    critPendingOf,
} from '@/lib/utils/battle/crit-choice/pending';
export type {
    CritPicker,
    CritTrigger,
    RiderOffer,
    RiderPicker,
} from '@/lib/utils/battle/crit-choice/types';
export { applyAnsweredDamage } from '@/lib/utils/battle/damage/answered-damage';
export {
    applyDamageConsequences,
    type DamageConsequencesResult,
    settleStatusChange,
} from '@/lib/utils/battle/damage/consequences';
export {
    clearGuardedDamage,
    isRegenDowned,
    regenerationOf,
    regenKeepsAlive,
    regenSuppressed,
} from '@/lib/utils/battle/damage/regen-guard';
export { stepRow } from '@/lib/utils/battle/damage/rows';
export {
    blockOf,
    canPay,
    economyOf,
    spendOwnAction,
    turnUntouched,
} from '@/lib/utils/battle/economy/access';
export {
    ATTACK_COST,
    secondAttackCost,
} from '@/lib/utils/battle/economy/costs';
export { payMove, reachableMovement } from '@/lib/utils/battle/economy/move';
export { economyRefusal } from '@/lib/utils/battle/economy/refusal';
export type {
    ActionCost,
    ActionUse,
} from '@/lib/utils/battle/economy/types';
export { replaceTerrain } from '@/lib/utils/battle/grid';
export { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
export {
    cellDistance,
    cellKey,
    difficultSet,
    footprint,
    footprintDistance,
    gridOf,
    parseCellKey,
} from '@/lib/utils/battle/grid/geometry';
export {
    baseMovement,
    movementBudget,
} from '@/lib/utils/battle/grid/movement/movement-budget';
export {
    canStand,
    cellsOf,
    footprintSizeOf,
    isOnMap,
    sizeOf,
} from '@/lib/utils/battle/grid/occupancy';
export {
    adjacencyOf,
    isAdjacentInPlay,
    isAdjacentOnMap,
} from '@/lib/utils/battle/grid/reach/adjacency';
export { lineText, logFields, uniqueLines } from '@/lib/utils/battle/log/lines';
export { isHostile } from '@/lib/utils/battle/modes/engine';
export { abilityModOf } from '@/lib/utils/battle/participant/ability-mod';
export { controlledByDm } from '@/lib/utils/battle/participant/control/control-ownership';
export {
    applyMainActionUsed,
    getEffectiveArmorClass,
} from '@/lib/utils/battle/participant/helpers';
export { canInteract } from '@/lib/utils/battle/participant/presence/off-map';
export { sheetScores } from '@/lib/utils/battle/participant/sheet-scores';
export { GRANTED_ATTACK_PREFIX } from '@/lib/utils/battle/participant/sources/granted-attacks';
export { hasEffectMarker } from '@/lib/utils/battle/participant/state';
export type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
export { feetBetween, feetToCells } from '@/lib/utils/battle/reaction/offers';
export { handedOverState } from '@/lib/utils/battle/scene-state';
export { TOUCH_FEET } from '@/lib/utils/battle/spell/numbers/attack-type';
export { upcastSteps } from '@/lib/utils/battle/spell/numbers/upcast';
export { suppressionFilter } from '@/lib/utils/battle/spell/suppress';
export { missileBlockedBy } from '@/lib/utils/battle/spell/zones/missile';
export {
    BattleAccessError,
    battleActionToEvent,
    BattleRuleError,
    dmEvent,
    ruleErrorOf,
    systemEvent,
} from '@/lib/utils/battle/store';
export { REJECT } from '@/lib/utils/battle/store/reject';
export { assertCanAct, enterChangedTurn } from '@/lib/utils/battle/turn';
export { PINNED_INITIATIVE } from '@/lib/utils/battle/turn/initiative/constants';
export type { AttackRollResult } from '@/lib/utils/battle/types/attack';
export { defineContextExt } from '@/lib/utils/battle/types/context-ext';
export type {
    CampaignSpellContext,
    CharacterFromPrisma,
    ExtractedAttack,
} from '@/lib/utils/battle/types/participant';
export { actionPriceText } from '@/lib/utils/battle/view/dock/action-price';
export { sightEnvOf } from '@/lib/utils/battle/vision/light-sources';
export {
    darknessOver,
    hasLightData,
    hasSenseOf,
} from '@/lib/utils/battle/vision/sight';
export type {
    CharacterFormBindings,
    SectionBinding,
    SystemBinding,
} from '@/lib/utils/characters/form/bindings';
export {
    characterBaseHp,
    type HpBreakdownLine,
} from '@/lib/utils/characters/hero-hp';
export { heroInitiativeRange } from '@/lib/utils/characters/initiative-range';
export {
    compactResources,
    currentHp,
    withHp,
} from '@/lib/utils/characters/resources/hp';
export { sheetLineKey } from '@/lib/utils/characters/sheet/line-key';
export {
    abilitiesField,
    ABILITY_ENUM,
    defineSpec,
    type FieldDef,
    jsonField,
    nameField,
    textField,
} from '@/lib/utils/content/import/fields/common';
export { spellGrantFields, spellPoolKey } from '@/lib/utils/items/pools';
export { type Ruleset, RulesetSchema } from '@/lib/utils/rules/schema';
export type { SectionsContribution } from '@/lib/utils/rules/sections';
export { readSpellLists } from '@/lib/utils/spells/lists';
export { attributesOf } from '@/lib/utils/spells/model/attributes';
export {
    type AttributeEntry,
    type CastTargeting,
    SPELL_MAGIC_KINDS,
    type SpellMagic,
    type SpellMagicKind,
} from '@/lib/utils/spells/model/schema';
export {
    bestMentalAbility,
    readSaveProficiencies,
} from '@/lib/utils/units/monster';
export { readUnitSpellcasting } from '@/lib/utils/units/to-unit';
