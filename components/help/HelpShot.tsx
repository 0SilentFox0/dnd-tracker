'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import { shotSrc, shownWidth } from '@/lib/onboarding/help/shot-meta';
import type { ShotMeta } from '@/lib/onboarding/help/shots';

const HelpShotZoom = dynamic(
    () => import('./HelpShotZoom').then((m) => m.HelpShotZoom),
    { ssr: false }
);

interface Shot {
    id: string;
    meta: ShotMeta;
    caption: string;
}

function ShotImage({ shot }: { shot: Shot }) {
    const { id, meta, caption } = shot;

    return (
        <span className="help-frame">
            <span className="relative block overflow-hidden rounded-lg">
                <Image
                    src={shotSrc(id)}
                    alt={caption}
                    width={meta.width}
                    height={meta.height}
                    // already a WebP at 2x: the optimizer would compress it a second time
                    unoptimized
                    className="h-auto w-full"
                />
                {meta.box && (
                    // the pictures are dark in both palettes, so the frame does not follow the parchment accent
                    <span
                        data-slot="shot-frame"
                        aria-hidden
                        className="pointer-events-none absolute rounded-lg border-3 border-amber-300 shadow-[0_0_12px_rgba(0,0,0,.6)]"
                        style={{
                            left: `${meta.box.x}%`,
                            top: `${meta.box.y}%`,
                            width: `${meta.box.w}%`,
                            height: `${meta.box.h}%`,
                        }}
                    />
                )}
            </span>
        </span>
    );
}

export function HelpShot({
    shot,
    inWindow = false,
}: {
    shot: Shot;
    /** drawn in the search window */
    inWindow?: boolean;
}) {
    const t = useTranslations('common.helpSearch.shot');

    const [open, setOpen] = useState(false);

    // stays mounted after the first opening, for the exit animation
    const [loaded, setLoaded] = useState(false);

    const image = <ShotImage shot={shot} />;

    const { width, height } = shot.meta;

    return (
        // the frame is added around the picture, so the picture itself keeps its own pixels
        <figure
            className="mx-auto space-y-1.5"
            style={{
                maxWidth: `calc(${shownWidth(shot.meta)}px + var(--help-frame-extra))`,
            }}
        >
            <HudButton
                aria-label={`${t('enlarge')}: ${shot.caption}`}
                onClick={(e) => {
                    // Safari does not focus a clicked button; the zoom returns focus here
                    e.currentTarget.focus();
                    setLoaded(true);
                    setOpen(true);
                }}
                className="block w-full cursor-zoom-in rounded-lg"
            >
                {image}
            </HudButton>
            <figcaption className="px-1.5 pt-1.5 text-sm text-(--help-caption) @4xl:text-base">
                {shot.caption}
            </figcaption>
            {loaded && (
                <HelpShotZoom
                    open={open}
                    onOpenChange={setOpen}
                    title={t('title')}
                    inWindow={inWindow}
                    description={shot.caption}
                >
                    {/* also narrow enough for the whole shot to fit the window height */}
                    <div
                        className="help-article mx-auto p-1"
                        style={{
                            maxWidth: `calc(min(${width}px, (90dvh - 13rem) * ${width / height}) + var(--help-frame-extra))`,
                        }}
                    >
                        <ShotImage shot={shot} />
                    </div>
                </HelpShotZoom>
            )}
        </figure>
    );
}
