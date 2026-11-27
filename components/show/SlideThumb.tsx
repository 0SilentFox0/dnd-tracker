import { Type } from 'lucide-react';

import { OptimizedImage } from '@/components/common/entity/OptimizedImage';
import { cn } from '@/lib/utils';
import type { Slide } from '@/types/show';

const firstWords = (text: string) => text.split(/\s+/).slice(0, 6).join(' ');

export function SlideThumb({
    slide,
    width,
    height,
    className,
    label = false,
    alt = '',
}: {
    slide: Pick<Slide, 'imageUrl' | 'title' | 'text'>;
    width: number;
    height: number;
    className?: string;
    label?: boolean;
    alt?: string;
}) {
    if (slide.imageUrl)
        return (
            <OptimizedImage
                src={slide.imageUrl}
                alt={alt}
                width={width}
                height={height}
                className={className}
            />
        );

    return (
        <span
            data-testid="text-slide-thumb"
            className={cn(
                'flex items-center justify-center gap-1 overflow-hidden bg-black/60 px-1 text-hud-muted',
                className
            )}
        >
            <Type aria-hidden className="size-4 shrink-0" />
            {label && (
                <span className="line-clamp-2 min-w-0 text-xs text-hud-bone">
                    {slide.title ?? firstWords(slide.text ?? '')}
                </span>
            )}
        </span>
    );
}
