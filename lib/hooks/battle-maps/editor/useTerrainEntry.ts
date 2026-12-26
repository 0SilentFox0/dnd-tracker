'use client';

import { useTranslations } from 'next-intl';

import { fitsTerrainPainter } from '@/lib/hooks/battle-maps/useTerrainPainter';
import { useConfirm } from '@/lib/hooks/common';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { TerrainScene } from '@/types/maps/terrain';

export interface TerrainEntry {
    /** The map already has painted terrain: its picture, walls and lights change only in the painter. */
    owned: boolean;
    blocked: 'tooLarge' | 'unsaved' | null;
    /** The size of the map changed after it was painted. */
    resized: boolean;
    open(): Promise<void>;
}

/** The way from the map editor into the painter; asks before the first save there would replace art or a picture. */
export function useTerrainEntry({
    map,
    scene,
    hasArt,
    dirty,
    onOpen,
}: {
    map: Pick<BattleMapConfig, 'cols' | 'rows' | 'background'>;
    scene: TerrainScene | null;
    hasArt: boolean;
    /** The painter opens the saved copy and the editor starts over after it, so unsaved edits would be lost. */
    dirty: boolean;
    onOpen(): void;
}): TerrainEntry {
    const t = useTranslations('terrainEntry.replace');

    const confirm = useConfirm();

    const owned = !!scene;

    const replaced = owned ? null : hasArt ? 'art' : map.background ? 'picture' : null;

    const open = async () => {
        const agreed =
            !replaced ||
            (await confirm({
                title: t(`${replaced}.title`),
                description: t(`${replaced}.body`),
                confirmLabel: t(`${replaced}.confirm`),
            }));

        if (agreed) onOpen();
    };

    return {
        owned,
        blocked: !fitsTerrainPainter(map) ? 'tooLarge' : dirty ? 'unsaved' : null,
        resized: !!scene?.battle && (scene.battle.cols !== map.cols || scene.battle.rows !== map.rows),
        open,
    };
}
