import type { BattleParticipant } from '@/types/battle';
import type { SettledCheck } from '@/types/battle/checks';

export const pushSettled = (
    p: BattleParticipant,
    settled: SettledCheck
): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        settledChecks: [...(p.battleData.settledChecks ?? []), settled],
    },
});
