import { NextResponse } from 'next/server';

import {
    admitBattleRecord,
    runGuardedBattleRecordOperation,
} from './record-operation';
import {
    prepareHttpBattleRecord,
    type RecordOperation,
    requireBattleId,
    writeBattleRecord,
} from './record-service';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BODY_LIMITS } from '@/lib/constants/body-limits';
import { readBattleScene } from '@/lib/server/battles/read-battle';
import { ContentError } from '@/lib/server/content/errors';
import { sessionDmActor } from '@/lib/utils/api/actor';
import { requireDM } from '@/lib/utils/api/api-auth';
import { handleApiError } from '@/lib/utils/api/error-handler';
import { rateLimitResponse } from '@/lib/utils/api/rate-limit';
import { readJsonBody } from '@/lib/utils/api/read-json-body';
import { BattleOperationError } from '@/lib/utils/battle/pipeline/run-battle-mutation';

const RECORD_BODY_BYTES: Partial<Record<RecordOperation, number>> = {
    create: BODY_LIMITS.battleMap,
    patch: BODY_LIMITS.battleMap,
};

async function readRecordBody(
    req: Request,
    operation: RecordOperation
): Promise<unknown> {
    const body = await readJsonBody(req, RECORD_BODY_BYTES[operation]);

    if (body.ok) return body.value;

    throw body.reason === 'size'
        ? new ContentError(API_ERRORS.BODY_TOO_LARGE, 413)
        : new ContentError(API_ERRORS.ASSISTANT_BAD_REQUEST_BODY, 400);
}

export async function battleRecordHttp(
    req: Request,
    campaignId: string,
    operation: RecordOperation,
    battleId?: string
): Promise<NextResponse> {
    try {
        const access =
            operation === 'audio'
                ? await requireDM(campaignId)
                : await requireDM(campaignId);

        if (access instanceof NextResponse) return access;

        const actor = sessionDmActor(campaignId, access.userId);

        await admitBattleRecord(actor, operation, battleId);

        const raw = ['delete', 'clear-history'].includes(operation)
            ? {}
            : await readRecordBody(req, operation);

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

        return operation === 'patch'
            ? readBattleScene({
                  id: campaignId,
                  battleId: requireBattleId(battleId),
              })
            : NextResponse.json(data);
    } catch (error) {
        if (error instanceof BattleOperationError && error.rate)
            return rateLimitResponse(error.rate);

        return handleApiError(error, { action: `battle ${operation}` });
    }
}
