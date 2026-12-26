'use client';

import { type CSSProperties, useState } from 'react';
import { Type } from 'lucide-react';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { ThumbLayers } from '@/components/show/face/layers/ThumbLayers';
import { cn } from '@/lib/utils';
import type { Size } from '@/lib/utils/show/layers/geometry';
import type { Slide } from '@/types/media/show';
import type { SlideLayer } from '@/types/media/show-layers';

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
    // resolved: the layers already on (public face with flips), drawn as given
    layers?: { fit: 'contain' | 'cover'; resolved?: SlideLayer[] };
}) {
    const [measured, setMeasured] = useState<{
        url: string;
        size: Size;
    } | null>(null);

    const natural =
        measured && measured.url === slide.imageUrl ? measured.size : null;

    if (slide.imageUrl && layers)
        return (
            <span
                className={cn('relative block overflow-hidden', className)}
                style={
                    {
                        '--thumb-focus': `${(slide.focus?.x ?? 0.5) * 100}% ${(slide.focus?.y ?? 0.5) * 100}%`,
                    } as CSSProperties
                }
            >
                <OptimizedImage
                    src={slide.imageUrl}
                    alt={alt}
                    width={width}
                    height={height}
                    className={cn(
                        'size-full [object-position:var(--thumb-focus)]',
                        layers.fit === 'cover' ? 'object-cover' : 'object-contain'
                    )}
                    onNaturalSize={(size) =>
                        setMeasured({ url: slide.imageUrl ?? '', size })
                    }
                />
                <ThumbLayers
                    layers={layers.resolved ?? slide.layers ?? []}
                    resolved={!!layers.resolved}
                    focus={slide.focus}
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
