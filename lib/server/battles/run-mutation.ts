import { NextResponse } from 'next/server';

import { getBattleOperation } from './operations';
import { defaultPipelineDeps } from './pipeline-deps';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { getRequestLocale } from '@/lib/i18n/request-locale';
import { incr, observe } from '@/lib/ops/metrics';
import { battleVersionBodySchema } from '@/lib/schemas/battles';
import { ContentError } from '@/lib/server/content/errors';
import { systemBattleOperation } from '@/lib/server/systems/registry';
import { errorResponse } from '@/lib/utils/api/api-response';
import { rateLimitResponse } from '@/lib/utils/api/rate-limit';
import { readJsonBody } from '@/lib/utils/api/read-json-body';
import { apiErrorJson } from '@/lib/utils/api/translate-error';
import type {
    BattleOperationOutcome,
    PipelineDeps,
    RunBattleMutationOptions,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import {
    admitBattleRequest,
    BattleOperationError,
    runGuardedBattleOperationCore,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import {
    BattleAccessError,
    BattleConflictError,
    BattleRuleError,
} from '@/lib/utils/battle/store';

export type NamedBattleMutationOptions = {
    params: RunBattleMutationOptions<unknown>['params'];
    operation: string;
};

function respondWith(
    mode: 'battle' | 'wrapped' | 'response' | undefined,
    outcome: BattleOperationOutcome
): NextResponse {
    const { preview: battle, response } = outcome;

    if (!battle)
        return NextResponse.json({
            delta: outcome.delta,
            ...(response && { response }),
        });

    if (mode === 'response') return NextResponse.json(response ?? {});

    if (mode === 'wrapped') return NextResponse.json({ battle, ...response });

    return NextResponse.json({ ...battle, ...response });
}

export function battleErrorResponse(err: unknown): NextResponse {
    if (err instanceof BattleOperationError) {
        if (err.rate) return rateLimitResponse(err.rate);

        return apiErrorJson(
            { error: err.message, issues: err.issues },
            { status: err.status }
        );
    }

    if (err instanceof BattleConflictError) {
        incr('battle.conflict');

        return apiErrorJson(
            {
                code: 'conflict',
                error: err.message,
                version: err.currentVersion,
            },
            { status: 409 }
        );
    }

    if (err instanceof BattleAccessError)
        return apiErrorJson({ error: err.message }, { status: err.status });

    if (err instanceof ContentError)
        return apiErrorJson(
            { error: err.message, params: err.params },
            { status: err.status }
        );

    if (err instanceof BattleRuleError) {
        return apiErrorJson(
            { code: err.code, error: err.message, params: err.params },
            { status: 422 }
        );
    }

    console.error('[battle-pipeline] unexpected error', err);

    return apiErrorJson({ error: API_ERRORS.INTERNAL }, { status: 500 });
}

export async function runBattleMutation<TBody>(
    req: Request,
    supplied: RunBattleMutationOptions<TBody> | NamedBattleMutationOptions,
    deps: PipelineDeps = defaultPipelineDeps
): Promise<NextResponse> {
    try {
        const userId = await deps.getUserId();

        if (!userId) throw new BattleAccessError(401, API_ERRORS.UNAUTHORIZED);

        const options =
            'mutate' in supplied
                ? supplied
                : {
                      ...(await getBattleOperation(
                          supplied.operation,
                          supplied.params
                      )),
                      ...supplied,
                  };

        await admitBattleRequest(userId, options, deps);

        const body = await readJsonBody(req, options.maxBodyBytes);

        if (!body.ok && body.reason === 'size')
            throw new BattleOperationError(413, API_ERRORS.BODY_TOO_LARGE);

        // bodiless commands: the schema reports what is missing
        const raw = body.ok ? body.value : undefined;

        const expectedVersion = battleVersionBodySchema.safeParse(raw).data
            ?.expectedVersion;

        const write = {
            logLocale: await (deps.logLocale ?? getRequestLocale)(),
        };

        const op = 'operation' in supplied ? supplied.operation : undefined;

        const run = async () => {
            const startedAt = performance.now();

            try {
                return respondWith(
                    options.respond,
                    await runGuardedBattleOperationCore(
                        userId,
                        raw,
                        expectedVersion,
                        options as RunBattleMutationOptions<unknown>,
                        deps,
                        write
                    )
                );
            } finally {
                if (op)
                    observe('battle.mutation', performance.now() - startedAt, {
                        op,
                    });
            }
        };

        return await (deps.withWrite
            ? deps.withWrite(options.params.id, run)
            : run());
    } catch (err) {
        return battleErrorResponse(err);
    }
}

/** `battles/[battleId]/system/[action]`: only module battle operations; core ones are not reachable here */
export async function runSystemBattleRoute(
    req: Request,
    params: { id: string; battleId: string },
    action: string
): Promise<NextResponse> {
    if (!systemBattleOperation(action))
        return errorResponse(API_ERRORS.BATTLE_UNKNOWN_OPERATION, 404);

    return runBattleMutation(req, { params, operation: action });
}
