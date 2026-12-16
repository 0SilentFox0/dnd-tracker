'use client';

import { type ReactNode,useEffect, useMemo, useState } from 'react';
import Image from 'next/image';

import { ImageRectFrame } from './layers/ImageRectFrame';
import { SlideLayers } from './layers/SlideLayers';
import { SlideCaption } from './SlideCaption';
import { TextSlideView } from './TextSlideView';

import { useElementSize, useReducedMotion } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import { isSupabaseStorageUrl, toMediaUrl } from '@/lib/utils/common/image-url';
import { type LayerPreview,withPreview } from '@/lib/utils/show/layers/draft-layers';
import { imageRect, type Rect, type Size } from '@/lib/utils/show/layers/geometry';
import { lookOf } from '@/lib/utils/show/slide-look';
import type { Slide } from '@/types/show';

const SIZES = { stage: '100vw', canvas: '(min-width: 1024px) 60vw, 100vw' };

export interface SlideFaceEdit {
    hidden: ReadonlySet<string>;
    preview: LayerPreview | null;
    surface: ReactNode;
    onFrame?(rect: Rect | null, natural: Size | null): void;
}

export function SlideFace({
    slide,
    variant,
    priority = false,
    caption = true,
    edit,
}: {
    slide: Slide;
    variant: 'stage' | 'canvas';
    priority?: boolean;
    caption?: boolean;
    edit?: SlideFaceEdit;
}) {
    const reduced = useReducedMotion();

    const { ref, size } = useElementSize<HTMLDivElement>({ contentBox: true });

    const [loaded, setLoaded] = useState<{ url: string; size: Size } | null>(
        null
    );

    const look = lookOf(slide);

    const natural =
        loaded && loaded.url === slide.imageUrl ? loaded.size : null;

    const focusX = look.focus.x;

    const focusY = look.focus.y;

    const rect = useMemo(
        () =>
            natural
                ? imageRect(size, natural, look.fit, { x: focusX, y: focusY })
                : null,
        [size, natural, look.fit, focusX, focusY]
    );

    const onFrame = edit?.onFrame;

    useEffect(() => {
        onFrame?.(rect, natural);
    }, [onFrame, rect, natural]);

    const layers = useMemo(
        () =>
            edit
                ? withPreview(slide.layers ?? [], edit.preview).filter(
                      (l) => !edit.hidden.has(l.id)
                  )
                : (slide.layers ?? []),
        [slide.layers, edit]
    );

    if (!slide.imageUrl) return <TextSlideView slide={slide} />;

    const cover = look.fit === 'cover';

    return (
        <>
            <div ref={ref} className="absolute inset-0 overflow-hidden">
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
                        onLoad={(e) => {
                            const { naturalWidth, naturalHeight } =
                                e.currentTarget;

                            if (naturalWidth && naturalHeight && slide.imageUrl)
                                setLoaded({
                                    url: slide.imageUrl,
                                    size: {
                                        width: naturalWidth,
                                        height: naturalHeight,
                                    },
                                });
                        }}
                    />
                    {rect && natural && (
                        <ImageRectFrame rect={rect}>
                            <SlideLayers
                                layers={layers}
                                aspect={natural.width / natural.height}
                                motion={{
                                    appear: variant === 'stage' && !reduced,
                                }}
                            />
                            {edit?.surface}
                        </ImageRectFrame>
                    )}
                </div>
            </div>
            {caption && (
                <SlideCaption slide={slide} animated={variant === 'stage'} />
            )}
        </>
    );
}
