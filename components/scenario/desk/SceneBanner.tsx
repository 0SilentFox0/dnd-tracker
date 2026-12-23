'use client';

import type { CSSProperties, ReactNode } from 'react';
import Image from 'next/image';

import { BadgeFrame, CompassMark, StarDivider } from './ornaments';

import { useBannerImage } from '@/lib/hooks/scenario';
import { normalizeImageUrl } from '@/lib/utils/common/image-url';
import { coverUnoptimized, type SceneCover } from '@/lib/utils/scenario/cover';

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
    /** Edit mode: the editor fills the slot over the image. */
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
                    unoptimized={coverUnoptimized(src)}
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
                <h1 className="sd-title">{title}</h1>
                <StarDivider className="sd-orn" />
                {meta && <div className="sd-meta">{meta}</div>}
            </div>
        </div>
    );
}
