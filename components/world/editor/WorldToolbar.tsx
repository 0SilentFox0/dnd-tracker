'use client';

import type { MouseEvent, ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import {
    CornerLeftUp,
    LogIn,
    type LucideIcon,
    Magnet,
    MapPin,
    MousePointer2,
    Navigation,
    Pentagon,
    Pin,
    Settings2,
    Skull,
    Undo2,
} from 'lucide-react';

import { CornerControl } from './CornerControl';
import { useWorldEditorContext } from './WorldEditorContext';

import { HudButton } from '@/components/hud';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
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

const BUTTON =
    'relative inline-flex size-10 pointer-coarse:min-h-11 pointer-coarse:min-w-11 shrink-0 items-center justify-center rounded-lg border border-transparent bg-hud-field text-hud-ink transition-colors hover:bg-hud-raised';

const ACTIVE = 'border-hud-accent bg-hud-accent text-hud-accent-ink hover:bg-hud-accent';

const SEPARATOR = (
    <span aria-hidden className="mx-0.5 h-6 w-px shrink-0 bg-hud-line" />
);

function ToolButton({
    label,
    hotkey,
    Icon,
    tip,
    active,
    pinned,
    disabled,
    onClick,
    onDoubleClick,
}: {
    label: string;
    hotkey?: string;
    tip?: string;
    Icon: LucideIcon;
    active?: boolean;
    pinned?: boolean;
    disabled?: boolean;
    onClick(e: MouseEvent): void;
    onDoubleClick?(): void;
}) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <HudButton
                    type="button"
                    aria-label={label}
                    aria-pressed={active}
                    disabled={disabled}
                    data-pinned={pinned || undefined}
                    onClick={onClick}
                    onDoubleClick={onDoubleClick}
                    className={cn(BUTTON, active && ACTIVE)}
                >
                    <Icon className="size-4" aria-hidden />
                    {pinned ? (
                        <Pin
                            className="absolute -top-0.5 -right-0.5 size-3"
                            aria-hidden
                        />
                    ) : null}
                </HudButton>
            </TooltipTrigger>
            <TooltipContent side="bottom">
                {label}
                {hotkey ? (
                    <kbd className="ml-2 rounded-sm border border-white/30 px-1 font-mono">
                        {hotkey}
                    </kbd>
                ) : null}
                {tip ? <span className="block text-xs">{tip}</span> : null}
            </TooltipContent>
        </Tooltip>
    );
}

export function WorldToolbar({
    drawing,
    mode = 'build',
    snap,
    readOnly = false,
    layout,
    onSettings,
}: {
    drawing: ReturnType<typeof useMapDrawing>;
    mode?: WorldMode;
    snap?: { enabled: boolean; setEnabled(v: boolean): void };
    readOnly?: boolean;
    layout: { open: boolean; set(open: boolean): void };
    onSettings?(): void;
}) {
    const { detail, maps, openMap } = useWorldEditorContext();

    const t = useTranslations('world.toolbar');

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
                                hotkey={hotkey}
                                tip={pinnable ? t('pinHint') : undefined}
                                Icon={Icon}
                                active={tool === key}
                                pinned={tool === key && pinned.value}
                                disabled={readOnly}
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
                            {SEPARATOR}
                            <ToolButton
                                label={t('undoVertex')}
                                hotkey="⌫"
                                Icon={Undo2}
                                disabled={draft.length === 0}
                                onClick={undoVertex}
                            />
                        </>
                    ) : null}
                    {parent ? (
                        <>
                            {SEPARATOR}
                            <HudButton
                                type="button"
                                aria-label={t('toParent', {
                                    name: parent.name,
                                })}
                                onClick={() => openMap(parent.id)}
                                className={cn(
                                    BUTTON,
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
                            {SEPARATOR}
                            <ToolButton
                                label={t('snap')}
                                tip={t('snapHint')}
                                Icon={Magnet}
                                active={snap.enabled}
                                disabled={readOnly}
                                onClick={() => snap.setEnabled(!snap.enabled)}
                            />
                        </>
                    ) : null}
                    {onSettings && mode === 'build' ? (
                        <ToolButton
                            label={t('settings')}
                            Icon={Settings2}
                            disabled={readOnly}
                            onClick={onSettings}
                        />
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
