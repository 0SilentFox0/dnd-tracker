import type { ReactNode } from 'react';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { cn } from '@/lib/utils';
import { isImageSrc } from '@/lib/utils/common/image-url';

export interface EntityIconProps {
    src?: string | null;
    name: string;
    size?: number;
    className?: string;
    fallback?: ReactNode;
    emoji?: boolean;
    alt?: string;
}

export function EntityIcon({
    src,
    name,
    size = 64,
    className,
    fallback,
    emoji = false,
    alt = '',
}: EntityIconProps) {
    const initial = fallback ?? (
        <span className="flex size-full items-center justify-center">
            {name.trim().charAt(0).toUpperCase() || '?'}
        </span>
    );

    const content = !src ? (
        initial
    ) : isImageSrc(src) ? (
        <OptimizedImage
            src={src.trim()}
            alt={alt}
            width={size}
            height={size}
            className="size-full object-cover"
            fallback={initial}
        />
    ) : emoji ? (
        <span title={name}>{src}</span>
    ) : (
        initial
    );

    return (
        <span
            className={cn(
                'flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted text-muted-foreground',
                className
            )}
        >
            {content}
        </span>
    );
}
