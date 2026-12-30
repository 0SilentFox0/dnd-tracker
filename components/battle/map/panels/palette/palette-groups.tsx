import type { ReactNode } from 'react';

import {
    BACKGROUND_ICON,
    type BrushTool,
    EDGE_TOOLS,
    FOG_ICON,
    LIGHT_ICON,
    LOOK_LAMPS_ICON,
    LOOK_PAINT_ICON,
    type LookItemId,
    MOTION_ICON,
    MOVE_COLOR_ICON,
    type PaletteItemId,
    PLACE_ICON,
    TERRAIN_TOOLS,
    UPDATE_ICON,
    WEATHER_ICON,
    ZONE_TOOLS,
} from '../palette-tools';

import type { MapModeUi } from '@/components/battle/modes';
import {
    DrawGroupIcon,
    EdgesGroupIcon,
    EnvironmentGroupIcon,
    LookGroupIcon,
    MapGroupIcon,
    ModeGroupIcon,
    type PaletteIcon,
    PlaceGroupIcon,
} from '@/components/hud/icons/battle/palette';
import type { HudPartId } from '@/lib/constants/battle/hud';
import type { BattleMapScene } from '@/lib/hooks/battle';
import type { DmToolId } from '@/lib/utils/battle/dm-tools';

export type PaletteGroupId = HudPartId<'palette'>;

/** The groups in the stored order; a hidden one shows while its tool is in hand,
 *  and all of them when this map has none of the visible ones */
export function shownGroups<T extends { id: PaletteGroupId; active?: boolean }>(
    groups: readonly T[],
    parts: { all: PaletteGroupId[]; shown: PaletteGroupId[] }
): T[] {
    const ordered = parts.all.flatMap((id) =>
        groups.filter((g) => g.id === id)
    );

    if (!ordered.some((g) => parts.shown.includes(g.id))) return ordered;

    return ordered.filter((g) => parts.shown.includes(g.id) || g.active);
}

export interface PaletteItem {
    id: PaletteItemId;
    icon: PaletteIcon;
    active: boolean;
    disabled?: boolean;
    disabledHint?: string;
    label?: string;
    onSelect(): void;
}

export interface PaletteGroup {
    id: PaletteGroupId;
    icon: PaletteIcon;
    label: string;
    active: boolean;
    items: PaletteItem[];
    custom?: ReactNode;
}

export const GROUP_ICONS: Record<PaletteGroupId, PaletteIcon> = {
    place: PlaceGroupIcon,
    draw: DrawGroupIcon,
    edges: EdgesGroupIcon,
    environment: EnvironmentGroupIcon,
    look: LookGroupIcon,
    map: MapGroupIcon,
    mode: ModeGroupIcon,
};

export interface PaletteGroupsContext {
    shown: ReadonlySet<DmToolId>;
    phone: boolean;
    touch: boolean;
    ui: MapModeUi | null;
    labels: Record<PaletteGroupId, string>;
    hints: {
        edge(id: DmToolId): string | undefined;
        upToDate: string;
        look: Record<LookItemId, string>;
    };
}

const present = <T,>(x: T | null | false | undefined): x is T => !!x;

export function buildPaletteGroups(
    scene: BattleMapScene,
    ctx: PaletteGroupsContext
): PaletteGroup[] {
    const { shown, phone, touch, ui, labels, hints } = ctx;

    const {
        placement,
        terrainTool,
        fogTool,
        backgroundTool,
        motionTool,
        moveColorTool,
        modeTools,
        mapUpdate,
        weatherTool,
        lightTool,
        lookTool,
    } = scene;

    const brushItem = (
        { id, icon, brush }: BrushTool,
        edge = false
    ): PaletteItem | null => {
        if (!shown.has(id) || !terrainTool) return null;

        const hint = edge ? hints.edge(id) : undefined;

        const active = terrainTool.active && terrainTool.brush.kind === brush;

        return {
            id,
            icon,
            active,
            disabled: !!hint,
            disabledHint: hint,
            onSelect: () =>
                active ? terrainTool.close() : terrainTool.selectBrush(brush),
        };
    };

    const toggleItem = (
        id: DmToolId,
        icon: PaletteIcon,
        tool: { active: boolean; toggle(): void } | null | undefined
    ): PaletteItem | null =>
        shown.has(id) && tool
            ? { id, icon, active: tool.active, onSelect: tool.toggle }
            : null;

    const lookItem = (
        id: LookItemId,
        icon: PaletteIcon,
        kind: 'paint' | 'light'
    ): PaletteItem | null =>
        lookTool && {
            id,
            icon,
            label: hints.look[id],
            active: lookTool.tool === kind,
            onSelect: () =>
                lookTool.setTool(lookTool.tool === kind ? 'none' : kind),
        };

    const hidesTerrain = !!ui?.hidesTerrain;

    const modeActive = !!(modeTools?.paletteOpen || modeTools?.toolActive);

    const showMode =
        shown.has('modeTools') && !phone && !!modeTools && !!ui?.Toolbar;

    const groups: [PaletteGroupId, (PaletteItem | null)[], ReactNode?][] = [
        ['place', [toggleItem('place', PLACE_ICON, placement)]],
        [
            'draw',
            hidesTerrain
                ? []
                : [...TERRAIN_TOOLS, ...ZONE_TOOLS].map((x) => brushItem(x)),
        ],
        [
            'edges',
            hidesTerrain || touch
                ? []
                : EDGE_TOOLS.map((x) => brushItem(x, true)),
        ],
        [
            'environment',
            [
                toggleItem('weather', WEATHER_ICON, weatherTool),
                toggleItem('light', LIGHT_ICON, lightTool),
                toggleItem('fog', FOG_ICON, fogTool),
            ],
        ],
        [
            'look',
            lookTool
                ? [
                      lookItem('lookPaint', LOOK_PAINT_ICON, 'paint'),
                      lookItem('lookLamps', LOOK_LAMPS_ICON, 'light'),
                  ]
                : [],
        ],
        [
            'map',
            [
                toggleItem('background', BACKGROUND_ICON, backgroundTool),
                toggleItem('motion', MOTION_ICON, motionTool),
                toggleItem('moveColor', MOVE_COLOR_ICON, moveColorTool),
                shown.has('updateMap') && mapUpdate
                    ? {
                          id: 'updateMap',
                          icon: UPDATE_ICON,
                          active: false,
                          disabled: !mapUpdate.available || mapUpdate.pending,
                          disabledHint: hints.upToDate,
                          onSelect: () => void mapUpdate.run(),
                      }
                    : null,
            ],
        ],
        [
            'mode',
            [],
            showMode && ui?.Toolbar && modeTools ? (
                <ui.Toolbar tools={modeTools.raw} tall={false} />
            ) : null,
        ],
    ];

    return groups
        .map(([id, items, custom]) => ({
            id,
            icon: GROUP_ICONS[id],
            label: labels[id],
            items: items.filter(present),
            custom: custom ?? undefined,
        }))
        .filter((g) => g.items.length > 0 || g.custom)
        .map((g) => ({
            ...g,
            active: g.id === 'mode' ? modeActive : g.items.some((i) => i.active),
        }));
}
