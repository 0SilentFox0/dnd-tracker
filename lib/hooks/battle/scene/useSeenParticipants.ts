'use client';

import { useCallback, useMemo } from 'react';

import { useModeView } from '@/lib/hooks/battle/modes/useModeView';
import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import { visibleToViewer } from '@/lib/utils/battle/interaction';
import type { BattleParticipant } from '@/types/battle';

/** Whether the viewer may learn where a participant stands; without a map everybody is in plain sight. */
export function useSeenParticipants(): (p: BattleParticipant) => boolean {
    const {
        battle: { map, initiativeOrder: participants, rules },
        viewer,
    } = useBattleSceneData();

    const { view: modeView } = useModeView();

    const seen = useMemo(
        () =>
            map
                ? new Set(
                      visibleToViewer({
                          map,
                          participants,
                          actor: { isDM: viewer.isDM, viewer },
                          modeView,
                          rules,
                      })
                  )
                : null,
        [map, participants, viewer, modeView, rules]
    );

    return useCallback((p) => !seen || seen.has(p), [seen]);
}
