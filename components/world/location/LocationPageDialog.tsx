'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft } from 'lucide-react';

import { LocationPageBody } from './LocationPageBody';

import { HudButton } from '@/components/hud';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import type { LocationMarkerRef } from '@/types/world-location';

export function LocationPageDialog({
    campaignId,
    marker,
    open,
    onOpenChange,
}: {
    campaignId: string;
    marker: LocationMarkerRef;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const t = useTranslations('world.location');

    const tl = useTranslations('worldLocation');

    const [trail, setTrail] = useState<LocationMarkerRef[]>([]);

    const current = trail.at(-1) ?? marker;

    return (
        <ResponsiveDialog
            hud
            size="lg"
            open={open}
            onOpenChange={(next) => {
                if (!next) setTrail([]);

                onOpenChange(next);
            }}
            title={t('dialog.title')}
        >
            {open ? (
                <div className="space-y-3">
                    {trail.length ? (
                        <HudButton
                            className="inline-flex items-center gap-1 text-sm text-hud-accent-fg"
                            onClick={() => setTrail((p) => p.slice(0, -1))}
                        >
                            <ArrowLeft className="size-4" aria-hidden />
                            {tl('inside.back')}
                        </HudButton>
                    ) : null}
                    <LocationPageBody
                        key={current.id}
                        campaignId={campaignId}
                        marker={current}
                        actions={{
                            onOpenMarker: (next) =>
                                setTrail((p) => [...p, next]),
                        }}
                    />
                </div>
            ) : null}
        </ResponsiveDialog>
    );
}
