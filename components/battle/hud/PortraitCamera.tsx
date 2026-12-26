'use client';

import { useCameraVideo } from '@/lib/hooks/call';
import { cn } from '@/lib/utils';
import type { CallCameraFeed } from '@/types/media/call';

export function PortraitCamera({
    feed,
    label,
}: {
    feed: CallCameraFeed;
    label: string;
}) {
    const ref = useCameraVideo(feed);

    return (
        <video
            ref={ref}
            aria-label={label}
            muted
            playsInline
            className={cn(
                'size-full object-cover',
                feed.mirrored && '-scale-x-100'
            )}
        />
    );
}
