'use client';

import Image from 'next/image';

import { ShowWaiting } from './ShowWaiting';

import '@/components/show/face/show-stage.css';
import { SlideCaption } from '@/components/show/face/SlideCaption';
import { SlideFace, type SlideFaceLive } from '@/components/show/face/SlideFace';
import { PuzzleStage } from '@/components/show/puzzle/PuzzleStage';
import { ShowWorldStage } from '@/components/show/world/ShowWorldStage';
import { SLIDE_CROSSFADE_MS } from '@/lib/constants/media/show';
import { useSlideLayers } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';
import { isSupabaseStorageUrl, toMediaUrl } from '@/lib/utils/common/image-url';
import { stageMode, visibleSlide } from '@/lib/utils/show/player-view';
import type { ShowState } from '@/types/media/show';

const imageProps = (src: string) => ({
    src: toMediaUrl(src),
    fill: true,
    sizes: '100vw',
    unoptimized: !isSupabaseStorageUrl(src),
});

export function ShowStage({
    show,
    campaignId,
    isDM = false,
    userId = '',
    readOnly = false,
    live,
}: {
    show: ShowState | null;
    campaignId: string;
    isDM?: boolean;
    userId?: string;
    readOnly?: boolean;
    live?: SlideFaceLive;
}) {
    const current = visibleSlide(show);

    const layers = useSlideLayers(current);

    const puzzle =
        stageMode(show) === 'puzzle' &&
        current?.puzzle &&
        current.imageUrl &&
        show?.puzzle
            ? {
                  spec: current.puzzle,
                  imageUrl: current.imageUrl,
                  puzzle: show.puzzle,
              }
            : null;

    return (
        <div className="show-stage absolute inset-0 overflow-hidden">
            {!puzzle &&
                layers.map(({ slide, key, role }) => (
                    <div
                        key={key}
                        className={cn(
                            'absolute inset-0 bg-[var(--palette-art-shadow)]',
                            role !== 'ending' && 'motion-slide-in',
                            role === 'ending' && 'motion-slide-out'
                        )}
                        style={{ animationDuration: `${SLIDE_CROSSFADE_MS}ms` }}
                    >
                        <SlideFace
                            slide={slide}
                            variant="stage"
                            caption={false}
                            priority
                            running={role === 'top'}
                            live={role === 'top' ? live : undefined}
                        />
                    </div>
                ))}
            {puzzle && (
                <PuzzleStage
                    campaignId={campaignId}
                    isDM={isDM}
                    readOnly={readOnly}
                    userId={userId}
                    {...puzzle}
                />
            )}
            {puzzle ? null : current ? (
                <SlideCaption key={current.id} slide={current} />
            ) : (
                !show?.battle && <ShowWaiting paused={!!show?.curtain} />
            )}
            {show?.world && stageMode(show) === 'world' && (
                <ShowWorldStage
                    campaignId={campaignId}
                    world={show.world}
                    isDM={isDM}
                    readOnly={readOnly}
                />
            )}
            <div
                data-slide-preload
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-0"
            >
                {show?.nextImageUrl && (
                    <Image
                        {...imageProps(show.nextImageUrl)}
                        alt=""
                        loading="eager"
                    />
                )}
                {show?.cover?.slide.imageUrl &&
                    current?.id !== show.cover.slide.id && (
                        <Image
                            {...imageProps(show.cover.slide.imageUrl)}
                            alt=""
                            loading="eager"
                        />
                    )}
            </div>
        </div>
    );
}
