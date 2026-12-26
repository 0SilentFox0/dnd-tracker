import './show-stage.css';
import { cn } from '@/lib/utils';
import { lookOf } from '@/lib/utils/show/slide-look';
import type { Slide } from '@/types/media/show';

const POS = {
    bottom: 'bottom-0 pt-16 pb-8',
    top: 'top-0 pb-16',
    center: 'inset-y-0 flex flex-col justify-center',
};

const ALIGN = {
    start: { text: 'text-left', body: 'ml-0' },
    center: { text: 'text-center', body: 'mx-auto' },
    end: { text: 'text-right', body: 'mr-0 ml-auto' },
};

export function SlideCaption({
    slide,
    animated = true,
    variant = 'stage',
}: {
    slide: Slide;
    animated?: boolean;
    variant?: 'stage' | 'canvas';
}) {
    if (slide.kind === 'text' || !slide.imageUrl || (!slide.title && !slide.caption))
        return null;

    const { caption: style } = lookOf(slide);

    const align = ALIGN[style.align];

    return (
        <div
            className={cn(
                'show-caption pointer-events-none absolute inset-x-0 px-6',
                POS[style.pos],
                // the stage chrome strips sit over the top edge
                style.pos === 'top' && (variant === 'stage' ? 'pt-16' : 'pt-8'),
                align.text,
                style.pos !== 'bottom' && `show-caption--${style.pos}`,
                !style.scrim && 'show-caption--plain',
                variant === 'canvas' && 'show-caption--canvas',
                animated &&
                    'animate-in duration-700 fade-in slide-in-from-bottom-2 motion-reduce:slide-in-from-bottom-0'
            )}
        >
            {slide.title && (
                <h2 className="show-caption-title hud-sc tracking-[.08em] text-[var(--stage-ink)]">
                    {slide.title}
                </h2>
            )}
            {slide.caption && (
                <p className={cn(
                        'show-caption-body mt-2 max-w-[60ch] text-[var(--stage-ink-muted)]',
                        align.body
                    )}>
                    {slide.caption}
                </p>
            )}
        </div>
    );
}
