import Image from 'next/image';

import { toMediaUrl } from '@/lib/utils/common/image-url';

export function MapBackdrop({
    src,
    sizes,
}: {
    /** null under fog: the picture would show the unexplored land around the sheet */
    src: string | null;
    sizes: string;
}) {
    if (!src)
        return (
            <div
                aria-hidden
                className="atlas-backdrop-plain pointer-events-none absolute inset-0"
            />
        );

    return (
        <Image
            src={toMediaUrl(src)}
            alt=""
            aria-hidden
            fill
            sizes={sizes}
            draggable={false}
            className="atlas-backdrop pointer-events-none object-cover select-none"
        />
    );
}
