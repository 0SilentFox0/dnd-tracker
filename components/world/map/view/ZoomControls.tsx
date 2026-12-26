'use client';

import { useTranslations } from 'next-intl';
import { Maximize, Minimize, Minus, Plus, RotateCcw } from 'lucide-react';

import { useHudSlot } from '@/components/common/hud-grid/hud-slot-context';
import { TooltipProvider } from '@/components/ui/tooltip';
import { TOOL_BAR, ToolButton } from '@/components/world/nav/ToolButton';
import { WORLD_MAX_ZOOM } from '@/lib/constants/campaign/world';
import { cn } from '@/lib/utils';

const ZOOM_STEP = 1.5;

interface ZoomControlsProps {
    zoom: { value: number; min: number };
    actions: { zoomBy(factor: number): void; reset(): void };
    cover: boolean;
    fullscreen?: { full: boolean; toggle(): void };
}

export function ZoomControls({
    zoom,
    actions,
    cover,
    fullscreen,
}: ZoomControlsProps) {
    const t = useTranslations('world.zoom');

    const slot = useHudSlot();

    return (
        <TooltipProvider delayDuration={300}>
            <div
                data-tour="world.zoom"
                className={cn(
                    TOOL_BAR,
                    slot
                        ? [
                              'pointer-events-auto flex',
                              slot.flow === 'col'
                                  ? 'hud-tool-col-v flex-col'
                                  : 'hud-tool-col-h',
                          ]
                        : [
                              'hud-tool-col-v absolute right-2 z-10 flex flex-col',
                              cover
                                  ? 'bottom-[calc(7rem+var(--map-lift,0px))] lg:bottom-[calc(0.75rem+var(--map-lift,0px))]'
                                  : 'bottom-14 max-lg:opacity-60 max-lg:focus-within:opacity-100 max-lg:active:opacity-100 lg:bottom-2',
                          ]
                )}
            >
                <ToolButton
                    label={t('in')}
                    Icon={Plus}
                    hint={{ side: 'left' }}
                    state={{ disabled: cover && zoom.value >= WORLD_MAX_ZOOM }}
                    onClick={() => actions.zoomBy(ZOOM_STEP)}
                />
                <ToolButton
                    label={t('out')}
                    Icon={Minus}
                    hint={{ side: 'left' }}
                    state={{ disabled: cover && zoom.value <= zoom.min }}
                    onClick={() => actions.zoomBy(1 / ZOOM_STEP)}
                />
                <ToolButton
                    label={t('reset')}
                    Icon={RotateCcw}
                    hint={{ side: 'left' }}
                    onClick={actions.reset}
                />
                {fullscreen ? (
                    <ToolButton
                        label={t(
                            fullscreen.full ? 'exitFullscreen' : 'fullscreen'
                        )}
                        Icon={fullscreen.full ? Minimize : Maximize}
                        hint={{ side: 'left' }}
                        state={{ active: fullscreen.full }}
                        onClick={fullscreen.toggle}
                    />
                ) : null}
            </div>
        </TooltipProvider>
    );
}
