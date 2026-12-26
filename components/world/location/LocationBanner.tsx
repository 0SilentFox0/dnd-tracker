'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { MapPin } from 'lucide-react';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { HudButton } from '@/components/hud';
import { HudPill } from '@/components/hud/page';
import { MapFileDropzone } from '@/components/world/editor/maps/MapFileDropzone';
import { MARKER_ICON } from '@/components/world/marker-icons';
import { isLocationTemplateKey } from '@/lib/constants/campaign/world-location-templates';
import { useOptionalNotify } from '@/lib/hooks/common';
import { useLocationImageUpload } from '@/lib/hooks/world';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { cn } from '@/lib/utils';
import type { WorldMarker } from '@/types/campaign/world';

const BANNER_ACTION =
    'min-h-10 rounded-lg border border-hud-rule bg-hud-panel px-3 py-1 text-base';

function BannerActions({
    replacing,
    onReplacing,
    onRemove,
}: {
    replacing: boolean;
    onReplacing(on: boolean): void;
    onRemove(): void;
}) {
    const t = useTranslations('worldLocation.banner');

    const tc = useTranslations('common.actions');

    return (
        <div className="flex justify-center gap-2">
            <HudButton
                className={BANNER_ACTION}
                onClick={() => onReplacing(!replacing)}
            >
                {replacing ? tc('cancel') : t('replace')}
            </HudButton>
            {replacing ? null : (
                <HudButton className={BANNER_ACTION} onClick={onRemove}>
                    {t('remove')}
                </HudButton>
            )}
        </div>
    );
}

export function LocationBanner({
    campaignId,
    marker,
    page,
    shownInJourney = false,
    onBanner,
}: {
    campaignId: string;
    marker: Pick<WorldMarker, 'name' | 'icon'>;
    page: { bannerUrl: string | null; kind: string | null };
    /** The banner is the picture of the row in "Where next" as well. */
    shownInJourney?: boolean;
    onBanner?: (url: string | null) => void;
}) {
    const t = useTranslations('worldLocation.banner');

    const tt = useTranslator('worldLocation');

    const notify = useOptionalNotify();

    const { upload, uploading } = useLocationImageUpload(campaignId);

    const [replacing, setReplacing] = useState(false);

    const { bannerUrl, kind } = page;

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

    const cover = bannerUrl && !showDropzone;

    return (
        <header>
            {cover ? (
                <div className="relative">
                    <OptimizedImage
                        src={bannerUrl}
                        alt={t('alt', { name: marker.name })}
                        width={1200}
                        height={400}
                        className="h-52 w-full object-cover"
                    />
                    <div
                        aria-hidden
                        className="absolute inset-0 bg-linear-to-b from-transparent from-50% to-hud-panel"
                    />
                </div>
            ) : null}
            {showDropzone ? (
                <div className="px-5 pt-4">
                    <MapFileDropzone file={null} onFile={(f) => void pick(f)} />
                </div>
            ) : null}
            <div
                className={cn(
                    'relative space-y-2 px-6 text-center',
                    cover ? '-mt-9' : 'pt-4'
                )}
            >
                {isLocationTemplateKey(kind) ? (
                    <HudPill tone="meta" icon={<Icon aria-hidden />}>
                        {tt(`templates.${kind}.name`)}
                    </HudPill>
                ) : null}
                <div
                    aria-hidden
                    className="mx-auto flex w-40 items-center gap-2"
                >
                    <span className="h-px flex-1 bg-hud-line" />
                    <span className="size-1.5 rotate-45 bg-hud-faint-deco" />
                    <span className="h-px flex-1 bg-hud-line" />
                </div>
                {onBanner && bannerUrl ? (
                    <BannerActions
                        replacing={replacing}
                        onReplacing={setReplacing}
                        onRemove={() => onBanner(null)}
                    />
                ) : null}
                {onBanner && shownInJourney ? (
                    <p className="text-sm text-hud-muted">
                        {t('shownInJourney')}
                    </p>
                ) : null}
                {uploading ? (
                    <p role="status" className="text-sm text-hud-muted">
                        {t('uploading')}
                    </p>
                ) : null}
            </div>
        </header>
    );
}
