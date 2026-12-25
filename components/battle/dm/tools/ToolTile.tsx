'use client';

import { useTranslations } from 'next-intl';

import { HudToolTile } from '@/components/hud';
import type { PaletteIcon } from '@/components/hud/icons/battle/palette';
import { DM_TOOLS, type DmToolId } from '@/lib/utils/battle/dm-tools';

interface ToolTileProps {
    tool: DmToolId;
    icon: PaletteIcon;
    onClick(): void;
    active?: boolean;
    disabled?: boolean;
    disabledHint?: string;
    /** A hint, or the name and the hint of a tool the system words itself */
    hint?: string | { name: string; hint: string };
    danger?: boolean;
    compact?: boolean;
    badge?: number;
    'data-tour'?: string;
}

export function ToolTile({
    tool,
    hint,
    active,
    disabled,
    disabledHint,
    danger,
    compact,
    ...rest
}: ToolTileProps) {
    const t = useTranslations('battleDm.tools');

    const own = typeof hint === 'object' ? hint : { name: undefined, hint };

    return (
        <HudToolTile
            {...rest}
            variant={compact ? 'compact' : 'full'}
            label={{
                name: own.name ?? t(`${tool}.name`),
                hint: own.hint ?? t(`${tool}.hint`),
                hotkey: DM_TOOLS.find((def) => def.id === tool)?.hotkey,
            }}
            state={{ active, disabled, disabledHint, danger }}
        />
    );
}
