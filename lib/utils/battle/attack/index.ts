export type { AttackResult, AttackRollResult } from '../types/attack';
export type { RollMode, RollModeReasons } from './bonus';
export {
    calculateAttackBonus,
    forcedRollMode,
    hasAdvantage,
    hasDisadvantage,
    predictAttack,
    rollModeReasons,
} from './bonus';
export type { ProcessAttackParams, ProcessAttackResult } from './process';
export { processAttack } from './process';
export { applyCriticalEffect } from '@/lib/utils/battle/attack/crit/critical';
