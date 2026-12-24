'use client';

import { type SyntheticEvent, useEffect, useMemo, useState } from 'react';

import { useElementSize } from '@/lib/hooks/common';
import {
    imageRect,
    type Rect,
    type Size,
} from '@/lib/utils/show/layers/geometry';
import type { SlideLook } from '@/lib/utils/show/slide-look';

export function useSlideImageRect(
    imageUrl: string | undefined,
    { fit, focus: { x, y } }: Pick<SlideLook, 'fit' | 'focus'>,
    onFrame?: (rect: Rect | null, natural: Size | null) => void
) {
    const { ref, size } = useElementSize<HTMLDivElement>({ contentBox: true });

    const [loaded, setLoaded] = useState<{ url: string; size: Size } | null>(
        null
    );

    const natural = loaded && loaded.url === imageUrl ? loaded.size : null;

    const rect = useMemo(
        () => (natural ? imageRect(size, natural, fit, { x, y }) : null),
        [size, natural, fit, x, y]
    );

    useEffect(() => {
        onFrame?.(rect, natural);
    }, [onFrame, rect, natural]);

    const onLoad = ({ currentTarget }: SyntheticEvent<HTMLImageElement>) => {
        const { naturalWidth: width, naturalHeight: height } = currentTarget;

        if (width && height && imageUrl)
            setLoaded({ url: imageUrl, size: { width, height } });
    };

    return { ref, frame: rect && natural && { rect, natural }, onLoad };
}
