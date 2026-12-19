'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Eraser, Paintbrush, Redo2, Stamp, Undo2 } from 'lucide-react';

import { HudToolbar, HudToolTile } from '@/components/hud';
import type { PaletteIcon } from '@/components/hud/icons/battle/palette';
import { TOOL_GROUPS, type ToolGroup } from '@/lib/hooks/terrain';

export interface ToolbarTool {
    id: string;
    icon: PaletteIcon;
    hotkey: string;
    name: string;
    group: ToolGroup;
    hint?: string;
}

export const CORE_TOOL_ICONS = {
    material: Paintbrush,
    stamp: Stamp,
    eraser: Eraser,
} as const;

export const CORE_TOOL_GROUPS = {
    material: 'terrain',
    stamp: 'objects',
    eraser: 'erase',
} as const satisfies Record<keyof typeof CORE_TOOL_ICONS, ToolGroup>;

/** Splits tools into consecutive groups in the constant group order; order inside a group is kept. */
export function groupTools(tools: ToolbarTool[]): { group: ToolGroup; tools: ToolbarTool[] }[] {
    return TOOL_GROUPS.map((group) => ({ group, tools: tools.filter((tool) => tool.group === group) })).filter(
        (entry) => entry.tools.length > 0
    );
}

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
        <div className="flex min-w-0 items-center gap-2 overflow-x-auto">
            <HudToolbar framed label={t('toolbar')}>
                {groupTools(tools).map(({ group, tools: members }) => (
                    <div key={group} role="group" aria-label={t(`toolGroups.${group}`)} className="flex">
                        {members.map(({ id, icon, hotkey, name, hint }) => (
                            <HudToolTile
                                key={id}
                                variant="compact-key"
                                icon={icon}
                                label={{ name, hint, hotkey }}
                                state={{ active: tool === id }}
                                onClick={() => onTool(id)}
                            />
                        ))}
                    </div>
                ))}
            </HudToolbar>
            <HudToolbar framed label={t('history')}>
                <div className="flex">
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
                </div>
            </HudToolbar>
            {extras}
        </div>
    );
}
