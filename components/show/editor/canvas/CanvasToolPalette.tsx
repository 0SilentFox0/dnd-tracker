'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { HudToolbar } from '@/components/hud';
import {
    AnimateIcon,
    ArrowToolIcon,
    EllipseToolIcon,
    EraserToolIcon,
    LineToolIcon,
    OverlayToolIcon,
    PenToolIcon,
    RectToolIcon,
    RevealLayerIcon,
    SelectToolIcon,
    TextToolIcon,
    ZoneEffectToolIcon,
} from '@/components/hud/icons/show';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import type { LayerEditing } from '@/lib/hooks/show';
import {
    ANIMATE_KEY,
    CANVAS_TOOL_KEYS,
    type CanvasToolId,
    hotkeyLabel,
} from '@/lib/utils/show/layers/tools';

const TOOL_ICONS: Record<CanvasToolId, typeof PenToolIcon> = {
    select: SelectToolIcon,
    pen: PenToolIcon,
    line: LineToolIcon,
    arrow: ArrowToolIcon,
    rect: RectToolIcon,
    ellipse: EllipseToolIcon,
    text: TextToolIcon,
    eraser: EraserToolIcon,
    overlay: OverlayToolIcon,
    zoneEffect: ZoneEffectToolIcon,
    zoneReveal: RevealLayerIcon,
};

const TOOL_GROUPS: CanvasToolId[][] = [
    ['select', 'pen'],
    ['line', 'arrow', 'rect', 'ellipse'],
    ['text', 'eraser'],
    ['overlay', 'zoneEffect', 'zoneReveal'],
];

// Groups are the column's children, so the hud-tool-col-v hairline falls between groups only.
export const TOOL_GROUP =
    'relative flex flex-col py-[3px] [--hud-cell:44px] first:pt-0 last:pb-0';

const OPTIONS = 'absolute top-0 left-full z-10 ml-3';

export function CanvasToolPalette({
    edit,
    options,
}: {
    edit: LayerEditing;
    options?: ReactNode;
}) {
    const te = useTranslations('showEditor');

    const { tools, blocked, zones } = edit;

    return (
        <HudToolbar
            label={te('tools.label')}
            framed
            orientation="vertical"
            className="w-fit"
        >
            {TOOL_GROUPS.map((group) => (
                <div key={group[0]} className={TOOL_GROUP}>
                    {group.map((id) => (
                        <HudToolTile
                            key={id}
                            compact
                            showKey
                            icon={TOOL_ICONS[id]}
                            label={{
                                name: te(`tools.${id}.name`),
                                hint: te(`tools.${id}.hint`),
                                hotkey: hotkeyLabel(CANVAS_TOOL_KEYS[id]),
                            }}
                            state={{
                                active: tools.tool === id,
                                disabled: blocked.has(id),
                                disabledHint: te('budget.layers'),
                            }}
                            onClick={() => tools.setTool(id)}
                        />
                    ))}
                    {options && group.includes(tools.tool) && (
                        <div className={OPTIONS}>{options}</div>
                    )}
                </div>
            ))}
            <div className={TOOL_GROUP}>
                <HudToolTile
                    compact
                    showKey
                    icon={AnimateIcon}
                    label={{
                        name: te('tools.animate.name'),
                        hint: te('tools.animate.hint'),
                        hotkey: hotkeyLabel(ANIMATE_KEY),
                    }}
                    state={{
                        active: zones.animate,
                        disabled: !zones.canAnimate,
                        disabledHint: te('tools.animate.reduced'),
                    }}
                    onClick={zones.toggleAnimate}
                />
            </div>
        </HudToolbar>
    );
}
