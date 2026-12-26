import type { ZodType } from 'zod';

import type {
    BattleMutationContext,
    PipelineDeps,
    RunBattleMutationOptions,
} from './types';
import { BattleAccess, BattleOperationError } from './types';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import { safeParseInput } from '@/lib/utils/api/request/safe-parse-input';
import { hasOpenChecks } from '@/lib/utils/battle/checks/queue';
import { controls, currentOf } from '@/lib/utils/battle/common/control';
import { counterPendingOf } from '@/lib/utils/battle/counter/pending';
import { modeBlockedText } from '@/lib/utils/battle/modes/server';
import { reserveOf } from '@/lib/utils/battle/participant/presence/reserve';
import { reactionPendingOf } from '@/lib/utils/battle/reaction/pending';
import type { LoadedBattle } from '@/lib/utils/battle/store';
import {
    BattleAccessError,
    BattleConflictError,
    BattleRuleError,
} from '@/lib/utils/battle/store';
import { REJECT } from '@/lib/utils/battle/store/reject';
import {
    checkVictoryConditions,
    planHolds,
} from '@/lib/utils/battle/turn/victory/victory';

export function assertAccess(
    access: BattleAccess,
    ctx: BattleMutationContext
): void {
    if (access === BattleAccess.MEMBER || ctx.isDM) return;

    if (access === BattleAccess.DM)
        throw new BattleAccessError(403, API_ERRORS.DM_ONLY);

    if (!controls(ctx, currentOf(ctx))) {
        throw new BattleRuleError(
            'not_your_turn',
            API_ERRORS.BATTLE_NOT_YOUR_TURN
        );
    }
}

/** The version envelope is read by the runner; strict action schemas must not see it. */
export function withoutVersion(raw: unknown): unknown {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
        return raw;

    const { expectedVersion: _version, ...rest } = raw as Record<
        string,
        unknown
    >;

    return rest;
}

/** Schemas that declare expectedVersion see it; strict ones that do not get the body without it. */
function parseBody<TBody>(schema: ZodType<TBody>, raw: unknown) {
    const direct = safeParseInput(schema, raw);

    return direct.success
        ? direct
        : safeParseInput(schema, withoutVersion(raw));
}

/** Membership and body parsing; nothing is mutated yet. */
export async function loadAndParse<TBody>(
    args: {
        userId: string;
        raw: unknown;
        options: RunBattleMutationOptions<TBody>;
    },
    deps: PipelineDeps
) {
    const { userId, raw, options } = args;

    const { id: campaignId, battleId } = options.params;

    const loaded = await deps.loadBattle({ battleId, campaignId, userId });

    if (!loaded) throw new BattleAccessError(404, API_ERRORS.NOT_FOUND);

    if (!loaded.isMember)
        throw new BattleAccessError(403, API_ERRORS.FORBIDDEN);

    const parsed = options.schema
        ? parseBody(options.schema, raw)
        : { success: true as const, data: undefined as TBody };

    if (!parsed.success)
        throw new BattleOperationError(
            400,
            API_ERRORS.INVALID_BODY,
            parsed.error.issues
        );

    return { loaded, body: parsed.data };
}

/** Read-only guards shared by intent preview and execution; never invokes a mutation. */
export function guardBattleContext<TBody>(
    userId: string,
    loaded: LoadedBattle & { isMember: boolean },
    body: TBody,
    expectedVersion: number | undefined,
    options: RunBattleMutationOptions<TBody>,
    rng?: Rng
): {
    ctx: BattleMutationContext;
    awaiting: 'victory' | 'defeat' | null;
    isDryRun: boolean;
} {
    const ctx: BattleMutationContext = {
        scene: loaded.scene,
        meta: loaded.meta,
        participants: loaded.participants,
        pending: loaded.pending,
        userId,
        isDM: loaded.isDM,
        ...(rng && { rng: rng }),
    };

    assertAccess(options.access, ctx);

    if (
        expectedVersion !== undefined &&
        expectedVersion !== loaded.scene.version
    ) {
        throw new BattleConflictError(loaded.scene.version);
    }

    const isDryRun = options.dryRun?.(body) ?? false;

    const awaiting =
        loaded.scene.status === BattleStatus.ACTIVE
            ? checkVictoryConditions(
                  loaded.participants,
                  reserveOf(loaded.pending),
                  loaded.meta.rules,
                  { hold: planHolds(loaded.meta.plan) }
              ).awaiting
            : null;

    const allowed = options.requireStatus
        ? ([] as BattleStatus[]).concat(options.requireStatus)
        : null;

    if (allowed && !allowed.includes(loaded.scene.status)) {
        throw new BattleRuleError('wrong_status', REJECT.wrongStatus, {
            status: loaded.scene.status,
        });
    }

    const blocked = options.blockedByMode
        ? modeBlockedText(loaded.meta.map)
        : null;

    if (blocked && !isDryRun) {
        throw new BattleRuleError('action_rejected', blocked);
    }

    if (awaiting && !options.allowWhileAwaitingDm && !isDryRun) {
        throw new BattleRuleError('awaiting_dm', API_ERRORS.BATTLE_AWAITING_DM);
    }

    if (
        loaded.scene.pendingChoice &&
        !options.allowWhileCritPending &&
        !isDryRun
    ) {
        throw new BattleRuleError(
            'crit_pending',
            counterPendingOf(loaded.scene.pendingChoice) ||
                reactionPendingOf(loaded.scene.pendingChoice)
                ? API_ERRORS.COUNTER_WINDOW_OPEN
                : API_ERRORS.CRIT_PENDING
        );
    }

    if (
        !options.allowWhileCheckPending &&
        !isDryRun &&
        loaded.scene.status === BattleStatus.ACTIVE &&
        hasOpenChecks(loaded.participants)
    ) {
        throw new BattleRuleError('check_pending', API_ERRORS.CHECK_PENDING);
    }

    return { ctx, awaiting, isDryRun };
}
