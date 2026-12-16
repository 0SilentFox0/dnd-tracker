import './show-stage.css';
import { cn } from '@/lib/utils';
import type { Slide } from '@/types/show';

export function SlideCaption({
    slide,
    animated = true,
}: {
    slide: Slide;
    animated?: boolean;
}) {
    if (slide.kind === 'text' || !slide.imageUrl || (!slide.title && !slide.caption))
        return null;

    return (
        <div
            className={cn(
                'show-caption pointer-events-none absolute inset-x-0 bottom-0 px-6 pt-16 pb-8 text-center',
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
                <p className="show-caption-body mx-auto mt-2 max-w-[60ch] text-[var(--stage-ink-muted)]">
                    {slide.caption}
                </p>
            )}
        </div>
    );
}
