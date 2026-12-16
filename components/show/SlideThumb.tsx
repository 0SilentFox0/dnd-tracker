import { useState } from 'react';
import { Type } from 'lucide-react';

import { OptimizedImage } from '@/components/common/entity/OptimizedImage';
import { ThumbLayers } from '@/components/show/face/layers/ThumbLayers';
import { cn } from '@/lib/utils';
import type { Size } from '@/lib/utils/show/layers/geometry';
import type { Slide } from '@/types/show';

const firstWords = (text: string) => text.split(/\s+/).slice(0, 6).join(' ');

export function SlideThumb({
    slide,
    width,
    height,
    className,
    label = false,
    alt = '',
    layers,
}: {
    slide: Pick<Slide, 'imageUrl' | 'title' | 'text' | 'layers' | 'focus'>;
    width: number;
    height: number;
    className?: string;
    label?: boolean;
    alt?: string;
    layers?: { fit: 'contain' | 'cover' };
}) {
    const [natural, setNatural] = useState<Size | null>(null);

    if (slide.imageUrl && layers && slide.layers?.length)
        return (
            <span className={cn('relative block overflow-hidden', className)}>
                <OptimizedImage
                    src={slide.imageUrl}
                    alt={alt}
                    width={width}
                    height={height}
                    className={`size-full object-${layers.fit}`}
                    onNaturalSize={setNatural}
                />
                <ThumbLayers
                    slide={{ id: '', ...slide }}
                    fit={layers.fit}
                    natural={natural}
                />
            </span>
        );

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
