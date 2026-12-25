// Core kit for systems, battle: what the UI and the flows read.
export type { TurnGateOutcome } from '@/lib/utils/battle/flows';
export { TURN_SKIP_MS } from '@/lib/utils/battle/flows';
export { lockedRollSource } from '@/lib/utils/battle/flows/attack-flow';
export { parseDieInput } from '@/lib/utils/battle/flows/die-input';
export type { SystemDice, SystemDiceSource } from '@/lib/utils/battle/fx';
export { FX_BADGE_VALUES } from '@/lib/utils/battle/fx';
export { DICE_TOTAL_MS } from '@/lib/utils/battle/fx/dice';
export { percentileDice } from '@/lib/utils/battle/fx/dice/percentile';
export { abilityMaxTargets, assertAbilityTargets, toggleAbilityTarget } from '@/lib/utils/battle/validation/ability-targets';
export { abilityOnMap, bonusTargetCandidates, formatKnownArmorClass, needsBonusTarget, resolveKnownArmorClass, slotLevels } from '@/lib/utils/battle/view';
