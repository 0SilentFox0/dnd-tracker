'use client';

import { type ReactNode, useMemo } from 'react';
import Image from 'next/image';

import { LightningFlash, StrikeFlash } from './layers/CssAtmosphere';
import { fxModeOf } from './layers/effect-map';
import { ImageRectFrame } from './layers/ImageRectFrame';
import { SlideLayers } from './layers/SlideLayers';
import { LiveInkSvg } from './LiveInkSvg';
import { SlideCaption } from './SlideCaption';
import { TextSlideView } from './TextSlideView';
import { useSlideImageRect } from './useSlideImageRect';

import { useReducedMotion } from '@/lib/hooks/common';
import type { EphemeralInkStore } from '@/lib/hooks/show/live';
import { useLayerExits } from '@/lib/hooks/show/live/useLayerExits';
import { cn } from '@/lib/utils';
import { isSupabaseStorageUrl, toMediaUrl } from '@/lib/utils/common/image-url';
import { type LayerPreview,withPreview } from '@/lib/utils/show/layers/draft-layers';
import type { Rect, Size } from '@/lib/utils/show/layers/geometry';
import { lookOf } from '@/lib/utils/show/slide-look';
import type { Slide } from '@/types/media/show';
import type {
    EffectIntensity,
    LiveStroke,
    SlideLayer,
} from '@/types/media/show-layers';

const SIZES = { stage: '100vw', canvas: '(min-width: 1024px) 60vw, 100vw' };

export interface SlideFaceEdit {
    hidden: ReadonlySet<string>;
    preview: LayerPreview | null;
    animate: boolean;
    surface: ReactNode;
    onFrame?(rect: Rect | null, natural: Size | null): void;
}

export interface SlideFaceLive {
    stored: readonly LiveStroke[];
    ink: EphemeralInkStore;
    strike: { n: number; intensity: EffectIntensity } | null;
    surface?: ReactNode;
}

function maxLightning(layers: readonly SlideLayer[]): 1 | 2 | 3 | null {
    let max: 1 | 2 | 3 | null = null;

    for (const l of layers)
        if (l.type === 'effect' && l.kind === 'lightning')
            max = Math.max(max ?? 0, l.intensity) as 1 | 2 | 3;

    return max;
}

function Flashes({
    layers,
    strike,
}: {
    layers: readonly SlideLayer[];
    strike?: SlideFaceLive['strike'];
}) {
    const lightning = maxLightning(layers);

    return (
        <>
            {lightning && <LightningFlash intensity={lightning} />}
            {strike && (
                <StrikeFlash key={strike.n} intensity={strike.intensity} />
            )}
        </>
    );
}

const aspectOf = ({ width, height }: Size) => width / height;

export function SlideFace({
    slide,
    variant,
    priority = false,
    caption = true,
    running = true,
    edit,
    live,
}: {
    slide: Slide;
    variant: 'stage' | 'canvas';
    priority?: boolean;
    caption?: boolean;
    running?: boolean;
    edit?: SlideFaceEdit;
    live?: SlideFaceLive;
}) {
    const reduced = useReducedMotion();

    const look = lookOf(slide);

    const { ref, frame, onLoad } = useSlideImageRect(
        slide.imageUrl,
        look,
        edit?.onFrame
    );

    const layers = useMemo(
        () =>
            edit
                ? withPreview(slide.layers ?? [], edit.preview).filter(
                      (l) => !edit.hidden.has(l.id)
                  )
                : (slide.layers ?? []),
        [slide.layers, edit]
    );

    const exits = useLayerExits(layers, {
        key: slide.id,
        enabled: variant === 'stage' && !edit && !reduced,
    });

    if (!slide.imageUrl) return <TextSlideView slide={slide} />;

    const fx = fxModeOf({
        reduced,
        variant,
        running,
        animate: edit?.animate ?? false,
    });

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
                        draggable={false}
                        className={cover ? 'object-cover' : 'object-contain'}
                        style={
                            cover
                                ? {
                                      objectPosition: `${look.focus.x * 100}% ${look.focus.y * 100}%`,
                                  }
                                : undefined
                        }
                        priority={priority}
                        onLoad={onLoad}
                    />
                    {frame && (
                        <ImageRectFrame rect={frame.rect}>
                            <SlideLayers
                                layers={exits.layers}
                                aspect={aspectOf(frame.natural)}
                                motion={{
                                    appear: variant === 'stage' && !reduced,
                                    fx,
                                    density: variant === 'stage' ? 1 : 0.5,
                                    editing: !!edit,
                                    exiting: exits.exiting,
                                }}
                            />
                            {live && (
                                <LiveInkSvg
                                    ink={live}
                                    aspect={aspectOf(frame.natural)}
                                    motion={{ stretch: !reduced }}
                                />
                            )}
                            {live?.surface}
                            {edit?.surface}
                        </ImageRectFrame>
                    )}
                </div>
            </div>
            {fx === 'live' && <Flashes layers={layers} strike={live?.strike} />}
            {caption && (
                <SlideCaption
                    slide={slide}
                    animated={variant === 'stage'}
                    variant={variant}
                />
            )}
        </>
    );
}
