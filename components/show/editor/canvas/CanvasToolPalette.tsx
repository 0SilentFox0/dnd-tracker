'use client';

import { useTranslations } from 'next-intl';

import { HudToolbar } from '@/components/hud';
import {
    ArrowToolIcon,
    EllipseToolIcon,
    EraserToolIcon,
    LineToolIcon,
    OverlayToolIcon,
    PenToolIcon,
    RectToolIcon,
    SelectToolIcon,
    TextToolIcon,
} from '@/components/hud/icons/show';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import type { LayerEditing } from '@/lib/hooks/show';
import {
    CANVAS_TOOL_KEYS,
    type CanvasToolId,
    hotkeyLabel,
} from '@/lib/utils/show/layers/tools';

const TOOL_ICONS: Record<
    Exclude<CanvasToolId, 'zoneEffect' | 'zoneReveal'>,
    typeof PenToolIcon
> = {
    select: SelectToolIcon,
    pen: PenToolIcon,
    line: LineToolIcon,
    arrow: ArrowToolIcon,
    rect: RectToolIcon,
    ellipse: EllipseToolIcon,
    text: TextToolIcon,
    eraser: EraserToolIcon,
    overlay: OverlayToolIcon,
};

export function CanvasToolPalette({ edit }: { edit: LayerEditing }) {
    const te = useTranslations('showEditor');

    const { tools, blocked } = edit;

    return (
        <HudToolbar
            label={te('tools.label')}
            className="w-auto flex-col flex-nowrap [--hud-cell:40px]"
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
        </HudToolbar>
    );
}
