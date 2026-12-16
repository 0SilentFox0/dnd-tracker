import Image from 'next/image';

import { SlideCaption } from './SlideCaption';
import { TextSlideView } from './TextSlideView';

import { isSupabaseStorageUrl, toMediaUrl } from '@/lib/utils/common/image-url';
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
    if (!slide.imageUrl) return <TextSlideView slide={slide} />;

    return (
        <>
            <Image
                src={toMediaUrl(slide.imageUrl)}
                fill
                sizes={SIZES[variant]}
                unoptimized={!isSupabaseStorageUrl(slide.imageUrl)}
                alt={slide.title ?? ''}
                className="object-contain"
                priority={priority}
            />
            {caption && (
                <SlideCaption slide={slide} animated={variant === 'stage'} />
            )}
        </>
    );
}
