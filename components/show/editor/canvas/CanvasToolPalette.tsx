'use client';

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
    SelectToolIcon,
    TextToolIcon,
    ZoneEffectToolIcon,
    ZoneRevealToolIcon,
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
    zoneReveal: ZoneRevealToolIcon,
};

export function CanvasToolPalette({ edit }: { edit: LayerEditing }) {
    const te = useTranslations('showEditor');

    const { tools, blocked, zones } = edit;

    return (
        <HudToolbar
            label={te('tools.label')}
            className="grid w-fit grid-cols-2 [--hud-cell:40px]"
        >
            {(Object.keys(TOOL_ICONS) as (keyof typeof TOOL_ICONS)[]).map((id) => (
                <HudToolTile
                    key={id}
                    compact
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
            <span aria-hidden className="col-span-2 h-px bg-hud-rule" />
            <HudToolTile
                compact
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
        </HudToolbar>
    );
}
