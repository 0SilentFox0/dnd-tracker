'use client';

import { useEffect, useState } from 'react';

import { currentSectionId } from '@/lib/utils/scenario/section-scroll';

export function useActiveSection(ids: string[]): string | null {
    const [active, setActive] = useState<string | null>(null);

    const key = ids.join(',');

    useEffect(() => {
        const list = key ? key.split(',') : [];

        let frame = 0;

        const update = () => {
            frame = 0;

            setActive(currentSectionId(list));
        };

        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(update);
        };

        update();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);

        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onScroll);
        };
    }, [key]);

    return active;
}
