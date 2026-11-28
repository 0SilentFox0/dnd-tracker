'use client';

import { useTranslations } from 'next-intl';
import { LocateFixed, Minus, Plus } from 'lucide-react';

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

export function MapCameraControls({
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

    return (
        <div
            hidden={!phone && hidden}
            className={cn(
                HUD_GLASS,
                'absolute z-50 flex items-center rounded-xl',
                phone
                    ? 'top-1 right-[calc(0.5rem+var(--hud-top-w,7.5rem)+0.375rem)] z-30 rounded-lg'
                    : 'top-2 right-[calc(0.75rem+max(var(--hud-side-w,0px),var(--hud-top-w,0px)+0.5rem))]'
            )}
        >
            <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={t('zoomOut')}
                onClick={onZoomOut}
                className={cn(
                    phone &&
                        'size-9 pointer-coarse:min-h-9 pointer-coarse:min-w-9'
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
                size="icon"
                variant="ghost"
                aria-label={t('zoomIn')}
                onClick={onZoomIn}
                className={cn(
                    phone &&
                        'size-9 pointer-coarse:min-h-9 pointer-coarse:min-w-9'
                )}
            >
                <Plus />
            </Button>
            {canRecenter && (
                <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={t('recenter')}
                    aria-pressed={userMoved}
                    onClick={onRecenter}
                    className={cn(
                        phone &&
                            'size-9 pointer-coarse:min-h-9 pointer-coarse:min-w-9',
                        userMoved && 'text-hud-accent-fg'
                    )}
                >
                    <LocateFixed />
                </Button>
            )}
        </div>
    );
}
