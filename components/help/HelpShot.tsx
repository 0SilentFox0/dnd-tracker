'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import { shotSrc } from '@/lib/onboarding/help/shot-meta';
import type { ShotMeta } from '@/lib/onboarding/help/shots';
import { cn } from '@/lib/utils';

const HelpShotZoom = dynamic(
    () => import('./HelpShotZoom').then((m) => m.HelpShotZoom),
    { ssr: false }
);

interface Shot {
    id: string;
    meta: ShotMeta;
    caption: string;
}

function ShotImage({ shot, sizes }: { shot: Shot; sizes: string }) {
    const { id, meta, caption } = shot;

    return (
        <span className="relative block overflow-hidden rounded-lg border border-hud-line">
            <Image
                src={shotSrc(id)}
                alt={caption}
                width={meta.width}
                height={meta.height}
                sizes={sizes}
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
    );
}

export function HelpShot({
    shot,
    zoomable = true,
}: {
    shot: Shot;
    zoomable?: boolean;
}) {
    const t = useTranslations('common.helpSearch.shot');

    const [open, setOpen] = useState(false);

    // stays mounted after the first opening, for the exit animation
    const [loaded, setLoaded] = useState(false);

    const portrait = shot.meta.height > shot.meta.width;

    const image = (
        <ShotImage
            shot={shot}
            sizes={portrait ? '20rem' : '(min-width: 48rem) 44rem, 100vw'}
        />
    );

    return (
        <figure
            className={cn('mx-auto space-y-1', portrait && 'max-w-xs')}
            // a narrow crop is not blown up past its own pixels
            style={portrait ? undefined : { maxWidth: shot.meta.width }}
        >
            {zoomable ? (
                <HudButton
                    aria-label={t('enlarge')}
                    onClick={() => {
                        setLoaded(true);
                        setOpen(true);
                    }}
                    className="block w-full cursor-zoom-in rounded-lg"
                >
                    {image}
                </HudButton>
            ) : (
                image
            )}
            <figcaption className="text-xs text-hud-muted">
                {shot.caption}
            </figcaption>
            {loaded && (
                <HelpShotZoom
                    open={open}
                    onOpenChange={setOpen}
                    title={t('title')}
                    description={shot.caption}
                >
                    <ShotImage
                        shot={shot}
                        sizes={portrait ? '24rem' : '96vw'}
                    />
                </HelpShotZoom>
            )}
        </figure>
    );
}
