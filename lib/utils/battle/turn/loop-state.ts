import type { Ruleset } from '@/lib/utils/rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';
import type { BattleMapConfig } from '@/types/battle-grid';

export interface LoopState {
    order: BattleParticipant[];
    index: number;
    round: number;
    map: BattleMapConfig | null;
    log: BattleAction[];
    attempts: number;
    clearedPendingSummons: boolean;
}

export interface LoopEnv {
    battleId: string;
    logBase: number;
    pendingSummons: BattleParticipant[];
    rng: () => number;
    rules: Ruleset;
}
