import type { BattleSceneStatusSlice } from '@/lib/hooks/battle/scene/useBattleSceneSlices';

export const isSystemActionPending = (
    status: Pick<BattleSceneStatusSlice, 'systemAction'>,
    action: string
): boolean => status.systemAction === action;
