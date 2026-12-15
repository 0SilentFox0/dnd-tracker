import {
    Brush,
    DoorOpen,
    Eraser,
    Grid2X2,
    Image as ImageIcon,
    Minus,
    Package,
    PaintBucket,
    Palette,
    Pipette,
    Square,
} from 'lucide-react';

import type { EditorMode, EditorPanel } from '@/lib/hooks/battle-maps';

export { panelsForMode } from '@/lib/hooks/battle-maps';

export const TILE_TOOLS = [
    { key: 'brush', icon: Brush },
    { key: 'line', icon: Minus },
    { key: 'rectangle', icon: Square },
    { key: 'fill', icon: PaintBucket },
    { key: 'eraser', icon: Eraser },
    { key: 'picker', icon: Pipette },
] as const;

export const PANEL_ICONS = {
    background: ImageIcon,
    cells: Grid2X2,
    edges: DoorOpen,
    art: Palette,
    objects: Package,
} satisfies Record<EditorPanel, typeof ImageIcon>;

export const MODE_LABEL_KEY = {
    map: 'modes.map',
    art: 'panels.art',
    objects: 'panels.objects',
} as const satisfies Record<EditorMode, string>;
