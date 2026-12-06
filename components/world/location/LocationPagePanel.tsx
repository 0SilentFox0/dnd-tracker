'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft } from 'lucide-react';

import { LocationPageBody } from './LocationPageBody';

import { HudButton } from '@/components/hud';
import { HUD_SURFACE } from '@/components/hud/surface';
import { HudPortalClassProvider } from '@/components/ui/portal-class';
import { SideSheet } from '@/components/ui/side-sheet';
import { useIsMobile } from '@/lib/hooks/common';
import type { LocationDmTabs, LocationMarkerRef } from '@/types/world-location';

/** Mirrors DESKTOP_CLASS width; read by the map's top-right controls to step aside. */
const PANEL_WIDTH = 'max(22rem, min(46rem, 65vw))';

const DESKTOP_CLASS =
    'hud-form right-0 top-[var(--app-header-h)] w-[min(46rem,65vw)] min-w-[22rem]';

const MOBILE_CLASS =
    'hud-form inset-x-0 top-auto bottom-0 h-[75dvh] rounded-t-xl border-t border-l-0';

export function LocationPagePanel({
    campaignId,
    marker,
    open,
    onOpenChange,
    dm,
}: {
    campaignId: string;
    marker: LocationMarkerRef;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    dm?: LocationDmTabs;
}) {
    const t = useTranslations('world.location');

    const tl = useTranslations('worldLocation');

    const tc = useTranslations('common.ui');

    const isMobile = useIsMobile();

    const [trail, setTrail] = useState<LocationMarkerRef[]>([]);

    const current = trail.at(-1) ?? marker;

    const docked = open && !isMobile;

    useEffect(() => {
        if (!docked) return;

        const root = document.documentElement;

        root.style.setProperty('--world-location-w', PANEL_WIDTH);

        return () => {
            root.style.removeProperty('--world-location-w');
        };
    }, [docked]);

    return (
        <HudPortalClassProvider value={HUD_SURFACE}>
            <SideSheet
                open={open}
                onOpenChange={(next) => {
                    if (!next) setTrail([]);

                    onOpenChange(next);
                }}
                title={t('dialog.title')}
                closeLabel={tc('close')}
                onInteractOutside={(e) => e.preventDefault()}
                className={isMobile ? MOBILE_CLASS : DESKTOP_CLASS}
            >
                <div className="-m-4">
                    {trail.length ? (
                        <div className="px-3 pt-3">
                            <HudButton
                                className="inline-flex items-center gap-1 text-sm text-hud-accent-fg"
                                onClick={() => setTrail((p) => p.slice(0, -1))}
                            >
                                <ArrowLeft className="size-4" aria-hidden />
                                {tl('inside.back')}
                            </HudButton>
                        </div>
                    ) : null}
                    <LocationPageBody
                        key={current.id}
                        campaignId={campaignId}
                        marker={current}
                        dm={trail.length ? undefined : dm}
                        actions={{
                            onOpenMarker: (next) =>
                                setTrail((p) => [...p, next]),
                        }}
                    />
                </div>
            </SideSheet>
        </HudPortalClassProvider>
    );
}
