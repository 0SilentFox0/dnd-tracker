import { NextResponse } from 'next/server';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { BATTLE_LOG_RECENT_EVENTS, BattleStatus } from '@/lib/constants/battle';
import {
    defaultPipelineDeps,
    defaultReadDeps,
} from '@/lib/server/battles/pipeline-deps';
import { battleErrorResponse } from '@/lib/server/battles/run-mutation';
import {
    type PipelineDeps,
    readScenePreview,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { BattleAccessError } from '@/lib/utils/battle/store';
import {
    type RedactionCtx,
    redactLogForPlayers,
} from '@/lib/utils/battle/view/redaction/visibility';
import { summarizeBattle } from '@/lib/utils/battle/view/summary';
import type {
    BattleEventsPage,
    BattleSummary,
    BattleVersion,
} from '@/types/api';
import type { BattleAction } from '@/types/battle/actions';

type BattleParams = { id: string; battleId: string };

export interface BattleReadDeps {
    getUserId(): Promise<string | null>;
    loadAccess(args: {
        battleId: string;
        campaignId: string;
        userId: string;
    }): Promise<{
        version: number;
        status: BattleStatus;
        isMember: boolean;
        isDM?: boolean;
    } | null>;
    loadEventsBefore(
        battleId: string,
        page: { before: number; limit: number }
    ): Promise<BattleEventsPage>;
    loadAllEvents(battleId: string): Promise<BattleAction[]>;
    loadRedactionCtx(args: {
        battleId: string;
        campaignId: string;
        userId: string;
    }): Promise<RedactionCtx | null>;
}

const canRead = (access: { isMember: boolean }) => access.isMember;

async function authorize(params: BattleParams, deps: BattleReadDeps) {
    const userId = await deps.getUserId();

    if (!userId) throw new BattleAccessError(401, API_ERRORS.UNAUTHORIZED);

    const access = await deps.loadAccess({
        battleId: params.battleId,
        campaignId: params.id,
        userId,
    });

    if (!access) throw new BattleAccessError(404, API_ERRORS.NOT_FOUND);

    if (!canRead(access))
        throw new BattleAccessError(403, API_ERRORS.FORBIDDEN);

    return { ...access, userId };
}

/** The log and the summary of a prepared battle are for the DM only */
async function authorizeHistory(params: BattleParams, deps: BattleReadDeps) {
    const access = await authorize(params, deps);

    if (!access.isDM && access.status === BattleStatus.PREPARED)
        throw new BattleAccessError(403, API_ERRORS.FORBIDDEN);

    return access;
}

/** `b7` is the payload format: raise it when the same version must be sent again. */
const sceneEtag = (version: number, userId: string, isDM: boolean) =>
    `W/"b7-${version}-${isDM ? 'dm' : 'p'}-${userId}"`;

const REVALIDATE_HEADERS = { 'Cache-Control': 'private, no-cache' };

const UNLOCKED_READS = 3;

/** Every battle write raises the version in its transaction: the same version before and after the queries means one state. */
async function loadScene(
    args: Parameters<PipelineDeps['loadBattle']>[0],
    deps: PipelineDeps
) {
    const read = async () => {
        const loaded = await deps.loadBattle(args);

        if (!loaded) throw new BattleAccessError(404, API_ERRORS.NOT_FOUND);

        if (!canRead(loaded))
            throw new BattleAccessError(403, API_ERRORS.FORBIDDEN);

        const scene = await readScenePreview(
            args.userId,
            loaded,
            {
                includeRecentEvents: BATTLE_LOG_RECENT_EVENTS,
                includeKnowledge: true,
            },
            deps
        );

        return { scene, version: loaded.scene.version, isDM: loaded.isDM };
    };

    if (!deps.loadVersion) return read();

    for (let i = 0; i < UNLOCKED_READS; i++) {
        const result = await read();

        if ((await deps.loadVersion(args.battleId)) === result.version)
            return result;
    }

    return deps.withWrite ? deps.withWrite(args.campaignId, read) : read();
}

/** Full scene for a member, as `GET /battles/[battleId]` answers it; the battle page reuses it for the first HTML. A matching `If-None-Match` (battle version + viewer) answers 304 without loading the scene. */
export async function readBattleScene(
    params: BattleParams,
    deps: PipelineDeps = defaultPipelineDeps,
    ifNoneMatch?: string | null,
    readDeps: BattleReadDeps = defaultReadDeps
): Promise<NextResponse> {
    try {
        const userId = await deps.getUserId();

        if (!userId) throw new BattleAccessError(401, API_ERRORS.UNAUTHORIZED);

        const args = {
            battleId: params.battleId,
            campaignId: params.id,
            userId,
        };

        const access = ifNoneMatch ? await readDeps.loadAccess(args) : null;

        if (ifNoneMatch && access?.isMember) {
            const etag = sceneEtag(
                access.version,
                userId,
                Boolean(access.isDM)
            );

            if (ifNoneMatch.split(',').some((t) => t.trim() === etag))
                return new NextResponse(null, {
                    status: 304,
                    headers: { ...REVALIDATE_HEADERS, ETag: etag },
                });
        }

        const denial = access?.isMember
            ? null
            : await deps.memberDenial?.(args);

        if (denial) throw denial;

        const { scene, version, isDM } = await loadScene(args, deps);

        return NextResponse.json(scene, {
            headers: {
                ...REVALIDATE_HEADERS,
                ETag: sceneEtag(version, userId, isDM),
            },
        });
    } catch (err) {
        return battleErrorResponse(err);
    }
}

export async function readBattleVersion(
    params: BattleParams,
    deps: BattleReadDeps = defaultReadDeps
): Promise<NextResponse> {
    try {
        const { version } = await authorize(params, deps);

        return NextResponse.json({ version } satisfies BattleVersion);
    } catch (err) {
        return battleErrorResponse(err);
    }
}

export async function readBattleEvents(
    params: BattleParams,
    page: { before: number; limit: number },
    deps: BattleReadDeps = defaultReadDeps
): Promise<NextResponse> {
    try {
        const { userId, isDM } = await authorizeHistory(params, deps);

        const events = await deps.loadEventsBefore(params.battleId, page);

        if (isDM) return NextResponse.json(events);

        const ctx = await deps.loadRedactionCtx({
            battleId: params.battleId,
            campaignId: params.id,
            userId,
        });

        if (!ctx) throw new BattleAccessError(404, API_ERRORS.NOT_FOUND);

        return NextResponse.json({
            ...events,
            events: redactLogForPlayers(events.events, ctx).entries,
        });
    } catch (err) {
        return battleErrorResponse(err);
    }
}

export async function readBattleSummary(
    params: BattleParams,
    deps: BattleReadDeps = defaultReadDeps
): Promise<NextResponse> {
    try {
        const { userId } = await authorizeHistory(params, deps);

        const [events, ctx] = await Promise.all([
            deps.loadAllEvents(params.battleId),
            deps.loadRedactionCtx({
                battleId: params.battleId,
                campaignId: params.id,
                userId,
            }),
        ]);

        if (!ctx) throw new BattleAccessError(404, API_ERRORS.NOT_FOUND);

        return NextResponse.json(
            summarizeBattle(
                events,
                ctx.participants,
                ctx.rules
            ) satisfies BattleSummary
        );
    } catch (err) {
        return battleErrorResponse(err);
    }
}
