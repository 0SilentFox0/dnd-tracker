'use client';

import { PuzzlePreview } from '../PuzzlePreview';
import { SlidePager } from './SlidePager';

import { CanvasEditor } from '@/components/show/editor/canvas/CanvasEditor';
import { CanvasFrame } from '@/components/show/editor/canvas/CanvasFrame';
import { SlideFace } from '@/components/show/face/SlideFace';
import type { LayerEditing } from '@/lib/hooks/show';
import { isImageSlide } from '@/lib/utils/show/slide-look';
import type { Slide } from '@/types/media/show';

export function SlideCanvas({
    slide,
    index,
    count,
    onStep,
    edit,
    wide = false,
}: {
    slide: Slide | null;
    index: number;
    count: number;
    onStep(dir: -1 | 1): void;
    edit?: LayerEditing;
    wide?: boolean;
}) {
    if (!slide) return null;

    return (
        <div className="grid min-h-0 min-w-0 gap-2 lg:h-full lg:grid-rows-[minmax(0,1fr)_auto]">
            {edit && isImageSlide(slide) ? (
                <CanvasEditor slide={slide} edit={edit} fill={wide} />
            ) : (
                <CanvasFrame fill={wide}>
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
                </CanvasFrame>
            )}
            {!wide && (
                <SlidePager index={index} count={count} onStep={onStep} />
            )}
        </div>
    );
}
