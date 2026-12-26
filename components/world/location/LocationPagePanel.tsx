'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowLeft } from 'lucide-react';

import { LocationPageBody } from './LocationPageBody';
import type { LocationDmTabs } from './types';

import { HudButton } from '@/components/hud';
import { HUD_SURFACE } from '@/components/hud/surface';
import { HudPortalClassProvider } from '@/components/ui/portal-class';
import { SideSheet } from '@/components/ui/side-sheet';
import { useIsMobile } from '@/lib/hooks/common';
import type { LocationMarkerRef } from '@/types/campaign/world-location';

/** Mirrors DESKTOP_CLASS width; read by the map's top-right controls to step aside. */
const PANEL_WIDTH = 'max(22rem, min(46rem, 65vw))';

/** Below the desktop width the page opens from the sheet of a marker (z-50) and must lie over it. */
const SHEET_MOTION =
    'hud-form max-lg:z-50 duration-200 data-[state=closed]:animate-out data-[state=open]:animate-in motion-reduce:animate-none';

/** The map in full screen covers the header at z-50; elsewhere toasts (z-50) stay over the page. */
const OVER_FULLSCREEN =
    ' [:root[data-map-fullscreen]_&]:top-0 [:root[data-map-fullscreen]_&]:z-50';

const DESKTOP_CLASS =
    SHEET_MOTION +
    OVER_FULLSCREEN +
    ' right-0 top-[var(--world-location-top,var(--app-header-h))] w-[min(46rem,65vw)] min-w-[22rem] data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right';

const MOBILE_CLASS =
    SHEET_MOTION +
    ' inset-x-0 top-auto bottom-0 h-[75dvh] rounded-t-xl border-t border-l-0 data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom';

let dockedPanels = 0;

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
    const tl = useTranslations('worldLocation');

    const tc = useTranslations('common.ui');

    const isMobile = useIsMobile();

    const [trail, setTrail] = useState<LocationMarkerRef[]>([]);

    const current = trail.at(-1) ?? marker;

    const docked = open && !isMobile;

    useEffect(() => {
        if (!docked) return;

        const root = document.documentElement;

        dockedPanels += 1;

        root.style.setProperty('--world-location-w', PANEL_WIDTH);

        const header = document.querySelector<HTMLElement>('[data-app-header]');

        const syncTop = () =>
            root.style.setProperty(
                '--world-location-top',
                `${Math.max(0, header?.getBoundingClientRect().bottom ?? 0)}px`
            );

        syncTop();

        const observer = new ResizeObserver(syncTop);

        if (header) observer.observe(header);

        window.addEventListener('resize', syncTop);

        return () => {
            observer.disconnect();
            window.removeEventListener('resize', syncTop);
            dockedPanels -= 1;

            if (dockedPanels > 0) return;

            root.style.removeProperty('--world-location-w');
            root.style.removeProperty('--world-location-top');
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
                title={current.name}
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
