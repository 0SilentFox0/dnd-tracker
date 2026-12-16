'use client';

import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { PuzzlePreview } from '../PuzzlePreview';

import { HudIconButton } from '@/components/hud';
import { SlideFace } from '@/components/show/face/SlideFace';
import type { Slide } from '@/types/show';

export function SlideCanvas({
    slide,
    index,
    count,
    onStep,
}: {
    slide: Slide | null;
    index: number;
    count: number;
    onStep(dir: -1 | 1): void;
}) {
    const t = useTranslations('show');

    if (!slide) return null;

    return (
        <div className="min-h-0 lg:flex lg:h-full lg:items-center lg:justify-center lg:[container-type:size]">
            <div className="hud-frame w-full rounded-lg p-2 [--hud-accent:var(--hud-muted)] lg:w-[min(100cqw,calc((100cqh-1rem)*16/9+1rem))]">
                <div className="show-stage relative aspect-video w-full overflow-hidden rounded-sm">
                    {slide.puzzle ? (
                        <div className="absolute inset-0 flex items-center justify-center">
                            <PuzzlePreview
                                spec={slide.puzzle}
                                imageUrl={slide.imageUrl ?? ''}
                            />
                        </div>
                    ) : (
                        <SlideFace slide={slide} variant="canvas" />
                    )}
                    <div className="absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full bg-[color-mix(in_srgb,var(--palette-art-shadow)_75%,transparent)] px-1 text-[var(--stage-ink)]">
                        <HudIconButton
                            aria-label={t('workspace.prev')}
                            className="size-7 text-[var(--stage-ink)]"
                            disabled={index <= 0}
                            onClick={() => onStep(-1)}
                        >
                            <ChevronLeft className="size-4" />
                        </HudIconButton>
                        <span
                            aria-live="polite"
                            className="min-w-14 text-center text-sm tabular-nums"
                        >
                            {t('workspace.counter', { index: index + 1, count })}
                        </span>
                        <HudIconButton
                            aria-label={t('workspace.next')}
                            className="size-7 text-[var(--stage-ink)]"
                            disabled={index >= count - 1}
                            onClick={() => onStep(1)}
                        >
                            <ChevronRight className="size-4" />
                        </HudIconButton>
                    </div>
                </div>
            </div>
        </div>
    );
}
