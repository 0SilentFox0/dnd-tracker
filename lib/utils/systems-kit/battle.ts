// Core kit for systems, battle rules.
export { legendaryKindOf } from '@/lib/utils/battle/actions/access';
export { emptyAmmo } from '@/lib/utils/battle/ammo';
export { assertAttackAllowed } from '@/lib/utils/battle/attack/assert-allowed';
export {
    calculateAttackBonus,
    predictAttack,
} from '@/lib/utils/battle/attack/bonus';
export type {
    AttackMathSystem,
    RollMode,
} from '@/lib/utils/battle/attack/bonus-math';
export {
    attackBonusOf,
    attackDiceOf,
} from '@/lib/utils/battle/attack/bonus-math';
export { autoCritsAdjacent } from '@/lib/utils/battle/attack/crit/adjacent-crit';
export { cancelCritIfImmune } from '@/lib/utils/battle/attack/crit/immunity';
export {
    critCatalogOf,
    critRulesOf,
} from '@/lib/utils/battle/attack/crit/rules';
export { defaultAttackAbility } from '@/lib/utils/battle/attack/default-ability';
export { getDisabledAttackKinds } from '@/lib/utils/battle/attack/disabled-attacks';
export { resolveServerAttack } from '@/lib/utils/battle/attack/server-attack';
export { hitChance } from '@/lib/utils/battle/balance/hit-chance';
export { resolveAttackRoll } from '@/lib/utils/battle/common/attack-roll-helpers';
export { rollAttackDamage } from '@/lib/utils/battle/damage/roll-attack';
export {
    canPay,
    economyOf,
    spendOwnAction,
} from '@/lib/utils/battle/economy/access';
export type {
    ActionCost,
    ActionUse,
    EconomyBlock,
    RuleSystemEconomy,
    SpendKind,
} from '@/lib/utils/battle/economy/types';
export { pushAway } from '@/lib/utils/battle/grid/movement/push';
export { lineOfFire } from '@/lib/utils/battle/grid/reach/line-of-fire';
export { attackReachError } from '@/lib/utils/battle/grid/reach/reach-check';
export { modeBlockedText } from '@/lib/utils/battle/modes/server';
export { restrictedActionBlock } from '@/lib/utils/battle/participant/restricted-actions';
export type { EquippedArtifactRow } from '@/lib/utils/battle/participant/sources/extract-artifacts';
export type { SkillRowEntry } from '@/lib/utils/battle/participant/sources/extract-skills';
export { applyResistance } from '@/lib/utils/battle/resistance';
export { markPerTurnSpent } from '@/lib/utils/battle/resistance/reductions';
export { effectCover } from '@/lib/utils/battle/saves/cover';
export type {
    CheckRollInput,
    CheckRollResult,
    CheckSubject,
    D20Mode,
    EffectEndsResult,
    RuleSystemProficiency,
    RuleSystemSaves,
    SaveEndsEntry,
    SaveEndsResult,
    SaveRollInput,
    SaveRollMode,
    SaveRollResult,
    SaveSource,
} from '@/lib/utils/battle/saves/types';
export { noMagic } from '@/lib/utils/battle/spell/none';
export {
    resolveChosenSlot,
    spellNeedsSlot,
    spellSlotKey,
} from '@/lib/utils/battle/spell/source/slot';
export { ruleErrorOf } from '@/lib/utils/battle/store/errors';
export type { NewBattleEvent } from '@/lib/utils/battle/store/types';
