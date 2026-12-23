'use client';

import { useMemo, useState } from 'react';

import { TILE_CATALOG } from '@/lib/constants/tilesets/catalog';
import { useFogMemory } from '@/lib/hooks/battle/map-tools/useFogMemory';
import type { BattleMapScene } from '@/lib/hooks/battle/scene/useBattleMapScene';
import { fogModeOf, fogViewOf } from '@/lib/utils/battle/fog/participant-visibility';
import { eyesVisibleTo } from '@/lib/utils/battle/fog/sensors';
import { isFallen } from '@/lib/utils/battle/grid/occupancy';
import { deriveTileCells } from '@/lib/utils/battle/tiles/derive';

const TILE_CATALOG_CELLS = Object.fromEntries(
    TILE_CATALOG.map((tile) => [
        tile.id,
        {
            blocks: tile.blocks,
            blocksSight: tile.blocksSight,
            footprint: tile.footprint,
        },
    ])
);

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
                      TILE_CATALOG_CELLS,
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

    const visibleParticipants = useMemo(
        () =>
            participants.filter((participant) =>
                view.visibleIds.has(participant.basicInfo.id)
            ),
        [participants, view.visibleIds]
    );

    const lightViewers = useMemo(() => {
        if (dmEditing) return [];

        const own = participants.filter(
            (p) => p.basicInfo.controlledBy === viewAsUserId
        );

        const ownIds = new Set(own);

        const sides = new Set(shareVision ? own.map((p) => p.basicInfo.side) : []);

        return participants.filter(
            (p) =>
                !!p.battleData.position &&
                !p.battleData.reserved &&
                !p.battleData.escaped &&
                !isFallen(p) &&
                (ownIds.has(p) || sides.has(p.basicInfo.side))
        );
    }, [participants, dmEditing, viewAsUserId, shareVision]);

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
        lightViewers,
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
