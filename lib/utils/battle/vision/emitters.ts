import type { LightEmitter } from './light';

import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { isActive, isEscaped } from '@/lib/utils/abilities/engine/core/participants';
import { gridOf } from '@/lib/utils/battle/grid/geometry';
import { cellsOf } from '@/lib/utils/battle/grid/occupancy';
import { isOffMap } from '@/lib/utils/battle/participant/off-map';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

export const onMapAndActive = (p: BattleParticipant): boolean =>
    isActive(p) &&
    p.battleData.position !== undefined &&
    !p.battleData.reserved &&
    !isEscaped(p) &&
    !isOffMap(p);

export function lightEmitters(
    participants: BattleParticipant[],
    map: Pick<BattleMapConfig, 'gridType'> | null | undefined
): LightEmitter[] {
    const grid = gridOf(map);

    return participants.flatMap((p) => {
        if (!onMapAndActive(p)) return [];

        const cells = cellsOf(p, grid);

        return collectModifiers(participants, p.basicInfo.id, {
            systemKind: 'emitLight',
        }).entries.flatMap(({ effect }) =>
            effect?.kind === 'emitLight'
                ? [{ cells, bright: effect.bright, dim: effect.dim }]
                : []
        );
    });
}

const mentionsInLight = (condition: unknown) =>
    JSON.stringify(condition ?? null).includes('"inLight"');

/** Emitters for condition evaluation; computed only when the condition reads light. */
export function emittersFor(
    condition: unknown,
    participants: BattleParticipant[],
    map: Pick<BattleMapConfig, 'gridType'> | null | undefined
): { emitters?: LightEmitter[] } {
    return map && mentionsInLight(condition)
        ? { emitters: lightEmitters(participants, map) }
        : {};
}
