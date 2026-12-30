'use client';

import Image from 'next/image';

/** The picture under the blocks, standing in for the map */
export function StageBackdrop({ url }: { url: string }) {
    return (
        <Image
            src={url}
            alt=""
            fill
            sizes="(min-width: 1440px) 70vw, 60vw"
            className="select-none object-cover"
            draggable={false}
            data-testid="stage-backdrop"
        />
    );
}
