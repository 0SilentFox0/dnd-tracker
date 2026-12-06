'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import {
    CornerLeftUp,
    Filter,
    LogIn,
    type LucideIcon,
    Magnet,
    MapPin,
    MousePointer2,
    Navigation,
    Pentagon,
    Settings2,
    Skull,
    Undo2,
} from 'lucide-react';

import { CornerControl } from './CornerControl';
import { useWorldEditorContext } from './WorldEditorContext';

import { HudButton } from '@/components/hud';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
    TOOL_BUTTON,
    TOOL_SEPARATOR,
    ToolButton,
    ToolPopover,
} from '@/components/world/nav/ToolButton';
import {
    MODE_TOOLS,
    type useMapDrawing,
    type WorldMode,
    type WorldTool,
} from '@/lib/hooks/world';
import { cn } from '@/lib/utils';

const TOOLS = [
    { key: 'select', hotkey: 'V', Icon: MousePointer2 },
    { key: 'point', hotkey: 'P', Icon: MapPin },
    { key: 'zone', hotkey: 'Z', Icon: Pentagon },
    { key: 'entry', hotkey: 'E', Icon: LogIn },
    { key: 'enemy', hotkey: 'X', Icon: Skull },
    { key: 'move', hotkey: 'M', Icon: Navigation },
] as const satisfies { key: WorldTool; hotkey: string; Icon: LucideIcon }[];

const PINNABLE: readonly WorldTool[] = ['point', 'zone', 'entry', 'enemy'];

export function WorldToolbar({
    drawing,
    mode = 'build',
    snap,
    readOnly = false,
    layout,
    onSettings,
    filters,
}: {
    drawing: ReturnType<typeof useMapDrawing>;
    mode?: WorldMode;
    snap?: { enabled: boolean; setEnabled(v: boolean): void };
    readOnly?: boolean;
    layout: { open: boolean; set(open: boolean): void };
    onSettings?(): void;
    filters?: ReactNode;
}) {
    const { detail, maps, openMap } = useWorldEditorContext();

    const t = useTranslations('world.toolbar');

    const tj = useTranslations('world.journey');

    const { tool, setTool, pinned, draft, undoVertex } = drawing;

    const parent = detail?.map.parentMapId
        ? maps.find((m) => m.id === detail.map.parentMapId)
        : undefined;

    const CurrentIcon =
        TOOLS.find(({ key }) => key === tool)?.Icon ?? MousePointer2;

    return (
        <TooltipProvider delayDuration={300}>
            <CornerControl
                side="left"
                data-slot="world-toolbar"
                open={layout.open}
                onOpenChange={layout.set}
                icon={CurrentIcon}
                labels={{ show: t('show'), hide: t('hide') }}
            >
                <div
                    data-slot="world-tools"
                    role="group"
                    aria-label={t('group')}
                    className="flex min-w-0 flex-wrap items-center gap-1"
                >
                    {TOOLS.filter(({ key }) =>
                        MODE_TOOLS[mode].includes(key)
                    ).map(({ key, hotkey, Icon }) => {
                        const pinnable = PINNABLE.includes(key);

                        return (
                            <ToolButton
                                key={key}
                                label={t(key)}
                                hint={{
                                    hotkey,
                                    tip: pinnable ? t('pinHint') : undefined,
                                }}
                                Icon={Icon}
                                state={{
                                    active: tool === key,
                                    pinned: tool === key && pinned.value,
                                    disabled: readOnly,
                                }}
                                onClick={(e) =>
                                    setTool(key, pinnable && e.shiftKey)
                                }
                                onDoubleClick={
                                    pinnable
                                        ? () => setTool(key, true)
                                        : undefined
                                }
                            />
                        );
                    })}
                    {tool === 'zone' ? (
                        <>
                            {TOOL_SEPARATOR}
                            <ToolButton
                                label={t('undoVertex')}
                                hint={{ hotkey: '⌫' }}
                                Icon={Undo2}
                                state={{ disabled: draft.length === 0 }}
                                onClick={undoVertex}
                            />
                        </>
                    ) : null}
                    {parent ? (
                        <>
                            {TOOL_SEPARATOR}
                            <HudButton
                                type="button"
                                aria-label={t('toParent', {
                                    name: parent.name,
                                })}
                                onClick={() => openMap(parent.id)}
                                className={cn(
                                    TOOL_BUTTON,
                                    'w-auto max-w-36 gap-1 px-2 text-xs'
                                )}
                            >
                                <CornerLeftUp
                                    className="size-4 shrink-0"
                                    aria-hidden
                                />
                                <span className="truncate">{parent.name}</span>
                            </HudButton>
                        </>
                    ) : null}
                    {snap && mode === 'build' ? (
                        <>
                            {TOOL_SEPARATOR}
                            <ToolButton
                                label={t('snap')}
                                hint={{ tip: t('snapHint') }}
                                Icon={Magnet}
                                state={{
                                    active: snap.enabled,
                                    disabled: readOnly,
                                }}
                                onClick={() => snap.setEnabled(!snap.enabled)}
                            />
                        </>
                    ) : null}
                    {onSettings && mode === 'build' ? (
                        <ToolButton
                            label={t('settings')}
                            Icon={Settings2}
                            state={{ disabled: readOnly }}
                            onClick={onSettings}
                        />
                    ) : null}
                    {filters ? (
                        <>
                            {TOOL_SEPARATOR}
                            <ToolPopover
                                label={tj('filters')}
                                Icon={Filter}
                            >
                                {filters}
                            </ToolPopover>
                        </>
                    ) : null}
                </div>
            </CornerControl>
        </TooltipProvider>
    );
}

const KEY = 'font-normal text-hud-ink';

export function WorldToolHint({
    tool,
    vertices,
}: {
    tool: WorldTool;
    vertices: number;
}) {
    const t = useTranslations('world.hint');

    if (tool === 'select') return null;

    const key = (chunks: ReactNode) => <b className={KEY}>{chunks}</b>;

    return (
        <p
            role="status"
            className="pointer-events-none w-max max-w-[min(22rem,calc(100vw-2rem))] rounded-lg border border-hud-line bg-black/80 px-3 py-1.5 text-center text-xs text-hud-ink"
        >
            {t.rich(tool, { key, vertices })}
        </p>
    );
}
