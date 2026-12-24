'use client';

import { useMemo, useState } from 'react';

import { TILE_BY_ID } from '@/lib/constants/tilesets/catalog';
import { useFogMemory } from '@/lib/hooks/battle/map-tools/useFogMemory';
import type { BattleMapScene } from '@/lib/hooks/battle/scene/useBattleMapScene';
import { fogModeOf, fogViewOf } from '@/lib/utils/battle/fog/participant-visibility';
import { eyesVisibleTo } from '@/lib/utils/battle/fog/sensors';
import { deriveTileCells } from '@/lib/utils/battle/tiles/derive';
import {
    lightHiddenIds,
    lightViewersOf,
} from '@/lib/utils/battle/vision/light-hidden';

export function useBattleMapFog(scene: BattleMapScene) {
    const { map, participants, battle, viewer, fogTool, tileChunks } = scene;

    const [viewAsParticipantId, setViewAsParticipantId] = useState('');

    const [shareVision, setShareVision] = useState(false);

    const fogState = battle.mapState?.fog;

    const fogMode = fogModeOf({ map, fog: fogState });

    const viewAsParticipant = participants.find(
        (participant) => participant.basicInfo.id === viewAsParticipantId
    );

    const viewAsUserId = viewAsParticipant?.basicInfo.controlledBy ?? viewer.userId;

    const isPlayerPreview = viewer.isDM && !!viewAsParticipant;

    const dmEditing = viewer.isDM && !isPlayerPreview;

    const { cols, rows } = map;

    const tileVersion = scene.tileVersion ?? 0;

    const tileBlocksSight = useMemo(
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

    const view = useMemo(
        () =>
            fogViewOf({ map, fog: fogState }, participants, {
                viewerId: viewAsUserId,
                isDM: dmEditing,
                tileBlocksSight,
                shareAllies: shareVision,
            }),
        [map, participants, viewAsUserId, dmEditing, fogState, tileBlocksSight, shareVision]
    );

    const remembers =
        fogMode === 'vision' && (!viewer.isDM || isPlayerPreview);

    const memory = useFogMemory({
        battleId: battle.id,
        viewerId: isPlayerPreview
            ? `dm-preview:${viewAsUserId}`
            : (viewAsUserId ?? 'anonymous'),
        size: { cols, rows },
        visible: view.visible,
        enabled: remembers,
    });

    const explored = useMemo(() => {
        if (fogMode !== 'vision') return view.visible;

        const all = new Set(memory.explored);

        for (const cell of view.visible) all.add(cell);

        return all;
    }, [fogMode, memory.explored, view.visible]);

    const inDark = useMemo(
        () =>
            lightHiddenIds(
                map,
                participants,
                dmEditing
                    ? []
                    : lightViewersOf(participants, [viewAsUserId], shareVision)
            ),
        [map, participants, dmEditing, viewAsUserId, shareVision]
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
