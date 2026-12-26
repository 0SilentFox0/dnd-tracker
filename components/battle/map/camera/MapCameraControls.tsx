'use client';

import { memo } from 'react';
import { useTranslations } from 'next-intl';
import { LocateFixed, Minus, Plus } from 'lucide-react';

import { useHudSlot } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { HUD_GLASS } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { useHudBlock } from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';

interface Props {
    onZoomIn(): void;
    onZoomOut(): void;
    onRecenter(): void;
    zoom: number;
    canRecenter: boolean;
    userMoved: boolean;
    phone: boolean;
}

export const MapCameraControls = memo(function MapCameraControls({
    onZoomIn,
    onZoomOut,
    onRecenter,
    zoom,
    canRecenter,
    userMoved,
    phone,
}: Props) {
    const t = useTranslations('battle.map.camera');

    const { hidden } = useHudBlock('tools');

    const slot = useHudSlot();

    return (
        <div
            hidden={!phone && hidden}
            className={cn(
                HUD_GLASS,
                'z-50 flex items-center rounded-xl',
                slot
                    ? cn(
                          'pointer-events-auto relative shrink-0',
                          slot.flow === 'col' && 'flex-col'
                      )
                    : 'absolute',
                !slot &&
                    (phone
                        ? 'top-[3.5rem] right-2 z-30 h-9 rounded-xl'
                        : 'top-2 right-[calc(0.75rem+max(var(--hud-side-w,0px),var(--hud-top-w,0px)+0.5rem))]')
            )}
        >
            <Button
                type="button"
                size={phone ? 'icon-sm' : 'icon'}
                variant="ghost"
                aria-label={t('zoomOut')}
                onClick={onZoomOut}
                className={cn(
                    phone && 'pointer-coarse:min-h-8 pointer-coarse:min-w-8'
                )}
            >
                <Minus />
            </Button>
            <span
                role="status"
                aria-label={t('zoomLevel')}
                className={cn(
                    'min-w-12 px-1 text-center text-sm text-[var(--ink)] tabular-nums',
                    phone && 'sr-only'
                )}
            >
                {Math.round(zoom * 100)}%
            </span>
            <Button
                type="button"
                size={phone ? 'icon-sm' : 'icon'}
                variant="ghost"
                aria-label={t('zoomIn')}
                onClick={onZoomIn}
                className={cn(
                    phone && 'pointer-coarse:min-h-8 pointer-coarse:min-w-8'
                )}
            >
                <Plus />
            </Button>
            {canRecenter && (
                <Button
                    type="button"
                    size={phone ? 'icon-sm' : 'icon'}
                    variant="ghost"
                    aria-label={t('recenter')}
                    aria-pressed={userMoved}
                    onClick={onRecenter}
                    className={cn(
                        phone &&
                            'pointer-coarse:min-h-8 pointer-coarse:min-w-8',
                        userMoved && 'text-hud-accent-fg'
                    )}
                >
                    <LocateFixed />
                </Button>
            )}
        </div>
    );
});
