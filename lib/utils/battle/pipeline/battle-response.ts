import {
    type DeltaFog,
    fogContextOf,
    fogFilterDelta,
    fogRedacted,
    unseenCellsOf,
} from './fog-filter';
import { publicPending, redactPendingForPlayers } from './public-pending';

import { BattleStatus } from '@/lib/constants/battle';
import { CampaignRole } from '@/lib/constants/campaigns';
import { partySightOf } from '@/lib/utils/battle/fog/party-sight';
import { hazardsForPlayers } from '@/lib/utils/battle/fog/unseen-hazards';
import { clientMapOf } from '@/lib/utils/battle/map-storage/persisted-map';
import { withoutDmIds } from '@/lib/utils/battle/participant/control-ownership';
import {
    preparedDeltaForPlayer,
    preparedSceneForPlayer,
} from '@/lib/utils/battle/pipeline/prepared-view';
import type { BattleSceneState, LoadedBattle } from '@/lib/utils/battle/store';
import { planHolds } from '@/lib/utils/battle/turn/victory';
import { projectFields } from '@/lib/utils/battle/view/field-rules';
import {
    DELTA_FIELDS,
    DELTA_SCENE_FIELDS,
    MAP_STATE_DELTA_FIELDS,
    MAP_STATE_FIELDS,
    playerMap,
    SCENE_FIELDS,
} from '@/lib/utils/battle/view/player-fields';
import {
    redactParticipantsForViewer,
    redactPatchesForViewer,
    redactPendingForViewer,
} from '@/lib/utils/battle/view/redact-participants';
import {
    alwaysSeesEnemyStats,
    PLAYER_VIEWER,
    redactLogForPlayers,
    type Viewer,
} from '@/lib/utils/battle/view/visibility';
import { stripPlayerHiddenRules } from '@/lib/utils/rules/player-hidden';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { columnMirror } from '@/lib/utils/rules/systems/participant-columns';
import type { BattleScene, ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';

export interface BattleResponseView {
    isDM?: boolean;
    userId?: string;
}

export function viewerOf(
    view: BattleResponseView,
    participants: BattleParticipant[]
): Viewer {
    const { userId = null } = view;

    return {
        userId,
        isDM: Boolean(view.isDM),
        readOnly: true,
        canSeeEnemyHp:
            userId !== null && alwaysSeesEnemyStats(participants, userId),
    };
}

export function toBattleResponse(
    loaded: Pick<LoadedBattle, 'meta'>,
    scene: BattleSceneState,
    participants: BattleParticipant[],
    pending: BattleParticipant[],
    log: {
        mode: 'append' | 'full';
        entries: BattleAction[];
        cancelledFrom?: number;
    },
    view?: BattleResponseView
): BattleScene {
    const { meta } = loaded;

    const player = view && !view.isDM;

    if (player && scene.status === BattleStatus.PREPARED)
        return preparedSceneForPlayer(scene, meta);

    const mirror = columnMirror(meta.rules);

    const full: BattleScene = {
        id: scene.id,
        campaignId: scene.campaignId,
        name: meta.name,
        description: meta.description ?? undefined,
        status: scene.status,
        participants: scene.status === BattleStatus.PREPARED ? meta.setup : [],
        currentRound: scene.round,
        currentTurnIndex: scene.turnIndex,
        initiativeOrder: participants.map(mirror),
        pendingSummons: pending.map(mirror),
        pendingChoice: publicPending(scene.pendingChoice),
        ...(scene.sceneState && { system: scene.sceneState }),
        map: clientMapOf(meta),
        ...(meta.mapRef && { mapRef: meta.mapRef }),
        ...(meta.mapState && { mapState: meta.mapState }),
        audio: meta.audio ?? null,
        ...(view?.isDM && meta.plan && { plan: meta.plan }),
        ...(view?.isDM && meta.dmUserIds && { dmUserIds: meta.dmUserIds }),
        ...(planHolds(meta.plan) && { planHold: true }),
        rules: meta.rules,
        turnTimerSeconds: meta.turnTimerSeconds ?? null,
        battleLog: log.entries,
        ...(log.mode === 'append' && { battleLogMode: 'append' as const }),
        ...(log.cancelledFrom !== undefined && {
            battleLogCancelledFrom: log.cancelledFrom,
        }),
        version: scene.version,
        createdAt: meta.createdAt.toISOString(),
        startedAt: scene.startedAt?.toISOString(),
        turnStartedAt: scene.turnStartedAt?.toISOString(),
        completedAt: scene.completedAt?.toISOString(),
        campaign: { id: scene.campaignId, friendlyFire: meta.friendlyFire },
        ...(view && {
            isDM: Boolean(view.isDM),
            userRole: view.isDM ? CampaignRole.DM : CampaignRole.PLAYER,
        }),
    };

    return player
        ? sceneForPlayer(full, meta, viewerOf(view, participants))
        : full;
}

function sceneForPlayer(
    scene: BattleScene,
    meta: LoadedBattle['meta'],
    viewer: Viewer
): BattleScene {
    const { initiativeOrder, pendingSummons = [], map, mapState } = scene;

    const fog = fogContextOf(meta);

    const { dmUserIds } = fog;

    const sight = partySightOf(fog, initiativeOrder);

    return {
        ...projectFields(scene, SCENE_FIELDS, {
            participants: [],
            pendingSummons: withoutDmIds(
                redactPendingForViewer(viewer, pendingSummons, meta.rules),
                dmUserIds
            ),
            pendingChoice: redactPendingForPlayers(scene.pendingChoice),
            map: playerMap(
                map &&
                    hazardsForPlayers(
                        map,
                        sight.visible,
                        initiativeOrder,
                        dmUserIds
                    )
            ),
            mapState: mapState && projectFields(mapState, MAP_STATE_FIELDS),
            rules: stripPlayerHiddenRules(meta.rules),
            initiativeOrder: fogRedacted(
                withoutDmIds(
                    redactParticipantsForViewer(
                        viewer,
                        initiativeOrder,
                        meta.rules
                    ),
                    dmUserIds
                ),
                sight
            ),
        }),
        ...(!viewer.canSeeEnemyHp && { redacted: true as const }),
    };
}

export function redactDeltaForPlayers(
    delta: ClientBattleDelta,
    participants: BattleParticipant[],
    rules: Ruleset,
    viewer: Viewer = PLAYER_VIEWER,
    fog?: DeltaFog
): { delta: ClientBattleDelta; changed: boolean } {
    if (viewer.isDM) return { delta, changed: false };

    if (delta.scene?.status === BattleStatus.PREPARED)
        return { delta: preparedDeltaForPlayer(delta), changed: true };

    const mirrored = fog ? participants.map(columnMirror(rules)) : participants;

    const { entries, changed: logChanged } = redactLogForPlayers(delta.log, {
        participants,
        rules,
        ...(fog && { unseenCells: unseenCellsOf(fog, mirrored) }),
    });

    const fogged = fog ? fogFilterDelta(delta, fog, mirrored) : delta;

    const { scene } = fogged;

    const dmUserIds = fog?.after.dmUserIds ?? null;

    const upserted = withoutDmIds(
        redactParticipantsForViewer(viewer, fogged.upserted, rules),
        dmUserIds
    );

    const patched =
        fogged.patched &&
        redactPatchesForViewer(viewer, fogged.patched, participants, rules);

    const pending =
        delta.pending &&
        withoutDmIds(
            redactPendingForViewer(viewer, delta.pending, rules),
            dmUserIds
        );

    // somebody who came into sight or left it has a patch even when the change itself patched nobody
    const projected = projectFields({ ...delta, patched }, DELTA_FIELDS, {
        scene:
            scene &&
            projectFields(scene, DELTA_SCENE_FIELDS, {
                pendingChoice: redactPendingForPlayers(scene.pendingChoice),
                map: playerMap(scene.map),
                mapState:
                    scene.mapState &&
                    projectFields(scene.mapState, MAP_STATE_DELTA_FIELDS),
            }),
        log: logChanged ? entries : delta.log,
        upserted,
        patched,
        pending,
    });

    // a projection that serialises to the same payload leaks nothing and needs no dm twin
    const changed = !sameDeltaPayload(delta, projected);

    return { delta: changed ? projected : delta, changed };
}

const sameDeltaPayload = (
    full: ClientBattleDelta,
    projected: ClientBattleDelta
): boolean =>
    (
        Object.keys({ ...full, ...projected }) as (keyof ClientBattleDelta)[]
    ).every(
        (key) =>
            full[key] === projected[key] ||
            // `plan: null` of a battle without a plan is nothing to hide
            JSON.stringify(full[key] ?? null) ===
                JSON.stringify(projected[key] ?? null)
    );
