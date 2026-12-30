import type { z } from 'zod';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { mapTerrainSchema } from '@/lib/schemas/battle/battles';
import { applyTerrain, removeSpellZones } from '@/lib/utils/battle/grid';
import {
    applyTerrainCells,
    canonicalCells,
    isSpellCell,
} from '@/lib/utils/battle/map-ops/scene-ops';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleRuleError } from '@/lib/utils/battle/store';
import { REJECT } from '@/lib/utils/battle/store/reject';
import { hasDamageType } from '@/lib/utils/rules/systems/damage-types';

export type MapTerrainBody = z.infer<typeof mapTerrainSchema>;

const REJECTED = REJECT.mapOccupied;

export function mapTerrainMutation(
    ctx: BattleMutationContext,
    body: MapTerrainBody
): MutationResult {
    const map = ctx.meta.map;

    if (!map)
        throw new BattleRuleError('action_rejected', API_ERRORS.BATTLE_NO_MAP);

    const cells = canonicalCells(body.cells);

    const { terrain } = body;

    const base = {
        participants: ctx.participants,
        pending: ctx.pending,
        events: [],
    };

    if (!terrain && body.eraseZone)
        return { ...base, scene: { map: removeSpellZones(map, cells) } };

    if (!terrain)
        return {
            ...base,
            scene: {
                map: applyTerrain(
                    map,
                    cells.filter((k) => !isSpellCell(map.terrain?.[k])),
                    null
                ),
            },
        };

    if (
        terrain.damage &&
        !hasDamageType(ctx.meta.rules.system, terrain.damage.type)
    )
        throw new BattleRuleError('action_rejected', API_ERRORS.INVALID_BODY);

    const painted = applyTerrainCells(
        map,
        ctx.participants,
        cells,
        terrain,
        ctx.scene.round
    );

    if (painted.kept.length === 0)
        throw new BattleRuleError('action_rejected', REJECTED);

    return {
        ...base,
        scene: { map: painted.map },
        ...(painted.skipped.length > 0 && {
            response: { skipped: painted.skipped },
        }),
    };
}
