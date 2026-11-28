import { BattleStatus } from '@/lib/constants/battle';

export interface IntroInput {
    prevStatus: BattleStatus | null;
    status: BattleStatus;
    round: number;
    actionCount: number;
    seen: boolean;
    fxEnabled: boolean;
    reducedMotion: boolean;
}

export function shouldPlayIntro(i: IntroInput): boolean {
    if (i.seen || !i.fxEnabled || i.reducedMotion) return false;

    if (i.status !== BattleStatus.ACTIVE) return false;

    return (
        i.prevStatus === BattleStatus.PREPARED ||
        (i.prevStatus === null && i.round === 1 && i.actionCount === 0)
    );
}

export const introKey = (battleId: string) => `intro:${battleId}`;
