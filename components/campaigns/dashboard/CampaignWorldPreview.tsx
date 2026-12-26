'use client';

import { type CSSProperties, useMemo } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { cn } from '@/lib/utils';
import { revealMaskUrl } from '@/lib/utils/world/zones/reveal-mask-svg';
import type { WorldMapPreview } from '@/types/campaign/campaigns';

const IMAGE = 'absolute inset-0 size-full object-cover';

export function CampaignWorldPreview({
    href,
    worldMap,
    flush = false,
}: {
    href: string;
    worldMap: WorldMapPreview | null;
    flush?: boolean;
}) {
    const t = useTranslations('common');

    const tDashboard = useTranslations('dashboard');

    const fog = worldMap?.fog;

    const mask = useMemo(() => (fog ? revealMaskUrl(fog) : null), [fog]);

    return (
        <Link
            href={href}
            aria-label={
                worldMap
                    ? `${t('gameNavigation.world')}: ${worldMap.name}`
                    : t('gameNavigation.world')
            }
            className="group block h-full rounded-xl outline-offset-2 focus-visible:outline-2"
        >
            <section
                className={cn(
                    'flex h-full flex-col transition-colors',
                    !flush &&
                        'border-b border-hud-rule pb-4 group-hover:border-hud-muted'
                )}
                data-tour="dashboard.world-map"
            >
                <h2 className="hud-sc mb-3 flex items-baseline justify-between gap-2 text-sm tracking-[.06em] text-hud-ink">
                    <span>{t('gameNavigation.world')}</span>
                    {worldMap && (
                        <span className="max-w-[65%] truncate text-xs font-normal tracking-normal text-hud-muted">
                            {worldMap.name}
                        </span>
                    )}
                </h2>
                {worldMap ? (
                    <div className="hud-frame relative min-h-88 flex-1 overflow-hidden rounded-lg bg-hud-raised">
                        <div className="absolute inset-0 transition-transform duration-300 group-hover:scale-[1.02]">
                            {/* under fog the whole picture is never drawn, not even blurred */}
                            {!fog && (
                                <OptimizedImage
                                    src={worldMap.imageUrl}
                                    alt=""
                                    width={900}
                                    height={520}
                                    className={IMAGE}
                                    fallback={
                                        <span className="flex h-full items-center justify-center bg-hud-raised text-sm text-hud-muted">
                                            {worldMap.name}
                                        </span>
                                    }
                                />
                            )}
                            {mask && (
                                <div
                                    className="contents"
                                    style={{ '--reveal-mask': mask } as CSSProperties}
                                >
                                    <OptimizedImage
                                        src={worldMap.imageUrl}
                                        alt=""
                                        width={900}
                                        height={520}
                                        className={cn(IMAGE, 'world-preview-revealed')}
                                    />
                                </div>
                            )}
                        </div>
                        {fog && (
                            <span aria-hidden className="world-preview-veil" />
                        )}
                    </div>
                ) : (
                    <div className="flex min-h-88 flex-1 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-hud-rule bg-hud-page/30 px-4 text-center text-sm text-hud-muted">
                        <span>{tDashboard('page.worldMap.empty')}</span>
                        <span className="font-medium text-hud-ink">
                            {tDashboard('page.worldMap.create')}
                        </span>
                    </div>
                )}
            </section>
        </Link>
    );
}
