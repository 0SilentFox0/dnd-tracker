'use client';

import { useEffect, useState } from 'react';

import type { HudRefusal } from '@/lib/utils/common/hud-layout';

const NOTICE_MS = 4000;

/** Where a refusal is shown: at the pointer, by the selected block, or under a size field */
export type NoticeAt = { x: number; y: number } | 'block' | 'w' | 'h';

/** The last refused edit; null after a few seconds */
export function useRefusalNotice<Key extends string>() {
    const [notice, setNotice] = useState<{
        refusal: HudRefusal<Key>;
        at: NoticeAt;
    } | null>(null);

    useEffect(() => {
        if (!notice) return;

        const timer = setTimeout(() => setNotice(null), NOTICE_MS);

        return () => clearTimeout(timer);
    }, [notice]);

    return {
        notice,
        say: (refusal: HudRefusal<Key> | null, at: NoticeAt) =>
            setNotice(refusal && { refusal, at }),
        clear: () => setNotice(null),
    };
}
