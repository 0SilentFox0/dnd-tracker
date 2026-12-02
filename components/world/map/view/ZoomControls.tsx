'use client';

import { useTranslations } from 'next-intl';
import { Maximize, Minimize, Minus, Plus, RotateCcw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { WORLD_MAX_ZOOM } from '@/lib/constants/world';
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

    return (
        <div
            data-tour="world.zoom"
            className={cn(
                'absolute right-2 z-10 flex flex-col gap-1',
                cover
                    ? 'world-zoom-controls world-glass bottom-28 lg:bottom-3'
                    : 'bottom-14 max-lg:opacity-60 max-lg:focus-within:opacity-100 max-lg:active:opacity-100 lg:bottom-2'
            )}
        >
            <Button
                type="button"
                size="icon"
                variant="ghost"
                className="atlas-zoom"
                aria-label={t('in')}
                title={t('in')}
                disabled={cover && zoom.value >= WORLD_MAX_ZOOM}
                onClick={() => actions.zoomBy(ZOOM_STEP)}
            >
                <Plus className="size-4" />
            </Button>
            <Button
                type="button"
                size="icon"
                variant="ghost"
                className="atlas-zoom"
                aria-label={t('out')}
                title={t('out')}
                disabled={cover && zoom.value <= zoom.min}
                onClick={() => actions.zoomBy(1 / ZOOM_STEP)}
            >
                <Minus className="size-4" />
            </Button>
            <Button
                type="button"
                size="icon"
                variant="ghost"
                className="atlas-zoom"
                aria-label={t('reset')}
                title={t('reset')}
                onClick={actions.reset}
            >
                <RotateCcw className="size-4" />
            </Button>
            {fullscreen ? (
                <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="atlas-zoom"
                    aria-label={t(
                        fullscreen.full ? 'exitFullscreen' : 'fullscreen'
                    )}
                    title={t(fullscreen.full ? 'exitFullscreen' : 'fullscreen')}
                    aria-pressed={fullscreen.full}
                    onClick={fullscreen.toggle}
                >
                    {fullscreen.full ? (
                        <Minimize className="size-4" />
                    ) : (
                        <Maximize className="size-4" />
                    )}
                </Button>
            ) : null}
        </div>
    );
}
