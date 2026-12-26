'use client';

import { useMemo, useState } from 'react';

import { TILE_BY_ID } from '@/lib/constants/tilesets/catalog';
import { useFogMemory } from '@/lib/hooks/battle/map-tools/fog/useFogMemory';
import type { BattleMapScene } from '@/lib/hooks/battle/scene/map/useBattleMapScene';
import {
    fogModeOf,
    fogViewOf,
} from '@/lib/utils/battle/fog/participant-visibility';
import { eyesVisibleTo } from '@/lib/utils/battle/fog/sensors';
import { cellFeetOf } from '@/lib/utils/battle/grid/cell-feet';
import {
    controlledByDm,
    type DmIds,
} from '@/lib/utils/battle/participant/control/control-ownership';
import { deriveTileCells } from '@/lib/utils/battle/tiles/derive';
import { lightHiddenIds } from '@/lib/utils/battle/vision/light-hidden';
import type { BattleParticipant } from '@/types/battle';

/** Nobody for a hero the DM plays: its view is the party's, the DM's own creatures stand on both sides */
const playerOf = (p: BattleParticipant, dmUserIds: DmIds) =>
    controlledByDm(p, dmUserIds) ? null : p.basicInfo.controlledBy;

function useTileSight({ map, tileChunks, tileVersion = 0 }: BattleMapScene) {
    const { cols, rows } = map;

    return useMemo(
        () =>
            tileChunks
                ? deriveTileCells(
                      { chunks: tileChunks, cols, rows, version: tileVersion },
                      TILE_BY_ID,
                      { skipUnknown: true }
                  ).blocksSight
                : undefined,
        [tileChunks, cols, rows, tileVersion]
    );
}

export function useBattleMapFog(scene: BattleMapScene) {
    const { map, participants, battle, viewer, fogTool } = scene;

    // `participants` lacks an invisible teammate, whose eyes count as well
    const order = battle.initiativeOrder ?? participants;

    const [viewAsParticipantId, setViewAsParticipantId] = useState('');

    const [shareVision, setShareVision] = useState(false);

    const fogState = battle.mapState?.fog;

    const cellFeet = cellFeetOf(battle.rules);

    const fogMode = fogModeOf({ map, fog: fogState });

    const viewAsParticipant = participants.find(
        (participant) => participant.basicInfo.id === viewAsParticipantId
    );

    const dmUserIds = viewer.dmUserIds ?? null;

    const viewAsUserId = viewAsParticipant
        ? playerOf(viewAsParticipant, dmUserIds)
        : viewer.userId;

    const isPlayerPreview = viewer.isDM && !!viewAsParticipant;

    const dmEditing = viewer.isDM && !isPlayerPreview;

    const { cols, rows } = map;

    const tileBlocksSight = useTileSight(scene);

    const view = useMemo(
        () =>
            fogViewOf({ map, fog: fogState, dmUserIds, cellFeet }, order, {
                viewerId: viewAsUserId,
                isDM: dmEditing,
                tileBlocksSight,
                shareAllies: shareVision,
            }),
        [
            map,
            order,
            viewAsUserId,
            dmUserIds,
            dmEditing,
            fogState,
            tileBlocksSight,
            shareVision,
            cellFeet,
        ]
    );

    const remembers = fogMode === 'vision' && (!viewer.isDM || isPlayerPreview);

    const memory = useFogMemory({
        battleId: battle.id,
        viewerId: isPlayerPreview
            ? `dm-preview:${viewAsUserId}`
            : (viewAsUserId ?? 'anonymous'),
        size: { cols, rows },
        visible: view.visible,
        enabled: remembers,
    });

    const explored = useMemo(
        () =>
            fogMode === 'vision'
                ? new Set([...memory.explored, ...view.visible])
                : view.visible,
        [fogMode, memory.explored, view.visible]
    );

    const inDark = useMemo(
        () =>
            lightHiddenIds(
                map,
                order,
                dmEditing
                    ? null
                    : {
                          userIds: [viewAsUserId],
                          shareAllies: shareVision,
                          dmUserIds,
                      },
                cellFeet
            ),
        [map, order, dmEditing, viewAsUserId, dmUserIds, shareVision, cellFeet]
    );

    const visibleParticipants = useMemo(
        () =>
            participants.filter(
                ({ basicInfo: { id } }) =>
                    view.visibleIds.has(id) && !inDark.has(id)
            ),
        [participants, view.visibleIds, inDark]
    );

    const sensors = useMemo(
        () => eyesVisibleTo(map, participants, viewer),
        [map, participants, viewer]
    );

    const editing = useMemo(
        () => ({
            mode: fogMode,
            revealed: fogState?.revealed ?? [],
            visible: view.visible,
            explored,
            dmEditing,
            sensors,
            active: fogTool?.active ?? false,
            brush: fogTool?.brush ?? ('brush' as const),
            onStroke: fogTool?.applyCells ?? (() => undefined),
        }),
        [fogMode, fogState, view.visible, explored, dmEditing, sensors, fogTool]
    );

    return {
        mode: fogMode,
        visibleParticipants,
        editing,
        preview: {
            participantId: viewAsParticipantId,
            setParticipantId: setViewAsParticipantId,
            isPlayer: isPlayerPreview,
        },
        share: { on: shareVision, set: setShareVision },
        memory: { remember: memory.remember, set: memory.setRemember },
        showRemember: remembers,
    };
}
