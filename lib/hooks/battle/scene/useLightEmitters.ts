'use client';

import { useMemo } from 'react';

import { lightEmitters } from '@/lib/utils/battle/vision/emitters';
import type { LightEmitter } from '@/lib/utils/battle/vision/light';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const NO_EMITTERS: LightEmitter[] = [];

/** Emitters are only needed in non-bright ambient light; the reference stays stable across unrelated participant updates. */
export function useLightEmitters(
    participants: BattleParticipant[],
    map: Pick<BattleMapConfig, 'gridType' | 'ambientLight'>
): LightEmitter[] {
    const dark = !!map.ambientLight && map.ambientLight !== 'bright';

    const serialized = useMemo(
        () =>
            JSON.stringify(dark ? lightEmitters(participants, map) : NO_EMITTERS),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [dark, participants, map.gridType]
    );

    return useMemo(
        () => (dark ? (JSON.parse(serialized) as LightEmitter[]) : NO_EMITTERS),
        [dark, serialized]
    );
}
