'use client';

import type { CSSProperties, ReactNode } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { BadgeFrame, CompassMark, StarDivider } from './ornaments';

import { useDeck } from '@/lib/hooks/show';
import { isSupabaseStorageUrl, normalizeImageUrl } from '@/lib/utils/common/image-url';
import {
    DEFAULT_BANNER_POSITION,
    DEFAULT_SCENE_BANNER,
    type SceneCover,
} from '@/lib/utils/scenario/cover';

type Resolved = { src: string; position: string; alt: string };

export function useBannerImage(
    campaignId: string,
    cover: SceneCover,
    title: string
): Resolved {
    const t = useTranslations('scenarioDesk.banner');

    const deckId = cover.kind === 'default' || cover.kind === 'url' ? null : cover.deckId;

    // the deck is usually cached by the show dock; never refetch just for the banner
    const deck = useDeck(campaignId, deckId, { refetchOnMount: false });

    const fallback = {
        src: DEFAULT_SCENE_BANNER,
        position: DEFAULT_BANNER_POSITION,
        alt: '',
    };

    if (cover.kind === 'url')
        return { ...fallback, src: cover.url, position: '50% 50%', alt: t('alt', { title }) };

    if (cover.kind === 'default') return fallback;

    const slide = deck.data?.slides.find((s) => s.id === cover.slideId);

    if (!slide?.imageUrl) return fallback;

    return {
        src: slide.imageUrl,
        position: `${(slide.focus?.x ?? 0.5) * 100}% ${(slide.focus?.y ?? 0.5) * 100}%`,
        alt: '',
    };
}

export function SceneBanner({
    campaignId,
    cover,
    badge,
    title,
    tools,
    meta,
    edit,
}: {
    campaignId: string;
    cover: SceneCover;
    badge: string;
    title: ReactNode;
    tools?: ReactNode;
    meta?: ReactNode;
    /** Edit mode: the title is not the page heading, the editor fills the slot over the image. */
    edit?: { slot: (el: HTMLElement | null) => void };
}) {
    const image = useBannerImage(
        campaignId,
        cover,
        typeof title === 'string' ? title : ''
    );

    const src = normalizeImageUrl(image.src);

    const editSlot = edit?.slot;

    return (
        <div className="sd-banner-wrap">
            <div className="sd-banner">
                <Image
                    src={src}
                    alt={image.alt}
                    fill
                    priority
                    sizes="(max-width: 860px) 100vw, 60vw"
                    unoptimized={
                        !src.startsWith('/') && !isSupabaseStorageUrl(src)
                    }
                    referrerPolicy="no-referrer"
                    className="sd-banner-img"
                    style={{ objectPosition: image.position } as CSSProperties}
                />
                {tools && <div className="sd-banner-tools">{tools}</div>}
                {editSlot && <div ref={editSlot} className="sd-banner-slot" />}
            </div>
            <div className="sd-head">
                {badge && (
                    <span className="sd-badge">
                        <BadgeFrame />
                        <span className="inline-flex items-center gap-2">
                            <CompassMark className="size-4" />
                            {badge}
                        </span>
                    </span>
                )}
                {!editSlot ? (
                    <h1 className="sd-title">{title}</h1>
                ) : (
                    <div className="sd-title">{title}</div>
                )}
                <StarDivider className="sd-orn" />
                {meta && <div className="sd-meta">{meta}</div>}
            </div>
        </div>
    );
}
