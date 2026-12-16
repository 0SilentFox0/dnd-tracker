'use client';

import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { PuzzlePreview } from '../PuzzlePreview';

import { HudIconButton } from '@/components/hud';
import { CanvasEditor } from '@/components/show/editor/canvas/CanvasEditor';
import { SlideFace } from '@/components/show/face/SlideFace';
import type { LayerEditing } from '@/lib/hooks/show';
import { isImageSlide } from '@/lib/utils/show/slide-look';
import type { Slide } from '@/types/show';

export function SlideCanvas({
    slide,
    index,
    count,
    onStep,
    edit,
}: {
    slide: Slide | null;
    index: number;
    count: number;
    onStep(dir: -1 | 1): void;
    edit?: LayerEditing;
}) {
    const te = useTranslations('showEditor');

    if (!slide) return null;

    return (
        <div className="flex min-h-0 flex-col items-center gap-2 lg:[container-type:size] lg:h-full lg:justify-center">
            {edit && isImageSlide(slide) ? (
                <CanvasEditor slide={slide} edit={edit} />
            ) : (
                <div className="hud-frame w-full rounded-lg p-2 [--hud-accent:var(--hud-muted)] lg:w-[min(100cqw,calc((100cqh-3.5rem)*16/9+1rem))]">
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
            )}
            <div className="flex items-center gap-1 rounded-full border border-hud-rule px-1 text-hud-bone">
                <HudIconButton
                    aria-label={te('workspace.prev')}
                    disabled={index <= 0}
                    onClick={() => onStep(-1)}
                >
                    <ChevronLeft className="size-4" />
                </HudIconButton>
                <span
                    aria-live="polite"
                    className="min-w-14 text-center text-sm tabular-nums"
                >
                    {te('workspace.counter', { index: index + 1, count })}
                </span>
                <HudIconButton
                    aria-label={te('workspace.next')}
                    disabled={index >= count - 1}
                    onClick={() => onStep(1)}
                >
                    <ChevronRight className="size-4" />
                </HudIconButton>
            </div>
        </div>
    );
}
