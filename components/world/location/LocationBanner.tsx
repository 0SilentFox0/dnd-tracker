'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { MapPin } from 'lucide-react';

import { OptimizedImage } from '@/components/common/entity/OptimizedImage';
import { HudButton } from '@/components/hud';
import { MapFileDropzone } from '@/components/world/editor/maps/MapFileDropzone';
import { MARKER_ICON } from '@/components/world/marker-icons';
import { useOptionalNotify } from '@/lib/hooks/common';
import { useLocationImageUpload } from '@/lib/hooks/world';
import type { WorldMarker } from '@/types/world';

export function LocationBanner({
    campaignId,
    marker,
    bannerUrl,
    onBanner,
}: {
    campaignId: string;
    marker: Pick<WorldMarker, 'name' | 'icon'>;
    bannerUrl: string | null;
    onBanner?: (url: string | null) => void;
}) {
    const t = useTranslations('world.location.banner');

    const notify = useOptionalNotify();

    const { upload, uploading } = useLocationImageUpload(campaignId);

    const [replacing, setReplacing] = useState(false);

    const Icon = (marker.icon && MARKER_ICON[marker.icon]) || MapPin;

    const pick = async (file: File | null) => {
        if (!file || !onBanner) return;

        try {
            const url = await upload(file, 'banner');

            onBanner(url);
            setReplacing(false);
        } catch (e) {
            notify(e instanceof Error ? e.message : t('uploadFailed'));
        }
    };

    const showDropzone = onBanner && (!bannerUrl || replacing);

    return (
        <div className="space-y-2">
            {bannerUrl && !showDropzone ? (
                <OptimizedImage
                    src={bannerUrl}
                    alt={t('alt', { name: marker.name })}
                    width={1200}
                    height={400}
                    className="h-40 w-full rounded-lg object-cover"
                />
            ) : null}
            {showDropzone ? (
                <MapFileDropzone file={null} onFile={(f) => void pick(f)} />
            ) : null}
            <div className="flex items-center gap-2">
                <Icon className="size-5 shrink-0 text-hud-ink" aria-hidden />
                <h2 className="hud-sc min-w-0 flex-1 truncate text-xl text-hud-ink">
                    {marker.name}
                </h2>
                {onBanner && bannerUrl && !showDropzone ? (
                    <>
                        <HudButton
                            className="rounded-lg border border-hud-rule px-2 py-1 text-xs"
                            onClick={() => setReplacing(true)}
                        >
                            {t('replace')}
                        </HudButton>
                        <HudButton
                            className="rounded-lg border border-hud-rule px-2 py-1 text-xs"
                            onClick={() => onBanner(null)}
                        >
                            {t('remove')}
                        </HudButton>
                    </>
                ) : null}
                {showDropzone && bannerUrl ? (
                    <HudButton
                        className="rounded-lg border border-hud-rule px-2 py-1 text-xs"
                        onClick={() => setReplacing(false)}
                    >
                        {t('cancel')}
                    </HudButton>
                ) : null}
            </div>
            {uploading ? (
                <p role="status" className="text-xs text-hud-muted">
                    {t('uploading')}
                </p>
            ) : null}
        </div>
    );
}
