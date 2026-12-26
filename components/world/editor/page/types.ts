import type { Dispatch, ReactNode, SetStateAction } from 'react';

import type {
    HeroSelection,
    useTrailView,
    useWorldEditorPage,
    useWorldSessions,
    useWorldTravel,
} from '@/lib/hooks/world';
import type { useWorldHudGrid, useWorldLists } from '@/lib/hooks/world';

export interface EditorPage {
    campaignId: string;
    campaignName: string;
    mapId: string | null;
    isDesktop: boolean;
    editor: ReturnType<typeof useWorldEditorPage>;
    trail: ReturnType<typeof useTrailView>;
    heroSelection: HeroSelection;
    sessions: ReturnType<typeof useWorldSessions>;
    travel: ReturnType<typeof useWorldTravel>['travel'];
    travelPanel: { open: boolean; set: Dispatch<SetStateAction<boolean>> };
}

/** Nodes shared between the desktop side panels and the mobile dialogs. */
export interface EditorParts {
    mapTree: ReactNode;
    layersPanel: ReactNode;
    panel: ReactNode;
    bubble: ReactNode;
    enemyCard: ReactNode;
    trailBubble: ReactNode;
}

export interface EditorFlags {
    treeShown: boolean;
    layersShown: boolean;
    detailsOpen: boolean;
}

/** The map area's grid and what the screen shares with it */
export type EditorHud = ReturnType<typeof useWorldHudGrid> & {
    lists: ReturnType<typeof useWorldLists>;
    /** in the grid an open list takes the place of «Where to next» */
    listsShown: boolean;
    onDemandClose(id: 'places' | 'work'): void;
};
