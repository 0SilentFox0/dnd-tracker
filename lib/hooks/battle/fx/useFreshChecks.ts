import { useState } from 'react';

import { useModeView } from '@/lib/hooks/battle/modes/useModeView';
import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import type { BattleParticipant } from '@/types/battle';
import type { LastCheck } from '@/types/battle/checks';

export interface FreshCheck {
    participant: BattleParticipant;
    check: LastCheck;
}

const NONE: FreshCheck[] = [];

const checksOf = (participants: readonly BattleParticipant[]): FreshCheck[] =>
    participants.flatMap((participant) => {
        const check = participant.battleData?.lastCheck;

        return check ? [{ participant, check }] : [];
    });

/**
 * The checks rolled while this screen was open: what was there on first load is old news, and a
 * rollback (the log shrinks) brings back rolls that were already played
 */
export function useFreshChecks(): FreshCheck[] {
    const { visible } = useModeView();

    const { battle } = useBattleSceneData();

    const entries = checksOf(battle.initiativeOrder ?? []);

    const logSize = battle.battleLog?.length ?? 0;

    const [state, setState] = useState(() => ({
        logSize,
        seen: new Set(entries.map((e) => e.check.id)),
        fresh: NONE,
    }));

    const unseen = entries.filter((e) => !state.seen.has(e.check.id));

    if (unseen.length > 0 || logSize !== state.logSize) {
        const rolledBack = logSize < state.logSize;

        setState({
            logSize,
            seen: new Set([...state.seen, ...unseen.map((e) => e.check.id)]),
            fresh: rolledBack ? NONE : unseen.length ? unseen : state.fresh,
        });
    }

    return state.fresh.filter((e) => visible(e.participant));
}
