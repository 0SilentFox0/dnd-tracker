import { textRef } from '@/lib/i18n/text-ref';
import { sitOutReason } from '@/lib/utils/abilities/engine/core/participants';
import {
    systemEntry,
    type SystemEntryEnv,
    type SystemEntryState,
} from '@/lib/utils/battle/turn/system-entry';
import type { BattleParticipant } from '@/types/battle';

export function pushSitOut(
    st: SystemEntryState & { round: number },
    env: SystemEntryEnv,
    p: BattleParticipant
): void {
    const reason = sitOutReason(p, st.round);

    if (!reason) return;

    st.log.push(
        systemEntry(
            st,
            env,
            st.round,
            textRef(
                reason === 'asleep'
                    ? 'battleLog.turn.skipAsleep'
                    : 'battleLog.turn.skipWaking',
                { name: p.basicInfo.name }
            ),
            'skip-asleep',
            [{ participantId: p.basicInfo.id, participantName: p.basicInfo.name }]
        )
    );
}
