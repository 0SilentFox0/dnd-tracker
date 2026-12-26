import type { ReactNode } from 'react';

import type { WorldTrailsProps } from '../WorldTrails';

import type { WorldTool } from '@/lib/hooks/world';
import type {
    LayerRect,
    MapFocus,
    MapPoint,
    Polygon,
    RevealShape,
    WorldEnemyPin,
    WorldHero,
    WorldMapDetail,
    WorldViewLayer,
} from '@/types/campaign/world';

export interface WorldMapViewProps {
    detail: WorldMapDetail;
    selectedId?: string | null;
    edit?: {
        tool?: WorldTool;
        draft?: MapPoint[];
        snap?: { zones: Polygon[]; enabled: boolean };
    };
    handlers?: {
        onMapClick?(p: MapPoint): void;
        onMapDoubleClick?(p: MapPoint): void;
        onMarkerClick?(id: string): void;
        onMarkerDoubleClick?(id: string): void;
        onMarkerDrag?(id: string, p: MapPoint): void;
        onHeroClick?(id: string): void;
        onEnemyClick?(id: string): void;
        onEnemyDrag?(id: string, p: MapPoint): void;
        onVertexChange?(markerId: string, polygon: Polygon): void;
    };
    layers?: {
        items: WorldViewLayer[];
        hidden: ReadonlySet<string>;
        edit?: {
            layerId: string | null;
            onRectChange(layerId: string, rect: LayerRect): void;
        };
    };
    fog?: { shapes: RevealShape[]; radius: number };
    units?: {
        heroes?: WorldHero[];
        enemies?: WorldEnemyPin[];
        dragHeroes?: {
            onDrop(ids: string[], to: MapPoint): void;
            selected: string[];
        };
    };
    trails?: Omit<WorldTrailsProps, 'zoom'>;
    focus?: MapFocus;
    slots?: {
        overlay?: ReactNode;
        mode?: 'party' | 'own';
        card?: { point: MapPoint; content: ReactNode };
        hint?: ReactNode;
        fullscreen?: { full: boolean; toggle(): void };
    };
    compact?: boolean;
    className?: string;
}
