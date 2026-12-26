'use client';

import { useEffect, useRef } from 'react';

import type { CallCameraFeed } from '@/types/media/call';

export function useCameraVideo(feed: CallCameraFeed) {
    const ref = useRef<HTMLVideoElement>(null);

    useEffect(() => {
        const el = ref.current;

        return el ? feed.attach(el) : undefined;
    }, [feed]);

    return ref;
}
