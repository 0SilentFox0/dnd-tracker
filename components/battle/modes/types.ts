import type { ComponentType, ReactNode } from 'react';

import type { ModeView } from '@/lib/utils/battle/modes';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';
import type { MapArtScene } from '@/types/maps/battle-map';

export interface MapModeUi {
    MapLayers?: ComponentType<{
        map: BattleMapConfig;
        view: ModeView | null;
        rotated: boolean;
        editing: unknown;
    }>;
    MapOverlay?: ComponentType<{
        view: ModeView | null;
        participants: BattleParticipant[];
    }>;
    Toolbar?: ComponentType<{ tools: unknown; tall: boolean }>;
    EditPalette?: ComponentType<{ tools: unknown }>;
    TurnControls?: ComponentType<{ hero: BattleParticipant }>;
    SetupToggle?: ComponentType<{
        checked: boolean;
        onChange: (on: boolean) => void;
    }>;
    SetupPanel?: ComponentType<{
        map: BattleMapConfig;
        onChange: (next: BattleMapConfig) => void;
    }>;
    quickStart?: ComponentType<{ onPick: () => void }>;
    ParticipantMark?: ComponentType<{ className?: string }>;
    SceneProvider?: ComponentType<{ children: ReactNode }>;
    artScene?: (map: BattleMapConfig) => MapArtScene | null;
    /** players see a fixed square window of this many cells, camera locked on their hero */
    playerWindow?: number;
    hidesTerrain: boolean;
}
