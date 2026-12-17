'use client';

import { type DragEvent, useCallback, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { MAX_SLIDES_PER_DECK } from '@/lib/constants/show';
import { takeWithinLimit } from '@/lib/utils/show/deck-files';

const hasFiles = (e: DragEvent) =>
    Array.from(e.dataTransfer?.types ?? []).includes('Files');

export function useSlideFileDrop({
    count,
    busy = false,
    addFiles,
    notify,
}: {
    count: number;
    busy?: boolean;
    addFiles(files: File[]): void | Promise<void>;
    notify(message: string): void | Promise<void>;
}) {
    const t = useTranslations('show');

    const [over, setOver] = useState(false);

    const depth = useRef(0);

    const onDragEnter = useCallback(
        (e: DragEvent) => {
            if (busy || !hasFiles(e)) return;

            depth.current += 1;
            setOver(true);
        },
        [busy]
    );

    const onDragOver = useCallback((e: DragEvent) => {
        if (hasFiles(e)) e.preventDefault();
    }, []);

    const onDragLeave = useCallback((e: DragEvent) => {
        if (!hasFiles(e)) return;

        depth.current = Math.max(depth.current - 1, 0);

        if (depth.current === 0) setOver(false);
    }, []);

    const onDrop = useCallback(
        (e: DragEvent) => {
            if (!hasFiles(e)) return;

            e.preventDefault();
            depth.current = 0;
            setOver(false);

            if (busy) return;

            const picked = Array.from(e.dataTransfer.files).filter((f) =>
                f.type.startsWith('image/')
            );

            const { files, cut } = takeWithinLimit(
                picked,
                count,
                MAX_SLIDES_PER_DECK
            );

            if (cut)
                void notify(
                    t('addSlides.partial', {
                        added: files.length,
                        picked: picked.length,
                        max: MAX_SLIDES_PER_DECK,
                    })
                );

            if (files.length) void addFiles(files);
        },
        [count, busy, addFiles, notify, t]
    );

    return {
        over,
        handlers: { onDragEnter, onDragOver, onDragLeave, onDrop },
    };
}
