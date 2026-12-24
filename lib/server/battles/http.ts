import { NextResponse } from 'next/server';

import {
    admitBattleRecord,
    runGuardedBattleRecordOperation,
} from './record-operation';
import type { BattleRecordPatch } from './record-patch';
import type { RecordOperation } from './record-schemas';
import {
    prepareHttpBattleRecord,
    requireBattleId,
    writeBattleRecord,
} from './record-service';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BATTLE_CHANGED_ONLY_PARAM } from '@/lib/constants/battle-record';
import { BODY_LIMITS } from '@/lib/constants/body-limits';
import { readBattleScene } from '@/lib/server/battles/read-battle';
import { readContentBody } from '@/lib/server/content/read-content-body';
import { sessionDmActor } from '@/lib/utils/api/actor';
import { requireDM } from '@/lib/utils/api/api-auth';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { rateLimitResponse } from '@/lib/utils/api/rate-limit';
import { BattleOperationError } from '@/lib/utils/battle/pipeline/run-battle-mutation';

const RECORD_BODY_BYTES: Partial<Record<RecordOperation, number>> = {
    create: BODY_LIMITS.battleMap,
    patch: BODY_LIMITS.battleMap,
};

export async function battleRecordHttp(
    req: Request,
    campaignId: string,
    operation: RecordOperation,
    battleId?: string
): Promise<NextResponse> {
    try {
        const access = await requireDM(campaignId);

        if (access instanceof NextResponse) return access;

        const actor = sessionDmActor(campaignId, access.userId);

        await admitBattleRecord(actor, operation, battleId);

        const raw = ['delete', 'clear-history'].includes(operation)
            ? {}
            : await readContentBody(
                  req,
                  RECORD_BODY_BYTES[operation],
                  API_ERRORS.ASSISTANT_BAD_REQUEST_BODY
              );

        const prepared = await prepareHttpBattleRecord(
            campaignId,
            operation,
            battleId,
            raw
        );

        const data = await runGuardedBattleRecordOperation(
            actor,
            () =>
                writeBattleRecord(
                    campaignId,
                    operation,
                    battleId,
                    prepared,
                    undefined,
                    true
                ),
            undefined
        );

        if (!('mapChanged' in data)) return NextResponse.json(data);

        const { mapChanged, ...patch } = data;

        const changedOnly = new URL(req.url).searchParams.has(
            BATTLE_CHANGED_ONLY_PARAM
        );

        // the server composes a new map with the edges and cells of its library version
        return changedOnly && !mapChanged
            ? NextResponse.json(patch satisfies BattleRecordPatch)
            : readBattleScene({
                  id: campaignId,
                  battleId: requireBattleId(battleId),
              });
    } catch (error) {
        if (error instanceof BattleOperationError && error.rate)
            return rateLimitResponse(error.rate);

        return handleApiError(error, { action: `battle ${operation}` });
    }
}
