import type { Dispatch, ReactNode, SetStateAction } from 'react';

import type {
    HeroSelection,
    useTrailView,
    useWorldEditorPage,
    useWorldSessions,
    useWorldTravel,
} from '@/lib/hooks/world';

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
