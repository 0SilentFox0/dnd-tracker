'use client';

import Image from 'next/image';

import { SlideCaption } from './SlideCaption';
import { TextSlideView } from './TextSlideView';

import { useReducedMotion } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import { isSupabaseStorageUrl, toMediaUrl } from '@/lib/utils/common/image-url';
import { lookOf } from '@/lib/utils/show/slide-look';
import type { Slide } from '@/types/show';

const SIZES = { stage: '100vw', canvas: '(min-width: 1024px) 60vw, 100vw' };

export function SlideFace({
    slide,
    variant,
    priority = false,
    caption = true,
}: {
    slide: Slide;
    variant: 'stage' | 'canvas';
    priority?: boolean;
    caption?: boolean;
}) {
    const reduced = useReducedMotion();

    if (!slide.imageUrl) return <TextSlideView slide={slide} />;

    const look = lookOf(slide);

    const cover = look.fit === 'cover';

    return (
        <>
            <div className="absolute inset-0 overflow-hidden">
                <div
                    className={cn(
                        'absolute inset-0',
                        look.kenBurns && !reduced && `motion-kb-${look.kenBurns}`
                    )}
                >
                    <Image
                        src={toMediaUrl(slide.imageUrl)}
                        fill
                        sizes={SIZES[variant]}
                        unoptimized={!isSupabaseStorageUrl(slide.imageUrl)}
                        alt={slide.title ?? ''}
                        className={cover ? 'object-cover' : 'object-contain'}
                        style={
                            cover
                                ? {
                                      objectPosition: `${look.focus.x * 100}% ${look.focus.y * 100}%`,
                                  }
                                : undefined
                        }
                        priority={priority}
                    />
                </div>
            </div>
            {caption && (
                <SlideCaption slide={slide} animated={variant === 'stage'} />
            )}
        </>
    );
}
