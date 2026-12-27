import type {
    BattleParticipant,
    BattleParticipantActionFlags,
} from '@/types/battle';

export const freshActionFlags = (): BattleParticipantActionFlags => ({
    hasUsedAction: false,
    hasUsedBonusAction: false,
    hasUsedReaction: false,
    hasExtraTurn: false,
});

export const turnUntouched = (p: BattleParticipant): boolean =>
    !p.actionFlags.hasUsedAction && !p.actionFlags.hasUsedBonusAction;
