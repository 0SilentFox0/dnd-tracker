import { Type } from 'lucide-react';

import { SlideThumb } from '@/components/show/SlideThumb';
import { slideTextLead } from '@/lib/utils/show/slide-text';
import type { ShowState } from '@/types/media/show';
import type { SlideLayer } from '@/types/media/show-layers';

export function NowSlideFace({
    slide,
    layers = [],
}: {
    slide: NonNullable<ShowState['slide']>;
    layers?: SlideLayer[];
}) {
    if (slide.imageUrl)
        return (
            <SlideThumb
                slide={slide}
                alt={slide.title ?? ''}
                width={384}
                height={216}
                className="aspect-video w-full rounded-lg border border-hud-rule bg-black object-cover"
                label
                layers={{ fit: slide.fit ?? 'contain', resolved: layers }}
            />
        );

    const lead = slideTextLead(slide.text);

    return (
        <div
            data-testid="now-text-slide"
            className="flex aspect-video w-full min-w-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border border-hud-rule bg-[var(--palette-art-shadow)] px-2 text-center"
        >
            <Type aria-hidden className="size-4 shrink-0 text-hud-muted" />
            {slide.title && (
                <p className="line-clamp-2 w-full min-w-0 text-sm font-semibold break-words text-hud-ink [@media(max-height:900px)]:line-clamp-1">
                    {slide.title}
                </p>
            )}
            {lead && (
                <p className="line-clamp-2 w-full min-w-0 text-xs break-words text-hud-muted [@media(max-height:900px)]:line-clamp-1">
                    {lead}
                </p>
            )}
        </div>
    );
}
