'use client';

import { useTranslations } from 'next-intl';

import { LocationPageBody } from './LocationPageBody';

import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import type { WorldMarker } from '@/types/world';

export function LocationPageDialog({
    campaignId,
    marker,
    open,
    onOpenChange,
}: {
    campaignId: string;
    marker: Pick<WorldMarker, 'id' | 'name' | 'icon'>;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const t = useTranslations('world.location.dialog');

    return (
        <ResponsiveDialog
            hud
            size="lg"
            open={open}
            onOpenChange={onOpenChange}
            title={t('title')}
        >
            {open ? (
                <LocationPageBody campaignId={campaignId} marker={marker} />
            ) : null}
        </ResponsiveDialog>
    );
}
