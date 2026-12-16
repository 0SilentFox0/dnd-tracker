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
        <div className="flex flex-col gap-2">
            <div className="hud-frame rounded-lg p-2 [--hud-accent:var(--hud-muted)]">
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
                </div>
            </div>
            <div className="flex items-center justify-center gap-3">
                <HudIconButton
                    aria-label={t('workspace.prev')}
                    disabled={index <= 0}
                    onClick={() => onStep(-1)}
                >
                    <ChevronLeft className="size-4" />
                </HudIconButton>
                <span
                    aria-live="polite"
                    className="min-w-16 text-center text-sm text-hud-muted tabular-nums"
                >
                    {t('workspace.counter', { index: index + 1, count })}
                </span>
                <HudIconButton
                    aria-label={t('workspace.next')}
                    disabled={index >= count - 1}
                    onClick={() => onStep(1)}
                >
                    <ChevronRight className="size-4" />
                </HudIconButton>
            </div>
        </div>
    );
}
