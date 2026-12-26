import type { Prisma } from '@prisma/client';

import { schemaDiceInput, withServerBattleDice } from './dice';
import { assertWriteScope } from './guards';
import { defaultPipelineDeps, scopedPipelineDeps } from './pipeline-deps';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/config';
import { resultLabel } from '@/lib/server/assistant/result-labels';
import type {
    ActionExecutionContext,
    ActionResult,
} from '@/lib/server/assistant/types';
import { getBattleOperation } from '@/lib/server/battles/operations/operations';
import {
    admitBattleRecord,
    runGuardedBattleRecordOperation,
} from '@/lib/server/battles/record/operation';
import type { RecordOperation } from '@/lib/server/battles/record/schemas';
import {
    battleRecord,
    writeBattleRecord,
} from '@/lib/server/battles/record/service';
import { ContentError } from '@/lib/server/content/errors';
import {
    currentContentWrite,
    runContentWriteContext,
} from '@/lib/server/content/write-context';
import type { Actor } from '@/lib/utils/api/access/actor';
import { needFailure } from '@/lib/utils/api/access/need';
import {
    admitBattleRequest,
    BattleOperationError,
    type PipelineDeps,
    runGuardedBattleOperationCore,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import {
    BattleAccessError,
    BattleConflictError,
    BattleRuleError,
} from '@/lib/utils/battle/store';

export type BattleOperationCommand = {
    operation: string;
    battleId: string;
    input: unknown;
    expectedVersion: number;
    serverDice?: boolean;
};

const RECORD_OPERATIONS = [
    'create',
    'patch',
    'delete',
    'clear-history',
    'audio',
];

function runRecordOperation(
    actor: Actor,
    command: BattleOperationCommand,
    input: Record<string, unknown>,
    locale: Locale,
    execution?: ActionExecutionContext
) {
    return runGuardedBattleRecordOperation(
        actor,
        async () => {
            if (!['create', 'clear-history'].includes(command.operation)) {
                const row = await battleRecord(
                    actor.campaignId,
                    command.battleId
                );

                if (row.version !== command.expectedVersion)
                    throw new ContentError(
                        API_ERRORS.BATTLE_CHANGED_PREVIEW_AGAIN,
                        409
                    );
            }

            const data = await writeBattleRecord(
                actor.campaignId,
                command.operation as RecordOperation,
                command.battleId,
                input,
                execution
            );

            const battleId =
                command.operation === 'create' && 'id' in data
                    ? data.id
                    : command.battleId;

            return {
                data: {
                    operation: command.operation,
                    battleId,
                    ...('version' in data ? { version: data.version } : {}),
                } as Prisma.JsonValue,
                affected: [
                    {
                        domain: 'battles',
                        id: battleId || actor.campaignId,
                        name: resultLabel(locale, 'battle'),
                    },
                ],
                warnings: [],
            };
        },
        execution
    );
}

function pipelineDepsFor(
    execution: ActionExecutionContext | undefined,
    injectedDeps: PipelineDeps | undefined
): PipelineDeps {
    const base =
        injectedDeps ??
        (execution ? scopedPipelineDeps(execution.db) : defaultPipelineDeps);

    return execution
        ? {
              ...base,
              publish: (messages) =>
                  execution.afterCommit({
                      key: `${execution.intentId}:battle-publish`,
                      kind: 'publish',
                      payload: JSON.parse(
                          JSON.stringify({ battleMessages: messages })
                      ) as Prisma.JsonValue,
                  }),
              onLeftActive: (campaignId, battleId) =>
                  execution.afterCommit({
                      key: `${execution.intentId}:battle-left-active`,
                      kind: 'invalidate',
                      payload: { campaignId, battleId, battleLeftActive: true },
                  }),
          }
        : base;
}

export function throwAsContentError(error: unknown): never {
    if (error instanceof BattleConflictError)
        throw Object.assign(new ContentError(error.message, 409), {
            code: 'conflict',
            currentVersion: error.currentVersion,
        });

    if (error instanceof BattleRuleError)
        throw Object.assign(
            new ContentError(error.message, 422, undefined, error.params),
            { code: error.code }
        );

    if (error instanceof BattleOperationError)
        throw new ContentError(error.message, error.status);

    throw error;
}

/** Internal actor entry point; catalog/transport registration belongs to T14. */
export async function executeBattleOperation(
    actor: Actor,
    command: BattleOperationCommand,
    execution?: ActionExecutionContext,
    injectedDeps?: PipelineDeps
): Promise<ActionResult> {
    const failure = needFailure(actor, {
        access: 'member',
        scope: 'battles:write',
    });

    if (failure) throw new BattleAccessError(403, failure);

    if (
        !Number.isInteger(command.expectedVersion) ||
        command.expectedVersion < 0
    )
        throw new ContentError(API_ERRORS.BATTLE_VERSION_REQUIRED, 400);

    assertWriteScope(actor, execution);

    const locale = execution?.caller.locale ?? DEFAULT_LOCALE;

    const input =
        command.input && typeof command.input === 'object'
            ? (command.input as Record<string, unknown>)
            : {};

    // An open write scope means its owner admitted the request before taking the lock
    const admitted = !!currentContentWrite();

    if (RECORD_OPERATIONS.includes(command.operation)) {
        if (!admitted)
            await admitBattleRecord(
                actor,
                command.operation,
                command.battleId
            ).catch(throwAsContentError);

        return runRecordOperation(actor, command, input, locale, execution);
    }

    const params = {
        id: actor.campaignId,
        battleId: command.battleId,
        ...(typeof input.participantId === 'string' && {
            participantId: input.participantId,
        }),
    };

    let options = {
        ...(await getBattleOperation(command.operation, params)),
        params,
        operation: command.operation,
    };

    if (command.serverDice)
        options = {
            ...options,
            ...withServerBattleDice(command.operation, options),
        };

    const deps = pipelineDepsFor(execution, injectedDeps);

    if (!admitted)
        await admitBattleRequest(actor.userId, options, deps).catch(
            throwAsContentError
        );

    const run = async (): Promise<ActionResult> => {
        const outcome = await runGuardedBattleOperationCore(
            actor.userId,
            schemaDiceInput(command.operation, input, !!command.serverDice),
            command.expectedVersion,
            options,
            deps,
            { logLocale: locale }
        ).catch(throwAsContentError);

        return {
            data: {
                operation: command.operation,
                battleId: command.battleId,
                version: outcome.version,
            },
            affected: [
                {
                    domain: 'battles',
                    id: command.battleId,
                    name: resultLabel(locale, 'battle'),
                },
            ],
            warnings: [],
        };
    };

    if (execution)
        return runContentWriteContext(actor.campaignId, execution.db, run);

    return deps.withWrite ? deps.withWrite(actor.campaignId, run) : run();
}
