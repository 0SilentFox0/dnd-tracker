'use client';

import { useTranslations } from 'next-intl';
import { Maximize, Minus, Plus } from 'lucide-react';

import { HudButton, HudToolTile } from '@/components/hud';
import type { TerrainViewport } from '@/lib/hooks/terrain';

const ZOOM_STEP = 1.25;

interface ZoomControlsProps {
    viewport: TerrainViewport;
}

export function ZoomControls({ viewport }: ZoomControlsProps) {
    const t = useTranslations('terrain.editor.zoom');

    const percent = Math.round(viewport.cssScale * 100);

    return (
        <div className="absolute right-3 bottom-3 flex items-center gap-1 rounded-xl bg-hud-panel p-1.5">
            <HudToolTile
                variant="compact"
                icon={Minus}
                label={{ name: t('out') }}
                onClick={() => viewport.zoomBy(1 / ZOOM_STEP)}
            />
            <HudButton
                title={t('actual')}
                onClick={viewport.actual}
                className="min-w-14 rounded-lg px-2 py-1 text-center text-sm text-hud-ink tabular-nums"
            >
                {percent} %
            </HudButton>
            <HudToolTile
                variant="compact"
                icon={Plus}
                label={{ name: t('in') }}
                onClick={() => viewport.zoomBy(ZOOM_STEP)}
            />
            <HudToolTile
                variant="compact"
                icon={Maximize}
                label={{ name: t('fit'), hotkey: '0' }}
                onClick={viewport.fit}
            />
        </div>
    );
}
