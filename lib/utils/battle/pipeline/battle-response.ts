import { PUSHER_DELTA_LIMIT_BYTES } from './limits';
import { publicPending, redactPendingForPlayers } from './public-pending';

import { BattleStatus } from '@/lib/constants/battle';
import { CampaignRole } from '@/lib/constants/campaigns';
import { CONTROLLED_BY_DM } from '@/lib/constants/characters';
import {
    battleChannelName,
    battleDmChannelName,
    userChannelName,
} from '@/lib/pusher/channels';
import {
    type FogContext,
    type FogSight,
    fogSightOfPlayers,
    withoutPosition,
} from '@/lib/utils/battle/fog/participant-visibility';
import { hazardsForPlayers } from '@/lib/utils/battle/fog/unseen-hazards';
import { diffRecord } from '@/lib/utils/battle/grid/record-diff';
import { diffTerrain } from '@/lib/utils/battle/grid/terrain';
import { clientMapOf } from '@/lib/utils/battle/map-storage/persisted-map';
import { reserveOf } from '@/lib/utils/battle/participant/reserve';
import {
    crossesPrepared,
    preparedDeltaForPlayer,
    preparedSceneForPlayer,
} from '@/lib/utils/battle/pipeline/prepared-view';
import type { BattleSceneState, LoadedBattle } from '@/lib/utils/battle/store';
import {
    checkVictoryConditions,
    planHolds,
} from '@/lib/utils/battle/turn/victory';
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
import type {
    BattleRefetchSignal,
    BattleScene,
    ClientBattleDelta,
} from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle-actions';
import type { BattleMapConfig } from '@/types/battle-grid';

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

export interface PusherMessage {
    channel: string;
    event: string;
    payload: unknown;
}

export interface DeltaFog {
    before: FogContext;
    after: FogContext;
    beforeParticipants: BattleParticipant[];
}

export const fogContextOf = (
    meta: Pick<LoadedBattle['meta'], 'map' | 'mapState'>
): FogContext => ({ map: meta.map, fog: meta.mapState?.fog });

/** Sight moves without the map, so the hazards are compared as the players had them and as they have them now. */
function fogFilterScene(
    scene: ClientBattleDelta['scene'],
    fog: DeltaFog,
    sight: { was: FogSight; now: FogSight },
    participants: BattleParticipant[]
): ClientBattleDelta['scene'] {
    const { was, now } = sight;

    const shown = (map: BattleMapConfig) =>
        hazardsForPlayers(map, now.visible, participants);

    if (scene.map !== undefined)
        return { ...scene, map: scene.map && shown(scene.map) };

    const { map: mapBefore } = fog.before;

    const { map: mapAfter } = fog.after;

    if (!mapBefore || !mapAfter) return scene;

    const before = hazardsForPlayers(
        mapBefore,
        was.visible,
        fog.beforeParticipants
    );

    const after = shown(mapAfter);

    if (before === mapBefore && after === mapAfter) return scene;

    return {
        ...scene,
        terrain: diffTerrain(before.terrain, after.terrain) ?? undefined,
        spellZones: diffRecord(before.spellZones, after.spellZones) ?? undefined,
        wallSegments:
            diffRecord(before.wallSegments, after.wallSegments) ?? undefined,
    };
}

function fogFilterDelta(
    full: ClientBattleDelta,
    fog: DeltaFog,
    participants: BattleParticipant[]
): ClientBattleDelta {
    const now = fogSightOfPlayers(fog.after, participants);

    const was = fogSightOfPlayers(fog.before, fog.beforeParticipants);

    const delta = {
        ...full,
        scene:
            full.scene &&
            fogFilterScene(full.scene, fog, { was, now }, participants),
    };

    const hidden = now.hiddenIds;

    const hiddenBefore = was.hiddenIds;

    if (!hidden.size && !hiddenBefore.size) return delta;

    const upsertedIds = new Set(delta.upserted.map((p) => p.basicInfo.id));

    const flipped = participants.filter(
        (p) =>
            hidden.has(p.basicInfo.id) !== hiddenBefore.has(p.basicInfo.id) &&
            !upsertedIds.has(p.basicInfo.id)
    );

    const upserted = [...delta.upserted, ...flipped].map((p) =>
        hidden.has(p.basicInfo.id) ? withoutPosition(p) : p
    );

    const patched = delta.patched?.map((patch) =>
        hidden.has(patch.id) ? withoutPosition(patch) : patch
    );

    const same =
        !flipped.length &&
        upserted.every((p, i) => p === delta.upserted[i]) &&
        (!patched || patched.every((p, i) => p === delta.patched?.[i]));

    return same ? delta : { ...delta, upserted, ...(patched && { patched }) };
}

function fogRedacted(
    participants: BattleParticipant[],
    { hiddenIds: hidden }: FogSight
): BattleParticipant[] {
    if (!hidden.size) return participants;

    return participants.map((p) =>
        hidden.has(p.basicInfo.id) ? withoutPosition(p) : p
    );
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

    const sight = fogSightOfPlayers(fogContextOf(meta), initiativeOrder);

    return {
        ...projectFields(scene, SCENE_FIELDS, {
            participants: [],
            pendingSummons: redactPendingForViewer(
                viewer,
                pendingSummons,
                meta.rules
            ),
            pendingChoice: redactPendingForPlayers(scene.pendingChoice),
            map: playerMap(
                map && hazardsForPlayers(map, sight.visible, initiativeOrder)
            ),
            mapState: mapState && projectFields(mapState, MAP_STATE_FIELDS),
            rules: stripPlayerHiddenRules(meta.rules),
            initiativeOrder: fogRedacted(
                redactParticipantsForViewer(
                    viewer,
                    initiativeOrder,
                    meta.rules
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

    const { entries, changed: logChanged } = redactLogForPlayers(delta.log, {
        participants,
        rules,
    });

    const fogged = fog
        ? fogFilterDelta(delta, fog, participants.map(columnMirror(rules)))
        : delta;

    const { scene } = fogged;

    const upserted = redactParticipantsForViewer(
        viewer,
        fogged.upserted,
        rules
    );

    const patched =
        fogged.patched &&
        redactPatchesForViewer(viewer, fogged.patched, participants, rules);

    const pending =
        delta.pending && redactPendingForViewer(viewer, delta.pending, rules);

    const projected = projectFields(delta, DELTA_FIELDS, {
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
    (Object.keys(full) as (keyof ClientBattleDelta)[]).every(
        (key) =>
            full[key] === projected[key] ||
            // `plan: null` of a battle without a plan is nothing to hide
            JSON.stringify(full[key] ?? null) ===
                JSON.stringify(projected[key] ?? null)
    );

const refetchSignal = (delta: ClientBattleDelta): BattleRefetchSignal => ({
    battleId: delta.battleId,
    version: delta.version,
    refetch: true,
    ...(delta.redacted && { redacted: true as const }),
});

function fitOrRefetch(
    delta: ClientBattleDelta
): ClientBattleDelta | BattleRefetchSignal {
    const fits =
        Buffer.byteLength(JSON.stringify(delta), 'utf8') <=
        PUSHER_DELTA_LIMIT_BYTES;

    return fits ? delta : refetchSignal(delta);
}

export function buildPusherMessages(args: {
    before: BattleSceneState;
    after: BattleSceneState;
    participants: BattleParticipant[];
    rules: Ruleset;
    pending?: BattleParticipant[];
    wasAwaiting?: boolean;
    hold?: boolean;
    delta: ClientBattleDelta;
    fog?: DeltaFog;
}): PusherMessage[] {
    const {
        before,
        after,
        participants,
        rules,
        pending = [],
        wasAwaiting = false,
        hold = false,
        delta,
        fog,
    } = args;

    const channel = battleChannelName(after.id);

    const { delta: redactedDelta, changed } = redactDeltaForPlayers(
        delta,
        participants,
        rules,
        PLAYER_VIEWER,
        fog
    );

    const crossed = crossesPrepared(before, after);

    const publicDelta: ClientBattleDelta =
        changed || crossed ? { ...redactedDelta, redacted: true } : delta;

    const messages: PusherMessage[] = [
        {
            channel,
            event: 'battle-delta',
            payload: crossed
                ? refetchSignal(publicDelta)
                : fitOrRefetch(publicDelta),
        },
    ];

    if (changed || crossed)
        messages.push({
            channel: battleDmChannelName(after.id),
            event: 'battle-delta',
            payload: fitOrRefetch(delta),
        });

    const turnMoved =
        before.round !== after.round ||
        before.turnIndex !== after.turnIndex ||
        before.status !== after.status ||
        wasAwaiting;

    const active = participants[after.turnIndex];

    const awaiting =
        checkVictoryConditions(participants, reserveOf(pending), rules, {
            hold,
        }).awaiting !== null;

    if (
        after.status === BattleStatus.ACTIVE &&
        !awaiting &&
        turnMoved &&
        active &&
        active.basicInfo.controlledBy !== CONTROLLED_BY_DM
    ) {
        messages.push({
            channel: userChannelName(active.basicInfo.controlledBy),
            event: 'turn-started',
            payload: {
                battleId: after.id,
                participantId: active.basicInfo.id,
                participantName: active.basicInfo.name,
            },
        });
    }

    return messages;
}
