import Image from 'next/image';

import { toMediaUrl } from '@/lib/utils/common/image-url';

export function MapBackdrop({ src, sizes }: { src: string; sizes: string }) {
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
