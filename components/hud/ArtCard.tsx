import type { ComponentProps, CSSProperties, ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';

import {
    ART_CARD_CLASS,
    ART_CARD_HINT_CLASS,
    ART_CARD_TITLE_CLASS,
} from '@/components/hud/art-card-classes';
import { cn } from '@/lib/utils';

/** Art bleeding from the frame's left edge and dissolving to the right; without `image` only the accent glow */
export function ArtBackdrop({
    accent,
    image,
    className,
    ...props
}: ComponentProps<'div'> & {
    accent?: string;
    image?: { src: string; sizes: string };
}) {
    return (
        <div
            {...props}
            aria-hidden
            style={{ '--group-accent': accent } as CSSProperties}
            className={cn(
                'pointer-events-none absolute inset-y-0 left-0 -z-10 overflow-hidden rounded-l-xl bg-[radial-gradient(120%_120%_at_30%_40%,color-mix(in_srgb,var(--group-accent)_40%,transparent),transparent_70%)] [mask-image:linear-gradient(to_right,#000_55%,transparent)]',
                // dark art fading into light parchment leaves a grey smear: cut it with a gold line instead
                'in-data-[palette=parchment]:[mask-image:linear-gradient(to_right,#000_76%,transparent_76%)] in-data-[palette=parchment]:after:absolute in-data-[palette=parchment]:after:inset-y-0 in-data-[palette=parchment]:after:left-[calc(76%-1px)] in-data-[palette=parchment]:after:w-px in-data-[palette=parchment]:after:bg-hud-accent',
                className
            )}
        >
            {image && (
                <Image
                    src={image.src}
                    alt=""
                    fill
                    sizes={image.sizes}
                    className="object-cover"
                />
            )}
        </div>
    );
}

export function ArtCardFooter({ children }: { children: ReactNode }) {
    return (
        <span className="flex shrink-0 items-center gap-2">
            {children}
            <ChevronRight
                aria-hidden
                className="size-4 text-hud-muted transition-transform group-hover:translate-x-0.5 group-hover:text-hud-ink"
            />
        </span>
    );
}

export function ArtCard({
    art,
    title,
    hint,
    footer,
    ratioSlot,
    className,
    ...link
}: Omit<ComponentProps<typeof Link>, 'title'> & {
    art: ReactNode;
    title: ReactNode;
    hint: ReactNode;
    footer: ReactNode;
    ratioSlot?: string;
}) {
    return (
        <Link {...link} className={cn(ART_CARD_CLASS, className)}>
            {art}
            {/* a minimum height that, unlike aspect-ratio, never squeezes the text */}
            <span
                aria-hidden
                data-slot={ratioSlot}
                className="w-0 shrink-0 pt-[44.444%]"
            />
            <span className="ml-[38%] flex min-w-0 flex-1 flex-col gap-1 py-4 pr-4">
                <span className={ART_CARD_TITLE_CLASS}>{title}</span>
                <span className={cn(ART_CARD_HINT_CLASS, 'line-clamp-2')}>
                    {hint}
                </span>
                <span className="mt-auto self-end pt-1">{footer}</span>
            </span>
        </Link>
    );
}
