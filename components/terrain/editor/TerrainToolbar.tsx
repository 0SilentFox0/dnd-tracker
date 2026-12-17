'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Eraser, Paintbrush, Redo2, Stamp, Undo2 } from 'lucide-react';

import { HudToolTile } from '@/components/hud';
import type { PaletteIcon } from '@/components/hud/icons/battle/palette';

export interface ToolbarTool {
    id: string;
    icon: PaletteIcon;
    hotkey: string;
    name: string;
    hint?: string;
}

export const CORE_TOOL_ICONS = {
    material: Paintbrush,
    stamp: Stamp,
    eraser: Eraser,
} as const;

interface TerrainToolbarProps {
    tools: ToolbarTool[];
    tool: string;
    onTool(id: string): void;
    history: { canUndo: boolean; canRedo: boolean; undo(): void; redo(): void };
    extras?: ReactNode;
}

export function TerrainToolbar({ tools, tool, onTool, history, extras }: TerrainToolbarProps) {
    const t = useTranslations('terrain.editor');

    return (
        <div role="toolbar" className="flex flex-wrap items-center gap-1.5">
            {tools.map(({ id, icon, hotkey, name, hint }) => (
                <HudToolTile
                    key={id}
                    variant="compact-key"
                    icon={icon}
                    label={{ name, hint, hotkey }}
                    state={{ active: tool === id }}
                    onClick={() => onTool(id)}
                />
            ))}
            <span aria-hidden className="mx-1 h-6 w-px bg-hud-faint-deco" />
            <HudToolTile
                variant="compact"
                icon={Undo2}
                label={{ name: t('undo'), hotkey: 'Ctrl+Z' }}
                state={{ disabled: !history.canUndo }}
                onClick={history.undo}
            />
            <HudToolTile
                variant="compact"
                icon={Redo2}
                label={{ name: t('redo'), hotkey: 'Shift+Ctrl+Z' }}
                state={{ disabled: !history.canRedo }}
                onClick={history.redo}
            />
            {extras}
        </div>
    );
}
