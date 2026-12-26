'use client';

import { useMemo } from 'react';

import { carriedLights } from '@/lib/utils/battle/vision/emitter-lights';
import type { LightEmitter } from '@/lib/utils/battle/vision/light';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, MapLight } from '@/types/battle/grid';

const NONE: MapLight[] = [];

/** Same content, same reference: HP/flag deltas must not rebuild the lighting polygons. */
export function useCarriedLights(
    participants: BattleParticipant[],
    emitters: LightEmitter[],
    map: Pick<BattleMapConfig, 'gridType'>,
    cellFeet: number | undefined
): MapLight[] {
    const { gridType } = map;

    const serialized = useMemo(
        () =>
            JSON.stringify(
                carriedLights(participants, emitters, { gridType }, cellFeet)
            ),
        [participants, emitters, gridType, cellFeet]
    );

    return useMemo(
        () =>
            serialized === '[]' ? NONE : (JSON.parse(serialized) as MapLight[]),
        [serialized]
    );
}
