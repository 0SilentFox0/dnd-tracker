import Image from 'next/image';

import { cn } from '@/lib/utils';

/** Decorative art on the right of a framed tile, dissolving into the tile to the left; the tile needs `overflow-hidden` */
export function HudTileArt({
    src,
    position = 'center',
    className,
}: {
    src: string;
    position?: string;
    className?: string;
}) {
    return (
        <div
            aria-hidden
            className={cn(
                'pointer-events-none absolute inset-y-0 right-0 -z-10 w-[70%] [mask-image:linear-gradient(to_left,#000_45%,transparent)] opacity-80',
                className
            )}
        >
            <Image
                src={src}
                alt=""
                fill
                sizes="(min-width: 1024px) 380px, 70vw"
                className="object-cover"
                style={{ objectPosition: position }}
            />
        </div>
    );
}
