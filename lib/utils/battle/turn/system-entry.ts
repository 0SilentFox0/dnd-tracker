import { SYSTEM_ACTOR } from '@/lib/constants/battle';
import { logFields } from '@/lib/utils/battle/log/lines';
import type { BattleAction } from '@/types/battle-actions';
import type { LogLine } from '@/types/text';

export interface SystemEntryState {
    attempts: number;
    log: BattleAction[];
}

export interface SystemEntryEnv {
    battleId: string;
    logBase: number;
}

export function systemEntry(
    st: SystemEntryState,
    env: SystemEntryEnv,
    round: number,
    text: LogLine | LogLine[],
    tag: string,
    targets: BattleAction['targets'] = []
): BattleAction {
    return {
        id: `${tag}-${round}-${Date.now()}-${st.attempts}`,
        battleId: env.battleId,
        round,
        actionIndex: env.logBase + st.log.length,
        timestamp: new Date(),
        ...SYSTEM_ACTOR,
        actionType: 'ability',
        targets,
        actionDetails: {},
        ...logFields(text),
        hpChanges: [],
        isCancelled: false,
        stateBefore: undefined,
    };
}
