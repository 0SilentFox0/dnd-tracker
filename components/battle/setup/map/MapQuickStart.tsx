'use client';

import { useTranslations } from 'next-intl';
import { Grid3x3, ImageUp, TreePine, Upload, X } from 'lucide-react';

import { MAP_MODE_UI, type MapModeUi } from '@/components/battle/modes';
import { QuickStartTile } from '@/components/battle/setup/form/QuickStartTile';
import { Button } from '@/components/ui/button';
import type { MapModeKey } from '@/lib/utils/battle/modes';

export type MapQuickStartAction =
    | 'image'
    | 'uvtt'
    | 'grid'
    | 'generate'
    | { mode: MapModeKey };

const ACTIONS = [
    { key: 'image', icon: ImageUp },
    { key: 'uvtt', icon: Upload },
    { key: 'grid', icon: Grid3x3 },
] as const;

export function MapQuickStart({
    onPick,
    onDismiss,
    canGenerate,
}: {
    onPick: (action: MapQuickStartAction) => void;
    onDismiss: () => void;
    canGenerate: boolean;
}) {
    const t = useTranslations('battleSetup.map.quickStart');

    return (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-4">
            <div className="ds-panel pointer-events-auto w-full max-w-md space-y-3 rounded-xl p-4">
                <div className="flex items-center justify-between gap-2">
                    <h3 className="hud-sc text-lg text-hud-ink">
                        {t('title')}
                    </h3>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t('dismiss')}
                        onClick={onDismiss}
                    >
                        <X aria-hidden="true" className="h-4 w-4" />
                    </Button>
                </div>
                <div className="grid gap-2">
                    {ACTIONS.map(({ key, icon }) => (
                        <QuickStartTile
                            key={key}
                            icon={icon}
                            label={t(key)}
                            onClick={() => onPick(key)}
                        />
                    ))}
                    {canGenerate && (
                        <QuickStartTile
                            icon={TreePine}
                            label={t('generate')}
                            onClick={() => onPick('generate')}
                        />
                    )}
                    {(
                        Object.entries(MAP_MODE_UI) as [MapModeKey, MapModeUi][]
                    ).map(
                        ([mode, { quickStart: Tile }]) =>
                            Tile && (
                                <Tile
                                    key={mode}
                                    onPick={() => onPick({ mode })}
                                />
                            )
                    )}
                </div>
            </div>
        </div>
    );
}
