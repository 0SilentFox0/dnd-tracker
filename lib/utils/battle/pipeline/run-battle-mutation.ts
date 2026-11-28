import type { ZodType } from 'zod';

import type { PusherMessage } from './battle-response';
import {
    buildPusherMessages,
    type DeltaFog,
    fogContextOf,
    redactDeltaForPlayers,
    toBattleResponse,
    viewerOf,
} from './battle-response';
import { buildClientDelta } from './client-delta';
import { withGrantExpiry } from './grant-expiry';
import { guardTurnOrder } from './turn-order-guard';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BattleStatus } from '@/lib/constants/battle';
import type { Locale } from '@/lib/i18n/config';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import type {
    BATTLE_RATE_LIMITS,
    RateLimitResult,
} from '@/lib/utils/api/rate-limit';
import { controls, currentOf } from '@/lib/utils/battle/common/control';
import { counterPendingOf } from '@/lib/utils/battle/counter/pending';
import {
    modeBlockedText,
    withModeAfterMutation,
    withModeAfterSettle,
} from '@/lib/utils/battle/modes/server';
import { reserveOf } from '@/lib/utils/battle/participant/reserve';
import {
    withoutTimedTerrainOnEnd,
    withPlacement,
    withPlanSettled,
    withVictory,
} from '@/lib/utils/battle/pipeline/post-mutation';
import { evaluatePlan } from '@/lib/utils/battle/plan';
import { applyScenePatch } from '@/lib/utils/battle/scene-state';
import { sweepDeadZones } from '@/lib/utils/battle/spell/zone-triggers';
import type {
    BattleDelta,
    BattleMeta,
    BattleMutationOutcome,
    BattleSceneState,
    BattleWrite,
    LoadedBattle,
} from '@/lib/utils/battle/store';
import {
    BattleAccessError,
    BattleConflictError,
    BattleRuleError,
    eventToBattleAction,
} from '@/lib/utils/battle/store';
import { REJECT } from '@/lib/utils/battle/store/reject';
import {
    checkVictoryConditions,
    planHolds,
} from '@/lib/utils/battle/turn/victory';
import type { BattleKnowledge } from '@/lib/utils/battle/view/knowledge';
import {
    alwaysSeesEnemyStats,
    redactLogForPlayers,
} from '@/lib/utils/battle/view/visibility';
import { rngOf } from '@/lib/utils/common/rng';
import type { BattleScene, ClientBattleDelta } from '@/types/api';
import type { BattleAudioCommand } from '@/types/audio';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';

export { PUSHER_DELTA_LIMIT_BYTES } from './limits';

export const BattleAccess = {
    DM: 'dm',
    CURRENT_CONTROLLER: 'currentController',
    MEMBER: 'member',
} as const;

export type BattleAccess = (typeof BattleAccess)[keyof typeof BattleAccess];

export interface BattleMutationContext {
    scene: BattleSceneState;
    meta: BattleMeta;
    participants: BattleParticipant[];
    pending: BattleParticipant[];
    userId: string;
    isDM: boolean;
    rng?: Rng;
}

export interface MutationResult extends BattleMutationOutcome {
    response?: Record<string, unknown>;
    planAudio?: BattleAudioCommand;
    /** Best-effort follow-up that must run only once the save committed. */
    afterSave?: () => Promise<void>;
}

export interface PipelineDeps {
    getUserId(): Promise<string | null>;
    rateLimit(input: {
        userId: string;
        scope: keyof typeof BATTLE_RATE_LIMITS;
        battleId: string;
    }): Promise<RateLimitResult>;
    loadBattle(args: {
        battleId: string;
        campaignId: string;
        userId: string;
    }): Promise<(LoadedBattle & { isMember: boolean }) | null>;
    saveBattle(
        before: LoadedBattle,
        outcome: BattleMutationOutcome,
        write?: BattleWrite
    ): Promise<BattleDelta>;
    publish(messages: PusherMessage[]): void;
    onLeftActive?(campaignId: string, battleId: string): void;
    planAudio?(
        campaignId: string,
        battleId: string,
        cmd: BattleAudioCommand
    ): Promise<void>;
    afterResponse?(task: () => Promise<void>): void;
    loadRecentEvents(battleId: string, limit: number): Promise<BattleAction[]>;
    loadKnowledge?(battleId: string): Promise<BattleKnowledge>;
    withWrite?<T>(campaignId: string, callback: () => Promise<T>): Promise<T>;
    recheckAccess?(args: {
        battleId: string;
        campaignId: string;
        userId: string;
    }): Promise<{ isMember: boolean; isDM: boolean } | null>;
    rng?: Rng;
    logLocale?(): Promise<Locale>;
}

export interface RunBattleMutationOptions<TBody> {
    params: { id: string; battleId: string; participantId?: string };
    operation?: string;
    access: BattleAccess;
    requireStatus?: BattleStatus | BattleStatus[];
    allowWhileAwaitingDm?: boolean;
    allowWhileCritPending?: boolean;
    schema?: ZodType<TBody>;
    rateLimitScope?: keyof typeof BATTLE_RATE_LIMITS;
    dryRun?: (body: TBody) => boolean;
    respond?: 'battle' | 'wrapped' | 'response';
    includeRecentEvents?: number;
    includeKnowledge?: boolean;
    blockedByMode?: boolean;
    mutate(
        ctx: BattleMutationContext,
        body: TBody
    ): MutationResult | Promise<MutationResult>;
}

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

export class BattleOperationError extends Error {
    constructor(
        readonly status: number,
        message: string,
        readonly issues?: unknown,
        readonly rate?: RateLimitResult
    ) {
        super(message);
        this.name = 'BattleOperationError';
    }
}

export type BattleOperationOutcome = {
    delta: ClientBattleDelta | null;
    version: number;
    response?: Record<string, unknown>;
    preview?: BattleScene & { knowledge?: BattleKnowledge };
};

type PreviewOptions = Pick<
    RunBattleMutationOptions<unknown>,
    'includeRecentEvents' | 'includeKnowledge'
>;

type PreviewDeps = Pick<PipelineDeps, 'loadRecentEvents' | 'loadKnowledge'>;

async function buildScenePreview(
    userId: string,
    loaded: LoadedBattle,
    result: MutationResult,
    options: PreviewOptions,
    deps: PreviewDeps
) {
    const needsKnowledge =
        options.includeKnowledge &&
        !loaded.isDM &&
        !alwaysSeesEnemyStats(loaded.participants, userId);

    const [recent, knowledge] = await Promise.all([
        options.includeRecentEvents
            ? deps.loadRecentEvents(
                  loaded.scene.id,
                  options.includeRecentEvents
              )
            : [],
        needsKnowledge ? deps.loadKnowledge?.(loaded.scene.id) : undefined,
    ]);

    const entries = loaded.isDM
        ? recent
        : redactLogForPlayers(recent, {
              participants: loaded.participants,
              rules: loaded.meta.rules,
          }).entries;

    const battle = toBattleResponse(
        loaded,
        loaded.scene,
        result.participants,
        result.pending,
        { mode: 'full', entries },
        { isDM: loaded.isDM, userId }
    );

    return knowledge ? { ...battle, knowledge } : battle;
}

/** Read path: the normalisations a no-op mutation would get, without a request, rate limit or write. */
export function readScenePreview(
    userId: string,
    loaded: LoadedBattle,
    options: PreviewOptions,
    deps: PreviewDeps
) {
    const unchanged = guardTurnOrder(loaded.scene, loaded.participants, {
        participants: loaded.participants,
        pending: loaded.pending,
        events: [],
    });

    const placed = withPlacement(
        loaded.meta.map,
        {
            status: loaded.scene.status,
            round: loaded.scene.round,
            participants: loaded.participants,
        },
        unchanged,
        false,
        loaded.meta.rules
    );

    return buildScenePreview(
        userId,
        loaded,
        withVictory(
            loaded.scene,
            placed,
            loaded.meta.rules,
            planHolds(loaded.meta.plan)
        ),
        options,
        deps
    );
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
    const direct = schema.safeParse(raw);

    return direct.success ? direct : schema.safeParse(withoutVersion(raw));
}

/** Shared guard/mutation/save pipeline. Errors escape the transaction boundary. */
const PLAN_EDIT_OPERATIONS = new Set(['plan-update', 'plan-resolve']);

const isStartOf = (loaded: LoadedBattle, mutated: MutationResult): boolean =>
    loaded.scene.status === BattleStatus.PREPARED &&
    mutated.scene?.status === BattleStatus.ACTIVE;

/** Rollback restores state, reset empties it, and plan edits must not chain triggers. */
const skipsPlan = (
    operation: string | undefined,
    isDryRun: boolean,
    loaded: LoadedBattle,
    mutated: MutationResult
): boolean =>
    isDryRun ||
    (!!operation && PLAN_EDIT_OPERATIONS.has(operation)) ||
    (!!mutated.history && 'cancelFromSeq' in mutated.history) ||
    (!!mutated.history && !isStartOf(loaded, mutated));

export async function runGuardedBattleOperationCore<TBody>(
    userId: string,
    raw: unknown,
    expectedVersion: number | undefined,
    options: RunBattleMutationOptions<TBody>,
    deps: PipelineDeps,
    write?: BattleWrite
): Promise<BattleOperationOutcome> {
    const { id: campaignId, battleId } = options.params;

    const [rate, loaded] = await Promise.all([
        options.rateLimitScope
            ? deps.rateLimit({
                  userId,
                  scope: options.rateLimitScope,
                  battleId,
              })
            : null,
        deps.loadBattle({ battleId, campaignId, userId }),
    ]);

    if (rate && !rate.allowed)
        throw new BattleOperationError(
            429,
            API_ERRORS.TOO_MANY_REQUESTS,
            undefined,
            rate
        );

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

    const body = parsed.data;

    const { ctx, awaiting, isDryRun } = guardBattleContext(
        userId,
        loaded,
        body,
        expectedVersion,
        options,
        deps.rng
    );

    const mutated = guardTurnOrder(
        loaded.scene,
        loaded.participants,
        await options.mutate(ctx, body),
        options.operation
    );

    const planned = skipsPlan(options.operation, isDryRun, loaded, mutated)
        ? { result: mutated, plan: undefined, effects: {} }
        : evaluatePlan(
              isStartOf(loaded, mutated)
                  ? { participants: [], round: 0, turnIndex: -1 }
                  : {
                        participants: loaded.participants,
                        round: loaded.scene.round,
                        turnIndex: loaded.scene.turnIndex,
                    },
              mutated,
              mutated.scene?.plan !== undefined
                  ? mutated.scene.plan
                  : loaded.meta.plan,
              {
                  round: mutated.scene?.round ?? loaded.scene.round,
                  turnIndex: mutated.scene?.turnIndex ?? loaded.scene.turnIndex,
                  map: loaded.meta.map,
                  rules: loaded.meta.rules,
                  rng: rngOf(ctx),
                  seq: loaded.scene.eventSeq + 1,
                  newId: () => crypto.randomUUID(),
              }
          );

    const withPlan: MutationResult = planned.plan
        ? {
              ...planned.result,
              scene: { ...planned.result.scene, plan: planned.plan },
          }
        : planned.result;

    const currentPlan =
        withPlan.scene?.plan !== undefined
            ? withPlan.scene.plan
            : loaded.meta.plan;

    const mutatedMap =
        withPlan.scene?.map !== undefined
            ? withPlan.scene.map
            : loaded.meta.map;

    const unswept = withPlacement(
        mutatedMap,
        {
            status: loaded.scene.status,
            round: loaded.scene.round,
            participants: loaded.participants,
        },
        withPlan,
        !isDryRun,
        loaded.meta.rules
    );

    const swept = sweepDeadZones(
        mutatedMap,
        unswept.participants,
        loaded.meta.rules
    );

    const map = swept ?? mutatedMap;

    const placed = swept
        ? { ...unswept, scene: { ...unswept.scene, map: swept } }
        : unswept;

    const expired = isDryRun
        ? placed
        : withGrantExpiry(loaded.participants, placed, {
              round: placed.scene?.round ?? loaded.scene.round,
              rules: loaded.meta.rules,
              rng: rngOf(ctx),
              map,
              skip: !!mutated.history,
          });

    const victorious = withVictory(
        loaded.scene,
        isDryRun ? expired : withModeAfterMutation(map, loaded.scene, expired),
        loaded.meta.rules,
        planHolds(currentPlan)
    );

    const settled = isDryRun
        ? victorious
        : withPlanSettled(currentPlan, victorious);

    const ended = isDryRun
        ? settled
        : withoutTimedTerrainOnEnd(map, loaded.scene.status, settled);

    const result = isDryRun
        ? victorious
        : withModeAfterSettle(ended.scene?.map ?? map, loaded.scene, ended);

    if (isDryRun) {
        return {
            delta: null,
            version: loaded.scene.version,
            response: result.response,
            preview: await buildScenePreview(
                userId,
                loaded,
                result,
                options,
                deps
            ),
        };
    }

    const access = deps.recheckAccess
        ? await deps.recheckAccess({ battleId, campaignId, userId })
        : await deps.loadBattle({ battleId, campaignId, userId });

    if (!access?.isMember || access.isDM !== loaded.isDM)
        throw new BattleAccessError(403, API_ERRORS.FORBIDDEN);

    const delta = await deps.saveBattle(loaded, result, write);

    const planAudio = planned.effects.audio ?? mutated.planAudio;

    if (planAudio && deps.planAudio)
        void deps
            .planAudio(campaignId, battleId, planAudio)
            .catch((error) =>
                console.error('[battle-plan] audio command failed', error)
            );

    const { afterSave } = mutated;

    if (afterSave) {
        const task = () =>
            afterSave()
                .catch((error) =>
                    console.error('[battle] after-save hook failed', error)
                );

        if (deps.afterResponse) deps.afterResponse(task);
        else void task();
    }

    const after: BattleSceneState = {
        ...applyScenePatch(loaded.scene, result.scene ?? {}),
        version: delta.version,
        eventSeq: delta.events.at(-1)?.seq ?? loaded.scene.eventSeq,
        turnStartedAt: delta.scene?.turnStartedAt ?? null,
    };

    const entries = delta.events.map((e) => eventToBattleAction(e, battleId));

    const cancelledFrom = !result.history
        ? undefined
        : 'cancelFromSeq' in result.history
          ? result.history.cancelFromSeq
          : 0;

    const knowledge =
        cancelledFrom === undefined
            ? undefined
            : cancelledFrom === 0
              ? {}
              : await deps.loadKnowledge?.(battleId);

    const clientDelta = buildClientDelta({
        before: loaded,
        after,
        participants: result.participants,
        pending: result.pending,
        stored: delta.upserted,
        fullIds: delta.fullIds,
        log: entries,
        cancelledFrom,
        knowledge,
        map: result.scene?.map,
        mapState: result.scene?.mapState,
        mapRef: result.scene?.mapRef,
        plan: result.scene?.plan,
    });

    const fog: DeltaFog = {
        before: fogContextOf(loaded.meta),
        after: fogContextOf({
            map:
                result.scene?.map !== undefined
                    ? result.scene.map
                    : loaded.meta.map,
            mapState:
                result.scene?.mapState !== undefined
                    ? result.scene.mapState
                    : loaded.meta.mapState,
        }),
        beforeParticipants: loaded.participants,
    };

    if (
        loaded.scene.status === BattleStatus.ACTIVE &&
        after.status !== BattleStatus.ACTIVE
    )
        deps.onLeftActive?.(campaignId, battleId);

    deps.publish(
        buildPusherMessages({
            before: loaded.scene,
            after,
            participants: result.participants,
            rules: loaded.meta.rules,
            pending: result.pending,
            wasAwaiting: awaiting !== null,
            hold: planHolds(
                result.scene?.plan !== undefined
                    ? result.scene.plan
                    : loaded.meta.plan
            ),
            delta: clientDelta,
            fog,
        })
    );

    const reply = ctx.isDM
        ? clientDelta
        : redactDeltaForPlayers(
              clientDelta,
              result.participants,
              loaded.meta.rules,
              viewerOf({ userId }, result.participants),
              fog
          ).delta;

    return {
        delta: reply,
        version: clientDelta.version,
        ...(result.response && { response: result.response }),
    };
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
            counterPendingOf(loaded.scene.pendingChoice)
                ? API_ERRORS.COUNTER_WINDOW_OPEN
                : API_ERRORS.CRIT_PENDING
        );
    }

    return { ctx, awaiting, isDryRun };
}
