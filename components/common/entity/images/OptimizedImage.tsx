'use client';

import { useState } from 'react';
import Image from 'next/image';

import {
    isSupabaseStorageUrl,
    normalizeImageUrl,
} from '@/lib/utils/common/image-url';

const BUNDLED_RASTER =
    /^\/(?:battle-maps|example-demo)\/[\w./-]+\.(?:jpe?g|png|webp)$/;

interface OptimizedImageProps {
    src: string;
    alt: string;
    width: number;
    height: number;
    className?: string;
    fallback?: React.ReactNode;
    onNaturalSize?(size: { width: number; height: number }): void;
}

export function OptimizedImage({
    src,
    alt,
    width,
    height,
    className,
    fallback,
    onNaturalSize,
}: OptimizedImageProps) {
    const normalizedSrc = normalizeImageUrl(src);

    const [failedSrc, setFailedSrc] = useState<string | null>(null);

    const hasError = failedSrc === normalizedSrc;

    // a resized picture would report its own size, not that of the file
    const optimized =
        isSupabaseStorageUrl(normalizedSrc) ||
        (!onNaturalSize && BUNDLED_RASTER.test(normalizedSrc));

    if (hasError && fallback !== undefined) {
        return <>{fallback}</>;
    }

    return (
        <Image
            src={normalizedSrc}
            alt={alt}
            width={width}
            height={height}
            className={className}
            referrerPolicy="no-referrer"
            unoptimized={!optimized}
            onLoad={(e) =>
                onNaturalSize?.({
                    width: e.currentTarget.naturalWidth,
                    height: e.currentTarget.naturalHeight,
                })
            }
            onError={() => setFailedSrc(normalizedSrc)}
        />
    );
}
